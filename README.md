# Solar-Checker

Solar-Checker helps a homeowner in Peninsular Malaysia decide what to ask before accepting a rooftop solar quotation. Enter the monthly TNB electricity readings you have and the details of a proposed installation. Compare bills, savings and payback with the installer's claims, then print the review and questions. [Open Solar-Checker](https://baiqiefan.github.io/Solar-Checker/)

## Using the website

- The calculator matches hourly local generation with household demand. The dashboard shows energy flows, cash flow, assumptions and uncertainty. Manual quotation checks also work during a weather-service outage. Battery-inclusive quotations support manual review.
- The header offers English, 简体中文 and Bahasa Melayu. The moon or sun switches the screen theme. The initial language is English and the initial theme follows the device. The browser remembers explicit choices. Printing uses a light background.
- Manual entry is available for bills and quotes. The optional ILMU reader handles selectable-text PDFs. Inspect and edit the filtered text before consenting to send it, then verify each field before applying it. Raw files stay in memory. Confirmed form entries use the browser tab's session storage. The footer lets you clear the household, quotation and reports together.
- Savings depend on weather, occupancy, tariffs, export rules and equipment. Read the assumptions, effective dates and scenario ranges in the results. Real household savings and payback require separate evidence. [Calculator inputs, sources and limitations](docs/dashboard-engine-integration.md)

## Calculator shortcuts

- Search by town or state to fill approximate coordinates, then edit them if needed. The local list contains 27 supported towns and three East Malaysian locations labelled for manual quotation review. Coordinates are WGS84 populated-place locations rounded to three decimals. Each entry links to its GeoNames record. [GeoNames Malaysia data](https://download.geonames.org/export/dump/MY.zip) · [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/)
- Enter bill readings in kWh. After confirmation, **Fill Missing Months Using Average** fills the empty months with the mean of the actual readings, rounded to two decimals. A zero bill reading counts. Editing a generated value keeps it labelled as an estimate. Undo removes untouched estimates. Use **Use as bill reading** when you have verified a value. Review, results and linked quotation reports show the source counts.
- Select a compass point or enter a bearing. Choose a tilt preset, adjust the slider or enter the roof angle directly. When the roof or supply phase is uncertain, you can explicitly choose a labelled assumption. The review records each choice.
- **Try Example Data** opens an editable synthetic household in Raub. It uses 12 fictional readings averaging 680 kWh, weekday daytime absence, eight hours of nightly cooling and single-phase supply. The quotation is RM18,000 for 5 kWp, with a 5 kW AC inverter, a 15° tilt, south-facing panels and no rebate. RM300/month and five years are the fictional installer's claims. Select **Calculate My Solar Savings** to run these inputs through the installed engine and available weather service.
- The installer claim check divides the quoted price, less any explicitly stated rebate still included in that price, by stated annual savings or monthly savings × 12. It compares the result with the quoted payback using the precision of the printed figures. The rebate entry applies only to this check.
- Refresh or use **Continue Previous Analysis** on the homepage to resume in the same browser tab. **Start New Analysis** and **Clear Example & Start My Own Analysis** ask for confirmation. The footer also lets you clear a linked quotation and its report.

## Local development

Use Node.js 24 and npm. In the repository root, run:

~~~sh
npm ci
npm run dev
~~~

Open the URL printed by Vite. Use `npm test` for Vitest, `npm run typecheck` for TypeScript, and `npm run build` for a production build. Use `npm run preview` to open the production build at `http://localhost:4173/Solar-Checker/`. After building, run `node tests/smart-inputs.browser.mjs` to exercise the smart-input controls in a fresh headless Chrome profile. Set `CHROME_PATH` if Chrome or Chromium is installed in a different location. A full calculator build requires the engine on `main`. A product-only checkout displays an unavailable message when the engine is missing.

## Architecture and deployment

React, TypeScript, Vite and Tailwind CSS serve the interface. Recharts renders the graphs and PDF.js reads supported PDFs on the device. The browser calls the Vercel solar function for hourly PVGIS-ERA5 weather and runs Dev A's calculation engine locally. ILMU extracts fields from approved text through a separate backend function.

GitHub Pages hosts the frontend under `/Solar-Checker/`. The main-only Actions workflow publishes `dist/`. PVGIS weather uses the teammate's Vercel backend. Document extraction uses a separate Vercel project. The optional public origins are `VITE_API_ORIGIN` for weather and `VITE_DOCUMENT_API_ORIGIN` for documents. Set `ILMU_API_KEY` only in the document backend's Production environment. [Pages setup and solar backend](docs/github-pages.md) · [Document reader setup, privacy and demo](docs/quote-extraction.md)

On 7 December 2026 the candidate frontend read a synthetic bill and quotation through the independent Production backend. Both returned HTTP 200 and required confirmation before autofill. The published-site check is pending. [Issue #13](https://github.com/baiqiefan/Solar-Checker/issues/13) · [Release QA and submission checklist](docs/release-readiness.md)
