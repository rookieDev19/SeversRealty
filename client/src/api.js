import { useCallback, useEffect, useState } from 'react';

// Calls the server under /api. `form` sends FormData (uploads); `body` sends JSON.
export async function api(path, { method = 'GET', body, form } = {}) {
  const res = await fetch(`/api${path}`, {
    method, credentials: 'include',
    headers: body !== undefined && !form ? { 'Content-Type': 'application/json' } : undefined,
    body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : {};
  if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('session-ended'));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

// Loads `path` and reloads when it changes. A null path loads nothing.
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null, loading: !!path });
  const load = useCallback(() => {
    if (!path) return;
    setState(s => ({ ...s, loading: true }));
    api(path).then(data => setState({ data, error: null, loading: false }),
      error => setState({ data: null, error: error.message, loading: false }));
  }, [path]);
  useEffect(load, [load]);
  return { ...state, reload: load };
}

export const toQuery = obj => {
  const q = new URLSearchParams(Object.entries(obj).filter(([, v]) => v !== '' && v != null));
  return q.toString() ? `?${q}` : '';
};
