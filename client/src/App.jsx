import { Link, NavLink, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuth, STAFF } from './auth.jsx';
import { api } from './api.js';
import { MENUS } from './menus.js';
import { Btn, useConfirm } from './ui.jsx';
import Units from './pages/public/Units.jsx';
import UnitDetails from './pages/public/UnitDetails.jsx';
import Guide from './pages/public/Guide.jsx';
import { Contact, About } from './pages/public/ContactAbout.jsx';
import Login from './pages/public/Login.jsx';
import Forgot from './pages/public/Forgot.jsx';
import Welcome from './pages/Welcome.jsx';
import Account from './pages/Account.jsx';
import ReceiptPage from './pages/ReceiptPage.jsx';
import Applications from './pages/staff/Applications.jsx';
import ApplicationView from './pages/staff/ApplicationView.jsx';
import AddApplication from './pages/staff/AddApplication.jsx';
import Assume from './pages/staff/Assume.jsx';
import Owners from './pages/staff/Owners.jsx';
import OwnerView from './pages/staff/OwnerView.jsx';
import Payments from './pages/staff/Payments.jsx';
import LandTitle from './pages/staff/LandTitle.jsx';
import UnitsAdmin from './pages/staff/UnitsAdmin.jsx';
import News from './pages/staff/News.jsx';
import Requests from './pages/staff/Requests.jsx';
import Settings from './pages/staff/Settings.jsx';
import MyApplications from './pages/client/MyApplications.jsx';
import MyHome from './pages/client/MyHome.jsx';
import MyPayments from './pages/client/MyPayments.jsx';

function Header({ system }) {
  return (
    <header className="bg-sev-red text-white flex items-center gap-4 px-4 py-2">
      <Link to="/" aria-label="Sever's Realty home"><img src="/img/logo.png" alt="Sever's Realty logo" className="h-16 w-16 object-contain" /></Link>
      <div className="flex-1 text-center pr-20">
        <div className="text-3xl font-bold tracking-wide">SEVER’S REALTY</div>
        {system && <div className="text-xl font-bold">DEVELOPMENT MANAGEMENT SYSTEM</div>}
      </div>
    </header>
  );
}

function PublicChrome() {
  return (
    <>
      <Header />
      <div className="no-print flex justify-end items-center gap-6 px-6 py-3 font-bold">
        <NavLink to="/" end>AVAILABLE HOME UNITS</NavLink>
        <NavLink to="/guide">APPLICATION GUIDE</NavLink>
        <NavLink to="/contact">CONTACT US</NavLink>
        <NavLink to="/about">ABOUT US</NavLink>
        <Link to="/login"><Btn>Login</Btn></Link>
      </div>
      <main className="px-6 pb-10"><Outlet /></main>
    </>
  );
}

function AppChrome({ user }) {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [confirmEl, ask] = useConfirm();
  const logout = async () => {
    if (!await ask('Are you sure you want to logout?')) return;
    await api('/auth/logout', { method: 'POST' });
    setUser(null);
    navigate('/');
  };
  return (
    <>
      <div className="no-print"><Header system /></div>
      <nav className="no-print bg-sev-menu flex flex-wrap gap-1 px-2 py-1" aria-label="Main menu">
        {MENUS[user.role].map(([label, to]) => (
          <NavLink key={to} to={to} className={({ isActive }) => `px-3 py-1 rounded ${isActive ? 'bg-gray-600 text-white' : 'hover:bg-gray-400'}`}>{label}</NavLink>
        ))}
      </nav>
      <div className="no-print flex flex-col items-end gap-1 px-6 pt-2">
        <span className="font-bold">Welcome, {user.firstName}!</span>
        <Btn color="red" onClick={logout}>Logout</Btn>
      </div>
      <main className="px-6 pb-10">
        {user.mustChangePassword && (
          <p className="no-print bg-yellow-100 border border-yellow-500 p-2 my-2">You are using a temporary password. <Link className="underline font-bold" to="/account?change=1">Change it now</Link>.</p>
        )}
        <Outlet />
      </main>
      {confirmEl}
    </>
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
        <Route index element={user ? <Navigate to="/home" replace /> : <Units />} />
        <Route path="units/:id" element={<UnitDetails />} />
        <Route path="guide" element={<Guide />} />
        <Route path="contact" element={<Contact />} />
        <Route path="about" element={<About />} />
        <Route path="login" element={user ? <Navigate to="/home" replace /> : <Login />} />
        <Route path="forgot" element={<Forgot />} />

        <Route element={<Gate />}>
          <Route path="home" element={<Welcome />} />
          <Route path="account" element={<Account />} />
          <Route path="news" element={<News />} />
          <Route path="requests" element={<Requests />} />
          <Route path="home-units" element={user?.role === 'client' ? <Units /> : <UnitsAdmin />} />
          <Route path="home-units/:id" element={<UnitDetails />} />
          <Route path="receipt/:trxId" element={<ReceiptPage />} />
        </Route>
        <Route element={<Gate roles={STAFF} />}>
          <Route path="applications" element={<Applications />} />
          <Route path="applications/:id" element={<ApplicationView />} />
          <Route path="owners" element={<Owners />} />
          <Route path="owners/:id" element={<OwnerView />} />
        </Route>
        <Route element={<Gate roles={['liaison']} />}>
          <Route path="applications-new" element={<AddApplication />} />
          <Route path="assume" element={<Assume />} />
          <Route path="land-title" element={<LandTitle />} />
        </Route>
        <Route element={<Gate roles={MONEY} />}>
          <Route path="payments" element={<Payments />} />
        </Route>
        <Route element={<Gate roles={['it_admin']} />}>
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route element={<Gate roles={['client']} />}>
          <Route path="my-applications" element={<MyApplications />} />
          <Route path="my-applications/:id" element={<ApplicationView />} />
          <Route path="my-home" element={<MyHome />} />
          <Route path="my-home/:id" element={<OwnerView />} />
          <Route path="my-payments" element={<MyPayments />} />
        </Route>
        <Route path="*" element={<p className="p-6 font-bold">Page not found.</p>} />
      </Route>
    </Routes>
  );
}
