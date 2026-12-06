// One-off: applications now have only two statuses, For Payment and Paid (as on the decks).
//   Approved  → Paid
//   Pending   → For Payment, holding its house; removed if the house is already taken
//   Cancelled → removed, with its uploaded files
// Safe to run twice. Live database: node --env-file=.env.atlas src/migrate-statuses.js
import mongoose from 'mongoose';
import { deleteStored } from './upload.js';

await mongoose.connect(process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/severs');
const apps = mongoose.connection.db.collection('applications');
const houses = mongoose.connection.db.collection('houses');

const paid = await apps.updateMany({ status: 'Approved' }, { $set: { status: 'Paid' } });
let moved = 0, removed = 0;
const remove = async a => {
  await apps.deleteOne({ _id: a._id });
  for (const file of [a.photo, ...(a.requirements ?? []).map(r => r.file)].filter(Boolean)) await deleteStored('req', file).catch(() => {});
  removed++;
};
for (const a of await apps.find({ status: 'Pending' }).toArray()) {
  const held = await houses.findOneAndUpdate({ _id: a.house, status: 'available' }, { $set: { status: 'reserved' } });
  if (held) { await apps.updateOne({ _id: a._id }, { $set: { status: 'For Payment' } }); moved++; } else await remove(a);
}
for (const a of await apps.find({ status: 'Cancelled' }).toArray()) await remove(a);
await apps.updateMany({}, { $unset: { cancelledAt: '' } });

console.log(`Approved → Paid: ${paid.modifiedCount}. Pending → For Payment: ${moved}. Removed (cancelled, or pending on a taken house): ${removed}.`);
await mongoose.disconnect();
