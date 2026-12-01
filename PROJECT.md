# Semak Solar — rooftop solar quote checker

The project brief and the rules for this repo. Read it before changing anything.

## What this is
A web app that checks a rooftop solar sales quote for a Malaysian homeowner against an
independent, hour-by-hour simulation. Built for the ILMUcode "Jom Bina 2026" hackathon
(build 1–8 Dec 2026, submission due **8 Dec 12:00 noon MYT**). Judges judge what works:
it must be live, deployed, and actually used by our real user.

**Our user:** <NAME / relationship> — landed house in <AREA>, holding a quote from
<INSTALLER> for <X kWp, RM Y>. (Fill this in.)

## The core insight
Under Solar ATAP (in force since 1 Jan 2026, replacing NEM), solar the house uses itself
saves the full import price per kWh, but exported solar is only credited at a lower,
energy-charge-based rate. So the real value depends on how much generation lines up with
when the household uses power. Sales pitches often still assume every kWh offsets 1:1 (old
NEM maths), which overstates savings and pushes oversized systems. This app rebuilds the
TNB bill hour by hour and shows real savings, payback and the best system size.

## Stack (Dev B's scaffold — see docs/DECISIONS.md)
- **Vite + React + TypeScript + Tailwind** single-page app, deployed on Vercel.
- **Server code = Vercel Functions in `api/`** (PVGIS proxy, ILMU calls). `npm run dev` runs
  only Vite; use `vercel dev` when you need the `api/` functions locally.
- Simulation engine: pure TypeScript in `src/engine/` with no React imports, so it is
  unit-testable and runs client-side.
- Tests: Vitest. Charts: Recharts.
- No database, no user accounts. Never persist uploaded bills or quotes (they contain
  addresses and account numbers). Process in memory only.

## Layout
```
src/                       UI (pages, components, charts) — Dev B
src/lib/types.ts           shared contract between engine and UI — change only when both devs agree
src/lib/mock.ts            fake SimResult so UI work can start before the engine exists
src/engine/solar/          hourly PV output per 1 kWp for a lat/lon
src/engine/load/           12 monthly kWh -> 8760 hourly household load
src/engine/tariff/         TNB domestic bill calculator + constants
src/engine/atap/           Solar ATAP netting rules + constants
src/engine/finance/        payback, NPV, IRR, system-size sweep
src/engine/quote/          compare installer claims vs simulation -> flags
api/solar.ts               Vercel Function: proxy + cache for PVGIS / NASA POWER (no CORS on PVGIS)
api/parse.ts               Vercel Function: ILMU document extraction
api/_lib/llm/              ILMU client behind a small interface (server-only)
scripts/                   one-off checks (e.g. check-solar.ts)
tests/engine/              engine tests — Dev A
tests/product/             UI tests — Dev B
docs/DECISIONS.md          decisions with date and reason
```

## Data sources
- PV output: PVGIS API `seriescalc` (hourly, `raddatabase=PVGIS-ERA5`, `pvcalculation=1`,
  `peakpower=1`). Fallback: NASA POWER hourly irradiance + a simple PV model.
  Cache by rounded lat/lon. Timestamps come in UTC — convert to MYT (UTC+8).
  Verified 1 Dec: PVGIS-ERA5 covers Malaysia; responses have no CORS header, so the browser
  must go through `api/solar.ts`.
- Sanity check: annual yield in the Klang Valley should land roughly 1,100–1,500 kWh per kWp.
  Outside that range means a bug (units, timezone, tilt/azimuth convention).
- Tariff and scheme rules: **official sources only** — TNB's tariff pages, SEDA's Solar ATAP
  guidelines, Suruhanjaya Tenaga. Blogs disagree with each other (the residential export
  credit is quoted as both ~RM0.22 and ~RM0.37 per kWh), so never copy numbers from blogs.

## Rules for constants (important)
- Every tariff/scheme number lives in one place per domain (`src/engine/tariff/constants.ts`,
  `src/engine/atap/constants.ts`) as `{ value, unit, source, effectiveFrom, verified }`.
- Never invent a number. If unknown: `value: null`, `verified: false`, and a TODO.
- The UI shows a warning banner while any constant is unverified.
- Ground truth: the tariff calculator must reproduce our user's real TNB bills to within RM1
  for at least 3 months (`tests/engine/tariff.bill-repro.test.ts`).

## Modelling notes
- TNB domestic bill components to model (verify each against TNB): energy charge (tiered by
  monthly kWh), capacity charge, network charge, retail charge (and its waiver threshold),
  energy efficiency incentive (rebate tiers), Automatic Fuel Adjustment (AFA, changes
  monthly), KWTBB / RE fund levy, SST above its threshold.
- Solar ATAP (verify each): how export credits are valued and netted each month, whether
  unused credits are forfeited, contract length, residential capacity limits for
  single-phase vs three-phase, SuRIA Home rebate eligibility and amount.
- Load profile: the user gives 12 monthly kWh (from bills), an occupancy preset (out all day on
  weekdays / someone home all day / work from home) and aircon-at-night hours. Build an hourly
  shape and scale it to the monthly totals. This is the biggest uncertainty, so always show
  results as a range (low / mid / high self-consumption), not a single number.
- Finance: 25-year horizon, panel degradation (default 0.5%/yr), inverter replacement
  (default year 12, cost configurable), tariff escalation scenarios (0% / 2% / 4%), discount
  rate default 4%. Outputs: year-1 savings, simple and discounted payback, NPV, IRR, and the
  best size from a sweep of 1 kWp up to the phase limit in 0.5 kWp steps.
- Quote-check flags: claimed yield per kWp above the sanity range; claimed savings that assume
  1:1 export offset; claimed payback shorter than our optimistic case; system bigger than the
  NPV-optimal size; rebate counted wrongly. Each flag = a plain-language explanation plus a
  question the homeowner can ask the installer.

## ILMU usage
- Use the ILMU API for: (1) extracting fields from a photo/PDF of the quote and of TNB bills,
  (2) explaining the result in Bahasa Melayu / English / 中文.
- Keep it behind `api/_lib/llm/` (server-side only). Config via env: `ILMU_API_KEY`,
  `ILMU_BASE_URL`, `ILMU_MODEL`. **Never prefix these with `VITE_`** — Vite ships `VITE_*`
  variables to the browser. Read the ILMU API docs for the request format before writing
  the client.
- Manual entry must always work without the LLM. Extracted fields are shown to the user to
  confirm; never use them silently.
- Never commit keys. `.env*` is in `.gitignore` (only `.env.example` is tracked).

## Team (2 devs)
- **Dev A — engine:** src/engine/*, api/solar.ts, scripts/, tests/engine/.
- **Dev B — product:** the UI, charts, quote report, ILMU parsing, deployment. Dev B decides
  how his part is built; the engine adapts to his scaffold, not the other way round.
- `src/lib/types.ts` is the contract between the two halves. Dev B builds against
  `src/lib/mock.ts` until the engine lands. A PR that changes `types.ts` says so in its title.
- `main` is always deployable. Dev A works on `dev-engine` (or short-lived `a/<thing>`), Dev B
  on `dev-product`. The devs review each other's PRs before merging.


## Definition of done for any change
- `npm run build`, `npm test` and `npm run lint` pass.
- Every number shown in the UI traces back to a constant with a source.

## Timeline
- Dec 1: repo, scaffold, types, prove PVGIS works for Malaysia, collect the user's bills + quote.
- Dec 2: engine v0 (PV + load + tariff) with the bill-reproduction test; UI skeleton on mock.
- Dec 3: end-to-end on real data; deployed on Vercel.
- Dec 4: in the user's hands; write down their feedback.
- Dec 5–6: quote flags, ILMU parsing, multilingual explanation, polish.
- Dec 7: demo video, README, submission draft. Submit well before Dec 8 12:00.
