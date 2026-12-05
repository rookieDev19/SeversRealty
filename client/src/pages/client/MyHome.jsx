import { useState } from 'react';
import { useApi } from '../../api.js';
import { MyHomeView } from '../staff/OwnerView.jsx';
import { ListTitle, Loading, Table, date, peso, unitLabel } from '../../ui.jsx';

export default function MyHome() {
  const state = useApi('/owners');
  const [open, setOpen] = useState(null);
  return (
    <div>
      <ListTitle>List of My Home</ListTitle>
      <Loading state={state} table />
      <Table rows={state.data?.owners} onRow={o => setOpen(o._id)} empty="You have no home yet." cols={[
        { key: 'u', label: 'Unit', render: o => unitLabel(o.house) },
        { key: 'p', label: 'Unit Price', render: o => peso(o.price) },
        { key: 't', label: 'Unit Type', render: o => o.house.model.unitType },
        { key: 'm', label: 'Move-in Date', render: o => date(o.purchaseDate) },
        { key: 's', label: 'Occupancy Status', render: o => o.accountState },
      ]} />
      {open && <MyHomeView id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
