import { useState } from 'react';
import { api, useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { UNIT_TYPES } from '../public/Units.jsx';
import { HouseGrid, UnitFacts } from '../public/UnitDetails.jsx';
import { Btn, ErrorText, Field, ListTitle, Loading, Modal, Tabs, peso, toCentavos, useConfirm } from '../../ui.jsx';

const FIELDS = [['name', 'HOME MODEL:'], ['unitType', 'UNIT TYPE:', UNIT_TYPES], ['location', 'UNIT LOCATION:'],
  ['lotArea', 'LOT AREA (sqm):', 'number'], ['floorArea', 'FLOOR AREA (sqm):', 'number'], ['bedrooms', 'BEDROOMS:', 'number'],
  ['bathrooms', 'BATHROOMS:', 'number'], ['storeys', 'NO. OF STOREY:', 'number'], ['price', 'UNIT AMOUNT (₱):', 'number'],
  ['reservationFee', 'RESERVATION (₱):', 'number'], ['paymentFrequency', 'PERIODIC PAYMENT:', ['Monthly', 'Quarterly', 'Annually']],
  ['yearsToPay', 'YEARS TO PAY:', 'number'], ['dateBuilt', 'DATE BUILT:', 'date']];

function ModelForm({ model, phases, onClose }) {
  const [v, setV] = useState(model ? { ...model, phase: model.phase._id ?? model.phase, price: model.price / 100,
    reservationFee: model.reservationFee / 100, dateBuilt: model.dateBuilt?.slice(0, 10) } : { unitType: UNIT_TYPES[0], paymentFrequency: 'Monthly', phase: phases[0]?._id });
  const [photos, setPhotos] = useState([]);
  const [map, setMap] = useState(null);
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const save = async e => {
    e.preventDefault();
    if ((model?.photos.length ?? 0) + photos.length > 10) return setErr(`A unit can have up to 10 photos${model ? ` (it has ${model.photos.length})` : ''}.`);
    if (!await ask(model ? 'Are you sure you want to update this unit?' : 'Are you sure you want to add this new housing unit?')) return;
    const fd = new FormData();
    for (const [k] of FIELDS) if (v[k] !== undefined && v[k] !== '' && v[k] !== null) fd.append(k, ['price', 'reservationFee'].includes(k) ? toCentavos(v[k]) : v[k]);
    fd.append('phase', v.phase);
    [...photos].forEach(p => fd.append('photos', p));
    if (map) fd.append('map', map);
    try { await api(model ? `/units/models/${model._id}` : '/units/models', { method: model ? 'PUT' : 'POST', form: fd }); onClose(true); } catch (x) { setErr(x.message); }
  };
  return (
    <Modal open wide onClose={() => onClose(false)} title={model ? 'Edit Housing Unit' : 'New Housing Unit'}>
      <form onSubmit={save} className="grid md:grid-cols-3 gap-3">
        <Field label="PHASE:"><select value={v.phase} onChange={e => setV({ ...v, phase: e.target.value })}>{phases.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}</select></Field>
        {FIELDS.map(([k, label, kind]) => (
          <Field key={k} label={label}>
            {Array.isArray(kind) ? <select value={v[k]} onChange={e => setV({ ...v, [k]: e.target.value })}>{kind.map(o => <option key={o}>{o}</option>)}</select>
              : <input type={kind || 'text'} step="any" min="0" required={['name', 'price', 'reservationFee', 'yearsToPay'].includes(k)} value={v[k] ?? ''} onChange={e => setV({ ...v, [k]: e.target.value })} />}
          </Field>
        ))}
        <Field label="UPLOAD IMAGES OF THE UNIT (up to 10):"><input type="file" multiple accept="image/jpeg,image/png" onChange={e => setPhotos(e.target.files)} /></Field>
        <Field label="MAP LOCATION:"><input type="file" accept="image/jpeg,image/png" onChange={e => setMap(e.target.files[0])} /></Field>
        <div className="md:col-span-3"><ErrorText>{err}</ErrorText></div>
        <div className="md:col-span-3 flex gap-2"><Btn type="submit">{model ? 'Save' : 'Add Unit'}</Btn><Btn color="grey" onClick={() => onClose(false)}>Cancel</Btn></div>
      </form>
      {confirmEl}
    </Modal>
  );
}

function ModelDetail({ id, canManage, phases, onBack }) {
  const state = useApi(`/units/models/${id}`);
  const [code, setCode] = useState('');
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState('');
  const m = state.data?.model;
  if (!m) return <Loading state={state} />;
  const addHouse = async e => {
    e.preventDefault();
    try { await api(`/units/models/${id}/houses`, { method: 'POST', body: { code } }); setCode(''); setErr(''); state.reload(); } catch (x) { setErr(x.message); }
  };
  return (
    <div>
      <div className="flex gap-2 my-2"><Btn color="grey" onClick={onBack}>&lt;- Back</Btn>{canManage && <Btn onClick={() => setEditing(true)}>Edit Unit</Btn>}</div>
      <h3 className="text-xl font-bold">{m.name} – {m.phase.name} <span className="text-sm font-normal">Total Units: {m.total} · Available: {m.available} · Reserved: {m.reserved} · Sold: {m.sold}</span></h3>
      <div className="grid lg:grid-cols-[320px_1fr] gap-6 mt-3">
        <img src={m.photos[0] || '/img/logo.png'} alt={m.name} className="w-full h-56 object-cover" />
        <UnitFacts m={m} />
      </div>
      <HouseGrid houses={m.houses} />
      {canManage && <form onSubmit={addHouse} className="flex gap-2 items-end">
        <Field label="New house code:"><input required value={code} onChange={e => setCode(e.target.value)} placeholder={`${m.name[0]}-${String(m.total + 1).padStart(2, '0')}`} /></Field>
        <Btn type="submit">Add House</Btn>
      </form>}
      <ErrorText>{err}</ErrorText>
      {editing && <ModelForm model={m} phases={phases} onClose={saved => { setEditing(false); if (saved) state.reload(); }} />}
    </div>
  );
}

export default function UnitsAdmin() {
  const { user } = useAuth();
  const canManage = ['it_admin', 'admin_manager'].includes(user.role);
  const phases = useApi('/units/phases');
  const [phase, setPhase] = useState(null);
  const list = phases.data?.phases ?? [];
  const current = phase ?? list[0];
  const models = useApi(current ? `/units/models?phase=${current._id}` : null);
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);

  return (
    <div>
      <ListTitle>{canManage ? 'Housing Units Management' : 'List of Home Units'}</ListTitle>
      <Tabs tabs={list.map(p => p.name)} active={current?.name} onChange={n => { setPhase(list.find(p => p.name === n)); setOpen(null); }} />
      {open ? <ModelDetail id={open} canManage={canManage} phases={list} onBack={() => { setOpen(null); models.reload(); }} /> : <>
        {canManage && <Btn color="green" className="mb-3" onClick={() => setAdding(true)}>Add Unit</Btn>}
        <Loading state={models} />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {models.data?.models.map(m => (
            <button key={m._id} type="button" onClick={() => setOpen(m._id)} className="text-left border hover:shadow">
              <img src={m.photos[0] || '/img/logo.png'} alt="" className="h-36 w-full object-cover" />
              <div className="bg-gray-300 font-bold px-2 py-1">{m.name} – {m.unitType}</div>
              <div className="px-2 py-1 text-sm">{peso(m.price)}<br />Total Units: {m.total} · Available: {m.available} · Sold: {m.sold}</div>
            </button>
          ))}
        </div>
      </>}
      {adding && <ModelForm phases={list} onClose={saved => { setAdding(false); if (saved) models.reload(); }} />}
    </div>
  );
}
