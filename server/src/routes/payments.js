import { Payment, nextId } from '../models.js';

export async function issueReceipt({ type, amount, penalty = 0, received, client, owner, application, installments, receivedBy, remarks }) {
  return Payment.create({
    trxId: await nextId('trx', 'TRX-', 4), receiptNo: await nextId('receipt', '', 6),
    type, amount, penalty, received, change: received - amount - penalty,
    client, owner, application, installments, receivedBy, remarks,
  });
}
