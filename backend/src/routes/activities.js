// src/routes/activities.js
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../db/pool');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const { client_id, limit = 30 } = req.query;
  const conds = []; const params = []; let p = 1;
  if (client_id) { conds.push(`a.client_id = $${p++}`); params.push(client_id); }
  if (req.user.role === 'vendedor') { conds.push(`a.user_id = $${p++}`); params.push(req.user.id); }
  const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
  const { rows } = await query(
    `SELECT a.*, c.razon_social, u.full_name AS user_name
     FROM activities a
     JOIN clients c ON c.id = a.client_id
     JOIN users   u ON u.id = a.user_id
     ${where} ORDER BY a.occurred_at DESC LIMIT $${p}`,
    [...params, parseInt(limit)]
  );
  res.json({ activities: rows });
});

router.post('/', async (req, res) => {
  const { client_id, type, subject, notes, duration_min, outcome, occurred_at, opportunity_id } = req.body ?? {};
  if (!client_id || !type) return res.status(400).json({ error: 'client_id y type requeridos' });
  const id = uuidv4();
  const { rows } = await query(
    `INSERT INTO activities (id,client_id,user_id,opportunity_id,type,subject,notes,duration_min,outcome,occurred_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [id, client_id, req.user.id, opportunity_id, type, subject, notes, duration_min, outcome, occurred_at || new Date()]
  );
  res.status(201).json({ activity: rows[0] });
});

module.exports = router;

// ────────────────────────────────────────────────────────────
// src/routes/notifications.js
const routerN = express.Router();
routerN.use(requireAuth);

routerN.get('/', async (req, res) => {
  const { rows } = await query(
    `SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50`,
    [req.user.id]
  );
  const unread = rows.filter(r => !r.is_read).length;
  res.json({ notifications: rows, unread });
});

routerN.patch('/:id/read', async (req, res) => {
  await query(`UPDATE notifications SET is_read=true WHERE id=$1 AND user_id=$2`, [req.params.id, req.user.id]);
  res.json({ ok: true });
});

routerN.patch('/read-all', async (req, res) => {
  await query(`UPDATE notifications SET is_read=true WHERE user_id=$1`, [req.user.id]);
  res.json({ ok: true });
});

module.exports.notificationsRouter = routerN;
