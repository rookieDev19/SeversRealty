import { useState } from 'react';
import { api, useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useNavigate } from 'react-router-dom';
import { Btn, ErrorText, Field, ListTitle, Loading, useConfirm } from '../../ui.jsx';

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
    <form onSubmit={save} className="bg-white text-black p-4 grid gap-3 text-left">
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

// Logged in: orange title on white. Public: navy box with a BACK button.
function Page({ title, children }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  if (user) return <div className="max-w-4xl mx-auto text-center"><ListTitle>{title}</ListTitle>{children}</div>;
  return (
    <section className="mx-auto max-w-5xl bg-sev-navy text-white p-4 text-center">
      <div className="grid grid-cols-[auto_1fr_auto] items-center">
        <Btn onClick={() => navigate(-1)}>&larr;Back</Btn>
        <h2 className="mx-auto bg-sev-navy-dark text-2xl font-bold uppercase px-10 py-3">{title}</h2><span />
      </div>
      {children}
    </section>
  );
}

export function Contact() {
  const { state, s, canEdit } = useSettings();
  const [edit, setEdit] = useState(false);
  if (!s) return <Loading state={state} />;
  return (
    <Page title="Contact Us">
      {edit ? <EditForm s={s} done={() => { setEdit(false); state.reload(); }} fields={[
        ['globe', 'Globe Phone #:'], ['tnt', 'TnT Phone #:'], ['tm', 'TM Phone #:'], ['email', 'Email:'], ['social', 'Social Media Links (one per line):', true]]} />
        : <div className="py-6 grid gap-6 text-lg">
          <h3 className="font-bold">SEVERS REALTY DEVELOPMENT MANAGEMENT</h3>
          <h3 className="font-bold">CELLPHONE NUMBERS</h3>
          <div className="grid grid-cols-3 gap-4">
            {[['globe', 'Globe'], ['tnt', "Talk 'N Text"], ['tm', 'TM']].map(([k, n]) => (
              <div key={k}><img src={`/img/${k}.png`} alt={n} className="h-10 mx-auto object-contain" /><p>{s[k]}</p></div>))}
          </div>
          <h3 className="font-bold">SOCIAL MEDIA ACCOUNTS</h3>
          <div className="grid gap-3 justify-center">
            {(s.social ?? []).map(l => <a key={l} className="flex items-center gap-3 italic text-sky-500 underline break-all" href={l} target="_blank" rel="noreferrer">
              <img src="/img/facebook.png" alt="Facebook" className="h-7 w-7 object-contain" />{l}</a>)}
            {s.email && <a className="flex items-center gap-3 italic text-sky-500 underline" href={`mailto:${s.email}`}>
              <img src="/img/gmail.png" alt="Gmail" className="h-7 w-7 object-contain" />{s.email}</a>}
          </div>
        </div>}
      {canEdit && !edit && <Btn onClick={() => setEdit(true)}>Edit</Btn>}
    </Page>
  );
}

export function About() {
  const { state, s, canEdit } = useSettings();
  const [edit, setEdit] = useState(false);
  if (!s) return <Loading state={state} />;
  return (
    <Page title="About Us">
      {edit ? <EditForm s={s} done={() => { setEdit(false); state.reload(); }} fields={[['about', 'About Us:', true]]} />
        : <p className="py-6 text-lg whitespace-pre-wrap text-left max-w-2xl mx-auto">{s.about}</p>}
      {canEdit && !edit && <Btn onClick={() => setEdit(true)}>Edit</Btn>}
    </Page>
  );
}
