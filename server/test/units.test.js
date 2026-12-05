import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { setup, teardown, makeUser, agentFor, api } from './helpers.js';
import { Phase } from '../src/models.js';

const stored = () => mongoose.connection.db.collection('img.files').countDocuments();
const PNG = Buffer.from('89504E470D0A1A0A0000000D49484452', 'hex');
const EXE = Buffer.from('4D5A90000300000004000000FFFF0000', 'hex');
let admin, phase;

before(async () => {
  await setup();
  admin = await agentFor(await makeUser('it_admin'));
  phase = await Phase.create({ name: 'Phase 1', location: 'Pagadian City' });
});
after(teardown);

const model = (o = {}) => ({ name: 'Zaara', unitType: 'Rowhouse', phase: phase.id, price: 650_000_00,
  reservationFee: 5_000_00, yearsToPay: 40, dateBuilt: '2026-03-01', ...o });

test('admin creates model + houses; public lists filtered by type with counts', async () => {
  const m = await admin.post('/api/units/models').send(model());
  assert.equal(m.status, 201);
  for (const code of ['Z-01', 'Z-02']) assert.equal((await admin.post(`/api/units/models/${m.body.model._id}/houses`).send({ code })).status, 201);
  assert.equal((await admin.post(`/api/units/models/${m.body.model._id}/houses`).send({ code: 'Z-01' })).status, 409);
  await admin.post('/api/units/models').send(model({ name: 'Mora', unitType: 'Triplex', dateBuilt: '2025-01-01' }));
  const list = await api().get('/api/units/models?type=Rowhouse');
  assert.deepEqual(list.body.models.map(x => x.name), ['Zaara']);
  assert.deepEqual([list.body.models[0].total, list.body.models[0].available, list.body.models[0].sold], [2, 2, 0]);
  const byDate = await api().get('/api/units/models?from=2026-01-01&to=2026-12-31');
  assert.deepEqual(byDate.body.models.map(x => x.name), ['Zaara']);
  const one = await api().get(`/api/units/models/${m.body.model._id}`);
  assert.equal(one.body.model.houses.length, 2);
});

test('regex characters in search do not crash', async () => {
  const r = await api().get('/api/units/models?name=(');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.models, []);
});

test('client cannot create a model', async () => {
  const c = await agentFor(await makeUser('client'));
  assert.equal((await c.post('/api/units/models').send(model())).status, 403);
});

test('png photo accepted; exe renamed .png rejected and not kept; 6 MB rejected', async () => {
  const before = await stored();
  const ok = await admin.post('/api/units/models').field(model({ name: 'Ziva', unitType: 'Single-Detached' }))
    .attach('photos', PNG, { filename: 'a.png', contentType: 'image/png' });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.model.photos.length, 1);
  const bad = await admin.post('/api/units/models').field(model({ name: 'Bad', unitType: 'Duplex' }))
    .attach('photos', EXE, { filename: 'virus.png', contentType: 'image/png' });
  assert.equal(bad.status, 400);
  const big = await admin.post('/api/units/models').field(model({ name: 'Big', unitType: 'Duplex' }))
    .attach('photos', Buffer.concat([PNG, Buffer.alloc(6 * 1024 * 1024)]), { filename: 'big.png', contentType: 'image/png' });
  assert.equal(big.status, 400);
  // Up to 10 photos per unit: 11 at once is refused and none are kept.
  let eleven = admin.post('/api/units/models').field(model({ name: 'Many', unitType: 'Duplex' }));
  for (let i = 0; i < 11; i++) eleven = eleven.attach('photos', PNG, { filename: `p${i}.png`, contentType: 'image/png' });
  eleven = await eleven;
  assert.equal(eleven.status, 400);
  assert.match(eleven.body.error, /up to 10 photos/);
  assert.equal(await stored(), before + 1);
  // The stored photo is served back, byte for byte.
  const got = await api().get(ok.body.model.photos[0]).buffer(true);
  assert.equal(got.status, 200);
  assert.deepEqual(Buffer.from(got.body), PNG);
  assert.equal((await api().get('/uploads/img/missing.png')).status, 404);
});

test('settings: public read, accounting edits, liaison cannot', async () => {
  const acc = await agentFor(await makeUser('accounting'));
  assert.equal((await acc.put('/api/content/settings').send({ globe: '09531231231', about: 'About text' })).status, 200);
  assert.equal((await api().get('/api/content/settings')).body.settings.globe, '09531231231');
  const li = await agentFor(await makeUser('liaison'));
  assert.equal((await li.put('/api/content/settings').send({ globe: 'x' })).status, 403);
});

test('system settings: only it_admin sets name, color and logo', async () => {
  const acc = await agentFor(await makeUser('accounting'));
  await acc.put('/api/content/settings').send({ systemName: 'Hacked' });
  assert.notEqual((await api().get('/api/content/settings')).body.settings.systemName, 'Hacked');
  assert.equal((await admin.put('/api/content/settings').send({ systemName: 'SEVER’S REALTY', headerColor: '#800000' })).status, 200);
  assert.equal((await admin.put('/api/content/settings').send({ headerColor: 'red; x' })).status, 400);
  assert.equal((await acc.post('/api/content/settings/logo').attach('logo', PNG, 'l.png')).status, 403);
  const ok = await admin.post('/api/content/settings/logo').attach('logo', PNG, 'l.png');
  assert.equal(ok.status, 200);
});

test('news: logged-in read, only it_admin writes', async () => {
  const created = await admin.post('/api/content/news').send({ heading: 'Celebrating 10-Years', content: 'Text', tags: 'News, Team' });
  assert.equal(created.status, 201);
  const mgr = await agentFor(await makeUser('admin_manager'));
  assert.equal((await mgr.post('/api/content/news').send({ heading: 'x', content: 'y' })).status, 403);
  assert.equal((await mgr.get('/api/content/news')).body.news.length, 1);
  assert.equal((await api().get('/api/content/news')).status, 401);
  assert.equal((await admin.delete(`/api/content/news/${created.body.news._id}`)).status, 200);
});
