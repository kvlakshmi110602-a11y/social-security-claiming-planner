"use strict";
/**
 * Social Security Claiming Planner — pure core logic.
 * Sample/illustrative model only: not an SSA estimate, not financial advice.
 * Adjustment model (simplified, whole-year claiming ages, FRA input):
 *  - Early: first 36 months before FRA reduce 5/9% per month,
 *    additional months reduce 5/12% per month.
 *  - Delayed past FRA: +8% per year (2/3% per month), capped at age 70.
 * Money is integer cents. COLA compounds annually from claiming;
 * NPV discounts monthly payments back to age 62.
 */
const DEFAULT_PLAN = {
  piaMonthlyCents: 280000, // $2,800/mo at full retirement age (sample)
  fraAge: 67,
  claimAge: 67,
  lifeExpectancyAge: 88,
  colaPct: 2.5,
  discountRatePct: 3,
};
const DISCLAIMER =
  "Illustrative sample model only — not an official Social Security estimate and not financial advice. Full retirement age depends on birth year; taxes, earnings test, spousal/survivor benefits, and Medicare premiums are not modelled.";

function validate(input) {
  const plan = { ...DEFAULT_PLAN, ...(input || {}) };
  const errors = {};
  const intIn = (f, lo, hi) => {
    if (!Number.isInteger(plan[f]) || plan[f] < lo || plan[f] > hi)
      errors[f] = `${f} must be a whole number between ${lo} and ${hi}`;
  };
  const numIn = (f, lo, hi) => {
    if (typeof plan[f] !== "number" || !Number.isFinite(plan[f]) || plan[f] < lo || plan[f] > hi)
      errors[f] = `${f} must be a number between ${lo} and ${hi}`;
  };
  intIn("piaMonthlyCents", 10000, 1000000);
  intIn("fraAge", 66, 67);
  intIn("claimAge", 62, 70);
  intIn("lifeExpectancyAge", 63, 105);
  numIn("colaPct", 0, 8);
  numIn("discountRatePct", 0, 12);
  if (!errors.lifeExpectancyAge && !errors.claimAge && plan.lifeExpectancyAge <= plan.claimAge)
    errors.lifeExpectancyAge = "lifeExpectancyAge must be after claimAge";
  if (Object.keys(errors).length) {
    const e = new Error("Validation failed");
    e.errors = errors;
    throw e;
  }
  return plan;
}

/** Benefit factor vs PIA for claiming at claimAge with given FRA. */
function benefitFactor(claimAge, fraAge) {
  const monthsDiff = Math.round((claimAge - fraAge) * 12);
  if (monthsDiff < 0) {
    const early = -monthsDiff;
    const first = Math.min(early, 36) * (5 / 900); // 5/9% per month
    const rest = Math.max(0, early - 36) * (5 / 1200); // 5/12% per month
    return 1 - first - rest;
  }
  const delayedMonths = Math.min(monthsDiff, Math.round((70 - fraAge) * 12));
  return 1 + delayedMonths * (2 / 300); // 2/3% per month = 8%/yr
}

function monthlyBenefitCents(plan, claimAge) {
  return Math.round(plan.piaMonthlyCents * benefitFactor(claimAge, plan.fraAge));
}

/** Cumulative (COLA-grown) and NPV (discounted to age 62) totals to an age. */
function totalsToAge(plan, claimAge, endAge) {
  const base = monthlyBenefitCents(plan, claimAge);
  const cola = plan.colaPct / 100;
  const discMonthly = Math.pow(1 + plan.discountRatePct / 100, 1 / 12) - 1;
  let cumulative = 0;
  let npv = 0;
  const months = Math.max(0, Math.round((endAge - claimAge) * 12));
  for (let m = 0; m < months; m++) {
    const yearsSinceClaim = Math.floor(m / 12);
    const payment = base * Math.pow(1 + cola, yearsSinceClaim);
    cumulative += payment;
    const monthsFrom62 = Math.round((claimAge - 62) * 12) + m;
    npv += payment / Math.pow(1 + discMonthly, monthsFrom62);
  }
  return {
    monthsPaid: months,
    cumulativeCents: Math.round(cumulative),
    npvCents: Math.round(npv),
  };
}

/** Age (in years, 1 decimal) when claiming at laterAge overtakes earlierAge
 *  in cumulative COLA-grown dollars; null if not by age 105. */
function breakEvenAge(plan, earlierAge, laterAge) {
  if (laterAge <= earlierAge) return null;
  for (let ageMonths = laterAge * 12; ageMonths <= 105 * 12; ageMonths++) {
    const endAge = ageMonths / 12;
    const early = totalsToAge(plan, earlierAge, endAge).cumulativeCents;
    const late = totalsToAge(plan, laterAge, endAge).cumulativeCents;
    if (late >= early) return Math.round(endAge * 10) / 10;
  }
  return null;
}

function analyze(input) {
  const plan = validate(input);
  const ages = [];
  for (let age = 62; age <= 70; age++) {
    const monthly = monthlyBenefitCents(plan, age);
    const totals = totalsToAge(plan, age, plan.lifeExpectancyAge);
    ages.push({
      claimAge: age,
      factorPct: Math.round(benefitFactor(age, plan.fraAge) * 1000) / 10,
      monthlyCents: monthly,
      annualCents: monthly * 12,
      ...totals,
    });
  }
  const chosen = ages.find((a) => a.claimAge === plan.claimAge);
  const bestByCumulative = ages.reduce((b, a) => (a.cumulativeCents > b.cumulativeCents ? a : b));
  const bestByNpv = ages.reduce((b, a) => (a.npvCents > b.npvCents ? a : b));
  const at62 = ages[0];
  const at70 = ages[ages.length - 1];
  const warnings = [];
  if (plan.claimAge < plan.fraAge)
    warnings.push(
      `Claiming at ${plan.claimAge} permanently reduces the monthly benefit to ${chosen.factorPct}% of the full-retirement amount in this model — the reduction does not step back up at full retirement age.`
    );
  if (plan.claimAge === 70)
    warnings.push("Delayed retirement credits stop at 70 in this model — waiting past 70 adds no further increase.");
  if (bestByCumulative.claimAge !== bestByNpv.claimAge)
    warnings.push(
      `Undiscounted lifetime dollars favour claiming at ${bestByCumulative.claimAge}, but NPV (which values earlier dollars more) favours ${bestByNpv.claimAge} — the 'best' age depends on the yardstick.`
    );
  warnings.push(
    "Break-even ages assume you live long enough to reach them; health, other income, taxes, and survivor benefits can change the right answer and are not modelled."
  );
  return {
    plan,
    ages,
    chosen,
    bestByCumulativeAge: bestByCumulative.claimAge,
    bestByNpvAge: bestByNpv.claimAge,
    gain62To70: {
      monthlyExtraCents: at70.monthlyCents - at62.monthlyCents,
      monthlyPctHigher: Math.round(((at70.monthlyCents / at62.monthlyCents) - 1) * 1000) / 10,
    },
    breakEvens: {
      claim62vs67: breakEvenAge(plan, 62, Math.min(67, Math.max(62, plan.fraAge))),
      claim62vs70: breakEvenAge(plan, 62, 70),
      claimFraVs70: breakEvenAge(plan, plan.fraAge, 70),
    },
    warnings,
    disclaimer: DISCLAIMER,
  };
}

/** Best claiming age at several life expectancies (cumulative + NPV). */
function sensitivity(input) {
  const plan = validate(input);
  return [75, 80, 85, 90, 95].map((lifeExpectancyAge) => {
    const rows = [];
    for (let age = 62; age <= 70; age++) rows.push({ age, ...totalsToAge(plan, age, lifeExpectancyAge) });
    const bestCum = rows.reduce((b, r) => (r.cumulativeCents > b.cumulativeCents ? r : b));
    const bestNpv = rows.reduce((b, r) => (r.npvCents > b.npvCents ? r : b));
    return {
      lifeExpectancyAge,
      bestByCumulativeAge: bestCum.age,
      bestCumulativeCents: bestCum.cumulativeCents,
      bestByNpvAge: bestNpv.age,
      bestNpvCents: bestNpv.npvCents,
    };
  });
}

function createStore() {
  let nextId = 1;
  const items = [];
  return {
    list: () => items.slice(),
    add(name, planInput) {
      const plan = validate(planInput);
      const item = { id: nextId++, name: String(name || `Scenario ${nextId - 1}`).slice(0, 80), plan };
      items.push(item);
      return item;
    },
    remove(id) {
      const i = items.findIndex((x) => x.id === Number(id));
      if (i < 0) return false;
      items.splice(i, 1);
      return true;
    },
  };
}

module.exports = { DEFAULT_PLAN, DISCLAIMER, validate, benefitFactor, monthlyBenefitCents, totalsToAge, breakEvenAge, analyze, sensitivity, createStore };
