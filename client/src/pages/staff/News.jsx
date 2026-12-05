import { useState } from 'react';
import { api, useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Icon, Actions, Btn, ErrorText, Field, ListTitle, Loading, Modal, useConfirm } from '../../ui.jsx';

const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric' });

function NewsForm({ item, onClose }) {
  const [v, setV] = useState(item ?? { heading: '', tags: 'News', content: '' });
  const [image, setImage] = useState(null);
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const save = async e => {
    e.preventDefault();
    if (!await ask(`Are you sure you want to ${item ? 'update' : 'create'} this news/announcement?`)) return;
    const fd = new FormData();
    ['heading', 'tags', 'content'].forEach(k => fd.append(k, v[k]));
    if (image) fd.append('image', image);
    try { await api(item ? `/content/news/${item._id}` : '/content/news', { method: item ? 'PUT' : 'POST', form: fd }); onClose(true); } catch (x) { setErr(x.message); }
  };
  const cancel = async () => { if (await ask('Are you sure you want to cancel this news/announcement?')) onClose(false); };
  return (
    <Modal open wide onClose={() => onClose(false)} title={item ? 'Edit News/Announcement' : 'Create News/Announcement'}>
      <form onSubmit={save} className="grid gap-3">
        <Field label="Heading:"><input required value={v.heading} onChange={e => setV({ ...v, heading: e.target.value })} /></Field>
        <Field label="Tags:"><input value={v.tags} onChange={e => setV({ ...v, tags: e.target.value })} /></Field>
        <Field label="News Content:"><textarea required rows={8} value={v.content} onChange={e => setV({ ...v, content: e.target.value })} /></Field>
        <Field label="Image:"><input type="file" accept="image/jpeg,image/png" onChange={e => setImage(e.target.files[0])} /></Field>
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2"><Btn type="submit">{item ? 'Update' : 'Create'}</Btn><Btn color="grey" onClick={cancel}>Cancel</Btn></div>
      </form>
      {confirmEl}
    </Modal>
  );
}

export default function News() {
  const { user } = useAuth();
  const canEdit = user.role === 'it_admin';
  const state = useApi('/content/news');
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new, object = edit
  const [err, setErr] = useState('');
  const [i, setI] = useState(0);
  const [confirmEl, ask] = useConfirm();
  const list = state.data?.news ?? [];
  const n = list[Math.min(i, list.length - 1)];
  const remove = async () => {
    if (!await ask('Are you sure you want to delete this news/announcement?')) return;
    try { await api(`/content/news/${n._id}`, { method: 'DELETE' }); setI(0); state.reload(); } catch (x) { setErr(x.message); }
  };
  return (
    <div className="w-full">
      <ListTitle>News &amp; Announcements</ListTitle>
      <ErrorText>{err}</ErrorText>
      <Loading state={state} />
      {/* One post at a time, as in the deck; arrows page through newest to oldest. */}
      {n && (
        <article className="bg-gray-300 p-5 grid md:grid-cols-[minmax(0,2fr)_3fr] gap-6">
          <div>
            <p className="text-lg uppercase">{DAY.format(new Date(n.createdAt))} | <span className="text-sev-blue underline">{n.tags}</span></p>
            {n.image && <img loading="lazy" decoding="async" src={n.image} alt="" className="w-full h-56 object-cover my-3" />}
            <div className="flex gap-4 text-4xl text-sev-navy font-bold">
              <button type="button" aria-label="Newer post" disabled={i === 0} onClick={() => setI(i - 1)} className="disabled:opacity-30"><Icon name="arrowLeft" className="size-9" /></button>
              <button type="button" aria-label="Older post" disabled={i >= list.length - 1} onClick={() => setI(i + 1)} className="disabled:opacity-30"><Icon name="arrowRight" className="size-9" /></button>
              <span className="text-sm self-center">{i + 1} of {list.length}</span>
            </div>
          </div>
          <div>
            <h3 className="font-bold">{n.heading}</h3>
            <p className="whitespace-pre-wrap text-sm">{n.content}</p>
          </div>
        </article>
      )}
      {state.data && !list.length && <p className="font-bold text-center py-8">No news or announcements yet.</p>}
      {canEdit && <Actions>
        <Btn onClick={() => setEditing(null)}>Create</Btn>
        <Btn disabled={!n} onClick={() => setEditing(n)}>Edit</Btn>
        <Btn color="red" disabled={!n} onClick={remove}>Delete</Btn>
      </Actions>}
      {editing !== undefined && <NewsForm item={editing} onClose={saved => { setEditing(undefined); if (saved) state.reload(); }} />}
      {confirmEl}
    </div>
  );
}
