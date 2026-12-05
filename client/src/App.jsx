import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, STAFF } from './auth.jsx';
import { api, useApi } from './api.js';
import { MENUS } from './menus.js';
import { Icon, Btn, useConfirm } from './ui.jsx';
import Units from './pages/public/Units.jsx';
import UnitDetails from './pages/public/UnitDetails.jsx';
import Guide from './pages/public/Guide.jsx';
import { Contact, About } from './pages/public/ContactAbout.jsx';
import Login from './pages/public/Login.jsx';
import Welcome from './pages/Welcome.jsx';
import Account from './pages/Account.jsx';
import ReceiptPage from './pages/ReceiptPage.jsx';
import Applications from './pages/staff/Applications.jsx';
import AddApplication from './pages/staff/AddApplication.jsx';
import Assume from './pages/staff/Assume.jsx';
import Owners from './pages/staff/Owners.jsx';
import { Dues, Records } from './pages/staff/Payments.jsx';
import LandTitle from './pages/staff/LandTitle.jsx';
import UnitsAdmin from './pages/staff/UnitsAdmin.jsx';
import News from './pages/staff/News.jsx';
import Requests from './pages/staff/Requests.jsx';
import { SystemSettings, Users } from './pages/staff/Settings.jsx';
import MyApplications from './pages/client/MyApplications.jsx';
import MyHome from './pages/client/MyHome.jsx';

function Header({ system }) {
  const s = useApi('/content/settings').data?.settings ?? {};
  return (
    <header className="bg-sev-red text-white grid grid-cols-[3.5rem_1fr_3.5rem] sm:grid-cols-[6rem_1fr_6rem] items-center gap-2 px-3 py-2 sm:min-h-24" style={s.headerColor ? { backgroundColor: s.headerColor } : undefined}>
      <Link to="/" aria-label="Home"><img src={s.logo || '/img/logo.png'} alt="System logo" className="size-14 sm:size-20 object-contain" /></Link>
      <div className="text-center font-bold leading-tight">
        <div className="text-[clamp(1.5rem,3.2vw,2.6rem)] tracking-wide">{s.systemName || 'SEVER’S REALTY'}</div>
        {system && <div className="text-[clamp(1rem,2.4vw,2rem)]">DEVELOPMENT MANAGEMENT SYSTEM</div>}
      </div>
    </header>
  );
}

// Public home: the units, filling the screen; /login and /forgot open the login pop-up over it. The guide has its own page.
function Landing({ login }) {
  return <><Units />{login && <Login />}</>;
}

// The page is always the screen's height: header and menu stay, only the content below them scrolls (.page-scroll).
function PublicChrome() {
  return (
    <div className="h-dvh flex flex-col print:block print:h-auto">
      <Header />
      <div className="no-print flex flex-col items-end gap-2 px-6 py-3 font-bold">
        <div className="flex flex-wrap justify-end gap-x-6 sm:gap-x-10 gap-y-1 text-base sm:text-xl">
          <NavLink to="/guide" className="hover:underline underline-offset-4">APPLICATION GUIDE</NavLink>
          <NavLink to="/contact" className="hover:underline underline-offset-4">CONTACT US</NavLink>
          <NavLink to="/about" className="hover:underline underline-offset-4">ABOUT US</NavLink>
        </div>
        <Link to="/login" className="rounded focus-visible:outline-2"><span className="inline-block bg-sev-blue text-white text-sm uppercase px-6 py-1.5 rounded shadow hover:brightness-110">Login</span></Link>
      </div>
      <div className="page-scroll sev-scroll flex-1 min-h-0 overflow-y-auto print:overflow-visible">
        <main className="box-content mx-auto max-w-[90rem] px-[2.5%] pb-12"><Outlet /></main>
      </div>
    </div>
  );
}

function AppChrome({ user }) {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [confirmEl, ask] = useConfirm();
  const { pathname } = useLocation();
  const item = ({ isActive }) => `block px-3 py-1.5 rounded-sm text-left whitespace-nowrap ${isActive ? 'bg-[#595959] text-white' : 'hover:bg-black/10'}`;
  const logout = async () => {
    if (!await ask('Are you sure you want to logout?')) return;
    await api('/auth/logout', { method: 'POST' });
    setUser(null);
    navigate('/');
  };
  return (
    <div className="h-dvh flex flex-col print:block print:h-auto">
      <div className="no-print"><Header system /></div>
      <nav className="no-print bg-sev-menu flex flex-wrap gap-x-2 px-3 text-[clamp(0.8rem,1.35vw,1.1rem)]" aria-label="Main menu">
        {MENUS[user.role].map(([label, to]) => (typeof to === 'string'
          ? <NavLink key={to} to={to} className={item}>{label}</NavLink>
          : <div key={label} className="relative group">
            <button type="button" aria-haspopup="true" className={item({ isActive: to.some(([, p]) => pathname.startsWith(p)) })}><span className="inline-flex items-center gap-1">{label}<Icon name="down" className="size-4" /></span></button>
            <div className="hidden group-hover:flex group-focus-within:flex flex-col absolute z-30 bg-sev-menu shadow min-w-44">
              {to.map(([l, p]) => <NavLink key={p} to={p} className={item}>{l.toUpperCase()}</NavLink>)}
            </div>
          </div>))}
      </nav>
      <div className="no-print flex flex-col items-end gap-1.5 px-6 pt-2">
        <span className="font-bold text-lg">Welcome, {user.firstName}!</span>
        <Btn color="red" className="min-w-28" onClick={logout}>Logout</Btn>
      </div>
      <div className="page-scroll sev-scroll flex-1 min-h-0 overflow-y-auto print:overflow-visible">
      <main className="box-content mx-auto max-w-[90rem] px-[2.5%] pb-12">
        {user.mustChangePassword && (
          <p className="no-print bg-yellow-100 border border-yellow-500 p-2 my-2">You are using a temporary password. <Link className="underline font-bold" to="/account?change=1">Change it now</Link>.</p>
        )}
        <Outlet />
      </main>
      </div>
      {confirmEl}
    </div>
  );
}

function Shell() {
  const { user } = useAuth();
  if (user === undefined) return <p className="p-6">Loading…</p>;
  return user ? <AppChrome user={user} /> : <PublicChrome />;
}

// Only these roles may open the routes inside.
function Gate({ roles }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/home" replace />;
  return <Outlet />;
}

const MONEY = ['it_admin', 'admin_manager', 'accounting'];

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={user ? <Navigate to="/home" replace /> : <Landing />} />
        <Route path="units/:id" element={<UnitDetails />} />
        <Route path="guide" element={<Guide />} />
        <Route path="contact" element={<Contact />} />
        <Route path="about" element={<About />} />
        <Route path="login" element={user ? <Navigate to="/home" replace /> : <Landing login />} />
        <Route path="forgot" element={<Landing login />} />

        <Route element={<Gate />}>
          <Route path="home" element={<Welcome />} />
          <Route path="account" element={<Account />} />
          <Route path="news" element={<News />} />
          <Route path="requests" element={<Requests />} />
          <Route path="home-units" element={['it_admin', 'admin_manager'].includes(user?.role) ? <UnitsAdmin /> : <Units />} />
          <Route path="home-units/:id" element={<UnitDetails />} />
          <Route path="receipt/:trxId" element={<ReceiptPage />} />
        </Route>
        <Route element={<Gate roles={STAFF} />}>
          <Route path="applications" element={<Applications />} />
          <Route path="owners" element={<Owners />} />
        </Route>
        <Route element={<Gate roles={['liaison']} />}>
          <Route path="applications-new" element={<AddApplication />} />
          <Route path="assume" element={<Assume />} />
          <Route path="land-title" element={<LandTitle />} />
        </Route>
        <Route element={<Gate roles={MONEY} />}>
          <Route path="payments" element={<Navigate to="/payments/due" replace />} />
          <Route path="payments/due" element={<Dues />} />
          <Route path="payments/records" element={<Records />} />
        </Route>
        <Route element={<Gate roles={['it_admin']} />}>
          <Route path="settings" element={<Navigate to="/settings/system" replace />} />
          <Route path="settings/system" element={<SystemSettings />} />
          <Route path="settings/users" element={<Users />} />
        </Route>
        <Route element={<Gate roles={['client']} />}>
          <Route path="my-applications" element={<MyApplications />} />
          <Route path="my-home" element={<MyHome />} />
          <Route path="my-payments" element={<Navigate to="/my-payments/due" replace />} />
          <Route path="my-payments/due" element={<Dues />} />
          <Route path="my-payments/records" element={<Records />} />
        </Route>
        <Route path="*" element={<p className="p-6 font-bold">Page not found.</p>} />
      </Route>
    </Routes>
  );
}
