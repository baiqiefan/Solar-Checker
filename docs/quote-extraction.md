# Reading bills and solar quotations with ILMU

Use **Read a TNB bill PDF** in the Solar Calculator or **Read a quotation PDF** in Quote Checker. This workflow handles PDFs with selectable text. Its application limits are 5 MiB, six pages, and 16,000 characters of reviewed text across those pages. Export just the relevant pages of a longer document. Use manual entry for photos, scanned pages, locked documents or documents that restrict copying.

## What leaves the browser

PDF.js reads the PDF in a local worker served with the application. The reader strips common account, address, contact, meter and identity details before preview. Free-form information can survive filtering. The homeowner can edit the preview, remove pages, cancel or replace the file. Editing clears consent. Only after explicit consent does the client send selected numbered text pages to the extraction backend. The backend filters the text again before sending it to ILMU. No raw file, filename or image is sent. The app does not persist the PDF, excerpts or AI draft. Confirmed entries use the existing session storage in that browser tab.

ILMU reads explicitly printed fields. The user sees source excerpts, page numbers and missing or ambiguous entries, can correct or reject individual fields, and selects one package for a multi-option quotation. Conflicting manual values are initially kept. **Confirm & Use This Information** updates the editable form. Calculation and generating a quotation report remain separate actions. Importing a quote clears its previous household link, so a fresh independent comparison requires explicitly linking the same household again.

| Document | Form values | Additional review information |
| --- | --- | --- |
| TNB bill | Confirmed state, current-period RM charges and one calendar month of kWh | Billing month, dates, billing days, tariff category, total payable and outstanding balance. The user must confirm the month and dates before using consumption or charges. The current mapper accepts an inclusive 27–32-day cycle ending in that month. Longer or unusual periods require manual entry. |
| Solar quotation | Installer, reference/date, DC capacity, panels and wattage, brands/models, battery inclusion and kWh, installation price and available itemized costs, monthly/annual savings claims, generation, payback, warranties and maintenance | AC inverter rating, discounts, tax amount and claimed percentage reduction can be reviewed where stated. They do not create new calculator fields. Missing values have no financial meaning. |

The client and server validate allowed fields, units and excerpts. This checks whether a value can be traced to the submitted text. A homeowner must still check that the model understood the document. The calculation engine on `main` continues to own savings, payback, tariffs and solar policy. [Engine and dashboard integration](dashboard-engine-integration.md)

## Backend and local testing

`api/parse.ts` is a Web Request/Response Vercel Function, following the existing `api/solar.ts` architecture. The production browser calls the separate Vercel backend. Use Node 24 and a checkout containing the integrated backend and frontend.

1. In the existing backend project, configure **Settings → Environment Variables → ILMU_API_KEY** with an application API key authorized for the PAYG text model. For local testing, set it only in the backend process or its ignored local environment file. The checked-in `.env.example` contains names only. `ILMU_BASE_URL` and `ILMU_MODEL` can be left unset. Their supported values are `https://api.ilmu.ai/v1` and `ilmu-mini-v3.3`.
2. From the repository root use `npm ci`. Run the backend using `vercel dev --listen 3000` against the existing project. For the frontend run `npm run dev` in another terminal, or `npm run build` and `npm run preview`. Open the Vite development root, or `http://localhost:4173/Solar-Checker/` for the Pages-style preview. The local document client defaults to the backend on port 3000 on the same loopback hostname. Local origins on ports 5173, 4173 and 3000 are allowed in non-production backend environments.
3. The deployed Pages build uses `https://solar-checker-five.vercel.app` by default. Only if the team changes backend host, set the public origin in the existing Actions repository variable `VITE_API_ORIGIN` and rebuild. It also configures the solar service. Leave all credentials on the backend.
4. When the team authorizes release, deploy the integrated backend to that existing Vercel project and the frontend through the existing main-only Pages workflow. CORS must allow the exact origin `https://baiqiefan.github.io`. The JSON request uses a preflight. The owner’s open deployment tasks and verification results belong in [GitHub issue #13](https://github.com/baiqiefan/Solar-Checker/issues/13).

The backend uses bearer authentication with `POST /v1/chat/completions` and `response_format: {"type":"json_object"}`. It restricts the credential destination, model, prompt and request shape. The documented text model has a 200,000-token context; the application caps output at 4,096 tokens and allows one 45-second upstream request per attempt. ILMU also documents multimodal input. This implementation sends only locally reviewed text. An ILMUcode coding allowance does not establish account access to the PAYG text service. [ILMU API overview](https://docs.ilmu.ai/docs/getting-started/overview) · [JSON output](https://docs.ilmu.ai/docs/api/structured-outputs) · [Vision API](https://docs.ilmu.ai/docs/capabilities/vision)

`POST /api/parse` accepts `{documentType, pages, consent: true}`. Each page has a one-based number and text. Success returns the document type and packages containing fields, units, evidence, source pages and review statuses. The backend rejects unreadable input, payloads over 64 KiB, and unsupported content types. It bounds response bytes, concurrency, repeated in-flight content, and requests per client and per warm instance. Counters reset on cold starts. Configure production-wide limits and an ILMU spend cap appropriate to the team's account before sharing the paid endpoint publicly. Error responses carry a short code. The app never substitutes fake extraction results.

## Two-minute demonstration

Use synthetic documents. A simple bill can contain “Billing period 01 July 2026 to 31 July 2026”, “Billing month July 2026”, “Current consumption 700 kWh”, “Current charges RM300” and “Outstanding balance RM40”. A simple quotation can contain “Installer: Example Solar Sdn Bhd”, “Solar array 5 kWp”, “10 panels of 500 Wp” and “Total price RM20,000”.

1. Read the bill and inspect the text before allowing ILMU processing. Confirm July's consumption and current charges. Check that the outstanding balance did not populate the monthly charge. Complete the other household inputs using a prepared synthetic scenario.
2. Read the quote. Correct a field, leave an existing conflicting value unchecked, then confirm which figures to import. Review the completed form, link the household and generate the comparison using the existing calculation engine.
3. If live model access is unavailable, show manual entry and the service error. Test fixtures belong to automated checks and must not be presented as a live ILMU demonstration.

No authorized application key was present during implementation. The live preflight to the existing backend returned HTTP 404 before Phase 6 deployment. A successful real model response and its field accuracy remain to be verified with a synthetic bill and quotation.
