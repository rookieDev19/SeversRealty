import { useNavigate } from 'react-router-dom';
import { useApi } from '../../api.js';
import { ListTitle, Loading, Table, date, peso, unitLabel } from '../../ui.jsx';

export default function MyHome() {
  const navigate = useNavigate();
  const state = useApi('/owners');
  return (
    <div>
      <ListTitle>List of My Home</ListTitle>
      <Loading state={state} />
      <Table rows={state.data?.owners} onRow={o => navigate(`/my-home/${o._id}`)} empty="You have no home yet." cols={[
        { key: 'u', label: 'Unit', render: o => unitLabel(o.house) },
        { key: 'p', label: 'Unit Price', render: o => peso(o.price) },
        { key: 't', label: 'Unit Type', render: o => o.house.model.unitType },
        { key: 'm', label: 'Move-in Date', render: o => date(o.purchaseDate) },
        { key: 's', label: 'Occupancy Status', render: o => o.accountState },
      ]} />
    </div>
  );
}
