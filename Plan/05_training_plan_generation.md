# Step 5 — Training Plan Generation (Chained AI Calls)

## What you're building
The core feature of the entire app. Three sequential Claude calls that:
1. Map AMLR articles to the role
2. Generate a quarterly training plan
3. Write a specific rationale for every module

The output is saved as a `training_plan` (status: draft) with all modules
and their rationales stored in `training_modules`.

## Why three calls instead of one
This is the most important architectural decision in the app — and what
separates a thoughtful solution from a naive one.

One big call asking "assess the role AND map articles AND generate a training
plan AND write rationales" produces shallow output. Claude has limited attention
and tries to do everything at once.

Three focused calls, where each one receives the previous call's output as
context, produce much deeper reasoning. Call 2 knows the articles. Call 3 knows
both the articles AND the modules. The rationales in call 3 can reference
specific articles and specific risk scores — that's your explainability.

---

## Prompt for Claude

```
Create server/routes/plans.js — an Express router mounted at /api/roles/:id/generate-plan.

POST /api/roles/:id/generate-plan

This endpoint runs THREE sequential calls to the Anthropic API.

First, fetch the role's full data from the database:
- name, description, function_why
- tasks (ordered array of descriptions)
- risk scores and rationales from role_risk_exposure
If the role doesn't exist, return 404.
If risk scores are all 0, return 400 with message "Run risk assessment before generating a plan"

---

CALL 1 — Article Mapping

System prompt:
"""
You are a compliance training expert specialising in AMLR 2024/1624.
Respond ONLY with a valid JSON array. No preamble, no markdown, just raw JSON.

Map which AMLR articles are directly relevant to this role based on their 
risk profile and tasks. Only include articles that genuinely apply.

Each item in the array must have:
{ "article": "Art. XX", "title": "...", "reason": "one sentence explaining why this article applies to this specific role" }
"""

User message:
"""
Role: {name}
Description: {description}
Compliance function: {function_why}

Risk profile:
- AML risk: {aml_risk}/5 — {aml_rationale}
- Sanctions risk: {sanctions_risk}/5 — {sanctions_rationale}
- Fraud risk: {fraud_risk}/5 — {fraud_rationale}
- Documentation risk: {documentation_risk}/5 — {documentation_rationale}

Tasks: {tasks joined with newlines}

Which AMLR 2024/1624 articles apply to this role?
"""

Parse the response. Store it as a variable `mappedArticles`.

---

CALL 2 — Training Plan Generation

System prompt:
"""
You are a compliance training expert designing role-specific training programmes
under AMLR 2024/1624.
Respond ONLY with a valid JSON array. No preamble, no markdown, just raw JSON.

Generate a quarterly training plan (Q1–Q4) for the role provided.
Aim for 4–5 modules per quarter. Modules should progress in depth:
Q1 = Foundation, Q2 = Application, Q3 = Deepening, Q4 = Embedding.

Each module must have:
{
  "quarter": "Q1",
  "title": "Module title",
  "description": "2–3 sentence description of what this module covers",
  "risk_dimension": "aml" | "sanctions" | "fraud" | "documentation",
  "amlr_article": "Art. XX" (the primary article this module satisfies, from the mapped articles)
}
"""

User message:
"""
Role: {name}
Description: {description}

Risk profile:
- AML risk: {aml_risk}/5
- Sanctions risk: {sanctions_risk}/5
- Fraud risk: {fraud_risk}/5
- Documentation risk: {documentation_risk}/5

Applicable AMLR articles:
{mappedArticles.map(a => `- ${a.article}: ${a.title} — ${a.reason}`).join('\n')}

Tasks: {tasks joined with newlines}

Generate the quarterly training plan.
"""

Parse the response. Store as `planModules`.

---

CALL 3 — Rationale Generation

System prompt:
"""
You are a compliance training expert. For each training module provided,
write a rationale explaining specifically WHY this role needs this training.

Respond ONLY with a valid JSON array. No preamble, no markdown, just raw JSON.

Each item must have:
{ "module_title": "exact title from input", "rationale": "one detailed paragraph" }

The rationale must:
- Reference the role's actual tasks (not generic)
- Explain which specific risk dimension this addresses and why
- Mention the relevant AMLR article and what obligation it creates
- Explain the consequence of NOT having this training
"""

User message:
"""
Role: {name}

Risk profile:
- AML: {aml_risk}/5 — {aml_rationale}
- Sanctions: {sanctions_risk}/5 — {sanctions_rationale}

Applicable AMLR articles:
{mappedArticles.map(a => `- ${a.article}: ${a.reason}`).join('\n')}

Training modules to write rationales for:
{planModules.map(m => `- [${m.quarter}] ${m.title}: ${m.description} (covers ${m.risk_dimension} risk, satisfies ${m.amlr_article})`).join('\n')}

Write a rationale for each module explaining why this role specifically needs it.
"""

Parse the response. Store as `rationales`.

---

AFTER ALL THREE CALLS

1. Create a training_plan record: { role_id, status: 'draft', generated_at: now }

2. For each module in planModules:
   - Find its matching rationale from rationales (match on module_title)
   - Insert into training_modules with: plan_id, quarter, title, description, 
     risk_dimension, amlr_article, rationale, order_index (its index within its quarter)

3. Return the full plan:
{
  "plan": { id, role_id, status, generated_at },
  "modules": [ all modules with rationales, grouped or sorted by quarter ]
}

---

Error handling:
- Wrap each Claude call in its own try/catch
- If any call fails, return 500 with which call failed and the raw error
- Log each call's raw response before parsing (helps debug during hackathon)

Mount in server/index.js:
  app.use('/api/roles', require('./routes/plans'))
```

---

## After Claude responds

Read all three system prompts in the generated code. Understand what each one is asking for.

Then test it — this call takes 15–30 seconds (three AI calls in sequence):

```bash
# First run the risk assessment if you haven't already
curl -X POST http://localhost:3001/api/roles/1/assess

# Then generate the training plan
curl -X POST http://localhost:3001/api/roles/1/generate-plan | json_pp
```

Read the output carefully:
- Are the module titles specific to a KYC Analyst?
- Do the rationales mention EDD, beneficial ownership, source of funds?
- Does each module reference an actual AMLR article?
- Do Q1 modules feel foundational and Q4 feel like review/embedding?

If the output feels generic, the prompts need improving — that's normal.
Tweak the system prompts and re-run.

Check the database too:

```bash
sqlite3 server/db/vidda.db "SELECT quarter, title, amlr_article FROM training_modules ORDER BY quarter, order_index;"
```

---

## Checklist before moving to Step 6

- [ ] `POST /api/roles/1/generate-plan` completes without error
- [ ] The response contains modules for all 4 quarters
- [ ] Each module has a rationale paragraph (not null or empty)
- [ ] Each module has an amlr_article value
- [ ] Re-running generate-plan creates a NEW draft plan (multiple plans can exist)
- [ ] Can you explain why call 3 needs to match rationales by `module_title`?
- [ ] What would break if you tried to do all three in one call?
