import { useState } from 'react';
import { api, toQuery, useApi } from '../../api.js';
import { ROLE_NAMES } from '../../auth.jsx';
import { PersonInputs } from '../Account.jsx';
import { Actions, Btn, DemoBox, ErrorText, Field, ListTitle, Loading, Modal, SearchBar, StatusText, Table, date, fullName, useConfirm } from '../../ui.jsx';

const EMPLOYEE_ROLES = ['admin_manager', 'liaison', 'accounting', 'it_admin'];

function UserForm({ user, onClose }) {
  const [v, setV] = useState(user ? { ...user, birthdate: user.birthdate?.slice(0, 10), password: '' } : { role: 'liaison', citizenship: 'Filipino', password: '' });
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
    <Modal open wide onClose={() => onClose(!!demo)} title="User's Personal Information">
      {demo ? <><p>The employee account was created. {v.password ? 'Give them the password you set; they will change it at their first login.' : 'Their temporary password was sent by email.'}</p><DemoBox text={demo} /><Btn onClick={() => onClose(true)}>OK</Btn></> : (
        <form onSubmit={save} className="grid gap-3">
          <PersonInputs v={v} set={setV} />
          <div className="flex flex-wrap gap-6">
            {user?.role !== 'client' && (
              <Field label="User Type:" className="w-xs max-w-full">
                <select value={v.role} onChange={e => setV({ ...v, role: e.target.value })}>{EMPLOYEE_ROLES.map(r => <option key={r} value={r}>{ROLE_NAMES[r]}</option>)}</select>
              </Field>)}
            {/* Blank: a new employee gets an emailed temporary password, an existing user keeps theirs. */}
            <Field label="Password:" className="w-xs max-w-full">
              <input type="password" autoComplete="new-password" minLength={8} value={v.password}
                placeholder={user ? '•••••••• (unchanged)' : 'blank: emailed temporary password'} onChange={e => setV({ ...v, password: e.target.value })} />
            </Field>
          </div>
          {v.password && <p className="text-sm">The user will be asked to change this password at their next login.</p>}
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

export function Users() {
  const [query, setQuery] = useState({});
  const state = useApi(`/users${toQuery(query)}`);
  // User type is chosen by its name and searched by its role.
  const roleOf = name => Object.keys(ROLE_NAMES).find(k => ROLE_NAMES[k] === name);
  const search = ({ field, q, from, to } = {}) => setQuery(field === 'role' ? { field, q: roleOf(q) } : { field, q, from, to });
  const [sel, setSel] = useState(null);
  const [form, setForm] = useState(undefined); // undefined = closed, null = add, user = edit
  const [deact, setDeact] = useState(null);
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const reactivate = async u => {
    if (!await ask('Are you sure you want to reactivate this user?')) return;
    try { await api(`/users/${u._id}/reactivate`, { method: 'PATCH' }); setSel(null); state.reload(); } catch (x) { setErr(x.message); }
  };
  const done = saved => { setForm(undefined); setDeact(null); if (saved) { setSel(null); state.reload(); } };
  return (
    <div>
      <ListTitle>List of All Users</ListTitle>
      <SearchBar onSearch={search} fields={[{ value: 'userId', label: 'USER ID' }, { value: 'name', label: 'FULL NAME' },
        { value: 'role', label: 'USER TYPE', kind: 'select', options: Object.values(ROLE_NAMES) },
        { value: 'date', label: 'DATE CREATED', kind: 'date' }, { value: 'status', label: 'STATUS', kind: 'select', options: ['Active', 'Inactive'] }]} />
      <ErrorText>{err}</ErrorText>
      <Loading state={state} table />
      <Table rows={state.data?.users} selected={sel?._id} onRow={setSel} cols={[
        { key: 'userId', label: 'User ID' }, { key: 'n', label: 'Full Name', render: u => fullName(u) },
        { key: 't', label: 'User Type', render: u => ROLE_NAMES[u.role] }, { key: 'c', label: 'Date Created', render: u => date(u.createdAt) },
        { key: 's', label: 'Status', render: u => <StatusText s={u.status === 'active' ? 'Active' : 'Inactive'} /> },
        { key: 'd', label: 'Date of Deactivation', render: u => date(u.deactivatedAt) }, { key: 'deactivationReason', label: 'Reason' },
      ]} />
      <Actions>
        <Btn onClick={() => setForm(null)}>Add Employee</Btn>
        <Btn disabled={!sel} onClick={() => setForm(sel)}>Edit</Btn>
        {sel?.status === 'inactive' ? <Btn onClick={() => reactivate(sel)}>Reactivate</Btn>
          : <Btn color="red" disabled={!sel} onClick={() => setDeact(sel)}>Deactivate</Btn>}
      </Actions>
      {!sel && <p className="text-center text-sm">Click a user row to select it.</p>}
      {form !== undefined && <UserForm user={form} onClose={done} />}
      {deact && <Deactivate user={deact} onClose={done} />}
      {confirmEl}
    </div>
  );
}

const TILES = [['logo', 'System Logo', 'Upload or change the system logo'], ['systemName', 'System Name', 'Change the name in the header'],
  ['headerColor', 'System Header Color', 'Change the header color'], ['guide', 'Application Guide', 'Edit the public application guide']];

// IT Admin's System Settings: four tiles, each opening a small pop-up.
export function SystemSettings() {
  const state = useApi('/content/settings');
  const s = state.data?.settings ?? {};
  const [open, setOpen] = useState(null);
  const [v, setV] = useState('');
  const [file, setFile] = useState(null);
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const start = k => { setOpen(k); setErr(''); setFile(null); setV(s[k] ?? (k === 'headerColor' ? '#800000' : '')); };
  const save = async e => {
    e.preventDefault();
    if (!await ask('Are you sure you want to save this changes?')) return;
    try {
      if (open === 'logo') { const fd = new FormData(); fd.append('logo', file); await api('/content/settings/logo', { method: 'POST', form: fd }); }
      else await api('/content/settings', { method: 'PUT', body: { [open]: v } });
      window.location.reload(); // the header reads these once per page load
    } catch (x) { setErr(x.message); }
  };
  const tile = TILES.find(t => t[0] === open);
  return (
    <section className="w-full bg-sev-navy text-white pb-8">
      <ListTitle>System Settings</ListTitle>
      <div className="grid sm:grid-cols-2 gap-6 px-8">
        {TILES.map(([k, title, hint]) => (
          <button key={k} type="button" onClick={() => start(k)} className="bg-gray-200 text-black rounded p-6 text-center hover:brightness-95">
            <div className="text-xl font-bold">{title.toUpperCase()}</div><div className="text-sm">{hint}</div>
          </button>))}
      </div>
      <Modal open={!!open} onClose={() => setOpen(null)} title={tile?.[1]}>
        <form onSubmit={save} className="grid gap-3">
          {open === 'logo' && <>
            <img src={file ? URL.createObjectURL(file) : s.logo || '/img/logo.png'} alt="Logo preview" className="h-32 mx-auto object-contain" />
            <input type="file" required accept="image/jpeg,image/png" onChange={e => setFile(e.target.files[0])} />
          </>}
          {open === 'systemName' && <Field label="System Name:"><input required value={v} onChange={e => setV(e.target.value)} /></Field>}
          {open === 'headerColor' && <Field label="Header Color:"><input type="color" value={v} onChange={e => setV(e.target.value)} className="h-12 w-24" /></Field>}
          {open === 'guide' && <Field label="Application Guide (leave empty for the default guide):"><textarea rows={10} value={v} onChange={e => setV(e.target.value)} /></Field>}
          <ErrorText>{err}</ErrorText>
          <div className="flex justify-center gap-3"><Btn type="submit">Save</Btn><Btn color="grey" onClick={() => setOpen(null)}>Cancel</Btn></div>
        </form>
      </Modal>
      {confirmEl}
    </section>
  );
}
