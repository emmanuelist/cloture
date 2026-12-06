import type { CloseView, TaskView } from '../../../src/domain/close';
import type { CloseProject } from '../../../src/domain/contract';
import { clock, longDate, monthYear, shortDate, stampTime, weekdayDate, workdayName } from './format';
import { initialsOf, Seal } from './Seal';

export type Act = (kind: 'prepare' | 'signOff', key: string) => void;

export interface Notice {
  tone: 'ok' | 'refused' | 'info';
  text: string;
}

interface Props {
  project: CloseProject;
  close: CloseView;
  names: Record<string, string>;
  viewer: string;
  readAt: Date;
  busyKey: string | null;
  landKey: string | null;
  refusedKey: string | null;
  notice: Notice | null;
  onAct: Act;
  onChangeProject: () => void;
}

export function Close(props: Props) {
  const { close, project, names, readAt, notice } = props;
  const nameOf = (id: string) => names[id] ?? 'someone';
  const lastWorkday = Math.max(1, ...close.tasks.map((t) => t.workday ?? 1));
  const anySample = close.tasks.some((t) => t.sample);
  const waiting = close.tasks.filter((t) => t.state === 'awaiting-signoff' && t.prepared?.accountId !== props.viewer);

  return (
    <>
      <header className="field">
        <div className="top">
          <span className="brand">Cloture</span>
          <span className="period">
            Close of {monthYear(close.periodEnd)} · {project.name} ({project.key})
          </span>
          <button type="button" className="linkbtn" onClick={props.onChangeProject}>
            Change project
          </button>
        </div>
        <div className="hero">
          <div className="wdblock">
            <div className="wd">
              <span className="big" aria-hidden="true">
                {close.todayWorkday < 0 ? `−${-close.todayWorkday}` : close.todayWorkday}
              </span>
              <div>
                <span className="of">
                  {close.todayWorkday > 0 ? `Workday ${close.todayWorkday} of ${lastWorkday}` : `Workday ${workdayName(close.todayWorkday)}`}
                </span>
                <span className="date">{longDate(close.today)}</span>
              </div>
            </div>
            <dl className="counts">
              <div className="c-signed">
                <dt>Signed off</dt>
                <dd>{close.counts.signedOff}</dd>
              </div>
              <div className="c-awaiting">
                <dt>Awaiting</dt>
                <dd>{close.counts.awaiting}</dd>
              </div>
              <div className="c-refused">
                <dt>Refused</dt>
                <dd>{close.counts.refusals}</dd>
              </div>
              <div className="c-blocked">
                <dt>Blocked</dt>
                <dd>{close.counts.blocked}</dd>
              </div>
            </dl>
          </div>
          <Chain {...props} nameOf={nameOf} />
        </div>
        <p className="read">
          Tasks read from Jira at {clock(readAt)} · sign-offs from Cloture’s ledger
          {anySample && ' · sample close: tasks labelled cloture-demo were created by Cloture in Jira'}
        </p>
      </header>

      <main>
        {notice && (
          <p className={`notice ${notice.tone}`} role={notice.tone === 'refused' ? 'alert' : 'status'}>
            {notice.text}
          </p>
        )}
        <aside className="panel" aria-labelledby="waiting-h">
          <h2 id="waiting-h">Waiting for your sign-off</h2>
          {waiting.length === 0 ? (
            <p>Nothing is waiting for you right now.</p>
          ) : (
            <ul>
              {waiting.map((t) => (
                <li key={t.id}>
                  <div>
                    <span className="k">{t.key}</span>
                    <strong>{t.summary}</strong>
                    <span>
                      Prepared by {nameOf(t.prepared?.accountId ?? '')}
                      {t.onCriticalPath && ' · on the critical path'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`btn${t.id === close.frontId ? ' primary' : ''}`}
                    disabled={props.busyKey !== null}
                    onClick={() => props.onAct('signOff', t.key)}
                  >
                    {props.busyKey === t.key ? 'Signing…' : 'Sign off'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section className="calendar" aria-label="Close calendar">
          <Legend />
          <table>
            <thead>
              <tr>
                <th scope="col">Task</th>
                {close.days.map((d) => (
                  <th key={d.workday} scope="col" className={`d${d.workday === close.todayWorkday ? ' today' : ''}`}>
                    <span>{workdayName(d.workday)}</span>
                    <small>{shortDate(d.date)}</small>
                  </th>
                ))}
                <th scope="col">Sign-off</th>
              </tr>
            </thead>
            <tbody>
              {close.tasks.map((t) => (
                <tr key={t.id}>
                  <td className="t">
                    <span className="k">{t.key}</span>
                    <span className="title">{t.summary}</span>
                    {t.entity && <span className="e">{t.entity}</span>}
                  </td>
                  {close.days.map((d) => (
                    <td key={d.workday} className={`d${d.workday === close.todayWorkday ? ' today' : ''}`}>
                      {spanAt(t, d.workday, close) && <i className="span" />}
                      {t.workday === d.workday && (
                        <b className={`mk ${t.state}${t.onCriticalPath ? ' crit' : ''}`} title={`Due ${shortDate(d.date)}`} />
                      )}
                    </td>
                  ))}
                  <td className="s">
                    <SignOffCell task={t} {...props} nameOf={nameOf} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="days" aria-label="Close tasks by workday">
          <Legend />
          {groupByDay(close).map(({ id, wd, date, tasks, today }) => (
            <section className="day" key={id}>
              <h3>
                {wd ? <span className="wdn">{wd}</span> : null}
                {date}
                {today && ' · today'}
              </h3>
              <ul>
                {tasks.map((t) => (
                  <li key={t.id}>
                    <div className="mt">
                      <span className="k">{t.key}</span>
                      {t.entity && <span className="e">{t.entity}</span>}
                      <span className="title">{t.summary}</span>
                    </div>
                    <SignOffCell task={t} {...props} nameOf={nameOf} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </section>
      </main>
    </>
  );
}

function Chain(props: Props & { nameOf: (id: string) => string }) {
  const { close, nameOf, viewer } = props;
  const byId = new Map(close.tasks.map((t) => [t.id, t]));
  const path = close.criticalPath.map((id) => byId.get(id)).filter((t): t is TaskView => t !== undefined);
  const frontAt = close.frontId ? path.findIndex((t) => t.id === close.frontId) : path.length - 1;
  const start = Math.max(0, Math.min(frontAt - 1, path.length - 4));
  const shown = path.slice(start, start + 4);

  return (
    <section className="chain" aria-label="Critical path">
      <h1>
        {close.headline.title} <span className="sub">{close.headline.detail}</span>
      </h1>
      {shown.length > 0 && (
        <ol className="nodes">
          {shown.map((t) => {
            const isFront = t.id === close.frontId;
            const refused = props.refusedKey === t.key && t.state === 'awaiting-signoff';
            const tone = refused ? 'refused' : t.state === 'signed-off' ? 'signed' : t.state === 'ready' ? 'ready' : t.state === 'awaiting-signoff' ? 'awaiting' : 'blocked';
            const preparer = t.prepared ? nameOf(t.prepared.accountId) : '';
            const mine = t.prepared?.accountId === viewer;
            return (
              <li key={t.id} className={`node ${tone}${isFront ? ' front' : ''}`}>
                <div className={`sealbox${props.landKey === t.key ? ' land' : ''}`}>
                  {t.state === 'signed-off' && t.signedOff ? (
                    <Seal
                      state="signed"
                      initials={initialsOf(nameOf(t.signedOff.accountId))}
                      ring={shortDate(t.signedOff.at.slice(0, 10)).toUpperCase()}
                      label={`Signed off by ${nameOf(t.signedOff.accountId)}`}
                    />
                  ) : refused ? (
                    <Seal state="refused" initials={initialsOf(preparer)} label={`Refused: ${preparer} prepared this task`} />
                  ) : t.state === 'awaiting-signoff' ? (
                    <Seal state="empty" label="Awaiting sign-off" />
                  ) : (
                    <span className="pend">{t.workday !== null ? workdayName(t.workday) : '—'}</span>
                  )}
                </div>
                <div className="nt">
                  <span className="nwd">
                    {t.workday !== null && t.dueDate ? `${workdayName(t.workday)} · ${weekdayDate(t.dueDate)} · ` : ''}
                    {t.key}
                  </span>
                  <strong>{t.summary}</strong>
                  <span className="ns">
                    {refused
                      ? `Refused: you prepared ${t.key}. Someone else has to sign it off.`
                      : t.state === 'signed-off' && t.signedOff
                        ? `Signed off by ${nameOf(t.signedOff.accountId)} · ${stampTime(t.signedOff.at)}`
                        : t.state === 'awaiting-signoff'
                          ? mine
                            ? 'You prepared this, so someone else has to sign it off.'
                            : `Prepared by ${preparer}. Anyone but ${preparer} can sign it off.`
                          : t.state === 'ready'
                            ? 'Ready: can be prepared now'
                            : `Waits on ${t.openBlockers.join(', ')}`}
                  </span>
                  {isFront && <FrontActions task={t} mine={mine} refused={refused} {...props} />}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function FrontActions({ task, mine, refused, busyKey, onAct }: Props & { task: TaskView; mine: boolean; refused: boolean }) {
  const busy = busyKey !== null;
  if (task.state === 'awaiting-signoff' && !refused) {
    return (
      <div className="actions">
        <button type="button" className={`btn ${mine ? 'secondary' : 'primary'}`} disabled={busy} onClick={() => onAct('signOff', task.key)}>
          {busyKey === task.key ? 'Signing…' : `Sign off ${task.key}`}
        </button>
      </div>
    );
  }
  if (task.state === 'ready') {
    return (
      <div className="actions">
        <button type="button" className="btn primary" disabled={busy} onClick={() => onAct('prepare', task.key)}>
          {busyKey === task.key ? 'Saving…' : `Mark ${task.key} prepared`}
        </button>
      </div>
    );
  }
  return null;
}

function SignOffCell({ task: t, nameOf, viewer, busyKey, onAct, landKey }: Props & { task: TaskView; nameOf: (id: string) => string }) {
  const preparer = t.prepared ? nameOf(t.prepared.accountId) : '';
  const canSign = t.state === 'awaiting-signoff' && t.prepared?.accountId !== viewer;
  return (
    <div className="so">
      {t.state === 'signed-off' && t.signedOff ? (
        <span className={landKey === t.key ? 'sealbox land' : ''}>
          <Seal
            state="signed"
            initials={initialsOf(nameOf(t.signedOff.accountId))}
            ring={shortDate(t.signedOff.at.slice(0, 10)).toUpperCase()}
            label={`Signed off by ${nameOf(t.signedOff.accountId)}`}
          />
        </span>
      ) : t.state === 'awaiting-signoff' ? (
        <Seal state="empty" label="Awaiting sign-off" />
      ) : null}
      <div className="sotext">
        {t.prepared ? (
          <span className="att">
            Prepared by <b>{preparer}</b> · {stampTime(t.prepared.at)}
          </span>
        ) : (
          <span className="att">Not prepared</span>
        )}
        <span className={`state ${t.state}`}>
          {t.state === 'signed-off' && t.signedOff
            ? `Signed off by ${nameOf(t.signedOff.accountId)} · ${stampTime(t.signedOff.at)}`
            : t.state === 'awaiting-signoff'
              ? `Needs a sign-off from anyone but ${preparer}`
              : t.state === 'blocked'
                ? `Blocked by ${t.openBlockers.join(', ')}`
                : 'Ready to prepare'}
        </span>
        {t.refusals > 0 && t.state !== 'signed-off' && (
          <span className="refusals">
            Refused {t.refusals === 1 ? 'once' : `${t.refusals} times`}: the preparer tried to sign it off
          </span>
        )}
        {(canSign || t.state === 'ready') && (
          <span className="rowact">
            <button
              type="button"
              className="btn small"
              disabled={busyKey !== null}
              onClick={() => onAct(canSign ? 'signOff' : 'prepare', t.key)}
            >
              {busyKey === t.key ? 'Saving…' : canSign ? 'Sign off' : 'Mark prepared'}
            </button>
          </span>
        )}
      </div>
    </div>
  );
}

function Legend() {
  return (
    <ul className="legend" aria-label="Key">
      <li>
        <i className="lg-signed" />
        Signed off
      </li>
      <li>
        <i className="lg-awaiting" />
        Awaiting a second person
      </li>
      <li>
        <i className="lg-ready" />
        Ready to prepare
      </li>
      <li>
        <i className="lg-blocked" />
        Blocked
      </li>
      <li>
        <i className="lg-path" />
        Critical path
      </li>
    </ul>
  );
}

/** Draw the critical-path line between a path task and the path task before it. */
function spanAt(t: TaskView, workday: number, close: CloseView): boolean {
  if (!t.onCriticalPath || t.workday === null) return false;
  const i = close.criticalPath.indexOf(t.id);
  const prev = close.tasks.find((x) => x.id === close.criticalPath[i - 1]);
  if (!prev || prev.workday === null) return false;
  return workday > prev.workday && workday < t.workday;
}

function groupByDay(close: CloseView) {
  const groups = new Map<string, { id: string; wd: string | null; date: string; tasks: TaskView[]; today: boolean }>();
  for (const t of close.tasks) {
    const id = t.workday === null ? 'none' : String(t.workday);
    const g = groups.get(id) ?? {
      id,
      wd: t.workday === null ? null : workdayName(t.workday),
      date: t.dueDate && t.workday !== null ? weekdayDate(t.dueDate) : 'No due date',
      tasks: [],
      today: t.workday === close.todayWorkday,
    };
    g.tasks.push(t);
    groups.set(id, g);
  }
  return [...groups.values()];
}
