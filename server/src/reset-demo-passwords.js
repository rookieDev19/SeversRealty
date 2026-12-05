// Gives every account still using the seed's public demo password a new random one, and prints the new list once.
// Accounts whose password was already changed are left alone. Everyone must pick their own password at the next login.
// Run against the live database: node --env-file=.env.atlas src/reset-demo-passwords.js
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from './models.js';
import { hashPassword } from './auth.js';

const DEMO = 'Passw0rd!';
await mongoose.connect(process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/severs');
const rows = [];
for (const user of await User.find()) {
  if (!await bcrypt.compare(DEMO, user.passwordHash)) continue;
  const password = crypto.randomBytes(12).toString('base64url');
  user.passwordHash = await hashPassword(password);
  user.mustChangePassword = true;
  await user.save();
  rows.push({ email: user.email, role: user.role, 'new password': password });
}
await mongoose.disconnect();
if (rows.length) {
  console.table(rows);
  console.log('Save these now (they are not stored anywhere else), then give each person theirs. Each must change it at first login.');
} else console.log('No account uses the demo password any more. Nothing changed.');
