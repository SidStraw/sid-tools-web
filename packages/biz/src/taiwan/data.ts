/**
 * Taiwan rates, wage tables, calendars and lottery numbers used by the B4 tools.
 *
 * Every dataset carries its official source, the period it applies to and the
 * date it was checked. Update this file when a new year's table is announced;
 * the tools read nothing else. Figures that were not yet announced on the
 * check date are marked `provisional` and the tools say so in their notes.
 */
import type { Source } from '../format';

/** Date every figure in this file was last compared with its source. */
export const CHECKED = '2026-12-20';

const src = (label: string, url: string): Source => ({ label, url, checked: CHECKED });

/** A value that applies to an inclusive ISO date range. */
export interface Dated<T> {
  from: string;
  to: string;
  value: T;
  sources: readonly Source[];
  /** Set when the figure is an estimate pending an official announcement. */
  provisional?: string;
}

export const sources = {
  minimumWage2026: src('勞動部：115 年最低工資', 'https://www.mol.gov.tw/1607/1632/1640/84947/'),
  minimumWage2027: src(
    '勞動部：116 年最低工資審議結果',
    'https://www.mol.gov.tw/1607/1632/1633/99195/',
  ),
  laborShare2026: src(
    '勞保局：115 年勞保與就保保險費分擔金額表',
    'https://www.bli.gov.tw/Files/25696',
  ),
  laborShare2027: src(
    '勞保局：116 年勞保與就保保險費分擔金額表',
    'https://www.bli.gov.tw/Files/26671',
  ),
  laborRate2027: src('勞保局：116 年起勞保費率調整為 13%', 'https://www.bli.gov.tw/0110278.html'),
  gradeChange2027: src(
    '勞動部：116 年投保薪資與月提繳分級表修正',
    'https://www.mol.gov.tw/1607/1632/1633/101409/',
  ),
  occupationalRates: src(
    '勞動部：勞工職業災害保險適用行業別及費率表',
    'https://data.gov.tw/dataset/6262',
  ),
  wageFund: src('勞保局：積欠工資墊償基金提繳', 'https://www.bli.gov.tw/0007337.html'),
  health2026: src(
    '健保署：115 年保險費負擔金額表',
    'https://www.nhi.gov.tw/ch/dl-93508-d686c1e5bad442a08382e5eb648ae512-1.pdf',
  ),
  pension2026: src('勞動部：勞工退休金月提繳分級表', 'https://data.gov.tw/dataset/6274'),
  laborStandardsAct: src(
    '全國法規資料庫：勞動基準法',
    'https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0030001',
  ),
  calendar: src(
    '人事行政總處：政府行政機關辦公日曆表（115、116 年）',
    'https://data.gov.tw/dataset/14718',
  ),
  invoice11509: src(
    '財政部：115 年 9–10 月統一發票中獎號碼',
    'https://www.etax.nat.gov.tw/etw-main/ETW183W2_11509/',
  ),
  invoice11507: src(
    '財政部：115 年 7–8 月統一發票中獎號碼',
    'https://www.etax.nat.gov.tw/etw-main/ETW183W2_11507/',
  ),
} as const;

/** Picks the dataset covering a date, or the nearest one with a flag when none does. */
export function pick<T>(
  list: readonly Dated<T>[],
  date: string,
): { entry: Dated<T>; covered: boolean } {
  const hit = list.find((d) => d.from <= date && date <= d.to);
  if (hit) return { entry: hit, covered: true };
  const first = list[0]!;
  const last = list[list.length - 1]!;
  return { entry: date < first.from ? first : last, covered: false };
}

/** Notes for a date outside the data, or a provisional figure. */
export function coverageNote<T>(
  list: readonly Dated<T>[],
  picked: { entry: Dated<T>; covered: boolean },
  what: string,
): string[] {
  const notes: string[] = [];
  const first = list[0]!;
  const last = list[list.length - 1]!;
  if (!picked.covered)
    notes.push(
      `${what}資料只涵蓋 ${first.from} 到 ${last.to}，這次用 ${picked.entry.from} 起的數字估算，請自行確認。`,
    );
  if (picked.entry.provisional) notes.push(picked.entry.provisional);
  return notes;
}

// ---------------------------------------------------------------- wages

export interface MinimumWage {
  monthly: number;
  hourly: number;
}

export const minimumWage: readonly Dated<MinimumWage>[] = [
  {
    from: '2026-01-01',
    to: '2026-12-31',
    value: { monthly: 29_500, hourly: 196 },
    sources: [sources.minimumWage2026],
  },
  {
    from: '2027-01-01',
    to: '2027-12-31',
    value: { monthly: 30_900, hourly: 205 },
    sources: [sources.minimumWage2027],
  },
];

// ------------------------------------------------------ labor insurance

export interface LaborInsurance {
  /** Ordinary-accident rate actually charged, after deducting employment insurance. */
  ordinaryRate: number;
  employmentRate: number;
  employeeShare: number;
  employerShare: number;
  /** Grades for full-time workers; the first equals the minimum wage. */
  grades: readonly number[];
  /** Extra lower grades for part-time workers paid below the minimum wage. */
  partTimeGrades: readonly number[];
}

const partTimeGrades2026 = [
  11_100, 12_540, 13_500, 15_840, 16_500, 17_280, 17_880, 19_047, 20_008, 21_009, 22_000, 23_100,
  24_000, 25_250, 26_400, 27_600, 28_590,
];
const upperGrades = [31_800, 33_300, 34_800, 36_300, 38_200, 40_100, 42_000, 43_900, 45_800];

export const laborInsurance: readonly Dated<LaborInsurance>[] = [
  {
    from: '2026-01-01',
    to: '2026-12-31',
    value: {
      ordinaryRate: 0.115,
      employmentRate: 0.01,
      employeeShare: 0.2,
      employerShare: 0.7,
      grades: [29_500, 30_300, ...upperGrades],
      partTimeGrades: partTimeGrades2026,
    },
    sources: [sources.laborShare2026],
  },
  {
    from: '2027-01-01',
    to: '2027-12-31',
    value: {
      ordinaryRate: 0.12,
      employmentRate: 0.01,
      employeeShare: 0.2,
      employerShare: 0.7,
      grades: [30_900, ...upperGrades],
      partTimeGrades: [...partTimeGrades2026, 29_500],
    },
    sources: [sources.laborShare2027, sources.laborRate2027, sources.gradeChange2027],
  },
];

// ------------------------------------------- occupational accident insurance

const occupationalUpper = [
  ...upperGrades,
  48_200,
  50_600,
  53_000,
  55_400,
  57_800,
  60_800,
  63_800,
  66_800,
  69_800,
  72_800,
];

/** Grades start at the minimum wage for everyone, part-time included. */
export const occupationalGrades: readonly Dated<readonly number[]>[] = [
  {
    from: '2026-01-01',
    to: '2026-12-31',
    value: [29_500, 30_300, ...occupationalUpper],
    sources: [sources.laborShare2026],
  },
  {
    from: '2027-01-01',
    to: '2027-12-31',
    value: [30_900, ...occupationalUpper],
    sources: [sources.gradeChange2027],
  },
];

export interface IndustryRate {
  key: string;
  label: string;
  /** Industry rate plus the 0.07% commuting rate, as a ratio. */
  rate: number;
}

/**
 * Industries most stores fall under, from the table in force 2025-01-01 for
 * three years. Others can enter the rate printed on their premium bill.
 */
export const industryRates: Dated<readonly IndustryRate[]> = {
  from: '2025-01-01',
  to: '2027-12-31',
  value: [
    { key: 'retail', label: '零售業', rate: 0.0017 },
    { key: 'wholesale', label: '批發業', rate: 0.0019 },
    { key: 'food', label: '住宿業、餐飲業', rate: 0.0019 },
    { key: 'food-manufacturing', label: '食品及飲料製造業', rate: 0.0022 },
    { key: 'apparel', label: '成衣及服飾品製造業', rate: 0.0015 },
    { key: 'warehouse', label: '倉儲業、運輸輔助業', rate: 0.0023 },
    { key: 'courier', label: '郵政及遞送服務業', rate: 0.002 },
    { key: 'software', label: '電腦程式設計、資訊服務業', rate: 0.0012 },
    { key: 'professional', label: '廣告、設計、管理顧問等專業服務業', rate: 0.0015 },
    { key: 'repair', label: '個人及家庭用品維修業', rate: 0.0025 },
    { key: 'other-service', label: '未分類其他服務業', rate: 0.0019 },
  ],
  sources: [sources.occupationalRates],
};

/** Wage arrears fund levy, employer only, on the labor insurance grade. */
export const wageFundRate = 0.00025;

// ------------------------------------------------------ health insurance

export interface HealthInsurance {
  rate: number;
  employeeShare: number;
  employerShare: number;
  /** Average dependants the employer pays for on top of the employee. */
  averageDependants: number;
  /** Dependants beyond this count are free for the employee. */
  maxDependants: number;
  grades: readonly number[];
}

const healthUpper = [
  31_800, 33_300, 34_800, 36_300, 38_200, 40_100, 42_000, 43_900, 45_800, 48_200, 50_600, 53_000,
  55_400, 57_800, 60_800, 63_800, 66_800, 69_800, 72_800, 76_500, 80_200, 83_900, 87_600, 92_100,
  96_600, 101_100, 105_600, 110_100, 115_500, 120_900, 126_300, 131_700, 137_100, 142_500, 147_900,
  150_000, 156_400, 162_800, 169_200, 175_600, 182_000, 189_500, 197_000, 204_500, 212_000, 219_500,
  228_200, 236_900, 245_600, 254_300, 263_000, 273_000, 283_000, 293_000, 303_000, 313_000,
];

export const healthInsurance: readonly Dated<HealthInsurance>[] = [
  {
    from: '2026-01-01',
    to: '2026-12-31',
    value: {
      rate: 0.0517,
      employeeShare: 0.3,
      employerShare: 0.6,
      averageDependants: 0.56,
      maxDependants: 3,
      grades: [29_500, 30_300, ...healthUpper],
    },
    sources: [sources.health2026],
  },
  {
    from: '2027-01-01',
    to: '2027-12-31',
    value: {
      rate: 0.0517,
      employeeShare: 0.3,
      employerShare: 0.6,
      averageDependants: 0.56,
      maxDependants: 3,
      grades: [30_900, ...healthUpper],
    },
    sources: [sources.health2026, sources.minimumWage2027],
    provisional:
      '健保署到 2026-12-20 還沒公告 2027 年的投保金額分級表；這裡沿用 2026 年的費率 5.17%、平均眷口數 0.56 和級距，只依法把最低一級改成最低工資 30,900 元。公告後請改用「健保投保金額」欄位填入實際金額。',
  },
];

// ------------------------------------------------------------- pension

export interface Pension {
  employerMin: number;
  voluntaryMax: number;
  grades: readonly number[];
}

const pensionLower = [
  1_500, 3_000, 4_500, 6_000, 7_500, 8_700, 9_900, 11_100, 12_540, 13_500, 15_840, 16_500, 17_280,
  17_880, 19_047, 20_008, 21_009, 22_000, 23_100, 24_000, 25_250, 26_400, 27_600, 28_590, 29_500,
];
const pensionUpper = [
  31_800, 33_300, 34_800, 36_300, 38_200, 40_100, 42_000, 43_900, 45_800, 48_200, 50_600, 53_000,
  55_400, 57_800, 60_800, 63_800, 66_800, 69_800, 72_800, 76_500, 80_200, 83_900, 87_600, 92_100,
  96_600, 101_100, 105_600, 110_100, 115_500, 120_900, 126_300, 131_700, 137_100, 142_500, 147_900,
  150_000,
];

export const pension: readonly Dated<Pension>[] = [
  {
    from: '2026-01-01',
    to: '2026-12-31',
    value: {
      employerMin: 0.06,
      voluntaryMax: 0.06,
      grades: [...pensionLower, 30_300, ...pensionUpper],
    },
    sources: [sources.pension2026],
  },
  {
    from: '2027-01-01',
    to: '2027-12-31',
    value: {
      employerMin: 0.06,
      voluntaryMax: 0.06,
      grades: [...pensionLower, 30_900, ...pensionUpper],
    },
    sources: [sources.gradeChange2027],
  },
];

/** Smallest grade at or above the amount, capped at the top grade. */
export function gradeFor(grades: readonly number[], amount: number): number {
  return grades.find((g) => g >= amount) ?? grades[grades.length - 1]!;
}

// ------------------------------------------------- Labor Standards Act

/** Article 38 annual leave: [months of service, days]. Ten years on adds a day a year up to 30. */
export const annualLeaveTiers: readonly (readonly [months: number, days: number])[] = [
  [6, 3],
  [12, 7],
  [24, 10],
  [36, 14],
  [60, 15],
];
export const annualLeaveMax = 30;

export function annualLeaveDays(monthsOfService: number): number {
  if (monthsOfService < 6) return 0;
  const years = Math.floor(monthsOfService / 12);
  if (years >= 10) return Math.min(annualLeaveMax, 15 + (years - 9));
  let days = 0;
  for (const [months, d] of annualLeaveTiers) if (monthsOfService >= months) days = d;
  return days;
}

/** Article 24, 32 and 39 overtime multipliers and caps. */
export const overtimeRules = {
  normalDailyHours: 8,
  normalWeeklyHours: 40,
  maxDailyHours: 12,
  monthlyCap: 46,
  /** With union or labour-management meeting consent; then at most 138 per three months. */
  extendedMonthlyCap: 54,
  quarterlyCap: 138,
  /** Weekday overtime: first two hours, then the next two. */
  weekday: [
    [2, 4 / 3],
    [2, 5 / 3],
  ],
  /** Rest day: hours 1–2, 3–8, 9–12. */
  restDay: [
    [2, 4 / 3],
    [6, 5 / 3],
    [4, 8 / 3],
  ],
  /** Holiday or annual leave day: hours 9–10 and 11–12 after the doubled first eight. */
  holidayExtra: [
    [2, 4 / 3],
    [2, 5 / 3],
  ],
  /** Monthly pay is divided by 30 days and 8 hours for the hourly rate. */
  daysPerMonth: 30,
} as const;

/** Article 34 and 35 scheduling limits checked by the shift tool. */
export const scheduleRules = {
  minRestBetweenShifts: 11,
  breakAfterHours: 4,
  minBreakMinutes: 30,
} as const;

// ------------------------------------------------------------ calendar

export interface OfficeCalendar {
  /** Weekdays off: national holidays and their substitute days. */
  holidays: readonly (readonly [date: string, name: string])[];
  /** Weekends that are working days. None in 2026 or 2027. */
  makeupWorkdays: readonly (readonly [date: string, name: string])[];
}

/** From the DGPA office calendar CSVs for ROC 115 and 116. */
export const officeCalendar: Dated<OfficeCalendar> = {
  from: '2026-01-01',
  to: '2027-12-31',
  value: {
    holidays: [
      ['2026-01-01', '開國紀念日'],
      ['2026-02-16', '農曆除夕'],
      ['2026-02-17', '春節'],
      ['2026-02-18', '春節'],
      ['2026-02-19', '春節'],
      ['2026-02-20', '春節補假'],
      ['2026-02-27', '和平紀念日補假'],
      ['2026-04-03', '兒童節補假'],
      ['2026-04-06', '清明節補假'],
      ['2026-05-01', '勞動節'],
      ['2026-06-19', '端午節'],
      ['2026-09-25', '中秋節'],
      ['2026-09-28', '教師節'],
      ['2026-10-09', '國慶日補假'],
      ['2026-10-26', '光復節補假'],
      ['2026-12-25', '行憲紀念日'],
      ['2027-01-01', '開國紀念日'],
      ['2027-02-04', '小年夜'],
      ['2027-02-05', '農曆除夕'],
      ['2027-02-08', '春節'],
      ['2027-02-09', '春節補假'],
      ['2027-02-10', '春節補假'],
      ['2027-03-01', '和平紀念日補假'],
      ['2027-04-05', '清明節'],
      ['2027-04-06', '兒童節補假'],
      ['2027-04-30', '勞動節補假'],
      ['2027-06-09', '端午節'],
      ['2027-09-15', '中秋節'],
      ['2027-09-28', '教師節'],
      ['2027-10-11', '國慶日補假'],
      ['2027-10-25', '光復節'],
      ['2027-12-24', '行憲紀念日補假'],
      ['2027-12-31', '117 年元旦補假'],
    ],
    makeupWorkdays: [],
  },
  sources: [sources.calendar],
};

// ------------------------------------------------------- invoice lottery

export interface InvoiceDraw {
  key: string;
  /** ROC period label, e.g. 115 年 9–10 月. */
  label: string;
  drawDate: string;
  claimFrom: string;
  claimTo: string;
  special: string;
  grand: string;
  first: readonly string[];
  extraSixth: readonly string[];
  source: Source;
}

/** Latest period first. Update after each draw on the 25th of odd months. */
export const invoiceDraws: readonly InvoiceDraw[] = [
  {
    key: '115-09',
    label: '115 年 9–10 月',
    drawDate: '2026-11-25',
    claimFrom: '2026-12-06',
    claimTo: '2027-03-05',
    special: '97606522',
    grand: '76160702',
    first: ['02096005', '28745017', '76740352'],
    extraSixth: [],
    source: sources.invoice11509,
  },
  {
    key: '115-07',
    label: '115 年 7–8 月',
    drawDate: '2026-09-25',
    claimFrom: '2026-10-06',
    claimTo: '2027-01-05',
    special: '89996565',
    grand: '91098182',
    first: ['54348835', '44991397', '06595111'],
    extraSixth: [],
    source: sources.invoice11507,
  },
];

/** Prize ladder: the first-prize suffix length and amount. */
export const invoicePrizes = {
  special: { label: '特別獎', amount: 10_000_000 },
  grand: { label: '特獎', amount: 2_000_000 },
  suffix: [
    { digits: 8, label: '頭獎', amount: 200_000 },
    { digits: 7, label: '二獎', amount: 40_000 },
    { digits: 6, label: '三獎', amount: 10_000 },
    { digits: 5, label: '四獎', amount: 4_000 },
    { digits: 4, label: '五獎', amount: 1_000 },
    { digits: 3, label: '六獎', amount: 200 },
  ],
  extraSixth: { label: '增開六獎', amount: 200 },
} as const;
