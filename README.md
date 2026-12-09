# Vizu

An open-source Business Intelligence (BI) and Dashboard Builder platform inspired by Metabase, featuring dynamic multi-database connectivity and concurrent query execution—built to evaluate and showcase **Laravel Go**.

## Overview

Vizu lets teams connect external relational and analytical databases, explore schemas at runtime, write or build queries safely, and assemble interactive dashboards with real-time visualizations.

This project serves both as a practical, self-hosted BI tool and as a real-world testbed for **Laravel Go**'s developer ergonomics, concurrency primitives, and full-stack Inertia.js workflow.

## Core Features

- **Multi-Database Connectors**: Dynamic connection pooling and management across multiple data sources (PostgreSQL, MySQL, SQLite, ClickHouse, SQL Server, and more) built on Go's standard `database/sql` ecosystem.
- **Dynamic Query Engine**: Runtime schema introspection, ad-hoc SQL execution with read-only guardrails, and per-widget timeout cancellation via `context.Context`.
- **Concurrent Dashboard Execution**: Parallel widget query execution powered by native Go goroutines so multi-chart dashboards load concurrently without blocking.
- **Interactive Visualizations**: Customizable charts, data tables, KPI cards, and filterable dashboards delivered through an Inertia.js + React SPA frontend.
- **Caching & Background Queues**: Query result caching and scheduled report/snapshot jobs backed by Laravel Go's built-in cache and queue layers.

## Tech Stack

- **Backend**: Go (`net/http`), **Laravel Go** (routing, middleware, typed struct validation, generics ORM, queues, caching)
- **Frontend**: Inertia.js v3 with React & TypeScript (Tailwind CSS + Vite Plus)
- **Infrastructure**: Docker & Docker Compose with environment-driven configuration

## Architecture & Coding Standards

Vizu follows **Laravel for Go's native project layout** (`AGENTS.md`) combined with the code quality, typing, and Docker rules in `.agents/rules/coding-standards.md`:

- **Backend Layout**:
  - `bootstrap/app.go` — application options, middleware, drivers, migrations, and service wiring
  - `routes/` (`web.go`, `api.go`, `channels.go`) — HTTP route definitions
  - `handlers/` — resource-oriented handler packages (`sessions`, `registrations`, `passwordresetlinks`, `passwordresets`, `dashboard`, `welcome`) using standard CRUD verbs (`Index`, `Create`, `Store`, `Show`, `Edit`, `Update`, `Destroy`)
  - `models/` — database models, `auth.Authenticatable`, and authorization policies
  - `services/` & `database/` — shared application services, migrations, seeders, and factories
  - `tests/feature/` — HTTP feature tests using `tests.New(t)` and subsystem fakes
- **Frontend Layout (`resources/js/`)**:
  - `pages/` — Inertia React page components (`Auth/Login.tsx`, `Auth/Register.tsx`, `Dashboard.tsx`, etc.)
  - `layouts/` & `components/` — shared layouts and reusable UI components
  - `lib/` & `types/` — frontend helpers, constants, and strict TypeScript types (with co-located unit tests)
- **Environment & Docker Conventions**: All secrets and service ports are loaded from `.env`, with `docker-compose.yml` mapping matching host and container ports using `$VARIABLE` syntax (e.g., `$DB_PORT:$DB_PORT`, `$SERVER_PORT:$SERVER_PORT`).

## AI Agents & Skills Workflow

This repository includes a pre-configured `.agents/` setup for AI-assisted architecture validation, code review, testing, and scaffolding:

- **Rules**: `.agents/rules/coding-standards.md`
- **Agents**: `architect`, `code-reviewer`, `refactorer`, `security-auditor`, `test-engineer`
- **Skills**: `project-setup`, `create-module`, `docker-compose-template`, `setup-api-client`, `pre-commit-check`, `conventional-commit`

## Getting Started

### Option 1: Full Stack via Docker Compose

```bash
# 1. Configure environment variables
cp .env.example .env

# 2. Generate an application key (if APP_KEY is empty in .env)
laravel key:generate

# 3. Start PostgreSQL and the Vizu application
docker compose up -d --build
```

Once healthy, the application is available at `http://localhost:8000`.

### Option 2: Hot-Reload Development (Host App + Docker PostgreSQL)

```bash
# 1. Start only the PostgreSQL container
docker compose up -d postgres

# 2. Run database migrations
laravel migrate

# 3. Start the Go server, queue worker, and Vite dev server with hot reload
laravel dev
```
