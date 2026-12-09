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
- **Frontend**: Inertia.js with React & TypeScript (Vite + Base API client & feature service layers)
- **Infrastructure**: Docker & Docker Compose with environment-driven configuration

## Architecture & Coding Standards

Vizu follows a strict **feature-based modular architecture** (defined in `.agents/rules/coding-standards.md`):

- **Feature Modules**: Domain features are organized into self-contained modules (e.g., `auth`, `connections`, `queries`, `dashboards`, `widgets`).
- **Module Layer Separation**: Each backend module is split into clear layers:
  - `Routes` — endpoint definitions
  - `Validations` — input/request validation
  - `Controller` — request/response handling
  - `Model` — data structures, schemas, and entities
  - `Service` — business logic
- **Co-located Tests**: Unit and integration tests live alongside each backend and frontend module.
- **Shared Utilities**: Reusable domain helpers are grouped into dedicated classes/structs inside `utils/`.
- **Environment & Docker Conventions**: All secrets and service ports are loaded from `.env`, with `docker-compose.yml` mapping matching host and container ports using `$VARIABLE` syntax (e.g., `$API_PORT:$API_PORT`).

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
