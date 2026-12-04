import { Router } from 'express';
import { Phase, UnitModel, House, nextId } from '../models.js';
import { requireRole, httpError } from '../auth.js';
import { images, verifyMagic } from '../upload.js';
import { escapeRegex, pick } from './users.js';

const FIELDS = ['name', 'unitType', 'phase', 'location', 'lotArea', 'floorArea', 'bedrooms', 'bathrooms', 'storeys',
  'price', 'reservationFee', 'paymentFrequency', 'yearsToPay', 'dateBuilt'];
const imgUrl = f => `/uploads/img/${f.filename}`;
const upload = [images.fields([{ name: 'photos', maxCount: 12 }, { name: 'map', maxCount: 1 }]), verifyMagic];
const manage = requireRole('it_admin', 'admin_manager');

export async function withCounts(models) {
  const counts = await House.aggregate([{ $match: { model: { $in: models.map(m => m._id) } } },
    { $group: { _id: { model: '$model', status: '$status' }, n: { $sum: 1 } } }]);
  return models.map(m => {
    const c = s => counts.find(x => x._id.model.equals(m._id) && x._id.status === s)?.n ?? 0;
    return { ...m.toObject(), available: c('available'), reserved: c('reserved'), sold: c('sold'),
      total: c('available') + c('reserved') + c('sold') };
  });
}

export const unitsRouter = Router();

unitsRouter.get('/phases', async (req, res) => res.json({ phases: await Phase.find().sort({ name: 1 }) }));

unitsRouter.get('/models', async (req, res) => {
  const { phase, name, type, from, to } = req.query;
  const filter = {};
  if (phase) filter.phase = phase;
  if (name) filter.name = new RegExp(escapeRegex(name), 'i');
  if (type) filter.unitType = new RegExp(`^${escapeRegex(type)}$`, 'i');
  if (from || to) filter.dateBuilt = { ...(from && { $gte: new Date(from) }), ...(to && { $lte: new Date(`${to}T23:59:59`) }) };
  const models = await UnitModel.find(filter).populate('phase', 'name').sort({ name: 1 });
  res.json({ models: await withCounts(models) });
});

unitsRouter.get('/models/:id', async (req, res) => {
  const model = await UnitModel.findById(req.params.id).populate('phase');
  if (!model) throw httpError(404, 'Not found');
  const [counted] = await withCounts([model]);
  res.json({ model: { ...counted, houses: await House.find({ model: model._id }).sort({ code: 1 }) } });
});

unitsRouter.post('/models', manage, upload, async (req, res) => {
  const model = await UnitModel.create({
    ...pick(req.body, FIELDS), homeId: await nextId('home', 'H', 5),
    photos: (req.files?.photos ?? []).map(imgUrl), mapImage: req.files?.map?.[0] && imgUrl(req.files.map[0]),
  });
  res.status(201).json({ model });
});

unitsRouter.put('/models/:id', manage, upload, async (req, res) => {
  const model = await UnitModel.findById(req.params.id);
  if (!model) throw httpError(404, 'Not found');
  Object.assign(model, pick(req.body, FIELDS));
  if (req.files?.photos) model.photos = [...model.photos, ...req.files.photos.map(imgUrl)].slice(-12);
  if (req.files?.map) model.mapImage = imgUrl(req.files.map[0]);
  await model.save();
  res.json({ model });
});

unitsRouter.post('/models/:id/houses', manage, async (req, res) => {
  const code = String(req.body.code ?? '').trim();
  if (!code) throw httpError(400, 'Enter a house code, for example Z-01.');
  if (!await UnitModel.exists({ _id: req.params.id })) throw httpError(404, 'Not found');
  res.status(201).json({ house: await House.create({ model: req.params.id, code }) });
});

unitsRouter.delete('/houses/:id', manage, async (req, res) => {
  const r = await House.deleteOne({ _id: req.params.id, status: 'available' });
  if (!r.deletedCount) throw httpError(400, 'Only an available house can be removed.');
  res.json({ ok: true });
});
