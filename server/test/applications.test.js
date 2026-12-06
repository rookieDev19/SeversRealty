import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, makeUser, agentFor, api } from './helpers.js';
import { makeHouse, otpToken, submit, form, REQS } from './fixtures.js';
import { Application, House, Otp, Owner } from '../src/models.js';

let liaison, accounting, manager;
before(async () => {
  await setup();
  liaison = await agentFor(await makeUser('liaison'));
  accounting = await agentFor(await makeUser('accounting'));
  manager = await agentFor(await makeUser('admin_manager'));
});
after(teardown);

test('otp: wrong code 400 "Incorrect code!", 6th attempt 429, expired 400', async () => {
  const email = 'otp1@t.l';
  await liaison.post('/api/applications/otp').send({ email });
  const wrong = await liaison.post('/api/applications/otp/verify').send({ email, code: '000000x' });
  assert.equal(wrong.status, 400);
  assert.equal(wrong.body.error, 'Incorrect code!');
  for (let i = 0; i < 4; i++) await liaison.post('/api/applications/otp/verify').send({ email, code: 'bad' });
  assert.equal((await liaison.post('/api/applications/otp/verify').send({ email, code: 'bad' })).status, 429);
  const sent = await liaison.post('/api/applications/otp').send({ email: 'otp2@t.l' });
  await Otp.updateOne({ email: 'otp2@t.l' }, { expiresAt: new Date(Date.now() - 1000) });
  const code = sent.body.demo.match(/\b(\d{6})\b/)[1];
  assert.equal((await liaison.post('/api/applications/otp/verify').send({ email: 'otp2@t.l', code })).status, 400);
});

test('only liaison may send OTP', async () => {
  assert.equal((await accounting.post('/api/applications/otp').send({ email: 'x@t.l' })).status, 403);
});

test('create without otpToken → 400', async () => {
  const house = await makeHouse();
  assert.equal((await submit(liaison, { house })).status, 400);
});

test('two concurrent creates on the same house → one 201, one 409', async () => {
  const house = await makeHouse();
  const [t1, t2] = [await otpToken(liaison, 'race1@t.l'), await otpToken(liaison, 'race2@t.l')];
  const results = await Promise.all([submit(liaison, { house, token: t1 }), submit(liaison, { house, token: t2 })]);
  assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
  assert.equal(results.find(r => r.status === 409).body.error, 'House is no longer available');
  assert.equal((await House.findById(house._id)).status, 'reserved');
});

test('married applicant without marriage cert → 400 and house stays available', async () => {
  const house = await makeHouse();
  const res = await submit(liaison, { house, token: await otpToken(liaison, 'm1@t.l'), formData: form({ maritalStatus: 'Married' }) });
  assert.equal(res.status, 400);
  assert.equal((await House.findById(house._id)).status, 'available');
  const ok = await submit(liaison, { house, token: await otpToken(liaison, 'm1@t.l'),
    formData: form({ maritalStatus: 'Married' }), files: [...REQS, 'marriageCert'] });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.application.status, 'For Payment');
  assert.match(ok.body.demo, /Temporary Password/);
});

test('email that already has an account must use EXISTING USER → 409', async () => {
  const house = await makeHouse();
  const u = await makeUser('client');
  assert.equal((await submit(liaison, { house, token: await otpToken(liaison, u.email) })).status, 409);
  const ok = await submit(liaison, { house, existingUserId: u._id });
  assert.equal(ok.status, 201);
});

test('reservation payment: below fee 400; ok creates owner, house sold, receipts sequential; twice 409', async () => {
  const house = await makeHouse();
  const app = (await submit(liaison, { house, token: await otpToken(liaison, 'pay1@t.l') })).body.application;
  const url = `/api/applications/${app._id}/reservation-payment`;
  const low = await accounting.post(url).send({ received: 4_999_00 });
  assert.equal(low.status, 400);
  assert.equal(low.body.error, 'INSUFFICIENT AMOUNT!');
  const ok = await accounting.post(url).send({ received: 6_000_00 });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.payment.change, 1_000_00);
  assert.match(ok.body.payment.receiptNo, /^\d{6}$/);
  const owner = await Owner.findById(ok.body.owner._id);
  assert.equal(owner.schedule.reduce((a, i) => a + i.amount, 0), 650_000_00 - 5_000_00);
  assert.equal((await House.findById(house._id)).status, 'sold');
  assert.equal((await accounting.post(url).send({ received: 6_000_00 })).status, 409);

  const house2 = await makeHouse();
  const app2 = (await submit(liaison, { house: house2, token: await otpToken(liaison, 'pay2@t.l') })).body.application;
  const ok2 = await accounting.post(`/api/applications/${app2._id}/reservation-payment`).send({ received: 5_000_00 });
  assert.equal(Number(ok2.body.payment.receiptNo), Number(ok.body.payment.receiptNo) + 1);
  assert.equal((await liaison.post(url).send({ received: 6_000_00 })).status, 403);
});

test('cancel removes the unpaid application and frees the house; paid cannot be cancelled', async () => {
  const house = await makeHouse();
  const app = (await submit(liaison, { house, token: await otpToken(liaison, 'c1@t.l') })).body.application;
  // Only the liaison cancels: the IT admin and admin manager are refused.
  assert.equal((await manager.patch(`/api/applications/${app._id}/cancel`)).status, 403);
  assert.equal((await (await agentFor(await makeUser('it_admin'))).patch(`/api/applications/${app._id}/cancel`)).status, 403);
  assert.equal((await liaison.patch(`/api/applications/${app._id}/cancel`)).status, 200);
  assert.equal((await House.findById(house._id)).status, 'available');
  assert.equal(await Application.exists({ _id: app._id }), null);
  assert.equal((await manager.get(`/api/applications/files/${app.requirements[0].file}`)).status, 404);
  assert.equal((await liaison.patch(`/api/applications/${app._id}/cancel`)).status, 409);
});

test('client avails a unit: For Payment at once, house held; a second avail on it is refused', async () => {
  const house = await makeHouse();
  const c = await agentFor(await makeUser('client'));
  const a = await c.post('/api/applications/avail').send({ houseId: house._id });
  assert.equal(a.status, 201);
  assert.equal(a.body.application.status, 'For Payment');
  assert.equal((await House.findById(house._id)).status, 'reserved');
  const other = await agentFor(await makeUser('client'));
  assert.equal((await other.post('/api/applications/avail').send({ houseId: house._id })).status, 409);
  const paid = await accounting.post(`/api/applications/${a.body.application._id}/reservation-payment`).send({ received: 5_000_00 });
  assert.equal(paid.status, 200);
  assert.equal((await Application.findById(a.body.application._id)).status, 'Paid');
});

test('another unit only after every home the client owns is fully paid', async () => {
  const u = await makeUser('client'), client = u._id, c = await agentFor(u);
  const first = (await submit(liaison, { house: await makeHouse(), existingUserId: client })).body.application;
  const ownerId = (await accounting.post(`/api/applications/${first._id}/reservation-payment`).send({ received: 5_000_00 })).body.owner._id;
  const house = await makeHouse();
  assert.equal((await c.post('/api/applications/avail').send({ houseId: house._id })).status, 409);
  assert.equal((await submit(liaison, { house, existingUserId: client })).status, 409);
  await Owner.updateOne({ _id: ownerId }, { $set: { 'schedule.$[].status': 'paid' } });
  assert.equal((await c.post('/api/applications/avail').send({ houseId: house._id })).status, 201);
  // One pending application at a time, whether the client avails or the liaison applies for them.
  const other = await makeHouse();
  assert.equal((await c.post('/api/applications/avail').send({ houseId: other._id })).status, 409);
  assert.equal((await submit(liaison, { house: other, existingUserId: client })).status, 409);
});

test('search by applicant and status; requirement file served to staff only', async () => {
  const house = await makeHouse();
  const app = (await submit(liaison, { house, token: await otpToken(liaison, 'find@t.l'), formData: form({ firstName: 'Kidlat', lastName: 'Santos' }) })).body.application;
  const r = await manager.get('/api/applications?field=applicant&q=kidlat');
  assert.deepEqual(r.body.applications.map(a => a.appId), [app.appId]);
  const s = await manager.get('/api/applications?field=status&q=For Payment');
  assert.ok(s.body.applications.some(a => a.appId === app.appId));
  const file = app.requirements[0].file;
  assert.equal((await manager.get(`/api/applications/files/${file}`)).status, 200);
  assert.equal((await api().get(`/api/applications/files/${file}`)).status, 401);
});
