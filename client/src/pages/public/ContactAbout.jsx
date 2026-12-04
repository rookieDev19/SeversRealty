import { useState } from 'react';
import { api, useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Btn, ErrorText, Field, Loading, Panel, useConfirm } from '../../ui.jsx';

const EDITORS = ['it_admin', 'accounting'];

function useSettings() {
  const state = useApi('/content/settings');
  const { user } = useAuth();
  return { state, s: state.data?.settings, canEdit: EDITORS.includes(user?.role) };
}

function EditForm({ fields, s, done }) {
  const [v, setV] = useState({ ...s, social: (s.social ?? []).join('\n') });
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const save = async e => {
    e.preventDefault();
    if (!await ask('Are you sure you want to save this changes?')) return;
    try {
      await api('/content/settings', { method: 'PUT', body: { ...v, social: v.social.split('\n').map(x => x.trim()).filter(Boolean) } });
      done();
    } catch (x) { setErr(x.message); }
  };
  return (
    <form onSubmit={save} className="bg-white text-black p-4 grid gap-3">
      {fields.map(([k, label, multi]) => (
        <Field key={k} label={label}>
          {multi ? <textarea rows={k === 'about' ? 6 : 3} value={v[k] ?? ''} onChange={e => setV({ ...v, [k]: e.target.value })} />
            : <input value={v[k] ?? ''} onChange={e => setV({ ...v, [k]: e.target.value })} />}
        </Field>
      ))}
      <ErrorText>{err}</ErrorText>
      <div className="flex gap-2"><Btn type="submit">Save</Btn><Btn color="grey" onClick={done}>Cancel</Btn></div>
      {confirmEl}
    </form>
  );
}

export function Contact() {
  const { state, s, canEdit } = useSettings();
  const [edit, setEdit] = useState(false);
  if (!s) return <Loading state={state} />;
  return (
    <Panel title="Contact Us">
      {edit ? <EditForm s={s} done={() => { setEdit(false); state.reload(); }} fields={[
        ['globe', 'Globe Phone #:'], ['tnt', 'TnT Phone #:'], ['tm', 'TM Phone #:'], ['email', 'Email:'], ['social', 'Social Media Links (one per line):', true]]} />
        : <div className="grid md:grid-cols-2 gap-8 py-6 text-lg">
          <div>
            <h3 className="font-bold text-xl mb-2">CELLPHONE NUMBERS</h3>
            <p>Globe: {s.globe}</p><p>TnT: {s.tnt}</p><p>TM: {s.tm}</p>
            <h3 className="font-bold text-xl mt-4 mb-2">EMAIL</h3><p>{s.email}</p>
          </div>
          <div>
            <h3 className="font-bold text-xl mb-2">SOCIAL MEDIA ACCOUNTS</h3>
            {(s.social ?? []).map(l => <p key={l}><a className="text-sky-300 underline break-all" href={l} target="_blank" rel="noreferrer">{l}</a></p>)}
          </div>
        </div>}
      {canEdit && !edit && <Btn onClick={() => setEdit(true)}>Edit</Btn>}
    </Panel>
  );
}

export function About() {
  const { state, s, canEdit } = useSettings();
  const [edit, setEdit] = useState(false);
  if (!s) return <Loading state={state} />;
  return (
    <Panel title="About Us">
      {edit ? <EditForm s={s} done={() => { setEdit(false); state.reload(); }} fields={[['about', 'About Us:', true]]} />
        : <div className="py-6 text-lg flex gap-6 items-start">
          <img src="/img/logo.png" alt="" className="w-28" />
          <div><h3 className="font-bold text-xl mb-2">SEVERS REALTY DEVELOPMENT MANAGEMENT</h3><p className="whitespace-pre-wrap">{s.about}</p></div>
        </div>}
      {canEdit && !edit && <Btn onClick={() => setEdit(true)}>Edit About Us</Btn>}
    </Panel>
  );
}
