import type { EducationItem, EducationLevel, EducationStatus } from './types.ts';

export const EDUCATION_LEVEL_OPTIONS: readonly EducationLevel[] = [
  'Primary Education',
  'Secondary Education',
  'Higher Secondary Education',
  'Diploma',
  'Undergraduate',
  'Postgraduate',
  'Doctorate / PhD',
  'Professional Certification',
  'Other',
];

export const EDUCATION_STATUS_OPTIONS: readonly EducationStatus[] = [
  'Currently Studying',
  'Graduated',
  'Completed',
  'Discontinued',
  'On Hold',
  'Other',
];

export const MONTH_OPTIONS = [
  { value: '', label: 'Month (optional)' },
  { value: '01', label: 'January' },
  { value: '02', label: 'February' },
  { value: '03', label: 'March' },
  { value: '04', label: 'April' },
  { value: '05', label: 'May' },
  { value: '06', label: 'June' },
  { value: '07', label: 'July' },
  { value: '08', label: 'August' },
  { value: '09', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
] as const;

const MONTH_SHORT_MAP: Record<string, string> = {
  '01': 'Jan',
  '02': 'Feb',
  '03': 'Mar',
  '04': 'Apr',
  '05': 'May',
  '06': 'Jun',
  '07': 'Jul',
  '08': 'Aug',
  '09': 'Sep',
  '10': 'Oct',
  '11': 'Nov',
  '12': 'Dec',
};

export type EducationFilterKey =
  | 'all'
  | 'school'
  | 'higher_secondary'
  | 'undergraduate'
  | 'postgraduate'
  | 'diploma'
  | 'certifications';

export const PUBLIC_EDUCATION_FILTERS: Array<{ key: EducationFilterKey; label: string }> = [
  { key: 'all', label: 'All Education' },
  { key: 'school', label: 'School Education' },
  { key: 'higher_secondary', label: 'Higher Secondary' },
  { key: 'undergraduate', label: 'Undergraduate' },
  { key: 'postgraduate', label: 'Postgraduate' },
  { key: 'diploma', label: 'Diploma' },
  { key: 'certifications', label: 'Certifications' },
];

export function getEducationFilterKey(item: Pick<EducationItem, 'educationLevel'>): EducationFilterKey | null {
  switch (item.educationLevel) {
    case 'Primary Education':
    case 'Secondary Education':
      return 'school';
    case 'Higher Secondary Education':
      return 'higher_secondary';
    case 'Undergraduate':
      return 'undergraduate';
    case 'Postgraduate':
    case 'Doctorate / PhD':
      return 'postgraduate';
    case 'Diploma':
      return 'diploma';
    case 'Professional Certification':
      return 'certifications';
    default:
      return null;
  }
}

export function getDisplayEducationLevel(
  item: Pick<EducationItem, 'educationLevel' | 'customEducationLevel'>,
): string {
  if (item.educationLevel === 'Other') {
    return (item.customEducationLevel || '').trim() || 'Other';
  }
  return item.educationLevel;
}

export function getDisplayEducationStatus(
  item: Pick<EducationItem, 'educationStatus' | 'customStatus' | 'isCurrentlyStudying'>,
): string {
  if (item.isCurrentlyStudying || item.educationStatus === 'Currently Studying') {
    return 'Currently Pursuing';
  }
  if (item.educationStatus === 'Other') {
    return (item.customStatus || '').trim() || 'Other';
  }
  return item.educationStatus;
}

function formatPart(month?: string, year?: string): string {
  const y = (year || '').trim();
  if (!y) return '';
  const m = (month || '').trim();
  const label = m ? MONTH_SHORT_MAP[m] : '';
  return label ? `${label} ${y}` : y;
}

export function formatEducationDateRange(item: Partial<EducationItem>): string {
  const isStudying = Boolean(item.isCurrentlyStudying || item.educationStatus === 'Currently Studying');
  const start = formatPart(item.startMonth, item.startYear);

  if (isStudying) {
    const expected = formatPart(item.expectedGraduationMonth, item.expectedGraduationYear);
    if (start && expected) return `${start} – ${expected} (Expected)`;
    if (expected) return `Expected ${expected}`;
    if (start) return `${start} – Present`;
    return 'In Progress';
  }

  const end = formatPart(item.endMonth, item.endYear);
  if (start && end) return `${start} – ${end}`;
  if (start) return start;
  if (end) return `Completed ${end}`;
  return '';
}

export function computeEducationDurationSpan(item: Partial<EducationItem>): string {
  if (item.courseDuration && item.courseDuration.trim()) {
    return item.courseDuration.trim();
  }
  const sYear = Number.parseInt((item.startYear || '').trim(), 10);
  if (!Number.isFinite(sYear) || sYear < 1900 || sYear > 2200) return '';

  const isStudying = Boolean(item.isCurrentlyStudying || item.educationStatus === 'Currently Studying');
  const eYearRaw = isStudying ? item.expectedGraduationYear : item.endYear;
  const eMonthRaw = isStudying ? item.expectedGraduationMonth : item.endMonth;
  const eYear = Number.parseInt((eYearRaw || '').trim(), 10);
  if (!Number.isFinite(eYear) || eYear < sYear || eYear > 2200) return '';

  const sMonth = Number.parseInt((item.startMonth || '').trim(), 10);
  const eMonth = Number.parseInt((eMonthRaw || '').trim(), 10);

  if (Number.isFinite(sMonth) && sMonth >= 1 && sMonth <= 12 && Number.isFinite(eMonth) && eMonth >= 1 && eMonth <= 12) {
    const totalMonths = (eYear - sYear) * 12 + (eMonth - sMonth);
    if (totalMonths <= 0) return '';
    const yrs = Math.floor(totalMonths / 12);
    const mos = totalMonths % 12;
    if (yrs > 0 && mos > 0) return `${yrs} yr ${mos} mo`;
    if (yrs > 0) return `${yrs} ${yrs === 1 ? 'year' : 'years'}`;
    return `${mos} ${mos === 1 ? 'month' : 'months'}`;
  }

  const diffYears = eYear - sYear;
  if (diffYears <= 0) return '';
  return `${diffYears} ${diffYears === 1 ? 'year' : 'years'}`;
}

export function formatEducationLocation(
  item: Pick<EducationItem, 'location' | 'city' | 'state' | 'country'>,
): string {
  if (item.location && item.location.trim()) return item.location.trim();
  return [item.city, item.state, item.country]
    .map((s) => (s || '').trim())
    .filter(Boolean)
    .join(', ');
}

/**
 * Deterministic ordering for education records:
 * 1. Explicit numeric `sortOrder` ascending
 * 2. `startYear` descending (most recent first)
 * 3. `startMonth` descending (01–12)
 */
export function sortEducationItems<
  T extends Partial<Pick<EducationItem, 'sortOrder' | 'startYear' | 'startMonth'>>,
>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const orderA = Number.isFinite(Number(a.sortOrder)) ? Number(a.sortOrder) : 99;
    const orderB = Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : 99;
    if (orderA !== orderB) return orderA - orderB;

    const yearA = Number.parseInt(String(a.startYear || '').trim(), 10);
    const yearB = Number.parseInt(String(b.startYear || '').trim(), 10);
    const safeYearA = Number.isFinite(yearA) ? yearA : -1;
    const safeYearB = Number.isFinite(yearB) ? yearB : -1;
    if (safeYearA !== safeYearB) return safeYearB - safeYearA;

    const monthA = Number.parseInt(String(a.startMonth || '').trim(), 10);
    const monthB = Number.parseInt(String(b.startMonth || '').trim(), 10);
    const safeMonthA = Number.isFinite(monthA) ? monthA : -1;
    const safeMonthB = Number.isFinite(monthB) ? monthB : -1;
    return safeMonthB - safeMonthA;
  });
}

