# Tech stack

Every submission uses this stack:

1. **Frontend:** Node.js 22.12 or later, TypeScript, React and Vite, in `frontend/`.
2. **Backend:** Python 3.12 with uv, FastAPI, in `backend/`. `pyproject.toml` and `uv.lock` at the repo root.
3. **Data:** one SQLite file, accessed through SQLAlchemy Core with no raw SQL. A new database loads `seed/seed-products.json` by itself.

The frontend gets its data from the backend's JSON API. The backend serves the photos in `seed/images/`; the `image` field in the seed file is a path relative to `seed/`.

Prefer popular libraries to custom code, for example for routing, forms and API calls.

## Commands

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

| Command | What it does |
|---|---|
| `npm install` | Installs both sides (a `postinstall` script runs `uv sync`) |
| `npm run dev` | Starts the backend and the frontend together |
| `npm run seed` | Resets the database to the sample data and deletes every order |
| `npm test` | Runs every test and fails if any test fails |

## Tests

1. Frontend unit tests with Vitest.
2. Backend unit tests with pytest, including tests for shipping and for stock.
3. One end-to-end test of placing an order, in `e2e/`, with Playwright Test (`@playwright/test`). It starts the app itself, so `npm test` needs nothing else running. It runs in the installed Google Chrome (`channel: 'chrome'` in the Playwright config), so no `npx playwright install` is needed.

The tests use a database of their own, so running them never changes your data.
