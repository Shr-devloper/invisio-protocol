# INVISIO Protocol

Production-oriented monorepo: Express + MongoDB (Mongoose) backend, Vite + React + Tailwind frontend, Groq (OpenAI-compatible) for the skills LLM, and JSON datasets for taxonomy, jobs, wages, automation, and country configuration.

## Quick start (local)

1. **Dependencies:** `npm run install:all` from the repo root.
2. **MongoDB** — use **one** of these (you do **not** need Docker):
   - **MongoDB Atlas (easiest, no install):** create a free cluster at [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas), create a database user, allow your IP (or `0.0.0.0/0` for dev only), copy the **connection string**, and set it as **`MONGO_URI`** in `server/.env` (replace `<password>` with your user’s password).
   - **MongoDB installed on Windows:** install [MongoDB Community Server](https://www.mongodb.com/try/download/community), start the service so something listens on **27017**, then set `MONGO_URI=mongodb://127.0.0.1:27017/invisio` in `server/.env`.
   - **Docker (optional):** if `docker` works in your terminal, from the repo root run `docker compose up -d`, then use `MONGO_URI=mongodb://127.0.0.1:27017/invisio`. If you see *`docker` is not recognized*, install [Docker Desktop](https://www.docker.com/products/docker-desktop/) or skip Docker and use Atlas or a local install above.
3. **Secrets:** set `GROQ_API_KEY` in `server/.env` for `/analyze`.
4. **Run everything:** `npm run dev` — starts the API, **waits until `/health` responds**, then starts Vite. Open [http://localhost:5173](http://localhost:5173).

If the UI loads but **analyze** errors with 503, check [http://localhost:5050/health](http://localhost:5050/health) — `database` should be `connected` after Mongo is up.

**Why you saw `ECONNREFUSED` in Vite:** the dev proxy forwards `/api` to **http://127.0.0.1:5050**. Nothing was listening (API not started, or it exited before `listen`). Use `npm run dev` from the root, or run `npm run dev:server` in one terminal before `npm run dev:client` in another.

## Prerequisites

- Node.js 18+
- MongoDB (local or Atlas) — required for **`POST /analyze`** and **`GET /profile/:id`**
- A [Groq](https://console.groq.com) API key

**Database not connected?** Check [http://localhost:5050/health](http://localhost:5050/health) — `database` should be `connected`. Fix **`MONGO_URI`**, start local Mongo, or use Atlas. The API still listens on port 5050 without Mongo, but **`POST /analyze`** returns **503** until the database is available.

## 1. Install dependencies

From the repo root (installs the root tooling plus `server/` and `client/`):

```bash
npm run install:all
```

Or:

```bash
cd server && npm install
cd ../client && npm install
```

**Note:** `install:all` also runs `npm install` at the root so the combined `dev` script is available.

## 2. Environment

Create `server/.env` (use `server/.env.example` as a template):

- `MONGO_URI` — MongoDB connection string
- `GROQ_API_KEY` — Groq API key (OpenAI-compatible base URL is configured in code: `https://api.groq.com/openai/v1`)
- Optional: `GROQ_MODEL` (default: `llama-3.1-70b-versatile`). If your account exposes `llama3-70b-8192` or another slug, set it here
- Optional: `PORT` (default `5050`), `CORS_ORIGIN` (default `http://localhost:5173`)

Optionally create `client/.env`: `VITE_API_URL` (defaults to `/api` with the dev proxy). If the API uses a non-default port, set **`VITE_DEV_PROXY_TARGET=http://127.0.0.1:YOUR_PORT`** so the Vite proxy matches `server` `PORT`.

## 3. Run

The Vite dev server proxies `/api/*` to **http://127.0.0.1:5050** by default (`client/vite.config.js`).

**One terminal — API + web (recommended from repo root)**

`npm run dev` runs the API and waits until **`GET /health`** succeeds before starting Vite (see `scripts/wait-api.mjs`), so the proxy does not hit a dead port on startup.

```bash
npm install
npm run dev
```

**Or two terminals**

```bash
npm run dev:server
```

```bash
npm run dev:client
```

- App: [http://localhost:5173](http://localhost:5173)  
- API: [http://localhost:5050/health](http://localhost:5050/health)

The Vite config proxies `/api/*` to the Express server, so the client calls `/api/analyze` in development.

## 4. Production build (client)

```bash
cd client && npm run build && npm run preview
```

Serve the `client/dist` output behind your CDN or static host, and set `VITE_API_URL` at build time to your public API origin (no `/api` prefix required if you point directly at the server; adjust `client/src/utils/api.js` or env as needed).

## API

- `GET /health` — liveness
- `GET /config/countries` — country metadata and macro fields from `server/data/countries.json`
- `POST /reframe` — body: `{ "country": "ID", "extraction": { "mapped", "unmapped", "ai" }, "userStory"?, "profileId"? }` — same engine, new jurisdiction
- `POST /analyze` — body: `{ "userStory": string, "country": "US" | "GB" | "DE" | "IN" }` — full pipeline + Mongo write
- `GET /profile/:id` — saved profile

## Data & configuration

- **`server/data/countries.json`** — **Authoritative** list of countries (name, region, World Bank–style `income_group`, informal & NEET rates, `gdp_per_capita`, `key_sectors`, currency, `laborEarningsIndex`, `wageKey`, `opportunityTypes`, automation, risk). **Add a new country** by appending an object; restart the API (or clear cache) to pick it up.
- **`server/data/countryConfigDefaults.json`** — Shared label strings for demand/growth.
- **Legacy `countryConfigs.json` removed** — all country logic merges from `countries.json` + defaults in `configContext.js`.
- **`server/data/industries.json`** — Industry hiring signals and skill-category → industry boost matrix (replaceable with API later).
- Other datasets: `skills.json`, `jobs.json`, `wages.json`, `automation.json`, `sectors.json`.

Services load JSON at runtime (in-memory cache). `POST /reframe` recomputes risk, opportunities, industries, and career guidance for an existing extraction with a new `country` (no second LLM call for future-proof AI).

## Project layout

- `server/config` — database
- `server/models` — Mongoose
- `server/routes` — HTTP
- `server/services` — `aiService`, `skillService`, `riskService`, `opportunityService` + `configContext`
- `server/data` — JSON datasets
- `client/src/pages` — Landing, input, processing, results, identity card
- `client/src/components` — shared UI
- `client/src/utils` — API client

## License

Proprietary / your org — adjust as needed.
