import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User, STAFF, nextId, fullName } from '../models.js';
import { requireRole, httpError, hashPassword, tempPassword, checkPassword } from '../auth.js';
import { sendMail } from '../mail.js';

const EDITABLE = ['firstName', 'middleName', 'lastName', 'sex', 'birthdate', 'citizenship', 'maritalStatus',
  'phone1', 'phone2', 'currentAddress', 'permanentAddress', 'email'];
export const pick = (body, keys) => Object.fromEntries(keys.filter(k => body[k] !== undefined).map(k => [k, body[k]]));
// Both ends are local days: a bare 'YYYY-MM-DD' would be read as UTC midnight (8 AM in Manila) and miss that morning.
export const dateRange = (from, to) => ({ ...(from && { $gte: new Date(`${from}T00:00:00`) }), ...(to && { $lte: new Date(`${to}T23:59:59.999`) }) });
export const escapeRegex =s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function createAccount(fields, role) {
  const temp = tempPassword();
  const user = await User.create({
    ...pick(fields, EDITABLE), role, userId: await nextId('user', 'USR-', 5),
    passwordHash: await hashPassword(temp), mustChangePassword: true,
  });
  const { demo } = await sendMail(user.email, 'Your Severs account is ready',
    `Your Severs account ${user.email} is ready to use.\nUsername: ${user.email}\nTemporary Password: ${temp}\nPlease change your password after your first login.`);
  return { user, demo };
}

export const usersRouter = Router();

usersRouter.get('/me', requireRole(), (req, res) => res.json({ user: req.user }));

usersRouter.put('/me', requireRole(), async (req, res) => {
  Object.assign(req.user, pick(req.body, EDITABLE));
  await req.user.save();
  res.json({ user: req.user });
});

usersRouter.put('/me/password', requireRole(), async (req, res) => {
  if (!await bcrypt.compare(String(req.body.oldPassword ?? ''), req.user.passwordHash)) throw httpError(400, 'Old password is incorrect.');
  checkPassword(req.body.newPassword);
  req.user.passwordHash = await hashPassword(req.body.newPassword);
  req.user.mustChangePassword = false;
  await req.user.save();
  res.json({ ok: true });
});

// Liaison looks up an EXISTING USER (client) by exact email when encoding an application or assumption.
usersRouter.get('/client-lookup', requireRole('liaison'), async (req, res) => {
  const user = await User.findOne({ role: 'client', status: 'active', email: String(req.query.email ?? '').toLowerCase().trim() });
  if (!user) throw httpError(404, 'No active client account with that email.');
  res.json({ user });
});

const admin = requireRole('it_admin');

usersRouter.get('/', admin, async (req, res) => {
  const q = req.query.q ? new RegExp(escapeRegex(req.query.q), 'i') : null;
  const filter = q ? { $or: [{ userId: q }, { firstName: q }, { lastName: q }, { email: q }, { role: q }] } : {};
  res.json({ users: await User.find(filter).sort({ userId: 1 }) });
});

usersRouter.get('/:id', admin, async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, 'Not found');
  res.json({ user });
});

usersRouter.post('/', admin, async (req, res) => {
  if (!STAFF.includes(req.body.role)) throw httpError(400, 'Choose an employee user type.');
  const { user, demo } = await createAccount(req.body, req.body.role);
  res.status(201).json({ user, demo });
});

usersRouter.put('/:id', admin, async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, 'Not found');
  Object.assign(user, pick(req.body, EDITABLE));
  if (req.body.role && user.role !== 'client') {
    if (!STAFF.includes(req.body.role)) throw httpError(400, 'Choose an employee user type.');
    user.role = req.body.role;
  }
  // The IT admin may set a new password; the user must change it at their next login, as with a temporary one.
  if (req.body.password) {
    checkPassword(req.body.password);
    user.passwordHash = await hashPassword(req.body.password);
    user.mustChangePassword = true;
  }
  await user.save();
  res.json({ user });
});

usersRouter.patch('/:id/deactivate', admin, async (req, res) => {
  const reason = String(req.body.reason ?? '').trim();
  if (!reason) throw httpError(400, 'Please give a reason for deactivation.');
  if (req.params.id === req.user.id) throw httpError(400, 'You cannot deactivate your own account.');
  const user = await User.findByIdAndUpdate(req.params.id,
    { status: 'inactive', deactivatedAt: new Date(), deactivationReason: reason }, { new: true });
  if (!user) throw httpError(404, 'Not found');
  res.json({ user, message: `${fullName(user)} was deactivated.` });
});

usersRouter.patch('/:id/reactivate', admin, async (req, res) => {
  const user = await User.findByIdAndUpdate(req.params.id,
    { status: 'active', $unset: { deactivatedAt: 1, deactivationReason: 1 } }, { new: true });
  if (!user) throw httpError(404, 'Not found');
  res.json({ user });
});
