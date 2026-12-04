import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { Btn, DemoBox, ErrorText, Field } from '../../ui.jsx';

export default function Forgot() {
  const [email, setEmail] = useState('');
  const [result, setResult] = useState(null);
  const [err, setErr] = useState('');
  const submit = async e => {
    e.preventDefault();
    setErr('');
    try { setResult(await api('/auth/forgot', { method: 'POST', body: { email } })); } catch (x) { setErr(x.message); }
  };
  return (
    <form onSubmit={submit} className="mx-auto max-w-md mt-8 border-2 border-sev-red rounded p-6 grid gap-4">
      <h2 className="text-center text-xl font-bold text-sev-red">FORGOT PASSWORD</h2>
      <Field label="Enter your Email Address:"><input type="email" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
      <ErrorText>{err}</ErrorText>
      {result && <p className="text-green-700 font-semibold">{result.message}</p>}
      <DemoBox text={result?.demo} />
      <Btn type="submit">Send</Btn>
      <Link to="/login" className="text-sev-blue underline text-sm text-center">Back to login</Link>
    </form>
  );
}
