# Gold COT Ledger

A weekly database and chart dashboard for the CFTC **Commitments of Traders** report on Gold (COMEX, code 088691), built for XAUUSD traders. MERN stack: **M**ongoDB, **E**xpress, **R**eact, **N**ode.

Each Friday the CFTC publishes positions as of Tuesday. Paste the report, and the app checks the numbers, saves the week, and charts every trader group over time.

## Features

- **Paste the CFTC report text and save in one click.** The reader takes the date, all positions, weekly changes, trader counts and concentration. It saves only if the long-side and short-side totals match open interest, so a mistyped digit is caught instead of stored.
- **Optional screenshot import** (needs an Anthropic API key, see below). Pasting text is more accurate.
- **Five chart views:** Trend (longs solid, shorts dashed, net, or open interest), Positions, Net, Weekly change, Open interest mix.
- **All five trader groups:** Managed Money, Swap Dealers, Non-Reportables, Producer/Merchant, Other Reportables, plus spreading.
- **Report detail table** for any week, with % of open interest, weekly changes, trader counts and top-4 / top-8 concentration.
- Edit and delete weeks, CSV import and export, light and dark theme (follows your system).

## Project layout

```
gold-cot-ledger/
├── client/            React + Vite + Chart.js
│   ├── src/lib/       model.js (parsing, checks, maths), chartConfig.js
│   ├── src/components/
│   └── test/          model.test.js + the real Dec 01 2026 report
├── server/            Express + Mongoose
│   ├── routes/        reports.js (CRUD), import.js (screenshot, optional)
│   ├── models/        Report.js
│   ├── lib/validate.js
│   ├── seed.js        loads the 2026-12-01 report
│   └── .env.example
├── Dockerfile         builds the app into one image
├── docker-compose.yml app + MongoDB together (docker compose up)
├── DOCKER-GUIDE.md    beginner guide: Docker, Docker Hub, Atlas
└── package.json       one-command scripts
```

## Run it locally

### 1. Install the tools

- **Node.js 18 or newer** (https://nodejs.org). Check with `node -v`.
- **Git** (https://git-scm.com).
- **MongoDB**, one of these three ways (pick one):

| Option | When to use it | Steps |
|---|---|---|
| **Docker** (easiest) | You have Docker Desktop | `docker compose up -d` in this folder |
| **MongoDB Community** | You prefer a normal install | Install from https://www.mongodb.com/try/download/community and start the service. It listens on `mongodb://127.0.0.1:27017` |
| **MongoDB Atlas** (cloud, free tier) | No local install, access from anywhere | Create a free cluster at https://www.mongodb.com/atlas, add a database user, allow your IP, copy the connection string into `MONGO_URI` |

### 2. Install and configure

```bash
git clone <your-repo-url> gold-cot-ledger
cd gold-cot-ledger

npm run install:all          # installs root, server and client packages
cp server/.env.example server/.env
```

On Windows PowerShell use `copy server\.env.example server\.env`.

Open `server/.env`. For local MongoDB or Docker you can leave the defaults. For Atlas, set:

```
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/gold_cot
```

### 3. Start it

```bash
npm run seed     # optional: adds the 2026-12-01 report so the charts have data
npm run dev      # API on :5000, web app on :5173
```

Open **http://localhost:5173**.

### 4. Run as one server (like production)

```bash
npm run build    # builds the React app into client/dist
npm start        # serves the API and the app together on http://localhost:5000
```

## Weekly routine

1. Open the COT report for **GOLD - COMMODITY EXCHANGE INC.** (Disaggregated, Futures Only) on the CFTC site, normally Friday evening US time.
2. Select all of the report text and copy it.
3. In the app, paste it into **Update from the CFTC report** and press **Read report and save**.
4. If a check fails, the form is filled for you. Fix the number it points to and press **Save report**.

Saving a date that already exists asks you to confirm before it replaces the week.

## Screenshot import (optional)

Screenshots are read by Claude, so digits can be misread, and a cropped screenshot loses columns. The checks catch most slips, but pasted text is the reliable way.

To turn it on, add your key to `server/.env` and restart:

```
ANTHROPIC_API_KEY=your-key-here
ANTHROPIC_MODEL=claude-sonnet-5-5
```

Without a key the screenshot button is hidden and everything else works. Each screenshot read uses your API credits. Never commit `.env`.

## CSV format

Import and export use this header (dates as `YYYY-MM-DD`). The required columns are `date` and the six Managed Money, Swap Dealers and Non-Reportable columns.

```
date,mm_long,mm_short,mm_spread,sd_long,sd_short,sd_spread,nr_long,nr_short,pm_long,pm_short,or_long,or_short,or_spread,open_interest,notes
2026-12-01,120824,28530,33566,25156,196201,12797,40457,20105,12686,13231,84178,25234,20069,349733,
```

CSV carries positions, open interest and notes. Weekly changes, trader counts and concentration come only from pasting the report. Importing a date that already exists updates it and keeps those extra fields.

## API

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/reports` | All reports, oldest first |
| PUT | `/api/reports/:date` | Create or replace the report for a date |
| DELETE | `/api/reports/:date` | Delete one report |
| POST | `/api/reports/bulk` | Upsert an array of reports (CSV import) |
| DELETE | `/api/reports?sample=true` | Remove sample rows |
| GET | `/api/import/config` | Whether screenshot import is enabled |
| POST | `/api/import/screenshot` | `{ image (base64), mediaType }` returns the numbers read from a screenshot |
| GET | `/api/health` | Server and database status |

## Tests

```bash
npm --prefix client test     # report parser, integrity checks, CSV, form round trip
npm --prefix server test     # server-side validation
```

## Put it on GitHub

```bash
cd gold-cot-ledger
git init
git add .
git status                   # confirm .env and node_modules are NOT listed
git commit -m "Gold COT Ledger"
git branch -M main
```

1. Create an empty repository on GitHub (no README, no .gitignore, since this project has both).
2. Connect and push:

```bash
git remote add origin https://github.com/<your-username>/gold-cot-ledger.git
git push -u origin main
```

`.gitignore` already excludes `server/.env`, `node_modules` and `client/dist`. If you ever commit a key by mistake, rotate it at once in the Anthropic console, since removing it from the code does not remove it from git history.

To run it on another computer: clone, then repeat steps 2 and 3 above.

## VS Code

Open the folder in VS Code for one-click tasks, a debug config and a MongoDB query file. For connecting the MongoDB extension to your database, read **[VSCODE-GUIDE.md](VSCODE-GUIDE.md)**.

## Docker

The project includes a `Dockerfile` and a `docker-compose.yml` that starts the app and MongoDB together:

```bash
docker compose up -d --build
docker compose exec app node seed.js   # first time only
```

Open http://localhost:5000. For a step-by-step beginner guide covering Docker, pushing to Docker Hub and setting up MongoDB Atlas, read **[DOCKER-GUIDE.md](DOCKER-GUIDE.md)**.

## Putting it online (optional)

Because `npm start` serves the API and the built app together, one Node host is enough. Use MongoDB Atlas for the database and a host such as Render or Railway: set the build command to `npm run install:all && npm run build`, the start command to `npm start`, and add `MONGO_URI` as an environment variable. This app has no login, so only put it online behind some access control.

## Troubleshooting

- **"MongoDB connection failed"**: MongoDB is not running, or `MONGO_URI` is wrong. With Docker run `docker compose up -d`; with Atlas check the password and that your IP is allowed.
- **"Cannot reach the server"** in the browser: the API is not running. Use `npm run dev` from the project root so both start.
- **Port 5000 already in use** (common on macOS): change `PORT` in `server/.env` and the proxy target in `client/vite.config.js` to match.
- **A report will not save**: read the message under the form. The usual cause is a long or short total that does not equal open interest, which means a number was mistyped.
