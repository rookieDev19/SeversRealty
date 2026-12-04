import { useState } from 'react';
import { api, toQuery, useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Btn, ErrorText, Field, ListTitle, Loading, Modal, SearchBar, StatusText, Table, date, fullName, useConfirm } from '../../ui.jsx';

const STATUSES = ['Under Review', 'In Progress', 'Resolved', 'Cancelled'];

function NewRequest({ types, onClose }) {
  const { user } = useAuth();
  const [v, setV] = useState({ type: '', details: '' });
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const submit = async e => {
    e.preventDefault();
    if (!await ask('Are you sure you want to submit this?')) return;
    try { await api('/requests', { method: 'POST', body: v }); onClose(true); } catch (x) { setErr(x.message); }
  };
  return (
    <Modal open onClose={() => onClose(false)} title="Complaint / Service Request">
      <form onSubmit={submit} className="grid gap-3">
        <Field label="Full Name:"><input readOnly value={fullName(user)} /></Field>
        <Field label="Email:"><input readOnly value={user.email} /></Field>
        <Field label="Date:"><input readOnly value={date(new Date())} /></Field>
        <Field label="Complaint/Request:">
          <select required value={v.type} onChange={e => setV({ ...v, type: e.target.value })}>
            <option value="">Choose…</option>{types.map(t => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Details:"><textarea rows={4} value={v.details} onChange={e => setV({ ...v, details: e.target.value })} /></Field>
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2"><Btn type="submit">Submit</Btn><Btn color="grey" onClick={() => onClose(false)}>Cancel</Btn></div>
      </form>
      {confirmEl}
    </Modal>
  );
}

// Clients see and add their own requests; IT Admin and Admin Manager move them along; other staff only view.
export default function Requests() {
  const { user } = useAuth();
  const isClient = user.role === 'client';
  const canManage = ['it_admin', 'admin_manager'].includes(user.role);
  const [query, setQuery] = useState({});
  const state = useApi(`/requests${toQuery(query)}`);
  const types = useApi('/requests/types').data?.types ?? [];
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const act = async (r, action) => {
    if (!await ask(`Are you sure you want to ${action} this request?`)) return;
    try { await api(`/requests/${r._id}`, { method: 'PATCH', body: { action } }); setErr(''); state.reload(); } catch (x) { setErr(x.message); }
  };
  return (
    <div>
      <ListTitle>List of Requests</ListTitle>
      <div className="flex justify-between items-center flex-wrap">
        <SearchBar onSearch={setQuery} fields={[
          { value: 'status', label: 'STATUS', kind: 'select', options: STATUSES },
          { value: 'type', label: 'COMPLAINT/REQUEST', kind: 'select', options: types },
          ...(isClient ? [] : [{ value: 'name', label: 'NAME' }]), { value: 'date', label: 'DATE SUBMITTED', kind: 'date' }]} />
        {isClient && <Btn color="green" onClick={() => setAdding(true)}>Add</Btn>}
      </div>
      <ErrorText>{err}</ErrorText>
      <Loading state={state} />
      <Table rows={state.data?.requests} cols={[
        { key: 'name', label: 'Name' }, { key: 'email', label: 'Email' },
        // The deck has no Details column; the text sits under the type so staff can still read it.
        { key: 'type', label: 'Complaint/Request', render: r => <>{r.type.toUpperCase()}<div className="text-xs text-gray-600">{r.details}</div></> },
        { key: 'd', label: 'Date Submitted', render: r => date(r.createdAt) },
        { key: 's', label: 'Status', render: r => <StatusText s={r.status} /> },
        { key: 'r', label: 'Date Resolved', render: r => date(r.resolvedAt) },
        ...(canManage ? [{ key: 'a', label: 'Action', render: r => (
          <div className="flex gap-1 justify-center">
            {r.status === 'Under Review' && <Btn onClick={() => act(r, 'receive')}>Receive</Btn>}
            {r.status === 'In Progress' && <Btn color="green" onClick={() => act(r, 'resolve')}>Resolve</Btn>}
            {['Under Review', 'In Progress'].includes(r.status) && <Btn color="red" onClick={() => act(r, 'cancel')}>Cancel</Btn>}
          </div>) }] : []),
      ]} />
      {adding && <NewRequest types={types} onClose={saved => { setAdding(false); if (saved) state.reload(); }} />}
      {confirmEl}
    </div>
  );
}
