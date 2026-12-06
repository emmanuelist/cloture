/**
 * The sample close: a realistic month-end close for a small group with three
 * entities (US, UK, DE). Seeding turns it into real Jira tasks, labelled
 * `cloture-demo` so the page and the README can say exactly what they are.
 * Task names follow common month-end close checklists and Jira's Financial
 * close template; nothing here is anyone's real data.
 */
import { dateOfWorkday, type IsoDate } from './workdays';

export const SAMPLE_LABEL = 'cloture-demo';

interface SampleTask {
  ref: string;
  summary: string;
  entity: 'US' | 'UK' | 'DE' | 'GROUP';
  workday: number;
  blockedBy?: string[];
}

export const SAMPLE_TASKS: readonly SampleTask[] = [
  { ref: 'payroll', summary: 'Accrue December payroll', entity: 'US', workday: -2 },
  { ref: 'prepaid', summary: 'Prepaid expense amortisation', entity: 'US', workday: -2 },
  { ref: 'cutoff', summary: 'Revenue cut-off review', entity: 'US', workday: -1 },
  { ref: 'ap', summary: 'AP cut-off and unrecorded liabilities', entity: 'UK', workday: -1 },
  { ref: 'bank-us', summary: 'Bank reconciliation, operating account', entity: 'US', workday: 1 },
  { ref: 'bank-uk', summary: 'Bank reconciliation, sterling account', entity: 'UK', workday: 1 },
  { ref: 'fa', summary: 'Fixed asset depreciation', entity: 'DE', workday: 1 },
  { ref: 'ic', summary: 'Intercompany matching US–UK', entity: 'GROUP', workday: 2, blockedBy: ['bank-us', 'bank-uk'] },
  { ref: 'accrued', summary: 'Accrued expenses', entity: 'DE', workday: 2 },
  { ref: 'fx', summary: 'FX revaluation', entity: 'GROUP', workday: 3, blockedBy: ['ic'] },
  { ref: 'consol', summary: 'Consolidation', entity: 'GROUP', workday: 4, blockedBy: ['fx', 'fa', 'accrued'] },
  { ref: 'flux', summary: 'Flux analysis against last month', entity: 'GROUP', workday: 5, blockedBy: ['consol'] },
  { ref: 'pack', summary: 'Management reporting pack', entity: 'GROUP', workday: 5, blockedBy: ['flux', 'cutoff'] },
];

export interface PlannedTask {
  ref: string;
  summary: string;
  dueDate: IsoDate;
  labels: string[];
  blockedBy: string[];
}

/** The sample close dated for the close of the month ending `periodEnd`. */
export function planSample(periodEnd: IsoDate): PlannedTask[] {
  return SAMPLE_TASKS.map((t) => ({
    ref: t.ref,
    summary: t.summary.replace('December', monthName(periodEnd)),
    dueDate: dateOfWorkday(t.workday, periodEnd),
    labels: [SAMPLE_LABEL, `entity-${t.entity.toLowerCase()}`],
    blockedBy: t.blockedBy ?? [],
  }));
}

const monthName = (d: IsoDate) => new Date(`${d}T00:00:00Z`).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' });
