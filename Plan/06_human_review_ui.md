# Step 6 — Human Review UI (React Frontend)

## What you're building
The frontend where a compliance officer can see AI-generated training plans,
read the reasoning behind each module, and approve or reject them.

This is the "human-in-the-loop" part — and it's worth 25% of your score.
The UI needs to make the reasoning *visible*, not buried.

## Design principle
Every module card must show THREE things clearly:
1. What the training is (title + description)
2. Why it was assigned (the rationale paragraph)
3. What it satisfies (risk dimension + AMLR article)

A reviewer should be able to read a card and immediately understand the chain:
**role risk → AMLR obligation → training module → this specific rationale**

---

## Prompt for Claude

```
Build a React frontend in client/src/ with these pages.
Use plain CSS (no Tailwind, no component library) — keep styles in a single 
client/src/styles.css file. Keep components simple and readable.

---

PAGE 1: Roles List — shown at route "/"

Component: client/src/pages/RolesList.jsx

Fetches GET /api/roles on mount.

Shows a card for each role with:
- Role name (large)
- Description (small, muted)
- Risk score badges: four coloured pills showing AML / Sanctions / Fraud / Documentation
  scores (0–5). Colour: 1–2 = green, 3 = amber, 4–5 = red.
- Two buttons:
    "Run Assessment" → POST /api/roles/:id/assess (show loading state, refresh on done)
    "View Plans" → navigate to /roles/:id/plans

---

PAGE 2: Role Plans — shown at route "/roles/:id/plans"

Component: client/src/pages/RolePlans.jsx

On mount, fetch:
- GET /api/roles/:id (role detail with risk scores and rationales)
- GET /api/roles/:id/plans (see below — you'll need to create this endpoint)

Show at the top:
- Role name and description
- Risk score section: for each dimension, show the score AND the rationale paragraph
  (this is the "why the risk is what it is" section — important for explainability)

Then show a list of training plans (most recent first).
Each plan shows its status badge (draft / approved) and a "View" button.

Clicking "View" expands the plan inline (no new page) showing all modules.

---

MODULE CARDS (within an expanded plan)

Group modules by quarter (Q1 / Q2 / Q3 / Q4) with a quarter header.

Each module card must show:
- Title (bold)
- Description
- Two tags: one for risk_dimension (colour-coded), one for amlr_article
- The RATIONALE paragraph — this must be visually prominent (e.g. slightly 
  indented, with a label "Why this module was assigned:")
- Two buttons: "Approve" and "Reject" (only shown if module status is 'pending')
- If approved: green checkmark + "Approved"
- If rejected: red X + "Rejected"

Approve button → PATCH /api/training-modules/:id/status with { status: 'approved' }
Reject button → PATCH /api/training-modules/:id/status with { status: 'rejected' }

After approving/rejecting, refresh the plan data.

At the bottom of an expanded plan with status 'draft':
An "Approve Entire Plan" button → PATCH /api/training-plans/:id/status with 
{ status: 'approved', approved_by: (ask for a name via a simple prompt() dialog) }
This button only appears if ALL modules in the plan are approved.

---

Also create:
client/src/App.jsx — sets up routing with react-router-dom (add it to package.json)
  Route "/" → RolesList
  Route "/roles/:id/plans" → RolePlans
  Route "/roles/:id/plans" should have a back link to "/"

client/src/components/RiskBadge.jsx — reusable badge showing a risk dimension 
and score with appropriate colour

client/src/components/ModuleCard.jsx — the module card described above

---

You'll also need these two new backend endpoints — add them to server/routes/plans.js:

GET /api/roles/:id/plans
  Returns all training plans for this role, each with its modules array.
  Order plans by generated_at DESC.
  Order modules by quarter, then order_index.

PATCH /api/training-plans/:id/status
  Body: { status: 'approved' | 'rejected', approved_by?: string }
  Updates the plan status and approved_at/approved_by if approving.
  Returns the updated plan.

PATCH /api/training-modules/:id/status
  Body: { status: 'approved' | 'rejected' }
  Updates a single module's status.
  Returns the updated module.

Mount everything and test that the frontend compiles without errors.
```

---

## After Claude responds

Start both servers and open http://localhost:5173

Walk through the full flow:
1. See the 3 seeded roles on the list page
2. Click "Run Assessment" on one — watch the scores update with rationales
3. Go back to the roles list, click "View Plans" (the plan from step 5 should appear)
4. Expand the plan — read the module cards
5. Read the rationale on one card — is it actually explaining WHY? Is it specific?
6. Approve a few modules, then approve the whole plan

---

## Checklist before moving to Step 7

- [ ] Roles list loads and shows all 3 roles with risk badges
- [ ] "Run Assessment" works and the scores visibly update
- [ ] "View Plans" shows the generated training plan
- [ ] Module cards show: title, description, risk tag, article tag, AND rationale
- [ ] Approve/reject buttons work and status updates without page refresh
- [ ] "Approve Entire Plan" only appears when all modules are approved
- [ ] Plan status changes to "approved" after clicking it
- [ ] Navigation works — back link from plans page returns to roles list
- [ ] Ask yourself: if you were a compliance officer, could you understand WHY 
      each module was assigned just by reading the card? If not, fix the layout.
