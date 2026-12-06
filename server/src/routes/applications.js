import { Router } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { Application, House, UnitModel, Owner, Otp, User, REQUIREMENTS, STAFF, nextId } from '../models.js';
import { requireRole, httpError, signToken, verifyToken, ownRows } from '../auth.js';
import { requirements, verifyMagic, sendFile } from '../upload.js';
import { sendMail } from '../mail.js';
import { buildSchedule } from '../money.js';
import { createAccount, escapeRegex, pick, dateRange } from './users.js';
import { issueReceipt } from './payments.js';

const FORM = ['firstName', 'middleName', 'lastName', 'sex', 'birthdate', 'citizenship', 'maritalStatus', 'phone1', 'phone2',
  'currentAddress', 'permanentAddress', 'employmentStatus', 'occupation', 'employer', 'monthlyIncome'];
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const HOUSE_GONE = 'House is no longer available';
const POPULATE = { path: 'house', populate: { path: 'model', populate: { path: 'phase', select: 'name' } } };

export const applicationsRouter = Router();
const liaison = requireRole('liaison');

// --- Email verification ------------------------------------------------------
applicationsRouter.post('/otp', liaison, async (req, res) => {
  const email = String(req.body.email ?? '').toLowerCase().trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw httpError(400, 'Enter a valid email address.');
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await Otp.deleteMany({ email });
  await Otp.create({ email, codeHash: sha(code), expiresAt: new Date(Date.now() + 10 * 60 * 1000) });
  const { demo } = await sendMail(email, 'Verify New Account',
    `Please verify your email: ${email}. To verify and continue please use the 6-Digit OTP Code below:\n${code}`);
  res.json({ message: 'A 6-digit OTP has been sent to your email, please enter the code below to continue.', demo });
});

applicationsRouter.post('/otp/verify', liaison, async (req, res) => {
  const email = String(req.body.email ?? '').toLowerCase().trim();
  const otp = await Otp.findOne({ email });
  if (!otp || otp.expiresAt < new Date()) throw httpError(400, 'The code has expired. Please resend the code.');
  if (otp.attempts >= 5) throw httpError(429, 'Too many wrong codes. Please resend the code.');
  if (otp.codeHash !== sha(req.body.code)) {
    await Otp.updateOne({ _id: otp._id }, { $inc: { attempts: 1 } });
    throw httpError(400, 'Incorrect code!');
  }
  await Otp.deleteOne({ _id: otp._id });
  res.json({ otpToken: signToken({ email, purpose: 'apply' }, '15m') });
});

// A client acquires another unit only once every home they own is fully paid.
export const UNPAID_HOME = 'This client still has a home that is not fully paid. Another unit can be acquired only after it is paid in full.';
async function assertPaidUp(client) {
  if (await Owner.exists({ client, accountState: 'Active', 'schedule.status': 'due' })) throw httpError(409, UNPAID_HOME);
}

// One application at a time: a client with one still Pending or For Payment cannot start another.
export const PENDING_APPLICATION = 'This client already has a pending application. Finish or cancel it first.';
async function assertNoPendingApplication(client) {
  if (await Application.exists({ client, status: { $in: ['Pending', 'For Payment'] } })) throw httpError(409, PENDING_APPLICATION);
}

// Resolves the buyer for an application or assumption: a verified new email, or an existing client.
export async function resolveClient(body) {
  if (body.existingUserId) {
    const user = await User.findOne({ _id: body.existingUserId, role: 'client', status: 'active' });
    if (!user) throw httpError(400, 'Choose an existing client account.');
    await assertPaidUp(user._id);
    return { user };
  }
  const claims = verifyToken(body.otpToken);
  if (claims?.purpose !== 'apply') throw httpError(400, 'Verify the applicant\'s email with the OTP first.');
  if (await User.exists({ email: claims.email })) throw httpError(409, 'This email already has an account. Choose EXISTING USER.');
  return { email: claims.email };
}

const holdHouse = id => House.findOneAndUpdate({ _id: id, status: 'available' }, { status: 'reserved' }, { new: true });
const releaseHouse = id => House.updateOne({ _id: id, status: 'reserved' }, { status: 'available' });

// --- Create (liaison) --------------------------------------------------------
const reqFiles = requirements.fields([{ name: 'photo', maxCount: 1 }, ...REQUIREMENTS.map(name => ({ name, maxCount: 1 }))]);

applicationsRouter.post('/', liaison, reqFiles, verifyMagic, async (req, res) => {
  let formData;
  try { formData = pick(JSON.parse(req.body.form ?? '{}'), FORM); } catch { throw httpError(400, 'The application form is not valid.'); }
  if (!formData.firstName || !formData.lastName) throw httpError(400, 'First name and last name are required.');
  const needed = REQUIREMENTS.filter(r => r !== 'marriageCert' || formData.maritalStatus === 'Married');
  const missing = needed.filter(r => !req.files?.[r]);
  if (missing.length) throw httpError(400, `Please upload all requirements (missing: ${missing.join(', ')}).`);
  const buyer = await resolveClient(req.body);
  if (buyer.user) await assertNoPendingApplication(buyer.user._id);

  const house = await holdHouse(req.body.houseId);
  if (!house) throw httpError(409, HOUSE_GONE);
  let created;
  try {
    const { user, demo } = buyer.user ? { user: buyer.user, demo: null } : await createAccount({ ...formData, email: buyer.email }, 'client');
    created = !buyer.user && user;
    const application = await Application.create({
      appId: await nextId('application', 'APP-', 4), client: user._id, house: house._id,
      form: { ...formData, email: user.email }, status: 'For Payment', createdBy: req.user._id,
      paymentMethod: req.body.paymentMethod || 'Cash', photo: req.files.photo?.[0]?.filename,
      requirements: needed.map(type => ({ type, file: req.files[type][0].filename })),
    });
    await sendMail(user.email, 'Your application has been submitted',
      `Your application ${application.appId} has been submitted. Pay the reservation fee to the cashier to reserve your unit.`);
    res.status(201).json({ application, demo });
  } catch (err) {
    await releaseHouse(house._id);
    if (created) await User.deleteOne({ _id: created._id });
    throw err;
  }
});

// --- Client avails a unit ------------------------------------------------------
applicationsRouter.post('/avail', requireRole('client'), async (req, res) => {
  const house = await House.findOne({ _id: req.body.houseId, status: 'available' });
  if (!house) throw httpError(409, HOUSE_GONE);
  await assertPaidUp(req.user._id);
  await assertNoPendingApplication(req.user._id);
  const application = await Application.create({
    appId: await nextId('application', 'APP-', 4), client: req.user._id, house: house._id,
    form: { ...pick(req.user.toObject(), FORM), email: req.user.email }, status: 'Pending',
  });
  res.status(201).json({ application });
});

applicationsRouter.patch('/:id/for-payment', liaison, async (req, res) => {
  const app = await Application.findOne({ _id: req.params.id, status: 'Pending' });
  if (!app) throw httpError(409, 'Only a Pending application can be moved to For Payment.');
  if (!await holdHouse(app.house)) throw httpError(409, HOUSE_GONE);
  const updated = await Application.findOneAndUpdate({ _id: app._id, status: 'Pending' }, { status: 'For Payment' }, { new: true });
  if (!updated) { await releaseHouse(app.house); throw httpError(409, 'The application was changed by someone else.'); }
  res.json({ application: updated });
});

applicationsRouter.patch('/:id/cancel', liaison, async (req, res) => {
  const application = await Application.findOneAndUpdate({ _id: req.params.id, status: { $in: ['Pending', 'For Payment'] } },
    { status: 'Cancelled', cancelledAt: new Date() });
  if (!application) throw httpError(409, 'Only a Pending or For Payment application can be cancelled.');
  if (application.status === 'For Payment') await releaseHouse(application.house);
  res.json({ ok: true });
});

// --- Reservation fee (accounting) ---------------------------------------------
export async function createOwner({ client, house, model, application, start = new Date(), schedule, extra = {} }) {
  return Owner.create({
    ownerId: await nextId('owner', 'OWN-', 4), client, house, application, price: model.price,
    reservationFee: model.reservationFee, purchaseDate: start, frequency: model.paymentFrequency, yearsToPay: model.yearsToPay,
    schedule: schedule ?? buildSchedule({ financed: model.price - model.reservationFee, frequency: model.paymentFrequency, years: model.yearsToPay, start }),
    ...extra,
  });
}

applicationsRouter.post('/:id/reservation-payment', requireRole('accounting'), async (req, res) => {
  const app = await Application.findById(req.params.id).populate({ path: 'house', populate: 'model' });
  if (!app) throw httpError(404, 'Not found');
  if (app.status !== 'For Payment') throw httpError(409, 'This application is not waiting for a reservation payment.');
  const amount = app.house.model.reservationFee, received = Math.round(Number(req.body.received));
  if (!(received >= amount)) throw httpError(400, 'INSUFFICIENT AMOUNT!');
  await assertPaidUp(app.client); // an older application may predate a home bought since
  const now = new Date();
  if (!await Application.findOneAndUpdate({ _id: app._id, status: 'For Payment' }, { status: 'Approved', approvedAt: now, paidAt: now }))
    throw httpError(409, 'This reservation fee was already paid.');
  await House.updateOne({ _id: app.house._id }, { status: 'sold' });
  const owner = await createOwner({ client: app.client, house: app.house._id, model: app.house.model, application: app._id, start: now });
  const payment = await issueReceipt({ type: 'Reservation Fee', amount, received, client: app.client, owner: owner._id,
    application: app._id, receivedBy: req.user._id, remarks: 'Reservation', method: app.paymentMethod });
  res.json({ payment, owner });
});

// --- Assumption of a unit (liaison) ------------------------------------------
// JSON, or multipart with the buyer's photo and the signed agreement (the form then arrives as a JSON string).
const assumeFiles = requirements.fields([{ name: 'photo', maxCount: 1 }, { name: 'agreement', maxCount: 1 }, ...REQUIREMENTS.map(name => ({ name, maxCount: 1 }))]);

applicationsRouter.post('/assume', liaison, assumeFiles, verifyMagic, async (req, res) => {
  if (typeof req.body.form === 'string') {
    try { req.body.form = JSON.parse(req.body.form); } catch { throw httpError(400, 'The assumption form is not valid.'); }
  }
  const old = await Owner.findOne({ _id: req.body.ownerId, accountState: 'Active' }).populate({ path: 'house', populate: 'model' });
  if (!old) throw httpError(409, 'This homeowner account is not active.');
  const remaining = old.schedule.filter(i => i.status === 'due');
  if (!remaining.length) throw httpError(400, 'This home is fully paid and cannot be assumed.');
  const fee = Math.round(Number(req.body.transferFee)), received = Math.round(Number(req.body.received));
  if (!(fee >= 0)) throw httpError(400, 'Enter the transfer fee.');
  if (!(received >= fee)) throw httpError(400, 'INSUFFICIENT AMOUNT!');
  if (!req.files?.agreement) throw httpError(400, 'Attach a photo of the signed assumption agreement.');
  const buyer = await resolveClient(req.body);
  const married = (buyer.user?.maritalStatus ?? req.body.form?.maritalStatus) === 'Married';
  const needed = REQUIREMENTS.filter(r => r !== 'marriageCert' || married);
  const missing = needed.filter(r => !req.files?.[r]);
  if (missing.length) throw httpError(400, `Please upload all requirements (missing: ${missing.join(', ')}).`);
  if (buyer.user?._id.equals(old.client)) throw httpError(400, 'The assuming buyer must be a different person.');
  if (!await Owner.findOneAndUpdate({ _id: old._id, accountState: 'Active' }, { accountState: 'Inactive' }))
    throw httpError(409, 'This homeowner account is not active.');
  let created;
  try {
    const { user, demo } = buyer.user ? { user: buyer.user, demo: null }
      : await createAccount({ ...pick(req.body.form ?? {}, FORM), email: buyer.email }, 'client');
    created = !buyer.user && user;
    const owner = await createOwner({ client: user._id, house: old.house._id, model: old.house.model,
      schedule: remaining.map(i => ({ no: i.no, dueDate: i.dueDate, amount: i.amount, status: 'due' })),
      extra: { ownershipType: 'Assumed', assumedFrom: old._id, transferFee: fee, approvedBy: req.user._id, photo: req.files?.photo?.[0]?.filename, agreement: req.files?.agreement?.[0]?.filename,
        requirements: needed.map(type => ({ type, file: req.files[type][0].filename })), price: old.price, reservationFee: old.reservationFee,
        frequency: old.frequency, yearsToPay: old.yearsToPay } });
    const payment = await issueReceipt({ type: 'Transfer Fee', amount: fee, received, client: user._id, owner: owner._id,
      receivedBy: req.user._id, remarks: 'Assumption Confirmed', method: req.body.paymentMethod || 'Cash' });
    res.status(201).json({ owner, payment, demo });
  } catch (err) {
    await Owner.updateOne({ _id: old._id }, { accountState: 'Active' });
    if (created) await User.deleteOne({ _id: created._id });
    throw err;
  }
});

// --- Read ----------------------------------------------------------------------
async function houseIdsFor(field, q) {
  const key = field === 'unitName' ? 'name' : 'unitType';
  const models = await UnitModel.find({ [key]: new RegExp(escapeRegex(q), 'i') }, '_id');
  return (await House.find({ model: { $in: models } }, '_id')).map(h => h._id);
}

applicationsRouter.get('/', requireRole(), async (req, res) => {
  const { field, q, from, to } = req.query;
  const filter = ownRows(req);
  const rx = q && new RegExp(escapeRegex(q), 'i');
  if (field === 'appId' && q) filter.appId = rx;
  if (field === 'applicant' && q) filter.$or = [{ 'form.firstName': rx }, { 'form.lastName': rx }, { 'form.middleName': rx }];
  if (field === 'status' && q) filter.status = new RegExp(`^${escapeRegex(q)}$`, 'i');
  if ((field === 'unitName' || field === 'unitType') && q) filter.house = { $in: await houseIdsFor(field, q) };
  if (field === 'applicationDate' && (from || to)) filter.createdAt = dateRange(from, to);
  if (field === 'paymentDate' && (from || to)) filter.paidAt = dateRange(from, to);
  res.json({ applications: await Application.find(filter).populate(POPULATE).sort({ createdAt: -1 }) });
});

applicationsRouter.get('/files/:file', requireRole(), async (req, res) => {
  const file = path.basename(req.params.file);
  const app = await Application.exists({ ...ownRows(req), $or: [{ 'requirements.file': file }, { photo: file }] })
    || await Owner.exists({ ...ownRows(req), $or: [{ photo: file }, { agreement: file }, { 'requirements.file': file }] });
  if (!app) throw httpError(404, 'Not found');
  await sendFile('req', file, res);
});

applicationsRouter.get('/:id', requireRole(), async (req, res) => {
  const application = await Application.findOne({ _id: req.params.id, ...ownRows(req) }).populate(POPULATE);
  if (!application) throw httpError(404, 'Not found');
  res.json({ application });
});

export { STAFF };
