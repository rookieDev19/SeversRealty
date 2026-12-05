import { useState } from 'react';
import { toQuery, useApi } from '../../api.js';
import { UNIT_TYPES } from '../public/Units.jsx';
import OwnerView from './OwnerView.jsx';
import { Actions, Btn, ListTitle, Loading, SearchBar, Table, date, fullName, peso, PreparedBy, PrintHead } from '../../ui.jsx';

// One row per person: the house they acquired last (of those the search matched).
const latestPerClient = owners => owners?.filter(o => !owners.some(x => x.client._id === o.client._id && new Date(x.purchaseDate) > new Date(o.purchaseDate)));

export default function Owners() {
  const [query, setQuery] = useState({});
  const [open, setOpen] = useState(null);
  const state = useApi(`/owners${toQuery(query)}`);
  return (
    <div>
      <ListTitle>List of Home Owners</ListTitle>
      <PrintHead title="List of Home Owners" />
      <SearchBar onSearch={setQuery} fields={[
        { value: 'ownerId', label: 'OWNER ID' }, { value: 'ownerName', label: 'OWNERS NAME' }, { value: 'unitName', label: 'UNIT NAME' },
        { value: 'unitType', label: 'UNIT TYPE', kind: 'select', options: UNIT_TYPES },
        { value: 'purchaseDate', label: 'PURCHASE DATE', kind: 'date' },
        { value: 'ownershipType', label: 'TYPE OF OWNERSHIP', kind: 'select', options: ['Original', 'Assumed'] },
        { value: 'accountState', label: 'HOUSE AVAILED', kind: 'select', options: ['Active', 'Inactive'] },
      ]} />
      <Loading state={state} table />
      <Table rows={latestPerClient(state.data?.owners)} onRow={o => setOpen(o._id)} cols={[
        { key: 'ownerId', label: "Owner's ID" }, { key: 'n', label: "Owner's Name", render: o => fullName(o.client) },
        { key: 'u', label: 'Unit Name', render: o => `${o.house.model.name} ${o.house.code}` }, { key: 't', label: 'Unit Type', render: o => o.house.model.unitType },
        { key: 'p', label: 'Price', render: o => peso(o.price) }, { key: 'd', label: 'Purchase Date', render: o => date(o.purchaseDate) },
        { key: 'yearsToPay', label: 'Years to Pay' }, { key: 'frequency', label: 'Payment Frequency' },
        { key: 'ownershipType', label: 'Type of Ownership', render: o => (o.ownershipType === 'Assumed' ? 'ASSUME' : 'ORIGINAL') },
      ]} />
      <PreparedBy />
      <Actions><Btn onClick={() => window.print()}>Print</Btn></Actions>
      {open && <OwnerView id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
