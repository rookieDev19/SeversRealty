import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth, ROLE_NAMES } from '../auth.jsx';
import { Btn, ErrorText, Field, Info, ListTitle, ageOf, date, fullName, useConfirm } from '../ui.jsx';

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

export function PersonInfo({ p }) {
  return (
    <div className="grid md:grid-cols-2 gap-x-8">
      <Info label="Name:">{fullName(p)}</Info>
      <Info label="User ID #:">{p.userId}</Info>
      <Info label="Birthdate:">{date(p.birthdate)}</Info>
      <Info label="Age:">{ageOf(p.birthdate)}</Info>
      <Info label="Sex:">{p.sex}</Info>
      <Info label="Status:">{p.maritalStatus}</Info>
      <Info label="Citizenship:">{p.citizenship}</Info>
      <Info label="Email:">{p.email}</Info>
      <Info label="Phone #1:">{p.phone1}</Info>
      <Info label="Phone #2:">{p.phone2}</Info>
      <Info label="Current Address:">{p.currentAddress}</Info>
      <Info label="Permanent Address:">{p.permanentAddress}</Info>
      {p.role && <Info label="User Type:">{ROLE_NAMES[p.role]}</Info>}
    </div>
  );
}

export default function Account() {
  const { user, setUser } = useAuth();
  const [params] = useSearchParams();
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(user);
  const [pw, setPw] = useState(params.get('change') ? { oldPassword: '', newPassword: '', confirm: '' } : null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [confirmEl, ask] = useConfirm();

  const save = async e => {
    e.preventDefault();
    if (!await ask('Are you sure you want to save this changes?')) return;
    try { setUser((await api('/users/me', { method: 'PUT', body: v })).user); setEdit(false); setErr(''); setMsg('Saved.'); } catch (x) { setErr(x.message); }
  };
  const changePw = async e => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) return setErr('New password and confirm password do not match.');
    if (!await ask('Are you sure you want to change your password?')) return;
    try {
      await api('/users/me/password', { method: 'PUT', body: pw });
      setUser({ ...user, mustChangePassword: false });
      setPw(null); setErr(''); setMsg('Password changed.');
    } catch (x) { setErr(x.message); }
  };

  return (
    <div className="max-w-5xl mx-auto">
      <ListTitle>My Account</ListTitle>
      <ErrorText>{err}</ErrorText>
      {msg && <p className="text-green-700 font-semibold">{msg}</p>}
      {edit ? (
        <form onSubmit={save} className="grid gap-4">
          <PersonInputs v={v} set={setV} />
          <div className="flex gap-2"><Btn type="submit">Save</Btn><Btn color="grey" onClick={() => { setEdit(false); setV(user); }}>Cancel</Btn></div>
        </form>
      ) : (
        <>
          <PersonInfo p={user} />
          <div className="flex gap-2 mt-4">
            <Btn onClick={() => { setEdit(true); setMsg(''); }}>Edit</Btn>
            {!pw && <Btn color="navy" onClick={() => setPw({ oldPassword: '', newPassword: '', confirm: '' })}>Change Password</Btn>}
          </div>
        </>
      )}
      {pw && (
        <form onSubmit={changePw} className="grid gap-3 max-w-sm mt-6 border p-4 rounded">
          <h3 className="font-bold">CHANGE PASSWORD</h3>
          {[['oldPassword', 'Old Password:'], ['newPassword', 'New Password:'], ['confirm', 'Confirm Password:']].map(([k, l]) => (
            <Field key={k} label={l}><input type="password" required minLength={k === 'oldPassword' ? 1 : 8} value={pw[k]} onChange={e => setPw({ ...pw, [k]: e.target.value })} /></Field>
          ))}
          <div className="flex gap-2"><Btn type="submit">Confirm</Btn><Btn color="grey" onClick={() => setPw(null)}>Cancel</Btn></div>
        </form>
      )}
      {confirmEl}
    </div>
  );
}
