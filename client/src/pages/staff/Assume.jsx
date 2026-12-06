import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { BuyerStep, EMPLOYMENT, REQS, RequirementInputs, TakePhoto } from './AddApplication.jsx';
import { PersonInputs, PERSON_FIELDS } from '../Account.jsx';
import { Btn, DemoBox, ErrorText, Field, ListTitle, PesoInput, Table, fullName, longDate, peso, toCentavos, unitLabel, useConfirm } from '../../ui.jsx';

const AGREE = [
  'I will continue all remaining payments, dues, and obligations related to the housing unit.',
  'I accept the housing unit in its current condition.',
  'Any unpaid balances, penalties, and charges shall become my responsibility upon approval of this assumption agreement.',
  'The transfer is subject to the approval of the developer, seller, or financing institution.',
  'I agree to follow all rules and regulations of the subdivision/homeowners association.',
  'Both parties confirm that this agreement is made voluntarily and without coercion.',
  'This agreement takes effect upon signing by both parties and approval by the authorized representative.',
];

// Filled in while assuming; the owner pop-up reads it back dated the day it was assumed.
export function Agreement({ buyer, owner, liaison, on = new Date() }) {
  const today = longDate(on);
  // Each part keeps its blank on one line; on phones they stack instead of splitting.
  const sig = name => <p className="flex flex-wrap gap-x-3"><span>Name: <b>{name}</b></span><span className="whitespace-nowrap">Signature: ______________</span><span className="whitespace-nowrap">Date: {today}</span></p>;
  const blank = <p className="flex flex-wrap gap-x-3"><span className="whitespace-nowrap">Name: ______________</span><span className="whitespace-nowrap">Signature: __________</span></p>;
  return (
    <div className="border-2 border-black p-3 sm:p-6 my-4 bg-white text-sm leading-6">
      <h3 className="text-center font-bold text-lg">ASSUMPTION OF HOUSING AGREEMENT</h3>
      <p className="mt-3">I, <b>{buyer}</b>, of legal age, residing at {owner.house.model.location}, hereby agree to assume the rights, obligations,
        and responsibilities of the housing unit previously reserved/purchased by:</p>
      <p><b>Previous Owner/Buyer:</b> {fullName(owner.client)}</p>
      <p>for the property located at: <b>Project/Subdivision:</b> Severs Realty Pagadian City, Zamboanga Del Sur · <b>Unit Name:</b> {unitLabel(owner.house)}</p>
      <p className="mt-2 font-bold">I understand and agree to the following:</p>
      <ul className="list-disc pl-6">{AGREE.map(a => <li key={a}>{a}</li>)}</ul>
      <div className="grid md:grid-cols-2 gap-4 mt-4">
        <div><b>ASSUMING BUYER</b>{sig(buyer)}</div>
        <div><b>PREVIOUS OWNER/BUYER</b>{sig(fullName(owner.client))}</div>
        <div><b>WITNESSES</b>{blank}{blank}</div>
        <div><b>APPROVED BY</b><p>Authorized Representative: {liaison}</p><p className="flex flex-wrap gap-x-3"><span className="whitespace-nowrap">Signature: __________</span><span className="whitespace-nowrap">Date: {today}</span></p></div>
      </div>
    </div>
  );
}

export default function Assume() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [ownerQ, setOwnerQ] = useState('');
  const [matches, setMatches] = useState(null);
  const [owner, setOwner] = useState(null);
  const [buyer, setBuyer] = useState(null);
  const [form, setForm] = useState({});
  const [fee, setFee] = useState('500');
  const [received, setReceived] = useState('');
  const [method, setMethod] = useState('Cash');
  const [photo, setPhoto] = useState(null);
  const [signed, setSigned] = useState(null);
  const [files, setFiles] = useState({});
  const [result, setResult] = useState(null);
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();

  const find = async e => {
    e.preventDefault();
    try { setMatches((await api(`/owners?field=ownerId&q=${encodeURIComponent(ownerQ)}`)).owners.filter(o => o.accountState === 'Active')); } catch (x) { setErr(x.message); }
  };
  const buyerName = buyer?.existingUser ? fullName(buyer.existingUser) : fullName(form);
  const married = (buyer?.existingUser?.maritalStatus ?? form.maritalStatus) === 'Married';
  const needed = REQS.filter(([k]) => k !== 'marriageCert' || married);
  const submit = async e => {
    e.preventDefault();
    if (!signed) return setErr('Attach a photo of the signed assumption agreement.');
    if (!await ask('Are you sure you want to submit this Assumption Form?')) return;
    try {
      const fd = new FormData();
      Object.entries({ ownerId: owner._id, otpToken: buyer.otpToken, existingUserId: buyer.existingUser?._id, form: JSON.stringify(form),
        transferFee: toCentavos(fee), received: toCentavos(received), paymentMethod: method }).forEach(([k, v]) => v != null && fd.append(k, v));
      if (photo) fd.append('photo', photo);
      if (signed) fd.append('agreement', signed);
      needed.forEach(([k]) => fd.append(k, files[k]));
      setResult(await api('/applications/assume', { method: 'POST', form: fd }));
      setErr('');
    } catch (x) { setErr(x.message); }
  };

  if (result) return (
    <div className="w-full">
      <ListTitle>Account created successfully!</ListTitle>
      <p>New homeowner record <b>{result.owner.ownerId}</b> (Assumed). The previous owner's account is now Inactive.</p>
      <DemoBox text={result.demo} />
      <Agreement buyer={buyerName} owner={owner} liaison={fullName(user)} />
      <div className="no-print flex gap-2">
        <Btn onClick={() => window.print()}>Print Agreement</Btn>
        <Link to={`/receipt/${result.payment.trxId}`}><Btn color="navy">Transfer Fee Receipt</Btn></Link>
        <Btn color="grey" onClick={() => navigate('/owners')}>Done</Btn>
      </div>
    </div>
  );

  return (
    <div className="w-full">
      <ListTitle>Assume Application Form</ListTitle>
      {!owner && <>
        <form onSubmit={find} className="flex flex-wrap gap-2 items-end mb-3">
          <Field label="ENTER FIRST OWNER'S ID:"><input required value={ownerQ} onChange={e => setOwnerQ(e.target.value)} placeholder="OWN-0001" /></Field>
          <Btn type="submit">Search</Btn>
        </form>
        {matches && <Table rows={matches} onRow={setOwner} empty="NO RESULT FOUND!" cols={[
          { key: 'ownerId', label: 'Owner ID' }, { key: 'n', label: 'Owner Name', render: o => fullName(o.client) },
          { key: 'u', label: 'Home Unit', render: o => unitLabel(o.house) }, { key: 'b', label: 'Remaining Balance', render: o => peso(o.balance) },
          { key: 's', label: '', render: () => <Btn>Select</Btn> }]} />}
      </>}

      {owner && <div className="mb-4 border p-3 rounded">
        <p><b>Assume From:</b> {fullName(owner.client)} <span className="whitespace-nowrap">({owner.ownerId})</span></p>
        <p><b>Unit:</b> {unitLabel(owner.house)} · <b>Price:</b> {peso(owner.price)} · <b>Remaining Balance:</b> {peso(owner.balance)}</p>
        <p><b>Years to Pay:</b> {owner.yearsToPay} · <b>Payment Frequency:</b> {owner.frequency}</p>
        {!buyer && <Btn color="grey" className="mt-2" onClick={() => setOwner(null)}>Change</Btn>}
      </div>}

      {owner && !buyer && <><h3 className="font-bold mb-2">ASSUMING BUYER</h3><BuyerStep onDone={setBuyer} /></>}

      {owner && buyer && (
        <form onSubmit={submit} className="grid gap-4">
          {buyer.existingUser ? <p><b>Assuming Buyer:</b> {buyerName} ({buyer.existingUser.email})</p>
            : <><h3 className="font-bold">ASSUMING BUYER ({buyer.email})</h3><PersonInputs v={form} set={setForm} fields={PERSON_FIELDS.filter(([k]) => k !== 'email')} />
              <h3 className="font-bold">EMPLOYMENT</h3><PersonInputs v={form} set={setForm} fields={EMPLOYMENT} /></>}
          <div className="flex flex-wrap gap-4 items-start">
            <Field label="Assuming buyer's photo (ID PIC):"><input type="file" accept="image/jpeg,image/png" capture="user" onChange={e => setPhoto(e.target.files[0])} /></Field>
            <TakePhoto onPhoto={setPhoto} />
            {photo && <img src={URL.createObjectURL(photo)} alt="Assuming buyer" className="h-24 w-24 object-cover border" />}
          </div>
          <h3 className="font-bold">REQUIREMENTS <span className="font-normal text-sm">(JPG, PNG or PDF, up to 5 MB each)</span></h3>
          <div className="grid md:grid-cols-2 gap-3"><RequirementInputs needed={needed} files={files} setFiles={setFiles} /></div>
          <div className="grid md:grid-cols-3 gap-3">
            <Field label="Transfer Fee (₱):"><PesoInput required value={fee} onChange={setFee} /></Field>
            <Field label="Amount Received (₱):"><PesoInput required value={received} onChange={setReceived} /></Field>
            <Field label="Payment Method:"><select value={method} onChange={e => setMethod(e.target.value)}><option>Cash</option><option>Check</option></select></Field>
          </div>
          <p><b>Total Amount:</b> {peso(owner.balance + toCentavos(fee || 0))} (remaining balance + transfer fee)</p>
          <Agreement buyer={buyerName || '__________'} owner={owner} liaison={fullName(user)} />
          {/* As on the decks: print, have both parties sign, then attach a photo of the signed copy. */}
          <div className="no-print flex flex-wrap gap-4 items-end">
            <Btn color="navy" onClick={() => window.print()}>Print Agreement</Btn>
            <Field label="Signed agreement (photo or scan, required):"><input type="file" accept="image/jpeg,image/png" onChange={e => { setSigned(e.target.files[0]); setErr(''); }} /></Field>
            <TakePhoto onPhoto={setSigned} />
            {signed && <img src={URL.createObjectURL(signed)} alt="Signed agreement" className="h-24 border" />}
          </div>
          <ErrorText>{err}</ErrorText>
          <div className="flex gap-2">
            <Btn color="grey" onClick={async () => { if (await ask('Are you sure you want to cancel this Assumption Form?')) navigate('/applications'); }}>Cancel</Btn>
            <Btn type="submit" color="green">Submit</Btn>
          </div>
        </form>
      )}
      {confirmEl}
    </div>
  );
}
