import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, makeUser, agentFor } from './helpers.js';
import { makeHouse, approvedOwner } from './fixtures.js';
import { User } from '../src/models.js';

let liaison, accounting, manager, A, B, bOwner, bApp, bPay, clientA, clientB;
before(async () => {
  await setup();
  liaison = await agentFor(await makeUser('liaison'));
  accounting = await agentFor(await makeUser('accounting'));
  manager = await agentFor(await makeUser('admin_manager'));
  A = await approvedOwner({ liaison, accounting, email: 'a@t.l', house: await makeHouse() });
  const b = await approvedOwner({ liaison, accounting, email: 'b@t.l', house: await makeHouse() });
  [bOwner, bApp, bPay] = [b.ownerId, b.application, b.payment];
  clientA = await User.findOne({ email: 'a@t.l' });
  clientB = await User.findOne({ email: 'b@t.l' });
  // Generated accounts have a random temp password; give them the test one.
  const { passwordHash } = await makeUser('client');
  await User.updateMany({ _id: { $in: [clientA._id, clientB._id] } }, { passwordHash });
});
after(teardown);

test("client cannot read another client's home, application, payment or file (404)", async () => {
  const a = await agentFor(clientA);
  assert.equal((await a.get(`/api/owners/${bOwner}`)).status, 404);
  assert.equal((await a.get(`/api/applications/${bApp._id}`)).status, 404);
  assert.equal((await a.get(`/api/payments/${bPay.trxId}`)).status, 404);
  assert.equal((await a.get(`/api/applications/files/${bApp.requirements[0].file}`)).status, 404);
  assert.equal((await a.get(`/api/owners/${A.ownerId}`)).status, 200);
});

test('client list endpoints return only their own rows', async () => {
  const a = await agentFor(clientA);
  for (const [url, key] of [['/api/owners', 'owners'], ['/api/applications', 'applications'], ['/api/payments', 'payments']]) {
    const rows = (await a.get(url)).body[key];
    assert.ok(rows.length > 0, url);
    assert.ok(rows.every(r => String(r.client?._id ?? r.client) === clientA.id), url);
  }
  const d = new Date(); d.setMonth(d.getMonth() + 2);
  const dues = (await a.get(`/api/payments/dues?month=${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)).body.dues;
  assert.ok(dues.length > 0 && dues.every(x => x.owner === String(A.ownerId)));
  assert.equal((await liaison.get('/api/payments/dues')).status, 403);
});

test('requests: client submits; manager receives then resolves; order enforced; liaison read-only', async () => {
  const b = await agentFor(clientB);
  assert.equal((await b.post('/api/requests').send({ type: 'Unknown thing' })).status, 400);
  const r = await b.post('/api/requests').send({ type: 'Garbage Collection', details: 'Not collected since Monday' });
  assert.equal(r.status, 201);
  assert.equal(r.body.request.status, 'Under Review');
  const url = `/api/requests/${r.body.request._id}`;
  assert.equal((await manager.patch(url).send({ action: 'resolve' })).status, 400);
  assert.equal((await liaison.patch(url).send({ action: 'receive' })).status, 403);
  assert.equal((await manager.patch(url).send({ action: 'receive' })).body.request.status, 'In Progress');
  const done = await manager.patch(url).send({ action: 'resolve' });
  assert.equal(done.body.request.status, 'Resolved');
  assert.ok(done.body.request.resolvedAt);
  assert.equal((await manager.patch(url).send({ action: 'cancel' })).status, 400);
  const a = await agentFor(clientA);
  assert.equal((await a.get('/api/requests')).body.requests.length, 0);
  assert.equal((await liaison.get('/api/requests')).body.requests.length, 1);
});
