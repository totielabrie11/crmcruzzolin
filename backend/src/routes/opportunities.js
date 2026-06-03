// src/routes/opportunities.js
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../db/pool');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const { stage, assigned_to, client_id } = req.query;
  const conds = []; const params = []; let p = 1;
  if (req.user.role === 'vendedor') { conds.push(`o.assigned_to = $${p++}`); params.push(req.user.id); }
  if (stage)       { conds.push(`o.stage = $${p++}`);       params.push(stage); }
  if (assigned_to) { conds.push(`o.assigned_to = $${p++}`); params.push(assigned_to); }
  if (client_id)   { conds.push(`o.client_id = $${p++}`);   params.push(client_id); }
  const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
  const { rows } = await query(
    `SELECT o.*, c.razon_social, c.nombre_comercial, u.full_name AS assigned_name
     FROM opportunities o
     JOIN clients c ON c.id = o.client_id
     JOIN users   u ON u.id = o.assigned_to
     ${where} ORDER BY o.updated_at DESC`,
    params
  );
  res.json({ opportunities: rows });
});

router.post('/', async (req, res) => {
  const { client_id, title, description, stage, amount, currency, probability, expected_close_date, assigned_to } = req.body ?? {};
  if (!client_id || !title) return res.status(400).json({ error: 'client_id y title son requeridos' });
  const id = uuidv4();
  const { rows } = await query(
    `INSERT INTO opportunities (id,client_id,assigned_to,created_by,title,description,stage,amount,currency,probability,expected_close_date)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [id, client_id, assigned_to || req.user.id, req.user.id, title, description, stage || 'lead', amount, currency || 'ARS', probability || 10, expected_close_date]
  );
  res.status(201).json({ opportunity: rows[0] });
});

router.patch('/:id/stage', async (req, res) => {
  const { stage, lost_reason, actual_close_date } = req.body ?? {};
  const { rows } = await query(
    `UPDATE opportunities SET stage=$1, lost_reason=$2, actual_close_date=$3
     WHERE id=$4 RETURNING *`,
    [stage, lost_reason, actual_close_date, req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Oportunidad no encontrada' });
  res.json({ opportunity: rows[0] });
});

router.put('/:id', async (req, res) => {
  const { title, description, stage, amount, probability, expected_close_date, assigned_to, lost_reason } = req.body ?? {};
  const { rows } = await query(
    `UPDATE opportunities SET title=$1,description=$2,stage=$3,amount=$4,probability=$5,
     expected_close_date=$6,assigned_to=$7,lost_reason=$8 WHERE id=$9 RETURNING *`,
    [title, description, stage, amount, probability, expected_close_date, assigned_to, lost_reason, req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Oportunidad no encontrada' });
  res.json({ opportunity: rows[0] });
});

router.delete('/:id', async (req, res) => {
  await query('DELETE FROM opportunities WHERE id=$1', [req.params.id]);
  res.json({ message: 'Oportunidad eliminada' });
});

module.exports = router;
