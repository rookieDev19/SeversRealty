import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, makeUser, agentFor, api, PASSWORD } from './helpers.js';

before(setup);
after(teardown);

test('login ok sets cookie and me returns user without password hash', async () => {
  const u = await makeUser('liaison');
  const agent = await agentFor(u);
  const me = await agent.get('/api/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, u.email);
  assert.equal(me.body.user.passwordHash, undefined);
});

test('wrong password → 401 with deck message', async () => {
  const u = await makeUser('client');
  const res = await api().post('/api/auth/login').send({ email: u.email, password: 'nope' });
  assert.equal(res.status, 401);
  assert.equal(res.body.error, 'Incorrect email or password.');
});

test('11th failed login in 15 min → 429', async () => {
  const u = await makeUser('client');
  for (let i = 0; i < 10; i++) await api().post('/api/auth/login').send({ email: u.email, password: 'x' });
  const res = await api().post('/api/auth/login').send({ email: u.email, password: PASSWORD });
  assert.equal(res.status, 429);
});

test('deactivated user with live cookie → 401 on next request', async () => {
  const admin = await makeUser('it_admin');
  const u = await makeUser('liaison');
  const agent = await agentFor(u);
  const a = await agentFor(admin);
  const d = await a.patch(`/api/users/${u._id}/deactivate`).send({ reason: 'TEMPORARY FINANCIAL HANDLING ISSUE' });
  assert.equal(d.status, 200);
  assert.equal((await agent.get('/api/auth/me')).status, 401);
  assert.equal((await api().post('/api/auth/login').send({ email: u.email, password: PASSWORD })).status, 401);
  assert.equal((await a.patch(`/api/users/${u._id}/reactivate`)).status, 200);
  assert.equal((await api().post('/api/auth/login').send({ email: u.email, password: PASSWORD })).status, 200);
});

test('deactivate without reason → 400; self → 400', async () => {
  const admin = await makeUser('it_admin');
  const u = await makeUser('accounting');
  const a = await agentFor(admin);
  assert.equal((await a.patch(`/api/users/${u._id}/deactivate`).send({ reason: '  ' })).status, 400);
  assert.equal((await a.patch(`/api/users/${admin._id}/deactivate`).send({ reason: 'x' })).status, 400);
});

test('forgot password: unknown email → 404; known → demo temp password that works once forced to change', async () => {
  assert.equal((await api().post('/api/auth/forgot').send({ email: 'nobody@x.y' })).body.error, 'Email not found.');
  const u = await makeUser('client');
  const res = await api().post('/api/auth/forgot').send({ email: u.email });
  assert.equal(res.status, 200);
  const temp = res.body.demo.match(/password: (\S+)/i)[1];
  const login = await api().post('/api/auth/login').send({ email: u.email, password: temp });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.mustChangePassword, true);
});

test('change password validates old password and length', async () => {
  const u = await makeUser('client');
  const agent = await agentFor(u);
  assert.equal((await agent.put('/api/users/me/password').send({ oldPassword: 'bad', newPassword: 'longenough1' })).status, 400);
  assert.equal((await agent.put('/api/users/me/password').send({ oldPassword: PASSWORD, newPassword: 'short' })).status, 400);
  assert.equal((await agent.put('/api/users/me/password').send({ oldPassword: PASSWORD, newPassword: 'longenough1' })).status, 200);
  assert.equal((await api().post('/api/auth/login').send({ email: u.email, password: 'longenough1' })).status, 200);
});

test('role guard: liaison GET /api/users → 403; anonymous → 401', async () => {
  const agent = await agentFor(await makeUser('liaison'));
  assert.equal((await agent.get('/api/users')).status, 403);
  assert.equal((await api().get('/api/users')).status, 401);
});

test('client lookup: liaison finds an active client by exact email; staff accounts and other roles are refused', async () => {
  const li = await agentFor(await makeUser('liaison'));
  const c = await makeUser('client');
  const acc = await makeUser('accounting');
  assert.equal((await li.get(`/api/users/client-lookup?email=${c.email.toUpperCase()}`)).body.user.email, c.email);
  assert.equal((await li.get(`/api/users/client-lookup?email=${acc.email}`)).status, 404);
  const other = await agentFor(await makeUser('client'));
  assert.equal((await other.get(`/api/users/client-lookup?email=${c.email}`)).status, 403);
});

test('admin adds employee: temp password returned in demo mode, role validated, user cannot change own role', async () => {
  const a = await agentFor(await makeUser('it_admin'));
  const bad = await a.post('/api/users').send({ firstName: 'A', lastName: 'B', email: 'x1@t.l', role: 'client' });
  assert.equal(bad.status, 400);
  const res = await a.post('/api/users').send({ firstName: 'Maria', lastName: 'Zenoban', email: 'maria@t.l', role: 'liaison' });
  assert.equal(res.status, 201);
  assert.match(res.body.user.userId, /^USR-\d{5}$/);
  assert.ok(res.body.demo);
  const me = await agentFor(await makeUser('client'));
  const upd = await me.put('/api/users/me').send({ role: 'it_admin', phone1: '0917' });
  assert.equal(upd.body.user.role, 'client');
  assert.equal(upd.body.user.phone1, '0917');
});

test('IT admin sets a user password: too short refused; the new one works and must be changed; blank keeps it', async () => {
  const admin = await agentFor(await makeUser('it_admin'));
  const user = await makeUser('liaison');
  assert.equal((await admin.put(`/api/users/${user._id}`).send({ password: 'short' })).status, 400);
  assert.equal((await admin.put(`/api/users/${user._id}`).send({ firstName: 'Kept', password: '' })).status, 200);
  assert.equal((await api().post('/api/auth/login').send({ email: user.email, password: PASSWORD })).status, 200);
  assert.equal((await admin.put(`/api/users/${user._id}`).send({ password: 'NewPassw0rd!' })).status, 200);
  assert.equal((await api().post('/api/auth/login').send({ email: user.email, password: PASSWORD })).status, 401);
  const login = await api().post('/api/auth/login').send({ email: user.email, password: 'NewPassw0rd!' });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.mustChangePassword, true);
});

test('add employee with a set password; users Search By user ID, full name, type, status', async () => {
  const admin = await agentFor(await makeUser('it_admin'));
  const short = await admin.post('/api/users').send({ firstName: 'Ana', lastName: 'Reyes Cruz', email: 'ana.short@t.l', role: 'accounting', password: 'short' });
  assert.equal(short.status, 400);
  const r = await admin.post('/api/users').send({ firstName: 'Ana', lastName: 'Reyes Cruz', email: 'ana@t.l', role: 'accounting', password: 'SetByAdmin1' });
  assert.equal(r.status, 201);
  assert.doesNotMatch(r.body.demo ?? '', /SetByAdmin1/);
  const login = await api().post('/api/auth/login').send({ email: 'ana@t.l', password: 'SetByAdmin1' });
  assert.equal(login.body.user.mustChangePassword, true);
  const ids = async query => (await admin.get(`/api/users?${new URLSearchParams(query)}`)).body.users.map(u => u.email);
  assert.deepEqual(await ids({ field: 'userId', q: r.body.user.userId }), ['ana@t.l']);
  assert.ok((await ids({ field: 'name', q: 'Ana Cruz' })).includes('ana@t.l'));
  assert.ok(!(await ids({ field: 'name', q: 'Ana Santos' })).includes('ana@t.l'));
  assert.ok((await ids({ field: 'role', q: 'accounting' })).includes('ana@t.l'));
  assert.ok(!(await ids({ field: 'role', q: 'liaison' })).includes('ana@t.l'));
  assert.ok((await ids({ field: 'status', q: 'Active' })).includes('ana@t.l'));
  assert.ok(!(await ids({ field: 'status', q: 'Inactive' })).includes('ana@t.l'));
});
