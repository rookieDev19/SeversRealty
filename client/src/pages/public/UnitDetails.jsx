import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Btn, ErrorText, Info, Loading, Panel, date, peso, useConfirm } from '../../ui.jsx';

const TILE = { available: 'bg-green-600', reserved: 'bg-yellow-500', sold: 'bg-red-700' };

// House map: one tile per house; only available tiles are clickable when onPick is given.
export function HouseGrid({ houses, onPick, picked }) {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 my-3">
      {houses.map(h => (
        <button key={h._id} type="button" disabled={!onPick || h.status !== 'available'} onClick={() => onPick?.(h)}
          className={`${TILE[h.status]} text-white rounded p-2 text-sm font-bold disabled:cursor-default
            ${picked === h._id ? 'ring-4 ring-sev-blue' : ''}`}>
          House {h.code}<br /><span className="text-xs uppercase">{h.status}</span>
        </button>
      ))}
    </div>
  );
}

export function UnitFacts({ m }) {
  const monthly = Math.floor((m.price - m.reservationFee) / (m.yearsToPay * 12));
  return (
    <div className="grid md:grid-cols-2 gap-x-8">
      <div>
        <Info label="UNIT ID:">{m.homeId}</Info>
        <Info label="UNIT NAME:">{m.name}</Info>
        <Info label="Unit Type:">{m.unitType}</Info>
        <Info label="TOTAL AREA:">{m.lotArea} SQM (floor {m.floorArea} SQM)</Info>
        <Info label="Bedrooms:">{m.bedrooms}</Info>
        <Info label="Bathrooms:">{m.bathrooms}</Info>
        <Info label="No. of Storey:">{m.storeys}</Info>
        <Info label="Location:">{m.location}</Info>
        <Info label="Date Built:">{date(m.dateBuilt)}</Info>
      </div>
      <div>
        <Info label="PHASE LOCATION:">{m.phase?.name}</Info>
        <Info label="TOTAL PRICE:">{peso(m.price)}</Info>
        <Info label="Reservation Fee:">{peso(m.reservationFee)}</Info>
        <Info label="Periodic Payments:">{m.paymentFrequency?.toUpperCase()}</Info>
        <Info label="Years to Pay:">Up to {m.yearsToPay}</Info>
        <Info label="Monthly Amortization:">{peso(monthly)}</Info>
        {m.total !== undefined && <Info label="Available:">{m.available} of {m.total}</Info>}
      </div>
    </div>
  );
}

export default function UnitDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const state = useApi(`/units/models/${id}`);
  const [photo, setPhoto] = useState(0);
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const m = state.data?.model;
  if (!m) return <Loading state={state} />;

  const avail = async house => {
    if (!await ask(`Apply for ${m.name} House ${house.code}?`)) return;
    try {
      await api('/applications/avail', { method: 'POST', body: { houseId: house._id } });
      navigate('/my-applications');
    } catch (e) { setErr(e.message); }
  };

  return (
    <Panel title={m.name}>
      <Btn color="grey" className="my-3" onClick={() => navigate(-1)}>&lt;- Back</Btn>
      <div className="grid lg:grid-cols-2 gap-6 bg-white text-black p-4">
        <div>
          <img src={m.photos[photo] || '/img/logo.png'} alt={`${m.name} photo ${photo + 1}`} className="w-full h-72 object-cover" />
          <div className="flex gap-2 mt-2 flex-wrap">
            {m.photos.map((p, i) => <button key={p} type="button" onClick={() => setPhoto(i)}><img src={p} alt={`thumbnail ${i + 1}`} className="h-14 w-20 object-cover" /></button>)}
          </div>
          {m.mapImage && <><h4 className="font-bold mt-3">UNIT MAP:</h4><img src={m.mapImage} alt="unit map" className="w-full" /></>}
        </div>
        <div>
          <UnitFacts m={m} />
          {!user && <Link to="/contact"><Btn className="mt-4">Contact Now!</Btn></Link>}
          {user && <>
            <h4 className="font-bold mt-4">HOUSES</h4>
            <HouseGrid houses={m.houses} onPick={user.role === 'client' ? avail : undefined} />
            {user.role === 'client' && <p className="text-sm">Click an available house to <b>AVAIL NOW!</b></p>}
            <ErrorText>{err}</ErrorText>
          </>}
        </div>
      </div>
      {confirmEl}
    </Panel>
  );
}
