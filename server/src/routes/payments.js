import { Router } from 'express';
import { Payment, Owner, User, House, nextId, fullName } from '../models.js';
import { requireRole, httpError, ownRows } from '../auth.js';
import { penaltyFor, dueItems } from '../money.js';
import { escapeRegex, dateRange } from './users.js';

export async function issueReceipt({ trxId, type, amount, penalty = 0, received, method = 'Cash', client, owner, application, installments, receivedBy, remarks }) {
  return Payment.create({
    trxId: trxId ?? await nextId('trx', 'TRX-', 4), receiptNo: await nextId('receipt', '', 6),
    type, amount, penalty, received, method, change: received - amount - penalty,
    client, owner, application, installments, receivedBy, remarks,
  });
}

const OWNER_POP = [{ path: 'client', select: 'firstName middleName lastName email' },
  { path: 'house', populate: { path: 'model', select: 'name unitType' } }];

export const paymentsRouter = Router();

paymentsRouter.get('/dues', requireRole(), async (req, res) => {
  if (req.user.role === 'liaison') throw httpError(403, 'You do not have access to this.');
  const [y, m] = String(req.query.month ?? '').split('-').map(Number);
  const now = new Date();
  const end = y && m ? new Date(y, m, 0, 23, 59, 59) : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  const owners = await Owner.find({ ...ownRows(req), accountState: 'Active', schedule: { $elemMatch: { status: 'due', dueDate: { $lte: end } } } }).populate(OWNER_POP);
  const dues = owners.flatMap(o => dueItems(o.schedule, end).map(i => {
    const penalty = penaltyFor(i, now);
    return { owner: o.id, ownerId: o.ownerId, name: fullName(o.client), unit: `${o.house.model.name} ${o.house.code}`,
      frequency: o.frequency, no: i.no, dueDate: i.dueDate, amount: i.amount, penalty, total: i.amount + penalty };
  })).sort((a, b) => a.dueDate - b.dueDate);
  res.json({ dues });
});

paymentsRouter.post('/pay', requireRole('accounting'), async (req, res) => {
  const owner = await Owner.findOne({ _id: req.body.ownerId, accountState: 'Active' });
  if (!owner) throw httpError(409, 'This homeowner account is not active.');
  const count = Math.max(1, Math.floor(Number(req.body.count) || 1));
  const items = owner.schedule.filter(i => i.status === 'due').slice(0, count);
  if (!items.length) throw httpError(409, 'Nothing left to pay. This home is fully paid.');
  const now = new Date();
  const amount = items.reduce((a, i) => a + i.amount, 0);
  const penalty = items.reduce((a, i) => a + penaltyFor(i, now), 0);
  const received = Math.round(Number(req.body.received));
  if (!(received >= amount + penalty)) throw httpError(400, 'INSUFFICIENT AMOUNT!');

  // shortcut: no transaction; a crash between this update and the receipt leaves items paid without a record.
  // Use a transaction if this ever runs on a replica set or Atlas.
  const nos = items.map(i => i.no);
  const trxId = await nextId('trx', 'TRX-', 4);
  const r = await Owner.updateOne(
    { _id: owner._id, accountState: 'Active', $and: nos.map(no => ({ schedule: { $elemMatch: { no, status: 'due' } } })) },
    { $set: { 'schedule.$[i].status': 'paid', 'schedule.$[i].paidAt': now, 'schedule.$[i].trxId': trxId } },
    { arrayFilters: [{ 'i.no': { $in: nos } }] });
  if (!r.modifiedCount) throw httpError(409, 'These installments were already paid.');
  const payment = await issueReceipt({ trxId, type: 'Monthly Amortization', amount, penalty, received, client: owner.client,
    owner: owner._id, installments: nos, receivedBy: req.user._id, remarks: penalty ? 'With Penalty' : 'On time' });
  res.json({ payment });
});

const PAY_POP = [{ path: 'client', select: 'firstName middleName lastName email' }, { path: 'receivedBy', select: 'firstName lastName' },
  { path: 'owner', select: 'ownerId house frequency schedule', populate: { path: 'house', populate: { path: 'model', select: 'name unitType' } } },
  { path: 'application', select: 'appId' }];

// Due date of the first installment paid, and what was still owed right after this payment
// (installment payments: items numbered after the last one paid; others: items not yet paid at that time).
export function withBalance(p) {
  const s = p.owner?.schedule ?? [];
  const last = Math.max(0, ...p.installments);
  const settled = i => (p.installments.length ? i.no <= last : i.paidAt && i.paidAt <= p.createdAt);
  const { schedule, ...owner } = p.owner?.toJSON?.() ?? {};
  return { ...p.toJSON(), owner: p.owner ? owner : p.owner,
    dueDate: s.find(i => i.no === p.installments[0])?.dueDate,
    balance: p.owner ? s.filter(i => !settled(i)).reduce((a, i) => a + i.amount, 0) : undefined };
}

// Search By, as on the decks: transaction ID, owner name, unit name, due date (from/to) or date of payment (from/to).
const rxOf = v => new RegExp(escapeRegex(String(v).trim()), 'i');
async function ownersOfUnit(text) {
  const rx = rxOf(text);
  const houses = (await House.find().populate('model', 'name')).filter(h => rx.test(`${h.model?.name} ${h.code}`));
  return Owner.find({ house: { $in: houses } }, '_id');
}
async function clientsNamed(text) {
  const words = String(text).trim().split(/\s+/).filter(Boolean).map(w => new RegExp(escapeRegex(w), 'i'));
  return User.find({ $and: words.map(rx => ({ $or: [{ firstName: rx }, { middleName: rx }, { lastName: rx }] })) }, '_id');
}

paymentsRouter.get('/', requireRole(), async (req, res) => {
  const { q, from, to, trxId, name, unit, dueFrom, dueTo } = req.query;
  const filter = ownRows(req);
  if (req.user.role === 'liaison') throw httpError(403, 'You do not have access to this.');
  if (from || to) filter.createdAt = dateRange(from, to);
  if (trxId) filter.trxId = rxOf(trxId);
  if (name) filter.client = { ...filter.client && { $eq: filter.client }, $in: await clientsNamed(name) };
  if (unit) filter.owner = { $in: await ownersOfUnit(unit) };
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    const clients = await User.find({ $or: [{ firstName: rx }, { lastName: rx }] }, '_id');
    const owners = await Owner.find({ ownerId: rx }, '_id');
    filter.$or = [{ trxId: rx }, { receiptNo: rx }, { client: { $in: clients } }, { owner: { $in: owners } }];
  }
  if (req.query.owner) filter.owner = String(req.query.owner);
  const due = dateRange(dueFrom, dueTo);
  const payments = (await Payment.find(filter).populate(PAY_POP).sort({ createdAt: -1 })).map(withBalance)
    .filter(p => !(dueFrom || dueTo) || (p.dueDate && !(due.$gte && p.dueDate < due.$gte) && !(due.$lte && p.dueDate > due.$lte)));
  res.json({ payments, total: payments.reduce((a, p) => a + p.amount + p.penalty, 0) });
});

paymentsRouter.get('/:trxId', requireRole(), async (req, res) => {
  const payment = await Payment.findOne({ trxId: req.params.trxId, ...ownRows(req) }).populate(PAY_POP);
  if (!payment) throw httpError(404, 'Not found');
  res.json({ payment });
});
