import type { ToolSpec } from './format';
import { annualLeave } from './taiwan/leave';
import { invoiceLottery } from './taiwan/invoice';
import { overtimePay } from './taiwan/overtime';
import { payroll } from './taiwan/payroll';
import { shiftCheck } from './taiwan/shift';
import { shipDate, shipSla } from './taiwan/shipping';

export const tools: readonly ToolSpec[] = [
  payroll,
  overtimePay,
  annualLeave,
  shiftCheck,
  shipDate,
  shipSla,
  invoiceLottery,
];
