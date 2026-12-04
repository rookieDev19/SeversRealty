import { useState } from 'react';
import { Dues, Records } from '../staff/Payments.jsx';
import { Tabs } from '../../ui.jsx';

// Same two lists as the staff Payments page, scoped to the client by the server.
export default function MyPayments() {
  const [tab, setTab] = useState('Payment Dues');
  return (
    <div>
      <Tabs tabs={['Payment Dues', 'Payment Records']} active={tab} onChange={setTab} />
      {tab === 'Payment Dues' ? <Dues /> : <Records />}
    </div>
  );
}
