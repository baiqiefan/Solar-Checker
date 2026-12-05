# Phase 7 release checks

## Phase 7.1 smart inputs

Verified on 5 December 2026 on `dev-product` with Node 24. The integration check used a separate copy of `origin/main` at `bd46a43` and the candidate product files.

| Check | Result |
| --- | --- |
| Product-only Vitest | Baseline 154 passed and 3 engine-dependent cases skipped. Candidate 174 passed, 4 engine-dependent cases skipped, 0 failed. |
| Integrated Vitest | Baseline 461 passed. Candidate 482 passed, 0 skipped, 0 failed. |
| TypeScript and Vite | Product types and both production builds passed. The integrated build also checked the server TypeScript configuration. |
| Browser regression | After building, `node tests/smart-inputs.browser.mjs` passed in a fresh Chrome profile. It covers confirmation, undo, editable estimates, language and theme persistence, roof controls and focus immediately after clearing a draft. |
| GitHub Pages path | Chrome loaded the candidate production assets at the Pages origin through a local test override. Hash navigation and refresh passed. The root HTML, JavaScript, CSS, favicon and rooftop image also returned HTTP 200 from a local preview under `/Solar-Checker/`. |
| Layout and access | Checked English, Simplified Chinese and Malay, light and dark themes, keyboard town selection and compass navigation. Checked widths of 360, 390, 768, 1024 and 1440 CSS pixels. Chrome touch emulation exercised a town option, compass point, supply assumption and tilt preset on a 390 px viewport. |
| Raub example | The weather service returned HTTP 200 for the 15° tilt and 180° compass bearing. Dev A’s engine returned RM170.38/month, RM2,044.57/year and 8.89 years simple payback. The synthetic installer claims were RM300/month and five years. The generated Chinese quotation PDF retained the synthetic household label and the count of twelve synthetic months. |
| Partial bills | A separate manual journey used test readings of 450 and 700 kWh. Confirmation filled ten months with 575 kWh each. Both dashboard summaries and the generated English quotation PDF showed two bill months, ten estimated months and the assumed supply phase. Reclassifying one estimate as a confirmed bill invalidated the old comparison even with the same numeric value. |

The 27 supported town records and three out-of-coverage entries use local GeoNames data. Manual coordinates use the existing state and regional bounds checks. The product keeps source labels in the browser tab and passes the existing inputs to the engine. This release uses the existing public weather service and manual document path. The backend owner’s ILMU verification is still tracked in [issue 13](https://github.com/baiqiefan/Solar-Checker/issues/13).

### Files in Phase 7.1

| Directory | Added | Updated |
| --- | --- | --- |
| Root and `docs/` | | `README.md`, `docs/dashboard-engine-integration.md`, `docs/release-readiness.md` |
| `src/` and `src/pages/` | | `App.tsx`, `CalculatorPage.tsx`, `HomePage.tsx`, `QuoteEntryPage.tsx`, `QuoteReportPage.tsx`, `ResultsPage.tsx` |
| `src/components/` | `TownFinder.tsx`, `MonthlyUsage.tsx`, `RoofInputs.tsx`, `SupplyPhase.tsx`, `ClaimCheck.tsx`, `InputConfirmation.tsx`, `InputProvenance.tsx`, `smartInputs.css` | `CalculatorField.tsx`, `CalculatorSteps.tsx`, `CalculatorReview.tsx`, `AnalysisDetails.tsx`, `QuoteForm.tsx` |
| `src/lib/` | `malaysiaTowns.ts`, `smartInputs.ts`, `claimPayback.ts`, `locales/smartInputs.ts` | `calculatorForm.ts`, `calculatorSession.ts`, `documentMapping.ts`, `i18n.tsx`, `mapCalculatorInput.ts`, `quoteForm.ts`, `quoteReview.ts`, `quoteSession.ts` |
| `tests/` | `product/smartInputs.test.tsx`, `product/smartInputsEngine.test.ts`, `smart-inputs.browser.mjs` | |

## Phase 7 release status

Ready for supervised manual household testing. The language and theme changes are a local release candidate. The published ILMU flow still requires backend-owner action. No real household participated in this QA run.

| Feature | Evidence |
| --- | --- |
| Manual calculator and dashboard | A synthetic Kuala Lumpur household completed all four steps. Chrome loaded live weather and the integrated engine. The dashboard showed RM184.81/month in modeled savings, RM2,217.71/year and 9.11 years simple payback for that scenario. |
| Quote review and printing | Reused the same household, compared a RM300/month installer claim against RM184.81, and changed a RM20,000 quote to RM21,000 to verify the stale comparison was invalidated. Chrome generated a light-background PDF with the warnings and assumptions. |
| Languages and appearance | English, Simplified Chinese and Malay cover navigation, forms, errors, document review, charts and the quote report. Stored values survive switching and refresh. Unknown future engine descriptions and original evidence retain their source wording. |
| Document reader | The published reader opened synthetic PDFs locally, obtained consent and attempted real extraction. Both bill and quotation POSTs returned 503. Browser manual fallback and automated field validation, confirmation and autofill checks passed. |
| Deployment | Pages returned 200. The live Vercel weather GET returned 200 and 8,760 PVGIS-ERA5 readings with the Pages CORS origin. Extraction preflight returned 204 for that origin. The candidate was tested using its production assets under the Pages subdirectory. |

## Findings and fixes

| Priority | Finding and change |
| --- | --- |
| P0, live AI workflow | Both consented synthetic requests returned 503. The public response does not identify the cause. The backend owner should verify production environment, account access, provider status and account-wide spend/rate limits, then repeat the two-document check. [Issue 13](https://github.com/baiqiefan/Solar-Checker/issues/13#issuecomment-7418158723) |
| P1, bill accuracy | Evidence containing both a current-charge and a payable/arrears label could ground the wrong amount. Document validation now marks ambiguous evidence for review. Regression cases cover English, Chinese and Malay. See `documentExtraction.ts` and its tests. |
| P1, privacy | Chinese-labelled personal details could remain in preview. The redactor now handles common labels. Unlabelled or unusual personal text still requires human inspection before transmission. The footer can clear the household and quotation together. See `documentPrivacy.ts`, `App.tsx` and the document reader tests. |
| P1, results | The sizing description assumed a flat cost per kWp after the engine changed. The chart now describes the fixed and capacity-dependent costs used by the model. See `PaybackProjection.tsx` and the calculator locale tests. |
| P2, usability and performance | Corrected the homepage's 12-month input instructions. Added a compact mobile header, a print-safe dark theme and translated labels and validation. Calculator and quotation entry code, PDF reading and charts load on demand. |

## Verification

Node 24, npm lockfile, current product changes over an isolated copy of main at `543efc1`. Use an integrated checkout for engine and server TypeScript checks. No separate lint script is configured. The product-only baseline had 138 passing tests and three engine-dependent skips. Final product tests had 154 passes, zero failures and three engine-dependent skips. The integrated suite had 461 passes, zero failures and zero skips. TypeScript and production builds passed in both checkouts.

- Chrome exercised mobile, tablet and desktop layouts at 360, 390, 768, 1024 and 1440 CSS pixels. Checked language changes, system preference and manual theme override, refresh, menu keyboard dismissal, quote printing, state clearing, preserved inputs, chart rendering, a controlled weather failure and live retry. Synthetic test data only.
- Reviewed the tracked frontend/backend and known credential patterns in locally available history. No matching secret signatures were found. The production frontend uses public API origins. Dependency audit reported zero known vulnerabilities at check time. These checks do not measure future risk.
- PDF size, page count and text limits, local redaction, server validation, explicit consent and upstream timeouts bound processing. Source excerpts and filenames remain verbatim in review. Distributed production quotas and provider spending controls require owner verification.
- Manual validation tests exercise missing data, zero savings, no payback, unit handling and stale comparisons. Dev A's existing anonymized bill fixtures verify import charges for specified months and conditions. A full household ATAP savings/payback validation remains open.

## Household validation

1. Recruit a consenting homeowner in Peninsular Malaysia who is reviewing a real rooftop quotation. Agree what may be recorded. Offer manual input and remove names, addresses, account, meter and payment details from evidence.
2. Work with 12 actual monthly kWh readings and the original quotation. Record the applicable periods, current charges, gross installation price, capacity, equipment, battery inclusion and installer claims. Separate debts, rebates and tax assumptions.
3. Have the homeowner complete both manual workflows. Record dated, consented evidence of actual use and one question or finding they understood or challenged. Keep raw documents out of Git and public issues.
4. Compare reproduced bill components to equivalent bill periods. Record expected value, observed value, difference, scheme, assumptions and engine revision. Send reproducible, anonymized discrepancies to Dev A. Track future observed generation, savings and payback separately.

## Release and submission

Suggested commit: `Add trilingual navigation, dark mode and final release checks`

Suggested PR title: **Add English, Chinese and Malay UI with dark mode and QA fixes**

Suggested PR body: Adds persistent language/theme choices, localized homeowner workflows, privacy and bill-evidence fixes, and release checks. Includes product and integrated-engine tests plus responsive browser and print checks. Live extraction remains tracked in issue 13.

1. Review the product branch and open a PR against `main` when the team is ready. After approval, test the merged revision with Node 24, `npm ci`, `npm test`, `npm run typecheck`, `npm run build` and `npm run preview`. Confirm calculator and report can reload on the Pages path.
2. In **Settings → Pages → Build and deployment**, select **GitHub Actions**. After the authorized release, check both jobs in **Deploy frontend to GitHub Pages**. On the published site verify languages/theme after refresh, a manual calculation with real weather, a quote report and printing. Repeat the live synthetic ILMU check after the backend fix.
3. Confirm the live URL opens on another device and the repository contains genuine development history from 1–7 December. Existing main history includes genuine commits on 4 December. Record the accepted release commit and URL.
4. Record a two-minute demo. Use the first 20 seconds for the homeowner's question, 40 seconds for the household inputs and independent estimate, 40 seconds for the linked quote comparison, and 20 seconds to show the report and a question for the installer. Show live AI only after a successful authorized run.
5. Add one sentence describing the actual intended user and their consented evidence of use. A candidate description is “A homeowner in Peninsular Malaysia comparing a residential rooftop solar quote with their household electricity use.” The team still needs to supply evidence and the video before the 8 December 2026, noon MYT deadline.
