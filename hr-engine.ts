/**
 * HR & Admin Enterprise TypeScript Analytics & Motion Engine
 * Strictly typed interfaces, depreciation calculator, budget health classifier, and formatters.
 * Compatible with TypeScript (`tsc --strict`) and browser execution via Babel TypeScript preset.
 */

interface EmployeeRecord {
  id: number;
  employee_id?: string;
  full_name?: string;
  name?: string;
  status?: 'active' | 'probation' | 'resigned' | 'terminated' | string;
  base_salary?: number;
  department_id?: number;
}

interface AssetRecord {
  id: number;
  name: string;
  code?: string;
  purchase_price?: number;
  status?: string;
}

interface BudgetPlanRecord {
  id: number;
  category?: string;
  allocated_amount?: number;
}

interface BudgetTransactionRecord {
  id: number;
  amount?: number;
  type?: 'expense' | 'income' | string;
}

interface SalaryDeductionRecord {
  id: number;
  deduction_amount?: number;
  charge_percent?: number;
  status?: string;
}

interface DeductionTierRule {
  minMonths: number;
  maxMonths: number;
  rate: number;
  labelKm: string;
  labelEn: string;
}

interface DeductionCalculationResult {
  usageDays: number;
  usageMonths: number;
  chargePercent: number;
  totalDeduction: number;
  monthlyDeduction: number;
  tierLabelKm: string;
  tierLabelEn: string;
}

interface ExecutiveMetricsSnapshot {
  activeEmployees: number;
  totalAssets: number;
  totalAssetValueUsd: number;
  budgetAllocatedUsd: number;
  budgetSpentUsd: number;
  budgetUtilizationPct: number;
  budgetStatus: 'healthy' | 'warning' | 'critical';
  totalDeductionsUsd: number;
  deductionCases: number;
}

const TS_DEDUCTION_TIERS: DeductionTierRule[] = [
  { minMonths: 0, maxMonths: 3, rate: 100, labelKm: 'ក្រោម ៣ ខែ (ថ្មី)', labelEn: 'Under 3 Months (New)' },
  { minMonths: 3, maxMonths: 6, rate: 80, labelKm: '៣ – ៦ ខែ', labelEn: '3 – 6 Months' },
  { minMonths: 6, maxMonths: 12, rate: 60, labelKm: '៦ – ១២ ខែ', labelEn: '6 – 12 Months' },
  { minMonths: 12, maxMonths: 24, rate: 40, labelKm: '១ – ២ ឆ្នាំ', labelEn: '1 – 2 Years' },
  { minMonths: 24, maxMonths: 36, rate: 25, labelKm: '២ – ៣ ឆ្នាំ', labelEn: '2 – 3 Years' },
  { minMonths: 36, maxMonths: 9999, rate: 10, labelKm: 'លើស ៣ ឆ្នាំ', labelEn: 'Over 3 Years' }
];

function calculateUsageDeductionTS(
  originalPrice: number,
  issueOrPurchaseDate: string,
  incidentDate: string,
  installments: number = 1
): DeductionCalculationResult {
  const start = new Date(issueOrPurchaseDate || incidentDate || new Date().toISOString());
  const end = new Date(incidentDate || new Date().toISOString());
  const diffMs = Math.max(0, end.getTime() - start.getTime());
  const usageDays = Math.floor(diffMs / 86400000);
  const usageMonths = Math.max(0, Math.round((usageDays / 30.4375) * 10) / 10);

  const matchedTier =
    TS_DEDUCTION_TIERS.find((t) => usageMonths >= t.minMonths && usageMonths < t.maxMonths) ||
    TS_DEDUCTION_TIERS[TS_DEDUCTION_TIERS.length - 1];

  const safePrice = Math.max(0, Number(originalPrice) || 0);
  const safeInstallments = Math.max(1, Math.round(Number(installments) || 1));
  const totalDeduction = Math.round(((safePrice * matchedTier.rate) / 100) * 100) / 100;
  const monthlyDeduction = Math.round((totalDeduction / safeInstallments) * 100) / 100;

  return {
    usageDays,
    usageMonths,
    chargePercent: matchedTier.rate,
    totalDeduction,
    monthlyDeduction,
    tierLabelKm: matchedTier.labelKm,
    tierLabelEn: matchedTier.labelEn
  };
}

function computeExecutiveMetricsTS(dbState: {
  employees?: EmployeeRecord[];
  assets?: AssetRecord[];
  budgetPlans?: BudgetPlanRecord[];
  budgetTransactions?: BudgetTransactionRecord[];
  employeeDeductions?: SalaryDeductionRecord[];
} | null | undefined): ExecutiveMetricsSnapshot {
  const safe = dbState || {};
  const employees = Array.isArray(safe.employees) ? safe.employees : [];
  const assets = Array.isArray(safe.assets) ? safe.assets : [];
  const plans = Array.isArray(safe.budgetPlans) ? safe.budgetPlans : [];
  const txs = Array.isArray(safe.budgetTransactions) ? safe.budgetTransactions : [];
  const deductions = Array.isArray(safe.employeeDeductions) ? safe.employeeDeductions : [];

  const activeEmployees = employees.filter(
    (e) => e.status === 'active' || e.status === 'probation' || !e.status
  ).length;
  const totalAssets = assets.length;
  const totalAssetValueUsd = assets.reduce((sum, a) => sum + (Number(a.purchase_price) || 0), 0);

  const budgetAllocatedUsd = plans.reduce((sum, p) => sum + (Number(p.allocated_amount) || 0), 0);
  const budgetSpentUsd = txs
    .filter((t) => !t.type || t.type === 'expense')
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

  const budgetUtilizationPct =
    budgetAllocatedUsd > 0 ? Math.min(999, Math.round((budgetSpentUsd / budgetAllocatedUsd) * 1000) / 10) : 0;

  const budgetStatus: 'healthy' | 'warning' | 'critical' =
    budgetUtilizationPct >= 95 ? 'critical' : budgetUtilizationPct >= 75 ? 'warning' : 'healthy';

  const totalDeductionsUsd = deductions.reduce((sum, d) => sum + (Number(d.deduction_amount) || 0), 0);

  return {
    activeEmployees,
    totalAssets,
    totalAssetValueUsd: Math.round(totalAssetValueUsd * 100) / 100,
    budgetAllocatedUsd: Math.round(budgetAllocatedUsd * 100) / 100,
    budgetSpentUsd: Math.round(budgetSpentUsd * 100) / 100,
    budgetUtilizationPct,
    budgetStatus,
    totalDeductionsUsd: Math.round(totalDeductionsUsd * 100) / 100,
    deductionCases: deductions.length
  };
}

function formatUsdTabularTS(amount: number): string {
  return '$' + (Number(amount) || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

(window as unknown as Record<string, unknown>).HREngineTS = {
  DEDUCTION_TIERS: TS_DEDUCTION_TIERS,
  calculateUsageDeduction: calculateUsageDeductionTS,
  computeExecutiveMetrics: computeExecutiveMetricsTS,
  formatUsdTabular: formatUsdTabularTS
};
