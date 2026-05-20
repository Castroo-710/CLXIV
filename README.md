# Vidda Compliance — AMLR Training Platform

AI-powered compliance training tool that maps EU Anti-Money Laundering Regulation (AMLR 2024/1624) obligations to organisational roles, generates role-specific training plans, and tracks completion through a built-in LMS.

---

## Stack

| Layer | Tech |
|-------|------|
| Backend | Node.js 22 + Express |
| Database | SQLite via `node:sqlite` (built-in, no install) |
| AI | Google Gemini 2.5 Flash via OpenRouter |
| Frontend | React 18 + Vite + React Router |
| Styling | Plain CSS (no framework) |

---

## Project Structure

```
CLXIV/
  server/
    index.js              ← Express entry point
    nodemon.json          ← Nodemon config (suppresses experimental warning)
    .env                  ← API keys (not committed)
    .env.example          ← Template
    db/
      database.js         ← SQLite connection + foreign keys pragma
      migrate.js          ← Creates all tables + seeds 3 roles & 6 AMLR articles
      vidda.db            ← SQLite database file (auto-created on first migrate)
    routes/
      health.js           ← GET /api/health
      roles.js            ← Full CRUD for roles
      assess.js           ← POST /api/roles/:id/assess  (AI risk assessment)
      plans.js            ← POST /api/roles/:id/generate-plan + GET plans
      reviews.js          ← PATCH status for plans and modules
      lms.js              ← Assignments: create, list, complete
  client/
    src/
      App.jsx             ← Router + top nav
      styles.css          ← All styles
      pages/
        RolesList.jsx     ← Home page — roles with risk badges
        RolePlans.jsx     ← Plans page — risk breakdown + module review
        LMS.jsx           ← Assignment form + completion tracking table
      components/
        RiskBadge.jsx     ← Colour-coded score pill (green/amber/red)
        ModuleCard.jsx    ← Module card with rationale + approve/reject
  Plan/                   ← Original step-by-step build plan (8 steps)
```

---

## What's Built

### ✅ Step 1 — Project Scaffold
Monorepo with Express server and React/Vite client. Vite proxies `/api` to port 3001.

### ✅ Step 2 — Database Schema
8 tables: `roles`, `role_tasks`, `role_risk_exposure`, `amlr_articles`, `role_amlr_articles`, `training_plans`, `training_modules`, `lms_assignments`.

Seeded with:
- 3 roles: KYC Analyst, Compliance Officer, Front Office Advisor
- 6 AMLR articles: Art. 16, 20, 25, 29, 38, 45

### ✅ Step 3 — Role CRUD API
Full REST API: `GET /api/roles`, `GET /api/roles/:id`, `POST`, `PUT`, `DELETE`. Returns role with tasks, risk scores, and AMLR articles.

### ✅ Step 4 — AI Risk Assessment
`POST /api/roles/:id/assess` — sends role data to Gemini, gets back scored risk assessment (AML / Sanctions / Fraud / Documentation, each 1–5 with written rationale). Saves scores and rationales to DB.

### ✅ Step 5 — Training Plan Generation (3 chained AI calls)
`POST /api/roles/:id/generate-plan`:
1. **Call 1** — maps relevant AMLR articles to the role
2. **Call 2** — generates quarterly training plan (Q1–Q4, 4–5 modules each) using the mapped articles
3. **Call 3** — writes a role-specific rationale for every module

Result saved as a `training_plan` (status: draft) with all modules in `training_modules`.

### ✅ Step 6 — Human Review UI
- **Roles List** (`/`) — risk score badges, "Run Assessment" button, "View Plans" navigation
- **Role Plans** (`/roles/:id/plans`) — risk profile with rationales, plan list, module cards grouped by quarter
- **Module cards** — title, description, risk dimension tag, AMLR article tag, rationale block ("Why this module was assigned"), approve/reject buttons
- **Plan approval** — "Approve Entire Plan" button unlocks when all modules are approved, prompts for reviewer name

### ✅ Step 7 — LMS View
- **Assign Training form** — role dropdown → module dropdown (approved plans only), employee name, due date
- **Assignments table** — employee, module, quarter, role, due date, status, "Mark Complete" button
- Summary bar: total / completed / pending counts

### ✅ Step 8 — Demo Hardening
- All buttons show loading state and are disabled while requests are in flight
- API errors surface in the UI (not just the console)
- Empty states on all pages
- "Generate New Plan" button directly on the plans page

---

## What's Left / Could Be Added

| Feature | Priority | Notes |
|---------|----------|-------|
| Approve all modules in one click | Medium | Currently must approve each individually |
| Reject entire plan | Low | Only module-level reject exists |
| Document upload (RAG) | High value | Upload AMLR PDFs to ground AI responses |
| Completion certificates | Medium | PDF export on `completed_at` |
| Scheduled re-training reminders | Medium | Cron job checking due dates |
| Compliance dashboard | High value | Coverage % per role, gap analysis |
| Role creation UI | Medium | Currently roles are only seeded via migrate.js |
| Auth / user login | Medium | Currently no authentication |
| Re-run assessment warning | Low | No prompt when overwriting existing scores |

---

## Setup

### Prerequisites
- Node.js 22+
- OpenRouter account with credits ([openrouter.ai](https://openrouter.ai))

### 1. Environment

```bash
cp server/.env.example server/.env
```

Edit `server/.env`:
```
PORT=3001
OPENROUTER_API_KEY=sk-or-v1-your-key-here
```

### 2. Install dependencies

```bash
cd server && npm install
cd ../client && npm install
```

### 3. Run the database migration

```bash
cd server && node db/migrate.js
```

You should see row counts confirming 3 roles, 17 tasks, 6 AMLR articles.

### 4. Start the servers

```bash
# Terminal 1 — backend (auto-reloads on file changes)
cd server && npm run dev

# Terminal 2 — frontend
cd client && npm run dev
```

Open **http://localhost:5173**

---

## How to Test

### Full demo flow (~5 minutes)

1. **Open** http://localhost:5173 — you should see 3 roles with grey risk badges (not yet assessed)

2. **Run Assessment** on any role — click the button and wait ~5 seconds. Risk badges update to green/amber/red with AI-written rationales.

3. **View Plans** — navigate to a role's plans page. Click **Generate New Plan** and wait ~30 seconds (3 AI calls). The plan auto-expands when done.

4. **Review modules** — read the rationale on each card. Each should reference specific tasks and AMLR articles. Approve or reject individual modules.

5. **Approve the plan** — once all modules are approved, the "Approve Entire Plan" button appears. Click it and enter a reviewer name.

6. **LMS** — click "LMS" in the nav bar. Select the role, pick a module from the approved plan, enter an employee name and due date, click **Assign**.

7. **Mark Complete** — find the assignment in the table and click "Mark Complete". Status turns green.

### API smoke test (curl)

```bash
# Health check
curl http://localhost:3001/api/health

# List all roles with risk scores
curl http://localhost:3001/api/roles

# Get single role with tasks and articles
curl http://localhost:3001/api/roles/1

# Run AI risk assessment
curl -X POST http://localhost:3001/api/roles/1/assess

# Generate training plan (slow — ~30s)
curl -X POST http://localhost:3001/api/roles/1/generate-plan

# List plans for a role
curl http://localhost:3001/api/roles/1/plans

# List all LMS assignments
curl http://localhost:3001/api/lms/assignments
```

### Verify the database directly

```bash
node -e "
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('server/db/vidda.db');
const tables = ['roles','role_tasks','role_risk_exposure','amlr_articles','training_plans','training_modules','lms_assignments'];
tables.forEach(t => console.log(t + ':', db.prepare('SELECT COUNT(*) AS c FROM ' + t).get().c));
" --no-warnings
```

---

## AI Model

Both the risk assessment and plan generation use **Google Gemini 2.5 Flash** via OpenRouter (`google/gemini-2.5-flash`). To switch models, change the `model` field in:
- `server/routes/assess.js`
- `server/routes/plans.js`

Available models: run `curl https://openrouter.ai/api/v1/models | node -e "const d=JSON.parse(require('fs').readFileSync('/dev/stdin','utf8')); d.data.filter(m=>m.id.startsWith('google/')).forEach(m=>console.log(m.id))"`

---

## Judging Criteria Coverage

| Criterion | Weight | Where |
|-----------|--------|-------|
| Risk-Role-Competency Link & Explainability | 25% | Rationale block on every module card |
| Regulatory Relevance | 20% | AMLR article mapping (call 1) + article tag on every module |
| Automation Degree | 15% | 3-call AI pipeline runs fully automatically |
| Proprietary / Unique | 15% | Chained prompts + human review loop + per-module rationale |
| Ease of Use | 10% | One-click assessment + plan generation |
| LMS Functionality | 10% | Assign + due date + completion tracking |
| Business Relevance | 5% | Real AMLR 2024/1624 articles, realistic roles |
