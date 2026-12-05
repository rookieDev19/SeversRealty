import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { ADDR, BackBtn, Btn, Carousel, ErrorText, Fact, Loading, Modal, ageOf, date, peso, useConfirm } from '../../ui.jsx';

const TILE = { available: 'bg-green-600', reserved: 'bg-yellow-500', sold: 'bg-red-700' };
export const monthlyOf = m => Math.floor((m.price - m.reservationFee) / (m.yearsToPay * 12));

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

// The deck's unit facts: label over a grey box, two per row.
export function UnitFacts({ m, house }) {
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-2">
      <Fact label="HOUSE MODEL:">{m.name}</Fact>
      <Fact label="TOTAL AREA:">{m.lotArea} SQM</Fact>
      <Fact label="Bedrooms:">{m.bedrooms}</Fact>
      <Fact label="Bathrooms:">{m.bathrooms}</Fact>
      <Fact label="No. of Storey:">{m.storeys}</Fact>
      <Fact label="Unit Type:">{m.unitType}</Fact>
      <Fact label="ADDRESS:" className={`col-span-2 ${ADDR}`}>{m.location}</Fact>
      <Fact label="FLOOR AREA:">{m.floorArea} SQM</Fact>
      <Fact label="LOCATION:">{m.phase?.name}</Fact>
      <Fact label="YEARS TO PAY:">Up to {m.yearsToPay}</Fact>
      <Fact label="TOTAL PRICE:">{peso(m.price)}</Fact>
      <Fact label="RESERVATION FEE:">{peso(m.reservationFee)}</Fact>
      <Fact label="PAYMENT:">CASH</Fact>
      <Fact label="Periodic Payments:">{m.paymentFrequency?.toUpperCase()}</Fact>
      <Fact label="Monthly (Amortization):">{peso(monthlyOf(m))}</Fact>
      <Fact label="Property ID:">{m.homeId}</Fact>
      <Fact label="Date Built:">{date(m.dateBuilt)}</Fact>
      {house && <Fact label="HOME UNIT NAME:" className="col-span-2">{m.name} {m.unitType} {house.code}</Fact>}
    </div>
  );
}

// The deck's unit page: BACK and the unit's name, photos on the left, and beside them a box that scrolls
// on its own: facts, then the page's extras (houses), then the unit map.
export function UnitView({ m, house, onBack, action, children }) {
  return (
    <section className="w-full bg-sev-navy text-white p-4">
      {/* On phones the name takes its own row above BACK and the action. */}
      <div className="grid grid-cols-2 sm:grid-cols-[1fr_auto_1fr] items-center gap-2 mb-3">
        <h2 className="col-span-2 sm:col-span-1 sm:col-start-2 sm:row-start-1 text-center text-2xl font-bold">{m.name} {m.unitType}</h2>
        <div className="sm:col-start-1 sm:row-start-1"><BackBtn onClick={onBack} /></div>
        <div className="justify-self-end sm:col-start-3 sm:row-start-1">{action}</div>
      </div>
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <Carousel photos={m.photos} alt={m.name} />
        <div className="sev-scroll border border-gray-500 p-4 lg:max-h-[25rem] lg:overflow-y-auto [&_.fact-v]:bg-[#3a3a3a] [&_.fact-v]:text-white">
          <UnitFacts m={m} house={house} />
          {children}
          {m.mapImage && <div className="mt-5"><h4 className="font-bold text-center mb-2">UNIT MAP:</h4><img loading="lazy" decoding="async" src={m.mapImage} alt={`${m.name} unit map`} className="w-full bg-white" /></div>}
        </div>
      </div>
    </section>
  );
}

// Client's AVAIL NOW!: the application form pre-filled from their account.
function AvailForm({ m, house, onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const submit = async () => {
    if (!await ask('Are you sure you want to submit this application?')) return;
    try { await api('/applications/avail', { method: 'POST', body: { houseId: house._id } }); navigate('/my-applications'); } catch (e) { setErr(e.message); }
  };
  return (
    <Modal open wide onClose={onClose} title="View Application Form">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <Fact label="HOME UNIT NAME:">{m.name} {house.code}</Fact><Fact label="Phase #:">{m.phase?.name}</Fact><Fact label="Block #:">{house.code}</Fact>
        <Fact label="First Name:">{user.firstName}</Fact><Fact label="Middle Name:">{user.middleName}</Fact><Fact label="Last Name:">{user.lastName}</Fact>
        <Fact label="Date of Birth:">{date(user.birthdate)}</Fact><Fact label="Age:">{ageOf(user.birthdate)}</Fact><Fact label="Sex:">{user.sex}</Fact>
        <Fact label="Phone #1:">{user.phone1}</Fact><Fact label="Phone #2:">{user.phone2}</Fact><Fact label="Marital Status:">{user.maritalStatus}</Fact>
        <Fact label="Current Address:" className={`col-span-full ${ADDR}`}>{user.currentAddress}</Fact>
        <Fact label="Permanent Address:" className={`col-span-full ${ADDR}`}>{user.permanentAddress}</Fact>
        <Fact label="Selected Home Unit:">{m.name} {m.unitType} {house.code}</Fact><Fact label="Price of Home Unit:">{peso(m.price)}</Fact>
        <Fact label="Years to pay:">Up to {m.yearsToPay}</Fact><Fact label="Monthly Amortization:">{peso(monthlyOf(m))}</Fact>
        <Fact label="Reservation Fee:">{peso(m.reservationFee)}</Fact><Fact label="Payment:">CASH</Fact>
      </div>
      <ErrorText>{err}</ErrorText>
      <div className="flex justify-center gap-3 mt-4"><Btn onClick={submit}>Submit</Btn><Btn onClick={onClose}>Close</Btn></div>
      {confirmEl}
    </Modal>
  );
}

export default function UnitDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const state = useApi(`/units/models/${id}`);
  const [house, setHouse] = useState(null);
  const [form, setForm] = useState(false);
  const m = state.data?.model;
  if (!m) return <Loading state={state} />;
  const isClient = user?.role === 'client';

  return (
    <UnitView m={m} house={house} onBack={() => navigate(-1)}>
      {!user && <Link to="/contact" className="block w-fit mx-auto mt-4"><Btn>Contact Now!</Btn></Link>}
      {user && <>
        <h4 className="font-bold mt-4">HOME UNITS {isClient && '(pick an available unit)'}</h4>
        <HouseGrid houses={m.houses} picked={house?._id} onPick={isClient ? setHouse : undefined} />
        {isClient && <div className="text-center"><Btn disabled={!house} onClick={() => setForm(true)}>Avail Now!</Btn></div>}
      </>}
      {form && <AvailForm m={m} house={house} onClose={() => setForm(false)} />}
    </UnitView>
  );
}
