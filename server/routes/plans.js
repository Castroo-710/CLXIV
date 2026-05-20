const express = require('express');
const router = express.Router({ mergeParams: true });
const db = require('../db/database');

async function callClaude(system, userMessage, maxTokens = 4000) {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash',
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: userMessage },
      ],
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`OpenRouter API error ${res.status}: ${errBody}`);
  }

  const data = await res.json();
  const raw = data.choices[0].message.content;
  console.log(`[Claude] raw response:\n${raw}\n`);
  return raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
}

// POST /api/roles/:id/generate-plan
router.post('/:id/generate-plan', async (req, res) => {
  if (!process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_API_KEY === 'your_key_here') {
    return res.status(500).json({ error: 'OPENROUTER_API_KEY is not configured in server/.env' });
  }

  const role = db.prepare(`
    SELECT r.*,
           e.aml_risk, e.aml_rationale,
           e.sanctions_risk, e.sanctions_rationale,
           e.fraud_risk, e.fraud_rationale,
           e.documentation_risk, e.documentation_rationale
    FROM roles r
    LEFT JOIN role_risk_exposure e ON r.id = e.role_id
    WHERE r.id = ?
  `).get(req.params.id);

  if (!role) return res.status(404).json({ error: 'Role not found' });

  const riskSum =
    (role.aml_risk || 0) + (role.sanctions_risk || 0) +
    (role.fraud_risk || 0) + (role.documentation_risk || 0);
  if (riskSum === 0) {
    return res.status(400).json({ error: 'Run risk assessment before generating a plan' });
  }

  const tasks = db.prepare(
    'SELECT description FROM role_tasks WHERE role_id = ? ORDER BY order_index'
  ).all(req.params.id);
  const tasksText = tasks.map(t => `- ${t.description}`).join('\n');

  // ── CALL 1: Article Mapping ──────────────────────────────────────────────
  let mappedArticles;
  try {
    const text = await callClaude(
      `You are a compliance training expert specialising in AMLR 2024/1624.
Respond ONLY with a valid JSON array. No preamble, no markdown, just raw JSON.

Map which AMLR articles are directly relevant to this role based on their risk profile and tasks. Only include articles that genuinely apply.

Each item in the array must have:
{ "article": "Art. XX", "title": "...", "reason": "one sentence explaining why this article applies to this specific role" }`,

      `Role: ${role.name}
Description: ${role.description}
Compliance function: ${role.function_why}

Risk profile:
- AML risk: ${role.aml_risk}/5 — ${role.aml_rationale}
- Sanctions risk: ${role.sanctions_risk}/5 — ${role.sanctions_rationale}
- Fraud risk: ${role.fraud_risk}/5 — ${role.fraud_rationale}
- Documentation risk: ${role.documentation_risk}/5 — ${role.documentation_rationale}

Tasks:
${tasksText}

Which AMLR 2024/1624 articles apply to this role?`
    );
    mappedArticles = JSON.parse(text);
  } catch (err) {
    return res.status(500).json({ error: 'Call 1 (article mapping) failed', detail: err.message });
  }

  // ── CALL 2: Training Plan Generation ────────────────────────────────────
  let planModules;
  try {
    const text = await callClaude(
      `You are a compliance training expert designing role-specific training programmes under AMLR 2024/1624.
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
  "amlr_article": "Art. XX"
}`,

      `Role: ${role.name}
Description: ${role.description}

Risk profile:
- AML risk: ${role.aml_risk}/5
- Sanctions risk: ${role.sanctions_risk}/5
- Fraud risk: ${role.fraud_risk}/5
- Documentation risk: ${role.documentation_risk}/5

Applicable AMLR articles:
${mappedArticles.map(a => `- ${a.article}: ${a.title} — ${a.reason}`).join('\n')}

Tasks:
${tasksText}

Generate the quarterly training plan.`,
      5000
    );
    planModules = JSON.parse(text);
  } catch (err) {
    return res.status(500).json({ error: 'Call 2 (plan generation) failed', detail: err.message });
  }

  // ── CALL 3: Rationale Generation ─────────────────────────────────────────
  let rationales;
  try {
    const text = await callClaude(
      `You are a compliance training expert. For each training module provided, write a rationale explaining specifically WHY this role needs this training.

Respond ONLY with a valid JSON array. No preamble, no markdown, just raw JSON.

Each item must have:
{ "module_title": "exact title from input", "rationale": "one detailed paragraph" }

The rationale must:
- Reference the role's actual tasks (not generic)
- Explain which specific risk dimension this addresses and why
- Mention the relevant AMLR article and what obligation it creates
- Explain the consequence of NOT having this training`,

      `Role: ${role.name}

Risk profile:
- AML: ${role.aml_risk}/5 — ${role.aml_rationale}
- Sanctions: ${role.sanctions_risk}/5 — ${role.sanctions_rationale}

Applicable AMLR articles:
${mappedArticles.map(a => `- ${a.article}: ${a.reason}`).join('\n')}

Training modules to write rationales for:
${planModules.map(m => `- [${m.quarter}] ${m.title}: ${m.description} (covers ${m.risk_dimension} risk, satisfies ${m.amlr_article})`).join('\n')}

Write a rationale for each module explaining why this role specifically needs it.`,
      8000
    );
    rationales = JSON.parse(text);
  } catch (err) {
    return res.status(500).json({ error: 'Call 3 (rationale generation) failed', detail: err.message });
  }

  // Build rationale lookup by title
  const rationaleMap = Object.fromEntries(rationales.map(r => [r.module_title, r.rationale]));

  // ── Persist ──────────────────────────────────────────────────────────────
  const { lastInsertRowid: planId } = db.prepare(
    "INSERT INTO training_plans (role_id, status) VALUES (?, 'draft')"
  ).run(req.params.id);

  const insertModule = db.prepare(`
    INSERT INTO training_modules
      (plan_id, quarter, title, description, risk_dimension, amlr_article, rationale, order_index)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const quarterCount = {};
  const savedModules = [];

  for (const m of planModules) {
    const q = m.quarter || 'Q1';
    const orderIndex = quarterCount[q] ?? 0;
    quarterCount[q] = orderIndex + 1;

    const rationale = rationaleMap[m.title] ?? null;
    const { lastInsertRowid: moduleId } = insertModule.run(
      planId, q, m.title, m.description,
      m.risk_dimension, m.amlr_article, rationale, orderIndex
    );
    savedModules.push({
      id: Number(moduleId), quarter: q, title: m.title,
      description: m.description, risk_dimension: m.risk_dimension,
      amlr_article: m.amlr_article, rationale, order_index: orderIndex,
    });
  }

  const plan = db.prepare('SELECT * FROM training_plans WHERE id = ?').get(planId);
  res.json({ plan, modules: savedModules });
});

// GET /api/roles/:id/plans — all plans for a role, each with modules
router.get('/:id/plans', (req, res) => {
  const plans = db.prepare(
    "SELECT * FROM training_plans WHERE role_id = ? ORDER BY generated_at DESC"
  ).all(req.params.id);

  const result = plans.map(plan => {
    const modules = db.prepare(
      "SELECT * FROM training_modules WHERE plan_id = ? ORDER BY quarter, order_index"
    ).all(plan.id);
    return { ...plan, modules };
  });

  res.json(result);
});

module.exports = router;
