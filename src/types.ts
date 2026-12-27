export interface ClaimingPlan {
  piaMonthlyCents: number;
  fraAge: number;
  claimAge: number;
  lifeExpectancyAge: number;
  colaPct: number;
  discountRatePct: number;
}
export interface AgeRow {
  claimAge: number;
  factorPct: number;
  monthlyCents: number;
  annualCents: number;
  monthsPaid: number;
  cumulativeCents: number;
  npvCents: number;
}
export interface Analysis {
  plan: ClaimingPlan;
  ages: AgeRow[];
  chosen: AgeRow;
  bestByCumulativeAge: number;
  bestByNpvAge: number;
  gain62To70: { monthlyExtraCents: number; monthlyPctHigher: number };
  breakEvens: { claim62vs67: number | null; claim62vs70: number | null; claimFraVs70: number | null };
  warnings: string[];
  disclaimer: string;
}
