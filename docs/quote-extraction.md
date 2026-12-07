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

## Production services

| Feature | Public endpoint | Optional Pages build variable |
| --- | --- | --- |
| Bill and quotation extraction | `https://solar-checker-ilmu-backend.vercel.app/api/parse` | `VITE_DOCUMENT_API_ORIGIN` |
| PVGIS weather for the calculator | `https://solar-checker-five.vercel.app/api/solar` | `VITE_API_ORIGIN` |

The frontend has both production origins built in. To override either service, use a public HTTPS origin without a path under **GitHub Settings → Secrets and variables → Actions → Variables** and rebuild the site. Each backend allows the Pages origin `https://baiqiefan.github.io`. The document endpoint accepts `POST` and answers the browser's `OPTIONS` preflight.

### Server-side key and usage controls

The independent Vercel project is `solar-checker-ilmu-backend` in the `otulptanhaowen-8440` workspace. In its **Settings → Environment Variables**, the owner sets `ILMU_API_KEY` as a **Sensitive** variable for **Production**. After saving or rotating a key, deploy a new Production version for it to take effect. Keep the secret out of frontend variables, shell commands and issue reports. [Project environment settings](https://vercel.com/otulptanhaowen-8440/solar-checker-ilmu-backend/settings/environment-variables) · [Vercel sensitive variables](https://vercel.com/docs/environment-variables/sensitive-environment-variables)

The handler calls `POST https://api.ilmu.ai/v1/chat/completions` with server-side bearer authentication, model `ilmu-mini-v3.3`, JSON output, a 4,096-token output cap and a 45-second upstream timeout. Leave `ILMU_BASE_URL` and `ILMU_MODEL` unset to use these pinned values. The request carries `X-ILMU-No-Capture: true` to opt out of ILMU prompt and response content logging. Usage metadata can still be recorded. [ILMU API and model](https://docs.ilmu.ai/docs/getting-started/overview) · [JSON output](https://docs.ilmu.ai/docs/api/structured-outputs) · [Request logging](https://docs.ilmu.ai/docs/platform/request-logging)

The enabled Vercel Firewall rule **Limit document extraction** allows four `POST /api/parse` requests per IP per 10-minute fixed window per region, then returns 429. The handler also limits concurrent requests to two per warm instance, rejects identical in-flight submissions per client and caps attempts at 48 per day per warm instance. Cold starts reset those local counters. CORS restricts browsers by origin. The endpoint is public and relies on the firewall and provider credit controls to limit usage. The owner confirmed a finite prepaid ILMU budget for the two release tests. Review the remaining credit and any top-up settings in **ILMU Console → Settings → Billing** before authorizing more paid tests. [Vercel WAF rate limits](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) · [ILMU usage and billing](https://docs.ilmu.ai/docs/admin/usage-cost)

The function accepts JSON with `documentType`, ordered `pages` and explicit `consent: true`. It bounds the request body at 64 KiB and the upstream response at 96 KiB. It validates returned fields against their source pages. For a new 503, inspect this project's **Logs** for the request time. `ilmu.parse.missing_key` means the deployment lacks a key, `configuration_mismatch` points to a pinned model or URL mismatch, and `provider_http` includes the upstream status. Check key access for 401/403 and the prepaid balance for 402. `transport_failed` indicates a connection failure. Share only the time, status and diagnostic code. Manual entry is available throughout.

### Reproduce the backend deployment

Use Node 24 and install the lockfile dependencies with `npm ci`. The preparation script compiles the existing parse handler, ILMU client, extraction schema, redaction helper and two form modules into a fresh temporary directory. The six JavaScript modules use Node built-ins. A minimal package manifest, Vercel configuration and robots file complete the nine-file upload. The stage excludes the frontend, solar function, documents and environment files.

Use PowerShell from the repository root with an authenticated Vercel CLI.

```powershell
vercel.cmd whoami
$stage = (node deployment/prepare-ilmu.mjs | Select-Object -Last 1)
vercel.cmd link --cwd $stage --scope otulptanhaowen-8440 --project solar-checker-ilmu-backend
vercel.cmd deploy --cwd $stage --scope otulptanhaowen-8440 --dry --json
```

Verify the linked project, Node 24.x, the nine-file list, the production secret and the active firewall rule. For an authorized release, run `vercel.cmd deploy --cwd $stage --scope otulptanhaowen-8440 --prod`. Use the stable production alias for the frontend. The backend CLI release and the main-only GitHub Pages release are independent. [Vercel deployment CLI](https://vercel.com/docs/cli/deploy)

For local development, start `vercel.cmd dev --cwd $stage --listen 3000` from the linked document stage. Run `npm run dev` from the repository in a second terminal. The document reader on localhost defaults to the same loopback hostname on port 3000. The development backend allows localhost or 127.0.0.1 on ports 5173, 4173 and 3000. A local process without a development key exercises the unavailable and manual paths. Use a separately budgeted development key if a local test needs real model access.

## Demonstration and release verification

Use two selectable-text, synthetic PDFs. The TNB sample covers 1–31 July 2026 and prints July 2026, 321 kWh, current charges RM110.40, outstanding balance RM30.00 and total payable RM140.40. The quotation prints a 5 kWp solar array and a total installation price of RM20,000.

1. Open **Read a TNB bill PDF**, inspect the redacted preview and give consent. Check all three amounts separately. Click **Confirm & Use This Information** and verify July has 321 kWh and the recent bill is RM110.40.
2. Repeat in **Read a quotation PDF**. Check 5 kWp and RM20,000 in the review and then in the editable form after confirmation. Both forms also support manual entry when extraction is unavailable.
3. After the approved frontend release, open the published Pages site in a fresh tab and repeat both tests with an approved ILMU budget. Record the release revision, backend hostname, HTTP statuses, observed values and confirmation behavior in issue #13. Keep PDFs and credentials out of the issue. Close it after both published-site checks pass. [Published site](https://baiqiefan.github.io/Solar-Checker/) · [Issue #13](https://github.com/baiqiefan/Solar-Checker/issues/13)

On 7 December 2026 the independent Production function answered the Pages preflight with **204** and denied an unrelated origin with **403**. Chrome loaded candidate frontend assets under the Pages origin and sent two real requests to that Production function. Both returned **200** with all seven requested values correct, and each form updated only after confirmation. A separate local missing-key test returned **503** for each document and both manual forms remained usable. The existing Raub PVGIS request returned **200** with 8,760 hourly values.

On 7 December the public Pages site still served a document reader pointing to the teammate's backend, where both synthetic requests had returned **503** in Phase 7. The next Pages release needs a fresh two-document check from the published URL. [Earlier Pages verification](https://github.com/baiqiefan/Solar-Checker/issues/13#issuecomment-7418158723)
