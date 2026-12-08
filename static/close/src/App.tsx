import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { ActionResult, CloseResult, SaveResult, SeedResult } from '../../../src/domain/contract';
import { call } from './api';
import { Close, RULE, type ActKind, type Notice } from './Close';
import { stampDay } from './format';
import { UNDO_PREPARE_MS } from '../../../src/domain/signoff';
import { router } from '@forge/bridge';
import type { TaskView } from '../../../src/domain/close';

type Load = { state: 'loading' } | { state: 'error'; message: string } | { state: 'loaded'; result: CloseResult; readAt: Date };

/** The first task signed off between two reads of the close, if any. */
function newlySigned(before: CloseResult | null, after: CloseResult): string | null {
  if (before?.state !== 'ready' || after.state !== 'ready') return null;
  const was = new Map(before.close.tasks.map((t) => [t.id, t.signedOff !== null]));
  return after.close.tasks.find((t) => t.signedOff !== null && was.get(t.id) === false)?.key ?? null;
}

/** A sentence for the page; technical bridge text goes to the console instead (F13). */
const errorText = (err: unknown): string => {
  const raw = err instanceof Error ? err.message : '';
  if (raw && raw.length <= 160 && !/invoking the function|Error:|status code|ForgeAppError|stack/i.test(raw)) return raw;
  if (raw) console.error('[cloture]', raw);
  return 'Cloture’s server didn’t answer as expected.';
};

export function App() {
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [landKey, setLandKey] = useState<string | null>(null);
  const [refusedKey, setRefusedKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [changing, setChanging] = useState(false);
  /** A sign-off waiting for the reviewer to confirm what they are attesting to (F6). */
  const [confirming, setConfirming] = useState<TaskView | null>(null);
  const [linkingSample, setLinkingSample] = useState(false);

  // The undo offer on a "prepared" notice lasts until shortly before the server's two-minute window closes, and says when (F9).
  useEffect(() => {
    if (!notice?.undoUntil) return;
    const t = window.setTimeout(
      () => setNotice((n) => (n === notice ? { tone: n.tone, text: n.text, ...(n.key ? { key: n.key } : {}) } : n)),
      Math.max(0, notice.undoUntil - Date.now()),
    );
    return () => window.clearTimeout(t);
  }, [notice]);

  const refresh = useCallback(async (): Promise<CloseResult | null> => {
    try {
      const result = await call<CloseResult>('getClose');
      setLoad({ state: 'loaded', result, readAt: new Date() });
      return result;
    } catch (err) {
      setLoad({ state: 'error', message: errorText(err) });
      return null;
    }
  }, []);

  useEffect(() => {
    // Fetch-on-mount: the resolver call resolves after this effect returns.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  // Sign-offs also happen outside this page (Rovo, plain Jira, a colleague), so re-read the close
  // quietly when the page comes back into view and every 10 s while it is visible. A failed quiet
  // read keeps the last good close on screen instead of replacing it with an error.
  const acting = useRef(false);
  const lastResult = useRef<CloseResult | null>(null);
  useEffect(() => {
    if (load.state === 'loaded') lastResult.current = load.result;
  }, [load]);
  // The stamp plays once; then the signed card may fold on a phone.
  useEffect(() => {
    if (!landKey) return;
    const t = window.setTimeout(() => setLandKey(null), 1600);
    return () => window.clearTimeout(t);
  }, [landKey]);
  const [quietFails, setQuietFails] = useState(0);
  useEffect(() => {
    const quiet = async () => {
      if (acting.current || document.visibilityState !== 'visible') return;
      try {
        const result = await call<CloseResult>('getClose');
        if (!acting.current) {
          // A sign-off made elsewhere (Rovo, a colleague) lands its stamp here too, so the chain is seen to clear.
          const landed = newlySigned(lastResult.current, result);
          setLoad({ state: 'loaded', result, readAt: new Date() });
          if (landed) setLandKey(landed);
        }
        setQuietFails(0);
      } catch {
        // Keep what is on screen and say so after two misses; the next tick tries again.
        setQuietFails((n) => n + 1);
      }
    };
    const onVisible = () => void quiet();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    const timer = window.setInterval(onVisible, 10_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      window.clearInterval(timer);
    };
  }, []);

  async function act(kind: ActKind, key: string) {
    acting.current = true;
    setBusyKey(key);
    setNotice(null);
    setLandKey(null);
    // The result is shown after the close is read again, so the message and the row it sits on agree.
    let next: Notice | null = null;
    let land: string | null = null;
    try {
      const r = await call<ActionResult>(kind, { issueKey: key });
      if (r.ok) {
        setRefusedKey(null);
        if (kind === 'signOff') land = key;
        const did =
          kind === 'signOff'
            ? `Signed off ${r.task.key}.`
            : kind === 'prepare'
              ? `${r.task.key} is marked prepared.`
              : `${r.task.key} is no longer marked prepared.`;
        const jira = r.jiraMoved ? ` Jira moved it to ${r.task.statusName}.` : '';
        // Undo until 10 s before the server's limit, counted from the stamp the server recorded.
        const undoUntil =
          kind === 'prepare' && r.task.prepared ? Date.parse(r.task.prepared.at) + UNDO_PREPARE_MS - 10_000 : undefined;
        next = { tone: kind === 'signOff' ? 'ok' : 'prepared', text: r.note ?? `${did}${jira}`, key, ...(undoUntil ? { undoUntil } : {}) };
      } else {
        if (r.code === 'PREPARER_CANNOT_SIGN_OFF') setRefusedKey(key);
        next = { tone: r.code === 'PREPARER_CANNOT_SIGN_OFF' ? 'refused' : 'info', text: `${key}: ${r.message}`, key };
      }
    } catch (err) {
      // The call failed on the way back, so the write may or may not have landed: claim nothing until
      // the close is read again, then say what that read shows (F1, rule 4).
      errorText(err);
      setNotice({ tone: 'info', text: `${key}: Cloture didn’t confirm. Checking Jira and the ledger…`, key });
      const after = await refresh();
      const t = after?.state === 'ready' ? after.close.tasks.find((x) => x.key === key) : undefined;
      const landed =
        t === undefined
          ? null
          : kind === 'signOff'
            ? t.signedOff !== null
            : kind === 'prepare'
              ? t.prepared !== null
              : t.prepared === null;
      const done = kind === 'signOff' ? 'is signed off' : kind === 'prepare' ? 'is marked prepared' : 'is no longer marked prepared';
      const not = kind === 'signOff' ? 'is not signed off' : kind === 'prepare' ? 'is not marked prepared' : 'is still marked prepared';
      next =
        landed === null
          ? { tone: 'info', text: `${key}: Cloture couldn’t read the close to check. Reload the page to see where it stands.`, key }
          : landed
            ? { tone: kind === 'signOff' ? 'ok' : 'prepared', text: `${key} ${done}.`, key }
            : { tone: 'info', text: `${key} ${not}: nothing was recorded. Try again.`, key };
      if (landed && kind === 'signOff') land = key;
    } finally {
      await refresh();
      setBusyKey(null);
      setNotice(next);
      if (land) setLandKey(land);
      acting.current = false;
    }
  }

  if (load.state === 'loading') {
    return <Loading />;
  }
  if (load.state === 'error') {
    return (
      <StatePage title="Cloture couldn’t read the close.">
        <p role="alert" className="err">
          {load.message}
        </p>
        <p>Nothing was changed. Try again; if it keeps failing, check that you can open the close project in Jira.</p>
        <p>
          <button type="button" className="btn primary" onClick={() => void refresh()}>
            Try again
          </button>
        </p>
      </StatePage>
    );
  }

  const r = load.result;

  /** Real sign-offs ask first; the preparer's own attempt goes straight through to be refused (D-014). */
  const onAct = (kind: ActKind, key: string) => {
    const t = r.state === 'ready' ? r.close.tasks.find((x) => x.key === key) : undefined;
    const viewer = r.state === 'ready' ? r.viewer : '';
    if (kind === 'signOff' && t?.state === 'awaiting-signoff' && t.prepared && t.prepared.accountId !== viewer) {
      setConfirming(t);
      return;
    }
    void act(kind, key);
  };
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
    return (
      <Empty
        projectKey={r.project.key}
        projectName={r.project.name}
        onSeeded={(notes) => {
          setNotice(
            notes.length > 0
              ? { tone: 'info', text: notes.join(' ') }
              : { tone: 'ok', text: 'Sample close added: 13 tasks in Jira, labelled cloture-demo.' },
          );
          void refresh();
        }}
        onChangeProject={() => setChanging(true)}
      />
    );
  }
  return (
    <>
    <Close
      project={r.project}
      close={r.close}
      names={r.names}
      viewer={r.viewer}
      readAt={load.readAt}
      stale={quietFails >= 2}
      busyKey={busyKey}
      landKey={landKey}
      refusedKey={refusedKey}
      notice={notice}
      onAct={onAct}
      onChangeProject={() => setChanging(true)}
      linkingSample={linkingSample}
      onLinkSample={() => {
        setLinkingSample(true);
        // One call for both offers: with no sample tasks it creates the sample close; with an
        // unlinked one it finds the tasks already there and adds only the missing links.
        void call<SeedResult>('seedSampleClose')
          .then((res) =>
            setNotice(
              !res.ok
                ? { tone: 'info', text: res.message }
                : res.created.length > 0
                  ? { tone: 'ok', text: `Sample close added: ${res.created.length} tasks in Jira, labelled cloture-demo.${res.notes.length ? ' ' + res.notes.join(' ') : ''}` }
                  : { tone: 'ok', text: `Linked ${res.links} dependencies between the sample tasks.${res.notes.length ? ' ' + res.notes.join(' ') : ''}` },
            ),
          )
          .catch((err: unknown) => setNotice({ tone: 'info', text: `Couldn’t add the sample close: ${errorText(err)}` }))
          .finally(() => {
            setLinkingSample(false);
            void refresh();
          });
      }}
    />
    {confirming && (
      <ConfirmSignOff
        task={confirming}
        preparer={r.names[confirming.prepared?.accountId ?? ''] ?? 'someone'}
        unblocks={r.state === 'ready' ? r.close.tasks.filter((x) => x.openBlockers.length === 1 && x.openBlockers[0] === confirming.key) : []}
        onClose={(ok) => {
          const key = confirming.key;
          setConfirming(null);
          if (ok) void act('signOff', key);
        }}
      />
    )}
    </>
  );
}

/** A sign-off is an attestation: say what is being signed and by whose preparation, then let the reviewer choose. */
function ConfirmSignOff({
  task,
  preparer,
  unblocks,
  onClose,
}: {
  task: TaskView;
  preparer: string;
  /** Tasks waiting only on this one: they can start once it is signed off. */
  unblocks: TaskView[];
  onClose: (ok: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="confirm"
      aria-labelledby="confirm-h"
      aria-describedby="confirm-d"
      onClose={(e) => {
        const d = e.currentTarget;
        const ok = d.returnValue === 'sign';
        d.returnValue = '';
        onClose(ok);
      }}
    >
      <h1 id="confirm-h">Sign off {task.key}?</h1>
      <p id="confirm-d">
        You’re confirming that you reviewed <strong>{task.summary}</strong>, prepared by {preparer}
        {task.prepared ? ` on ${stampDay(task.prepared.at)}` : ''}. Cloture records your name and the time, then moves it to
        done in Jira. A sign-off can’t be undone.
      </p>
      {unblocks.length > 0 && (
        <p className="unblocks">
          Then {unblocks.map((u) => `${u.key} ${u.summary}`).join(' and ')} can start.
        </p>
      )}
      <p>
        <button
          type="button"
          className="linkbtn"
          onClick={() => void router.open({ target: 'issue', issueKey: task.key })}
        >
          Open {task.key} in Jira to review it first
        </button>
      </p>
      <form method="dialog" className="row">
        <button type="submit" value="sign" className="btn primary">
          Sign off {task.key}
        </button>
        <button type="submit" value="cancel" className="btn" autoFocus>
          Cancel
        </button>
      </form>
    </dialog>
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
    <StatePage title={missing ? `Cloture can’t find ${missing}.` : current ? 'Change the close project' : 'No close set up yet.'}>
      <p>
        {missing
          ? `The close project ${missing} was deleted, renamed, or you can't see it. Choose the project that holds the close.`
          : 'Choose the Jira project that holds your close tasks. Only an administrator of that project can do this.'}
      </p>
      <form className="setup" onSubmit={submit}>
        <label>
          Project key
          <input
            value={key}
            onChange={(e) => setKey(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            placeholder="CLOSE"
            aria-describedby="setup-hint"
            aria-invalid={message ? true : undefined}
          />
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
      <p id="setup-hint" className="hint">
        The key is the short code in front of every work item number, like MEC in MEC-6.
      </p>
      {message && (
        <p role="alert" className="err">
          {message}
        </p>
      )}
    </StatePage>
  );
}

function Empty({
  projectKey,
  projectName,
  onSeeded,
  onChangeProject,
}: {
  projectKey: string;
  projectName: string;
  onSeeded: (notes: string[]) => void;
  onChangeProject: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function seed() {
    setBusy(true);
    setMessage(null);
    try {
      const r = await call<SeedResult>('seedSampleClose');
      if (r.ok) onSeeded(r.notes);
      else setMessage(r.message);
    } catch (err) {
      setMessage(`Couldn’t add the sample close: ${errorText(err)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <StatePage title={`${projectName} (${projectKey}) has no close tasks yet.`}>
      <p>
        Add tasks with due dates in {projectKey}, and link them with “blocks” where one waits on another. Or let Cloture
        add a sample close: 13 real Jira tasks for last month’s close across three entities and the group, labelled{' '}
        <code>cloture-demo</code> so you can tell them apart and delete them later.
      </p>
      <p className="row">
        <button type="button" className="btn primary" disabled={busy} onClick={() => void seed()}>
          {busy ? 'Adding 13 tasks to Jira…' : 'Set up a sample close'}
        </button>
        <button type="button" className="btn" disabled={busy} onClick={onChangeProject}>
          Use another project
        </button>
      </p>
      <p className="hint" aria-live="polite">
        {busy ? 'Creating the tasks and their links in Jira. This takes up to a minute; keep this page open.' : ''}
      </p>
      {message && (
        <p role="alert" className="err">
          {message}
        </p>
      )}
    </StatePage>
  );
}

/** Whole-page states keep the petrol band and the rule, so every state is recognisably Cloture. */
function StatePage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <header className="field band">
        <div className="top">
          <span className="brand">Cloture</span>
          <span className="rule">{RULE}</span>
        </div>
      </header>
      <main className="state-page">
        <h1>{title}</h1>
        {children}
      </main>
    </>
  );
}

/** Cold loads take 20–40 s after a deploy: hold the shape of the close while Jira answers. */
function Loading() {
  return (
    <>
      <header className="field loading" aria-busy="true">
        <div className="top">
          <span className="brand">Cloture</span>
          <span className="rule">{RULE}</span>
        </div>
        <div className="hero">
          <div className="wd">
            <div role="status">
              <span className="of">Reading the close from Jira…</span>
              <span className="date">The first load after an update can take up to 40 seconds.</span>
            </div>
          </div>
        </div>
        <ol className="sheets ghostchain" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="sheetrow">
              <span className="bar short" />
              <span className="bar" />
              <div className="stamps">
                <span className="slot">
                  <span className="blank" />
                </span>
                <span className="neq">≠</span>
                <span className="slot">
                  <span className="blank" />
                </span>
              </div>
            </li>
          ))}
        </ol>
      </header>
    </>
  );
}
