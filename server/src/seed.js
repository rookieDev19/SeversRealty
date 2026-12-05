// Wipes the database and loads demo data taken from the prototype decks. Run: npm run seed
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, Phase, UnitModel, House, Application, Owner, Request, News, Settings, nextId } from './models.js';
import { createOwner } from './routes/applications.js';
import { issueReceipt } from './routes/payments.js';
import { penaltyFor } from './money.js';
// Mongoose drops createdAt from updates (it is immutable), so backdated receipts are written straight to the collection.
const backdate = (doc, at) => doc.collection.updateOne({ _id: doc._id }, { $set: { createdAt: at } });
import { readFileSync } from 'node:fs';
import { saveFile } from './upload.js';

// The applicant photo from the decks' APPLICATION FORM, stored like an uploaded photo.
const DEMO_PHOTO = 'demo-applicant.jpg';
// The seeded assumption's signed agreement (drawn for this demo, in the decks' wording), stored like an upload.
const DEMO_AGREEMENT = 'demo-assumption-agreement.png';

const PASSWORD = 'Passw0rd!';
const peso = n => Math.round(n * 100);

await mongoose.connect(process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/severs');
// Drop each collection, not the database: an Atlas user with only read and write access may not drop a database.
for (const c of await mongoose.connection.db.collections()) await c.drop();
await mongoose.connection.syncIndexes();
await saveFile('req', DEMO_PHOTO, readFileSync(new URL('../../client/public/img/applicant.jpg', import.meta.url)));
await saveFile('req', DEMO_AGREEMENT, readFileSync(new URL('../seed-files/assumption-agreement.png', import.meta.url)));
const passwordHash = await bcrypt.hash(PASSWORD, 10);

async function user(role, email, firstName, middleName, lastName, extra = {}) {
  return User.create({ userId: await nextId('user', 'USR-', 5), role, email, firstName, middleName, lastName, passwordHash,
    sex: 'Male', maritalStatus: 'Single', citizenship: 'Filipino', birthdate: new Date('1994-06-12'), phone1: '09123456789',
    currentAddress: '0884, Cabrera Street, Barangay Balangasan, Pagadian City', permanentAddress: '0884, Cabrera Street, Barangay Balangasan, Pagadian City', ...extra });
}

const staff = {
  it: await user('it_admin', 'martin@severs.test', 'Martin', 'Reo', 'Cuneta'),
  manager: await user('admin_manager', 'balito@severs.test', 'Kristian', 'Y', 'Balito'),
  liaison: await user('liaison', 'antonio@severs.test', 'Antonio', 'Morales', 'Santos'),
  accounting: await user('accounting', 'kristian@severs.test', 'Kristian', 'R', 'Balito'),
};
const clientInfo = { employmentStatus: 'Employed', occupation: 'Office Clerk', employer: 'City Hall', monthlyIncome: 50000 };
const clients = {
  juan: await user('client', 'juan@severs.test', 'Juan', 'Orn', 'Dela Cruz', clientInfo),
  maria: await user('client', 'maria.santos@severs.test', 'Maria', '', 'Santos', { ...clientInfo, sex: 'Female', maritalStatus: 'Married' }),
  elaine: await user('client', 'elaine@severs.test', 'Elaine', '', 'de Leon', { ...clientInfo, sex: 'Female' }),
  mayumi: await user('client', 'mayumi@severs.test', 'Mayumi', '', 'Reyes', { ...clientInfo, sex: 'Female' }),
  kidlat: await user('client', 'kidlat@severs.test', 'Kidlat', '', 'Santos', clientInfo),
  sandro: await user('client', 'sandro@severs.test', 'Sandro', '', 'Marcos', clientInfo),
};

const utilities = { electric: 'Zamzureco', water: 'Pamana Waters', trash: 'Daily Pickup' };
const rules = { pets: 'Pet Allowed', quietHours: '10:30 PM – 5:30 AM', amenities: 'Playground' };
const phases = {};
for (const n of [1, 2, 3]) phases[n] = await Phase.create({ name: `Phase ${n}`, location: 'Pagadian City, Zamboanga Del Sur', utilities, rules });

// [name, type, phase, price, reservation fee, years, photo, built, beds, baths, storeys, lot sqm, floor sqm, houses]
const MODELS = [
  ['Zaara', 'Rowhouse', 1, 650_000, 5_000, 40, 'zaara.jpg', '2025-10-02', 1, 1, 1, 60, 30, 10],
  ['Zuri', 'Single-Detached', 1, 1_300_000, 50_000, 20, 'zuri.jpg', '2025-11-15', 2, 1, 1, 120, 60, 5],
  ['Zyrell', 'Single-Detached', 1, 1_500_000, 60_000, 20, 'zyrell.jpg', '2026-01-20', 3, 2, 2, 160, 90, 5],
  ['Ziva', 'Single-Detached', 1, 1_250_000, 30_000, 20, 'ziva.png', '2026-02-10', 2, 1, 1, 100, 50, 4],
  ['Zaria', 'Single-Detached', 1, 1_350_000, 30_000, 20, 'zaria.jpg', '2026-03-05', 2, 1, 1, 110, 55, 4],
  ['Amara', 'Single-Detached', 1, 1_400_000, 30_000, 20, 'amara.png', '2026-04-12', 2, 1, 1, 120, 60, 3],
  ['Zoya', 'Duplex', 2, 1_600_000, 45_000, 25, 'zoya.jpg', '2026-05-01', 3, 2, 2, 140, 80, 4],
  ['Zaria Duplex', 'Duplex', 2, 1_650_000, 50_000, 25, 'zaria-duplex.jpg', '2026-05-20', 3, 2, 2, 140, 85, 4],
  ['Zeina', 'Duplex', 2, 1_700_000, 50_000, 25, 'zeina.jpg', '2026-06-15', 3, 2, 2, 150, 90, 4],
  ['Sheena', 'Single-Detached', 2, 1_525_000, 15_000, 35, 'sheena.jpg', '2026-02-01', 2, 1, 1, 120, 70, 9],
  ['Zaragoza', 'Duplex', 3, 1_200_000, 15_000, 25, 'zaragoza.jpg', '2026-07-01', 2, 1, 2, 100, 70, 4],
  ['Angeli', 'Duplex', 3, 1_450_000, 20_000, 25, 'angeli.jpg', '2026-07-20', 3, 2, 2, 120, 80, 4],
  ['Tanza', 'Rowhouse', 3, 900_000, 30_000, 30, 'tanza.jpg', '2026-08-10', 1, 1, 1, 60, 36, 6],
  ['Aimee', 'Rowhouse', 3, 950_000, 35_000, 30, 'aimee.jpg', '2026-08-25', 2, 1, 1, 60, 40, 6],
  ['Paniqui', 'Single-Detached', 3, 1_100_000, 30_000, 20, 'paniqui.jpg', '2026-09-05', 2, 1, 1, 100, 50, 4],
  ['Mora', 'Triplex', 3, 1_300_000, 15_000, 30, 'mora.jpg', '2026-09-20', 2, 1, 2, 80, 70, 3],
  ['Nova', 'Triplex', 3, 1_350_000, 17_000, 30, 'nova.jpg', '2026-10-01', 2, 1, 2, 80, 72, 3],
  ['Sora', 'Triplex', 3, 1_400_000, 20_000, 30, 'sora.jpg', '2026-10-15', 3, 2, 2, 85, 78, 3],
];
// Interior photos from the decks (client/public/img/rooms): a living room, one bedroom per bedroom (up to 4), the patio on two storeys.
// The subdivision plan from the decks, cropped to the map.
const UNIT_MAP = '/img/unit-map.jpg';
const rooms = (beds, storeys, n) => [`living-room-${n % 2 + 1}`, ...Array.from({ length: Math.min(beds, 4) }, (_, b) => `bedroom-${(n + b) % 4 + 1}`),
  ...(storeys > 1 ? ['patio'] : [])].map(f => `/img/rooms/${f}.jpg`);
const models = {}, houses = {};
for (const [name, unitType, ph, price, fee, years, photo, built, bedrooms, bathrooms, storeys, lotArea, floorArea, count] of MODELS) {
  const m = await UnitModel.create({ homeId: await nextId('home', 'HOME00101', 2), name, unitType, phase: phases[ph], location: `Phase ${ph}, Pagadian City, Zamboanga Del Sur`,
    price: peso(price), reservationFee: peso(fee), yearsToPay: years, paymentFrequency: 'Monthly', dateBuilt: new Date(built),
    photos: [`/img/${photo}`, ...rooms(bedrooms, storeys, Object.keys(models).length)], mapImage: UNIT_MAP, bedrooms, bathrooms, storeys, lotArea, floorArea });
  models[name] = m;
  const prefix = name[0].toUpperCase() + (name.includes('Duplex') ? 'D' : '');
  houses[name] = [];
  for (let i = 1; i <= count; i++) houses[name].push(await House.create({ model: m, code: `${prefix}-${String(i).padStart(2, '0')}` }));
}

async function application(client, modelName, idx, status, date) {
  const house = houses[modelName][idx];
  const app = await Application.create({ appId: await nextId('application', 'APP-', 4), client, house, status,
    form: { ...client.toObject(), email: client.email }, createdBy: staff.liaison._id, paymentMethod: 'Cash',
    photo: DEMO_PHOTO, createdAt: date, ...(status === 'Cancelled' && { cancelledAt: date }) });
  if (status === 'For Payment') await House.updateOne({ _id: house._id }, { status: 'reserved' });
  return app;
}

// An approved buyer: reservation receipt, owner, and `paidCount` installments paid (late ones carry the 3% penalty).
async function homeowner(client, modelName, idx, start, paidCount, lateNos = []) {
  const model = models[modelName], house = houses[modelName][idx];
  const app = await application(client, modelName, idx, 'Approved', start);
  await Application.updateOne({ _id: app._id }, { approvedAt: start, paidAt: start });
  await House.updateOne({ _id: house._id }, { status: 'sold' });
  const owner = await createOwner({ client: client._id, house: house._id, model, application: app._id, start });
  await backdate(await issueReceipt({ type: 'Reservation Fee', amount: model.reservationFee, received: model.reservationFee, client: client._id,
    owner: owner._id, application: app._id, receivedBy: staff.accounting._id, remarks: 'Reservation' }), start);
  for (const item of owner.schedule.slice(0, paidCount)) {
    const paidOn = new Date(item.dueDate.getTime() + (lateNos.includes(item.no) ? 5 : 0) * 86400000);
    const penalty = penaltyFor(item, paidOn);
    const p = await issueReceipt({ type: 'Monthly Amortization', amount: item.amount, penalty, received: item.amount + penalty,
      client: client._id, owner: owner._id, installments: [item.no], receivedBy: staff.accounting._id, remarks: penalty ? 'With Penalty' : 'On time' });
    await backdate(p, paidOn);
    Object.assign(item, { status: 'paid', paidAt: paidOn, trxId: p.trxId });
  }
  await owner.save();
  return owner;
}

// Pays off everything still due in one receipt: a client may acquire another unit only once their homes are fully paid.
async function payInFull(owner, on) {
  const due = owner.schedule.filter(i => i.status === 'due'), total = due.reduce((a, i) => a + i.amount, 0);
  const p = await issueReceipt({ type: 'Monthly Amortization', amount: total, received: total, client: owner.client, owner: owner._id,
    installments: due.map(i => i.no), receivedBy: staff.accounting._id, remarks: 'Fully paid' });
  await backdate(p, on);
  for (const item of due) Object.assign(item, { status: 'paid', paidAt: on, trxId: p.trxId });
  await owner.save();
}

const juanFirst = await homeowner(clients.juan, 'Zaara', 0, new Date('2026-02-10'), 2);
await payInFull(juanFirst, new Date('2026-04-25'));
const mariaFirst = await homeowner(clients.maria, 'Zuri', 0, new Date('2026-02-15'), 1);
await payInFull(mariaFirst, new Date('2026-04-10'));
const elaine = await homeowner(clients.elaine, 'Paniqui', 0, new Date('2025-06-01'), 0);
// Elaine paid in full, with the land-title requirements complete, for the land-title demo.
elaine.landTitle.requirementsComplete = true;
await payInFull(elaine, new Date('2026-10-21'));

// An assumption, as POST /applications/assume does it: Sandro paid 3 months, then Mayumi took over the rest for a transfer fee.
const sandro = await homeowner(clients.sandro, 'Sheena', 1, new Date('2026-03-05'), 3);
await sandro.updateOne({ accountState: 'Inactive' });
const assumedOn = new Date('2026-09-20'), transferFee = 10_000_00;
const mayumi = await createOwner({ client: clients.mayumi._id, house: sandro.house, model: models.Sheena, start: assumedOn,
  schedule: sandro.schedule.filter(i => i.status === 'due').map(i => ({ no: i.no, dueDate: i.dueDate, amount: i.amount, status: 'due' })),
  extra: { ownershipType: 'Assumed', assumedFrom: sandro._id, transferFee, approvedBy: staff.liaison._id, photo: DEMO_PHOTO, agreement: DEMO_AGREEMENT, price: sandro.price, reservationFee: sandro.reservationFee,
    frequency: sandro.frequency, yearsToPay: sandro.yearsToPay } });
const fee = await issueReceipt({ type: 'Transfer Fee', amount: transferFee, received: transferFee, client: clients.mayumi._id,
  owner: mayumi._id, receivedBy: staff.liaison._id, remarks: 'Assumption Confirmed' });
await backdate(fee, assumedOn);

// Owners of more than one unit: Juan holds three, Maria two, each bought after the one before was paid off.
// Added last so the earlier owner IDs stay put.
const juanSecond = await homeowner(clients.juan, 'Zoya', 0, new Date('2026-05-03'), 2);
await payInFull(juanSecond, new Date('2026-08-01'));
await homeowner(clients.juan, 'Tanza', 0, new Date('2026-08-12'), 3, [2]);
await homeowner(clients.maria, 'Zaria', 0, new Date('2026-04-20'), 7);

await application(clients.elaine, 'Zuri', 1, 'Pending', new Date('2026-10-25')); // Elaine's home is paid off, so she may apply
await application(clients.kidlat, 'Zyrell', 1, 'For Payment', new Date('2026-10-16'));
await application(clients.sandro, 'Sheena', 0, 'Cancelled', new Date('2026-10-17'));

const now = new Date();
await Request.create([
  { client: clients.juan._id, name: 'Juan Orn Dela Cruz', email: clients.juan.email, type: 'Water Supply / Water Leakage', details: 'Low water pressure every morning.', status: 'Under Review' },
  { client: clients.maria._id, name: 'Maria Santos', email: clients.maria.email, type: 'Garbage Collection', details: 'Garbage was not collected on our street.', status: 'Resolved', receivedAt: now, resolvedAt: now, handledBy: staff.manager._id },
  { client: clients.juan._id, name: 'Juan Orn Dela Cruz', email: clients.juan.email, type: 'Drainage / Flooding', details: 'Canal in front of Z-01 is clogged.', status: 'In Progress', receivedAt: now, handledBy: staff.manager._id },
]);

await News.create([
  { heading: 'Celebrating 10-Years in Construction', tags: 'News, Team', author: staff.it._id, image: '/img/zaara.jpg',
    content: 'For a decade, Sever Construction has been serving our community as a full-service, relationship-based construction firm. We thank our homeowners and partners for building with us.' },
  { heading: 'Sever Construction: How It All Began', tags: 'News, Team', author: staff.it._id,
    content: 'Sever Construction started with one goal: to offer great service at competitive prices. Hard work and strong relationships made it the developer it is today.' },
]);

await Settings.create({ _id: 'site', globe: '09531231231', tnt: '09123455555', tm: '09565612312',
  email: 'severs_developmentpag.city@gmail.com', social: ['https://facebook.com/severs_construction'],
  about: 'The Sever’s Realty Development Management System is designed to manage housing applications, payments, homeowners, and service requests efficiently.' });

for (const [name, model] of Object.entries({ User, Phase, UnitModel, House, Application, Owner, Request, News })) {
  console.log(`${name.padEnd(12)} ${await model.countDocuments()}`);
}
console.log(`\nAll demo accounts use the password ${PASSWORD}`);
await mongoose.disconnect();
