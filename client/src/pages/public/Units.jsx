import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi, toQuery } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Panel, SearchBar, peso, Loading } from '../../ui.jsx';

export const UNIT_TYPES = ['Single-Detached', 'Rowhouse', 'Duplex', 'Triplex'];

// The public landing page, also the client's Home/Units.
export default function Units() {
  const { user } = useAuth();
  const [query, setQuery] = useState({});
  const phases = useApi('/units/phases');
  const models = useApi(`/units/models${toQuery(query)}`);
  const search = ({ field, q, from, to } = {}) => setQuery(
    field === 'phase' ? { phase: phases.data?.phases.find(p => p.name === q)?._id }
      : field === 'dateBuilt' ? { from, to } : field ? { [field]: q } : {});
  const base = user ? '/home-units' : '/units';

  return (
    <Panel title="Available Home Units">
      <div className="[&_span]:text-white">
        <SearchBar onSearch={search} fields={[
          { value: 'phase', label: 'PHASE', kind: 'select', options: phases.data?.phases.map(p => p.name) ?? [] },
          { value: 'name', label: 'UNIT NAME' },
          { value: 'type', label: 'UNIT TYPE', kind: 'select', options: UNIT_TYPES },
          { value: 'dateBuilt', label: 'DATE BUILT', kind: 'date' },
        ]} />
      </div>
      <Loading state={models} />
      {models.data && !models.data.models.length && <p className="text-center font-bold text-red-300 py-8">NO RECORDS FOUND!</p>}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {models.data?.models.map(m => (
          <Link key={m._id} to={`${base}/${m._id}`} className="group block text-black">
            <img src={m.photos[0] || '/img/logo.png'} alt={`${m.name} house`} className="w-full h-48 object-cover" />
            <div className="bg-gray-300 text-center font-bold py-1.5 border border-black">{m.name} – {m.unitType}</div>
            <div className="bg-sev-blue text-white text-center py-1.5 flex justify-between px-3">
              <span>starts at {peso(m.reservationFee).replace('.00', '')}</span>
              <span className="text-xs self-center">{m.phase?.name} · {m.available} available</span>
            </div>
          </Link>
        ))}
      </div>
    </Panel>
  );
}
