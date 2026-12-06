import { useEffect, useState } from 'react';
import { call } from './api';

interface Viewer {
  accountId: string;
  displayName: string;
}

type Load<T> = { state: 'loading' } | { state: 'ready'; value: T } | { state: 'error'; message: string };

export function App() {
  const [viewer, setViewer] = useState<Load<Viewer>>({ state: 'loading' });

  useEffect(() => {
    let live = true;
    call<Viewer>('getViewer')
      .then((value) => live && setViewer({ state: 'ready', value }))
      .catch((err: unknown) =>
        live && setViewer({ state: 'error', message: err instanceof Error ? err.message : 'Something went wrong.' }),
      );
    return () => {
      live = false;
    };
  }, []);

  return (
    <main className="shell">
      <h1>Cloture</h1>
      {viewer.state === 'loading' && <p role="status">Reading your Jira profile…</p>}
      {viewer.state === 'error' && (
        <p role="alert">Couldn’t read your Jira profile: {viewer.message}. Reload the page to try again.</p>
      )}
      {viewer.state === 'ready' && <p>Signed in as {viewer.value.displayName}.</p>}
    </main>
  );
}
