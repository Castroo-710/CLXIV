const express = require('express');
const router = express.Router();
const db = require('../db/database');

// PATCH /api/training-plans/:id/status
router.patch('/training-plans/:id/status', (req, res) => {
  const { status, approved_by } = req.body;
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'status must be approved or rejected' });
  }
  if (!db.prepare('SELECT id FROM training_plans WHERE id = ?').get(req.params.id)) {
    return res.status(404).json({ error: 'Plan not found' });
  }

  if (status === 'approved') {
    db.prepare(`UPDATE training_plans SET status = ?, approved_at = datetime('now'), approved_by = ? WHERE id = ?`)
      .run(status, approved_by || null, req.params.id);
  } else {
    db.prepare('UPDATE training_plans SET status = ? WHERE id = ?').run(status, req.params.id);
  }

  res.json(db.prepare('SELECT * FROM training_plans WHERE id = ?').get(req.params.id));
});

// PATCH /api/training-modules/:id/status
router.patch('/training-modules/:id/status', (req, res) => {
  const { status } = req.body;
  if (!['approved', 'rejected', 'pending'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  if (!db.prepare('SELECT id FROM training_modules WHERE id = ?').get(req.params.id)) {
    return res.status(404).json({ error: 'Module not found' });
  }

  db.prepare('UPDATE training_modules SET status = ? WHERE id = ?').run(status, req.params.id);
  res.json(db.prepare('SELECT * FROM training_modules WHERE id = ?').get(req.params.id));
});

module.exports = router;
