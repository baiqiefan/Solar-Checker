# Decisions

Newest first. One entry per decision: date, decision, why, who agreed.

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
