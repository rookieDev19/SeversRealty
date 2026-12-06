import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, STAFF } from './auth.jsx';
import { api, useApi } from './api.js';
import { MENUS } from './menus.js';
import { Icon, Btn, SkeletonPage, useConfirm } from './ui.jsx';
import Units from './pages/public/Units.jsx';
import Guide from './pages/public/Guide.jsx';
import Login from './pages/public/Login.jsx';

// The landing page loads with the app; every other page downloads the first time it is opened.
const page = (load, name = 'default') => lazy(() => load().then(m => ({ default: m[name] })));
const UnitDetails = page(() => import('./pages/public/UnitDetails.jsx'));
const Contact = page(() => import('./pages/public/ContactAbout.jsx'), 'Contact');
const About = page(() => import('./pages/public/ContactAbout.jsx'), 'About');
const Welcome = page(() => import('./pages/Welcome.jsx'));
const Account = page(() => import('./pages/Account.jsx'));
const ReceiptPage = page(() => import('./pages/ReceiptPage.jsx'));
const Applications = page(() => import('./pages/staff/Applications.jsx'));
const AddApplication = page(() => import('./pages/staff/AddApplication.jsx'));
const Assume = page(() => import('./pages/staff/Assume.jsx'));
const Owners = page(() => import('./pages/staff/Owners.jsx'));
const Dues = page(() => import('./pages/staff/Payments.jsx'), 'Dues');
const Records = page(() => import('./pages/staff/Payments.jsx'), 'Records');
const LandTitle = page(() => import('./pages/staff/LandTitle.jsx'));
const UnitsAdmin = page(() => import('./pages/staff/UnitsAdmin.jsx'));
const News = page(() => import('./pages/staff/News.jsx'));
const Requests = page(() => import('./pages/staff/Requests.jsx'));
const SystemSettings = page(() => import('./pages/staff/Settings.jsx'), 'SystemSettings');
const Users = page(() => import('./pages/staff/Settings.jsx'), 'Users');
const MyApplications = page(() => import('./pages/client/MyApplications.jsx'));
const MyHome = page(() => import('./pages/client/MyHome.jsx'));

function Header({ system }) {
  const s = useApi('/content/settings').data?.settings ?? {};
  return (
    <header className="bg-sev-red text-white grid grid-cols-[2.75rem_1fr_2.75rem] sm:grid-cols-[6rem_1fr_6rem] items-center gap-2 px-2 sm:px-3 py-1.5 sm:py-2 sm:min-h-24" style={s.headerColor ? { backgroundColor: s.headerColor } : undefined}>
      <Link to="/" aria-label="Home"><img src={s.logo || '/img/logo.png'} alt="System logo" className="size-11 sm:size-20 object-contain" /></Link>
      <div className="text-center font-bold leading-tight">
        <div className="text-[clamp(1.25rem,3.2vw,2.6rem)] tracking-wide">{s.systemName || 'SEVER’S REALTY'}</div>
        {system && <div className="text-[clamp(0.75rem,2.4vw,2rem)]">DEVELOPMENT MANAGEMENT SYSTEM</div>}
      </div>
    </header>
  );
}

// Public home: units, then the application guide below; /login and /forgot open the login pop-up over it.
function Landing({ login }) {
  return <div className="grid gap-8"><Units /><Guide />{login && <Login />}</div>;
}

// The page is always the screen's height: header and menu stay, only the content below them scrolls (.page-scroll).
function PublicChrome() {
  return (
    <div className="h-dvh flex flex-col print:block print:h-auto">
      <Header />
      <div className="no-print flex max-sm:flex-row max-sm:items-center max-sm:justify-end flex-col items-end gap-x-4 gap-y-2 px-3 sm:px-6 py-2 sm:py-3 font-bold">
        <div className="flex gap-4 sm:gap-10 text-sm sm:text-xl">
          <NavLink to="/contact" className="hover:underline underline-offset-4 max-md:py-2.5 max-md:-my-2.5">CONTACT US</NavLink>
          <NavLink to="/about" className="hover:underline underline-offset-4 max-md:py-2.5 max-md:-my-2.5">ABOUT US</NavLink>
        </div>
        <Link to="/login" className="rounded focus-visible:outline-2"><span className="inline-block bg-sev-blue text-white text-sm uppercase px-6 py-1.5 max-md:py-2.5 rounded shadow hover:brightness-110">Login</span></Link>
      </div>
      <div className="page-scroll sev-scroll flex-1 min-h-0 overflow-y-auto print:overflow-visible">
        <main className="box-content mx-auto max-w-[90rem] px-[2.5%] pb-12"><Suspense fallback={<SkeletonPage />}><Outlet /></Suspense></main>
      </div>
    </div>
  );
}

function AppChrome({ user }) {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [confirmEl, ask] = useConfirm();
  const { pathname } = useLocation();
  // Phones: the menu is a drawer from the left; it closes on a page change, a tap outside it, or Esc.
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  // Swipe left on the drawer to close it; it follows the finger and snaps back on a short or vertical swipe.
  const touch = useRef(null);
  const [drag, setDrag] = useState(0);
  const swipe = {
    onTouchStart: e => { if (open) touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; },
    onTouchMove: e => {
      if (!touch.current) return;
      const dx = e.touches[0].clientX - touch.current.x, dy = e.touches[0].clientY - touch.current.y;
      setDrag(Math.abs(dx) > Math.abs(dy) ? Math.min(0, dx) : 0);
    },
    onTouchEnd: () => { if (drag < -60) setOpen(false); setDrag(0); touch.current = null; },
  };
  useEffect(() => {
    if (!open) return;
    const esc = e => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);
  const item = ({ isActive }) => `block px-3 py-1.5 max-md:py-2.5 rounded-sm text-left whitespace-nowrap ${isActive ? 'bg-[#595959] text-white' : 'hover:bg-black/10'}`;
  const logout = async () => {
    if (!await ask('Are you sure you want to logout?')) return;
    await api('/auth/logout', { method: 'POST' });
    setUser(null);
    navigate('/');
  };
  return (
    <div className="h-dvh flex flex-col print:block print:h-auto">
      <div className="no-print"><Header system /></div>
      {open && <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="md:hidden fixed inset-0 z-40 bg-black/50" />}
      <div className="no-print md:hidden flex items-center gap-3 bg-sev-menu px-3 py-1.5">
        <button type="button" aria-expanded={open} aria-controls="main-menu" onClick={() => setOpen(!open)} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-sm font-bold hover:bg-black/10">
          <Icon name="menu" />Menu
        </button>
        <span className="ml-auto min-w-0 text-sm font-bold truncate">Welcome, {user.firstName}!</span>
        <Btn color="red" className="shrink-0" onClick={logout}>Logout</Btn>
      </div>
      <nav id="main-menu" {...swipe} style={drag ? { translate: `${drag}px`, transition: 'none' } : undefined} className={`no-print bg-sev-menu px-3 text-[clamp(0.8rem,1.35vw,1.1rem)] md:flex md:flex-wrap md:gap-x-2 max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 max-md:w-[min(80vw,18rem)] max-md:flex max-md:flex-col max-md:pb-6 max-md:text-base max-md:overflow-y-auto max-md:shadow-2xl max-md:transition-[translate,visibility] max-md:duration-200 motion-reduce:transition-none ${open ? '' : 'max-md:-translate-x-full max-md:invisible'}`} aria-label="Main menu">
        <div className="md:hidden sticky top-0 -mx-3 mb-1 flex items-center gap-2 bg-sev-red text-white px-3 py-3">
          <span className="flex-1 font-bold truncate">{user.firstName} {user.lastName}</span>
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="p-1 rounded-sm hover:bg-white/15"><Icon name="close" /></button>
        </div>
        {MENUS[user.role].map(([label, to]) => (typeof to === 'string'
          ? <NavLink key={to} to={to} className={item}>{label}</NavLink>
          : <div key={label} className="relative group">
            <button type="button" aria-haspopup="true" className={item({ isActive: to.some(([, p]) => pathname.startsWith(p)) })}><span className="inline-flex items-center gap-1">{label}<Icon name="down" className="size-4" /></span></button>
            <div className="max-md:flex max-md:pl-4 hidden md:group-hover:flex md:group-focus-within:flex flex-col md:absolute z-30 bg-sev-menu md:shadow min-w-44">
              {to.map(([l, p]) => <NavLink key={p} to={p} className={item}>{l.toUpperCase()}</NavLink>)}
            </div>
          </div>))}
      </nav>
      <div className="no-print max-md:hidden flex flex-col items-end gap-1.5 px-6 pt-2">
        <span className="font-bold text-lg">Welcome, {user.firstName}!</span>
        <Btn color="red" className="min-w-28" onClick={logout}>Logout</Btn>
      </div>
      <div className="page-scroll sev-scroll flex-1 min-h-0 overflow-y-auto print:overflow-visible">
      <main className="box-content mx-auto max-w-[90rem] px-[2.5%] pb-12">
        {user.mustChangePassword && (
          <p className="no-print bg-yellow-100 border border-yellow-500 p-2 my-2">You are using a temporary password. <Link className="underline font-bold" to="/account?change=1">Change it now</Link>.</p>
        )}
        <Suspense fallback={<SkeletonPage />}><Outlet /></Suspense>
      </main>
      </div>
      {confirmEl}
    </div>
  );
}

function Shell() {
  const { user } = useAuth();
  if (user === undefined) return <SkeletonPage />;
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
