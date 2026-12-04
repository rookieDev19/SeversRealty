import { Link } from 'react-router-dom';
import { useApi } from '../../api.js';
import { Panel } from '../../ui.jsx';

export default function Guide() {
  const guide = useApi('/content/settings').data?.settings?.guide;
  // IT Admin can replace the guide text in System Settings; the deck's guide is the default.
  if (guide) return <Panel title="Application Guide"><p className="py-4 text-lg whitespace-pre-wrap">{guide}</p></Panel>;
  return (
    <Panel title="Application Guide">
      <div className="grid md:grid-cols-2 gap-10 py-4 text-lg">
        <div>
          <h3 className="font-bold text-xl mb-3">Application Process:</h3>
          <ol className="list-decimal pl-6 space-y-2 font-semibold">
            <li>Browse to <Link to="/" className="text-sky-300">HOME/UNITS</Link>, view the desired House, and click <span className="text-sky-300">CONTACT NOW</span> button.</li>
            <li>Use any of the contact info that are displayed, to contact a Liaison.</li>
            <li>After Contacting and discussing more info, Liaison will make you fill-up an application form.</li>
            <li>Liaison will Submit your application and the system will auto generate an account for you.</li>
            <li>Pay Reservation Fee to cashier.</li>
            <li>Get your login credentials and login to the severs site to monitor your application.</li>
          </ol>
        </div>
        <div>
          <h3 className="font-bold text-xl mb-3">Requirements:</h3>
          <ul className="list-disc pl-6 space-y-1">
            <li>Valid Government-issued ID</li>
            <li>Certificate of Employment</li>
            <li>3 Months of Pay slip</li>
            <li>Birth Certificate</li>
            <li>Marriage Certificate (if married)</li>
            <li>Proof of Billing</li>
          </ul>
        </div>
      </div>
    </Panel>
  );
}
