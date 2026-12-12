# Expense Tracker

Personal expense tracker with a web dashboard and an optional Telegram bot. Log spends in natural language (or with a form), organize them by category and tags, track monthly budgets, and see totals in a pie chart.

Single-user by design — one shared notebook, no accounts.

## Features

- **Natural-language logging** — e.g. `Spent 350 on lunch and 120 on an auto`
- **Manual entry** — amount, category, date, note, tags
- **Categories** — Food, Transport, Housing, Utilities, Entertainment, Shopping, Health, Parents, Misc, Other (seeded on startup)
- **Multi-category expenses** — one spend can count toward more than one category
- **Tags** — freeform labels (comma-separated)
- **Date filters** — all / this week / this month / custom range
- **Summary + pie chart** — total spend broken down by category
- **Monthly budgets** — set a limit per category and see spent / remaining / over
- **Telegram bot** (optional) — same parser and database; confirm / edit / cancel before saving

Natural-language parsing uses an OpenAI-compatible API when `OPENAI_API_KEY` is set; otherwise it falls back to a simple regex parser.

## Stack

| Layer | Tech |
| --- | --- |
| API | FastAPI, SQLAlchemy, PostgreSQL |
| Frontend | React, JavaScript, Vite, Tailwind |
| Bot | FastAPI webhook + Telegram Bot API |
| Deploy (bot) | Render (`render.yaml`) |

## Prerequisites

- Python 3.11+
- Node.js 18+
- Docker (for local Postgres), **or** any PostgreSQL URL (e.g. Neon)
- Optional: OpenAI API key (better NL parsing)
- Optional: Telegram bot token (for chat logging)

## Quick start (local)

### 1. Clone and enter the project

```bash
cd "Expense Tracker"
```

### 2. Start Postgres (optional)

The backend defaults to local SQLite, so PostgreSQL is only needed if you want to run the Docker database or use hosted Postgres.

```bash
docker compose up -d
```

This starts Postgres on **localhost:5433** with:

- user / password: `expense` / `expense`
- database: `expense_tracker`

### 3. Configure the backend

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env`. For local Docker Postgres:

```env
DATABASE_URL=sqlite:///./expense_tracker.db
OPENAI_API_KEY=
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4o-mini
```

To use Docker Postgres instead, set `DATABASE_URL=postgresql+psycopg://expense:expense@localhost:5433/expense_tracker`.

Leave `OPENAI_API_KEY` empty to use the regex fallback, or set it for smarter parsing.

Telegram vars are only needed for the bot (see below).

### 4. Install Python deps and run the API

From the project root:

```bash
python -m venv .venv

# Windows
.venv\Scripts\activate

# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
```

Run the API from the `backend` folder so `.env` is picked up:

```bash
cd backend
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- API: http://127.0.0.1:8000  
- Health: http://127.0.0.1:8000/api/health  
- Docs: http://127.0.0.1:8000/docs  

### 5. Install frontend deps and run the UI

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://127.0.0.1:5173 — the UI talks to the API at `http://127.0.0.1:8000`.

## How to use the web app

1. **Quick add** — type a sentence like `Spent 400 on dinner yesterday`, review the draft cards, adjust category/tags if needed, then save.
2. **Manual form** — enter amount, pick a primary category (and optional extra categories), date, note, and tags.
3. **Filter** — use All / Week / Month / Custom to change the list, summary, and chart.
4. **Budgets** — open the budgets sidebar, set a monthly limit per category, and watch progress for the current month.
5. **Edit / delete** — open the expenses list to update or remove entries.

## Telegram bot (optional)

The bot uses the same database and parser. Only your configured chat ID can log expenses.

### Env vars

Add these to `backend/.env` (and to Render if you deploy the bot):

```env
TELEGRAM_BOT_TOKEN=...          # from @BotFather
TELEGRAM_CHAT_ID=...            # your numeric chat id
TELEGRAM_WEBHOOK_SECRET=...     # long random string you invent
OPENAI_API_KEY=...              # recommended for the bot
DATABASE_URL=...                # same DB as the web API
```

### Run locally (webhook)

Telegram needs a public HTTPS URL. Typical flow: deploy with `render.yaml`, or tunnel locally (e.g. ngrok) and point the webhook at:

`POST https://<your-host>/telegram/webhook`

with header `X-Telegram-Bot-Api-Secret-Token: <TELEGRAM_WEBHOOK_SECRET>`.

Start the bot app:

```bash
cd backend
uvicorn app.bot_app:app --reload --host 0.0.0.0 --port 8001
```

Health check: `GET /health`

### Chat flow

1. Message the bot `/start`
2. Send spending in plain language, e.g. `Spent 350 on lunch and 120 on an auto`
3. Review the confirmation → **Confirm**, **Edit**, or **Cancel**
4. Confirmed items are saved to the same Postgres DB the web UI reads

## Project layout

```
Expense Tracker/
├── backend/
│   ├── app/
│   │   ├── main.py          # REST API for the web UI
│   │   ├── bot_app.py       # Telegram webhook service
│   │   ├── parse.py         # NL → expense drafts (LLM + fallback)
│   │   ├── expense_service.py
│   │   ├── models.py
│   │   └── ...
│   └── .env.example
├── frontend/                # React dashboard
├── docker-compose.yml       # Local Postgres
├── requirements.txt
└── render.yaml              # Bot deploy blueprint
```

## API overview

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | API + DB check |
| GET | `/api/categories` | List categories |
| GET/POST | `/api/expenses` | List / create |
| PATCH/DELETE | `/api/expenses/{id}` | Update / delete |
| GET | `/api/summary` | Totals by category |
| POST | `/api/parse` | Natural-language → drafts |
| GET/PUT | `/api/budgets` | List / upsert monthly budgets |
| DELETE | `/api/budgets/{category_id}` | Clear a budget |

Optional query params on list/summary: `from`, `to` (`YYYY-MM-DD`).

## Deploy notes

- **Web API + UI**: run/host `app.main:app` and the Vite build yourself (or your preferred host). Point the frontend `API_BASE` in `frontend/src/api.ts` at your public API URL before building for production.
- **Telegram bot**: `render.yaml` defines a free Render web service that starts `app.bot_app:app`. Set the env vars listed there in the Render dashboard, then register the Telegram webhook to `https://<your-render-service>/telegram/webhook`.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `db unavailable` on `/api/health` | Confirm Docker Postgres is up, or that `DATABASE_URL` is correct |
| Frontend can't reach API | Keep API on `127.0.0.1:8000`; CORS allows `localhost:5173` / `127.0.0.1:5173` |
| Poor NL parsing | Set `OPENAI_API_KEY`, or phrase amounts clearly (`Spent 200 on Food`) |
| Bot ignores messages | `TELEGRAM_CHAT_ID` must match your chat; webhook secret must match the header Telegram sends |

## License

Personal project — use and modify as you like.
