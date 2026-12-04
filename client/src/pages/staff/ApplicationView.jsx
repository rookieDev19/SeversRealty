import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, useApi } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { UnitFacts } from '../public/UnitDetails.jsx';
import { PayReservation } from './Applications.jsx';
import { Btn, ErrorText, Info, ListTitle, Loading, StatusText, Tabs, ageOf, date, fullName, longDate, peso, useConfirm } from '../../ui.jsx';

const REQ_LABELS = { govId: 'Gov. ID', birthCert: 'Birth Certificate', marriageCert: 'Marriage Cert. (if married)',
  certEmployment: 'Certificate of Employment', payslips: '3 Months Payslips', proofBilling: 'Proof of Billing' };

export default function ApplicationView() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const state = useApi(`/applications/${id}`);
  const [tab, setTab] = useState('Application Form');
  const [paying, setPaying] = useState(false);
  const [err, setErr] = useState('');
  const [confirmEl, ask] = useConfirm();
  const a = state.data?.application;
  if (!a) return <Loading state={state} />;
  const f = a.form;

  const act = async (text, path) => {
    if (!await ask(text)) return;
    try { await api(`/applications/${a._id}/${path}`, { method: 'PATCH' }); state.reload(); } catch (x) { setErr(x.message); }
  };
  const open = ['Pending', 'For Payment'].includes(a.status);

  return (
    <div className="max-w-5xl mx-auto">
      <ListTitle>Application Form</ListTitle>
      <div className="no-print flex flex-wrap gap-2 justify-between">
        <Btn color="grey" onClick={() => navigate(-1)}>Close</Btn>
        <div className="flex gap-2">
          {user.role === 'liaison' && a.status === 'Pending' && <Btn onClick={() => act('Move this application to For Payment? The house will be reserved.', 'for-payment')}>For Payment</Btn>}
          {user.role === 'accounting' && a.status === 'For Payment' && <Btn onClick={() => setPaying(true)}>Pay</Btn>}
          {['it_admin', 'admin_manager'].includes(user.role) && open && <Btn color="red" onClick={() => act('Are you sure you want to cancel this Application?', 'cancel')}>Cancel Application</Btn>}
          <Btn color="grey" onClick={() => window.print()}>Print</Btn>
        </div>
      </div>
      <ErrorText>{err}</ErrorText>
      <div className="grid md:grid-cols-2 gap-x-8 my-3">
        <Info label="Application ID No.:">{a.appId}</Info>
        <Info label="Status:"><StatusText s={a.status} /></Info>
        <Info label="Application Date:">{longDate(a.createdAt)}</Info>
        <Info label="Date Approved:">{longDate(a.approvedAt)}</Info>
      </div>
      <Tabs tabs={['Application Form', 'Requirements', 'Applied Unit']} active={tab} onChange={setTab} />
      {tab === 'Application Form' && (
        <div className="grid md:grid-cols-2 gap-x-8">
          {a.photo && <img src={`/api/applications/files/${a.photo}`} alt="Applicant" className="h-32 w-32 object-cover border md:col-span-2" />}
          <Info label="First Name:">{f.firstName}</Info><Info label="Middle Name:">{f.middleName}</Info>
          <Info label="Last Name:">{f.lastName}</Info><Info label="Sex:">{f.sex}</Info>
          <Info label="Birthdate:">{date(f.birthdate)}</Info><Info label="Age:">{ageOf(f.birthdate)}</Info>
          <Info label="Citizenship:">{f.citizenship}</Info><Info label="Marital Status:">{f.maritalStatus}</Info>
          <Info label="Email:">{f.email}</Info><Info label="Phone #1:">{f.phone1}</Info><Info label="Phone #2:">{f.phone2}</Info>
          <Info label="Current Address:">{f.currentAddress}</Info><Info label="Permanent Address:">{f.permanentAddress}</Info>
          <Info label="Employment Status:">{f.employmentStatus}</Info><Info label="Occupation:">{f.occupation}</Info>
          <Info label="Employer/Organization:">{f.employer}</Info><Info label="Monthly Income:">{f.monthlyIncome ? peso(f.monthlyIncome * 100) : ''}</Info>
          <Info label="Reservation Payment Method:">{a.paymentMethod}</Info>
          <Info label="Applicant:">{fullName(f)}</Info>
        </div>
      )}
      {tab === 'Requirements' && (
        a.requirements.length ? <ul className="list-disc pl-6">
          {a.requirements.map(r => <li key={r.type}><a className="text-sev-blue underline" target="_blank" rel="noreferrer" href={`/api/applications/files/${r.file}`}>{REQ_LABELS[r.type]}</a></li>)}
        </ul> : <p>No requirement files were uploaded with this application.</p>
      )}
      {tab === 'Applied Unit' && <div><h3 className="font-bold mb-2">{a.house.model.name} – House {a.house.code}</h3><UnitFacts m={a.house.model} /></div>}
      {paying && <PayReservation app={a} onClose={() => { setPaying(false); state.reload(); }} />}
      {confirmEl}
    </div>
  );
}
