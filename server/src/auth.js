import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from './models.js';
import { sendMail } from './mail.js';

// No secret set: random per start, so sessions just end when the server restarts.
const SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const EIGHT_HOURS = 8 * 60 * 60 * 1000;

export const httpError = (status, message) => Object.assign(new Error(message), { status });
export const hashPassword = pw => bcrypt.hash(pw, 10);
export const tempPassword = () => crypto.randomBytes(8).toString('base64url').slice(0, 10);
export const signToken = (payload, expiresIn) => jwt.sign(payload, SECRET, { expiresIn });
export const verifyToken = token => { try { return jwt.verify(token, SECRET); } catch { return null; } };

export function checkPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8) throw httpError(400, 'Password must be at least 8 characters.');
}

// Login takes the user from the database on every request so a deactivation applies at once.
export function requireRole(...roles) {
  return async (req, res, next) => {
    const claims = verifyToken(req.cookies?.token);
    const user = claims?.sub && await User.findById(claims.sub);
    if (!user || user.status !== 'active') return res.status(401).json({ error: 'Please log in.' });
    if (roles.length && !roles.includes(user.role)) return res.status(403).json({ error: 'You do not have access to this.' });
    req.user = user;
    next();
  };
}

// Clients only ever see their own rows; the filter comes from the session, never from the request.
export const ownRows = req => (req.user.role === 'client' ? { client: req.user._id } : {});

// shortcut: per-process memory, move to the database if ever run on more than one server.
const failures = new Map();
const WINDOW = 15 * 60 * 1000, MAX_TRIES = 10;
export function tooManyTries(key) {
  const f = failures.get(key);
  if (f && Date.now() - f.first > WINDOW) failures.delete(key);
  return (failures.get(key)?.count ?? 0) >= MAX_TRIES;
}
export function recordFailure(key) {
  const f = failures.get(key) ?? { count: 0, first: Date.now() };
  f.count++;
  failures.set(key, f);
}

export const authRouter = Router();

authRouter.post('/login', async (req, res) => {
  const email = String(req.body.email ?? '').toLowerCase().trim();
  const key = `${req.ip}|${email}`;
  if (tooManyTries(key)) throw httpError(429, 'Too many tries. Please wait 15 minutes.');
  const user = await User.findOne({ email });
  const ok = user && user.status === 'active' && await bcrypt.compare(String(req.body.password ?? ''), user.passwordHash);
  if (!ok) {
    recordFailure(key);
    throw httpError(401, 'Incorrect email or password.');
  }
  failures.delete(key);
  res.cookie('token', signToken({ sub: user.id }, '8h'), { httpOnly: true, sameSite: 'lax', maxAge: EIGHT_HOURS });
  res.json({ user });
});

authRouter.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

authRouter.get('/me', requireRole(), (req, res) => res.json({ user: req.user }));

authRouter.post('/forgot', async (req, res) => {
  const email = String(req.body.email ?? '').toLowerCase().trim();
  const key = `${req.ip}|forgot|${email}`;
  if (tooManyTries(key)) throw httpError(429, 'Too many tries. Please wait 15 minutes.');
  recordFailure(key);
  const user = await User.findOne({ email, status: 'active' });
  if (!user) throw httpError(404, 'Email not found.');
  const temp = tempPassword();
  user.passwordHash = await hashPassword(temp);
  user.mustChangePassword = true;
  await user.save();
  const { demo } = await sendMail(email, 'Your temporary password',
    `SEVERS DEVELOPMENT MANAGEMENT SYSTEM\nYour temporary password: ${temp}\nPlease change it after you log in.`);
  res.json({ message: 'Password successfully sent to your email.', demo });
});
