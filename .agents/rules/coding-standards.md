---
trigger: always_on
---

# Coding & Architecture Standards

## 1. Architecture & Layering
- **Standard Laravel for Go layout** (`AGENTS.md`): organize backend code in `routes/`, `handlers/<resource>/`, `models/`, `services/`, `jobs/`, `events/`, `listeners/`, `commands/`, and `database/`.
- Keep handlers lean and resource-oriented using standard CRUD actions (`Index`, `Create`, `Store`, `Show`, `Edit`, `Update`, `Destroy`), creating focused sub-resource handler packages instead of custom verb methods.
- **Frontend organization (`resources/js/`)**: organize Inertia React code into `pages/`, `layouts/`, `components/`, `lib/`, and `types/` (using Inertia `<Form>` / `useForm` for form submissions and a reusable API client under `lib/` when making standalone API calls).

## 2. Naming Conventions
- **Classes**: `PascalCase`
- **Variables & Functions**: `camelCase` (use `snake_case` in Python projects)
- **Constants**: `UPPER_CASE` always
- **Language**: Write code, identifiers, and comments in **English** by default, unless translating a domain term would make it less intuitive.

## 3. Control Flow & Typing
- **No `else` after `return`**: Always use early returns; leave the `if` block with `return` and omit `else`.
- **`switch` vs. Object Mapper**: Use `switch` only when it is clearly optimal; otherwise, prefer an object/dictionary mapper.
- **Strict typing**: Never use `any` or `as any` (or equivalent type-escape hatches).
- **Linters**: Always configure and follow the standard linter/formatter for each language.

## 4. Testing
- **Backend feature & component tests**: write HTTP feature tests and subsystem tests under `tests/feature/` using `tests.New(t)` (and co-located unit tests in `resources/js/lib/` or `resources/js/components/` for frontend helpers/components).
- **Incremental test updates**: whenever new behavior or helper functions are added, add corresponding tests to the relevant test file.

## 5. Environment, Credentials & Docker
- **Credentials**: Never hardcode secrets or credentials; always load them from environment variables (`.env`).
- **Docker & Docker Compose**:
  - Define service ports in `.env` and map containers to the **same port on the host** (e.g., `$API_PORT:$API_PORT`).
  - Always reference environment variables in `docker-compose.yml` using `$VARIABLE` syntax, **not** `"${VARIABLE}"`.

