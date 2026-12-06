import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Icon, Btn, DemoBox, ErrorText, Field, Modal } from '../../ui.jsx';

// The deck's login pop-up; "Forgot password" swaps the form inside the same pop-up.
export default function Login() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const forgot = useLocation().pathname === '/forgot';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [result, setResult] = useState(null);
  const [err, setErr] = useState('');
  const go = path => { setErr(''); setResult(null); navigate(path); };
  const submit = async e => {
    e.preventDefault();
    setErr('');
    try {
      if (forgot) return setResult(await api('/auth/forgot', { method: 'POST', body: { email } }));
      const { user } = await api('/auth/login', { method: 'POST', body: { email, password } });
      setUser(user);
      navigate(user.mustChangePassword ? '/account?change=1' : '/home');
    } catch (x) { setErr(x.message); }
  };
  return (
    <Modal open dark narrow onClose={() => go('/')} title="Severs Realty Login">
      <form onSubmit={submit} className="grid gap-4 [&_input]:text-black [&_p[role=alert]]:text-red-300">
        <Field label={forgot ? 'Enter your Email Address:' : 'Email Address:'}>
          <input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} />
        </Field>
        {!forgot && <Field label="Password:">
          <span className="flex bg-white rounded">
            <input type={show ? 'text' : 'password'} autoComplete="current-password" required value={password}
              onChange={e => setPassword(e.target.value)} className="flex-1 border-0" />
            <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)} className="text-black px-2 max-md:px-3"><Icon name={show ? 'eyeOff' : 'eye'} /></button>
          </span>
        </Field>}
        {!forgot && <button type="button" onClick={() => go('/forgot')} className="text-sky-300 underline text-sm text-left w-fit max-md:py-2.5 max-md:-my-1">Forgot password</button>}
        <ErrorText>{err}</ErrorText>
        {result && <p className="text-green-300 font-semibold">{result.message}</p>}
        <div className="text-black"><DemoBox text={result?.demo} /></div>
        {forgot ? <>
          <Btn type="submit" className="w-full">Send</Btn>
          <Btn className="w-full" onClick={() => go('/login')}>Login</Btn>
        </> : <>
          <Btn type="submit" className="w-full">Login</Btn>
          <Btn className="w-full" onClick={() => go('/')}>Cancel</Btn>
        </>}
      </form>
    </Modal>
  );
}
