import { useState } from 'react';
import { api, toQuery, useApi } from '../../api.js';
import { ROLE_NAMES } from '../../auth.jsx';
import Account, { PersonInputs } from '../Account.jsx';
import { Btn, DemoBox, ErrorText, Field, ListTitle, Loading, Modal, StatusText, Table, Tabs, date, fullName, useConfirm } from '../../ui.jsx';

const EMPLOYEE_ROLES = ['admin_manager', 'liaison', 'accounting', 'it_admin'];

function UserForm({ user, onClose }) {
  const [v, setV] = useState(user ? { ...user, birthdate: user.birthdate?.slice(0, 10) } : { role: 'liaison', citizenship: 'Filipino' });
  const [demo, setDemo] = useState(null);
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const save = async e => {
    e.preventDefault();
    if (!await ask(user ? 'Are you sure you want to update this user?' : 'Are you sure you want to add this employee?')) return;
    try {
      const r = await api(user ? `/users/${user._id}` : '/users', { method: user ? 'PUT' : 'POST', body: v });
      if (r.demo) setDemo(r.demo); else onClose(true);
    } catch (x) { setErr(x.message); }
  };
  return (
    <Modal open wide onClose={() => onClose(!!demo)} title={user ? "Edit User's Information" : 'Add Employee'}>
      {demo ? <><p>The employee account was created. Their temporary password was sent by email.</p><DemoBox text={demo} /><Btn onClick={() => onClose(true)}>OK</Btn></> : (
        <form onSubmit={save} className="grid gap-3">
          <PersonInputs v={v} set={setV} />
          {user?.role !== 'client' && (
            <Field label="User Type:" className="max-w-xs">
              <select value={v.role} onChange={e => setV({ ...v, role: e.target.value })}>{EMPLOYEE_ROLES.map(r => <option key={r} value={r}>{ROLE_NAMES[r]}</option>)}</select>
            </Field>)}
          <ErrorText>{err}</ErrorText>
          <div className="flex gap-2"><Btn type="submit">{user ? 'Save' : 'Add Employee'}</Btn><Btn color="grey" onClick={() => onClose(false)}>Cancel</Btn></div>
        </form>)}
      {confirmEl}
    </Modal>
  );
}

function Deactivate({ user, onClose }) {
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const submit = async e => {
    e.preventDefault();
    if (!await ask('Are you sure you want to deactivate this user?')) return;
    try { await api(`/users/${user._id}/deactivate`, { method: 'PATCH', body: { reason } }); onClose(true); } catch (x) { setErr(x.message); }
  };
  return (
    <Modal open onClose={() => onClose(false)} title={`Deactivate ${fullName(user)}`}>
      <form onSubmit={submit} className="grid gap-3">
        <Field label="REASON:"><textarea required rows={3} value={reason} onChange={e => setReason(e.target.value)} /></Field>
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2"><Btn color="red" type="submit">Deactivate</Btn><Btn color="grey" onClick={() => onClose(false)}>Cancel</Btn></div>
      </form>
      {confirmEl}
    </Modal>
  );
}

function Users() {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const state = useApi(`/users${toQuery({ q: query })}`);
  const [form, setForm] = useState(undefined); // undefined = closed, null = add, user = edit
  const [deact, setDeact] = useState(null);
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const reactivate = async u => {
    if (!await ask('Are you sure you want to reactivate this user?')) return;
    try { await api(`/users/${u._id}/reactivate`, { method: 'PATCH' }); state.reload(); } catch (x) { setErr(x.message); }
  };
  const done = saved => { setForm(undefined); setDeact(null); if (saved) state.reload(); };
  return (
    <div>
      <ListTitle>List of All Users</ListTitle>
      <div className="flex justify-between flex-wrap gap-2 my-3">
        <form onSubmit={e => { e.preventDefault(); setQuery(q); }} className="flex gap-2">
          <input aria-label="Search users" placeholder="User ID, name, email or type" value={q} onChange={e => setQ(e.target.value)} />
          <Btn type="submit">Search</Btn>
        </form>
        <Btn color="green" onClick={() => setForm(null)}>Add Employee</Btn>
      </div>
      <ErrorText>{err}</ErrorText>
      <Loading state={state} />
      <Table rows={state.data?.users} cols={[
        { key: 'userId', label: 'User ID' }, { key: 'n', label: 'Full Name', render: u => fullName(u) },
        { key: 't', label: 'User Type', render: u => ROLE_NAMES[u.role] }, { key: 'c', label: 'Date Created', render: u => date(u.createdAt) },
        { key: 's', label: 'Status', render: u => <StatusText s={u.status === 'active' ? 'Active' : 'Inactive'} /> },
        { key: 'd', label: 'Date of Deactivation', render: u => date(u.deactivatedAt) }, { key: 'deactivationReason', label: 'Reason' },
        { key: 'a', label: 'Action', render: u => (
          <div className="flex gap-1 justify-center">
            <Btn onClick={() => setForm(u)}>Edit</Btn>
            {u.status === 'active' ? <Btn color="red" onClick={() => setDeact(u)}>Deactivate</Btn> : <Btn color="green" onClick={() => reactivate(u)}>Reactivate</Btn>}
          </div>) },
      ]} />
      {form !== undefined && <UserForm user={form} onClose={done} />}
      {deact && <Deactivate user={deact} onClose={done} />}
      {confirmEl}
    </div>
  );
}

export default function Settings() {
  const [tab, setTab] = useState('System Settings');
  return (
    <div>
      <Tabs tabs={['System Settings', 'My Account']} active={tab} onChange={setTab} />
      {tab === 'My Account' ? <Account /> : <Users />}
    </div>
  );
}
