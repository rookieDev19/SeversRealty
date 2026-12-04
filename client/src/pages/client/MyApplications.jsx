import { useNavigate } from 'react-router-dom';
import { useApi } from '../../api.js';
import { appCols } from '../staff/Applications.jsx';
import { ListTitle, Loading, Table } from '../../ui.jsx';

export default function MyApplications() {
  const navigate = useNavigate();
  const state = useApi('/applications');
  return (
    <div>
      <ListTitle>My Applications</ListTitle>
      <Loading state={state} />
      <Table rows={state.data?.applications} onRow={a => navigate(`/my-applications/${a._id}`)}
        cols={appCols.filter(c => c.key !== 'name')} />
      <p className="text-sm mt-2">Click an application to view your application form and applied unit.
        Applications that are <b>For Payment</b> are waiting for the reservation fee at the cashier.</p>
    </div>
  );
}
