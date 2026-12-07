/**
 * The signature component: the critical path as a sign-off sheet. Every task
 * carries two stamps, Prepared and Signed off, with a not-equal sign between
 * them, because Cloture never lets one person make both. Chosen by the user
 * from three forms rendered on live data (D-013, E-011).
 */
import { chainModel, type ChainNode } from './chainModel';
import { FrontActions, KeyLink, nodeStatus, UndoButton, type Named } from './Close';
import { keepDashes, shortDate, weekdayDate, workdayName } from './format';
import { initialsOf, Seal } from './Seal';
import './chain-sheet.css';

/** The critical path, drawn as the sign-off sheet (D-013). */
export function ChainOf(props: Named) {
  return <ChainSheet {...props} />;
}

const stampDate = (at: string) => shortDate(at.slice(0, 10)).toUpperCase();

function Head({ path, shown }: { path: ChainNode[]; shown: number }) {
  return (
    <div className="chainhead">
      <h2 id="chain-h">Critical path</h2>
      <span>{path.length === shown ? `${path.length} ${path.length === 1 ? 'task' : 'tasks'}` : `${shown} of ${path.length} tasks`}</span>
      <span className="gloss">The chain of tasks that decides when the close can finish. Each needs two different people: Prepared ≠ Signed off.</span>
    </div>
  );
}

/** Who owns a task nobody has prepared yet: the Jira assignee. */
export const ownerText = (assignee: string | null) => (assignee ? `Assigned to ${assignee}` : 'Unassigned');

/* ---- C · Sign-off sheet: two stamps per task, never the same hand ---- */

function ChainSheet(props: Named) {
  const { close, nameOf } = props;
  const { path, shown } = chainModel(close, props.viewer, nameOf, props.refusedKey);
  if (shown.length === 0) return null;
  // The window shows up to four tasks; name the rest so none of the path is out of reach.
  const lastShown = path.findIndex((p) => p.t.id === shown.at(-1)?.t.id);
  const rest = lastShown >= 0 ? path.slice(lastShown + 1) : [];
  return (
    <section className="chain sheet" aria-labelledby="chain-h">
      <Head path={path} shown={shown.length} />
      <ol className="sheets">
        {shown.map((n, i) => {
          const { t } = n;
          const signer = t.signedOff ? nameOf(t.signedOff.accountId) : '';
          // A task whose stamp is landing stays open until it has landed, then folds (phones).
          const past = n.past && props.landKey !== t.key;
          return (
            <li
              key={t.id}
              className={`sheetrow ${n.tone}${n.isFront ? ' front' : ''}${past ? ' past' : ''}${shown[i - 1]?.t.signedOff ? ' from-signed' : ''}`}
              aria-current={n.isFront ? 'step' : undefined}
            >
              {past && (
                <span className="pastline">
                  <KeyLink k={t.key} className="fk" /> <b>signed off by {signer || 'someone'}</b><span className="visually-hidden"> · {keepDashes(t.summary)}</span>
                </span>
              )}
              <span className="nwd">
                {t.workday !== null && t.dueDate && (
                  <>
                    <span className="nwdn">{workdayName(t.workday)}</span> {weekdayDate(t.dueDate)} ·{' '}
                  </>
                )}
                <KeyLink k={t.key} className="fk" />
              </span>
              <strong>{keepDashes(t.summary)}</strong>
              {!t.prepared && <span className="owner">{ownerText(t.assignee)}</span>}
              <div className="stamps">
                <figure className={`slot${t.prepared ? ' filled' : ''}`}>
                  {t.prepared ? (
                    <Seal state="prepared" initials={initialsOf(n.preparer)} ring={stampDate(t.prepared.at)} label={`Prepared by ${n.preparer}`} />
                  ) : (
                    <span className="blank" aria-hidden="true" />
                  )}
                  <figcaption className={t.prepared ? undefined : 'none'}>{t.prepared ? `Prepared · ${n.mine ? 'you' : n.preparer}` : 'Not prepared'}</figcaption>
                </figure>
                <span className={`neq${t.signedOff ? ' held' : ''}`} title="Signed off by someone other than the preparer" aria-hidden="true">
                  ≠
                </span>
                <figure className={`slot${t.signedOff || n.refused ? ' filled' : ''}`}>
                  <span className={`sealbox${props.landKey === t.key ? ' land' : ''}`}>
                    {t.signedOff ? (
                      <Seal state="signed" initials={initialsOf(signer)} ring={stampDate(t.signedOff.at)} label={`Signed off by ${signer}`} />
                    ) : n.refused ? (
                      <Seal state="refused" initials={initialsOf(n.preparer)} label={`Refused: ${n.preparer} prepared it`} />
                    ) : (
                      <span className="blank" aria-hidden="true" />
                    )}
                  </span>
                  <figcaption className={t.signedOff || n.refused ? undefined : t.state === 'awaiting-signoff' ? 'awaiting' : 'none'}>
                    {t.signedOff ? `Signed off · ${signer}` : n.refused ? 'Refused · same person' : t.state === 'awaiting-signoff' ? 'Awaiting sign‑off' : 'Not signed off'}
                  </figcaption>
                </figure>
              </div>
              {t.refusals > 0 && t.signedOff && (
                <span className="sheetnote">
                  {n.mine ? 'You were' : `${n.preparer || 'The preparer'} was`} refused {t.refusals === 1 ? 'once' : `${t.refusals} times`} first.
                </span>
              )}
              {n.isFront && (
                <>
                  {/* An unrefused awaiting task needs no status line: the headline and the amber slot already say it. */}
                  <span className="ns" hidden={t.state === 'awaiting-signoff' && !n.refused}>
                    {nodeStatus(t, { refused: n.refused, mine: n.mine, preparer: n.preparer, nameOf, justRefused: props.refusedKey === t.key })}
                  </span>
                  <FrontActions {...props} task={t} mine={n.mine} />
                </>
              )}
              {!n.isFront && t.state === 'blocked' && <span className="ns">Waits on {t.openBlockers.join(', ')}</span>}
              {props.notice?.key === t.key && props.notice.tone !== 'refused' && (
                // A visual copy beside the action; screen readers hear the live region in <main>.
                // A refusal needs none: the card's status line already turns into it.
                <p className={`sheetmsg ${props.notice.tone}`}>
                  <span aria-hidden="true">{props.notice.text.replace(`${t.key}: `, '')}</span>{' '}
                  <UndoButton notice={props.notice} busyKey={props.busyKey} onAct={props.onAct} />
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {rest.length > 0 && (
        <p className="chaintail">
          Then {rest.map((p, i) => (
            <span key={p.t.id}>
              {i > 0 && (i === rest.length - 1 ? ' and ' : ', ')}
              <KeyLink k={p.t.key} className="fk" /> {keepDashes(p.t.summary)}
            </span>
          ))}
          .
        </p>
      )}
    </section>
  );
}
