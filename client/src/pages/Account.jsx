import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth, ROLE_NAMES } from '../auth.jsx';
import { Actions, Btn, ErrorText, Fact, Field, Modal, ageOf, date, useConfirm } from '../ui.jsx';

export const PERSON_FIELDS = [
  ['firstName', 'First Name:'], ['middleName', 'Middle Name:'], ['lastName', 'Last Name:'],
  ['birthdate', 'Birthdate:', 'date'], ['sex', 'Sex:', ['', 'Male', 'Female']],
  ['maritalStatus', 'Marital Status:', ['', 'Single', 'Married', 'Widowed', 'Divorced', 'Separated']],
  ['citizenship', 'Citizenship:'], ['email', 'Email:', 'email'], ['phone1', 'Phone #1:'], ['phone2', 'Phone #2:'],
  ['currentAddress', 'Current Address (House No., Street, Barangay, City/Municipality, Province):'],
  ['permanentAddress', 'Permanent Address (House No., Street, Barangay, City/Municipality, Province):'],
];

// Inputs for PERSON_FIELDS (and any extra fields) bound to `v`.
export function PersonInputs({ v, set, fields = PERSON_FIELDS }) {
  return (
    <div className="grid md:grid-cols-3 gap-3">
      {fields.map(([k, label, kind]) => (
        <Field key={k} label={label} className={k.endsWith('Address') ? 'md:col-span-3' : ''}>
          {Array.isArray(kind)
            ? <select value={v[k] ?? ''} onChange={e => set({ ...v, [k]: e.target.value })}>{kind.map(o => <option key={o} value={o}>{o || 'Choose…'}</option>)}</select>
            : <input type={kind || 'text'} required={['firstName', 'lastName', 'email'].includes(k)}
              value={kind === 'date' ? (v[k] ?? '').slice(0, 10) : v[k] ?? ''} onChange={e => set({ ...v, [k]: e.target.value })} />}
        </Field>
      ))}
    </div>
  );
}

const EMPTY_PW = { oldPassword: '', newPassword: '', confirm: '' };

function ChangePassword({ onClose }) {
  const { user, setUser } = useAuth();
  const [pw, setPw] = useState(EMPTY_PW);
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const save = async e => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) return setErr('New password and confirm password do not match.');
    if (!await ask('Are you sure you want to save this changes?')) return;
    try {
      await api('/users/me/password', { method: 'PUT', body: pw });
      setUser({ ...user, mustChangePassword: false });
      onClose('Password changed.');
    } catch (x) { setErr(x.message); }
  };
  return (
    <Modal open onClose={() => onClose()} title="Change Password">
      <form onSubmit={save} className="grid gap-3">
        {[['oldPassword', 'Old Password:'], ['newPassword', 'New Password:'], ['confirm', 'Confirm Password:']].map(([k, l]) => (
          <Field key={k} label={l}><input type={show ? 'text' : 'password'} required minLength={k === 'oldPassword' ? 1 : 8}
            value={pw[k]} onChange={e => setPw({ ...pw, [k]: e.target.value })} /></Field>
        ))}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} /> Show passwords</label>
        <ErrorText>{err}</ErrorText>
        <div className="flex justify-center gap-3"><Btn type="submit">Save</Btn><Btn color="grey" onClick={() => onClose()}>Cancel</Btn></div>
      </form>
      {confirmEl}
    </Modal>
  );
}

export default function Account() {
  const { user, setUser } = useAuth();
  const [params] = useSearchParams();
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(user);
  const [pw, setPw] = useState(!!params.get('change'));
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [confirmEl, ask] = useConfirm();

  const save = async e => {
    e.preventDefault();
    if (!await ask('Are you sure you want to save this changes?')) return;
    try { setUser((await api('/users/me', { method: 'PUT', body: v })).user); setEdit(false); setErr(''); setMsg('Saved.'); } catch (x) { setErr(x.message); }
  };
  const u = user;

  return (
    <div className="w-full">
      <section className="bg-sev-navy text-white p-5 [&_.font-bold]:text-white">
        <h2 className="mx-auto -mt-5 mb-4 w-fit bg-sev-orange font-bold text-xl uppercase px-10 py-1.5">My Account</h2>
        {edit ? (
          <form id="account-form" onSubmit={save} className="bg-white text-black p-4 rounded [&_.font-bold]:!text-black"><PersonInputs v={v} set={setV} /></form>
        ) : (
          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-3">
            <Fact label="First Name:">{u.firstName}</Fact><Fact label="Middle Name:">{u.middleName}</Fact>
            <Fact label="Last Name:">{u.lastName}</Fact><Fact label="Birthdate:">{date(u.birthdate)}</Fact>
            <Fact label="Age:">{ageOf(u.birthdate)}</Fact><Fact label="Sex:">{u.sex}</Fact>
            <Fact label="Status:">{u.maritalStatus}</Fact><Fact label="Email:">{u.email}</Fact>
            <Fact label="User ID #:">{u.userId}</Fact><Fact label="Username:">{u.email}</Fact>
            <Fact label="User Type:">{ROLE_NAMES[u.role]?.toUpperCase()}</Fact><Fact label="Phone No.:">{u.phone1}</Fact>
            <div><div className="font-bold text-sm">Password:</div>
              <div className="flex gap-2"><span className="flex-1 bg-gray-400/80 text-black rounded-sm px-2 py-1">••••••••</span>
                <Btn onClick={() => { setPw(true); setMsg(''); }}>Change</Btn></div></div>
            <Fact label="Address:" className="md:col-span-3">{u.currentAddress}</Fact>
          </div>
        )}
      </section>
      <ErrorText>{err}</ErrorText>
      {msg && <p className="text-green-700 font-semibold text-center mt-2">{msg}</p>}
      <Actions>
        {edit ? <>
          <Btn key="save" type="submit" form="account-form">Save</Btn>
          <Btn color="grey" onClick={() => { setEdit(false); setV(user); setErr(''); }}>Cancel</Btn>
        </> : <Btn key="edit" onClick={() => { setEdit(true); setMsg(''); }}>Edit</Btn>}
      </Actions>
      {pw && <ChangePassword onClose={m => { setPw(false); if (m) setMsg(m); }} />}
      {confirmEl}
    </div>
  );
}
