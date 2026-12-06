import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useApi } from './api.js';
import { ROLE_NAMES, useAuth } from './auth.jsx';

// ---------- formatting ----------
const PHP = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
const PHP_WHOLE = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });
// Whole amounts read "₱650,000" as in the decks; centavos keep both digits ("₱1,343.75").
export const peso = centavos => ((centavos ?? 0) % 100 ? PHP : PHP_WHOLE).format((centavos ?? 0) / 100);
export const toCentavos = pesos => Math.round(Number(String(pesos).replace(/[₱,\s]/g, '')) * 100);
const DATE = new Intl.DateTimeFormat('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
const LONG = new Intl.DateTimeFormat('en-US', { month: 'long', day: '2-digit', year: 'numeric' });
const STAMP = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeStyle: 'short' });
export const date = d => (d ? DATE.format(new Date(d)) : '');
export const longDate = d => (d ? LONG.format(new Date(d)) : '');
export const stamp = (d = new Date()) => STAMP.format(new Date(d)).toUpperCase();
export const fullName = p => (p ? [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ') : '');
export const unitLabel = house => (house?.model ? `${house.model.name} ${house.code}` : '');
export const ageOf = b => (b ? Math.floor((Date.now() - new Date(b)) / 31_557_600_000) : '');

// ---------- buttons & text ----------
const BTN = { blue: 'bg-sev-blue', red: 'bg-red-600', grey: 'bg-gray-500', green: 'bg-green-700', navy: 'bg-sev-navy' };
export function Btn({ color = 'blue', className = '', ...props }) {
  return <button type="button" {...props}
    className={`${BTN[color]} text-white text-sm font-bold uppercase px-4 py-1.5 max-md:min-h-10 rounded shadow transition-[filter] hover:brightness-110 disabled:bg-gray-400 disabled:shadow-none disabled:hover:brightness-100 disabled:cursor-not-allowed ${className}`} />;
}
export const ListTitle = ({ children }) => (
  <h2 className="no-print mx-auto mt-6 mb-2 w-fit min-w-[min(20rem,100%)] text-center bg-sev-orange text-white font-bold text-[clamp(1.25rem,3.5vw,1.5rem)] uppercase px-8 py-1.5">{children}</h2>
);

// Printed lists, as on the decks' print slides: letterhead, the list's name and print time; the preparer signs at the end.
export function PrintHead({ title, note }) {
  const s = useApi('/content/settings').data?.settings ?? {};
  return (
    <header className="print-only print-head mb-4">
      <div className="flex items-center gap-3 border-b-2 border-sev-red pb-2">
        <img src={s.logo || '/img/logo.png'} alt="" className="size-14 object-contain" />
        <div className="leading-tight">
          <p className="text-xl font-bold text-sev-red">{s.systemName || 'SEVER’S REALTY'}</p>
          <p className="text-xs font-bold tracking-wide">DEVELOPMENT MANAGEMENT SYSTEM</p>
        </div>
        <p className="ml-auto text-right text-xs">{stamp()}</p>
      </div>
      <h1 className="mt-4 text-center text-lg font-bold uppercase tracking-wide">{title}</h1>
      {note && <p className="text-center text-xs">{note}</p>}
    </header>
  );
}
export function PreparedBy() {
  const { user } = useAuth();
  return (
    <div className="print-only prepared-by mt-12 ml-auto w-72 text-center text-sm">
      <p className="text-left font-bold">PREPARED BY:</p>
      <p className="mt-10 border-t border-black pt-1 font-bold uppercase">{fullName(user && { ...user, middleName: user.middleName?.length === 1 ? `${user.middleName}.` : user.middleName })}</p>
      <p className="text-xs">{ROLE_NAMES[user?.role]}</p>
    </div>
  );
}
export const ErrorText = ({ children }) => (children ? <p role="alert" className="text-red-600 font-semibold my-2">{children}</p> : null);
export const DemoBox = ({ text }) => (text ? (
  <div className="my-3 border-2 border-yellow-500 bg-yellow-50 p-3 text-sm whitespace-pre-wrap">
    <b>Demo mode – this email was not sent.</b>{'\n'}{text}
  </div>) : null);
export const Info = ({ label, children }) => (
  <div className="flex gap-2 py-0.5"><span className="font-bold min-w-44">{label}</span><span>{children}</span></div>
);
export const Field = ({ label, children, className = '' }) => (
  <label className={`flex flex-col gap-1 ${className}`}><span>{label}</span>{children}</label>
);
// Grey placeholder blocks shown while data loads, shaped like what is coming.
export const Skeleton = ({ className = '' }) => <div aria-hidden="true" className={`animate-pulse motion-reduce:animate-none rounded-sm bg-gray-300 ${className}`} />;
export const SkeletonLines = ({ lines = 3 }) => (
  <div role="status" aria-label="Loading" className="grid gap-3 p-4">
    {Array.from({ length: lines }, (_, i) => <Skeleton key={i} className={`h-4 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />)}
  </div>
);
export const SkeletonPage = () => (
  <div role="status" aria-label="Loading" className="grid gap-4 p-6">
    <Skeleton className="h-10 w-72 mx-auto" /><Skeleton className="h-9 w-full max-w-xl" /><Skeleton className="h-64 w-full" />
  </div>
);
// table: the Table below draws its own skeleton rows, so only errors show here.
export const Loading = ({ state, table }) => (state.loading ? !table && <SkeletonLines /> : <ErrorText>{state.error}</ErrorText>);

// Navy panel with a dark title tab, as on the public deck pages.
export const Panel = ({ title, children }) => (
  <section className="w-full bg-sev-navy text-white border border-black pb-6">
    <h2 className="mx-auto w-fit max-w-full sm:min-w-96 text-center bg-sev-navy-dark text-xl sm:text-2xl font-bold uppercase px-4 sm:px-8 py-3">{title}</h2>
    <div className="px-3 sm:px-6">{children}</div>
  </section>
);

// Addresses run long: smaller type keeps their boxes in line with the rest of the row, as on the decks. Pass to Fact's className.
export const ADDR = '[&_.fact-v]:text-sm [&_.fact-v]:leading-snug [&_.fact-v]:py-1.5';
// Label over a grey value box, as on the deck's forms and pop-ups.
export const Fact = ({ label, children, className = '' }) => (
  <div className={`min-w-0 ${className}`}><div className="font-bold text-sm break-words">{label}</div>
    <div className="fact-v bg-sev-field text-black text-center rounded-sm px-2 py-1 min-h-8 break-words">{children}</div></div>
);
// Buttons centered under a list, as on every deck list.
export const Actions = ({ children }) => <div className="sev-actions no-print flex flex-wrap justify-center gap-3 my-4">{children}</div>;

// Drawn icons, one 2px stroke family (24px grid).
const PATHS = {
  left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', down: 'M6 9l6 6 6-6', menu: 'M4 6h16M4 12h16M4 18h16', close: 'M6 6l12 12M18 6L6 18',
  person: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-7 8c0-3.5 3-6 7-6s7 2.5 7 6', arrowLeft: 'M19 12H5m6-6l-6 6 6 6', arrowRight: 'M5 12h14m-6-6l6 6-6 6',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zm10 3a3 3 0 100-6 3 3 0 000 6z',
  eyeOff: 'M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.5 0 10 7 10 7a17 17 0 01-3.2 4.1M6.6 6.6A17 17 0 002 12s3.5 7 10 7a9.7 9.7 0 005.4-1.6M9.9 9.9a3 3 0 004.2 4.2',
};
export const Icon = ({ name, className = 'size-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d={PATHS[name]} />
  </svg>
);

// A person's photo, sized as on the decks' forms; a drawn placeholder when none was uploaded.
export const Photo = ({ file, alt }) => file ? <img loading="lazy" decoding="async" src={`/api/applications/files/${file}`} alt={alt} className="w-full max-w-52 aspect-[10/7] object-cover mx-auto" />
  : <div role="img" aria-label="No photo" className="w-full max-w-52 aspect-[10/7] mx-auto grid place-items-center bg-sev-field text-gray-600"><Icon name="person" className="size-16" /></div>;

// The decks' "←BACK" button.
export const BackBtn = props => <Btn {...props} className="inline-flex items-center gap-1"><Icon name="arrowLeft" className="size-4" />Back</Btn>;

// One photo at a time with ‹ › arrows.
// Seeded room photos are named for the room ("/img/rooms/living-room-1.jpg" → "living room"); other photos get no label.
const roomOf = src => src.match(/\/rooms\/([a-z-]+?)(?:-\d+)?\.\w+$/)?.[1].replaceAll('-', ' ');
export function Carousel({ photos, alt }) {
  const [i, setI] = useState(0);
  const list = photos?.length ? photos : ['/img/logo.png'];
  const go = d => setI((i + d + list.length) % list.length);
  const arrow = 'shrink-0 text-gray-300 hover:text-white disabled:opacity-30';
  const room = roomOf(list[i]);
  return (
    <div>
      <div className="flex items-center gap-1">
        <button type="button" aria-label="Previous photo" disabled={list.length < 2} onClick={() => go(-1)} className={arrow}><Icon name="left" className="size-10" /></button>
        <div className="relative flex-1 min-w-0">
          <img src={list[i]} alt={`${alt}${room ? ` ${room}` : ''}, photo ${i + 1} of ${list.length}`} className="w-full aspect-[4/3] max-h-80 object-cover" />
          {room && <span className="absolute left-2 bottom-2 bg-black/65 text-white text-xs font-bold uppercase tracking-wide px-2 py-1">{room}</span>}
        </div>
        <button type="button" aria-label="Next photo" disabled={list.length < 2} onClick={() => go(1)} className={arrow}><Icon name="right" className="size-10" /></button>
      </div>
      {list.length > 1 && (
        <div className="flex justify-center gap-1.5 mt-2 overflow-x-auto px-11">
          {list.map((src, n) => (
            <button key={src} type="button" aria-label={`Show photo ${n + 1}${roomOf(src) ? `: ${roomOf(src)}` : ''}`} aria-current={n === i}
              onClick={() => setI(n)} className={`shrink-0 w-14 aspect-[4/3] outline-2 -outline-offset-2 ${n === i ? 'outline outline-sev-orange' : 'opacity-70 hover:opacity-100'}`}>
              <img loading="lazy" decoding="async" src={src} alt="" className="size-full object-cover" />
            </button>))}
        </div>)}
    </div>
  );
}

// ---------- search bar ----------
// fields: [{ value, label, kind: 'text' | 'date' | 'select', options? }]
export function SearchBar({ fields, onSearch }) {
  const [field, setField] = useState('');
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const f = fields.find(x => x.value === field);
  const submit = e => { e.preventDefault(); onSearch(field ? { field, q, from, to } : {}); };
  return (
    <form onSubmit={submit} className="sev-search no-print flex flex-wrap items-center gap-x-6 gap-y-3 my-6 pl-[4%]">
      <label className="flex items-center gap-x-6 font-bold">Search By:
        <select value={field} onChange={e => { setField(e.target.value); setQ(''); }}>
          <option value="">ALL</option>
          {fields.map(x => <option key={x.value} value={x.value}>{x.label}</option>)}
        </select></label>
      {f?.kind === 'date' && <>
        <label className="flex items-center gap-2 text-base font-bold max-md:col-start-1">From:<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label className="flex items-center gap-2 text-base font-bold">To:<input type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
      </>}
      {f?.kind === 'select' && (
        <select aria-label={f.label} value={q} onChange={e => setQ(e.target.value)}>
          <option value="">ALL</option>
          {f.options.map(o => <option key={o} value={o}>{o.toUpperCase()}</option>)}
        </select>)}
      {f && !f.kind && <input aria-label={f.label} value={q} onChange={e => setQ(e.target.value)} className="w-56" />}
      <Btn type="submit">Search</Btn>
    </form>
  );
}

// ---------- table ----------
// cols: [{ key, label, render?(row), noPrint? }]. Phones get one card per row (sev-table in index.css).
// Caps a scrolling box so its page, or its pop-up, fits the screen: the box scrolls instead (never below 240px).
// ownSection: size for the box's own <section> only, for a page that goes on below it.
export function useFitScreen(ref, { active = true, before, ownSection } = {}) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    const fit = () => {
      before?.(el);
      const dlg = el.closest('dialog'), page = el.closest('.page-scroll'), section = ownSection && el.closest('section');
      el.style.maxHeight = '';
      // Phones scroll the page itself; a box inside a box is too small to use there.
      if (window.innerWidth < 768) return;
      let used, room;
      if (dlg) {
        used = dlg.firstChild.offsetHeight + (el.parentElement.closest('.sev-scroll')?.scrollHeight ?? 0);
        room = Math.floor(window.innerHeight * 0.92) - 1;
      } else if (page) {
        used = section ? section.getBoundingClientRect().bottom - page.getBoundingClientRect().top + page.scrollTop : page.scrollHeight;
        room = page.clientHeight;
      } else [used, room] = [document.documentElement.scrollHeight, window.innerHeight];
      el.style.maxHeight = `${Math.max(240, room - (used - el.offsetHeight))}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener('resize', fit);
    return () => { ro.disconnect(); window.removeEventListener('resize', fit); };
  });
}

export function Table({ cols, rows, onRow, selected, empty = 'NO RECORDS FOUND!' }) {
  const hide = c => (c.noPrint ? 'no-print' : '');
  const box = useRef(null);
  // A list too wide for its space (one line per cell) turns into cards; it turns back once there is room.
  useFitScreen(box, { before: el => {
    const t = el.firstChild;
    t.classList.remove('stacked'); t.classList.toggle('stacked', t.scrollWidth > el.clientWidth + 1);
    el.style.setProperty('--head', `${t.tHead.offsetHeight}px`); // the scrollbar starts under the header row
  } });
  return (
    // Long lists scroll inside their own box with the column names held at the top.
    <div ref={box} className="sev-scroll overflow-auto print:overflow-visible">
      <table className="sev-table w-full border-collapse">
        <thead>
          <tr>{cols.map(c => <th key={c.key ?? c.label} className={`sticky top-0 z-[1] bg-sev-table text-white uppercase font-bold whitespace-nowrap border border-white ${hide(c)}`}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows?.length ? rows.map((r, i) => (
            <tr key={r._id ?? i} onClick={onRow && (() => onRow(r))}
              className={`bg-white hover:bg-sev-row ${onRow ? 'cursor-pointer' : ''} ${selected && selected === r._id ? '!bg-sky-200' : ''}`}>
              {cols.map(c => <td key={c.key ?? c.label} data-label={c.label} className={`text-center whitespace-nowrap border border-gray-300 ${hide(c)}`}><span>{c.render ? c.render(r) : r[c.key]}</span></td>)}
            </tr>
          )) : rows ? <tr><td colSpan={cols.length} className="text-center font-bold text-red-600 py-6">{empty}</td></tr>
            : Array.from({ length: 5 }, (_, i) => <tr key={i} aria-hidden="true" className="bg-white">{cols.map(c => <td key={c.key ?? c.label} className={`border border-gray-300 ${hide(c)}`}><Skeleton className="h-4 my-1" /></td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

export const StatusText = ({ s }) => {
  const color = { Resolved: 'text-green-700', Approved: 'text-green-700', Completed: 'text-green-700', PAID: 'text-green-700',
    Cancelled: 'text-red-600', CANCELLED: 'text-red-600', Inactive: 'text-red-600', 'For Payment': 'text-sev-blue', RELEASED: 'text-green-700' }[s];
  return <span className={`font-semibold ${color ?? ''}`}>{s}</span>;
};

// ---------- dialogs ----------
export function Modal({ open, onClose, title, children, wide, narrow, dark }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    // React passes a nested dialog's close up to this one; only react to our own.
    // Only the body scrolls, so the title bar and its scrollbar never overlap.
    <dialog ref={ref} onClose={e => e.target === ref.current && onClose?.()} className={`m-auto rounded p-0 max-h-[92dvh] max-w-[calc(100vw-1rem)] open:flex open:flex-col overflow-hidden print:max-h-none print:overflow-visible ${wide ? 'w-[min(1000px,95vw)] max-md:m-0 max-md:w-full max-md:max-w-full max-md:h-dvh max-md:max-h-dvh max-md:rounded-none' : narrow ? 'w-[min(400px,95vw)]' : 'w-[min(560px,95vw)]'}`}>
      {open && <>
        <div className="shrink-0 flex items-center bg-sev-table text-white">
          <h3 className="flex-1 text-center font-bold uppercase py-2 pl-8">{title}</h3>
          <button type="button" aria-label="Close" onClick={onClose} className="no-print px-3 py-2 hover:bg-white/15"><Icon name="close" /></button>
        </div>
        <div className={`sev-scroll min-h-0 overflow-y-auto print:overflow-visible p-3 sm:p-5 ${dark ? 'bg-sev-navy text-white' : 'bg-gray-200'}`}>{children}</div>
      </>}
    </dialog>
  );
}

// const [confirmEl, ask] = useConfirm();  if (await ask('Are you sure…?')) …
export function useConfirm() {
  const [state, setState] = useState(null);
  const ask = text => new Promise(resolve => setState({ text, resolve }));
  const done = v => { state.resolve(v); setState(null); };
  const el = (
    <Modal open={!!state} onClose={() => state && done(false)} title="Sever's says">
      <p className="mb-4">{state?.text}</p>
      <div className="flex gap-3 justify-end">
        <Btn onClick={() => done(true)}>Yes</Btn>
        <Btn color="grey" onClick={() => done(false)}>No</Btn>
      </div>
    </Modal>
  );
  return [el, ask];
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="no-print flex flex-wrap gap-1 border-b-2 border-sev-red my-3">
      {tabs.map(t => (
        <button key={t} type="button" onClick={() => onChange(t)}
          className={`px-3 py-1.5 text-sm font-bold uppercase ${active === t ? 'bg-sev-red text-white' : 'bg-gray-200'}`}>{t}</button>
      ))}
    </div>
  );
}

// ---------- receipt ----------
// Installment numbers as runs: [1,2,3,5,7,8] → "1–3, 5, 7–8". A full payment would otherwise list hundreds.
export const runs = ns => ns.reduce((r, n) => (r.at(-1)?.[1] === n - 1 ? (r.at(-1)[1] = n) : r.push([n, n]), r), [])
  .map(([a, b]) => (a === b ? a : `${a}–${b}`)).join(', ');

export function Receipt({ payment }) {
  const p = payment;
  return (
    <div className="max-w-md mx-auto border-2 border-black p-5 font-mono text-sm bg-white">
      <div className="text-center font-bold">SEVER'S REALTY</div>
      <div className="text-center font-bold text-lg mb-2">OFFICIAL RECEIPT</div>
      <Info label="Receipt No.">{p.receiptNo}</Info>
      <Info label="Transaction ID">{p.trxId}</Info>
      <Info label="Date of Payment:">{longDate(p.createdAt)}</Info>
      <Info label="Name:">{fullName(p.client)}</Info>
      {p.application?.appId && <Info label="Application ID:">{p.application.appId}</Info>}
      {p.owner?.ownerId && <Info label="Owner ID:">{p.owner.ownerId}</Info>}
      {p.owner?.house && <Info label="Unit:">{unitLabel(p.owner.house)}</Info>}
      <div className="border-t border-dashed border-black my-2" />
      <Info label="Payment For:">{p.type}{p.installments?.length ? ` (installment${p.installments.length > 1 ? 's' : ''} ${runs(p.installments)})` : ''}</Info>
      <Info label="Amount:">{peso(p.amount)}</Info>
      {p.penalty > 0 && <Info label="Penalty:">{peso(p.penalty)}</Info>}
      <Info label="Amount Paid:">{peso(p.amount + p.penalty)}</Info>
      <Info label="Cash Received:">{peso(p.received)}</Info>
      <Info label="Change:">{peso(p.change)}</Info>
      <Info label="Method:">{p.method}</Info>
      <div className="border-t border-dashed border-black my-2" />
      <Info label="Received By:">{fullName(p.receivedBy)}</Info>
    </div>
  );
}

// Money input in pesos; reports centavos.
export function PesoInput({ value, onChange, ...props }) {
  return <input type="number" min="0" step="0.01" value={value} onChange={e => onChange(e.target.value)} {...props} />;
}
