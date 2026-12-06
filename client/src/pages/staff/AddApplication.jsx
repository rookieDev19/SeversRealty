import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, useApi } from '../../api.js';
import { PersonInputs, PERSON_FIELDS } from '../Account.jsx';
import { HouseGrid, monthlyOf } from '../public/UnitDetails.jsx';
import { Btn, DemoBox, ErrorText, Field, ListTitle, Modal, fullName, peso, useConfirm } from '../../ui.jsx';

export const TERMS = [
  'A reservation fee is required to reserve a housing unit and is non-refundable and non-transferable.',
  'Buyers must submit complete and valid requirements for processing and approval.',
  'Monthly payments and downpayments must be paid on time to avoid penalties or cancellation.',
  'Failure to comply with payment schedules and requirements may result in cancellation of the reservation.',
  'Unit turnover will only be processed after completion of requirements and payments.',
  'Buyers must follow subdivision and homeowner association rules and regulations.',
  'Sever’s Realty is not liable for delays caused by force majeure or circumstances beyond its control.',
  'Personal information submitted by buyers will be handled according to Philippine Data Privacy laws.',
  'By signing the reservation documents and paying the reservation fee, the buyer agrees to these terms and conditions.',
];
export const REQS = [['govId', 'Gov. ID'], ['birthCert', 'Birth Cert.'], ['marriageCert', 'Marriage Cert. (if married)'],
  ['certEmployment', 'Cert. of Employment'], ['payslips', '3 Months Payslips'], ['proofBilling', 'Proof of Billing']];
export const EMPLOYMENT = [['employmentStatus', 'Employment Status:', ['', 'Employed', 'Self-Employed', 'Unemployed']],
  ['occupation', 'Occupation:'], ['employer', 'Employer/Organization:'], ['monthlyIncome', 'Monthly Income (₱):', 'number']];

// Step 1 for applications and assumptions: NEW USER (email + OTP) or EXISTING USER (client account).
// Calls onDone({ otpToken, email }) or onDone({ existingUser }).
export function BuyerStep({ onDone }) {
  const [mode, setMode] = useState('new');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(null);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const run = fn => async e => { e?.preventDefault(); setErr(''); try { await fn(); } catch (x) { setErr(x.message); } };
  const send = run(async () => setSent(await api('/applications/otp', { method: 'POST', body: { email } })));
  const verify = run(async () => {
    const { otpToken } = await api('/applications/otp/verify', { method: 'POST', body: { email, code } });
    onDone({ otpToken, email });
  });
  const lookup = run(async () => onDone({ existingUser: (await api(`/users/client-lookup?email=${encodeURIComponent(email)}`)).user }));

  return (
    <div className="max-w-lg">
      <div className="flex gap-2 mb-4">
        <Btn color={mode === 'new' ? 'blue' : 'grey'} onClick={() => { setMode('new'); setSent(null); }}>New User</Btn>
        <Btn color={mode === 'existing' ? 'blue' : 'grey'} onClick={() => setMode('existing')}>Existing User</Btn>
      </div>
      {mode === 'existing' ? (
        <form onSubmit={lookup} className="grid gap-3">
          <Field label="CLIENT'S EMAIL:"><input type="email" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
          <Btn type="submit">Proceed</Btn>
        </form>
      ) : !sent ? (
        <form onSubmit={send} className="grid gap-3">
          <Field label="ENTER YOUR EMAIL:"><input type="email" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
          <Btn type="submit">Send Code</Btn>
        </form>
      ) : (
        <form onSubmit={verify} className="grid gap-3">
          <p>{sent.message}</p>
          <DemoBox text={sent.demo} />
          <Field label="6-digit code:"><input inputMode="numeric" maxLength={6} required value={code} onChange={e => setCode(e.target.value.trim())} autoFocus /></Field>
          <div className="flex flex-wrap gap-2">
            <Btn type="submit">Verify</Btn>
            <Btn color="grey" onClick={() => { setSent(null); setCode(''); }}>Change Email</Btn>
            <Btn color="navy" onClick={send}>Resend code</Btn>
          </div>
        </form>
      )}
      <ErrorText>{err}</ErrorText>
    </div>
  );
}

export function TakePhoto({ onPhoto }) {
  const video = useRef(null);
  const [stream, setStream] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => () => stream?.getTracks().forEach(t => t.stop()), [stream]);
  const start = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true });
      setStream(s);
      requestAnimationFrame(() => { video.current.srcObject = s; });
    } catch { setErr('The camera is not available. Upload a photo instead.'); }
  };
  const snap = () => {
    const v = video.current, c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    c.toBlob(b => { onPhoto(new File([b], 'photo.jpg', { type: 'image/jpeg' })); stream.getTracks().forEach(t => t.stop()); setStream(null); }, 'image/jpeg', 0.9);
  };
  return (
    <div>
      {stream ? <><video ref={video} autoPlay playsInline className="w-64 border" /><Btn onClick={snap}>Capture</Btn></>
        : <Btn color="navy" onClick={start}>Take Photo</Btn>}
      <ErrorText>{err}</ErrorText>
    </div>
  );
}

// Phase → model → house picker. Calls onPick({ house, model }).
export function ChooseHouse({ picked, onPick }) {
  const phases = useApi('/units/phases');
  const [phase, setPhase] = useState('');
  const models = useApi(phase ? `/units/models?phase=${phase}` : null);
  const [modelId, setModelId] = useState('');
  const model = useApi(modelId ? `/units/models/${modelId}` : null);
  return (
    <div>
      <Field label="Phase:" className="max-w-xs">
        <select value={phase} onChange={e => { setPhase(e.target.value); setModelId(''); }}>
          <option value="">Choose a phase…</option>
          {phases.data?.phases.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
        </select>
      </Field>
      <div className="grid sm:grid-cols-3 lg:grid-cols-4 gap-3 my-3">
        {models.data?.models.map(m => (
          <button type="button" key={m._id} onClick={() => setModelId(m._id)}
            className={`border-2 text-left ${modelId === m._id ? 'border-sev-blue' : 'border-transparent'}`}>
            <img loading="lazy" decoding="async" src={m.photos[0]} alt="" className="h-28 w-full object-cover" />
            <div className="bg-gray-300 font-bold px-2">{m.name} – {m.unitType}</div>
            <div className="text-xs px-2">Total Units: {m.total} · Available: {m.available} · Sold: {m.sold}</div>
          </button>
        ))}
      </div>
      {model.data && <>
        <h4 className="font-bold">{model.data.model.name} – {model.data.model.phase.name} · {peso(model.data.model.price)} · reservation {peso(model.data.model.reservationFee)}</h4>
        <HouseGrid houses={model.data.model.houses} picked={picked?._id} onPick={h => onPick({ house: h, model: model.data.model })} />
      </>}
    </div>
  );
}

// One file field per requirement; used by new applications and assumptions.
export function RequirementInputs({ needed, files, setFiles }) {
  return needed.map(([k, label]) => (
    <Field key={k} label={`${label}:`}>
      <input type="file" required={!files[k]} accept="image/jpeg,image/png,application/pdf" onChange={e => setFiles({ ...files, [k]: e.target.files[0] })} />
      {files[k] && <span className="text-xs text-green-700">{files[k].name}</span>}
    </Field>
  ));
}

const STEPS = ['Verify Email', 'Application Form', 'Requirements', 'Choose Home Unit', 'Terms & Submit'];

export default function AddApplication() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [buyer, setBuyer] = useState(null);
  const [form, setForm] = useState({ citizenship: 'Filipino' });
  const [photo, setPhoto] = useState(null);
  const [files, setFiles] = useState({});
  const [choice, setChoice] = useState(null);
  const [method, setMethod] = useState('Cash');
  const [accepted, setAccepted] = useState(false);
  const [result, setResult] = useState(null);
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const married = form.maritalStatus === 'Married';
  const needed = REQS.filter(([k]) => k !== 'marriageCert' || married);

  const startBuyer = b => {
    setBuyer(b);
    if (b.existingUser) setForm({ ...b.existingUser, birthdate: b.existingUser.birthdate?.slice(0, 10) });
    else setForm(f => ({ ...f, email: b.email }));
    setStep(1);
  };
  const next = e => { e.preventDefault(); setErr(''); setStep(s => s + 1); };
  const submit = async () => {
    if (!accepted) return setErr('Please accept the terms and conditions.');
    if (!await ask('Are you sure you want to submit this Application?')) return;
    const fd = new FormData();
    fd.append('form', JSON.stringify(form));
    fd.append('houseId', choice.house._id);
    fd.append('paymentMethod', method);
    if (buyer.otpToken) fd.append('otpToken', buyer.otpToken);
    if (buyer.existingUser) fd.append('existingUserId', buyer.existingUser._id);
    if (photo) fd.append('photo', photo);
    needed.forEach(([k]) => fd.append(k, files[k]));
    try { setResult(await api('/applications', { method: 'POST', form: fd })); } catch (x) { setErr(x.message); }
  };
  const cancel = async () => { if (await ask('Are you sure you want to cancel this Application?')) navigate('/applications'); };

  return (
    <div className="w-full">
      <ListTitle>New Application</ListTitle>
      <ol className="flex flex-wrap gap-2 mb-4 text-sm">
        {STEPS.map((s, i) => <li key={s} className={`px-3 py-1 rounded ${i === step ? 'bg-sev-red text-white' : i < step ? 'bg-green-200' : 'bg-gray-200'}`}>{i + 1}. {s}</li>)}
      </ol>

      {step === 0 && <BuyerStep onDone={startBuyer} />}

      {step === 1 && (
        <form onSubmit={next} className="grid gap-4">
          {buyer.existingUser && <p className="font-semibold">Existing client: {fullName(buyer.existingUser)} ({buyer.existingUser.email})</p>}
          <PersonInputs v={form} set={setForm} fields={PERSON_FIELDS.filter(([k]) => k !== 'email')} />
          <h3 className="font-bold">EMPLOYMENT</h3>
          <PersonInputs v={form} set={setForm} fields={EMPLOYMENT} />
          <div className="flex flex-wrap gap-4 items-start">
            <Field label="Applicant photo (ID PIC):"><input type="file" accept="image/jpeg,image/png" capture="user" onChange={e => setPhoto(e.target.files[0])} /></Field>
            <TakePhoto onPhoto={setPhoto} />
            {photo && <img src={URL.createObjectURL(photo)} alt="Applicant" className="h-24 w-24 object-cover border" />}
          </div>
          <div className="flex gap-2"><Btn color="grey" onClick={cancel}>Cancel</Btn><Btn type="submit">Next</Btn></div>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={next} className="grid gap-3 max-w-xl">
          <p className="text-sm">JPG, PNG or PDF, up to 5 MB each.</p>
          <RequirementInputs needed={needed} files={files} setFiles={setFiles} />
          <div className="flex gap-2"><Btn color="grey" onClick={() => setStep(1)}>Back</Btn><Btn type="submit">Next</Btn></div>
        </form>
      )}

      {step === 3 && (
        <div>
          <ChooseHouse picked={choice?.house} onPick={setChoice} />
          {choice && <p className="font-bold my-2">Selected Home Unit: {choice.model.name} House {choice.house.code} – {peso(choice.model.price)}</p>}
          <div className="flex gap-2"><Btn color="grey" onClick={() => setStep(2)}>Back</Btn><Btn disabled={!choice} onClick={() => setStep(4)}>Next</Btn></div>
        </div>
      )}

      {step === 4 && (
        <div className="grid gap-3 max-w-3xl">
          <p><b>Applicant:</b> {fullName(form)} ({form.email})</p>
          <p><b>Selected Home Unit:</b> {choice.model.name} House {choice.house.code}</p>
          <p><b>Price of Home Unit:</b> {peso(choice.model.price)} · <b>Reservation Fee:</b> {peso(choice.model.reservationFee)}</p>
          {/* Set per model on the IT Admin's Home/Units page, so shown here, not chosen. */}
          <p><b>Years to Pay:</b> {choice.model.yearsToPay} · <b>Payment Frequency:</b> {choice.model.paymentFrequency} · <b>Monthly Amortization:</b> {peso(monthlyOf(choice.model))}</p>
          <Field label="Reservation Payment Method:" className="max-w-xs">
            <select value={method} onChange={e => setMethod(e.target.value)}><option>Cash</option><option>Check</option></select>
          </Field>
          <h3 className="font-bold mt-2">TERMS AND CONDITIONS</h3>
          <ul className="list-disc pl-6 text-sm space-y-1">{TERMS.map(t => <li key={t}>{t}</li>)}</ul>
          <label className="flex gap-2 items-center"><input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} /> I ACCEPT the terms and conditions.</label>
          <ErrorText>{err}</ErrorText>
          <div className="flex gap-2"><Btn color="grey" onClick={() => setStep(3)}>Back</Btn><Btn color="green" onClick={submit}>Submit</Btn></div>
        </div>
      )}
      {step !== 4 && <ErrorText>{err}</ErrorText>}

      <Modal open={!!result} onClose={() => navigate('/applications')} title="Reservation & account created successfully!">
        <p>Application <b>{result?.application.appId}</b> is now <b>For Payment</b>. The applicant pays the reservation fee to the cashier.</p>
        {result?.demo ? <DemoBox text={result.demo} /> : buyer?.otpToken && <p>Please check your email for your account details.</p>}
        <Btn className="mt-3" onClick={() => navigate('/applications')}>OK</Btn>
      </Modal>
      {confirmEl}
    </div>
  );
}
