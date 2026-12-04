# Project Control: Multi-Customer Project Performance Dashboard

[![Tests](https://github.com/sudheer898/project-control/actions/workflows/ci.yml/badge.svg)](https://github.com/sudheer898/project-control/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/demo-live-1c5fd0)](https://project-control-phi.vercel.app/demo)
![Node](https://img.shields.io/badge/Node.js-18%2B-339933?logo=nodedotjs&logoColor=white)
![Vercel](https://img.shields.io/badge/deploy-Vercel-000?logo=vercel)
![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![License](https://img.shields.io/badge/license-MIT-green)

A web app for tracking projects across several customers: schedule, progress, budget, risks and
reports, in one place. It uses **earned value management (EVM)** to show whether a project is
ahead or behind on time and cost. It also produces customer-ready reports in **English, French or
Hindi**, and it runs on Vercel with **no npm dependencies and no build step**.

### ▶ [Open the live demo](https://project-control-phi.vercel.app/demo)

Read-only, with fictional sample data. No password needed.

![Dashboard](docs/dashboard.png)

## Features

| Area | What you get |
| --- | --- |
| **Dashboard** | KPIs (progress, budget, next milestone, overdue tasks), planned vs actual progress, schedule, status mix, work by team, auto-generated insights |
| **Planning** | Phases, tasks with dependencies, milestones, owners, and an interactive **Gantt chart** with a status-date line |
| **Financials** | **Earned value**: PV, EV, AC, SPI, CPI, EAC, ETC and VAC; cumulative cost curve; spend by category |
| **Risks & issues** | Probability × impact heat map, owners, actions, customer-visible flag |
| **Reports** | PDF, Word, Excel and CSV generated **in the browser**, in English / Français / हिन्दी |
| **Two audiences** | *Internal* view with full costs, or a *Customer* view that hides internal figures |
| **Multi-customer** | Switch between projects and start new ones from templates |
| **Documents** | Attach PDFs, images and CSVs (up to 4 MB) to a project |
| **Collaboration** | Shared storage, with conflict detection when two people save at once |

| Financials (earned value) | Gantt chart |
| --- | --- |
| ![Financials](docs/financials.png) | ![Gantt](docs/gantt.png) |

## Architecture

```mermaid
flowchart LR
    B["Browser<br/>app/index.html<br/>(charts, EVM, PDF/Word/Excel export)"] -->|HTTPS + signed cookie| F["Vercel serverless function<br/>api/server.js"]
    F -->|REST| R[("Upstash Redis<br/>projects · revisions · attachments")]
    F -->|demo session| D["seed/demo/<br/>fictional data (read-only)"]
    F -->|first run| S["seed/data/<br/>starting data"]
```

- **One serverless function** handles login, the app page, data, saving and attachments.
  `vercel.json` routes every URL through it, so nothing is public without a session.
- **The app is a single HTML file.** Charts are hand-written SVG, and reports are built in the
  browser, including `.docx` and `.xlsx` written as Office Open XML. No libraries are used.
- **Storage:** Upstash Redis over its REST API. Saves are atomic `MULTI/EXEC` transactions with a
  revision counter (optimistic locking), so concurrent edits never silently overwrite each other.

## Security

| Control | How |
| --- | --- |
| Authentication | Editor and viewer passwords, compared in constant time |
| Sessions | HMAC-SHA256-signed cookies: `HttpOnly`, `SameSite=Lax`, `Secure` on HTTPS, 12 h expiry |
| Brute force | 10 failed logins per 15 minutes per IP, plus a fixed delay on each failure |
| Authorisation | Only editors can save or upload; viewers and the demo are read-only |
| **Demo isolation** | Demo sessions read only `seed/demo/` (fictional data). They cannot reach real projects, saves or attachments, and they expire after 2 h |
| Input validation | Allow-listed data paths (regex), JSON validated on save, MIME allow-list and 4 MB cap for uploads, path-traversal guard |
| CSRF | Writes need a custom `X-Requested-With` header and a same-site cookie |
| Headers | Strict CSP, `X-Frame-Options: DENY`, HSTS, `nosniff`, `Referrer-Policy` |

Covered by tests in [`test/server.test.js`](test/server.test.js): login, forged cookies, demo
isolation, read-only roles, path traversal and security headers.

## Run locally

```bash
git clone https://github.com/sudheer898/project-control
cd project-control
npm test                         # 9 tests, no install needed (Node 18+)
npx vercel dev                   # or deploy to Vercel (below)
```

## Deploy on Vercel

1. **Import** the repository at <https://vercel.com/new> (Framework preset: *Other*, no build command).
2. **Environment variables** (see [`.env.example`](.env.example)):
   - `DASH_EDITOR_PASSWORD`: password for people who edit;
   - `DASH_SECRET`: a long random string that signs sessions;
   - `DASH_VIEWER_PASSWORD`: optional, for read-only users;
   - `DASH_DEMO`: optional, set to `off` to hide the public demo.
3. **Storage → Create Database → Upstash for Redis** (free plan), connected to the project.
   This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
4. **Redeploy.** On the first visit, the starting data in `seed/data/` is copied into the database.

Until the database is connected, the app still opens and shows the data, but saving is switched off.

## Repository layout

| Path | Purpose |
| --- | --- |
| `api/server.js` | Serverless function: auth, sessions, data API, uploads, security headers |
| `app/index.html` | The dashboard (UI, charts, EVM calculations, report generation, 3 languages) |
| `seed/data/` | Starting data, copied into Redis on first use |
| `seed/demo/` | Fictional sample data for the public demo |
| `test/` | Node built-in test runner suite |
| `vercel.json` | Routes all traffic through the function |

## Skills demonstrated

`JavaScript` · `Node.js` · `Serverless (Vercel)` · `Redis` · `Web security (auth, sessions, CSP)` ·
`Earned value management` · `Data visualisation (SVG)` · `Report generation (PDF/DOCX/XLSX)` ·
`Internationalisation` · `Automated testing` · `CI/CD`

---

**Author:** Jogi Sudheer Reddy, MSc Data Science & Cybersecurity, ESAIP School of Engineering ·
[GitHub @sudheer898](https://github.com/sudheer898)

Released under the [MIT License](LICENSE).
