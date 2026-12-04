import { useNavigate, useParams } from 'react-router-dom';
import { useApi } from '../api.js';
import { Btn, Loading, Receipt } from '../ui.jsx';

export default function ReceiptPage() {
  const { trxId } = useParams();
  const navigate = useNavigate();
  const state = useApi(`/payments/${trxId}`);
  if (!state.data) return <Loading state={state} />;
  return (
    <div className="my-6">
      <Receipt payment={state.data.payment} />
      <div className="no-print flex gap-2 justify-center mt-4">
        <Btn onClick={() => window.print()}>Print</Btn>
        <Btn color="grey" onClick={() => navigate(-1)}>Back</Btn>
      </div>
    </div>
  );
}
