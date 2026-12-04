import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toQuery, useApi } from '../../api.js';
import { UNIT_TYPES } from '../public/Units.jsx';
import { Btn, ListTitle, Loading, SearchBar, StatusText, Table, date, fullName, peso, stamp } from '../../ui.jsx';

export default function Owners() {
  const navigate = useNavigate();
  const [query, setQuery] = useState({});
  const state = useApi(`/owners${toQuery(query)}`);
  return (
    <div>
      <ListTitle>List of Home Owners</ListTitle>
      <div className="print-only text-center font-bold">SEVER'S REALTY – LIST OF HOME OWNERS – {stamp()}</div>
      <div className="flex flex-wrap justify-between items-center">
        <SearchBar onSearch={setQuery} fields={[
          { value: 'ownerId', label: "OWNER'S ID" }, { value: 'ownerName', label: "OWNER'S NAME" }, { value: 'unitName', label: 'UNIT NAME' },
          { value: 'unitType', label: 'UNIT TYPE', kind: 'select', options: UNIT_TYPES },
          { value: 'frequency', label: 'PAYMENT FREQUENCY', kind: 'select', options: ['Monthly', 'Quarterly', 'Annually'] },
          { value: 'accountState', label: 'ACCOUNT STATE', kind: 'select', options: ['Active', 'Inactive'] },
        ]} />
        <Btn color="grey" className="no-print" onClick={() => window.print()}>Print</Btn>
      </div>
      <Loading state={state} />
      <Table rows={state.data?.owners} onRow={o => navigate(`/owners/${o._id}`)} cols={[
        { key: 'ownerId', label: "Owner's ID" }, { key: 'n', label: "Owner's Name", render: o => fullName(o.client) },
        { key: 'u', label: 'Unit Name', render: o => `${o.house.model.name} ${o.house.code}` }, { key: 't', label: 'Unit Type', render: o => o.house.model.unitType },
        { key: 'p', label: 'Price', render: o => peso(o.price) }, { key: 'd', label: 'Purchase Date', render: o => date(o.purchaseDate) },
        { key: 'yearsToPay', label: 'Years to Pay' }, { key: 'frequency', label: 'Payment Frequency' },
        { key: 'ownershipType', label: 'Type of Ownership' }, { key: 's', label: 'Account State', render: o => <StatusText s={o.accountState} /> },
      ]} />
    </div>
  );
}
