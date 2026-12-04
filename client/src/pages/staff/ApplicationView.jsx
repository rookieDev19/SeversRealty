import { useState } from 'react';
import { api, useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { UnitFacts } from '../public/UnitDetails.jsx';
import { BackBtn, Actions, Btn, Carousel, ErrorText, Fact, Icon, Loading, Modal, StatusText, ageOf, date, longDate, peso, useConfirm } from '../../ui.jsx';

const REQ_LABELS = { govId: 'Gov. ID', birthCert: 'Birth Certificate', marriageCert: 'Marriage Cert. (if married)',
  certEmployment: 'Certificate of Employment', payslips: '3 Months Payslips', proofBilling: 'Proof of Billing' };
// Addresses run long: smaller type keeps their boxes in line with the rest of the row, as on the decks.
const ADDR = '[&_.fact-v]:text-sm [&_.fact-v]:leading-snug [&_.fact-v]:py-1.5';

// The deck's APPLICATION FORM pop-up, opened by clicking a row of a List of Applications.
export default function ApplicationView({ id, onClose }) {
  const { user } = useAuth();
  const state = useApi(`/applications/${id}`);
  const [unit, setUnit] = useState(false);
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const a = state.data?.application;
  const close = onClose;

  const act = async (text, path) => {
    if (!await ask(text)) return;
    try { await api(`/applications/${a._id}/${path}`, { method: 'PATCH' }); state.reload(); } catch (x) { setErr(x.message); }
  };
  const f = a?.form;
  const m = a?.house.model;

  return (
    <Modal open wide onClose={close} title="Application Form">
      {!a ? <Loading state={state} /> : unit ? (
        <div className="bg-sev-navy text-white p-4">
          <div className="grid grid-cols-[auto_1fr_auto] items-center mb-3">
            <BackBtn onClick={() => setUnit(false)} /><h3 className="text-center text-2xl font-bold">{m.name}</h3><span />
          </div>
          <div className="grid md:grid-cols-2 gap-4"><Carousel photos={m.photos} alt={m.name} /><UnitFacts m={m} house={a.house} /></div>
        </div>
      ) : <>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-start">
          <Fact label="Application ID No.:">{a.appId}</Fact>
          {/* The applicant's photo, sized as on the decks' APPLICATION FORM; a drawn placeholder when none was uploaded. */}
          {a.photo ? <img src={`/api/applications/files/${a.photo}`} alt="Applicant" className="w-full max-w-52 aspect-[10/7] object-cover mx-auto" />
            : <div role="img" aria-label="No photo" className="w-full max-w-52 aspect-[10/7] mx-auto grid place-items-center bg-sev-field text-gray-600"><Icon name="person" className="size-16" /></div>}
          <Fact label="Status:"><StatusText s={a.status} /></Fact>
          <Fact label="First Name:">{f.firstName}</Fact><Fact label="Middle Name:">{f.middleName}</Fact><Fact label="Last Name:">{f.lastName}</Fact>
          <Fact label="Date of Birth:">{date(f.birthdate)}</Fact><Fact label="Age:">{ageOf(f.birthdate)}</Fact><Fact label="Sex:">{f.sex}</Fact>
          <Fact label="Phone #1:">{f.phone1}</Fact><Fact label="Phone #2:">{f.phone2}</Fact><Fact label="Current Address:" className={ADDR}>{f.currentAddress}</Fact>
          <Fact label="Marital Status:">{f.maritalStatus}</Fact><Fact label="Employment Status:">{f.employmentStatus}</Fact><Fact label="Permanent Address:" className={ADDR}>{f.permanentAddress}</Fact>
          <Fact label="Occupation:">{f.occupation}</Fact><Fact label="Employer/Organization:">{f.employer}</Fact>
          <Fact label="Monthly Income:">{f.monthlyIncome ? peso(f.monthlyIncome * 100) : ''}</Fact>
          <Fact label="Citizenship:">{f.citizenship}</Fact><Fact label="Email:">{f.email}</Fact><Fact label="Application Date:">{longDate(a.createdAt)}</Fact>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 my-5 text-center">
          {Object.entries(REQ_LABELS).map(([k, label]) => {
            const r = a.requirements.find(x => x.type === k);
            return <div key={k}><div className="font-bold text-sm">{label}:</div>
              {r ? <a href={`/api/applications/files/${r.file}`} target="_blank" rel="noreferrer"><Btn>View</Btn></a> : <Btn color="grey" disabled>View</Btn>}</div>;
          })}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Fact label="Selected Home Unit:">{m.name} {m.unitType} {a.house.code}</Fact>
          <Fact label="Price of Home Unit:">{peso(m.price)}</Fact>
          <Fact label="Years to pay:">Up to {m.yearsToPay}</Fact>
          <Fact label="Reservation Fee:">{peso(m.reservationFee)}</Fact>
          <Fact label="Payment:">{a.paymentMethod || 'CASH'}</Fact>
          <Fact label="Date of Payment:">{longDate(a.paidAt)}</Fact>
        </div>
        <ErrorText>{err}</ErrorText>
        <Actions>
          <Btn onClick={() => setUnit(true)}>View Unit</Btn>
          {user.role === 'liaison' && a.status === 'Pending' && <Btn onClick={() => act('Move this application to For Payment? The house will be reserved.', 'for-payment')}>For Payment</Btn>}
          {user.role === 'liaison' && ['Pending', 'For Payment'].includes(a.status)
            && <Btn color="red" onClick={() => act('Are you sure you want to cancel this Application?', 'cancel')}>Cancel Application</Btn>}
          <Btn onClick={close}>Close</Btn>
        </Actions>
      </>}
      {confirmEl}
    </Modal>
  );
}
