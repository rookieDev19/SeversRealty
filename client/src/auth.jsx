import { createContext, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = still checking
  const navigate = useNavigate();
  useEffect(() => {
    api('/auth/me').then(d => setUser(d.user), () => setUser(null));
    const ended = () => { setUser(null); navigate('/login'); };
    window.addEventListener('session-ended', ended);
    return () => window.removeEventListener('session-ended', ended);
  }, [navigate]);
  return <AuthContext.Provider value={{ user, setUser }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

export const ROLE_NAMES = {
  it_admin: 'IT Admin', admin_manager: 'Admin Manager', liaison: 'Liaison Officer',
  accounting: 'Accounting Officer', client: 'Client',
};
export const STAFF = ['it_admin', 'admin_manager', 'liaison', 'accounting'];
