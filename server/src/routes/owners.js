import { Router } from 'express';
import { Owner, User, UnitModel, House, Payment } from '../models.js';
import { requireRole, httpError, ownRows } from '../auth.js';
import { escapeRegex, dateRange } from './users.js';

const POP = [{ path: 'client', select: '-passwordHash' },
  { path: 'house', populate: { path: 'model', populate: { path: 'phase' } } },
  { path: 'assumedFrom', select: 'ownerId client', populate: { path: 'client', select: 'firstName middleName lastName' } },
  { path: 'application', select: 'photo' }, { path: 'approvedBy', select: 'firstName middleName lastName' }];

// Balance, total paid and full-payment date are always computed from the schedule, never stored.
export function summary(owner) {
  const o = owner.toObject();
  const balance = o.schedule.filter(i => i.status === 'due').reduce((a, i) => a + i.amount, 0);
  const totalPaid = o.schedule.filter(i => i.status === 'paid').reduce((a, i) => a + i.amount, 0);
  const lastPaid = o.schedule.map(i => i.paidAt).filter(Boolean).sort((a, b) => b - a)[0];
  const next = o.schedule.find(i => i.status === 'due');
  return { ...o, balance, totalPaid, nextDue: next ?? null, fullPaymentDate: balance === 0 ? lastPaid ?? null : null };
}

export const ownersRouter = Router();
const staff = requireRole('it_admin', 'admin_manager', 'liaison', 'accounting', 'client');

ownersRouter.get('/', staff, async (req, res) => {
  const { field, q, from, to } = req.query;
  const filter = ownRows(req);
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    if (field === 'ownerId') filter.ownerId = rx;
    if (field === 'ownerName') filter.client = { $in: await User.find({ $or: [{ firstName: rx }, { middleName: rx }, { lastName: rx }] }, '_id') };
    if (field === 'unitName' || field === 'unitType') {
      const models = await UnitModel.find({ [field === 'unitName' ? 'name' : 'unitType']: rx }, '_id');
      filter.house = { $in: await House.find({ model: { $in: models } }, '_id') };
    }
    if (field === 'frequency') filter.frequency = rx;
    if (field === 'accountState') filter.accountState = new RegExp(`^${escapeRegex(q)}$`, 'i');
    if (field === 'ownershipType') filter.ownershipType = new RegExp(`^${escapeRegex(q)}$`, 'i');
  }
  if (field === 'purchaseDate' && (from || to)) filter.purchaseDate = dateRange(from, to);
  if (req.user.role === 'client') filter.accountState = 'Active';
  const owners = await Owner.find(filter).populate(POP).sort({ ownerId: 1 });
  res.json({ owners: owners.map(summary) });
});

ownersRouter.get('/land-title', requireRole('liaison', 'it_admin', 'admin_manager'), async (req, res) => {
  const owners = await Owner.find({ accountState: 'Active' }).populate(POP).sort({ ownerId: 1 });
  res.json({ owners: owners.map(summary) });
});

ownersRouter.patch('/:id/land-title', requireRole('liaison'), async (req, res) => {
  const owner = await Owner.findOne({ _id: req.params.id, accountState: 'Active' });
  if (!owner) throw httpError(404, 'Not found');
  if (typeof req.body.requirementsComplete === 'boolean') owner.landTitle.requirementsComplete = req.body.requirementsComplete;
  if (req.body.release) {
    if (summary(owner).balance > 0) throw httpError(400, 'The land title can only be released when the home is fully paid.');
    if (!owner.landTitle.requirementsComplete) throw httpError(400, 'Mark the land title requirements COMPLETE first.');
    owner.landTitle.state = 'RELEASED';
    owner.landTitle.releasedAt = new Date();
  }
  await owner.save();
  res.json({ owner: summary(owner) });
});

ownersRouter.get('/:id', staff, async (req, res) => {
  const owner = await Owner.findOne({ _id: req.params.id, ...ownRows(req) }).populate(POP);
  if (!owner) throw httpError(404, 'Not found');
  const payments = await Payment.find({ owner: owner._id }).sort({ createdAt: -1 });
  // Every house this person owns or owned, oldest first: the pop-up's HOUSE AVAILED table.
  const houses = await Owner.find({ client: owner.client._id }).populate(POP).sort({ purchaseDate: 1 });
  res.json({ owner: summary(owner), payments, houses: houses.map(summary) });
});
