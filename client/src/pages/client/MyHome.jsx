import { useNavigate } from 'react-router-dom';
import { useApi } from '../../api.js';
import { ListTitle, Loading, Table, longDate, peso, unitLabel } from '../../ui.jsx';

export default function MyHome() {
  const navigate = useNavigate();
  const state = useApi('/owners');
  return (
    <div>
      <ListTitle>List of My Home</ListTitle>
      <Loading state={state} />
      <Table rows={state.data?.owners} onRow={o => navigate(`/my-home/${o._id}`)} empty="You have no home yet." cols={[
        { key: 'u', label: 'Unit', render: o => unitLabel(o.house) },
        { key: 't', label: 'House Unit Type', render: o => o.house.model.unitType },
        { key: 'p', label: 'Unit Price', render: o => peso(o.price) },
        { key: 'm', label: 'Move-in Date', render: o => longDate(o.purchaseDate) },
        { key: 'n', label: 'Next Due', render: o => (o.nextDue ? `${longDate(o.nextDue.dueDate)} – ${peso(o.nextDue.amount)}` : 'Fully paid') },
        { key: 'b', label: 'Remaining Balance', render: o => peso(o.balance) },
        { key: 's', label: 'Occupancy Status', render: o => (o.balance ? 'ON GOING' : 'OWNED') },
      ]} />
    </div>
  );
}
