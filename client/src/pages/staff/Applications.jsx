import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, toQuery, useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { UNIT_TYPES } from '../public/Units.jsx';
import { Btn, ErrorText, Field, ListTitle, Loading, Modal, PesoInput, SearchBar, StatusText, Table,
  fullName, longDate, peso, stamp, toCentavos, useConfirm } from '../../ui.jsx';

export const STATUSES = ['Pending', 'For Payment', 'Approved', 'Cancelled'];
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
  const [paying, setPaying] = useState(null);
  const cols = user.role === 'accounting'
    ? [...appCols, { key: 'pay', label: 'Action', render: a => a.status === 'For Payment'
      ? <Btn onClick={e => { e.stopPropagation(); setPaying(a); }}>Pay</Btn> : null }]
    : appCols;
  return (
    <div>
      <ListTitle>List of Applications</ListTitle>
      <div className="print-only text-center font-bold">SEVER'S REALTY – LIST OF APPLICATIONS – {stamp()}</div>
      <div className="flex flex-wrap justify-between items-center">
        <SearchBar onSearch={setQuery} fields={[
          { value: 'appId', label: 'APPLICATION ID NO.' }, { value: 'applicationDate', label: 'APPLICATION DATE', kind: 'date' },
          { value: 'applicant', label: 'APPLICANT' }, { value: 'unitName', label: 'UNIT NAME' },
          { value: 'unitType', label: 'UNIT TYPE', kind: 'select', options: UNIT_TYPES },
          { value: 'status', label: 'STATUS', kind: 'select', options: STATUSES }, { value: 'paymentDate', label: 'DATE OF PAYMENT', kind: 'date' },
        ]} />
        <div className="no-print flex gap-2">
          {user.role === 'liaison' && <>
            <Link to="/applications-new"><Btn color="green">Add</Btn></Link>
            <Link to="/assume"><Btn color="navy">Assume</Btn></Link>
          </>}
          <Btn color="grey" onClick={() => window.print()}>Print</Btn>
        </div>
      </div>
      <Loading state={state} />
      <Table cols={cols} rows={state.data?.applications} onRow={a => navigate(`/applications/${a._id}`)} />
      {user.role === 'accounting' && <p className="text-sm mt-2">Applications with status <b>For Payment</b> are waiting for the reservation fee.</p>}
      {paying && <PayReservation app={paying} onClose={() => { setPaying(null); state.reload(); }} />}
    </div>
  );
}
