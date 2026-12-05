import { useState } from 'react';
import { useApi } from '../../api.js';
import { appCols } from '../staff/Applications.jsx';
import ApplicationView from '../staff/ApplicationView.jsx';
import { ListTitle, Loading, Table } from '../../ui.jsx';

export default function MyApplications() {
  const state = useApi('/applications');
  const [open, setOpen] = useState(null);
  return (
    <div>
      <ListTitle>List of Applications</ListTitle>
      <Loading state={state} table />
      <Table rows={state.data?.applications} onRow={a => setOpen(a._id)} cols={appCols} />
      <p className="text-sm mt-2 text-center">Click an application to view your application form and applied unit.
        Applications that are <b>For Payment</b> are waiting for the reservation fee at the cashier.</p>
      {open && <ApplicationView id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
