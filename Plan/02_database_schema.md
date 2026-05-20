# Step 2 — Database Schema & Seed Data

## What you're building
All the tables your app needs, created in one migration file.
Plus seed data for 3 pre-built roles so the app has something to show immediately.

## Why this matters
The schema is your contract. Every API route, every AI prompt, every UI component
depends on these exact column names. Getting it right now saves you from painful
refactors mid-hackathon.

---

## Prompt for Claude

```
Update server/db/migrate.js to create the following tables using better-sqlite3.
Replace the placeholder comment with real SQL. Use db.exec() to run all statements.

Tables to create (in this order — foreign keys depend on it):

1. roles
   - id: INTEGER PRIMARY KEY AUTOINCREMENT
   - name: TEXT NOT NULL
   - description: TEXT (who is this person and their function)
   - function_why: TEXT (why does this role exist from a compliance perspective)
   - created_at: TEXT DEFAULT (datetime('now'))

2. role_tasks
   - id: INTEGER PRIMARY KEY AUTOINCREMENT
   - role_id: INTEGER REFERENCES roles(id) ON DELETE CASCADE
   - description: TEXT NOT NULL
   - order_index: INTEGER DEFAULT 0

3. role_risk_exposure
   - role_id: INTEGER PRIMARY KEY REFERENCES roles(id) ON DELETE CASCADE
   - aml_risk: INTEGER DEFAULT 0
   - aml_rationale: TEXT
   - sanctions_risk: INTEGER DEFAULT 0
   - sanctions_rationale: TEXT
   - fraud_risk: INTEGER DEFAULT 0
   - fraud_rationale: TEXT
   - documentation_risk: INTEGER DEFAULT 0
   - documentation_rationale: TEXT

4. amlr_articles
   - id: INTEGER PRIMARY KEY AUTOINCREMENT
   - article_number: TEXT NOT NULL (e.g. "Art. 16")
   - title: TEXT NOT NULL
   - summary: TEXT

5. role_amlr_articles (junction table)
   - role_id: INTEGER REFERENCES roles(id) ON DELETE CASCADE
   - article_id: INTEGER REFERENCES amlr_articles(id) ON DELETE CASCADE
   - PRIMARY KEY (role_id, article_id)

6. training_plans
   - id: INTEGER PRIMARY KEY AUTOINCREMENT
   - role_id: INTEGER REFERENCES roles(id) ON DELETE CASCADE
   - status: TEXT DEFAULT 'draft'  -- 'draft' | 'approved' | 'rejected'
   - reviewer_notes: TEXT
   - generated_at: TEXT DEFAULT (datetime('now'))
   - approved_at: TEXT
   - approved_by: TEXT

7. training_modules
   - id: INTEGER PRIMARY KEY AUTOINCREMENT
   - plan_id: INTEGER REFERENCES training_plans(id) ON DELETE CASCADE
   - quarter: TEXT NOT NULL  -- 'Q1' | 'Q2' | 'Q3' | 'Q4'
   - title: TEXT NOT NULL
   - description: TEXT
   - risk_dimension: TEXT   -- 'aml' | 'sanctions' | 'fraud' | 'documentation'
   - amlr_article: TEXT     -- e.g. "Art. 16" (store as text, not FK — Claude generates this)
   - rationale: TEXT        -- WHY this module for this specific role
   - status: TEXT DEFAULT 'pending'  -- 'pending' | 'approved' | 'rejected'
   - order_index: INTEGER DEFAULT 0

8. lms_assignments
   - id: INTEGER PRIMARY KEY AUTOINCREMENT
   - module_id: INTEGER REFERENCES training_modules(id) ON DELETE CASCADE
   - employee_name: TEXT NOT NULL
   - assigned_at: TEXT DEFAULT (datetime('now'))
   - due_date: TEXT
   - completed_at: TEXT
   - status: TEXT DEFAULT 'not_started'  -- 'not_started' | 'in_progress' | 'completed'

Use IF NOT EXISTS on all CREATE TABLE statements so the migration is safe to re-run.

After creating all tables, also seed this data:

AMLR Articles (insert these 6):
- Art. 16 | Customer due diligence measures | Requires firms to apply CDD when establishing business relationships or carrying out occasional transactions
- Art. 20 | Enhanced due diligence | Applies enhanced measures to higher-risk third countries, PEPs, and high-risk business relationships
- Art. 25 | Simplified due diligence | Allows reduced measures where risk is demonstrably low
- Art. 29 | Beneficial ownership | Requires identification and verification of beneficial owners of legal entities
- Art. 38 | Internal policies and controls | Requires firms to have documented AML policies, controls and procedures
- Art. 45 | Training obligations | Requires firms to provide role-specific, risk-based training regularly

Roles (insert these 3 with their tasks and risk scores):

Role 1: KYC Analyst (Enhanced Due Diligence)
  description: "Conducts enhanced due diligence on high-risk customers to ensure the bank has a sound understanding of customer identity, business, and source of funds."
  function_why: "Critical control function preventing the bank from establishing relationships linked to money laundering or financial crime."
  tasks: [
    "Conduct enhanced due diligence (EDD) for higher-risk customers",
    "Review and validate customer ownership and corporate structure",
    "Assess source of funds and source of wealth",
    "Perform periodic KYC reviews based on risk level",
    "Document risk assessments in an auditable manner",
    "Escalate suspicious indicators to AML investigations"
  ]
  risk: aml=5, sanctions=4, fraud=3, documentation=5

Role 2: Compliance Officer
  description: "Oversees the organisation's compliance programme and ensures regulatory obligations are met across all business functions."
  function_why: "Responsible for embedding a compliance culture and ensuring the firm meets its legal and regulatory obligations under AMLR."
  tasks: [
    "Maintain and update AML policies and procedures",
    "Oversee the implementation of the compliance programme",
    "Report to senior management and the board on compliance matters",
    "Liaise with regulators and respond to supervisory requests",
    "Review and approve high-risk customer relationships",
    "Manage the firm's risk appetite and control framework"
  ]
  risk: aml=5, sanctions=5, fraud=4, documentation=5

Role 3: Front Office Advisor
  description: "Customer-facing role responsible for onboarding new clients and maintaining existing relationships."
  function_why: "First line of defence — identifies red flags during customer contact and ensures CDD information is collected accurately."
  tasks: [
    "Onboard new customers and collect KYC documentation",
    "Conduct initial customer risk assessment",
    "Identify and escalate red flags during customer interactions",
    "Maintain accurate customer records",
    "Refer unusual activity to the compliance team"
  ]
  risk: aml=3, sanctions=2, fraud=4, documentation=3

After inserting, add a console.log that prints the count of rows in each table
so we can confirm the seed worked.
```

---

## After Claude responds

Run the migration:

```bash
cd server && node db/migrate.js
```

You should see output confirming row counts. Then verify the database directly:

```bash
# Install sqlite3 CLI if you don't have it (or use a GUI like DB Browser for SQLite)
sqlite3 server/db/vidda.db ".tables"
sqlite3 server/db/vidda.db "SELECT name, aml_risk FROM roles JOIN role_risk_exposure ON roles.id = role_risk_exposure.role_id;"
```

---

## Checklist before moving to Step 3

- [ ] All 8 tables exist (run `.tables` to confirm)
- [ ] The 3 roles are seeded with tasks and risk scores
- [ ] The 6 AMLR articles are seeded
- [ ] Re-running `node db/migrate.js` does NOT error (IF NOT EXISTS works)
- [ ] Can you explain why `role_risk_exposure` uses `role_id` as its PRIMARY KEY instead of its own `id`?
- [ ] Can you explain what `ON DELETE CASCADE` does?
