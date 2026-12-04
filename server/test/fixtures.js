// Shared builders for application/payment tests.
import { Phase, UnitModel, House } from '../src/models.js';

export const PNG = Buffer.from('89504E470D0A1A0A0000000D49484452', 'hex');
export const REQS = ['govId', 'birthCert', 'certEmployment', 'payslips', 'proofBilling'];

export async function makeHouse(o = {}) {
  const phase = await Phase.create({ name: 'Phase 1' });
  const model = await UnitModel.create({ homeId: `H-${Math.random()}`, name: 'Zaara', unitType: 'Rowhouse', phase, price: 650_000_00,
    reservationFee: 5_000_00, yearsToPay: 1, paymentFrequency: 'Monthly', ...o });
  return House.create({ model, code: `Z-${Math.random().toString(36).slice(2, 7)}` });
}

export async function otpToken(agent, email) {
  const sent = await agent.post('/api/applications/otp').send({ email });
  if (sent.status !== 200) throw new Error(`otp send ${sent.status} ${sent.text}`);
  const code = sent.body.demo.match(/\b(\d{6})\b/)[1];
  const res = await agent.post('/api/applications/otp/verify').send({ email, code });
  if (res.status !== 200) throw new Error(`otp verify ${res.status} ${res.text}`);
  return res.body.otpToken;
}

export const form = (o = {}) => ({ firstName: 'Juan', middleName: 'Orn', lastName: 'Dela Cruz', sex: 'Male',
  birthdate: '1994-11-22', maritalStatus: 'Single', phone1: '09123456777', currentAddress: 'Pagadian City',
  employmentStatus: 'Employed', occupation: 'Office Clerk', employer: 'City Hall', monthlyIncome: 50000, ...o });

export function submit(agent, { house, token, existingUserId, formData = form(), files = REQS }) {
  let r = agent.post('/api/applications').field('form', JSON.stringify(formData)).field('houseId', String(house._id));
  if (token) r = r.field('otpToken', token);
  if (existingUserId) r = r.field('existingUserId', String(existingUserId));
  for (const f of files) r = r.attach(f, PNG, { filename: `${f}.png`, contentType: 'image/png' });
  return r;
}

// Liaison submits for a brand-new applicant, accounting pays the reservation fee → returns owner id.
export async function approvedOwner({ liaison, accounting, email, house }) {
  const app = await submit(liaison, { house, token: await otpToken(liaison, email) });
  if (app.status !== 201) throw new Error(`submit ${app.status} ${app.text}`);
  const pay = await accounting.post(`/api/applications/${app.body.application._id}/reservation-payment`).send({ received: 5_000_00 });
  if (pay.status !== 200) throw new Error(`pay ${pay.status} ${pay.text}`);
  return { application: app.body.application, payment: pay.body.payment, ownerId: pay.body.owner._id };
}
