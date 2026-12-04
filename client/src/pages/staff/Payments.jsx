import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, toQuery, useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Actions, Btn, ErrorText, Fact, Field, ListTitle, Loading, Modal, PesoInput, SearchBar, Table,
  date, fullName, peso, stamp, toCentavos, unitLabel, useConfirm } from '../../ui.jsx';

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
  const rows = state.data?.dues.filter(d => (find.field === 'dueDate'
    ? (!find.from || d.dueDate.slice(0, 10) >= find.from) && (!find.to || d.dueDate.slice(0, 10) <= find.to)
    : !find.field || String(d[find.field] ?? '').toLowerCase().includes(find.q.toLowerCase())));
  const total = rows?.reduce((a, d) => a + d.total, 0) ?? 0;
  return (
    <div>
      <ListTitle>List of Payment Due’s</ListTitle>
      <div className="print-only text-center font-bold">LIST OF PAYMENT DUES – up to {month} · PREPARED BY: {fullName(user)} · {stamp()}</div>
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
        ...(user.role === 'accounting' ? [{ key: 'pay', label: 'Action', render: d => <Btn className="no-print" onClick={() => setPaying(d.owner)}>Pay</Btn> }] : []),
      ]} />
      <p className="text-right font-bold mt-2">TOTAL: {peso(total)}</p>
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
  const search = ({ field, q, from, to } = {}) => setQuery(field === 'date' ? { from, to } : field ? { q } : {});
  return (
    <div>
      <ListTitle>List of Payments Record</ListTitle>
      <div className="print-only text-center font-bold">PAYMENT RECORDS · PREPARED BY: {fullName(user)} · {stamp()}</div>
      <SearchBar onSearch={search} fields={[{ value: 'date', label: 'DATE OF PAYMENT', kind: 'date' }, { value: 'q', label: 'TRANSACTION ID / OWNER / NAME' }]} />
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
      <Actions><Btn onClick={() => window.print()}>Print</Btn></Actions>
      {open && <TransactionDetails p={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

// Row click on a record: this payment, then every payment of the same home owner.
function TransactionDetails({ p, onClose }) {
  const navigate = useNavigate();
  const owner = useApi(p.owner?._id ? `/owners/${p.owner._id}` : null);
  const history = p.owner?._id ? owner.data?.payments : [p];
  return (
    <Modal open wide onClose={onClose} title="Transaction Details">
      <div className="grid grid-cols-3 gap-3 mb-4">
        <Fact label="Transaction ID:">{p.trxId}</Fact><Fact label="Date of Payment:">{date(p.createdAt)}</Fact><Fact label="Due Date:">{date(p.dueDate)}</Fact>
      </div>
      <h4 className="text-center font-bold mb-2">PAYMENT HISTORY</h4>
      <Table rows={history} onRow={x => navigate(`/receipt/${x.trxId}`)} cols={[
        { key: 'receiptNo', label: 'OR Number' }, { key: 'trxId', label: 'Transaction ID No.' }, { key: 'type', label: 'Payment Type' },
        { key: 'a', label: 'Amount', render: x => peso(x.amount + x.penalty) }, { key: 'd', label: 'Date of Payment', render: x => date(x.createdAt) },
      ]} />
      <p className="text-center text-sm mt-1">Click a payment to open its official receipt.</p>
      <Actions><Btn onClick={onClose}>Close</Btn></Actions>
    </Modal>
  );
}
