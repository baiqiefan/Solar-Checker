# Solar-Checker

Solar-Checker helps a homeowner in Peninsular Malaysia decide what to ask before accepting a rooftop solar quotation. Enter 12 monthly TNB electricity readings and a proposed installation. Compare bills, savings and payback with the installer's claims, then print the review and questions. [Open Solar-Checker](https://baiqiefan.github.io/Solar-Checker/)

## Using the website

- The calculator matches hourly local generation with household demand. The dashboard shows energy flows, cash flow, assumptions and uncertainty. Manual quotation checks also work during a weather-service outage. Battery-inclusive quotations support manual review.
- The header offers English, 简体中文 and Bahasa Melayu. The moon or sun switches the screen theme. The initial language is English and the initial theme follows the device. The browser remembers explicit choices. Printing uses a light background.
- Manual entry is available for bills and quotes. The optional ILMU reader handles selectable-text PDFs. Inspect and edit the filtered text before consenting to send it, then verify each field before applying it. Raw files stay in memory. Confirmed form entries use the browser tab's session storage. The footer lets you clear the household, quotation and reports together.
- Savings depend on weather, occupancy, tariffs, export rules and equipment. Read the assumptions, effective dates and scenario ranges in the results. Real household savings and payback require separate evidence. [Calculator inputs, sources and limitations](docs/dashboard-engine-integration.md)

## Local development

Use Node.js 24 and npm. In the repository root, run:

~~~sh
npm ci
npm run dev
~~~

Open the URL printed by Vite. Use `npm test` for Vitest, `npm run typecheck` for TypeScript, and `npm run build` for a production build. Use `npm run preview` to open the production build at `http://localhost:4173/Solar-Checker/`. A full calculator build requires the engine on `main`. A product-only checkout displays an unavailable message when the engine is missing.

## Architecture and deployment

React, TypeScript, Vite and Tailwind CSS serve the interface. Recharts renders the graphs and PDF.js reads supported PDFs on the device. The browser calls the Vercel solar function for hourly PVGIS-ERA5 weather and runs Dev A's calculation engine locally. ILMU extracts fields from approved text through a separate backend function.

GitHub Pages hosts the frontend under `/Solar-Checker/`. The main-only Actions workflow publishes `dist/`. Vercel hosts the API routes. `VITE_API_ORIGIN` is an optional public hostname. Set `ILMU_API_KEY` exclusively in the backend environment. [Pages setup and solar backend](docs/github-pages.md) · [Document reader setup, privacy and demo](docs/quote-extraction.md)

The published document endpoint accepted the Pages origin but returned HTTP 503 for both synthetic extraction attempts in Phase 7. The manual flows and live weather service were verified. [Backend owner handoff](https://github.com/baiqiefan/Solar-Checker/issues/13#issuecomment-7418158723) · [Release QA and submission checklist](docs/release-readiness.md)
