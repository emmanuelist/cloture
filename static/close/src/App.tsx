import { useEffect, useState, type FormEvent } from 'react';
import { call } from './api';

interface Viewer {
  accountId: string;
  displayName: string;
}
interface CloseProject {
  key: string;
  name: string;
}
type SaveResult = { ok: true; project: CloseProject } | { ok: false; message: string };

type Load<T> = { state: 'loading' } | { state: 'ready'; value: T } | { state: 'error'; message: string };

const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong.');

function useLoad<T>(fn: () => Promise<T>): [Load<T>, (v: T) => void] {
  const [load, setLoad] = useState<Load<T>>({ state: 'loading' });
  useEffect(() => {
    let live = true;
    fn()
      .then((value) => live && setLoad({ state: 'ready', value }))
      .catch((err: unknown) => live && setLoad({ state: 'error', message: errorText(err) }));
    return () => {
      live = false;
    };
    // fn is a stable module-level call for each use below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return [load, (value: T) => setLoad({ state: 'ready', value })];
}

export function App() {
  const [viewer] = useLoad(() => call<Viewer>('getViewer'));
  const [project, setProject] = useLoad(() =>
    call<{ project: CloseProject | null }>('getCloseProject').then((r) => r.project),
  );

  return (
    <main className="shell">
      <h1>Cloture</h1>
      {viewer.state === 'ready' && <p>Signed in as {viewer.value.displayName}.</p>}
      {viewer.state === 'error' && <p role="alert">Couldn’t read your Jira profile: {viewer.message}</p>}

      {project.state === 'loading' && <p role="status">Checking which project holds the close…</p>}
      {project.state === 'error' && (
        <p role="alert">Couldn’t read Cloture’s settings: {project.message}. Reload the page to try again.</p>
      )}
      {project.state === 'ready' && (
        <ProjectSetup current={project.value} onSaved={(p) => setProject(p)} />
      )}
    </main>
  );
}

function ProjectSetup({ current, onSaved }: { current: CloseProject | null; onSaved: (p: CloseProject) => void }) {
  const [key, setKey] = useState(current?.key ?? '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const r = await call<SaveResult>('saveCloseProject', { projectKey: key });
      if (r.ok) onSaved(r.project);
      else setMessage(r.message);
    } catch (err) {
      setMessage(`Couldn’t save: ${errorText(err)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="setup">
      <p>
        {current
          ? `Close project: ${current.key}${current.name ? ` (${current.name})` : ' (not found on this site)'}.`
          : 'No close set up yet. Choose the Jira project that holds your close tasks.'}
      </p>
      <label htmlFor="project-key">Project key</label>
      <input id="project-key" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" />
      <button type="submit" disabled={busy || key.trim() === ''}>
        {busy ? 'Saving…' : 'Save'}
      </button>
      {message && <p role="alert">{message}</p>}
    </form>
  );
}
