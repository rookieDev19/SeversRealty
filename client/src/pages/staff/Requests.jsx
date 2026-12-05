import { useState } from 'react';
import { api, toQuery, useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Actions, Btn, ErrorText, Fact, Field, ListTitle, Loading, SearchBar, StatusText, Table, date, fullName, useConfirm } from '../../ui.jsx';

const STATUSES = ['Under Review', 'In Progress', 'Resolved', 'Cancelled'];

// The deck's ADD page: shown in place of the list, not as a pop-up.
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
    <form onSubmit={submit} className="max-w-3xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Fact label="Full Name:">{fullName(user)}</Fact>
      <Fact label="Date:">{date(new Date())}</Fact>
      <Fact label="Email Address:">{user.email}</Fact>
      <Field label="Complaint/Request:">
        <select required value={v.type} onChange={e => setV({ ...v, type: e.target.value })}>
          <option value="">Choose…</option>{types.map(t => <option key={t}>{t}</option>)}
        </select>
      </Field>
      <Field label="Details:" className="col-span-full"><textarea rows={4} value={v.details} onChange={e => setV({ ...v, details: e.target.value })} /></Field>
      <div className="col-span-full"><ErrorText>{err}</ErrorText></div>
      <div className="col-span-full flex justify-center gap-3"><Btn type="submit">Submit</Btn><Btn onClick={() => onClose(false)}>Back</Btn></div>
      {confirmEl}
    </form>
  );
}

// Clients see and add their own requests; IT Admin and Admin Manager move a selected one along; other staff only view.
export default function Requests() {
  const { user } = useAuth();
  const isClient = user.role === 'client';
  const canManage = ['it_admin', 'admin_manager'].includes(user.role);
  const [query, setQuery] = useState({});
  const state = useApi(`/requests${toQuery(query)}`);
  const types = useApi('/requests/types').data?.types ?? [];
  const [adding, setAdding] = useState(false);
  const [sel, setSel] = useState(null);
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const act = async action => {
    if (!await ask(`Are you sure you want to ${action} this request?`)) return;
    try { await api(`/requests/${sel._id}`, { method: 'PATCH', body: { action } }); setErr(''); setSel(null); state.reload(); } catch (x) { setErr(x.message); }
  };
  const openReq = ['Under Review', 'In Progress'].includes(sel?.status);
  return (
    <div>
      <ListTitle>List of Requests</ListTitle>
      {adding ? <NewRequest types={types} onClose={saved => { setAdding(false); if (saved) state.reload(); }} /> : <>
        <SearchBar onSearch={setQuery} fields={[
          { value: 'status', label: 'STATUS', kind: 'select', options: STATUSES },
          { value: 'type', label: 'COMPLAINT/REQUEST', kind: 'select', options: types },
          ...(isClient ? [] : [{ value: 'name', label: 'NAME' }]), { value: 'date', label: 'DATE SUBMITTED', kind: 'date' }]} />
        <ErrorText>{err}</ErrorText>
        <Loading state={state} table />
        <Table rows={state.data?.requests} selected={sel?._id} onRow={canManage ? setSel : undefined} cols={[
          { key: 'name', label: 'Name' }, { key: 'email', label: 'Email' },
          // The deck has no Details column; the text sits under the type so staff can still read it.
          { key: 'type', label: 'Complaint/Request', render: r => <>{r.type.toUpperCase()}<div className="text-xs text-gray-600">{r.details}</div></> },
          { key: 'd', label: 'Date Submitted', render: r => date(r.createdAt) },
          { key: 's', label: 'Status', render: r => <StatusText s={r.status} /> },
          { key: 'r', label: 'Date Resolved', render: r => date(r.resolvedAt) },
        ]} />
        <Actions>
          {isClient && <Btn onClick={() => setAdding(true)}>Add</Btn>}
          {canManage && <>
            <Btn disabled={sel?.status !== 'Under Review'} onClick={() => act('receive')}>Receive</Btn>
            <Btn disabled={sel?.status !== 'In Progress'} onClick={() => act('resolve')}>Resolve</Btn>
            <Btn color="red" disabled={!openReq} onClick={() => act('cancel')}>Cancel</Btn>
          </>}
        </Actions>
        {canManage && !sel && <p className="text-center text-sm">Click a request row to select it.</p>}
      </>}
      {confirmEl}
    </div>
  );
}
