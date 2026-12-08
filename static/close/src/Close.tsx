import { router } from "@forge/bridge";
import type { CloseView, TaskView } from "../../../src/domain/close";
import type { CloseProject } from "../../../src/domain/contract";
import {
  clock,
  isWeekend,
  keepDashes,
  longDate,
  monthYear,
  shortDate,
  stampDay,
  stampTime,
  weekdayDate,
  workdayName,
} from "./format";
import { ChainOf } from "./ChainSheet";
import { dateOfWorkday } from "../../../src/domain/workdays";
import { initialsOf, Seal } from "./Seal";

export type ActKind = "prepare" | "signOff" | "undoPrepare";
export type Act = (kind: ActKind, key: string) => void;

export interface Notice {
  /** ok: signed off · prepared: a prepare or its undo (not a sign-off, so not green) · refused · info. */
  tone: "ok" | "prepared" | "refused" | "info";
  text: string;
  /** The task the notice is about: shown on that task's card when the sheet draws it. */
  key?: string;
  /** Offer to take back a "prepared" mark just made (F6): until this time (ms since epoch). */
  undoUntil?: number;
}

/** The undo offer after marking a task prepared. */
export function UndoButton({ notice, busyKey, onAct }: { notice: Notice; busyKey: string | null; onAct: Act }) {
  if (!notice.undoUntil || !notice.key) return null;
  const key = notice.key;
  const until = new Date(notice.undoUntil);
  return (
    <button
      type="button"
      className="linkbtn undo"
      disabled={busyKey !== null}
      onClick={() => onAct("undoPrepare", key)}
    >
      {busyKey === key ? "Undoing…" : `Undo until ${clock(until)}`}
      <span className="visually-hidden"> marking {key} prepared</span>
    </button>
  );
}

/** Open and past its due workday. */
export const isOverdue = (t: TaskView, todayWorkday: number) =>
  t.state !== "signed-off" && t.workday !== null && t.workday < todayWorkday;

/** Move focus to a heading without touching the frame's URL. */
const skipTo = (id: string) => (e: { preventDefault: () => void }) => {
  e.preventDefault();
  // The calendar has a table (desktop) and a list (phone); take the one on screen.
  const el = [id, id === "cal-h" ? "days-h" : ""]
    .map((x) => document.getElementById(x))
    .find((x) => x?.offsetParent);
  if (!el) return;
  el.setAttribute("tabindex", "-1");
  el.focus();
  el.scrollIntoView({ block: "start" });
};

function paceText({
  behindWorkdays,
  overdue,
  open,
}: CloseView["pace"]): string {
  if (open === 0) return "";
  if (behindWorkdays > 0)
    return `Critical path ${behindWorkdays} ${behindWorkdays === 1 ? "workday" : "workdays"} behind`;
  return overdue > 0 ? "Critical path on time" : "On schedule";
}

const ordinal = (n: number) =>
  `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

/**
 * When the close ends if the rest of the path keeps its planned spacing: the planned last workday
 * plus how far the front task is behind (F16). Said only when the path is behind.
 */
function projectedFinish(close: CloseView, lastWorkday: number): string {
  const behind = close.pace.behindWorkdays;
  if (behind <= 0) return "";
  const front = close.tasks.find((t) => t.id === close.frontId);
  const end = Math.max(lastWorkday + behind, close.todayWorkday);
  const was = front && front.workday !== null ? `${front.key} was due ${workdayName(front.workday)}. ` : "";
  return `${was}At this pace the close ends ${workdayName(end)}, ${weekdayDate(dateOfWorkday(end, close.periodEnd))}, not ${workdayName(lastWorkday)}.`;
}

/** What WD notation means: WD1 is the first workday after the month end, WD−1 the month's last. */
const workdayTitle = (n: number) =>
  n > 0
    ? `The ${ordinal(n)} workday after the month end`
    : n === -1
      ? "The last workday of the month being closed"
      : `The ${ordinal(-n)}-last workday of the month being closed`;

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
  /** Quiet re-reads have failed: the close on screen may be out of date. */
  stale: boolean;
  onAct: Act;
  onChangeProject: () => void;
  /** Add the sample close, or finish an interrupted setup by adding the links it missed. */
  onLinkSample: () => void;
  linkingSample: boolean;
}

export type Named = Props & { nameOf: (id: string) => string };

/** The one rule Cloture enforces, said the same way wherever the page names it. */
export const RULE = "Nobody signs off their own work.";

/** "MEC-7, MEC-9 and 2 more": long blocker lists stay short on a phone. */
function keyList(keys: readonly string[], max = 3): string {
  if (keys.length <= max) return keys.join(", ");
  return `${keys.slice(0, max - 1).join(", ")} and ${keys.length - (max - 1)} more`;
}

export const times = (n: number) => (n === 1 ? "once" : `${n} times`);

/** A task key that opens the work item in Jira, so every row can be checked at its source. */
export function KeyLink({
  k,
  className = "k",
}: {
  k: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`keylink ${className}`}
      onClick={() => void router.open({ target: "issue", issueKey: k })}
      aria-label={`${k}, open in Jira`}
    >
      {k}
    </button>
  );
}

export function Close(props: Props) {
  const { close, project, names, readAt, notice } = props;
  const nameOf = (id: string) => names[id] ?? "someone";
  const lastWorkday = Math.max(1, ...close.tasks.map((t) => t.workday ?? 1));
  const anySample = close.tasks.some((t) => t.sample);
  // A sample close with no dependency at all is one whose setup stopped before linking: say so, offer the fix.
  const unlinkedSample = close.tasks.length > 1 && close.tasks.every((t) => t.sample && t.blockedBy.length === 0);
  const waiting = close.tasks.filter(
    (t) =>
      t.state === "awaiting-signoff" && t.prepared?.accountId !== props.viewer,
  );
  const todayDay = close.days.find((d) => d.workday === close.todayWorkday);
  const weekend = isWeekend(close.today);
  const pace = paceText(close.pace);
  const finish = projectedFinish(close, lastWorkday);
  const groups = groupByDay(close);
  const rows = calendarRows(close);
  const links = pathLinks(close, rows);
  // Phones list every workday top to bottom; on a late workday "today" is far down, so offer a jump.
  const upcoming = groups.find(
    (g) => g.id !== "none" && Number(g.id) >= close.todayWorkday,
  );
  const jump = upcoming && upcoming !== groups[0] ? upcoming : null;
  // A result about one task is shown where that task is (its card and its calendar row), so it is seen
  // beside the button that was pressed (F2); the live region above still announces it once.
  const noticeInline = notice?.key !== undefined && close.tasks.some((t) => t.key === notice.key);

  return (
    <>
      <nav className="skips" aria-label="Skip to">
        <a href="#waiting-h" onClick={skipTo("waiting-h")}>
          Skip to Waiting for your sign-off
        </a>
        <a href="#cal-h" onClick={skipTo("cal-h")}>
          Skip to the calendar
        </a>
      </nav>
      <header className="field">
        <div className="top">
          <span className="brand">Cloture</span>
          <span className="rule">{RULE}</span>
          <span className="period">
            Close of {monthYear(close.periodEnd)} · {project.name} (
            {project.key})
          </span>
          <button
            type="button"
            className="linkbtn"
            onClick={props.onChangeProject}
          >
            Change project
          </button>
        </div>

        <div className="hero">
          <div className="wd">
            <span className="big" aria-hidden="true">
              {close.todayWorkday < 0
                ? `−${-close.todayWorkday}`
                : close.todayWorkday}
            </span>
            <div>
              <span className="of">
                {close.todayWorkday <= 0
                  ? `Workday ${workdayName(close.todayWorkday)}`
                  : close.todayWorkday > lastWorkday
                    ? `Workday ${close.todayWorkday} · planned to end on ${workdayName(lastWorkday)}`
                    : close.pace.behindWorkdays > 0
                      ? `Workday ${close.todayWorkday} of ${lastWorkday} planned`
                      : `Workday ${close.todayWorkday} of ${lastWorkday}`}
              </span>
              <span className="date">
                {longDate(close.today)}
                {weekend &&
                  todayDay &&
                  ` · weekend, ${workdayName(todayDay.workday)} is ${weekdayDate(todayDay.date)}`}
              </span>
              {pace && (
                <span
                  className={`pace${close.pace.behindWorkdays > 0 ? " behind" : ""}`}
                >
                  {pace}
                  {close.pace.overdue > 0 && (
                    <>
                      {" · "}
                      <a href="#cal-h" className="overdue" onClick={skipTo("cal-h")}>
                        {close.pace.overdue} overdue
                      </a>
                    </>
                  )}
                </span>
              )}
              {finish && <span className="finish">{finish}</span>}
            </div>
          </div>
          <div className="headline">
            <h1>{keepDashes(close.headline.title)}</h1>
            <p className="sub">{close.headline.detail}</p>
            {waiting.length > 0 && (
              <a href="#waiting-h" className="queue" onClick={skipTo("waiting-h")}>
                {waiting.length} {waiting.length === 1 ? "task is" : "tasks are"} waiting for your sign-off
                <span aria-hidden="true"> ↓</span>
              </a>
            )}
          </div>
        </div>

        <ChainOf {...props} nameOf={nameOf} />

        <div className="fieldfoot">
          <dl className="counts">
            <div className="c-signed">
              <dt>Signed off</dt>
              <dd>{close.counts.signedOff}</dd>
            </div>
            <div className="c-awaiting">
              <dt>Awaiting sign-off</dt>
              <dd>{close.counts.awaiting}</dd>
            </div>
            <div className="c-ready">
              <dt>Ready to prepare</dt>
              <dd>{close.counts.ready}</dd>
            </div>
            <div className="c-blocked">
              <dt>Blocked</dt>
              <dd>{close.counts.blocked}</dd>
            </div>
          </dl>
          <div className="provenance">
            <p className="tally">
              {close.tasks.length} {close.tasks.length === 1 ? "task" : "tasks"}{" "}
              in this close
              {close.counts.refusals > 0 && (
                <span className="refnote">
                  {" "}
                  · {close.counts.refusals} self sign-
                  {close.counts.refusals === 1 ? "off" : "offs"} refused
                </span>
              )}
            </p>
            <p className="read">
              {props.stale ? (
                <span className="stale">
                  Couldn’t refresh since {clock(readAt)}; showing the last read.
                </span>
              ) : (
                <>Tasks read from Jira at {clock(readAt)}</>
              )}{" "}
              · sign-offs from Cloture’s ledger
              {anySample &&
                " · sample close: tasks labelled cloture-demo were created by Cloture in Jira"}
            </p>
            {!anySample && (
              <p className="read">
                Trying Cloture out? Add a sample close: 13 tasks labelled cloture-demo, created in {project.key} beside your own.{" "}
                <button type="button" className="linkbtn" disabled={props.linkingSample} onClick={props.onLinkSample}>
                  {props.linkingSample ? "Adding 13 tasks to Jira…" : "Add the sample close"}
                </button>
              </p>
            )}
            {unlinkedSample && (
              <p className="read">
                The sample close is missing its dependencies, so no task waits on another.{" "}
                <button type="button" className="linkbtn" disabled={props.linkingSample} onClick={props.onLinkSample}>
                  {props.linkingSample ? "Linking the sample tasks…" : "Link the sample tasks"}
                </button>
              </p>
            )}
          </div>
        </div>
      </header>

      <main aria-busy={props.busyKey !== null}>
        <div className="notice-slot" aria-live="polite" aria-atomic="true">
          {notice && (
            <p
              className={`notice ${notice.tone}${noticeInline ? " visually-hidden" : ""}`}
            >
              {notice.text}{" "}
              {!noticeInline && <UndoButton notice={notice} busyKey={props.busyKey} onAct={props.onAct} />}
            </p>
          )}
        </div>

        <section
          className={`panel${waiting.length === 0 ? " quiet" : ""}`}
          aria-labelledby="waiting-h"
        >
          <h2 id="waiting-h">Waiting for your sign-off</h2>
          {waiting.length === 0 ? (
            <p>
              Nothing is waiting for you. Tasks you prepared need someone else.
            </p>
          ) : (
            <ul>
              {waiting.map((t) => (
                <li key={t.id}>
                  <div>
                    <KeyLink k={t.key} />
                    <strong>{t.summary}</strong>
                    <span>
                      Prepared by {nameOf(t.prepared?.accountId ?? "")}
                      {t.onCriticalPath && " · on the critical path"}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`btn${t.id === close.frontId ? " primary" : ""}`}
                    disabled={props.busyKey !== null}
                    aria-label={`Sign off ${t.key}`}
                    onClick={() => props.onAct("signOff", t.key)}
                  >
                    {props.busyKey === t.key ? "Signing…" : "Sign off"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="calendar" aria-labelledby="cal-h">
          <div className="calhead">
            <h2 id="cal-h">The close by workday</h2>
            <Legend />
          </div>
          <table>
            <caption className="visually-hidden">
              Close tasks for {monthYear(close.periodEnd)}, with the workday
              each is due and its sign-off
            </caption>
            <thead>
              <tr>
                <th scope="col">Task</th>
                {close.days.map((d) => (
                  <th
                    key={d.workday}
                    scope="col"
                    className={`d${d.workday === close.todayWorkday ? " today" : ""}`}
                    aria-current={
                      d.workday === close.todayWorkday ? "date" : undefined
                    }
                  >
                    <abbr title={workdayTitle(d.workday)}>{workdayName(d.workday)}</abbr>
                    <small>{shortDate(d.date)}</small>
                  </th>
                ))}
                <th scope="col">Sign-off</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <th scope="row" className="t">
                    <KeyLink k={t.key} />
                    <span className="title">{keepDashes(t.summary)}</span>
                    {t.entity && <span className="e">{t.entity}</span>}
                    {isOverdue(t, close.todayWorkday) && (
                      <span className="late">overdue</span>
                    )}
                  </th>
                  {close.days.map((d) => (
                    <td
                      key={d.workday}
                      className={`d${d.workday === close.todayWorkday ? " today" : ""}`}
                    >
                      {[...(links.get(`${t.id}:${d.workday}`) ?? [])].map((s) => (
                        <i key={s} className={`cx ${s}`} aria-hidden="true" />
                      ))}
                      {t.workday === d.workday && (
                        <>
                          <b
                            className={`mk ${t.state}${t.onCriticalPath ? " crit" : ""}`}
                            aria-hidden="true"
                          />
                          <span className="visually-hidden">
                            Due {workdayName(d.workday)}
                            {t.onCriticalPath ? ", critical path" : ""}
                          </span>
                        </>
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

        <section className="days" aria-labelledby="days-h">
          <div className="calhead">
            <h2 id="days-h">The close by workday</h2>
          </div>
          {jump && (
            <button
              type="button"
              className="btn small jump"
              onClick={() =>
                document
                  .getElementById(`day-${jump.id}`)
                  ?.scrollIntoView({ block: "start" })
              }
            >
              {jump.today
                ? `Go to today, ${jump.wd}`
                : `Go to the next due day, ${jump.wd}`}
            </button>
          )}
          {groups.map(({ id, wd, date, tasks, today }) => (
            <section
              className={`day${today ? " today" : ""}`}
              key={id}
              aria-labelledby={`day-${id}`}
            >
              <h3 id={`day-${id}`}>
                {wd ? <span className="wdn">{wd}</span> : null}
                {date}
                {today && <span className="todaytag">today</span>}
              </h3>
              <ul>
                {tasks.map((t) => (
                  <li key={t.id}>
                    <div className="mt">
                      <KeyLink k={t.key} />
                      {t.entity && <span className="e">{t.entity}</span>}
                      {t.onCriticalPath && (
                        <span className="crittag">critical path</span>
                      )}
                      {isOverdue(t, close.todayWorkday) && (
                        <span className="late">overdue</span>
                      )}
                      <span className="title">{keepDashes(t.summary)}</span>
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

export function nodeStatus(
  t: TaskView,
  o: {
    refused: boolean;
    mine: boolean;
    preparer: string;
    nameOf: (id: string) => string;
    justRefused: boolean;
  },
): string {
  if (o.refused) {
    const who = o.mine ? "you" : o.preparer;
    const tried = o.justRefused
      ? "just tried to sign it off"
      : `tried to sign it off ${times(Math.max(1, t.refusals))}`;
    return `Refused: ${who} prepared it and ${tried}. ${o.mine ? "Ask someone else to sign it off." : "Anyone else can sign it off."}`;
  }
  if (t.state === "signed-off" && t.signedOff)
    return `Signed off by ${o.nameOf(t.signedOff.accountId)} · ${stampTime(t.signedOff.at)}`;
  if (t.state === "awaiting-signoff") {
    return o.mine
      ? "You prepared this, so someone else has to sign it off."
      : `Prepared by ${o.preparer}. Anyone but ${o.preparer} can sign it off.`;
  }
  if (t.state === "ready") return "Ready to prepare now";
  return `Waits on ${keyList(t.openBlockers)}`;
}

export function FrontActions({
  task,
  mine,
  busyKey,
  onAct,
}: Props & { task: TaskView; mine: boolean }) {
  const busy = busyKey !== null;
  if (task.state === "awaiting-signoff") {
    // The preparer may still try, so the refusal can be seen; the label says what will happen (D-014).
    const refused = task.refusals > 0;
    if (mine && refused) {
      // The refusal is on record; what the preparer needs now is a reviewer (F5).
      return (
        <div className="actions">
          <button
            type="button"
            className="btn secondary"
            onClick={() => void router.open({ target: "issue", issueKey: task.key })}
          >
            Open {task.key} in Jira
          </button>
          <button
            type="button"
            className="linkbtn"
            disabled={busy}
            onClick={() => onAct("signOff", task.key)}
          >
            {busyKey === task.key ? "Signing…" : "Try to sign off again"}
          </button>
        </div>
      );
    }
    return (
      <div className="actions">
        <button
          type="button"
          className={`btn ${mine ? "secondary" : "primary"}`}
          disabled={busy}
          aria-describedby={mine && !refused ? `why-${task.id}` : undefined}
          onClick={() => onAct("signOff", task.key)}
        >
          {busyKey === task.key
            ? "Signing…"
            : mine
              ? `Try to sign off ${task.key}`
              : `Sign off ${task.key}`}
        </button>
        {mine && !refused && (
          <span className="why" id={`why-${task.id}`}>
            Cloture will refuse: you prepared it.
          </span>
        )}
      </div>
    );
  }
  if (task.state === "ready") {
    return (
      <div className="actions">
        <button
          type="button"
          className="btn primary"
          disabled={busy}
          onClick={() => onAct("prepare", task.key)}
        >
          {busyKey === task.key ? "Saving…" : `Mark ${task.key} prepared`}
        </button>
      </div>
    );
  }
  return null;
}

function SignOffCell({
  task: t,
  nameOf,
  viewer,
  busyKey,
  onAct,
  landKey,
  refusedKey,
  notice,
}: Named & { task: TaskView }) {
  const mine = t.prepared?.accountId === viewer;
  const preparer = t.prepared ? (mine ? "you" : nameOf(t.prepared.accountId)) : "";
  const canSign =
    t.state === "awaiting-signoff" && t.prepared?.accountId !== viewer;
  const refused =
    t.state === "awaiting-signoff" && (t.refusals > 0 || refusedKey === t.key);
  return (
    <div className="so">
      {t.state === "signed-off" && t.signedOff ? (
        <span className={`sealbox-sm${landKey === t.key ? " land" : ""}`}>
          <Seal
            state="signed"
            initials={initialsOf(nameOf(t.signedOff.accountId))}
            ring={shortDate(t.signedOff.at.slice(0, 10)).toUpperCase()}
            label={`Signed off by ${nameOf(t.signedOff.accountId)}`}
          />
        </span>
      ) : refused ? (
        <Seal
          state="refused"
          initials={initialsOf(t.prepared ? nameOf(t.prepared.accountId) : "")}
          label={`Refused: ${mine ? "you" : preparer} prepared this task and tried to sign it off`}
        />
      ) : t.state === "awaiting-signoff" ? (
        <span className="blank-sm" role="img" aria-label="Awaiting sign-off" />
      ) : (
        <span className="noseal" aria-hidden="true" />
      )}
      <div className="sotext">
        {t.prepared ? (
          <span className="att">
            Prepared by {mine ? "you" : <b>{preparer}</b>} ·{" "}
            <time dateTime={t.prepared.at} title={stampTime(t.prepared.at)}>
              {stampDay(t.prepared.at)}
            </time>
          </span>
        ) : (
          <span className="att">Not prepared · {t.assignee ? `assigned to ${t.assignee}` : "unassigned"}</span>
        )}
        <span className={`state ${t.state}`}>
          {t.state === "signed-off" && t.signedOff
            ? `Signed off by ${nameOf(t.signedOff.accountId)} · ${stampTime(t.signedOff.at)}`
            : t.state === "awaiting-signoff"
              ? `Awaiting sign-off · anyone but ${preparer}`
              : t.state === "blocked"
                ? t.prepared
                  ? `Waits on ${keyList(t.openBlockers)} before sign-off`
                  : `Waits on ${keyList(t.openBlockers)}`
                : "Ready to prepare"}
        </span>
        {t.refusals > 0 && t.state !== "signed-off" && (
          <span className="refusals">
            Self sign-off refused {times(t.refusals)}
          </span>
        )}
        {(canSign || t.state === "ready") && (
          <span className="rowact">
            <button
              type="button"
              className="btn small"
              disabled={busyKey !== null}
              aria-label={
                canSign ? `Sign off ${t.key}` : `Mark ${t.key} prepared`
              }
              onClick={() => onAct(canSign ? "signOff" : "prepare", t.key)}
            >
              {busyKey === t.key
                ? "Saving…"
                : canSign
                  ? "Sign off"
                  : "Mark prepared"}
            </button>
          </span>
        )}
        {notice?.key === t.key && (
          <p className={`rowmsg ${notice.tone}`}>
            <span aria-hidden="true">{notice.text.replace(`${t.key}: `, "")}</span>{" "}
            <UndoButton notice={notice} busyKey={busyKey} onAct={onAct} />
          </p>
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
        Awaiting sign-off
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

type Seg = "u" | "d" | "l" | "r";

/**
 * Calendar rows: by due workday, and within a day the critical-path task first, so a connector
 * coming down a day's column reaches its task before passing any other task due that day.
 */
function calendarRows(close: CloseView): TaskView[] {
  const wd = (t: TaskView) => t.workday ?? Number.POSITIVE_INFINITY;
  return [...close.tasks].sort((a, b) => wd(a) - wd(b) || Number(b.onCriticalPath) - Number(a.onCriticalPath));
}

/**
 * The critical path drawn in the calendar (F10): from each path task's mark, across its own row to
 * the due day of the task that waits on it, then down that day's column to that task's mark. A
 * line therefore never runs through another task's mark. Returns, per "taskId:workday" cell, which
 * half-segments to draw from the cell's centre: up, down, left, right.
 */
function pathLinks(close: CloseView, rows: readonly TaskView[]): Map<string, Set<Seg>> {
  const out = new Map<string, Set<Seg>>();
  const add = (id: string, wd: number, s: Seg) => {
    const k = `${id}:${wd}`;
    const set = out.get(k) ?? new Set<Seg>();
    set.add(s);
    out.set(k, set);
  };
  const index = new Map(rows.map((t, i) => [t.id, i]));
  const byId = new Map(rows.map((t) => [t.id, t]));
  for (let k = 1; k < close.criticalPath.length; k++) {
    const p = byId.get(close.criticalPath[k - 1] ?? "");
    const r = byId.get(close.criticalPath[k] ?? "");
    if (!p || !r || p.workday === null || r.workday === null) continue;
    const ip = index.get(p.id) ?? 0;
    const ir = index.get(r.id) ?? 0;
    const down = ir > ip;
    if (r.workday !== p.workday) {
      const right = r.workday > p.workday;
      add(p.id, p.workday, right ? "r" : "l");
      for (const d of close.days) {
        if (d.workday > Math.min(p.workday, r.workday) && d.workday < Math.max(p.workday, r.workday)) {
          add(p.id, d.workday, "l");
          add(p.id, d.workday, "r");
        }
      }
      add(p.id, r.workday, right ? "l" : "r");
    }
    if (ip !== ir) {
      add(p.id, r.workday, down ? "d" : "u");
      for (let j = Math.min(ip, ir) + 1; j < Math.max(ip, ir); j++) {
        const mid = rows[j];
        if (mid) {
          add(mid.id, r.workday, "u");
          add(mid.id, r.workday, "d");
        }
      }
      add(r.id, r.workday, down ? "u" : "d");
    }
  }
  return out;
}

function groupByDay(close: CloseView) {
  const groups = new Map<
    string,
    {
      id: string;
      wd: string | null;
      date: string;
      tasks: TaskView[];
      today: boolean;
    }
  >();
  for (const t of close.tasks) {
    const id = t.workday === null ? "none" : String(t.workday);
    const g = groups.get(id) ?? {
      id,
      wd: t.workday === null ? null : workdayName(t.workday),
      date:
        t.dueDate && t.workday !== null
          ? weekdayDate(t.dueDate)
          : "No due date",
      tasks: [],
      today: t.workday === close.todayWorkday,
    };
    g.tasks.push(t);
    groups.set(id, g);
  }
  return [...groups.values()];
}
