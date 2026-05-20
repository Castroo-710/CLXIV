# Step 3 — Role CRUD API

## What you're building
A REST API that lets you create, read, update, and delete roles — including their
tasks and risk scores. This is pure Express + SQLite, no AI yet.

## Why this before the AI
The AI calls in steps 4 and 5 read role data from the database. If your data layer
has bugs, you'll spend hours debugging the wrong thing. Get this solid first.

---

## Prompt for Claude

```
Create server/routes/roles.js — an Express router with these endpoints.
Use the better-sqlite3 db instance from server/db/database.js.
All responses are JSON. All errors return { error: "message" } with an appropriate status code.

GET /api/roles
  Returns all roles with their risk scores.
  Join roles with role_risk_exposure.
  Response: array of role objects including risk score columns.

GET /api/roles/:id
  Returns a single role with:
  - all fields from roles
  - risk exposure (all scores and rationales)
  - tasks array (ordered by order_index)
  - amlr_articles array (article_number and title only)
  If role not found, return 404.

POST /api/roles
  Body: { name, description, function_why, tasks: string[], risk: { aml, sanctions, fraud, documentation } }
  - Insert into roles
  - Insert into role_risk_exposure (scores only, rationales start as null)
  - Insert each task into role_tasks with order_index = its array index
  - Return the created role with its id
  Validate that name is present. Return 400 if missing.

PUT /api/roles/:id
  Body: same shape as POST (all fields optional)
  - Update only the fields that are provided
  - If tasks is provided, DELETE existing tasks for this role and re-insert
  - If risk is provided, update role_risk_exposure
  Return the updated role.

DELETE /api/roles/:id
  Delete the role (cascade handles related records).
  Return { success: true }.

Also update server/index.js to mount this router:
  app.use('/api/roles', require('./routes/roles'))

Use better-sqlite3's synchronous API throughout (no async/await needed —
better-sqlite3 is synchronous by design).
```

---

## After Claude responds

Test every endpoint manually. Use curl or a tool like Insomnia/Postman:

```bash
# List all roles (should return the 3 seeded roles)
curl http://localhost:3001/api/roles | json_pp

# Get one role with full detail
curl http://localhost:3001/api/roles/1 | json_pp

# Create a new role
curl -X POST http://localhost:3001/api/roles \
  -H "Content-Type: application/json" \
  -d '{
    "name": "AML Investigator",
    "description": "Investigates suspicious activity reports",
    "function_why": "Second line of defence for financial crime detection",
    "tasks": ["Review SARs", "Conduct transaction analysis", "Escalate to MLRO"],
    "risk": { "aml": 5, "sanctions": 4, "fraud": 5, "documentation": 4 }
  }' | json_pp

# Update that role (use the id returned above)
curl -X PUT http://localhost:3001/api/roles/4 \
  -H "Content-Type: application/json" \
  -d '{ "name": "AML Investigator (Senior)" }' | json_pp

# Delete it
curl -X DELETE http://localhost:3001/api/roles/4 | json_pp

# Confirm it's gone
curl http://localhost:3001/api/roles/4 | json_pp  # should return 404
```

---

## Checklist before moving to Step 4

- [ ] `GET /api/roles` returns all 3 seeded roles with risk scores
- [ ] `GET /api/roles/1` returns tasks array and amlr_articles array (articles will be empty — that's fine, they get populated in step 5)
- [ ] `POST` creates a role and you can retrieve it with GET
- [ ] `PUT` updates only the provided fields (send just `name` — confirm other fields unchanged)
- [ ] `DELETE` removes the role and a subsequent GET returns 404
- [ ] Can you explain why better-sqlite3 doesn't need async/await?
- [ ] What does `db.prepare().run()` return vs `db.prepare().get()` vs `db.prepare().all()`?
