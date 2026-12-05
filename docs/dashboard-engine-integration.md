# Calculator inputs, results and validation

The calculator calls the real engine when the build includes Dev A’s `src/engine/run.ts`. It validates the form, requests solar weather for the roof, runs the synchronous `runEngine(input, solar)` in the browser, and normalizes its `{ result: SimResult, supplement: EngineSupplement }` for both reports. Dev A owns the engine, formulas and engine tests. Dev B owns the form, adapter, display and quotation comparisons. Changes to `src/lib/types.ts` require both developers’ agreement.

## Form to engine

| Entry | Mapping |
| --- | --- |
| State or territory and map coordinates | The state checks Peninsular Malaysia coverage. Town lookup supplies editable approximate coordinates from GeoNames. Latitude and longitude become `lat` and `lon` in decimal degrees. Only the weather request rounds them to two decimals. |
| Electricity usage | Enter the available monthly bills in kWh. Users may explicitly fill empty months with the mean of valid bill readings. Estimated and synthetic months retain their source labels throughout review and reporting. `monthlyKwh[0..11]` runs January through December. The engine fits an hourly load profile to those readings. An optional recent bill in RM provides a separate reference for quotation checks. |
| Daytime usage and night cooling | Out on weekdays → `out_weekdays`, work from home → `work_from_home`, home throughout the day → `home_all_day`. `airconNightHours` accepts 0–12 hours. Older drafts retain their available entries and prompt for the new required fields. |
| Supply and equipment | A confirmed or explicitly assumed supply becomes `phase` (single or three phase). An unknown choice blocks calculation. The product records any assumption. DC panel capacity becomes `systemKwp`. An optional AC inverter rating becomes `inverterKwac`. The engine discloses its estimated rating when the installer omits it. |
| Roof geometry | `tiltDeg` is degrees from horizontal, 0–90. `azimuthDeg` is degrees clockwise from north, from 0 up to 360 exclusive. The weather request rounds both to whole degrees. Compass presets, manual bearing and the tilt controls use these same conventions. The solar backend converts the compass bearing to PVGIS aspect. |
| Installation and rebate | Enter the gross, pre-rebate price in RM as `systemPriceRm`. `includeRebate` records the homeowner’s choice. Confirm a gross price with the installer if the quotation already deducts a rebate. Eligibility requires separate verification. |
| Installer claims | Optional monthly savings and payback become `quoteClaims.monthlySavingsRm` and `quoteClaims.paybackYears`. The quotation report can also compare stated annual savings and annual generation with the linked estimate. The live installer arithmetic check and report share the same rounding comparison and apply any explicitly entered outstanding claim rebate once. |
| Financial assumptions | The form leaves `finance` unspecified. The engine supplies the applicable defaults and discloses assumptions, dates, limitations and sources. |

The product stores source labels alongside the tab’s calculator draft and linked quote. Only the mapped engine fields go to `runEngine`. Twelve synthetic demo months follow the same calculation path as twelve completed household months. The review and reports retain the synthetic label.

## Engine to interface

The adapter validates the twelve months of the low, mid and high scenarios, the weather source, annual totals and projection timeline. The dashboard uses the mid scenario. A missing amount remains unavailable. Provider failures and missing engines have explicit states, and manual quotation checks remain available.

| Display | Source and units |
| --- | --- |
| Bills and savings | Year-one monthly averages of `billBeforeRm`, `billAfterRm` and `savingsRm`. Annual savings come from `year1SavingsRm` with the low/high range. Reduction is average savings divided by the original average bill; a zero baseline leaves the percentage unavailable. |
| Energy | `solar.annualGenerationKwh` equals year-one solar used plus exported. The sum of monthly grid imports is separate. All four values represent kWh/year. |
| Payback, returns and size | The engine supplies simple and discounted payback, NPV, IRR and the tested capacity with highest NPV. Known cash flows and a null simple payback indicate no payback within the horizon. Unknown cash flows leave payback unavailable. |
| Cash-flow chart | `supplement.initialCostRm`, `modeledYears` and `projection` provide the initial cost, horizon, cumulative gross savings and cumulative net cash flow. The chart shows the available years. |
| Quotation | Comparison requires the same household, roof, usage history, supply, configuration, price and rebate settings. Confirm a battery-free system. Changing inputs invalidates outdated comparisons. Independent estimates and installer claims remain individually labeled. |
| Transparency | The result includes weather source and year, hourly load assumptions, tariff and ATAP assumptions and pending constants. The supplement adds effective dates and financial limitations. Estimates depend on future use, weather and model assumptions. |

## Reproduce the browser check

Use a checkout containing the new product files and the engine on `main`. The checked integration used mainline commit `6622c36`. Standalone `dev-product` at `6992b1f` lacks the engine and the solar fixture. After entering a valid form on that standalone build, the user sees an engine-unavailable message; manual quotation review still works.

1. Use Node 24.x and run `npm ci`, `npm test`, then `npm run dev`. For a production preview run `npm run build` and `npm run preview`, then visit `http://localhost:4173/Solar-Checker/`.
2. For the **synthetic Kuala Lumpur test**, enter 3.14° N, 101.69° E, and 700 kWh for each calendar month. Enter RM300 as the optional bill reference, select single-phase supply and out on weekdays, and enter six hours of air conditioning per night.
3. Enter 5 kWp, RM20,000 before rebates, 10° tilt and a 180° compass bearing. Leave the inverter rating blank, exclude the rebate, and enter installer claims of RM300/month and seven years.
4. Calculate and open the quote checker. Reuse the calculator details, enter a sample installer and confirm no battery. Compare the monthly saving and payback claims, then change the price to RM21,000 to check that recalculation is required.

Chrome loaded the candidate frontend assets under the Pages path and permitted origin with the live PVGIS-ERA5 service. The service returned 8,760 hourly readings for weather year 2018. A simulated service failure displayed a retry action. Retrying retrieved live data. The quote report indicated differences of RM115.19/month and 2.11 years and preserved missing claims. This verification did not publish the candidate frontend.

| Synthetic case | Displayed result |
| --- | ---: |
| Mean before-solar / after-solar bill, RM/month | 300.02 / 115.21 |
| Mean monthly / annual savings, RM | 184.81 / 2,217.71 |
| Simple payback / initial investment | 9.11 years / RM20,000 |
| Year 25 cumulative gross savings / net cash flow, RM | 43,549.89 / 23,549.89 |
| Year-one generation / self-consumption / exports / imports, kWh | 6,811.65 / 2,159.26 / 4,652.39 / 6,240.74 |

## Household validation limits

Dev A’s `tests/engine/tariff.bill-repro.test.ts` includes anonymized figures from three actual TNB bills. August, September and October 2026 used 1,231, 1,138 and 998 kWh respectively. Those cases check import-charge components and payable amounts after the household’s earlier NEM credits (RM90.70, RM73.65 and RM61.35). Separate sub-meter examples cover zero service tax. An end-to-end comparison with a particular household’s actual ATAP savings or payback still needs an authorized twelve-month consumption history, quotation and observed results.
