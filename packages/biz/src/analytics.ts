import type { ToolSpec } from './format';
import { abTestResult, abTestSampleSize } from './analytics/ab';
import {
  adPostEngagement,
  attributionModels,
  lineAdsObjective,
  metaAdsetDiagnosis,
} from './analytics/ads';
import {
  customerScoreFormulas,
  loyaltyCardPlan,
  memberHealthReport,
  memberKpi,
  repurchaseUplift,
} from './analytics/member';
import {
  competitorCompare,
  conversionFunnel,
  revenueTargetBackcast,
  storeCheckup,
  storeEfficiency,
} from './analytics/operations';
import { promoNewCustomer } from './analytics/promo';
import { churnRisk, cohortRetention, repurchaseCycle } from './analytics/retention';
import { rfmSegments, singleCustomerView } from './analytics/rfm';
import {
  channelRevenue,
  orderMerge,
  orderTimeHeatmap,
  returnRate,
  weeklyOpsReport,
} from './analytics/sales';
import {
  aiVisibilityScore,
  ga4EventPlan,
  ga4PageDiagnosis,
  gscDropDiagnosis,
  gscQuickWins,
} from './analytics/search';

/** Drops result tables that have no rows, so empty lists do not render as bare headers. */
const hideEmptyTables = (spec: ToolSpec): ToolSpec => ({
  ...spec,
  compute(values) {
    const result = spec.compute(values);
    return result.tables
      ? { ...result, tables: result.tables.filter((t) => t.rows.length > 0) }
      : result;
  },
});

export const tools: readonly ToolSpec[] = [
  abTestResult,
  abTestSampleSize,
  conversionFunnel,
  attributionModels,
  metaAdsetDiagnosis,
  adPostEngagement,
  lineAdsObjective,
  ga4PageDiagnosis,
  ga4EventPlan,
  gscQuickWins,
  gscDropDiagnosis,
  aiVisibilityScore,
  channelRevenue,
  weeklyOpsReport,
  revenueTargetBackcast,
  orderTimeHeatmap,
  orderMerge,
  returnRate,
  competitorCompare,
  storeEfficiency,
  storeCheckup,
  rfmSegments,
  singleCustomerView,
  cohortRetention,
  churnRisk,
  repurchaseCycle,
  repurchaseUplift,
  promoNewCustomer,
  memberKpi,
  memberHealthReport,
  customerScoreFormulas,
  loyaltyCardPlan,
].map(hideEmptyTables);
