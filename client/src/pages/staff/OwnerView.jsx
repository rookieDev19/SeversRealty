import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../../api.js';
import { UnitFacts } from '../public/UnitDetails.jsx';
import { Agreement } from './Assume.jsx';
import { REQS } from './AddApplication.jsx';
import { ADDR, Actions, Btn, Carousel, Fact, Loading, Modal, Photo, StatusText, Table, ageOf, date, fullName, longDate, peso, unitLabel } from '../../ui.jsx';

const ordinal = d => `${d}${['th', 'st', 'nd', 'rd'][d % 10 > 3 || [11, 12, 13].includes(d % 100) ? 0 : d % 10]}`;

// Mortgage summary used by staff and by the client's My Home.
export function MortgageInfo({ o }) {
  const day = o.schedule[0] && new Date(o.schedule[0].dueDate).getDate();
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      <Fact label="Total Home Unit Price:">{peso(o.price)}</Fact>
      <Fact label="Payment Frequency:">{o.frequency}</Fact>
      <Fact label="Term:">{o.yearsToPay} Years</Fact>
      <Fact label="Reservation Fee:">{peso(o.reservationFee)}</Fact>
      <Fact label="Monthly Amortization:">{peso(o.schedule[0]?.amount)}</Fact>
      <Fact label="Due Date:">{day ? `Every ${ordinal(day)} of the month` : ''}</Fact>
      <Fact label="Late Penalty:">3%</Fact>
      <Fact label="Total Paid:">{peso(o.totalPaid)}</Fact>
      <Fact label="Remaining Balance:">{peso(o.balance)}</Fact>
      <Fact label="Approval Date:">{longDate(o.purchaseDate)}</Fact>
      <Fact label="Start Date:">{longDate(o.schedule[0]?.dueDate)}</Fact>
      <Fact label="Status:">{o.balance ? 'ON GOING' : 'FULLY PAID'}</Fact>
    </div>
  );
}

// The deck's AMORTIZATION SCHEDULE: pick a year, see DATE / AMOUNT / BALANCE.
export function Schedule({ o }) {
  const years = [...new Set(o.schedule.map(i => new Date(i.dueDate).getFullYear()))];
  const [year, setYear] = useState(years[0]);
  const rows = o.schedule.filter(i => new Date(i.dueDate).getFullYear() === year);
  return (
    <div>
      <h4 className="text-center font-bold">AMORTIZATION SCHEDULE</h4>
      <div className="flex justify-end my-2">
        <select aria-label="Year" value={year} onChange={e => setYear(Number(e.target.value))} className="bg-sev-field rounded-md px-3 py-1 font-bold">{years.map(y => <option key={y}>{y}</option>)}</select>
      </div>
      <div className="[&_th]:bg-sev-orange"><Table rows={rows.map(i => ({ ...i, _id: i.no }))} cols={[
        { key: 'd', label: 'Date', render: i => date(i.dueDate) }, { key: 'a', label: 'Amount', render: i => peso(i.amount) },
        { key: 'b', label: 'Balance', render: i => peso(o.schedule.filter(x => x.no > i.no).reduce((a, x) => a + x.amount, 0)) },
      ]} /></div>
    </div>
  );
}

function History({ payments }) {
  const navigate = useNavigate();
  return <Table rows={payments} onRow={p => navigate(`/receipt/${p.trxId}`)} cols={[
    { key: 'trxId', label: 'Transaction ID' }, { key: 'd', label: 'Transaction Date', render: p => date(p.createdAt) },
    { key: 'type', label: 'Transaction Type' }, { key: 'a', label: 'Amount Paid', render: p => peso(p.amount + p.penalty) },
    { key: 'receiptNo', label: 'Reference No.' }, { key: 'remarks', label: 'Remarks' },
  ]} />;
}

// The deck's VIEW UNIT: light grey panel, dark value boxes.
const UnitView = ({ m, house }) => (
  <div className="bg-[#a6a6a6] p-4 grid md:grid-cols-2 gap-4 [&_.fact-v]:bg-[#3a3a3a] [&_.fact-v]:text-white"><Carousel photos={m.photos} alt={m.name} /><UnitFacts m={m} house={house} /></div>
);

// Owner's info grid: small capital labels, as on the deck; smaller values on phones so two columns still fit.
const INFO = 'grid grid-cols-2 sm:grid-cols-3 grid-flow-row-dense gap-3 [&>div>div:first-child]:uppercase [&>div>div:first-child]:text-xs max-sm:[&_.fact-v]:text-sm';

// Staff: row click on a home owner opens HOUSE AVAILED with every house they own; a house opens its TRANSACTION HISTORY and sub-views.
export default function OwnerView({ id, onClose }) {
  const [cur, setCur] = useState(id); // the house (owner record) the history views are about
  const state = useApi(`/owners/${cur}`);
  const [view, setView] = useState('availed');
  const back = to => <Actions><Btn onClick={() => setView(to)}>Back</Btn></Actions>;
  const title = t => <h4 className="mx-auto w-fit bg-sev-orange text-white font-bold text-lg px-6 py-1 mb-3">{t}</h4>;
  // useApi keeps the previous house while the next loads: wait for the one that was clicked.
  if (state.data?.owner._id !== cur) return <Modal open wide onClose={onClose} title="Home Owner"><Loading state={state} /></Modal>;
  const { owner: o, payments, houses } = state.data;
  const c = o.client;
  const m = o.house.model;

  return (
    <Modal open wide onClose={onClose} title={fullName(c)}>
      {view === 'availed' && <>
        {title('HOUSE AVAILED')}
        <Table rows={houses} onRow={h => { setCur(h._id); setView('history'); }} cols={[
          { key: 'p', label: 'Property ID', render: h => h.house.model.homeId },
          { key: 'l', label: 'Location', render: h => h.house.model.location },
          { key: 't', label: 'Unit Type', render: h => h.house.model.unitType }, { key: 'a', label: 'Lot Area', render: h => `${h.house.model.lotArea} SQM` },
          { key: 'm', label: 'Monthly Amortization', render: h => peso(h.schedule[0]?.amount) },
          { key: 'r', label: 'Remaining Balance', render: h => peso(h.balance) },
          { key: 's', label: 'Status', render: h => h.accountState === 'Inactive' ? <b className="text-gray-600">TRANSFERRED</b>
            : <b className={h.balance ? '' : 'text-sev-blue'}>{h.balance ? 'ON GOING' : 'FULLY PAID'}</b> }]} />
        <Actions><Btn onClick={() => setView('info')}>Owner's Info</Btn><Btn onClick={onClose}>Close</Btn></Actions>
      </>}
      {view === 'history' && <>
        {title('TRANSACTION HISTORY')}
        <History payments={payments} />
        <div className="no-print flex flex-wrap justify-end gap-3 mt-4">
          {o.assumedFrom && <Btn onClick={() => setView('assume')}>View Assume Details</Btn>}
          <Btn onClick={() => setView('unit')}>View Unit</Btn>
          <Btn onClick={() => setView('land')}>Land Title</Btn>
          <Btn onClick={() => setView('schedule')}>Amortization Schedule</Btn>
        </div>
        {back('availed')}
      </>}
      {view === 'assume' && <>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Fact label="Unit Name:">{m.name} {m.unitType}</Fact><Fact label="Original Owner:">{fullName(o.assumedFrom.client)}</Fact>
          <Fact label="Price:">{peso(o.price)}</Fact><Fact label="Years to Pay:">{o.yearsToPay}</Fact>
        </div>
        {/* The assuming buyer's requirements; assumptions made before they were collected have none. */}
        {o.requirements?.length > 0 && <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 my-4 text-center">
          {REQS.map(([k, label]) => { const r = o.requirements.find(x => x.type === k); return r && <div key={k}><div className="font-bold text-sm">{label}:</div>
            <a href={`/api/applications/files/${r.file}`} target="_blank" rel="noreferrer"><Btn>View</Btn></a></div>; })}
        </div>}
        <h4 className="text-center font-bold mt-4">ASSUMPTION AGREEMENT</h4>
        {/* The photo of the signed copy, as on the deck; assumptions made before it was collected show the agreement's text. */}
        {o.agreement ? <div className="max-h-96 overflow-auto w-fit max-w-full mx-auto border border-gray-400 bg-white">
          <img src={`/api/applications/files/${o.agreement}`} alt="Signed assumption agreement" className="w-[36rem] max-w-full" /></div>
          : <div className="max-h-80 overflow-auto"><Agreement buyer={fullName(c)} owner={{ ...o.assumedFrom, house: o.house }} liaison={o.approvedBy ? fullName(o.approvedBy) : '__________'} on={o.purchaseDate} /></div>}
        {back('history')}
      </>}
      {view === 'unit' && <><UnitView m={m} house={o.house} />{back('history')}</>}
      {view === 'land' && <>
        <div className="grid grid-cols-2 gap-3">
          <Fact label="Requirements:">{o.landTitle.requirementsComplete ? 'COMPLETE' : 'INCOMPLETE'}</Fact>
          <Fact label="Land Title:"><StatusText s={o.landTitle.state} /></Fact>
          <Fact label="Date of Full Payment:">{longDate(o.fullPaymentDate) || 'Not yet fully paid'}</Fact>
          <Fact label="Date Released:">{longDate(o.landTitle.releasedAt)}</Fact>
        </div>
        {back('history')}
      </>}
      {view === 'schedule' && <><Schedule o={o} />{back('history')}</>}
      {view === 'info' && <>
        <h4 className="text-center font-bold bg-gray-300 py-1 mb-3">HOME OWNER'S INFO</h4>
        <div className="mb-3"><Photo file={o.photo ?? o.application?.photo} alt={fullName(c)} /></div>
        <div className={INFO}>
          <Fact label="Last Name:">{c.lastName}</Fact><Fact label="First Name:">{c.firstName}</Fact><Fact label="Middle Name:">{c.middleName}</Fact>
          <Fact label="Sex:">{c.sex}</Fact><Fact label="Citizenship:">{c.citizenship}</Fact><Fact label="Date of Birth:">{date(c.birthdate)}</Fact>
          <Fact label="Marital Status:">{c.maritalStatus}</Fact><Fact label="Email Address:" className="col-span-2 sm:col-span-1">{c.email}</Fact><Fact label="Phone No.:">{c.phone1}</Fact>
          <Fact label="Age:">{ageOf(c.birthdate)}</Fact><Fact label="Phone No. 2:">{c.phone2}</Fact><Fact label="Employment Status:">{c.employmentStatus}</Fact>
          <Fact label="Occupation:">{c.occupation}</Fact><Fact label="Employer / Organization:">{c.employer}</Fact>
          <Fact label="Monthly Income:">{c.monthlyIncome ? peso(c.monthlyIncome * 100) : ''}</Fact>
          <Fact label="Current Address:" className={`col-span-full ${ADDR}`}>{c.currentAddress}</Fact>
          <Fact label="Permanent Address:" className={`col-span-full ${ADDR}`}>{c.permanentAddress}</Fact>
        </div>
        <h4 className="text-center font-bold bg-gray-300 py-1 my-3">OWNERSHIP</h4>
        <div className={INFO}>
          <Fact label="Owner ID:">{o.ownerId}</Fact><Fact label="Home Unit:">{unitLabel(o.house)}</Fact><Fact label="Type of Ownership:">{o.ownershipType}</Fact>
          <Fact label="Date Acquired:">{date(o.purchaseDate)}</Fact><Fact label="Account State:">{o.accountState}</Fact>
          <Fact label="Assumed From:">{o.assumedFrom ? fullName(o.assumedFrom.client) : '—'}</Fact>
        </div>
        {back('availed')}
      </>}
    </Modal>
  );
}

// Client: row click in List of My Home.
export function MyHomeView({ id, onClose }) {
  const state = useApi(`/owners/${id}`);
  const [sched, setSched] = useState(false);
  if (!state.data) return <Modal open wide onClose={onClose} title="My Home"><Loading state={state} /></Modal>;
  const o = state.data.owner;
  const m = o.house.model;
  const phase = m.phase;
  return (
    <Modal open wide onClose={onClose} title={sched ? fullName(o.client) : `${m.name} ${m.unitType} ${o.house.code}`}>
      {sched ? <><Schedule o={o} /><Actions><Btn onClick={() => setSched(false)}>Back</Btn></Actions></> : <>
        <div className="grid md:grid-cols-2 gap-4">
          <Carousel photos={m.photos} alt={m.name} />
          <div className="grid grid-cols-2 gap-2 content-start">
            <Fact label="Address:" className={`col-span-2 ${ADDR}`}>{m.location}</Fact>
            <Fact label="House Unit Type:">{m.unitType}</Fact><Fact label="Move-in Date:">{date(o.purchaseDate)}</Fact>
            <Fact label="House Size:">{m.floorArea} SQM</Fact><Fact label="Lot Size:">{m.lotArea} SQM</Fact>
            <Fact label="Bedrooms:">{m.bedrooms}</Fact><Fact label="Bathrooms:">{m.bathrooms}</Fact>
          </div>
        </div>
        <h4 className="font-bold mt-5 mb-2">MORTGAGE INFO</h4>
        <MortgageInfo o={o} />
        <Actions><Btn onClick={() => setSched(true)}>Amortization Schedule</Btn></Actions>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="grid gap-2"><h4 className="font-bold">Utilities &amp; Services</h4>
            <Fact label="Electric:">{phase.utilities?.electric}</Fact><Fact label="Water:">{phase.utilities?.water}</Fact><Fact label="Trash Service:">{phase.utilities?.trash}</Fact></div>
          <div className="grid gap-2"><h4 className="font-bold">Community Rules</h4>
            <Fact label="Pet Policy:">{phase.rules?.pets}</Fact><Fact label="Quiet Hours:">{phase.rules?.quietHours}</Fact><Fact label="Amenities:">{phase.rules?.amenities}</Fact></div>
        </div>
        <Actions><Btn onClick={onClose}>Close</Btn></Actions>
      </>}
    </Modal>
  );
}
