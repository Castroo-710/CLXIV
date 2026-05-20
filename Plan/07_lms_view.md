# Step 7 — LMS View (Assignment & Tracking)

## What you're building
A simple Learning Management System view where approved training plans can be
assigned to employees, and completion can be tracked.

This is worth 10% of your score. Keep it simple — a clean table with assign
and complete actions is enough. Don't over-engineer it.

---

## Prompt for Claude

```
Add an LMS page to the frontend and the backend endpoints it needs.

---

BACKEND — add to server/routes/lms.js (new file, mount at /api/lms in index.js)

GET /api/lms/assignments
  Returns all assignments joined with their module and plan data.
  Join: lms_assignments → training_modules → training_plans → roles
  Response includes: assignment id and status, employee_name, due_date, 
  completed_at, module title and quarter, role name, plan id.
  Order by assigned_at DESC.

POST /api/lms/assignments
  Body: { module_id, employee_name, due_date }
  Validate that module_id exists and the parent plan is 'approved'.
  If the plan is not approved, return 400: "Can only assign from approved plans"
  Insert into lms_assignments.
  Return the created assignment.

PATCH /api/lms/assignments/:id/complete
  Marks an assignment as completed.
  Sets completed_at = datetime('now'), status = 'completed'.
  Return the updated assignment.

---

FRONTEND — client/src/pages/LMS.jsx

Add a link to this page from the main navigation (add a simple nav bar to App.jsx
with links to "/" and "/lms").

The LMS page has two sections:

SECTION 1: Assign Training

A simple form with:
- A dropdown to select a role (fetches GET /api/roles)
- When a role is selected, a second dropdown appears with approved modules 
  from that role's approved plan (fetches GET /api/roles/:id/plans, 
  filters to approved plan, shows each module as "Q1 - Module Title")
- Employee name text input
- Due date date input
- "Assign" button → POST /api/lms/assignments

After a successful assignment, clear the form and refresh the assignments table.

SECTION 2: Assignments Table

A table with columns:
  Employee | Module | Quarter | Role | Due Date | Status | Action

Each row shows:
- employee_name
- module title
- module quarter badge
- role name
- due_date (formatted nicely)
- status badge: "Not started" (grey) / "In progress" (blue) / "Completed" (green)
- Action button: "Mark Complete" (only if status !== 'completed') 
  → PATCH /api/lms/assignments/:id/complete
  → refresh the table after

Add a simple summary bar at the top of the table:
  "X total assignments · Y completed · Z pending"

---

Also update client/src/App.jsx:
- Add react-router-dom Route for "/lms" → LMS component
- Add a simple top nav with links: "Roles" → "/" and "LMS" → "/lms"
```

---

## After Claude responds

Test the full end-to-end flow from scratch:

1. Go to Roles page
2. Run assessment on the Compliance Officer role
3. Click "View Plans" — generate a plan if one doesn't exist yet
4. Approve all modules, then approve the plan
5. Go to LMS page
6. Assign the Compliance Officer's "AML Fundamentals" module to "Anna Svensson" with a due date
7. Confirm it appears in the table
8. Mark it complete — confirm status changes to green

Then try assigning from a DRAFT plan — you should get an error.

---

## Checklist before moving to Step 8

- [ ] Assignment form populates role dropdown from real data
- [ ] Selecting a role shows only approved modules from that role's approved plan
- [ ] Assigning creates a record and it appears in the table immediately
- [ ] "Mark Complete" updates the status without a full page reload
- [ ] Summary bar shows correct totals
- [ ] Attempting to assign from an unapproved plan returns a clear error
- [ ] Nav bar links work — you can move between Roles and LMS freely
