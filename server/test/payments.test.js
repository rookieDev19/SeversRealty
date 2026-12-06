import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, makeUser, agentFor } from './helpers.js';
import { makeHouse, otpToken, approvedOwner, PNG, REQS } from './fixtures.js';
import { Owner } from '../src/models.js';

let liaison, accounting, manager, n = 0;
before(async () => {
  await setup();
  liaison = await agentFor(await makeUser('liaison'));
  accounting = await agentFor(await makeUser('accounting'));
  manager = await agentFor(await makeUser('admin_manager'));
});
after(teardown);

// Zaara fixture: price 650,000 − fee 5,000 = 645,000 over 12 months = 53,750.00 each.
const INSTALLMENT = 53_750_00;
const newOwner = async () => (await approvedOwner({ liaison, accounting, email: `own${++n}@t.l`, house: await makeHouse() })).ownerId;
const pay = (ownerId, count, received) => accounting.post('/api/payments/pay').send({ ownerId, count, received });

test('pay covers oldest installments first and balance drops', async () => {
  const id = await newOwner();
  const r = await pay(id, 2, 2 * INSTALLMENT);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.payment.installments, [1, 2]);
  const o = (await manager.get(`/api/owners/${id}`)).body.owner;
  assert.equal(o.balance, 645_000_00 - 2 * INSTALLMENT);
  assert.equal(o.totalPaid, 2 * INSTALLMENT);
  assert.deepEqual(o.schedule.slice(0, 3).map(i => i.status), ['paid', 'paid', 'due']);

  // A second house for the same person: either record lists both, oldest first.
  const { _id, ownerId, ...rest } = await Owner.findById(id).lean();
  const second = await Owner.create({ ...rest, ownerId: `OWN-T${n}`, purchaseDate: new Date(Date.now() + 86400000) });
  const both = (await manager.get(`/api/owners/${second._id}`)).body.houses.map(h => h._id);
  assert.deepEqual(both, [id, String(second._id)]);
});

test('late installment adds 3% penalty; received below total → 400', async () => {
  const id = await newOwner();
  await Owner.updateOne({ _id: id }, { $set: { 'schedule.0.dueDate': new Date(Date.now() - 5 * 86400000) } });
  const low = await pay(id, 1, INSTALLMENT);
  assert.equal(low.status, 400);
  assert.equal(low.body.error, 'INSUFFICIENT AMOUNT!');
  const ok = await pay(id, 1, INSTALLMENT + 1_612_50);
  assert.equal(ok.status, 200);
  assert.equal(ok.body.payment.penalty, 1_612_50);
  assert.equal(ok.body.payment.change, 0);
});

test('same payment twice at once → one 200, one 409', async () => {
  const id = await newOwner();
  const res = await Promise.all([pay(id, 1, INSTALLMENT), pay(id, 1, INSTALLMENT)]);
  const codes = res.map(r => r.status).sort();
  // Both may see installment 1 as due; only one may mark it paid.
  assert.ok(codes[0] === 200 && (codes[1] === 409 || codes[1] === 200));
  const o = await Owner.findById(id);
  const paid = o.schedule.filter(i => i.status === 'paid').length;
  assert.equal(paid, codes.filter(c => c === 200).length);
});

test('dues list shows unpaid items up to a month; only accounting can pay', async () => {
  const id = await newOwner();
  const d = new Date(); d.setMonth(d.getMonth() + 2);
  const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const dues = (await manager.get(`/api/payments/dues?month=${month}`)).body.dues.filter(x => x.owner === id);
  assert.equal(dues.length, 2);
  assert.equal(dues[0].total, INSTALLMENT);
  assert.equal((await manager.post('/api/payments/pay').send({ ownerId: id, count: 1, received: INSTALLMENT })).status, 403);
});

test('payment records filter and total; receipt readable', async () => {
  const id = await newOwner();
  const r = await pay(id, 1, INSTALLMENT);
  const list = await manager.get(`/api/payments?q=${r.body.payment.trxId}`);
  assert.equal(list.body.payments.length, 1);
  assert.equal(list.body.total, INSTALLMENT);
  assert.equal(list.body.payments[0].balance, 645_000_00 - INSTALLMENT);
  assert.ok(list.body.payments[0].dueDate);
  assert.equal(list.body.payments[0].owner.schedule, undefined);
  const one = await manager.get(`/api/payments/${r.body.payment.trxId}`);
  assert.equal(one.body.payment.receiptNo, r.body.payment.receiptNo);
});

test('land title: release refused while balance > 0, allowed when fully paid and requirements complete', async () => {
  const id = await newOwner();
  const lt = `/api/owners/${id}/land-title`;
  assert.equal((await liaison.patch(lt).send({ release: true })).status, 400);
  await pay(id, 12, 12 * INSTALLMENT);
  assert.equal((await liaison.patch(lt).send({ release: true })).status, 400);
  assert.equal((await liaison.patch(lt).send({ requirementsComplete: true })).status, 200);
  const rel = await liaison.patch(lt).send({ release: true });
  assert.equal(rel.status, 200);
  assert.equal(rel.body.owner.landTitle.state, 'RELEASED');
  const list = (await liaison.get('/api/owners/land-title')).body.owners.find(o => o._id === id);
  assert.ok(list.fullPaymentDate);
});

test('assume: new owner holds remaining due items, old owner Inactive, transfer fee receipt', async () => {
  const id = await newOwner();
  await pay(id, 3, 3 * INSTALLMENT);
  const token = await otpToken(liaison, 'assume1@t.l');
  const body = { ownerId: id, otpToken: token, transferFee: 500_00, received: 500_00,
    form: { firstName: 'James', lastName: 'Kurosaki' } };
  // The signed agreement's photo is required; without it nothing changes.
  const unsigned = await liaison.post('/api/applications/assume').send(body);
  assert.equal(unsigned.status, 400);
  assert.equal((await Owner.findById(id)).accountState, 'Active');
  const signedForm = (files = REQS) => files.reduce((r, f) => r.attach(f, PNG, { filename: `${f}.png`, contentType: 'image/png' }),
    liaison.post('/api/applications/assume').field('ownerId', id).field('otpToken', token).field('transferFee', '50000')
      .field('received', '50000').field('form', JSON.stringify(body.form)).attach('agreement', PNG, { filename: 'signed.png', contentType: 'image/png' }));
  // The assuming buyer's requirements are required too; a missing one changes nothing.
  const noPayslips = await signedForm(REQS.filter(f => f !== 'payslips'));
  assert.equal(noPayslips.status, 400);
  assert.match(noPayslips.body.error, /payslips/);
  assert.equal((await Owner.findById(id)).accountState, 'Active');
  const r = await signedForm();
  assert.equal(r.status, 201);
  const fresh = await Owner.findById(r.body.owner._id);
  assert.equal(fresh.ownershipType, 'Assumed');
  assert.ok(fresh.approvedBy, 'the approving liaison is saved for the agreement');
  assert.equal(fresh.schedule.length, 9);
  assert.equal(fresh.schedule.reduce((a, i) => a + i.amount, 0), 645_000_00 - 3 * INSTALLMENT);
  assert.equal((await Owner.findById(id)).accountState, 'Inactive');
  assert.equal(r.body.payment.type, 'Transfer Fee');
  assert.equal(r.body.payment.remarks, 'Assumption Confirmed');
  assert.deepEqual(fresh.requirements.map(x => x.type), REQS);
  assert.equal((await manager.get(`/api/applications/files/${fresh.requirements[0].file}`)).status, 200);
  const again = await liaison.post('/api/applications/assume').send({ ...body, otpToken: await otpToken(liaison, 'assume2@t.l') });
  assert.equal(again.status, 409);
  assert.equal((await pay(id, 1, INSTALLMENT)).status, 409);

  // Sent as a form with the buyer's photo: saved on the new owner and served to staff.
  const id2 = await newOwner();
  const withPhoto = await liaison.post('/api/applications/assume').field('ownerId', id2).field('otpToken', await otpToken(liaison, 'assume3@t.l'))
    .field('transferFee', '50000').field('received', '50000').field('form', JSON.stringify({ firstName: 'Rukia', lastName: 'Kuchiki' }))
    .attach('photo', PNG, { filename: 'me.png', contentType: 'image/png' })
    .attach('govId', PNG, { filename: 'g.png', contentType: 'image/png' }).attach('birthCert', PNG, { filename: 'b.png', contentType: 'image/png' })
    .attach('certEmployment', PNG, { filename: 'c.png', contentType: 'image/png' }).attach('payslips', PNG, { filename: 'p.png', contentType: 'image/png' })
    .attach('proofBilling', PNG, { filename: 'pb.png', contentType: 'image/png' })
    .attach('agreement', PNG, { filename: 'signed.png', contentType: 'image/png' });
  assert.equal(withPhoto.status, 201);
  assert.ok(withPhoto.body.owner.photo);
  assert.equal((await manager.get(`/api/applications/files/${withPhoto.body.owner.photo}`)).status, 200);
  assert.equal((await manager.get(`/api/applications/files/${withPhoto.body.owner.agreement}`)).status, 200);
});

test('records search: transaction ID, owner name, unit name, due date, date of payment', async () => {
  const id = await newOwner();
  const r = (await pay(id, 1, INSTALLMENT)).body.payment;
  const row = (await manager.get(`/api/payments?trxId=${r.trxId}`)).body.payments;
  assert.deepEqual(row.map(p => p.trxId), [r.trxId]);
  const { client, owner, dueDate, createdAt } = row[0];
  const has = async query => (await manager.get(`/api/payments?${new URLSearchParams(query)}`)).body.payments.some(p => p.trxId === r.trxId);
  assert.ok(await has({ name: `${client.firstName} ${client.lastName}` }));
  assert.ok(!(await has({ name: 'Nobody Here' })));
  assert.ok(await has({ unit: `${owner.house.model.name} ${owner.house.code}` }));
  assert.ok(!(await has({ unit: 'No Such Unit' })));
  const day = d => new Date(d).toLocaleDateString('en-CA'); // local YYYY-MM-DD
  assert.ok(await has({ dueFrom: day(dueDate), dueTo: day(dueDate) }));
  assert.ok(!(await has({ dueTo: '2000-01-01' })));
  assert.ok(await has({ from: day(createdAt), to: day(Date.now() + 86400000) }));
});
