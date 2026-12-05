import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, toQuery, useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Actions, Btn, ErrorText, Fact, Field, ListTitle, Loading, Modal, PesoInput, SearchBar, Table,
  date, fullName, peso, PreparedBy, PrintHead, toCentavos, unitLabel, useConfirm } from '../../ui.jsx';

const isLate = i => new Date(new Date(i.dueDate).toDateString()) < new Date(new Date().toDateString());

function PayMonthly({ ownerId, onClose }) {
  const navigate = useNavigate();
  const state = useApi(`/owners/${ownerId}`);
  const [count, setCount] = useState(1);
  const [received, setReceived] = useState('');
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const o = state.data?.owner;
  const items = o ? o.schedule.filter(i => i.status === 'due').slice(0, count) : [];
  const amount = items.reduce((a, i) => a + i.amount, 0);
  const penalty = items.reduce((a, i) => a + (isLate(i) ? Math.round(i.amount * 0.03) : 0), 0);
  const pay = async e => {
    e.preventDefault();
    if (toCentavos(received) < amount + penalty) return setErr('INSUFFICIENT AMOUNT!');
    if (!await ask('Are you sure you want to pay?')) return;
    try {
      const { payment } = await api('/payments/pay', { method: 'POST', body: { ownerId, count, received: toCentavos(received) } });
      navigate(`/receipt/${payment.trxId}`);
    } catch (x) { setErr(x.message); }
  };
  return (
    <Modal open onClose={onClose} title="Monthly Payment">
      {!o ? <Loading state={state} /> : (
        <form onSubmit={pay} className="grid gap-2">
          <p><b>Owner:</b> {fullName(o.client)} ({o.ownerId}) · {unitLabel(o.house)}</p>
          <Field label="Months to pay:" className="max-w-40">
            <select value={count} onChange={e => setCount(Number(e.target.value))}>
              {Array.from({ length: Math.min(12, o.schedule.filter(i => i.status === 'due').length) }, (_, i) => <option key={i}>{i + 1}</option>)}
            </select>
          </Field>
          <p><b>Month of:</b> {items.map(i => date(i.dueDate)).join(', ')}</p>
          <p><b>Amount Due:</b> {peso(amount)}</p>
          <p><b>Penalty (3% if late):</b> {peso(penalty)}</p>
          <p className="text-lg"><b>Total Due:</b> {peso(amount + penalty)}</p>
          <Field label="Payment Received (₱):"><PesoInput required value={received} onChange={setReceived} autoFocus /></Field>
          <ErrorText>{err}</ErrorText>
          <div className="flex gap-2"><Btn type="submit">Pay</Btn><Btn color="grey" onClick={onClose}>Cancel</Btn></div>
        </form>)}
      {confirmEl}
    </Modal>
  );
}

export function Dues() {
  const { user } = useAuth();
  const now = new Date();
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
  const state = useApi(`/payments/dues?month=${month}`);
  const [paying, setPaying] = useState(null);
  const [find, setFind] = useState({});
  // The dues list is small (one row per unpaid installment up to the month), so Search By filters it here.
  // Text: every word typed must appear ("Juan Cruz" finds Juan Orn Dela Cruz). Dates compare as local days.
  const words = String(find.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const day = d => new Date(d).toLocaleDateString('en-CA');
  const rows = state.data?.dues.filter(d => (find.field === 'dueDate'
    ? (!find.from || day(d.dueDate) >= find.from) && (!find.to || day(d.dueDate) <= find.to)
    : !find.field || words.every(w => String(d[find.field] ?? '').toLowerCase().includes(w))));
  const total = rows?.reduce((a, d) => a + d.total, 0) ?? 0;
  return (
    <div>
      <ListTitle>List of Payment Due’s</ListTitle>
      <PrintHead title="List of Payment Due’s" note={`Due up to ${month}`} />
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <SearchBar onSearch={setFind} fields={[{ value: 'ownerId', label: 'OWNER ID' }, { value: 'name', label: 'OWNER NAME' },
          { value: 'unit', label: 'UNIT NAME' }, { value: 'dueDate', label: 'DUE DATE', kind: 'date' }]} />
        <label className="no-print flex items-center gap-2 text-base font-bold pr-[4%]">Due up to:
          <input type="month" value={month} onChange={e => setMonth(e.target.value)} className="bg-sev-field border-0 rounded-md py-1.5" /></label>
      </div>
      <Loading state={state} />
      <Table rows={rows?.map(d => ({ ...d, _id: `${d.owner}-${d.no}` }))} cols={[
        { key: 'ownerId', label: 'Owner ID' }, { key: 'name', label: 'Owner Name' }, { key: 'unit', label: 'Unit Name' },
        { key: 'frequency', label: 'Payment Frequency' }, { key: 'a', label: 'Amount Due', render: d => peso(d.amount) },
        { key: 'p', label: 'Penalty', render: d => (d.penalty ? peso(d.penalty) : '') }, { key: 't', label: 'Total Amount Due', render: d => peso(d.total) },
        { key: 'd', label: 'Due Date', render: d => <span className={d.penalty ? 'text-red-600 font-bold' : ''}>{date(d.dueDate)}</span> },
        ...(user.role === 'accounting' ? [{ key: 'pay', label: 'Action', noPrint: true, render: d => <Btn onClick={() => setPaying(d.owner)}>Pay</Btn> }] : []),
      ]} />
      <p className="text-right font-bold mt-2">TOTAL: {peso(total)}</p>
      <PreparedBy />
      <Actions><Btn onClick={() => window.print()}>Print</Btn></Actions>
      {paying && <PayMonthly ownerId={paying} onClose={() => { setPaying(null); state.reload(); }} />}
    </div>
  );
}

export function Records() {
  const { user } = useAuth();
  const [open, setOpen] = useState(null);
  const [query, setQuery] = useState({});
  const state = useApi(`/payments${toQuery(query)}`);
  // The decks' Search By; a client's records are all their own, so they get no owner name.
  const search = ({ field, q, from, to } = {}) => setQuery(field === 'date' ? { from, to } : field === 'due' ? { dueFrom: from, dueTo: to } : field ? { [field]: q } : {});
  const fields = [{ value: 'trxId', label: 'TRANSACTION ID' }, ...(user.role === 'client' ? [] : [{ value: 'name', label: 'OWNER NAME' }]),
    { value: 'unit', label: 'UNIT NAME' }, { value: 'due', label: 'DUE DATE', kind: 'date' }, { value: 'date', label: 'DATE OF PAYMENT', kind: 'date' }];
  return (
    <div>
      <ListTitle>List of Payments Record</ListTitle>
      <PrintHead title="List of Payments Record" />
      <SearchBar onSearch={search} fields={fields} />
      <Loading state={state} />
      <Table rows={state.data?.payments} onRow={setOpen} cols={[
        { key: 'trxId', label: 'Transaction ID No.' }, { key: 'n', label: 'Owner Name', render: p => fullName(p.client) },
        { key: 'u', label: 'Unit Name', render: p => unitLabel(p.owner?.house) },
        // Reservation and transfer fees have no frequency; name the fee instead.
        { key: 'f', label: 'Payment Frequency', render: p => (p.type === 'Monthly Amortization' ? p.owner?.frequency : p.type) },
        { key: 'a', label: 'Amount Due', render: p => peso(p.amount) }, { key: 'p', label: 'Penalty', render: p => (p.penalty ? peso(p.penalty) : '') },
        { key: 't', label: 'Total Amount Due', render: p => peso(p.amount + p.penalty) }, { key: 'dd', label: 'Due Date', render: p => date(p.dueDate) },
        { key: 'r', label: 'Amount Paid', render: p => peso(p.received - p.change) }, { key: 'b', label: 'Balance', render: p => peso(p.balance) },
        { key: 'd', label: 'Date of Payment', render: p => date(p.createdAt) },
      ]} />
      <p className="text-right font-bold mt-2">TOTAL: {peso(state.data?.total)}</p>
      <PreparedBy />
      <Actions><Btn onClick={() => window.print()}>Print</Btn></Actions>
      {open && <TransactionDetails p={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

// Row click on a record, as on the decks: the payment history of that home owner; a history row opens its
// transaction details (BACK returns to the history).
const frequencyOf = (x, owner) => (x.type === 'Monthly Amortization' ? owner?.frequency?.toUpperCase() : x.type);
function TransactionDetails({ p, onClose }) {
  const navigate = useNavigate();
  const [pick, setPick] = useState(null);
  const owner = useApi(p.owner?._id ? `/payments?owner=${p.owner._id}` : null);
  const history = p.owner?._id ? owner.data?.payments : [p];
  const x = pick ?? p;
  const paidSoFar = (history ?? [x]).filter(h => new Date(h.createdAt) <= new Date(x.createdAt)).reduce((a, h) => a + h.amount + h.penalty, 0);
  return (
    <Modal open wide onClose={onClose} title="Transaction Details">
      <div className="flex flex-wrap justify-between gap-4 mb-4">
        <div className="grid gap-2 w-56">
          <Fact label="Transaction ID No.:">{x.trxId}</Fact>
          {pick && <><Fact label="OWNER NAME:">{fullName(p.client)}</Fact><Fact label="UNIT ID:">{unitLabel(p.owner?.house)}</Fact></>}
        </div>
        <div className="grid gap-2 w-56 content-start">
          <Fact label="Date of Payment:">{date(x.createdAt)}</Fact><Fact label="Due Date:">{date(x.dueDate)}</Fact>
        </div>
      </div>
      {pick ? <>
        <h4 className="text-center font-bold text-lg mb-3">TRANSACTION DETAILS</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-3 mb-2">
          <Fact label="PAYMENT FREQUENCY:">{frequencyOf(x, p.owner)}</Fact><Fact label="PAYMENT FOR:">{x.type}</Fact>
          <Fact label="AMOUNT DUE:">{peso(x.amount)}</Fact><Fact label="PENALTY:">{x.penalty ? peso(x.penalty) : ''}</Fact>
          <Fact label="AMOUNT PAID:">{peso(x.received - x.change)}</Fact><Fact label="TOTAL AMOUNT PAID:">{peso(paidSoFar)}</Fact>
          <Fact label="BALANCE:">{peso(x.balance)}</Fact>
        </div>
        <Actions><Btn onClick={() => setPick(null)}>Back</Btn><Btn color="navy" onClick={() => navigate(`/receipt/${x.trxId}`)}>Official Receipt</Btn></Actions>
      </> : <>
        <h4 className="text-center font-bold mb-2">PAYMENT HISTORY</h4>
        <Loading state={owner} />
        <Table rows={history} onRow={setPick} selected={p._id} cols={[
          { key: 'receiptNo', label: 'OR Number' }, { key: 'trxId', label: 'Transaction ID No.' }, { key: 'type', label: 'Payment Type' },
          { key: 'a', label: 'Amount', render: h => peso(h.amount + h.penalty) }, { key: 'd', label: 'Date of Payment', render: h => date(h.createdAt) },
        ]} />
        <Actions><Btn onClick={onClose}>Close</Btn></Actions>
      </>}
    </Modal>
  );
}
