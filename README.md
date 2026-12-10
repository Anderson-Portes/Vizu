# Vizu

An open-source Business Intelligence (BI) and Dashboard Builder platform inspired by Metabase, featuring multi-database and spreadsheet connectivity, no-code + SQL querying, concurrent dashboard execution, Redis caching, public sharing, and scheduled CSV/email reports—built with **Laravel Go** + **Inertia React**.

## Core Features

- **Data Sources (Databases & Files)**:
  - External connections: PostgreSQL, MySQL, MariaDB, and SQLite with SSL options, AES-GCM encrypted credential storage, connection probing, and live schema inspection.
  - File & Spreadsheet ingestion: upload `.csv`, `.xlsx`, or `.json` files (`up to 15 MB`), parsed in Go and materialized into queryable SQLite workspaces with full SQL & visual exploration.
- **SQL Workbench & No-Code Visual Query Builder**:
  - Read-only SQL workbench (`SELECT`, `WITH`, `EXPLAIN`, `SHOW`, `DESCRIBE`, `PRAGMA`) with DDL/DML guardrails, parameterized variables (`{{param}}`), and optional clauses (`[[AND col = {{param}}]]`).
  - No-code Visual Query Builder to pick tables, columns, joins/filters, groupings, aggregations, sorting, and limits before opening in SQL.
- **Interactive Dashboards**:
  - 12-column responsive grid with HTML5 drag-and-drop widget reordering and inline quick width controls (`1/3`, `1/2`, `2/3`, `Full`).
  - Rich widget types with live preview while editing: KPI cards, Bar, Line, Area, Pie charts, and Data Tables.
  - Multi-series (`value_columns`), stacked Bar/Area charts, customizable hex color palettes with presets, and dashboard-wide filter bars mapped per widget.
  - Export charts as high-DPI PNG images and export full dashboards cleanly to PDF via print styles.
- **Workspace Organization & Audit**:
  - Color-coded **Collections** and **Favorites** across queries and dashboards.
  - **Execution History** (`/history`) logging workbench, dashboard, public-link, and scheduled executions with status/source filtering.
- **Public Sharing, TV Mode, Redis Cache & Scheduled Reports**:
  - Token-based read-only public sharing (`/share/{token}`) without leaking underlying connection credentials, plus fullscreen **TV Mode** and configurable auto-refresh intervals (`30s`, `1m`, `5m`).
  - Per-dashboard Redis result caching (`cache.Remember`) with explicit manual refresh bypass.
  - Automated CSV + email report schedules (`hourly`, `daily`, `weekly`) queued through **Redis** (`queue:work`) and dispatched by the Go scheduler (`schedule:work`).

## Tech Stack

- **Backend**: Go, **Laravel Go** (`go.laravel.com` routing, validation, ORM, auth policies, cache, queues, scheduler, mail)
- **Frontend**: Inertia.js v3, React 19, TypeScript (strict, zero `any`), Tailwind CSS, shadcn/ui, Recharts, Vite Plus
- **Infrastructure**: Docker & Docker Compose (`postgres`, `redis`, `app`, `queue`, `schedule`)

## Architecture Layout

- `bootstrap/app.go` — application wiring, middleware, drivers, jobs, scheduler, and services
- `routes/` (`web.go`, `api.go`, `channels.go`) — authenticated & public routes
- `handlers/` — resource-oriented HTTP handler packages (`connections`, `connectionfiles`, `queries`, `queryruns`, `queryhistory`, `collections`, `dashboards`, `dashboardcards`, `dashboardexecutions`, `dashboardfilters`, `dashboardshares`, `dashboardsettings`, `dashboardschedules`, `dashboardscheduleruns`, `publicdashboards`)
- `models/` & `database/` — ORM models, authorization policies, forward-only migrations, and factories
- `services/datasources/` — SQL executor, file-to-SQLite importer (`excelize`), batch runner, and cached dashboard runner
- `jobs/`, `mails/`, `commands/`, `resources/views/mails/` — queued report job, email mailable + template, and minute scheduler
- `resources/js/` — Inertia pages, components, layouts, helpers, types, and Vitest unit tests
- `tests/feature/` — HTTP feature tests, policy tests, queue/mail/scheduler tests

## Getting Started

### Option 1: Full Stack via Docker Compose

```bash
# 1. Configure environment variables
cp .env.example .env

# 2. Generate an application key (if APP_KEY is empty in .env)
laravel key:generate

# 3. Build and start PostgreSQL, Redis, App, Queue Worker, and Scheduler
docker compose up -d --build
```

Once healthy:
- Application UI: `http://localhost:8000`
- Containers: `vizu-postgres`, `vizu-redis`, `vizu-app`, `vizu-queue`, `vizu-schedule`

### Option 2: Local Development (Host App + Docker Databases)

```bash
# 1. Start PostgreSQL and Redis containers
docker compose up -d postgres redis

# 2. Run database migrations
laravel migrate

# 3. Start the Go server, worker, and Vite dev server
laravel dev
```

## Verification Commands

```bash
# Frontend check, typecheck, unit tests, and production bundle
npm run check && npm run types:check && npm test && npm run build

# Backend vet, linter, and full Go test suite
go vet ./... && golangci-lint run && go test -count=1 ./...
```
