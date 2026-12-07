import type { CloseView, TaskView } from '../../../src/domain/close';

export type Tone = 'signed' | 'refused' | 'awaiting' | 'ready' | 'blocked';

export interface ChainNode {
  t: TaskView;
  tone: Tone;
  isFront: boolean;
  /** The preparer's display name, or '' if not prepared. */
  preparer: string;
  /** The viewer prepared this task. */
  mine: boolean;
  /** An awaiting task with a refused self sign-off on record. */
  refused: boolean;
  /** Before the front: already signed off. Phones fold these to one line. */
  past: boolean;
}

/** The critical path as drawn: the whole path, and a window of four around the front. */
export function chainModel(
  close: CloseView,
  viewer: string,
  nameOf: (id: string) => string,
  refusedKey: string | null,
): { path: ChainNode[]; shown: ChainNode[] } {
  const byId = new Map(close.tasks.map((t) => [t.id, t]));
  const path = close.criticalPath
    .map((id) => byId.get(id))
    .filter((t): t is TaskView => t !== undefined)
    .map((t, i, all): ChainNode => {
      const refused = t.state === 'awaiting-signoff' && (refusedKey === t.key || t.refusals > 0);
      const tone: Tone = refused
        ? 'refused'
        : t.state === 'signed-off'
          ? 'signed'
          : t.state === 'ready'
            ? 'ready'
            : t.state === 'awaiting-signoff'
              ? 'awaiting'
              : 'blocked';
      return {
        t,
        tone,
        isFront: t.id === close.frontId,
        preparer: t.prepared ? nameOf(t.prepared.accountId) : '',
        mine: t.prepared?.accountId === viewer,
        refused,
        past: close.frontId !== null && i < all.findIndex((x) => x.id === close.frontId),
      };
    });
  const frontAt = close.frontId ? path.findIndex((n) => n.isFront) : path.length - 1;
  const start = Math.max(0, Math.min(frontAt - 1, path.length - 4));
  return { path, shown: path.slice(start, start + 4) };
}
