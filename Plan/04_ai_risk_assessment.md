# Step 4 — AI Risk Assessment

## What you're building
A single API endpoint that sends a role's data to Claude and gets back a scored
risk assessment with written rationale for each dimension. The scores and rationales
are saved back to the database.

## The key concept: structured AI output
Claude's response needs to be JSON your code can parse, not a paragraph of text.
You achieve this by instructing Claude in the system prompt to respond ONLY in JSON,
and then validating what comes back before saving it.

---

## Prompt for Claude

```
Create server/routes/assess.js — an Express router mounted at /api/roles/:id/assess.

POST /api/roles/:id/assess

This endpoint:
1. Fetches the role by id (name, description, function_why, tasks, current risk scores)
   — return 404 if the role doesn't exist
2. Builds and sends a request to the Anthropic API
3. Parses and validates the response
4. Saves the new scores and rationales to role_risk_exposure
5. Returns the full updated risk assessment

Anthropic API call details:
- Use fetch() — no SDK, just the native fetch API
- URL: https://api.anthropic.com/v1/messages
- Method: POST
- Headers:
    x-api-key: process.env.ANTHROPIC_API_KEY
    anthropic-version: 2023-06-01
    content-type: application/json
- Body:
    model: "claude-sonnet-4-20250514"
    max_tokens: 1000
    system: (see system prompt below)
    messages: [{ role: "user", content: (see user message below) }]

System prompt (set this as the system field):
"""
You are a compliance training expert specialising in EU Anti-Money Laundering 
Regulation (AMLR 2024/1624). Your job is to assess risk exposure for a given 
organisational role.

You must respond ONLY with a valid JSON object. No explanation, no preamble, 
no markdown code fences. Just the raw JSON object.

The JSON must have this exact shape:
{
  "aml_risk": { "score": <integer 1-5>, "rationale": "<one paragraph>" },
  "sanctions_risk": { "score": <integer 1-5>, "rationale": "<one paragraph>" },
  "fraud_risk": { "score": <integer 1-5>, "rationale": "<one paragraph>" },
  "documentation_risk": { "score": <integer 1-5>, "rationale": "<one paragraph>" }
}

Scoring guide:
1 = Minimal exposure, role rarely encounters this risk
2 = Low exposure, occasional indirect contact with this risk
3 = Moderate exposure, regular contact but limited decision-making authority
4 = High exposure, significant daily involvement with this risk
5 = Critical exposure, role is a primary control point for this risk

Each rationale must specifically reference the role's actual tasks and explain 
WHY those tasks create that level of risk. Do not write generic rationales.
"""

User message — build this dynamically from the role data:
"""
Assess the risk exposure for this role:

Role: {role.name}
Description: {role.description}
Compliance function: {role.function_why}

Day-to-day tasks:
{tasks.map(t => `- ${t.description}`).join('\n')}

Provide your risk assessment as JSON.
"""

After getting the response:
- Parse the JSON from response.content[0].text
- Validate that all 4 risk dimensions exist and scores are integers between 1 and 5
- If validation fails, return 500 with the raw Claude response for debugging
- If valid, update role_risk_exposure with the new scores and rationales
- Return the saved assessment

Error handling:
- If ANTHROPIC_API_KEY is not set, return 500 with a clear message
- If the Anthropic API returns a non-200 status, log the error body and return 500
- Wrap the whole thing in try/catch

Mount this router in server/index.js:
  app.use('/api/roles', require('./routes/assess'))
  (Note: this mounts at /api/roles/:id/assess alongside the existing roles router)
```

---

## After Claude responds

Read the code before running it. Find and answer:
- Where is the system prompt set?
- Where is the user message built from the database data?
- Where is the JSON parsed from Claude's response?
- What happens if Claude returns invalid JSON?

Then test it:

```bash
# Run assessment on the KYC Analyst (id: 1)
curl -X POST http://localhost:3001/api/roles/1/assess | json_pp
```

You should see a JSON object with scores and rationale paragraphs.

Then verify it was saved to the database:

```bash
curl http://localhost:3001/api/roles/1 | json_pp
# The risk scores and aml_rationale etc. should now be populated
```

---

## Understanding what just happened

Open the response and read the rationales Claude wrote. Notice:
- Are they specific to the KYC Analyst's tasks?
- Do they mention EDD, high-risk customers, escalation?
- Or are they generic paragraphs that could apply to anyone?

If they're generic, your user message isn't including enough role context.
This is a prompting problem, not a code problem. Adjust the user message and re-run.

This judgement — reading AI output critically and deciding if it's good enough —
is a key skill. Practice it now.

---

## Checklist before moving to Step 5

- [ ] `POST /api/roles/1/assess` returns valid JSON with 4 dimensions
- [ ] Each rationale specifically mentions this role's tasks (not generic)
- [ ] Scores are saved — `GET /api/roles/1` shows populated rationale fields
- [ ] What happens if you call assess on a role id that doesn't exist? (test it)
- [ ] What happens if you remove ANTHROPIC_API_KEY from .env and restart? (test it)
- [ ] Can you explain what `response.content[0].text` is — why index 0?
