import {
  formatMoney,
  formatPercent,
  InputError,
  readNumber,
  readText,
  readToggle,
  type FieldSpec,
  type ToolSpec,
} from '../format';
import { isoDay, requireDay } from './calendar';
import {
  coverageNote,
  gradeFor,
  healthInsurance,
  industryRates,
  laborInsurance,
  minimumWage,
  occupationalGrades,
  pension,
  pick,
  sources,
  wageFundRate,
} from './data';

const fields = [
  {
    key: 'month',
    label: '計薪月份',
    kind: 'date',
    default: '2027-01-01',
    hint: '選該月任一天，用來決定套用哪一年的費率。',
  },
  {
    key: 'type',
    label: '員工類型',
    kind: 'select',
    default: 'full',
    options: [
      { value: 'full', label: '全職' },
      { value: 'part', label: '兼職（部分工時）' },
    ],
  },
  {
    key: 'salary',
    label: '月薪資總額',
    kind: 'money',
    default: '36000',
    unit: '元',
    min: 0,
    max: 10_000_000,
    hint: '本薪加上伙食費、全勤等每月固定的給付。',
  },
  {
    key: 'dependants',
    label: '健保眷屬人數',
    kind: 'integer',
    default: '0',
    unit: '人',
    min: 0,
    max: 20,
  },
  {
    key: 'voluntary',
    label: '勞退自提',
    kind: 'percent',
    default: '0',
    unit: '%',
    min: 0,
    max: 6,
  },
  {
    key: 'industry',
    label: '職災保險行業別',
    kind: 'select',
    default: 'retail',
    options: [
      ...industryRates.value.map((i) => ({
        value: i.key,
        label: `${i.label}（${formatPercent(i.rate, 2)}）`,
      })),
      { value: 'custom', label: '自行輸入費率' },
    ],
  },
  {
    key: 'customRate',
    label: '職災保險費率',
    kind: 'percent',
    default: '0.17',
    unit: '%',
    min: 0,
    max: 5,
    hint: '行業別選「自行輸入費率」時使用，照勞保局繳款單上的費率填。',
  },
  { key: 'employment', label: '參加就業保險', kind: 'toggle', default: 'true' },
  { key: 'health', label: '在這家公司加保健保', kind: 'toggle', default: 'true' },
  {
    key: 'healthGrade',
    label: '健保投保金額',
    kind: 'money',
    default: '0',
    unit: '元',
    min: 0,
    max: 1_000_000,
    hint: '填 0 會依分級表自動帶入；投保單位申報的金額不同時再填。',
  },
] as const satisfies readonly FieldSpec[];

export const payroll: ToolSpec = {
  id: 'payroll-insurance',
  fields,
  compute(values) {
    const date = isoDay(requireDay(readText(values, 'month'), '計薪月份'));
    const partTime = readText(values, 'type') === 'part';
    const salary = readNumber(values, fields, 'salary');
    const dependants = readNumber(values, fields, 'dependants');
    const voluntary = readNumber(values, fields, 'voluntary');
    const customRate = readNumber(values, fields, 'customRate');
    const withEmployment = readToggle(values, 'employment');
    const withHealth = readToggle(values, 'health');
    const healthOverride = readNumber(values, fields, 'healthGrade');
    if (salary === 0) throw new InputError('「月薪資總額」要大於 0。');

    const wagePick = pick(minimumWage, date);
    const laborPick = pick(laborInsurance, date);
    const occPick = pick(occupationalGrades, date);
    const healthPick = pick(healthInsurance, date);
    const pensionPick = pick(pension, date);
    const wage = wagePick.entry.value;
    const labor = laborPick.entry.value;
    const health = healthPick.entry.value;
    const fund = pensionPick.entry.value;

    const industryKey = readText(values, 'industry');
    const industry = industryRates.value.find((i) => i.key === industryKey);
    const occRate = industry?.rate ?? customRate;

    const laborGrades = partTime ? [...labor.partTimeGrades, ...labor.grades] : labor.grades;
    const laborGrade = gradeFor(laborGrades, salary);
    const occGrade = gradeFor(occPick.entry.value, salary);
    const healthGrade = healthOverride > 0 ? healthOverride : gradeFor(health.grades, salary);
    const pensionGrade = gradeFor(fund.grades, salary);

    const share = (grade: number, rate: number, part: number) => Math.round(grade * rate * part);
    const laborEmployee = share(laborGrade, labor.ordinaryRate, labor.employeeShare);
    const laborEmployer = share(laborGrade, labor.ordinaryRate, labor.employerShare);
    const empEmployee = withEmployment
      ? share(laborGrade, labor.employmentRate, labor.employeeShare)
      : 0;
    const empEmployer = withEmployment
      ? share(laborGrade, labor.employmentRate, labor.employerShare)
      : 0;
    const occEmployer = Math.round(occGrade * occRate);
    const wageFund = Math.round(laborGrade * wageFundRate);
    const counted = Math.min(dependants, health.maxDependants);
    const healthEmployee = withHealth
      ? share(healthGrade, health.rate, health.employeeShare) * (1 + counted)
      : 0;
    const healthEmployer = withHealth
      ? share(healthGrade, health.rate, health.employerShare * (1 + health.averageDependants))
      : 0;
    const pensionEmployer = Math.round(pensionGrade * fund.employerMin);
    const pensionEmployee = Math.round(pensionGrade * voluntary);

    const employeeTotal = laborEmployee + empEmployee + healthEmployee + pensionEmployee;
    const employerTotal =
      laborEmployer + empEmployer + occEmployer + wageFund + healthEmployer + pensionEmployer;
    const takeHome = salary - employeeTotal;

    const notes: string[] = [
      ...coverageNote(laborInsurance, laborPick, '勞保'),
      ...coverageNote(healthInsurance, healthPick, '健保'),
      ...coverageNote(pension, pensionPick, '勞退'),
    ];
    if (!industry && occRate === 0) notes.push('職災保險費率是 0，雇主負擔少算了職災保險費。');
    if (!partTime && salary < wage.monthly)
      notes.push(
        `月薪低於最低工資 ${formatMoney(wage.monthly)}。全職人員的勞保、健保都以最低工資那一級投保，月薪也不能低於最低工資。`,
      );
    if (partTime && salary < wage.monthly && withHealth && healthOverride === 0)
      notes.push(`健保投保金額最低是最低工資 ${formatMoney(wage.monthly)}，兼職也一樣。`);
    if (dependants > health.maxDependants)
      notes.push(
        `眷屬超過 ${health.maxDependants} 人時最多算 ${health.maxDependants} 人，第 ${health.maxDependants + 1} 人起不用繳。`,
      );
    if (salary > laborGrades[laborGrades.length - 1]!)
      notes.push(
        `月薪超過勞保最高級 ${formatMoney(laborGrades[laborGrades.length - 1]!)}，勞保和就保都以最高級計算。`,
      );
    notes.push(
      `雇主每付 ${formatMoney(salary)} 薪水，實際成本是 ${formatMoney(salary + employerTotal)}，多 ${formatPercent(employerTotal / salary)}。`,
    );

    return {
      metrics: [
        { label: '員工實領', value: formatMoney(takeHome), note: '扣掉勞保、就保、健保和勞退自提' },
        { label: '雇主每月總成本', value: formatMoney(salary + employerTotal) },
        { label: '員工自付合計', value: formatMoney(employeeTotal) },
        { label: '雇主負擔合計', value: formatMoney(employerTotal), note: '不含薪水' },
      ],
      tables: [
        {
          caption: `${date.slice(0, 7)} 各項保費與提繳`,
          headers: ['項目', '投保級距', '員工自付', '雇主負擔'],
          rows: [
            [
              `勞保普通事故（${formatPercent(labor.ordinaryRate)}）`,
              formatMoney(laborGrade),
              formatMoney(laborEmployee),
              formatMoney(laborEmployer),
            ],
            [
              `就業保險（${formatPercent(labor.employmentRate)}）`,
              withEmployment ? formatMoney(laborGrade) : '未參加',
              formatMoney(empEmployee),
              formatMoney(empEmployer),
            ],
            [
              `職災保險（${formatPercent(occRate, 2)}）`,
              formatMoney(occGrade),
              formatMoney(0),
              formatMoney(occEmployer),
            ],
            [
              `積欠工資墊償基金（${formatPercent(wageFundRate, 3)}）`,
              formatMoney(laborGrade),
              formatMoney(0),
              formatMoney(wageFund),
            ],
            [
              `健保（${formatPercent(health.rate, 2)}，本人加 ${counted} 位眷屬）`,
              withHealth ? formatMoney(healthGrade) : '不在此加保',
              formatMoney(healthEmployee),
              formatMoney(healthEmployer),
            ],
            [
              `勞退（雇主 ${formatPercent(fund.employerMin, 0)}，自提 ${formatPercent(voluntary, 0)}）`,
              formatMoney(pensionGrade),
              formatMoney(pensionEmployee),
              formatMoney(pensionEmployer),
            ],
            ['合計', '', formatMoney(employeeTotal), formatMoney(employerTotal)],
          ],
        },
      ],
      notes,
    };
  },
  limits: [
    '這是員工自付額和雇主負擔的估算，實際金額以投保單位申報和勞保局、健保署的繳款單為準。',
    '勞保、就保由員工負擔 20%、雇主 70%；職災保險和積欠工資墊償基金全由雇主負擔；健保由員工負擔 30%、雇主 60%，雇主另外替平均 0.56 位眷屬付費。',
    '每一項各自四捨五入到元，和官方分擔金額表的算法相同。以整月投保計算，月中到職或離職要按日數另算。',
    '沒有算進二代健保補充保費、薪資所得稅和職業工會投保。',
    '兼職月薪低於最低工資時，勞保可以用部分工時級距；職災保險和健保最低都是最低工資。',
  ],
  sources: [
    sources.laborShare2026,
    sources.laborShare2027,
    sources.laborRate2027,
    sources.gradeChange2027,
    sources.occupationalRates,
    sources.wageFund,
    sources.health2026,
    sources.pension2026,
    sources.minimumWage2026,
    sources.minimumWage2027,
  ],
};
