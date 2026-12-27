import { useEffect, useState } from "react";
import type { Analysis, ClaimingPlan } from "../types";

const money = (c: number) =>
  (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export function ClaimingPlanner() {
  const [plan, setPlan] = useState<ClaimingPlan | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/defaults")
      .then((r) => r.json())
      .then(({ defaultPlan }) => setPlan(defaultPlan));
  }, []);

  useEffect(() => {
    if (!plan) return;
    fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(plan),
    })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(Object.values(d.fields || {}).join("; ") || d.error);
        setError("");
        setAnalysis(d.analysis);
      })
      .catch((e) => setError(e.message));
  }, [plan]);

  if (!plan) return <p>Loading sample plan…</p>;
  const field = (label: string, key: keyof ClaimingPlan, scale = 1) => (
    <label>
      {label}
      <input
        type="number"
        value={plan[key] / scale}
        onChange={(e) =>
          setPlan({ ...plan, [key]: scale === 100 ? Math.round(Number(e.target.value) * 100) : Number(e.target.value) })
        }
      />
    </label>
  );

  return (
    <main>
      <h1>Social Security Claiming Planner</h1>
      <p>Sample data only — an illustrative model, not an official estimate or financial advice.</p>
      <form aria-label="Claiming inputs">
        {field("Monthly benefit at full retirement age ($)", "piaMonthlyCents", 100)}
        {field("Full retirement age", "fraAge")}
        {field("Claiming age (highlighted)", "claimAge")}
        {field("Life expectancy age", "lifeExpectancyAge")}
        {field("COLA (%/yr)", "colaPct")}
        {field("Discount rate for NPV (%/yr)", "discountRatePct")}
      </form>
      {error && <p role="alert">{error}</p>}
      {analysis && (
        <section aria-live="polite" aria-label="Claiming results">
          <h2>
            Claiming at {analysis.chosen.claimAge}: {money(analysis.chosen.monthlyCents)}/month (
            {analysis.chosen.factorPct}% of full amount)
          </h2>
          <p>
            Break-even 62 vs 70 at age {analysis.breakEvens.claim62vs70 ?? "never"}; living to{" "}
            {analysis.plan.lifeExpectancyAge}, lifetime dollars favour {analysis.bestByCumulativeAge}, NPV favours{" "}
            {analysis.bestByNpvAge}.
          </p>
          <table>
            <caption>Monthly benefit and lifetime totals by claiming age</caption>
            <thead>
              <tr><th scope="col">Claim age</th><th scope="col">Monthly</th><th scope="col">Lifetime total</th><th scope="col">NPV</th></tr>
            </thead>
            <tbody>
              {analysis.ages.map((r) => (
                <tr key={r.claimAge}>
                  <th scope="row">{r.claimAge}</th>
                  <td>{money(r.monthlyCents)}</td>
                  <td>{money(r.cumulativeCents)}</td>
                  <td>{money(r.npvCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>{analysis.disclaimer}</p>
        </section>
      )}
    </main>
  );
}
