import { useId } from 'react';

/**
 * The sign-off seal: Cloture's mark for who signed what, and when. Ring
 * lettering, initials at the centre, and a guilloche fill on a signed seal so
 * it reads as a mark of record. Every seal has a text label for screen readers.
 */
export type SealState = 'signed' | 'refused' | 'empty' | 'prepared';

const RING = 'M32,32 m-22,0 a22,22 0 1,1 44,0 a22,22 0 1,1 -44,0';
const GUILLOCHE = Array.from({ length: 12 }, (_, i) => i * 15);

export function Seal({ state, initials = '', ring = '', label }: { state: SealState; initials?: string; ring?: string; label: string }) {
  const id = `ring-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const text =
    state === 'signed'
      ? `SIGNED OFF · ${ring}`
      : state === 'prepared'
        ? `PREPARED · ${ring}`
        : state === 'refused'
          ? 'REFUSED · PREPARER'
          : 'AWAITING SIGN-OFF';
  return (
    <svg className={`seal ${state}`} viewBox="0 0 64 64" role="img" aria-label={label}>
      <defs>
        <path id={id} d={RING} />
      </defs>
      <circle cx="32" cy="32" r="30" className="o" />
      <circle cx="32" cy="32" r="16" className="i" />
      {state === 'signed' &&
        GUILLOCHE.map((deg) => <ellipse key={deg} cx="32" cy="32" rx="14" ry="6" className="gl" transform={`rotate(${deg} 32 32)`} />)}
      <text className="rt">
        <textPath href={`#${id}`}>{text}</textPath>
      </text>
      {state === 'empty' ? <path d="M25 37 H39" className="dash" /> : <text x="32" y="36.5" className="ini">{initials}</text>}
      {state === 'refused' && <path d="M18 46 L46 18" className="strike" />}
    </svg>
  );
}

export const initialsOf = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .slice(0, 2)
    .join('') || '?';
