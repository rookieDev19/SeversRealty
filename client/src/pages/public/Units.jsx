import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi, toQuery } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Btn, ListTitle, Loading, Panel, peso, Skeleton, useFitScreen } from '../../ui.jsx';

export const UNIT_TYPES = ['Single-Detached', 'Rowhouse', 'Duplex', 'Triplex'];

// The deck's unit filters: PHASE, then Search By (unit name, unit type or date built), then SEARCH.
export function UnitFilters({ phases, onSearch, children }) {
  const [v, setV] = useState({ phase: '', field: '', q: '', from: '', to: '' });
  const set = k => e => setV({ ...v, [k]: e.target.value, ...(k === 'field' && { q: '' }) });
  const submit = e => {
    e.preventDefault();
    onSearch({ phase: v.phase || undefined, ...(v.field === 'dateBuilt' ? { from: v.from, to: v.to } : v.field ? { [v.field]: v.q } : {}) });
  };
  return (
    <form onSubmit={submit} className="sev-search sev-units no-print flex flex-wrap items-center gap-3 my-5 font-bold">
      <label className="flex items-center gap-2">PHASE:
        <select value={v.phase} onChange={set('phase')}>
          <option value="">ALL</option>{phases.map(p => <option key={p._id} value={p._id}>{p.name.toUpperCase()}</option>)}
        </select></label>
      <label className="flex items-center gap-2 ml-6">Search By:
        <select value={v.field} onChange={set('field')}>
          <option value="">ALL</option><option value="name">UNIT NAME</option><option value="type">UNIT TYPE</option><option value="dateBuilt">DATE BUILT</option>
        </select></label>
      {v.field === 'name' && <input aria-label="Unit name" value={v.q} onChange={set('q')} />}
      {v.field === 'type' && (
        <select aria-label="Unit type" value={v.q} onChange={set('q')}>
          <option value="">ALL</option>{UNIT_TYPES.map(t => <option key={t} value={t}>{t.toUpperCase().replace('-', ' - ')}</option>)}
        </select>)}
      {v.field === 'dateBuilt' && <>
        <label className="flex items-center gap-1">From: <input type="date" value={v.from} onChange={set('from')} /></label>
        <label className="flex items-center gap-1">To: <input type="date" value={v.to} onChange={set('to')} /></label>
      </>}
      <Btn type="submit">Search</Btn>
      {children && <div className="ml-auto">{children}</div>}
    </form>
  );
}

// The public landing page, also the client's Home/Units; staff pass a title, an action and open units in place.
export default function Units({ title = 'List of Home Units', action, onOpen }) {
  const { user } = useAuth();
  const [query, setQuery] = useState({});
  const phases = useApi('/units/phases');
  const models = useApi(`/units/models${toQuery(query)}`);
  const base = user ? '/home-units' : '/units';
  // The cards scroll inside the panel. On the landing page the guide follows, so the panel alone fills the screen.
  const grid = useRef(null);
  useFitScreen(grid, { ownSection: !user });

  const body = <>
    <UnitFilters phases={phases.data?.phases ?? []} onSearch={setQuery}>{action}</UnitFilters>
    {!models.loading && <Loading state={models} />}
    {models.data && !models.data.models.length && <p className="text-center font-bold text-red-300 py-8">NO RESULTS FOUND!</p>}
    <div ref={grid} className={`grid gap-4 sm:gap-6 min-[480px]:grid-cols-2 lg:grid-cols-3 sev-scroll overflow-y-auto pr-2 print:overflow-visible`}>
      {models.loading && !models.data && Array.from({ length: 6 }, (_, i) => <div key={i} role="status" aria-label="Loading"><Skeleton className="h-48 !rounded-none" /><Skeleton className="h-9 mt-1 !rounded-none" /><Skeleton className="h-8 mt-1 !rounded-none" /></div>)}
      {models.data?.models.map(m => { const Card = onOpen ? 'button' : Link; return (
        <Card key={m._id} {...(onOpen ? { type: 'button', onClick: () => onOpen(m._id) } : { to: `${base}/${m._id}` })} className="group block w-full text-left text-black">
          <div className="relative">
            <img loading="lazy" decoding="async" src={m.photos[0] || '/img/logo.png'} alt={`${m.name} house`} className="w-full h-48 object-cover" />
            <span className="absolute inset-0 hidden group-hover:flex group-focus:flex items-center justify-center bg-black/40 text-white text-2xl font-bold">VIEW</span>
          </div>
          <div className="bg-gray-300 text-center font-bold py-1.5 border border-black">{m.name} - {m.unitType}</div>
          <div className="bg-sev-blue text-white text-center py-1.5">starts at {peso(m.reservationFee).replace('₱', 'Php')}</div>
        </Card>
      ); })}
    </div>
  </>;
  if (!user) return <Panel title="Available Home Units">{body}</Panel>;
  return (
    <div>
      <ListTitle>{title}</ListTitle>
      <section className="w-full bg-sev-navy text-white px-6 pb-6 -mt-4 pt-2">{body}</section>
    </div>
  );
}
