# Step 1 — Project Scaffold

## What you're building
A monorepo with two folders: `server/` (Express + SQLite) and `client/` (React + Vite).
No AI calls yet. No UI yet. Just the skeleton that everything else will attach to.

## Why this first
If the scaffold is wrong, every step after it breaks. Getting this right cleanly
means you never have to fight folder paths or import errors later.

---

## Prompt for Claude

```
Create a fullstack JavaScript project with this exact folder structure:

vidda-compliance/
  server/
    package.json
    index.js          ← Express entry point
    db/
      database.js     ← SQLite connection setup
      migrate.js      ← Run this to create tables (we'll add tables in step 2)
    routes/
      health.js       ← GET /api/health
  client/
    package.json
    vite.config.js
    index.html
    src/
      main.jsx
      App.jsx

Requirements:
- server/package.json: express, better-sqlite3, cors, dotenv. Add a "start" script: node index.js and a "dev" script: nodemon index.js
- client/package.json: react, react-dom, vite. Add a "dev" script: vite
- server/index.js: sets up Express, loads cors and dotenv, mounts the health route at /api/health, listens on PORT from .env (default 3001)
- server/db/database.js: opens a better-sqlite3 connection to a file called vidda.db in the db/ folder and exports it
- server/db/migrate.js: imports the db connection and runs a single SQL statement (just a comment placeholder for now: -- tables will go here). Log "Migration complete" when done.
- server/routes/health.js: exports an Express router. GET /health returns { status: "ok", db: "connected" }
- client/vite.config.js: proxy /api requests to http://localhost:3001
- client/src/App.jsx: a single React component that fetches /api/health on mount and displays the result as JSON in a <pre> tag

Also create a .env.example file in server/ with:
PORT=3001
ANTHROPIC_API_KEY=your_key_here

Do NOT create a .env file. Do NOT install packages. Just create the files.
```

---

## After Claude responds

### 1. Install dependencies yourself (so you know what's being installed)

```bash
cd server && npm install
cd ../client && npm install
```

### 2. Create your .env file

```bash
cp server/.env.example server/.env
# Open server/.env and add your actual Anthropic key (you'll need it in step 4)
```

### 3. Start both servers

```bash
# Terminal 1
cd server && npm run dev

# Terminal 2  
cd client && npm run dev
```

### 4. Open your browser at http://localhost:5173

You should see the raw JSON: `{ "status": "ok", "db": "connected" }`

---

## Checklist before moving to Step 2

Answer these questions yourself — look at the code, don't guess:

- [ ] Where does `database.js` store the SQLite file on disk?
- [ ] What does `cors` do and why do we need it here?
- [ ] How does the Vite proxy work — why can the frontend call `/api/health` without knowing the port?
- [ ] What does `dotenv` do and why is `.env` not committed to git?

If you can't answer all four, read the relevant files before continuing.
