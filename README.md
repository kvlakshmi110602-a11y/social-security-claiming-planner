# Social Security Claiming Planner

A full-stack sample project by **Venkata Lakshmi Kothapalli** (Full Stack Developer, United States) that compares claiming Social Security at every age from 62 to 70 — early-claiming reductions, delayed retirement credits, COLA-grown lifetime totals, NPV, break-even ages, and how the "best" claiming age shifts with life expectancy.

> **Sample data only.** This is an illustrative model, not an official Social Security estimate and not financial advice. Full retirement age depends on birth year; taxes, the earnings test, spousal/survivor benefits, and Medicare premiums are not modelled. No real customer or company data is used.

## What it does

Default example: a **$2,800/month** benefit at full retirement age 67, life expectancy 88, 2.5% COLA, 3% discount rate.

- Claiming at **62 pays $1,960/month (70% of the full amount)**; at **70 it pays $3,472/month (124%)** — waiting pays **$1,512/month more, 77.1% higher**.
- Break-even ages: 62 vs 67 at about **81.8**, 62 vs 70 at **83.5**, 67 vs 70 at **85.7** — you must live past those ages for waiting to win on cumulative dollars.
- Living to 88, undiscounted lifetime dollars favour claiming at **69**, but NPV (earlier dollars are worth more) favours **66** — the tool shows both yardsticks instead of pretending there is one answer.
- Life-expectancy sensitivity: live to 75–80 and claiming at 62 wins on both yardsticks; live to 95 and claiming at 70 wins on both.
- Plain-language warnings: early reductions are permanent, delayed credits stop at 70, and break-evens assume you live to reach them.

## Features

- Two-tier early-claiming reduction (first 36 months at 5/9% per month, then 5/12%) and 8%/year delayed credits capped at 70
- Month-by-month COLA growth and NPV discounted back to age 62
- Break-even age solver (monthly scan of cumulative totals)
- Best claiming age by cumulative dollars and by NPV, plus life-expectancy sensitivity (75/80/85/90/95)
- Accessible form and results (`aria-live`, `role="alert"`, table captions, visible focus)
- REST API with per-field validation errors and in-memory saved scenarios
- Integer-cents money throughout; 15 automated tests

## Tech stack

React.js, TypeScript, JavaScript (ES6+), HTML5, CSS3, Node.js, REST APIs, WCAG accessibility, Jest-style tests (Node built-in test runner, zero runtime dependencies), Git/GitHub.

## Architecture

```mermaid
flowchart LR
  UI["Planner UI<br/>React + TypeScript"] --> API["POST /api/analyze<br/>Node.js REST API"]
  API --> CORE["lib/social.js<br/>factors · COLA · NPV · break-evens"]
  CORE --> OUT["Ages 62-70 table<br/>best age · warnings"]
  API --> VAL["Validation<br/>400 + field errors"]
  CORE --> SENS["Sensitivity<br/>live to 75-95"]
  API --> SCEN["Saved scenarios<br/>in-memory via REST"]
```

See also `docs/architecture.svg`. One pure core (`lib/social.js`) is shared by the API and the tests, so UI, API, and tests can never disagree. `public/index.html` is the runnable demo page; `src/` mirrors it in React + TypeScript.

## Setup / run

```bash
npm start        # http://localhost:3031  (PORT env var overrides)
npm test         # 15 tests, no install needed
```

Try it: `POST /api/analyze` with `{}` for the default; set `claimAge` to 62 and read the permanent-reduction warning; set `lifeExpectancyAge` to 78 and watch the best age move earlier; set `discountRatePct` to 0 and see NPV and cumulative agree.

## API

| Route | Description |
|---|---|
| `GET /` | Accessible demo page |
| `GET /api/defaults` | Default sample plan |
| `POST /api/analyze` | Analysis + life-expectancy sensitivity (400 + field errors on invalid input) |
| `GET/POST /api/scenarios`, `DELETE /api/scenarios/:id` | In-memory saved scenarios (reset on restart) |

## Honest limits

Whole-year claiming ages only; simplified adjustment model; no taxes, earnings test, spousal/survivor benefits, Medicare premiums, or benefit taxation; in-memory scenarios (no persistence); sample data only.

Contact: vlakshmik1106@gmail.com · Portfolio: https://venkata-lakshmi-kothapalli.netlify.app/
