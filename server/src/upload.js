import multer from 'multer';
import crypto from 'node:crypto';
import path from 'node:path';
import mongoose from 'mongoose';

// Uploads live in MongoDB (GridFS buckets 'img' and 'req'), not on disk: serverless hosts such as Vercel
// throw away anything written to the file system.
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'application/pdf': '.pdf' };
const MAGIC = { '.jpg': 'ffd8ff', '.png': '89504e47', '.pdf': '25504446' };
const bucket = name => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: name });

function make(sub, types) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 14 },
    fileFilter: (req, file, cb) => {
      if (!types.includes(file.mimetype)) return cb(Object.assign(new Error('Only JPG, PNG or PDF files are allowed.'), { status: 400 }));
      Object.assign(file, { bucket: sub, filename: crypto.randomUUID() + EXT[file.mimetype] });
      cb(null, true);
    },
  });
}

export const images = make('img', ['image/jpeg', 'image/png']);
export const requirements = make('req', ['image/jpeg', 'image/png', 'application/pdf']);

export const uploadedFiles = req => (Array.isArray(req.files) ? req.files : Object.values(req.files ?? {}).flat())
  .concat(req.file ? [req.file] : []);

export const saveFile = (sub, filename, buffer) => new Promise((resolve, reject) =>
  bucket(sub).openUploadStream(filename).on('error', reject).on('finish', resolve).end(buffer));

export async function deleteStored(sub, filename) {
  for (const { _id } of await bucket(sub).find({ filename }).toArray()) await bucket(sub).delete(_id);
}

export async function removeUploads(req) {
  for (const f of uploadedFiles(req).filter(f => f.saved)) await deleteStored(f.bucket, f.filename);
}

// The browser's MIME type is only a claim; check the file's first bytes, then store the files.
export async function verifyMagic(req, res, next) {
  const files = uploadedFiles(req);
  const bad = files.find(f => !f.buffer.subarray(0, 4).toString('hex').startsWith(MAGIC[path.extname(f.filename)]));
  if (bad) return res.status(400).json({ error: `${bad.originalname} is not a valid JPG, PNG or PDF file.` });
  for (const f of files) { await saveFile(f.bucket, f.filename, f.buffer); f.saved = true; }
  next();
}

// Sends a stored file; 404 when it is not there.
export async function sendFile(sub, filename, res) {
  const [file] = await bucket(sub).find({ filename }).limit(1).toArray();
  if (!file) return res.status(404).json({ error: 'Not found' });
  res.type(path.extname(filename)).set('Cache-Control', sub === 'img' ? 'public, max-age=31536000, immutable' : 'private, no-store');
  bucket(sub).openDownloadStream(file._id).pipe(res);
}

// A later handler failed: drop the files this request stored.
export async function cleanupOnError(err, req, res, next) {
  await removeUploads(req).catch(() => {});
  next(err);
}
