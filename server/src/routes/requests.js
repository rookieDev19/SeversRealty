import { Router } from 'express';
import { Request, REQUEST_TYPES, fullName } from '../models.js';
import { requireRole, httpError, ownRows } from '../auth.js';
import { escapeRegex, dateRange } from './users.js';

// action → [allowed current statuses, new status, date field]
const MOVES = {
  receive: [['Under Review'], 'In Progress', 'receivedAt'],
  resolve: [['In Progress'], 'Resolved', 'resolvedAt'],
  cancel: [['Under Review', 'In Progress'], 'Cancelled', 'cancelledAt'],
};

export const requestsRouter = Router();

requestsRouter.get('/types', (req, res) => res.json({ types: REQUEST_TYPES }));

requestsRouter.get('/', requireRole(), async (req, res) => {
  const { field, q, from, to } = req.query;
  const filter = ownRows(req);
  if (field === 'status' && q) filter.status = new RegExp(`^${escapeRegex(q)}$`, 'i');
  if (field === 'type' && q) filter.type = new RegExp(escapeRegex(q), 'i');
  if (field === 'name' && q) filter.name = new RegExp(escapeRegex(q), 'i');
  if (field === 'date' && (from || to)) filter.createdAt = dateRange(from, to);
  res.json({ requests: await Request.find(filter).sort({ createdAt: -1 }) });
});

requestsRouter.post('/', requireRole('client'), async (req, res) => {
  if (!REQUEST_TYPES.includes(req.body.type)) throw httpError(400, 'Choose a complaint or request type.');
  const request = await Request.create({ client: req.user._id, name: fullName(req.user), email: req.user.email,
    type: req.body.type, details: String(req.body.details ?? '').slice(0, 2000) });
  res.status(201).json({ request });
});

requestsRouter.patch('/:id', requireRole('it_admin', 'admin_manager'), async (req, res) => {
  const move = MOVES[req.body.action];
  if (!move) throw httpError(400, 'Unknown action.');
  const [from, to, dateField] = move;
  const request = await Request.findOneAndUpdate({ _id: req.params.id, status: { $in: from } },
    { status: to, [dateField]: new Date(), handledBy: req.user._id }, { new: true });
  if (!request) throw httpError(400, `This request cannot be moved to ${to} from its current status.`);
  res.json({ request });
});
