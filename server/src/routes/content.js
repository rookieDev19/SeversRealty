import { Router } from 'express';
import { Settings, News } from '../models.js';
import { requireRole, httpError } from '../auth.js';
import { images, verifyMagic } from '../upload.js';
import { pick } from './users.js';

export const contentRouter = Router();
const SETTINGS = ['globe', 'tnt', 'tm', 'email', 'social', 'about'];
const SYSTEM = ['systemName', 'headerColor', 'guide']; // IT Admin's System Settings only

contentRouter.get('/settings', async (req, res) => {
  res.json({ settings: await Settings.findById('site') ?? {} });
});

const saveSettings = async (res, update) => {
  res.json({ settings: await Settings.findByIdAndUpdate('site', update, { upsert: true, new: true, runValidators: true }) });
};

contentRouter.put('/settings', requireRole('it_admin', 'accounting'), async (req, res) => {
  await saveSettings(res, pick(req.body, req.user.role === 'it_admin' ? [...SETTINGS, ...SYSTEM] : SETTINGS));
});

contentRouter.post('/settings/logo', requireRole('it_admin'), images.single('logo'), verifyMagic, async (req, res) => {
  if (!req.file) throw httpError(400, 'Choose an image file.');
  await saveSettings(res, { logo: `/uploads/img/${req.file.filename}` });
});

contentRouter.get('/news', requireRole(), async (req, res) => {
  res.json({ news: await News.find().sort({ createdAt: -1 }) });
});

const write = [requireRole('it_admin'), images.single('image'), verifyMagic];
const body = req => ({ ...pick(req.body, ['heading', 'tags', 'content']), ...(req.file && { image: `/uploads/img/${req.file.filename}` }) });

contentRouter.post('/news', write, async (req, res) => {
  res.status(201).json({ news: await News.create({ ...body(req), author: req.user._id }) });
});

contentRouter.put('/news/:id', write, async (req, res) => {
  const news = await News.findByIdAndUpdate(req.params.id, body(req), { new: true, runValidators: true });
  if (!news) throw httpError(404, 'Not found');
  res.json({ news });
});

contentRouter.delete('/news/:id', requireRole('it_admin'), async (req, res) => {
  if (!(await News.deleteOne({ _id: req.params.id })).deletedCount) throw httpError(404, 'Not found');
  res.json({ ok: true });
});
