const express = require('express');
const router = express.Router();
const db = require('../db/database');

// GET /api/lms/assignments
router.get('/assignments', (req, res) => {
  const assignments = db.prepare(`
    SELECT
      a.id, a.employee_name, a.assigned_at, a.due_date, a.completed_at, a.status,
      m.title AS module_title, m.quarter, m.risk_dimension, m.amlr_article,
      p.id AS plan_id, p.status AS plan_status,
      r.id AS role_id, r.name AS role_name
    FROM lms_assignments a
    JOIN training_modules m ON a.module_id = m.id
    JOIN training_plans p ON m.plan_id = p.id
    JOIN roles r ON p.role_id = r.id
    ORDER BY a.assigned_at DESC
  `).all();
  res.json(assignments);
});

// POST /api/lms/assignments
router.post('/assignments', (req, res) => {
  const { module_id, employee_name, due_date } = req.body;

  if (!module_id || !employee_name) {
    return res.status(400).json({ error: 'module_id and employee_name are required' });
  }

  const module = db.prepare(`
    SELECT m.id, p.status AS plan_status
    FROM training_modules m
    JOIN training_plans p ON m.plan_id = p.id
    WHERE m.id = ?
  `).get(module_id);

  if (!module) return res.status(404).json({ error: 'Module not found' });

  if (module.plan_status !== 'approved') {
    return res.status(400).json({ error: 'Can only assign from approved plans' });
  }

  const { lastInsertRowid } = db.prepare(
    'INSERT INTO lms_assignments (module_id, employee_name, due_date) VALUES (?, ?, ?)'
  ).run(module_id, employee_name, due_date || null);

  res.status(201).json(db.prepare('SELECT * FROM lms_assignments WHERE id = ?').get(lastInsertRowid));
});

// PATCH /api/lms/assignments/:id/complete
router.patch('/assignments/:id/complete', (req, res) => {
  if (!db.prepare('SELECT id FROM lms_assignments WHERE id = ?').get(req.params.id)) {
    return res.status(404).json({ error: 'Assignment not found' });
  }

  db.prepare(`
    UPDATE lms_assignments SET status = 'completed', completed_at = datetime('now')
    WHERE id = ?
  `).run(req.params.id);

  res.json(db.prepare('SELECT * FROM lms_assignments WHERE id = ?').get(req.params.id));
});

module.exports = router;
