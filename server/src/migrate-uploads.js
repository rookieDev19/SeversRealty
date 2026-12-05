// One-off: copies files from the old uploads/ folder into the database. Safe to run again. Run: node src/migrate-uploads.js
import fs from 'node:fs';
import mongoose from 'mongoose';
import { saveFile } from './upload.js';

await mongoose.connect(process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/severs');
for (const sub of ['img', 'req']) {
  const dir = new URL(`../uploads/${sub}/`, import.meta.url);
  if (!fs.existsSync(dir)) continue;
  for (const name of fs.readdirSync(dir)) {
    if (await mongoose.connection.db.collection(`${sub}.files`).findOne({ filename: name })) continue;
    await saveFile(sub, name, fs.readFileSync(new URL(name, dir)));
    console.log(`${sub}/${name}`);
  }
}
await mongoose.disconnect();
