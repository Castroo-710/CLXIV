const express = require('express');
const router = express.Router();
const db = require('../db/database');

// GET /api/roles — all roles with risk scores
router.get('/', (req, res) => {
  const roles = db.prepare(`
    SELECT r.*, e.aml_risk, e.sanctions_risk, e.fraud_risk, e.documentation_risk
    FROM roles r
    LEFT JOIN role_risk_exposure e ON r.id = e.role_id
    ORDER BY r.id
  `).all();
  res.json(roles);
});

// GET /api/roles/:id — single role with tasks and AMLR articles
router.get('/:id', (req, res) => {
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

  const tasks = db.prepare(`
    SELECT id, description, order_index
    FROM role_tasks
    WHERE role_id = ?
    ORDER BY order_index
  `).all(req.params.id);

  const amlr_articles = db.prepare(`
    SELECT a.article_number, a.title
    FROM amlr_articles a
    JOIN role_amlr_articles ra ON a.id = ra.article_id
    WHERE ra.role_id = ?
  `).all(req.params.id);

  res.json({ ...role, tasks, amlr_articles });
});

// POST /api/roles — create role with tasks and risk scores
router.post('/', (req, res) => {
  const { name, description, function_why, tasks = [], risk = {} } = req.body;

  if (!name) return res.status(400).json({ error: 'name is required' });

  const { lastInsertRowid: roleId } = db.prepare(
    'INSERT INTO roles (name, description, function_why) VALUES (?, ?, ?)'
  ).run(name, description ?? null, function_why ?? null);

  db.prepare(`
    INSERT INTO role_risk_exposure (role_id, aml_risk, sanctions_risk, fraud_risk, documentation_risk)
    VALUES (?, ?, ?, ?, ?)
  `).run(roleId, risk.aml ?? 0, risk.sanctions ?? 0, risk.fraud ?? 0, risk.documentation ?? 0);

  const insertTask = db.prepare(
    'INSERT INTO role_tasks (role_id, description, order_index) VALUES (?, ?, ?)'
  );
  tasks.forEach((desc, i) => insertTask.run(roleId, desc, i));

  const created = db.prepare('SELECT * FROM roles WHERE id = ?').get(roleId);
  res.status(201).json(created);
});

// PUT /api/roles/:id — partial update
router.put('/:id', (req, res) => {
  const { id } = req.params;

  if (!db.prepare('SELECT id FROM roles WHERE id = ?').get(id)) {
    return res.status(404).json({ error: 'Role not found' });
  }

  const { name, description, function_why, tasks, risk } = req.body;

  const roleFields = [];
  const roleValues = [];
  if (name !== undefined)         { roleFields.push('name = ?');         roleValues.push(name); }
  if (description !== undefined)  { roleFields.push('description = ?');  roleValues.push(description); }
  if (function_why !== undefined) { roleFields.push('function_why = ?'); roleValues.push(function_why); }

  if (roleFields.length > 0) {
    db.prepare(`UPDATE roles SET ${roleFields.join(', ')} WHERE id = ?`)
      .run(...roleValues, id);
  }

  if (risk !== undefined) {
    const rFields = [];
    const rValues = [];
    if (risk.aml !== undefined)           { rFields.push('aml_risk = ?');           rValues.push(risk.aml); }
    if (risk.sanctions !== undefined)     { rFields.push('sanctions_risk = ?');     rValues.push(risk.sanctions); }
    if (risk.fraud !== undefined)         { rFields.push('fraud_risk = ?');         rValues.push(risk.fraud); }
    if (risk.documentation !== undefined) { rFields.push('documentation_risk = ?'); rValues.push(risk.documentation); }

    if (rFields.length > 0) {
      db.prepare(`UPDATE role_risk_exposure SET ${rFields.join(', ')} WHERE role_id = ?`)
        .run(...rValues, id);
    }
  }

  if (tasks !== undefined) {
    db.prepare('DELETE FROM role_tasks WHERE role_id = ?').run(id);
    const insertTask = db.prepare(
      'INSERT INTO role_tasks (role_id, description, order_index) VALUES (?, ?, ?)'
    );
    tasks.forEach((desc, i) => insertTask.run(id, desc, i));
  }

  const updated = db.prepare(`
    SELECT r.*, e.aml_risk, e.sanctions_risk, e.fraud_risk, e.documentation_risk
    FROM roles r
    LEFT JOIN role_risk_exposure e ON r.id = e.role_id
    WHERE r.id = ?
  `).get(id);

  res.json(updated);
});

// DELETE /api/roles/:id
router.delete('/:id', (req, res) => {
  if (!db.prepare('SELECT id FROM roles WHERE id = ?').get(req.params.id)) {
    return res.status(404).json({ error: 'Role not found' });
  }

  db.prepare('DELETE FROM roles WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
