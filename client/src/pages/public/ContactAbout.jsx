import { useState } from 'react';
import { api, useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useNavigate } from 'react-router-dom';
import { BackBtn, Btn, ErrorText, Field, ListTitle, Loading, useConfirm } from '../../ui.jsx';

const EDITORS = ['it_admin', 'accounting'];

function useSettings() {
  const state = useApi('/content/settings');
  const { user } = useAuth();
  return { state, user, s: state.data?.settings, canEdit: EDITORS.includes(user?.role) };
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

// Logged in: orange title on white. Public: BACK button, then a navy title box, content on white.
function Page({ title, children }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  if (user) return <div className="w-full text-center"><ListTitle>{title}</ListTitle>{children}</div>;
  return (
    <section className="w-full text-center">
      <div className="text-left pl-[4%]"><BackBtn onClick={() => navigate(-1)} /></div>
      <h2 className="mx-auto mt-3 w-fit min-w-[min(26rem,90vw)] bg-sev-navy text-white text-2xl font-bold uppercase px-10 py-4 border border-black">{title}</h2>
      {children}
    </section>
  );
}

export function Contact() {
  const { state, user, s, canEdit } = useSettings();
  const [edit, setEdit] = useState(false);
  if (!s) return <Loading state={state} />;
  return (
    <Page title="Contact Us">
      {edit ? <EditForm s={s} done={() => { setEdit(false); state.reload(); }} fields={[
        ['globe', 'Globe Phone #:'], ['tnt', 'TnT Phone #:'], ['tm', 'TM Phone #:'], ['email', 'Email:'], ['social', 'Social Media Links (one per line):', true]]} />
        : <div className="py-8 grid gap-5 text-lg">
          {user && <h3 className="font-bold">SEVERS REALTY DEVELOPMENT MANAGEMENT</h3>}
          <h3 className={`font-bold ${user ? '' : 'mt-8'}`}>CELLPHONE NUMBERS</h3>
          <div className="grid sm:grid-cols-3 gap-4 max-w-2xl w-full mx-auto">
            {[['globe', 'Globe'], ['tnt', "Talk 'N Text"], ['tm', 'TM']].map(([k, n]) => (
              <div key={k} className="max-sm:flex max-sm:items-center max-sm:justify-center max-sm:gap-4"><img src={`/img/${k}.png`} alt={n} className="h-9 w-16 sm:w-auto sm:mx-auto object-contain" /><p className="sm:mt-1 tabular-nums">{s[k]}</p></div>))}
          </div>
          <h3 className="font-bold mt-4">SOCIAL MEDIA ACCOUNTS</h3>
          <div className="grid gap-4 justify-center text-base">
            {(s.social ?? []).map(l => <a key={l} className="flex items-center gap-3 font-semibold italic text-sev-blue hover:underline underline-offset-4 [overflow-wrap:anywhere] max-md:min-h-11" href={l} target="_blank" rel="noreferrer">
              <img src="/img/facebook.png" alt="Facebook" className="h-7 w-7 shrink-0 object-contain" />{l.replace(/^https?:\/\/(www\.)?/, '')}</a>)}
            {s.email && <a className="flex items-center gap-3 font-semibold italic text-sev-blue hover:underline underline-offset-4 [overflow-wrap:anywhere] max-md:min-h-11" href={`mailto:${s.email}`}>
              <img src="/img/gmail.png" alt="Gmail" className="h-7 w-7 shrink-0 object-contain" />{s.email}</a>}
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
