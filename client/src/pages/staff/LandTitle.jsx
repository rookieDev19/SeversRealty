import { useState } from 'react';
import { api, useApi } from '../../api.js';
import { Btn, ErrorText, ListTitle, Loading, StatusText, Table, fullName, longDate, peso, unitLabel, useConfirm } from '../../ui.jsx';

export default function LandTitle() {
  const state = useApi('/owners/land-title');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [confirmEl, ask] = useConfirm();
  const patch = async (o, body, text, done) => {
    if (!await ask(text)) return;
    try { await api(`/owners/${o._id}/land-title`, { method: 'PATCH', body }); setErr(''); setMsg(done); state.reload(); } catch (x) { setErr(x.message); setMsg(''); }
  };
  return (
    <div>
      <ListTitle>List of Home Owners for Land Title</ListTitle>
      <ErrorText>{err}</ErrorText>
      {msg && <p className="text-green-700 font-bold text-center">{msg}</p>}
      <Loading state={state} />
      <Table rows={state.data?.owners} cols={[
        { key: 'ownerId', label: 'Owner ID' }, { key: 'n', label: 'Owner Name', render: o => fullName(o.client) },
        { key: 'u', label: 'Unit', render: o => unitLabel(o.house) }, { key: 'b', label: 'Balance', render: o => peso(o.balance) },
        { key: 'f', label: 'Date Fullpayment', render: o => longDate(o.fullPaymentDate) },
        { key: 'r', label: 'Requirements', render: o => (
          <button type="button" disabled={o.landTitle.state === 'RELEASED'} className="underline font-semibold"
            onClick={() => patch(o, { requirementsComplete: !o.landTitle.requirementsComplete }, `Mark requirements as ${o.landTitle.requirementsComplete ? 'INCOMPLETE' : 'COMPLETE'}?`, 'Saved.')}>
            {o.landTitle.requirementsComplete ? 'COMPLETE' : 'INCOMPLETE'}</button>) },
        { key: 's', label: 'State', render: o => <StatusText s={o.landTitle.state} /> },
        { key: 'd', label: 'Date Released', render: o => longDate(o.landTitle.releasedAt) },
        { key: 'a', label: 'Action', render: o => o.landTitle.state === 'NOT RELEASED' && (
          <Btn disabled={o.balance > 0 || !o.landTitle.requirementsComplete}
            onClick={() => patch(o, { release: true }, `Release the land title of ${fullName(o.client)}?`, 'LAND TITLE RELEASED!')}>Release</Btn>) },
      ]} />
      <p className="text-sm mt-2">A land title can be released only when the home is fully paid and the requirements are COMPLETE.</p>
      {confirmEl}
    </div>
  );
}
