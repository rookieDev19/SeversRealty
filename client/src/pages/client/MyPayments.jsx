import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toQuery, useApi } from '../../api.js';
import { ListTitle, Loading, SearchBar, Table, longDate, peso, unitLabel } from '../../ui.jsx';

export default function MyPayments() {
  const navigate = useNavigate();
  const [query, setQuery] = useState({});
  const state = useApi(`/payments${toQuery(query)}`);
  const search = ({ field, q, from, to } = {}) => setQuery(field === 'date' ? { from, to } : field ? { q } : {});
  return (
    <div>
      <ListTitle>My Payment</ListTitle>
      <SearchBar onSearch={search} fields={[{ value: 'date', label: 'DATE OF PAYMENT', kind: 'date' }, { value: 'q', label: 'TRANSACTION ID / RECEIPT NO.' }]} />
      <Loading state={state} />
      <Table rows={state.data?.payments} onRow={p => navigate(`/receipt/${p.trxId}`)} cols={[
        { key: 'trxId', label: 'Transaction ID' }, { key: 'receiptNo', label: 'OR Number' },
        { key: 'd', label: 'Date of Payment', render: p => longDate(p.createdAt) }, { key: 'type', label: 'Payment For' },
        { key: 'u', label: 'Unit', render: p => unitLabel(p.owner?.house) },
        { key: 'a', label: 'Amount', render: p => peso(p.amount) }, { key: 'p', label: 'Penalty', render: p => peso(p.penalty) },
        { key: 't', label: 'Total Paid', render: p => peso(p.amount + p.penalty) },
      ]} />
      <p className="text-right font-bold mt-2">TOTAL: {peso(state.data?.total)}</p>
    </div>
  );
}
