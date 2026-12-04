import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const UPLOAD_DIR = fileURLToPath(new URL('../uploads/', import.meta.url));
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'application/pdf': '.pdf' };
const MAGIC = { '.jpg': 'ffd8ff', '.png': '89504e47', '.pdf': '25504446' };

function make(sub, types) {
  const dir = path.join(UPLOAD_DIR, sub);
  fs.mkdirSync(dir, { recursive: true });
  return multer({
    storage: multer.diskStorage({
      destination: dir,
      filename: (req, file, cb) => cb(null, crypto.randomUUID() + EXT[file.mimetype]),
    }),
    limits: { fileSize: 5 * 1024 * 1024, files: 14 },
    fileFilter: (req, file, cb) => cb(types.includes(file.mimetype) ? null
      : Object.assign(new Error('Only JPG, PNG or PDF files are allowed.'), { status: 400 }), true),
  });
}

export const images = make('img', ['image/jpeg', 'image/png']);
export const requirements = make('req', ['image/jpeg', 'image/png', 'application/pdf']);

export const uploadedFiles = req => (Array.isArray(req.files) ? req.files : Object.values(req.files ?? {}).flat())
  .concat(req.file ? [req.file] : []);
export const removeUploads = req => uploadedFiles(req).forEach(f => fs.rm(f.path, { force: true }, () => {}));

// The browser's MIME type is only a claim; check the file's first bytes too.
export function verifyMagic(req, res, next) {
  for (const f of uploadedFiles(req)) {
    const head = Buffer.alloc(4);
    const fd = fs.openSync(f.path, 'r');
    fs.readSync(fd, head, 0, 4, 0);
    fs.closeSync(fd);
    if (!head.toString('hex').startsWith(MAGIC[path.extname(f.filename)])) {
      removeUploads(req);
      return res.status(400).json({ error: `${f.originalname} is not a valid JPG, PNG or PDF file.` });
    }
  }
  next();
}

// Multer leaves files on disk when a later handler fails; clean them up.
export function cleanupOnError(err, req, res, next) {
  removeUploads(req);
  next(err);
}
