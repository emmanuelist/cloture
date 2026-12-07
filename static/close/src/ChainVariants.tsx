/**
 * Three forms of the signature component (PLAN M1), on the same live data, for
 * the user to choose by screenshot. Which one renders comes from a page-local
 * setting (localStorage "cloture.chain"); the default is the current seal row.
 * The losing forms are removed once the choice is recorded in DECISIONS.
 */
import type { CloseView } from '../../../src/domain/close';
import { chainModel, type ChainNode } from './chainModel';
import { Chain, FrontActions, KeyLink, nodeStatus, type Named } from './Close';
import { shortDate, weekdayDate, workdayName } from './format';
import { initialsOf, Seal } from './Seal';
import './chain-variants.css';

type Variant = 'seal' | 'rail' | 'sheet';

function variant(): Variant {
  try {
    const v = window.localStorage.getItem('cloture.chain');
    return v === 'rail' || v === 'sheet' ? v : 'seal';
  } catch {
    return 'seal';
  }
}

export function ChainOf(props: Named) {
  const v = variant();
  if (v === 'rail') return <ChainRail {...props} />;
  if (v === 'sheet') return <ChainSheet {...props} />;
  return <Chain {...props} />;
}

const stampDate = (at: string) => shortDate(at.slice(0, 10)).toUpperCase();

/** The small mark for a node: the seal once there is one, else a ring with the key. */
function Mark({ n, nameOf }: { n: ChainNode; nameOf: (id: string) => string }) {
  const { t } = n;
  if (t.state === 'signed-off' && t.signedOff)
    return (
      <Seal
        state="signed"
        initials={initialsOf(nameOf(t.signedOff.accountId))}
        ring={stampDate(t.signedOff.at)}
        label={`${t.key} signed off by ${nameOf(t.signedOff.accountId)}`}
      />
    );
  if (n.refused) return <Seal state="refused" initials={initialsOf(n.preparer)} label={`${t.key}: refused, ${n.preparer} prepared it`} />;
  if (t.state === 'awaiting-signoff') return <Seal state="empty" label={`${t.key} awaiting sign-off`} />;
  return (
    <span className="pend" aria-hidden="true">
      {t.key.replace(/^.*-/, '')}
    </span>
  );
}

function Head({ path, shown }: { path: ChainNode[]; shown: number }) {
  return (
    <h2 id="chain-h" className="chainhead">
      Critical path
      <span>{path.length === shown ? `${path.length} ${path.length === 1 ? 'task' : 'tasks'}` : `${shown} of ${path.length} tasks`}</span>
    </h2>
  );
}

function FrontDetail({ n, props }: { n: ChainNode; props: Named }) {
  const { t } = n;
  return (
    <div className={`frontcard ${n.tone}`} aria-current="step">
      <span className="nwd">
        {t.workday !== null && t.dueDate && (
          <>
            <span className="nwdn">{workdayName(t.workday)}</span> {weekdayDate(t.dueDate)} ·{' '}
          </>
        )}
        <KeyLink k={t.key} className="fk" />
      </span>
      <strong>{t.summary}</strong>
      <span className="ns">
        {nodeStatus(t, { refused: n.refused, mine: n.mine, preparer: n.preparer, nameOf: props.nameOf, justRefused: props.refusedKey === t.key })}
      </span>
      <FrontActions {...props} task={t} mine={n.mine} />
    </div>
  );
}

/* ---- B · Workday rail: the path on the close's own time axis ---- */

function ChainRail(props: Named) {
  const { close, nameOf } = props;
  const { path } = chainModel(close, props.viewer, nameOf, props.refusedKey);
  if (path.length === 0) return null;
  const front = path.find((n) => n.isFront);
  const wds = path.map((n) => n.t.workday).filter((w): w is number => w !== null);
  const first = Math.min(...wds);
  const last = Math.max(...wds);
  const doneTo = Math.max(Number.NEGATIVE_INFINITY, ...path.filter((n) => n.tone === 'signed').map((n) => n.t.workday ?? Number.NEGATIVE_INFINITY));
  const late = front && front.t.workday !== null ? lateBy(close, front.t.workday) : 0;

  return (
    <section className="chain rail" aria-labelledby="chain-h">
      <Head path={path} shown={path.length} />
      {late > 0 && front && (
        <p className="raillate">
          The path is {late} {late === 1 ? 'workday' : 'workdays'} behind: {front.t.key} was due on {workdayName(front.t.workday ?? 0)}.
        </p>
      )}
      <ol className="days-rail">
        {close.days.map((d) => {
          const here = path.filter((n) => n.t.workday === d.workday);
          const on = d.workday >= first && d.workday <= last;
          const today = d.workday === close.todayWorkday;
          return (
            <li
              key={d.workday}
              className={`rday${on ? ' on' : ''}${d.workday <= doneTo ? ' done' : ''}${today ? ' today' : ''}`}
              aria-current={today ? 'date' : undefined}
            >
              <span className="rlabel">
                <span className="nwdn">{workdayName(d.workday)}</span> {shortDate(d.date)}
                {today && <span className="rtoday">Today</span>}
              </span>
              <span className="rtrack" aria-hidden="true" />
              <ul className="rnodes">
                {here.map((n) => (
                  <li key={n.t.id} className={`rnode ${n.tone}${n.isFront ? ' front' : ''}`}>
                    <span className={`sealbox${props.landKey === n.t.key ? ' land' : ''}`}>
                      <Mark n={n} nameOf={nameOf} />
                    </span>
                    <span className="rkey">
                      <KeyLink k={n.t.key} className="fk" />
                      <span className="rsum">{n.t.summary}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
      {front && <FrontDetail n={front} props={props} />}
    </section>
  );
}

function lateBy(close: CloseView, due: number): number {
  const order = close.days.map((d) => d.workday);
  const a = order.indexOf(due);
  const b = order.indexOf(close.todayWorkday);
  return a >= 0 && b > a ? b - a : 0;
}

/* ---- C · Sign-off sheet: two stamps per task, never the same hand ---- */

function ChainSheet(props: Named) {
  const { close, nameOf } = props;
  const { path, shown } = chainModel(close, props.viewer, nameOf, props.refusedKey);
  if (shown.length === 0) return null;
  return (
    <section className="chain sheet" aria-labelledby="chain-h">
      <Head path={path} shown={shown.length} />
      <ol className="sheets">
        {shown.map((n) => {
          const { t } = n;
          const signer = t.signedOff ? nameOf(t.signedOff.accountId) : '';
          return (
            <li key={t.id} className={`sheetrow ${n.tone}${n.isFront ? ' front' : ''}`} aria-current={n.isFront ? 'step' : undefined}>
              <span className="nwd">
                {t.workday !== null && t.dueDate && (
                  <>
                    <span className="nwdn">{workdayName(t.workday)}</span> {weekdayDate(t.dueDate)} ·{' '}
                  </>
                )}
                <KeyLink k={t.key} className="fk" />
              </span>
              <strong>{t.summary}</strong>
              <div className="stamps">
                <figure className={`slot${t.prepared ? ' filled' : ''}`}>
                  {t.prepared ? (
                    <Seal state="prepared" initials={initialsOf(n.preparer)} ring={stampDate(t.prepared.at)} label={`Prepared by ${n.preparer}`} />
                  ) : (
                    <span className="blank" aria-hidden="true" />
                  )}
                  <figcaption>{t.prepared ? `Prepared · ${n.mine ? 'you' : n.preparer}` : 'Prepared'}</figcaption>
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
                  <figcaption>{t.signedOff ? `Signed off · ${signer}` : n.refused ? 'Refused · same person' : 'Signed off'}</figcaption>
                </figure>
              </div>
              {t.refusals > 0 && t.signedOff && (
                <span className="sheetnote">
                  {n.preparer || 'The preparer'} was refused {t.refusals === 1 ? 'once' : `${t.refusals} times`} first.
                </span>
              )}
              {n.isFront && (
                <>
                  <span className="ns">
                    {nodeStatus(t, { refused: n.refused, mine: n.mine, preparer: n.preparer, nameOf, justRefused: props.refusedKey === t.key })}
                  </span>
                  <FrontActions {...props} task={t} mine={n.mine} />
                </>
              )}
              {!n.isFront && t.state === 'blocked' && <span className="ns">Waits on {t.openBlockers.join(', ')}</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
