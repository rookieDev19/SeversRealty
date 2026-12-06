import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ApplicationView from './ApplicationView.jsx';
import { api, toQuery, useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { UNIT_TYPES } from '../public/Units.jsx';
import { Actions, Btn, ErrorText, Field, ListTitle, Loading, Modal, PesoInput, SearchBar, StatusText, Table,
  fullName, longDate, peso, PreparedBy, PrintHead, toCentavos, useConfirm } from '../../ui.jsx';

export const STATUSES = ['For Payment', 'Paid'];
export const appCols = [
  { key: 'appId', label: 'Application ID No.' },
  { key: 'date', label: 'Application Date', render: a => longDate(a.createdAt) },
  { key: 'name', label: 'Applicant', render: a => fullName(a.form) },
  { key: 'unit', label: 'Unit Name', render: a => `${a.house?.model?.name ?? ''} ${a.house?.code ?? ''}` },
  { key: 'type', label: 'Unit Type', render: a => a.house?.model?.unitType },
  { key: 'amount', label: 'Unit Amount', render: a => peso(a.house?.model?.price) },
  { key: 'status', label: 'Status', render: a => <StatusText s={a.status} /> },
  { key: 'fee', label: 'Reservation Fee', render: a => peso(a.house?.model?.reservationFee) },
  { key: 'paid', label: 'Date of Payment', render: a => longDate(a.paidAt) },
];

// Accounting: receive the reservation fee, then open the official receipt.
export function PayReservation({ app, onClose }) {
  const navigate = useNavigate();
  const [received, setReceived] = useState('');
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const due = app.house.model.reservationFee;
  const { user } = useAuth();
  const pay = async e => {
    e.preventDefault();
    if (toCentavos(received) < due) return setErr('INSUFFICIENT AMOUNT!');
    if (!await ask('Are you sure you want to pay?')) return;
    try {
      const { payment } = await api(`/applications/${app._id}/reservation-payment`, { method: 'POST', body: { received: toCentavos(received) } });
      navigate(`/receipt/${payment.trxId}`);
    } catch (x) { setErr(x.message); }
  };
  return (
    <Modal open onClose={onClose} title="Reservation Payment">
      <form onSubmit={pay} className="grid gap-3">
        <p><b>Applicant:</b> {fullName(app.form)} ({app.appId})</p>
        <p><b>Unit:</b> {app.house.model.name} {app.house.code}</p>
        <p className="text-lg"><b>Amount Due:</b> {peso(due)}</p>
        <Field label="Amount Received (₱):"><PesoInput required value={received} onChange={setReceived} autoFocus /></Field>
        <p><b>Received By:</b> {fullName(user)}, Accounting Officer</p>
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2"><Btn type="submit">Pay</Btn><Btn color="grey" onClick={onClose}>Cancel</Btn></div>
      </form>
      {confirmEl}
    </Modal>
  );
}

export default function Applications() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState({});
  const state = useApi(`/applications${toQuery(query)}`);
  const [sel, setSel] = useState(null);
  const [open, setOpen] = useState(null);
  const [paying, setPaying] = useState(null);
  const [adding, setAdding] = useState(false);
  return (
    <div>
      <ListTitle>List of Applications</ListTitle>
      <PrintHead title="List of Applications" />
      <SearchBar onSearch={setQuery} fields={[
        { value: 'appId', label: 'APPLICATION ID NO.' }, { value: 'applicationDate', label: 'APPLICATION DATE', kind: 'date' },
        { value: 'applicant', label: 'APPLICANT' }, { value: 'unitName', label: 'UNIT NAME' },
        { value: 'unitType', label: 'UNIT TYPE', kind: 'select', options: UNIT_TYPES },
        { value: 'status', label: 'STATUS', kind: 'select', options: STATUSES }, { value: 'paymentDate', label: 'DATE OF PAYMENT', kind: 'date' },
      ]} />
      <Loading state={state} table />
      <Table cols={appCols} rows={state.data?.applications} selected={sel?._id} onRow={a => { setSel(a); setOpen(a._id); }} />
      <PreparedBy />
      <Actions>
        {user.role === 'liaison' && <Btn onClick={() => setAdding(true)}>Add</Btn>}
        {user.role === 'accounting' && <Btn disabled={sel?.status !== 'For Payment'} onClick={() => setPaying(sel)}>Pay</Btn>}
        <Btn onClick={() => window.print()}>Print</Btn>
      </Actions>
      {user.role === 'accounting' && <p className="no-print text-center text-sm">Select an application with status <b>For Payment</b>, then click PAY.</p>}
      {open && <ApplicationView id={open} onClose={() => { setOpen(null); state.reload(); }} />}
      {paying && <PayReservation app={paying} onClose={() => { setPaying(null); setSel(null); state.reload(); }} />}
      <Modal open={adding} onClose={() => setAdding(false)} title="Sever's says">
        {/* The two choices are the call to action; Close sits apart at the bottom, muted. */}
        <p className="text-center mb-4">What kind of application?</p>
        <div className="grid grid-cols-2 gap-3 min-w-[min(22rem,80vw)]">
          <div className="grid gap-1 text-center"><Btn className="py-3 text-base" onClick={() => navigate('/applications-new')}>New</Btn>
            <span className="text-xs text-gray-600">A buyer reserves an available house</span></div>
          <div className="grid gap-1 text-center"><Btn color="navy" className="py-3 text-base" onClick={() => navigate('/assume')}>Assume</Btn>
            <span className="text-xs text-gray-600">A buyer takes over an owner's house</span></div>
        </div>
        <div className="flex justify-center border-t border-gray-300 mt-5 pt-3">
          <Btn color="grey" onClick={() => setAdding(false)}>Close</Btn>
        </div>
      </Modal>
    </div>
  );
}
