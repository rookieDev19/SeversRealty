import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { PersonInfo } from '../Account.jsx';
import { UnitFacts } from '../public/UnitDetails.jsx';
import { Btn, Info, ListTitle, Loading, StatusText, Table, Tabs, date, fullName, longDate, peso, unitLabel } from '../../ui.jsx';

// Mortgage summary used by staff and by the client's My Home.
export function MortgageInfo({ o }) {
  const day = o.schedule[0] && new Date(o.schedule[0].dueDate).getDate();
  return (
    <div className="grid md:grid-cols-2 gap-x-8">
      <Info label="Total Home Unit Price:">{peso(o.price)}</Info>
      <Info label="Reservation Fee:">{peso(o.reservationFee)}</Info>
      <Info label="Payment Frequency:">{o.frequency}</Info>
      <Info label="Term:">{o.yearsToPay} Years</Info>
      <Info label="Monthly Payment:">{peso(o.schedule[0]?.amount)}</Info>
      <Info label="Due Date:">Every {day}{['th', 'st', 'nd', 'rd'][day % 10 > 3 || [11, 12, 13].includes(day) ? 0 : day % 10]} of the month</Info>
      <Info label="Next Due:">{o.nextDue ? `${date(o.nextDue.dueDate)} – ${peso(o.nextDue.amount)}` : 'Fully paid'}</Info>
      <Info label="Late Penalty:">3% of the installment</Info>
      <Info label="Total Paid:">{peso(o.totalPaid)}</Info>
      <Info label="Remaining Balance:">{peso(o.balance)}</Info>
      <Info label="Approval Date:">{longDate(o.purchaseDate)}</Info>
      <Info label="Start Date:">{longDate(o.schedule[0]?.dueDate)}</Info>
    </div>
  );
}

export function Schedule({ o }) {
  return <Table rows={o.schedule.map(i => ({ ...i, _id: i.no }))} cols={[
    { key: 'no', label: 'No.' }, { key: 'd', label: 'Due Date', render: i => date(i.dueDate) },
    { key: 'a', label: 'Amount', render: i => peso(i.amount) },
    { key: 'b', label: 'Balance', render: i => peso(o.schedule.filter(x => x.no > i.no).reduce((a, x) => a + x.amount, 0)) },
    { key: 's', label: 'Status', render: i => <StatusText s={i.status === 'paid' ? 'PAID' : i.status.toUpperCase()} /> },
    { key: 'p', label: 'Date Paid', render: i => date(i.paidAt) },
  ]} />;
}

export function History({ payments, base = '/receipt' }) {
  return <Table rows={payments} cols={[
    { key: 'trxId', label: 'Transaction ID' }, { key: 'd', label: 'Transaction Date', render: p => longDate(p.createdAt) },
    { key: 'type', label: 'Transaction Type' }, { key: 'a', label: 'Amount Paid', render: p => peso(p.amount + p.penalty) },
    { key: 'receiptNo', label: 'Reference No.' }, { key: 'remarks', label: 'Remarks' },
    { key: 'v', label: '', render: p => <Link to={`${base}/${p.trxId}`} className="text-sev-blue underline">Receipt</Link> },
  ]} />;
}

export default function OwnerView() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const state = useApi(`/owners/${id}`);
  const isClient = user.role === 'client';
  const tabs = isClient ? ['Unit Details', 'Mortgage Info', 'Payment Schedule', 'Utilities & Rules', 'Payments']
    : ["Owner's Info", 'House Availed', 'Amortization Schedule', 'Transaction History', 'Land Title', 'Assume Details'];
  const [tab, setTab] = useState(tabs[0]);
  if (!state.data) return <Loading state={state} />;
  const { owner: o, payments } = state.data;
  const phase = o.house.model.phase;

  return (
    <div className="max-w-6xl mx-auto">
      <ListTitle>{isClient ? 'My Home' : "Home Owner's Info"}</ListTitle>
      <div className="flex justify-between items-center">
        <Btn color="grey" onClick={() => navigate(-1)}>Back</Btn>
        <div className="text-right"><b>{o.ownerId}</b> · {fullName(o.client)} · {unitLabel(o.house)} · <StatusText s={o.accountState} /></div>
      </div>
      <Tabs tabs={tabs} active={tab} onChange={setTab} />
      {tab === "Owner's Info" && <PersonInfo p={o.client} />}
      {(tab === 'House Availed' || tab === 'Unit Details') && <>
        <Table rows={[o]} cols={[
          { key: 'p', label: 'Property ID', render: () => o.house.model.homeId }, { key: 'u', label: 'Unit', render: () => unitLabel(o.house) },
          { key: 'l', label: 'Location', render: () => o.house.model.location }, { key: 'a', label: 'Lot Area', render: () => `${o.house.model.lotArea} SQM` },
          { key: 'm', label: 'Monthly Amortization', render: () => peso(o.schedule[0]?.amount) },
          { key: 'r', label: 'Remaining Balance', render: () => peso(o.balance) },
          { key: 's', label: 'Status', render: () => (o.balance ? 'ON GOING' : 'OWNED') }]} />
        <div className="mt-4"><UnitFacts m={o.house.model} /></div>
        {!isClient && <div className="mt-4"><MortgageInfo o={o} /></div>}
      </>}
      {tab === 'Mortgage Info' && <MortgageInfo o={o} />}
      {(tab === 'Amortization Schedule' || tab === 'Payment Schedule') && <Schedule o={o} />}
      {(tab === 'Transaction History' || tab === 'Payments') && <History payments={payments} />}
      {tab === 'Utilities & Rules' && (
        <div className="grid md:grid-cols-2 gap-8">
          <div><h3 className="font-bold mb-2">Utilities &amp; Services</h3>
            <Info label="Electric:">{phase.utilities?.electric}</Info><Info label="Water:">{phase.utilities?.water}</Info><Info label="Trash Service:">{phase.utilities?.trash}</Info></div>
          <div><h3 className="font-bold mb-2">Community Rules</h3>
            <Info label="Pet Policy:">{phase.rules?.pets}</Info><Info label="Quiet Hours:">{phase.rules?.quietHours}</Info><Info label="Amenities:">{phase.rules?.amenities}</Info></div>
        </div>
      )}
      {tab === 'Land Title' && (
        <div>
          <Info label="Requirements:">{o.landTitle.requirementsComplete ? 'COMPLETE' : 'INCOMPLETE'}</Info>
          <Info label="State:"><StatusText s={o.landTitle.state} /></Info>
          <Info label="Date of Full Payment:">{longDate(o.fullPaymentDate) || 'Not yet fully paid'}</Info>
          <Info label="Date Released:">{longDate(o.landTitle.releasedAt)}</Info>
        </div>
      )}
      {tab === 'Assume Details' && (o.assumedFrom ? (
        <div>
          <Info label="Original Owner:">{fullName(o.assumedFrom.client)} ({o.assumedFrom.ownerId})</Info>
          <Info label="Unit Name:">{unitLabel(o.house)}</Info>
          <Info label="Price:">{peso(o.price)}</Info>
          <Info label="Transfer Fee:">{peso(o.transferFee)}</Info>
          <Info label="Date Assumed:">{longDate(o.purchaseDate)}</Info>
        </div>) : <p>This is an original purchase (not assumed).</p>)}
    </div>
  );
}
