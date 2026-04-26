# INVISIO Protocol

**Tagline:** Context-aware career intelligence — map skills to opportunity, risk, and growth paths using structured data and LLM-assisted extraction.

## Problem statement

Workers and students often describe experience in natural language, while hiring systems, taxonomies, and national labor markets speak in **structured skills**, **sectors**, and **macro context**. Without a bridge, people understate transferable skills, miss local demand signals, and see generic advice instead of **jurisdiction-aware** guidance.

## Solution overview

INVISIO ingests a short **user story**, uses a **Groq-hosted LLM** to extract structured skills against an internal taxonomy, then layers **country configuration**, **industry signals**, and optional **enriched economic / digital indicators** (from an ETL pipeline) to produce:

- Risk and resilience framing aligned to local context  
- Matched **opportunities** and a **growth path**  
- **Industry** and **career** guidance  
- Bilingual summaries and a reframe flow for changing country without re-running extraction  

Results can be **persisted** in MongoDB for profiles and demos.

## Features

- **Skill extraction & mapping** — LLM → taxonomy mapping with mapped / unmapped / AI buckets  
- **Country-aware analysis** — income group, informality, sectors, currency, i18n hooks  
- **Risk & opportunity engines** — deterministic scoring using profile + country + enriched metrics where available  
- **Opportunity intelligence** — consolidated industry and pathway narrative  
- **Reframe** — swap jurisdiction on an existing extraction (no second LLM call for “future-proof” AI block)  
- **Unified data pipeline** — CSV/Excel → `countries.enriched.json` for real-data panels in the UI  
- **Health & ops** — `/health` reports API + DB readiness  

## Tech stack

| Layer | Technology |
|--------|------------|
| API | Node.js, Express, Mongoose |
| Data | MongoDB; JSON datasets; optional processed enrichment |
| AI | Groq (OpenAI-compatible API) |
| Web | Vite, React, Tailwind |
| Tooling | `concurrently`, ETL scripts (`csv-parser`, `xlsx`) |

## Setup

### Prerequisites

- **Node.js 18+**  
- **MongoDB** (local, Docker, or [Atlas](https://www.mongodb.com/cloud/atlas))  
- **Groq API key** ([console.groq.com](https://console.groq.com))  

### Install

From the repository root:

```bash
npm run install:all
```

### Environment

1. Copy `server/.env.example` to `server/.env`.  
2. Set `MONGO_URI` and `GROQ_API_KEY`.  
3. Optionally set `GROQ_MODEL`, `PORT`, `CORS_ORIGIN`.  

For the client, optional `client/.env` — see `client/.env.example` (`VITE_API_URL`, `VITE_DEV_PROXY_TARGET` if the API port changes).

### Run (development)

Single command (API starts first; Vite waits for `/health`):

```bash
npm run dev
```

- App: [http://localhost:5173](http://localhost:5173)  
- API: [http://localhost:5050/health](http://localhost:5050/health)  

Or run **server** and **client** in two terminals: `npm run dev:server` and `npm run dev:client`.

### Data pipeline (optional)

The repo ships with **processed** enrichment so the app runs without raw files. To **regenerate** `countries.enriched.json`:

1. Place source CSV/XLSX files in `server/data/raw/` (see `server/data/etl/datasetRegistry.json` for expected series).  
2. Run:

```bash
npm run data:process-all
```

Outputs: `server/data/processed/countries.enriched.json` (and a root mirror under `data/processed/` when the script writes it).

### Production build (client)

```bash
cd client && npm run build
```

Serve `client/dist` behind your static host; point the client to your public API origin via build-time env as needed.

## API (summary)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/health` | Liveness + DB connection hint |
| GET | `/config/countries` | Country catalog + enrichment fields for UI |
| POST | `/analyze` | Full pipeline; persists profile when DB connected |
| POST | `/reframe` | Same extraction, new country |
| POST | `/summarize` | Bilingual summary from an existing result |
| GET | `/profile/:id` | Load saved profile |

## Folder structure

```text
.
├── client/                 # Vite + React frontend
│   └── src/
│       ├── components/     # Shared UI (e.g. country insights)
│       ├── pages/          # Landing, input, results
│       └── utils/          # API client
├── server/
│   ├── config/             # DB and country merge helpers
│   ├── data/               # JSON datasets, ETL registry, raw/ (local only), processed/
│   ├── models/             # Mongoose schemas
│   ├── routes/             # Express routers (analyze, profile)
│   ├── scripts/            # ETL: processData, processAllData
│   ├── services/           # AI, skills, risk, opportunities, industries, career
│   └── utils/              # Data mapping / normalization
├── scripts/                # Root helpers (e.g. wait-api for dev)
├── data/processed/         # Optional mirror of enriched countries JSON
└── package.json            # Workspace scripts (dev, data:process-all)
```

## Future scope

- Additional **official indicators** and time-series trends in the enrichment layer  
- **API-sourced** industry and vacancy signals instead of static JSON where licensing allows  
- Stronger **evaluation** harness for extraction quality and calibration per locale  
- **Auth**, rate limits, and deployment recipes for shared demo environments  
- Expanded **accessibility** and offline-first UX for low-bandwidth regions  

## License

Specify your license here (e.g. MIT) or keep internal-only terms if this is a private portfolio copy.
