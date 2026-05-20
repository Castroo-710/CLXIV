const express = require('express');
const router = express.Router({ mergeParams: true });
const db = require('../db/database');

const DIMENSIONS = ['aml_risk', 'sanctions_risk', 'fraud_risk', 'documentation_risk'];

const SYSTEM_PROMPT = `You are a compliance training expert specialising in EU Anti-Money Laundering Regulation (AMLR 2024/1624). Your job is to assess risk exposure for a given organisational role.

You must respond ONLY with a valid JSON object. No explanation, no preamble, no markdown code fences. Just the raw JSON object.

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

Each rationale must specifically reference the role's actual tasks and explain WHY those tasks create that level of risk. Do not write generic rationales.`;

// POST /api/roles/:id/assess
router.post('/:id/assess', async (req, res) => {
  if (!process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_API_KEY === 'your_key_here') {
    return res.status(500).json({ error: 'OPENROUTER_API_KEY is not configured in server/.env' });
  }

  const role = db.prepare(`
    SELECT r.*, e.aml_risk, e.sanctions_risk, e.fraud_risk, e.documentation_risk
    FROM roles r
    LEFT JOIN role_risk_exposure e ON r.id = e.role_id
    WHERE r.id = ?
  `).get(req.params.id);

  if (!role) return res.status(404).json({ error: 'Role not found' });

  const tasks = db.prepare(
    'SELECT description FROM role_tasks WHERE role_id = ? ORDER BY order_index'
  ).all(req.params.id);

  const userMessage = `Assess the risk exposure for this role:

Role: ${role.name}
Description: ${role.description}
Compliance function: ${role.function_why}

Day-to-day tasks:
${tasks.map(t => `- ${t.description}`).join('\n')}

Provide your risk assessment as JSON.`;

  let claudeText;
  try {
    const apiRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        max_tokens: 1000,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userMessage },
        ],
      }),
    });

    if (!apiRes.ok) {
      const errBody = await apiRes.text();
      console.error('OpenRouter API error:', errBody);
      return res.status(500).json({ error: 'OpenRouter API request failed', detail: errBody });
    }

    const data = await apiRes.json();
    claudeText = data.choices[0].message.content;
  } catch (err) {
    return res.status(500).json({ error: 'Failed to call OpenRouter API', detail: err.message });
  }

  let assessment;
  try {
    const cleaned = claudeText.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    assessment = JSON.parse(cleaned);
  } catch {
    return res.status(500).json({ error: 'Claude returned invalid JSON', raw: claudeText });
  }

  // Validate all 4 dimensions are present with integer scores 1–5
  for (const dim of DIMENSIONS) {
    const entry = assessment[dim];
    if (!entry || !Number.isInteger(entry.score) || entry.score < 1 || entry.score > 5) {
      return res.status(500).json({
        error: `Invalid or missing dimension: ${dim}`,
        raw: claudeText,
      });
    }
  }

  db.prepare(`
    UPDATE role_risk_exposure SET
      aml_risk = ?, aml_rationale = ?,
      sanctions_risk = ?, sanctions_rationale = ?,
      fraud_risk = ?, fraud_rationale = ?,
      documentation_risk = ?, documentation_rationale = ?
    WHERE role_id = ?
  `).run(
    assessment.aml_risk.score,          assessment.aml_risk.rationale,
    assessment.sanctions_risk.score,    assessment.sanctions_risk.rationale,
    assessment.fraud_risk.score,        assessment.fraud_risk.rationale,
    assessment.documentation_risk.score, assessment.documentation_risk.rationale,
    req.params.id
  );

  res.json({
    role_id: Number(req.params.id),
    aml_risk:           assessment.aml_risk.score,
    aml_rationale:      assessment.aml_risk.rationale,
    sanctions_risk:     assessment.sanctions_risk.score,
    sanctions_rationale: assessment.sanctions_risk.rationale,
    fraud_risk:         assessment.fraud_risk.score,
    fraud_rationale:    assessment.fraud_risk.rationale,
    documentation_risk: assessment.documentation_risk.score,
    documentation_rationale: assessment.documentation_risk.rationale,
  });
});

module.exports = router;
