import { useState } from 'react';
import { api, useApi } from '../../api.js';
import { Actions, Btn, ErrorText, Fact, ListTitle, Loading, Modal, Table, date, fullName, peso, unitLabel, useConfirm } from '../../ui.jsx';

const status = o => (o.balance > 0 ? 'ON GOING' : o.landTitle.state === 'RELEASED' ? 'COMPLETE' : 'FULLY PAID');

export default function LandTitle() {
  const state = useApi('/owners/land-title');
  const [open, setOpen] = useState(null);
  const [err, setErr] = useState('');
  const [released, setReleased] = useState(false);
  const [confirmEl, ask] = useConfirm();
  const patch = async (body, text) => {
    if (text && !await ask(text)) return false;
    try { await api(`/owners/${open._id}/land-title`, { method: 'PATCH', body }); setErr(''); state.reload(); return true; } catch (x) { setErr(x.message); return false; }
  };
  const complete = async () => {
    if (await patch({ release: true }, `Release the land title of ${fullName(open.client)}?`)) { setOpen(null); setReleased(true); }
  };
  const close = () => { setOpen(null); setErr(''); };
  // Keep the open pop-up in step with the reloaded list (requirements toggle).
  const o = open && (state.data?.owners.find(x => x._id === open._id) ?? open);
  return (
    <div>
      <ListTitle>List of Home Owners for Land Title</ListTitle>
      <Loading state={state} table />
      <Table rows={state.data?.owners} onRow={setOpen} cols={[
        { key: 'ownerId', label: "Owner's ID" }, { key: 'n', label: "Owner's Name", render: x => fullName(x.client) },
        { key: 'u', label: 'Unit Name', render: x => unitLabel(x.house) }, { key: 't', label: 'Unit Type', render: x => x.house.model.unitType },
        { key: 'p', label: 'Price', render: x => peso(x.price) },
        { key: 'f', label: 'Date Fullpayment', render: x => date(x.fullPaymentDate) },
        { key: 's', label: 'Status', render: status },
        { key: 'd', label: 'Date Released', render: x => date(x.landTitle.releasedAt) },
      ]} />
      <p className="text-sm mt-2 text-center">Click a home owner to open the land title. It can be released only when the home is FULLY PAID and the requirements are complete.</p>
      <Modal open={!!o} onClose={close} title="Land Title">
        {o && <>
          <div className="grid grid-cols-2 gap-3">
            <Fact label="Owners ID#:">{o.ownerId}</Fact><Fact label="Client Name:">{fullName(o.client)}</Fact>
            <Fact label="Status:">{status(o)}</Fact><Fact label="Date Released:">{date(o.landTitle.releasedAt)}</Fact>
          </div>
          <label className="flex items-center gap-2 mt-4 font-bold">
            <input type="checkbox" checked={o.landTitle.requirementsComplete} disabled={o.landTitle.state === 'RELEASED'}
              onChange={e => patch({ requirementsComplete: e.target.checked })} /> Requirements complete
          </label>
          <ErrorText>{err}</ErrorText>
          <Actions>
            {o.landTitle.state === 'NOT RELEASED' && <Btn disabled={o.balance > 0 || !o.landTitle.requirementsComplete} onClick={complete}>Complete</Btn>}
            <Btn onClick={close}>Cancel</Btn>
          </Actions>
        </>}
      </Modal>
      <Modal open={released} onClose={() => setReleased(false)} title="Sever's says">
        <p className="text-center font-bold text-lg">LAND TITLE RELEASED!</p>
        <Actions><Btn onClick={() => setReleased(false)}>OK</Btn></Actions>
      </Modal>
      {confirmEl}
    </div>
  );
}
