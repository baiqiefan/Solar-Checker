# Connecting the results dashboard to the engine

The frontend uses the shared `SimInput` and `SimResult` definitions in `src/lib/types.ts`. The copy matches the contract on `origin/main` at the start of Phase 3. Agree on contract changes with Dev A.

## Provider

The active `loadAnalysis` in `src/lib/mockSolarAdapter.ts` returns a fixed worked example. All chart values come from that example. Household details and installer claims come from the submitted form and are shown separately.

Once a simulation is available, replace that provider with one that builds a complete `SimInput`, calls the engine, and returns `adaptSimResult(simResult, supplement)` from `src/lib/solarAnalysis.ts`. Return `null` if there is no analysis and reject the promise for an engine error. An error stays visible to the user. A result with `isMock` or a mock solar source always carries the demo label.

## Inputs to agree with Dev A

The form collects a state or territory, a monthly bill, optional monthly consumption, a daytime usage choice, system capacity, quoted price and optional installer claims. Dev A's input also requires coordinates, roof tilt and azimuth, electrical phase, twelve monthly consumption values in calendar order, an occupancy preset, nightly air-conditioning hours and a rebate choice. The form does not yet collect that level of detail. Agree on explicit data entry or documented defaults for each missing field. A submitted state, one monthly bill or the word “Medium” is insufficient to infer those values.

Confirm whether the quoted system price includes a rebate. The contract expects the price before rebates. Supply the modeled upfront cost separately when a rebate changes it. Optional claims map to `quoteClaims.monthlySavingsRm` and `quoteClaims.paybackYears`.

## Results consumed by the dashboard

| Display | Engine data |
| --- | --- |
| Monthly bills and monthly savings | Twelve distinct months of the headline scenario. The adapter averages each complete bill or savings column. Missing rows or amounts leave that metric unavailable. |
| Annual savings and range | Headline `year1SavingsRm`, plus the low/high scenario figures when both are supplied. |
| Reduction percentage | Average monthly savings divided by the average bill before solar. A zero or unavailable baseline leaves the percentage unavailable. |
| Simple payback | `simplePaybackYears` and the actual modeled horizon. For a null payback the adapter needs a known horizon, usable financial output and no pending constants before labeling it unrecovered. |
| Annual energy | `solar.annualGenerationKwh` and year-one totals for self-consumption, export and import. Generation equals self-consumption plus export. Grid import is a separate purchase. |
| Transparency | Engine assumptions with units and source names, the solar source and weather year, unverified-constant warnings, and any supplied effective dates and limitations. |

## Projection fields for Dev A

The current contract has no cumulative cash-flow series. The optional frontend `AnalysisSupplement` can accompany a future result without modifying the shared contract:

- `projection` contains ordered `{ year, grossSavingsRm, netCashFlowRm }` points beginning at year zero. Include the available horizon endpoints (for example 5, 10, 20 and 25 years). Supply null for unknown amounts. A missing series leaves the chart unavailable.
- `modeledYears` identifies the actual modeled period when `input.finance.horizonYears` was omitted. `initialCostRm` is the installed cost used at year zero, including any rebate treatment.
- `limitations` describes the inclusion or exclusion of maintenance, inverter replacement, panel degradation, financing and tariff changes.
- `effectiveDates` gives the applicable policy or tariff name with its effective date. Include source names in the shared assumptions.

The dashboard reads cumulative gross savings, cumulative net cash flow and the simple break-even year directly. Dev A owns the financial model and the treatment of costs and credits. The illustrative fixture uses explicitly listed checkpoints and does not call billing or finance code.
