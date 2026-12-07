# Frontend hosting on GitHub Pages

The team selected GitHub Pages for the static frontend. Its production address is [Solar-Checker](https://baiqiefan.github.io/Solar-Checker/). The weather service runs on a separate HTTPS origin.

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

## Backend services and configuration

The Pages frontend calls the separate Vercel solar function at `https://solar-checker-five.vercel.app/api/solar`. Each GET sends four public weather parameters: rounded latitude, longitude, panel tilt and compass azimuth. The service permits the Pages origin `https://baiqiefan.github.io` through CORS. Local Vite development and preview forward this endpoint through the local server. Requests can take 8–35 seconds on a cold cache, and the frontend times out after 65 seconds. Household bills, prices, installer names and documents stay out of that request.

The weather and document services have independent production defaults. The bill and quotation reader calls `https://solar-checker-ilmu-backend.vercel.app/api/parse` after consent. Both defaults work without repository-variable permissions. If a service moves, set its public HTTPS origin in **Settings → Secrets and variables → Actions → Variables** and rebuild from `main`. Use `VITE_API_ORIGIN` for PVGIS and `VITE_DOCUMENT_API_ORIGIN` for document extraction. Each value contains only the origin, without an API path. Keep `ILMU_API_KEY` in the extraction project's server-side Production settings.

The calculation engine and quotation checks run in the browser. Manual quotation review remains available during a weather-service outage. The Phase 6 document reader uses a separate Vercel extraction function and requires server-side ILMU credentials. [Calculator integration and reproducible test](dashboard-engine-integration.md) · [Document reader setup and verification](quote-extraction.md)
