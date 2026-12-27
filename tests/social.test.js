"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { DEFAULT_PLAN, benefitFactor, monthlyBenefitCents, totalsToAge, breakEvenAge, analyze, sensitivity, createStore, validate } = require("../lib/social");

test("default monthly benefits: 62 is 70% of PIA, FRA 100%, 70 is 124%", () => {
  assert.equal(monthlyBenefitCents(DEFAULT_PLAN, 62), 196000);
  assert.equal(monthlyBenefitCents(DEFAULT_PLAN, 67), 280000);
  assert.equal(monthlyBenefitCents(DEFAULT_PLAN, 70), 347200);
});
test("early reduction is two-tier: 36 months at 5/9%, then 5/12%", () => {
  assert.ok(Math.abs(benefitFactor(64, 67) - 0.8) < 1e-9); // 36 mo early = -20%
  assert.ok(Math.abs(benefitFactor(62, 67) - 0.7) < 1e-9); // -20% -10%
  assert.ok(Math.abs(benefitFactor(65, 67) - (1 - 24 * 5 / 900)) < 1e-9);
});
test("delayed credits are 8%/yr and cap at 70", () => {
  assert.ok(Math.abs(benefitFactor(68, 67) - 1.08) < 1e-9);
  assert.ok(Math.abs(benefitFactor(70, 66) - 1.32) < 1e-9);
});
test("waiting 62 to 70 pays 77.1% more per month in the default", () => {
  const a = analyze({});
  assert.equal(a.gain62To70.monthlyExtraCents, 151200);
  assert.equal(a.gain62To70.monthlyPctHigher, 77.1);
});
test("break-even ages in the default are about 81.8 / 83.5 / 85.7", () => {
  const a = analyze({});
  assert.equal(a.breakEvens.claim62vs67, 81.8);
  assert.equal(a.breakEvens.claim62vs70, 83.5);
  assert.equal(a.breakEvens.claimFraVs70, 85.7);
});
test("at life expectancy 88, cumulative favours 69 but NPV favours 66", () => {
  const a = analyze({});
  assert.equal(a.bestByCumulativeAge, 69);
  assert.equal(a.bestByNpvAge, 66);
  assert.ok(a.warnings.some((w) => w.includes("yardstick")));
});
test("short life expectancy favours claiming at 62", () => {
  const s = sensitivity({});
  assert.equal(s[0].lifeExpectancyAge, 75);
  assert.equal(s[0].bestByCumulativeAge, 62);
  assert.equal(s[0].bestByNpvAge, 62);
});
test("long life expectancy favours claiming at 70 on both yardsticks", () => {
  const s = sensitivity({});
  const last = s[s.length - 1];
  assert.equal(last.lifeExpectancyAge, 95);
  assert.equal(last.bestByCumulativeAge, 70);
  assert.equal(last.bestByNpvAge, 70);
});
test("COLA grows cumulative totals; zero COLA is flat multiplication", () => {
  const flat = totalsToAge({ ...DEFAULT_PLAN, colaPct: 0, discountRatePct: 0 }, 67, 68);
  assert.equal(flat.cumulativeCents, 280000 * 12);
  assert.equal(flat.npvCents, flat.cumulativeCents);
  const grown = totalsToAge(DEFAULT_PLAN, 67, 88);
  assert.ok(grown.cumulativeCents > 280000 * 12 * 21);
});
test("NPV is below undiscounted cumulative when discount rate is positive", () => {
  const t = totalsToAge(DEFAULT_PLAN, 62, 88);
  assert.ok(t.npvCents < t.cumulativeCents);
});
test("claiming at 70 warns credits stop; early claiming warns reduction is permanent", () => {
  assert.ok(analyze({ claimAge: 70 }).warnings.some((w) => w.includes("stop at 70")));
  assert.ok(analyze({ claimAge: 62 }).warnings.some((w) => w.includes("permanently reduces")));
});
test("breakEvenAge returns null when later age is not later", () => {
  assert.equal(breakEvenAge(DEFAULT_PLAN, 67, 62), null);
});
test("validation rejects bad ages and life expectancy before claiming", () => {
  assert.throws(() => validate({ claimAge: 61 }), (e) => !!e.errors.claimAge);
  assert.throws(() => validate({ claimAge: 70, lifeExpectancyAge: 70 }), (e) => !!e.errors.lifeExpectancyAge);
  assert.throws(() => validate({ piaMonthlyCents: 1.5 }), (e) => !!e.errors.piaMonthlyCents);
});
test("scenario store adds, lists, deletes, and validates", () => {
  const store = createStore();
  const item = store.add("Wait to 70", { claimAge: 70 });
  assert.equal(store.list().length, 1);
  assert.equal(item.plan.claimAge, 70);
  assert.throws(() => store.add("bad", { claimAge: 99 }));
  assert.equal(store.remove(item.id), true);
  assert.equal(store.remove(999), false);
});
test("every claiming age 62-70 is reported with rising monthly benefit", () => {
  const a = analyze({});
  assert.equal(a.ages.length, 9);
  for (let i = 1; i < a.ages.length; i++)
    assert.ok(a.ages[i].monthlyCents > a.ages[i - 1].monthlyCents);
});
