import { useAuth, ROLE_NAMES } from '../auth.jsx';

export default function Welcome() {
  const { user } = useAuth();
  const role = user.role === 'client' ? '' : `${ROLE_NAMES[user.role].replace('IT Admin', 'Admin').replace('Liaison Officer', 'Liaison').toUpperCase()} `;
  return (
    <h1 className="text-center text-3xl font-bold mt-24">
      WELCOME BACK {role}<span className="text-sev-red">{user.firstName.toUpperCase()}</span>{user.role === 'client' ? '!' : ''}
    </h1>
  );
}
