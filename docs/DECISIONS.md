# Decisions

Newest first. One entry per decision: date, decision, why, who agreed.

## 2026-12-03 — Website on GitHub Pages, solar data service on Vercel
- **Decision:** GitHub Pages serves the website. `api/solar.ts` runs on Vercel and allows
  requests from `https://baiqiefan.github.io` only.
- **Why:** Pages cannot run server code, and PVGIS cannot be called from the browser.
- **Agreed by:** Dev B (proposal in docs/github-pages.md), Dev A.
- **Note:** a first request can take over 30 s, so `vercel.json` allows 60 s.

## 2026-12-01 — Engine adapts to Dev B's Vite scaffold; engine server code in `api/`
- **Decision:** Dev B scaffolded Vite + React (the original brief said Next.js). The engine
  goes along with that: engine in `src/engine/`, contract in `src/lib/types.ts`, PVGIS proxy
  as a Vercel Function in `api/solar.ts`.
- **Why:** the engine is pure TypeScript, so the framework doesn't affect it, and Vite +
  Vercel Functions covers both server endpoints this app needs.
- **Note for Dev B:** `npm run dev` doesn't run `api/`; `vercel dev` does. Any ILMU key must
  be server-side and never named `VITE_*`.
- **Fact checked:** PVGIS-ERA5 `seriescalc` returns hourly data for Kuala Lumpur, and its
  responses carry no `Access-Control-Allow-Origin` header → a server proxy is required.
