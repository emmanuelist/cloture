/** Display formatting. Calendar dates are UTC days; stamps show in the viewer's local time. */
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

export const shortDate = (iso: string) =>
  day(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export const weekdayDate = (iso: string) =>
  day(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

export const longDate = (iso: string) =>
  day(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

export const monthYear = (iso: string) =>
  day(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export const stampTime = (at: string) =>
  new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const stampDay = (at: string) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export const clock = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export const workdayName = (n: number) => (n < 0 ? `WD−${-n}` : `WD${n}`);

/** Saturday or Sunday, for a calendar date (UTC day). */
export const isWeekend = (iso: string) => [0, 6].includes(day(iso).getUTCDay());

/** Keep "US–UK" or "AP-AR" on one line: a word joiner after a dash between two letters. */
export const keepDashes = (text: string) => text.replace(/(\p{L})([-–])(\p{L})/gu, '$1$2⁠$3');
