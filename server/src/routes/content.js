import { Router } from 'express';
import { Settings, News } from '../models.js';
import { requireRole, httpError } from '../auth.js';
import { images, verifyMagic } from '../upload.js';
import { pick } from './users.js';

export const contentRouter = Router();
const SETTINGS = ['globe', 'tnt', 'tm', 'email', 'social', 'about'];

contentRouter.get('/settings', async (req, res) => {
  res.json({ settings: await Settings.findById('site') ?? {} });
});

contentRouter.put('/settings', requireRole('it_admin', 'accounting'), async (req, res) => {
  const settings = await Settings.findByIdAndUpdate('site', pick(req.body, SETTINGS), { upsert: true, new: true, runValidators: true });
  res.json({ settings });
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
