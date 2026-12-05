# Sooner Map: OU Campus Navigation

Sooner Map is a cross-platform (iOS and Android) mobile app for navigating the University of Oklahoma's Norman campus. It is built primarily for students, with visitors, parents, and campus staff as secondary audiences, and answers questions that a paper map or the official campus website can't:

- Where is this building, and how long will it take me to walk there?
- Which entrance is accessible, and does the building have a working elevator right now?
- Where is the nearest WEPA printer, or somewhere to eat?
- Is anything happening on campus right now, such as construction, closures, a broken elevator, or an event blocking a walkway?

Two things set it apart from OU's existing static map:

1. **Crowdsourced, time-limited reports.** Users can submit categorized reports (elevator outage, construction, event, hazard, closure) that appear on the map for everyone, can be upvoted or downvoted, and expire automatically.
2. **A natural-language campus assistant.** Users can ask questions in plain English and get answers grounded in the app's own live data, instead of tapping through menus.

The app covers the Norman campus only. It gives walking routes with distance and estimated walk time, but not indoor turn-by-turn navigation. Everyone signs in with a verified `@ou.edu` email address before the map opens; there is no guest mode.

## Team — Group B

- Andy Henson
- Dorothy Yoon
- Tyler Stageberg
- Nathan Sandoval
- Will Aclin

## Course

CS-3203-001, Fall 2026

## Features

- Interactive campus map with building and room locations
- Campus/building data collection and integration
- Accessibility mapping (ramps, elevators, door buttons)
- Walking navigation with walk time calculations
- AI navigation assistant connected to the map
- Traffic/issue/event/maintenance reporting
- Accounts restricted to verified `@ou.edu` email addresses, with a separate app password
- Password recovery with a six-digit email code, entered in the app

## Screenshots

Design mockups for the main screens. The app is being built to match these; see [`docs/design/design-system.md`](docs/design/design-system.md) for the full design system.

| Campus map                                                            | AI guide                                                       | Report a condition                                                     | Sign in                                                        |
| --------------------------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------- |
| <img src="docs/design/stitch/interactive_campus_map.png" width="200"> | <img src="docs/design/stitch/ai_campus_guide.png" width="200"> | <img src="docs/design/stitch/report_campus_condition.png" width="200"> | <img src="docs/design/stitch/ou_sooner_login.png" width="200"> |

## Tech Stack

| Layer              | Technology                                                                                                        |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Mobile app         | React Native + Expo SDK 58 (Expo Router for file-based navigation), TypeScript                                    |
| Map rendering      | `react-native-maps`                                                                                               |
| Walking directions | Mapbox Directions API (walking profile)                                                                           |
| Data fetching      | TanStack Query (React Query)                                                                                      |
| Database           | Supabase (PostgreSQL + PostGIS), with Row Level Security                                                          |
| Auth & realtime    | Supabase Auth (verified `@ou.edu` email + password) and Supabase Realtime for live report updates                 |
| Backend API        | Node.js 20+, Express, TypeScript, Zod for request validation                                                      |
| AI service         | Python 3.11+, FastAPI, Pydantic, OpenAI API (retrieval-augmented assistant and report classification)             |
| Testing & tooling  | Jest and Testing Library (mobile), Vitest and Supertest (API), pytest (AI service), ESLint, Prettier, Ruff, Black |
| Repo structure     | npm workspaces monorepo (`apps/mobile`, `apps/api`, `apps/ai-service`, `packages/shared-types`)                   |

## Architecture

```mermaid
flowchart LR
  app["Mobile app<br/>React Native + Expo"]
  db[("Supabase<br/>Postgres + PostGIS<br/>Auth · Realtime")]
  api["Node API<br/>Express + TypeScript"]
  ai["AI service<br/>Python + FastAPI"]
  mapbox["Mapbox Directions"]
  openai["OpenAI API"]

  app -- "reads, sign-in, live reports" --> db
  app -- "report writes, votes, chat" --> api
  app -- "walking routes" --> mapbox
  api -- "writes (service role)" --> db
  api -- "chat, classify report" --> ai
  ai -- "read-only retrieval" --> db
  ai --> openai
```

The app reads campus data straight from Supabase through Row Level Security–protected views. Anything that writes or costs money (reports, votes, the assistant) goes through the Node API, which validates, rate-limits and calls the AI service. The AI service only reads. See [design doc §4](docs/design-doc.md#4-architecture) for the boundary rules.

## Documentation

| Document                                                                               | What's in it                                                                      |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| [`docs/design-doc.md`](docs/design-doc.md)                                             | Full spec: scope tiers, architecture, data model, API, phases, definition of done |
| [`docs/design/design-system.md`](docs/design/design-system.md)                         | UI tokens, components, and screen designs                                         |
| [`docs/color-palette.md`](docs/color-palette.md)                                       | Dark-theme color tokens for surfaces, report categories, and map layers           |
| [`docs/ou-sign-in.md`](docs/ou-sign-in.md)                                             | OU-email sign-in, password recovery, local and hosted Supabase auth setup         |
| [`apps/mobile/README.md`](apps/mobile/README.md)                                       | Mobile app layout and conventions                                                 |
| [`apps/mobile/src/teamComponents/README.md`](apps/mobile/src/teamComponents/README.md) | Each team member's component, its owner, and what it connects to                  |
| [`apps/api/README.md`](apps/api/README.md)                                             | Node API endpoints, auth, rate limits                                             |
| [`apps/ai-service/README.md`](apps/ai-service/README.md)                               | AI assistant endpoints and how answers stay grounded                              |
| [`supabase/seed/README.md`](supabase/seed/README.md)                                   | Where campus data comes from and how to edit it                                   |
| [`CWE/`](CWE/)                                                                         | Each member's CWE security write-ups and examples (CWE-125, 306, 476, 862)        |

## Getting Started

### Prerequisites

| Tool                                                              | Needed for                            |
| ----------------------------------------------------------------- | ------------------------------------- |
| [Node.js 20+](https://nodejs.org/) and npm                        | Everything (mobile app, API, tooling) |
| [Git](https://git-scm.com/)                                       | Cloning and contributing              |
| [Expo Go](https://expo.dev/go) on your iOS or Android phone       | Running the app on a device           |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | Local Supabase database and auth      |
| [Python 3.11+](https://www.python.org/)                           | AI service and the root `test/` suite |

The Supabase CLI is installed by `npm install` (it's a dev dependency), so you don't need to install it separately.

### Local setup

The app requires sign-in before the map opens, so you need local Supabase running even to look around. The API and AI service are needed for reports and the AI guide. Run each service in its own terminal, from the repo root unless noted.

**Never commit `.env` files.** Service-role keys and the OpenAI key stay server-side. The mobile app only ever gets public keys.

**0. Clone and install.**

```bash
git clone https://github.com/NathanSando/OUCampusMap.git
cd OUCampusMap
npm install
cp apps/mobile/.env.example apps/mobile/.env
```

**1. Database (local Supabase in Docker).** Start Docker Desktop first.

```bash
npm run db:start   # prints the API URL, anon key, and service_role key; keep these
npm run db:reset   # applies supabase/migrations and loads the seed data
```

`db:reset` wipes local accounts. After the first time, use `npm run db:start` / `db:stop` and only reset when you need a fresh database.

**2. Node API.** Copy [`apps/api/.env.example`](apps/api/.env.example) to `apps/api/.env` and fill in `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and any random string for `AI_SERVICE_SHARED_SECRET`.

```bash
npm run api        # check http://localhost:3000/api/health
```

**3. AI service.** Copy [`apps/ai-service/.env.example`](apps/ai-service/.env.example) to `apps/ai-service/.env` and fill in `OPENAI_API_KEY`, the same Supabase values, and the **same** shared secret you used for the API.

```bash
cd apps/ai-service
py -3.11 -m venv .venv          # macOS/Linux: python3 -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```

**4. Mobile app.** In `apps/mobile/.env`, set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` from step 1 and `EXPO_PUBLIC_API_BASE_URL` (for example `http://192.168.1.20:3000`). Optionally set `EXPO_PUBLIC_MAPBOX_PUBLIC_TOKEN` to a public `pk.*` token; without it, directions fall back to a labelled straight-line estimate.

```bash
npm run mobile
```

Scan the QR code in the terminal with Expo Go (Android) or the Camera app (iOS). Your phone and computer must be on the same Wi-Fi network.

> On a physical phone, use your computer's **LAN IP address** instead of `localhost` or `127.0.0.1` in the mobile `.env` (for example `http://192.168.1.20:54321` for Supabase). Restart Expo after changing `.env`.

**5. Create an account.** Sign up in the app with an `@ou.edu` email address and an app password of at least 12 characters. Local Supabase doesn't send real email: open Mailpit at <http://127.0.0.1:54324> on your computer, click the confirmation link, then sign in. Password recovery codes also land in Mailpit. Supabase Studio at <http://127.0.0.1:54323> shows accounts under Authentication > Users.

Each teammate's local database is separate, so accounts aren't shared through Git. See [`docs/ou-sign-in.md`](docs/ou-sign-in.md) for the full sign-in and recovery details and for setting up a hosted Supabase project.

> If the Supabase variables in `apps/mobile/.env` are blank, the app falls back to "demo mode" with bundled seed data. Because sign-in is required, demo mode stops at the sign-in screen. It's only used by the automated screen tests.

### Common commands

| Command                        | What it does                                                       |
| ------------------------------ | ------------------------------------------------------------------ |
| `npm run mobile`               | Start the Expo dev server (port 8095)                              |
| `npm run api`                  | Start the Node API with hot reload (port 3000)                     |
| `npm run ai`                   | Start the AI service on port 8000 (uses the Windows `py` launcher) |
| `npm run db:start` / `db:stop` | Start or stop local Supabase                                       |
| `npm run db:reset`             | Regenerate seed files from CSVs and rebuild the local database     |
| `npm run seed:generate`        | Regenerate seed files after editing `supabase/seed/data/*.csv`     |
| `npm run lint`                 | ESLint across the TypeScript workspaces                            |
| `npm run typecheck`            | TypeScript type check                                              |
| `npm test`                     | Jest (mobile), Vitest (API), and shared-types tests                |
| `npm run format`               | Format everything with Prettier                                    |

For the AI service, run `pytest -q && ruff check . && black --check .` inside `apps/ai-service`.

### Tests

| Suite                     | What it covers                                                                    | Run                                   |
| ------------------------- | --------------------------------------------------------------------------------- | ------------------------------------- |
| Mobile (Jest)             | Every screen renders; search, geo, class schedule; sign-in, sessions and recovery | `npm test --workspace apps/mobile`    |
| API (Vitest + Supertest)  | Validation, expiry, rate limits and routes against in-memory fakes                | `npm test --workspace apps/api`       |
| API integration           | Reports, voting, deletion and expiry against a real (local) Supabase database     | see below                             |
| AI service (pytest)       | Retrieval, grounding and classification parsing (OpenAI is mocked)                | `pytest -q` in `apps/ai-service`      |
| Team components (`test/`) | One Python file per team component (see below)                                    | `python -m unittest discover -s test` |

The API integration tests are skipped unless you point them at a database. With local Supabase running (`npm run db:start && npm run db:reset`), copy the `API URL` and `service_role key` that `npx supabase status` prints:

```bash
# macOS/Linux
SUPABASE_TEST_URL=http://127.0.0.1:54321 SUPABASE_TEST_SERVICE_ROLE_KEY=<service_role key> npm test --workspace apps/api
```

```powershell
# Windows PowerShell
$env:SUPABASE_TEST_URL = "http://127.0.0.1:54321"; $env:SUPABASE_TEST_SERVICE_ROLE_KEY = "<service_role key>"; npm test --workspace apps/api
```

They create and delete their own throwaway users. Never point them at a production project.

The root `test/` folder holds one standard-library Python test file per team component:

| File                                 | Component                  | What it does                                                                                 |
| ------------------------------------ | -------------------------- | -------------------------------------------------------------------------------------------- |
| `test_accessibilityFilter.py`        | accessibilityFilter        | Accessibility marker types, labels, and map layer definitions                                |
| `test_aiCampusAgent.py`              | aiCampusAgent              | Mirrors the AI service: auth, validation, retrieval, grounded prompts, report classification |
| `test_authentication.py`             | authentication             | Runs the real mobile Jest auth suites (needs Node.js and `npm ci`; Supabase is mocked)       |
| `test_locationTracker.py`            | locationTracker            | Keeps the last good GPS reading and ignores bad ones                                         |
| `test_maintenanceReportGenerator.py` | maintenanceReportGenerator | Report pin validation: on-map coordinates, non-empty complaint, no duplicate pins            |

Run one file with, for example, `python -m unittest discover -s test -p test_authentication.py -v`.

## Contributing

### Branching Strategy

We use a three-tier branching model to keep `main` stable and avoid conflicts between team members:

- **`main`**: always deployable. Only updated through reviewed pull requests.
- **`dev`**: integration branch. Finished features are merged here first and tested together.
- **Task branches**: one per task, created off `dev`, with a prefix that matches the kind of change:
  - `feat/` new functionality, e.g. `feat/accessibility-mapping`, `feat/walk-time-calculation`
  - `fix/` bug fixes, e.g. `fix/marker-offset`
  - `docs/` documentation only, e.g. `docs/setup-guide`
  - `chore/` tooling, config, or dependencies, e.g. `chore/monorepo-setup`

### Workflow

1. Pick a task from the current sprint and make sure it is assigned to you.
2. Create a branch off `dev`:
   ```bash
   git checkout dev
   git pull
   git checkout -b feat/your-feature-name
   ```
3. Commit in small, frequent commits using [conventional commit](https://www.conventionalcommits.org/) prefixes: `feat:`, `fix:`, `docs:`, `chore:`, `test:`.
4. Before opening a PR, run the same checks CI runs:
   ```bash
   npm run format:check && npm run lint && npm run typecheck && npm test
   ```
   If you edited a CSV in `supabase/seed/data/`, run `npm run seed:generate` and commit the regenerated files too.
5. Squash your work into clean commits (`git rebase -i HEAD~n`, where n is the number of commits), then rebase onto the latest `dev`:
   ```bash
   git fetch origin
   git rebase origin/dev
   ```
6. Push your branch and open a Pull Request into `dev`. Say what changed, name the task it completes, and include a screenshot for UI changes.
7. At least **one teammate must approve** the PR, and CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) must pass before merging.
8. Once a stable set of features works together on `dev`, `dev` is merged into `main`.

### Why this workflow?

- **Branching** isolates each person's work (e.g. Andy and Nathan on accessibility mapping, Tyler on the map prototype) so no one breaks `main` while experimenting.
- **Squashing** keeps the commit history readable: one commit is one change, not a dozen "wip" commits.
- **Rebasing** avoids messy merge commits and keeps a linear, easy-to-follow history.
- **Pull requests** make sure every change is reviewed and tested before it reaches a shared branch.

### Code conventions

- TypeScript is formatted with Prettier and linted with ESLint. Python is formatted with Black and linted with Ruff. CI enforces both.
- Types shared by the app and the API live in `packages/shared-types`. Change them there, not in each app.
- Campus data is edited in the CSVs under `supabase/seed/data/`, never in the generated `seed.sql` or `seed.generated.json`.
- App-specific rules (colors from `theme.ts`, accessibility labels, loading/empty/error states) are in [`apps/mobile/README.md`](apps/mobile/README.md).

## Project Structure

```
OUCampusMap/
├── apps/
│   ├── mobile/              # Expo / React Native app (iOS + Android)
│   │   ├── app/             #   Expo Router screens: map, reports, AI guide, profile, auth, schedule
│   │   └── src/             #   components, hooks, lib (Supabase/API/Mapbox clients), theme
│   │       └── teamComponents/  # one file per team component (map display, AI agent, auth, …)
│   ├── api/                 # Node + Express + TypeScript API (report writes, voting, AI proxy)
│   │   ├── src/             #   routes, middleware, services, Zod schemas
│   │   └── test/            #   Vitest + Supertest
│   └── ai-service/          # Python + FastAPI campus assistant and report classifier
│       ├── app/             #   retrieval, prompts, classification, LLM client
│       └── tests/           #   pytest
├── packages/
│   └── shared-types/        # TypeScript types shared by mobile and API
├── supabase/
│   ├── migrations/          # SQL schema, Row Level Security, read views, OU-email access, grants
│   ├── seed/                # campus data CSVs + generator script
│   └── templates/           # auth email templates (password recovery code)
├── test/                    # Python tests, one per team component
├── CWE/                     # each member's CWE security write-ups and examples
├── docs/                    # design doc, design system, color palette, sign-in guide, mockups
├── .github/workflows/ci.yml # format, lint, typecheck, and tests on every PR
├── CODEOWNERS               # team members auto-requested for review
└── package.json             # npm workspaces root and shared scripts
```
