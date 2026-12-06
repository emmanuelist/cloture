import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { ActionResult, CloseResult, SaveResult, SeedResult } from '../../../src/domain/contract';
import { call } from './api';
import { Close, type Notice } from './Close';

type Load = { state: 'loading' } | { state: 'error'; message: string } | { state: 'loaded'; result: CloseResult; readAt: Date };

const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong.');

export function App() {
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [landKey, setLandKey] = useState<string | null>(null);
  const [refusedKey, setRefusedKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [changing, setChanging] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const result = await call<CloseResult>('getClose');
      setLoad({ state: 'loaded', result, readAt: new Date() });
    } catch (err) {
      setLoad({ state: 'error', message: errorText(err) });
    }
  }, []);

  useEffect(() => {
    // Fetch-on-mount: the resolver call resolves after this effect returns.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  async function act(kind: 'prepare' | 'signOff', key: string) {
    setBusyKey(key);
    setNotice(null);
    setLandKey(null);
    try {
      const r = await call<ActionResult>(kind, { issueKey: key });
      if (r.ok) {
        setRefusedKey(null);
        if (kind === 'signOff') setLandKey(key);
        const did = kind === 'signOff' ? `Signed off ${r.task.key}.` : `${r.task.key} is marked prepared.`;
        const jira = r.jiraMoved ? ` Jira moved it to ${r.task.statusName}.` : '';
        setNotice({ tone: 'ok', text: r.note ?? `${did}${jira}` });
      } else {
        if (r.code === 'PREPARER_CANNOT_SIGN_OFF') setRefusedKey(key);
        setNotice({ tone: r.code === 'PREPARER_CANNOT_SIGN_OFF' ? 'refused' : 'info', text: `${key}: ${r.message}` });
      }
    } catch (err) {
      setNotice({ tone: 'info', text: `Couldn’t reach Cloture: ${errorText(err)} Nothing changed; try again.` });
    } finally {
      setBusyKey(null);
      await refresh();
    }
  }

  if (load.state === 'loading') {
    return (
      <div className="state-page" role="status">
        <h1>Reading the close from Jira…</h1>
        <p>The first load after an update can take up to 40 seconds.</p>
      </div>
    );
  }
  if (load.state === 'error') {
    return (
      <div className="state-page">
        <h1>Cloture couldn’t read the close.</h1>
        <p role="alert">{load.message}</p>
        <p>
          <button type="button" className="btn primary" onClick={() => void refresh()}>
            Try again
          </button>
        </p>
      </div>
    );
  }

  const r = load.result;
  if (r.state === 'not-set-up' || r.state === 'project-missing' || changing) {
    const current = r.state === 'ready' ? r.project.key : null;
    return (
      <Setup
        missing={r.state === 'project-missing' ? r.projectKey : null}
        current={current}
        onCancel={current ? () => setChanging(false) : null}
        onSaved={() => {
          setChanging(false);
          setNotice(null);
          void refresh();
        }}
      />
    );
  }
  if (r.close.tasks.length === 0) {
    return <Empty projectKey={r.project.key} projectName={r.project.name} onSeeded={() => void refresh()} />;
  }
  return (
    <Close
      project={r.project}
      close={r.close}
      names={r.names}
      viewer={r.viewer}
      readAt={load.readAt}
      busyKey={busyKey}
      landKey={landKey}
      refusedKey={refusedKey}
      notice={notice}
      onAct={(k, key) => void act(k, key)}
      onChangeProject={() => setChanging(true)}
    />
  );
}

function Setup({
  missing,
  current,
  onSaved,
  onCancel,
}: {
  missing: string | null;
  current: string | null;
  onSaved: () => void;
  onCancel: (() => void) | null;
}) {
  const [key, setKey] = useState(current ?? '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const r = await call<SaveResult>('saveCloseProject', { projectKey: key });
      if (r.ok) onSaved();
      else setMessage(r.message);
    } catch (err) {
      setMessage(`Couldn’t save: ${errorText(err)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="state-page">
      <h1>{missing ? `Cloture can’t find ${missing}.` : current ? 'Change the close project' : 'No close set up yet.'}</h1>
      <p>
        {missing
          ? `The close project ${missing} was deleted, renamed, or you can't see it. Choose the project that holds the close.`
          : 'Choose the Jira project that holds your close tasks. Only an administrator of that project can do this.'}
      </p>
      <form className="setup" onSubmit={submit}>
        <label>
          Project key
          <input value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" placeholder="CLOSE" />
        </label>
        <button type="submit" className="btn primary" disabled={busy || key.trim() === ''}>
          {busy ? 'Saving…' : 'Use this project'}
        </button>
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
      </form>
      {message && <p role="alert">{message}</p>}
    </div>
  );
}

function Empty({ projectKey, projectName, onSeeded }: { projectKey: string; projectName: string; onSeeded: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function seed() {
    setBusy(true);
    setMessage(null);
    try {
      const r = await call<SeedResult>('seedSampleClose');
      if (r.ok) onSeeded();
      else setMessage(r.message);
    } catch (err) {
      setMessage(`Couldn’t add the sample close: ${errorText(err)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="state-page">
      <h1>
        {projectName} ({projectKey}) has no close tasks yet.
      </h1>
      <p>
        Add tasks with due dates in {projectKey}, and link them with “blocks” where one waits on another. Or let Cloture
        add a sample close: 13 real Jira tasks for last month’s close across three entities, labelled{' '}
        <code>cloture-demo</code> so you can tell them apart and delete them later.
      </p>
      <p>
        <button type="button" className="btn primary" disabled={busy} onClick={() => void seed()}>
          {busy ? 'Adding 13 tasks to Jira…' : 'Set up a sample close'}
        </button>
      </p>
      {message && <p role="alert">{message}</p>}
    </div>
  );
}
