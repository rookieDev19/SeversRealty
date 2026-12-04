import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Btn, ErrorText, Field } from '../../ui.jsx';

export default function Login() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const submit = async e => {
    e.preventDefault();
    setErr('');
    try {
      const { user } = await api('/auth/login', { method: 'POST', body: { email, password } });
      setUser(user);
      navigate(user.mustChangePassword ? '/account?change=1' : '/home');
    } catch (x) { setErr(x.message); }
  };
  return (
    <form onSubmit={submit} className="mx-auto max-w-md mt-8 border-2 border-sev-red rounded p-6 grid gap-4">
      <h2 className="text-center text-xl font-bold text-sev-red">SEVERS REALTY LOGIN</h2>
      <Field label="Email Address:"><input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
      <Field label="Password:"><input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></Field>
      <ErrorText>{err}</ErrorText>
      <Btn type="submit">Login</Btn>
      <Link to="/forgot" className="text-sev-blue underline text-sm text-center">Forgot password</Link>
    </form>
  );
}
