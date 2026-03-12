# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   └── api-server/         # Express API server
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts (single workspace package)
│   └── src/                # Individual .ts scripts, run via `pnpm --filter @workspace/scripts run <script>`
├── pnpm-workspace.yaml     # pnpm workspace (artifacts/*, lib/*, lib/integrations/*, scripts)
├── tsconfig.base.json      # Shared TS options (composite, bundler resolution, es2022)
├── tsconfig.json           # Root TS project references
└── package.json            # Root package with hoisted devDeps
```

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck` (which runs `tsc --build --emitDeclarationOnly`). This builds the full dependency graph so that cross-package imports resolve correctly. Running `tsc` inside a single package will fail if its dependencies haven't been built yet.
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck; actual JS bundling is handled by esbuild/tsx/vite...etc, not `tsc`.
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array. `tsc --build` uses this to determine build order and skip up-to-date packages.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes live in `src/routes/` and use `@workspace/api-zod` for request and response validation and `@workspace/db` for persistence.

- Entry: `src/index.ts` — reads `PORT`, starts Express, starts background data collector
- App setup: `src/app.ts` — mounts CORS, JSON/urlencoded parsing, routes at `/api`
- Routes: `src/routes/index.ts` mounts sub-routers; `src/routes/health.ts` exposes `GET /health` (full path: `/api/health`)
- `src/routes/route-stats.ts` — `GET /api/transport/route-stats?days=N` aggregated per-route metrics (observations, cancellation rate, avg speed, alert counts)
- `src/lib/data-collector.ts` — Background job collecting NTA GTFS-RT vehicle positions and service alerts every 60s, with 30-day rolling retention cleanup
- Depends on: `@workspace/db`, `@workspace/api-zod`
- `pnpm --filter @workspace/api-server run dev` — run the dev server
- `pnpm --filter @workspace/api-server run build` — production esbuild bundle (`dist/index.cjs`)
- Build bundles an allowlist of deps (express, cors, pg, drizzle-orm, zod, etc.) and externalizes the rest

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL. Exports a Drizzle client instance and schema models.

- `src/index.ts` — creates a `Pool` + Drizzle instance, exports schema
- `src/schema/index.ts` — barrel re-export of all models
- `src/schema/<modelname>.ts` — table definitions with `drizzle-zod` insert schemas
- `src/schema/vehicle-snapshots.ts` — `vehicle_snapshots` table (vehicle_id, route_id, lat, lng, speed, bearing, occupancy, snapshot_time)
- `src/schema/service-alert-snapshots.ts` — `service_alert_snapshots` table (alert_id, route_id, cause, effect, severity, header_text, snapshot_time)
- `drizzle.config.ts` — Drizzle Kit config (requires `DATABASE_URL`, automatically provided by Replit)
- Exports: `.` (pool, db, schema), `./schema` (schema only)

Production migrations are handled by Replit when publishing. In development, we just use `pnpm --filter @workspace/db run push`, and we fallback to `pnpm --filter @workspace/db run push-force`.

### `lib/api-spec` (`@workspace/api-spec`)

Owns the OpenAPI 3.1 spec (`openapi.yaml`) and the Orval config (`orval.config.ts`). Running codegen produces output into two sibling packages:

1. `lib/api-client-react/src/generated/` — React Query hooks + fetch client
2. `lib/api-zod/src/generated/` — Zod schemas

Run codegen: `pnpm --filter @workspace/api-spec run codegen`

### `lib/api-zod` (`@workspace/api-zod`)

Generated Zod schemas from the OpenAPI spec (e.g. `HealthCheckResponse`). Used by `api-server` for response validation.

### `lib/api-client-react` (`@workspace/api-client-react`)

Generated React Query hooks and fetch client from the OpenAPI spec (e.g. `useHealthCheck`, `healthCheck`).

### `scripts` (`@workspace/scripts`)

Utility scripts package. Each script is a `.ts` file in `src/` with a corresponding npm script in `package.json`. Run scripts via `pnpm --filter @workspace/scripts run <script>`. Scripts can import any workspace package (e.g., `@workspace/db`) by adding it as a dependency in `scripts/package.json`.

### `artifacts/totally-dublin` (`@workspace/totally-dublin`)

Mobile-first app-style Dublin city dashboard. Uses React + Vite + Tailwind CSS with a teal/dark-navy color scheme.

**UI Architecture:**
- `MobileShell` — max-430px centered container with `BottomNav` (Home, Search, Map, Events, More)
- `SplashScreen` — branded loading screen shown for 2.5s on first load
- `HomeScreen` — location-aware dashboard with weather-driven layout (Rain/Sunny/Neutral modes reorder cards), My Commute strip (up to 3 saved routes with reliability indicators and taxi fare comparison), ghost bus badges on departures, live API cards: Weather Impact (contextual travel tips + weather mode banner), Nearest Transport (bus/LUAS/DART with taxi fare estimates), Traffic Near You (TomTom incidents within 5 km), Live Buses Nearby (NTA vehicles within 1 km), Nearby Parking (static spots ranked by GPS distance), Cycling suggestion card (sunny mode only)
- `EventsPage` — `/events` route with searchable, filterable event listing (date: Today/This Week/This Month/All, category filter, sort by distance, expand for description)
- `CommuteAdvisor` — `/commute-advisor` route with Places Autocomplete + My Location geolocation input
- `CommuteResults` — `/commute-advisor/results` route with route details, transport conditions, weather impact
- `MapPage` — `/map` route with DublinMap + DirectionsPanel, traffic/vehicle overlays, layer controls
- Placeholder pages for Search and More tabs

**Contexts:**
- `src/context/LocationContext.tsx` — GPS geolocation context (LocationProvider + useUserLocation hook), exports `distKm()` + `fmtDist()` helpers
- `src/context/GoogleMapsProvider.tsx` — singleton Google Maps API loader; prevents "Loader called with different options" crash

**Key files:**
- `src/lib/taxiFare.ts` — NTA regulated taxi fare estimator (day/night tariff based on distance + time)
- `src/components/MyCommuteStrip.tsx` — collapsible My Commute section with up to 3 saved routes, reliability indicators, ghost bus warnings, and taxi fare comparisons (persisted in localStorage)
- `src/App.tsx` — routing with wouter, LocationProvider + GoogleMapsProvider wrapping
- `src/components/MobileShell.tsx` — mobile container + bottom nav
- `src/components/BottomNav.tsx` — sticky bottom nav (Home, Search, Map, Events, More)
- `src/components/SplashScreen.tsx` — branded splash/loading screen
- `src/components/DublinMap.tsx` — Google Map with markers, traffic/vehicle overlays, collapsible layer controls
- `src/components/DirectionsPanel.tsx` — directions form with Places Autocomplete, geolocation, back button
- `src/pages/HomeScreen.tsx` — location-aware home with all live API cards
- `src/pages/EventsPage.tsx` — events listing with date/category filters and search
- `src/pages/CommuteAdvisor.tsx` — commute input with Places Autocomplete
- `src/pages/CommuteResults.tsx` — commute results page
- `src/pages/MapPage.tsx` — map view wrapper
- `src/pages/PlaceholderPage.tsx` — placeholder for Search/More
