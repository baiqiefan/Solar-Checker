# Frontend hosting on GitHub Pages

The team selected GitHub Pages for the static frontend. Its production address is [Solar-Checker](https://baiqiefan.github.io/Solar-Checker/). The backend proposal below needs teammate approval.

## Repository owner setup

1. Open the repository on GitHub and select **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**. The repository already supplies the workflow. Leave the custom domain empty for the expected `github.io` address. There is no publishing branch or folder to select in this mode.
3. When the team is ready to publish, review the preparation on `dev-product` and merge the approved changes into `main`. That push triggers **Actions → Deploy frontend to GitHub Pages**. Development-branch pushes do not trigger the workflow.
4. After the build and deploy jobs succeed, open the URL in the `github-pages` deployment environment or use **Settings → Pages → Visit site**. If repository Actions are disabled, enable Actions for this repository under **Settings → Actions → General** and allow the GitHub-owned actions used by the workflow.

The build job reads Node's version from `package.json`, installs the committed `package-lock.json` with `npm ci`, runs Vitest, then runs the existing build script, which includes TypeScript checks. Only `dist/` becomes the Pages artifact. Deployment uses the built-in GitHub token and the job’s OIDC permission. The frontend deployment requires no service credentials. [GitHub Pages publishing settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Custom Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## Local verification

Use Node 24.x. From the repository root run:

```sh
npm ci
npm test
npm run build
npm run preview
```

Open `http://localhost:4173/Solar-Checker/` on the default preview port. Check the homepage image, open `#calculator` or `#quote-checker`, and reload. Complete a form in that tab to check the dynamically loaded results and report. Direct report URLs require a valid local session. Hash routes keep Pages requests at the project index on refresh.

For ordinary development, `npm run dev` serves the app at the root of the printed local URL. Vite prefixes production HTML, styles, and JavaScript with `/Solar-Checker/`. Public assets referenced from React should use `import.meta.env.BASE_URL`. [Vite deployment guide](https://vite.dev/guide/static-deploy.html#github-pages)

## Backend proposal for teammate approval

The earlier Vercel design in `PROJECT.md` and `docs/DECISIONS.md` on `main` describes both a static site and server functions. Pages serves site files. Requests to a relative `/api/solar` or `/api/parse` on a Pages URL will not run those functions.

| Capability | Hosting and current behavior |
| --- | --- |
| Manual calculator, quotation checks, reports and PDF printing | Run in the browser. The current calculator provider is an explicitly labeled fixture. Manual review works without a backend and the quotation report makes example comparisons opt-in. |
| Solar resource data for real estimates | `main` contains the Vercel function `GET /api/solar`. It validates coordinates and roof angles, fetches PVGIS and caches responses. Host it separately for the browser-side engine. The NASA POWER fallback described in the project brief is planned. |
| ILMU document reading and explanations | Extraction of bills and quotations and multilingual explanations need server-side ILMU calls. Document upload is currently disabled. The proposed `POST /api/parse` endpoint and extraction interface are future work. See the [document extraction handoff](quote-extraction.md). |

**Proposed connection.** Retain the existing solar function on a separate HTTPS backend, such as a Vercel Functions project. Agree on its production origin with Dev A. At integration time, provide the frontend with only that public origin (for example a repository variable named `VITE_API_ORIGIN`) and build endpoint URLs against it. Configure this only once there is a real caller. Keep `ILMU_API_KEY` and any other credentials in the backend host’s secret store. Every `VITE_*` value is public in the browser bundle.

**Required backend change.** The current solar function on `main` does not return cross-origin headers. On the backend, allow the exact frontend origin `https://baiqiefan.github.io` (origins have no path), return the appropriate CORS headers on errors too, and handle preflight for future document POST requests. Use a separate explicit local-development origin when needed. Validate parameters, limit upstream requests, and constrain file size/type and ILMU usage on the backend. CORS alone does not control who can call a public endpoint. Process uploaded documents transiently and keep their contents out of logs and caches.

**Failure behavior.** If a real calculation cannot obtain solar data, return an error or an unavailable estimate through the existing provider interface. Keep quotation entry, consistency findings, and printing usable. Never substitute the example fixture in a real provider’s error path.

**Approval needed.** Agree on the backend host and URL, allowed origins, which endpoints are ready, and who manages credentials and usage limits. Record the accepted split in the shared decision log and update the Vercel frontend reference in the project brief when integrating on `main`.
