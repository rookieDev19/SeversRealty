import { useState } from 'react';
import { api, useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Btn, ErrorText, Field, ListTitle, Loading, Modal, useConfirm } from '../../ui.jsx';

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
  const [confirmEl, ask] = useConfirm();
  const remove = async n => {
    if (!await ask('Are you sure you want to delete this news/announcement?')) return;
    try { await api(`/content/news/${n._id}`, { method: 'DELETE' }); state.reload(); } catch (x) { setErr(x.message); }
  };
  return (
    <div className="max-w-4xl mx-auto">
      <ListTitle>News &amp; Announcements</ListTitle>
      {canEdit && <Btn color="green" onClick={() => setEditing(null)}>Create</Btn>}
      <ErrorText>{err}</ErrorText>
      <Loading state={state} />
      {state.data?.news.map(n => (
        <article key={n._id} className="border-b py-5 grid md:grid-cols-[220px_1fr] gap-4">
          {n.image ? <img src={n.image} alt="" className="w-full h-36 object-cover" /> : <div />}
          <div>
            <p className="text-sm text-gray-600 uppercase">{DAY.format(new Date(n.createdAt))} | {n.tags}</p>
            <h3 className="text-xl font-bold my-1">{n.heading}</h3>
            <p className="whitespace-pre-wrap">{n.content}</p>
            {canEdit && <div className="flex gap-2 mt-2"><Btn onClick={() => setEditing(n)}>Edit</Btn><Btn color="red" onClick={() => remove(n)}>Delete</Btn></div>}
          </div>
        </article>
      ))}
      {state.data && !state.data.news.length && <p className="font-bold text-center py-8">No news or announcements yet.</p>}
      {editing !== undefined && <NewsForm item={editing} onClose={saved => { setEditing(undefined); if (saved) state.reload(); }} />}
      {confirmEl}
    </div>
  );
}
