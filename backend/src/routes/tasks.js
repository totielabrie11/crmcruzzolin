// src/routes/tasks.js
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../db/pool');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const { status, assigned_to, client_id, overdue } = req.query;
  const conds = []; const params = []; let p = 1;
  if (req.user.role === 'vendedor') { conds.push(`t.assigned_to = $${p++}`); params.push(req.user.id); }
  if (status)      { conds.push(`t.status = $${p++}`);       params.push(status); }
  if (assigned_to) { conds.push(`t.assigned_to = $${p++}`);  params.push(assigned_to); }
  if (client_id)   { conds.push(`t.client_id = $${p++}`);    params.push(client_id); }
  if (overdue === 'true') { conds.push(`t.due_date < NOW() AND t.status NOT IN ('completada','cancelada')`); }
  const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
  const { rows } = await query(
    `SELECT t.*, c.razon_social, c.nombre_comercial, u.full_name AS assigned_name
     FROM tasks t
     LEFT JOIN clients c ON c.id = t.client_id
     JOIN users u ON u.id = t.assigned_to
     ${where} ORDER BY
       CASE t.priority WHEN 'urgente' THEN 1 WHEN 'alta' THEN 2 WHEN 'media' THEN 3 ELSE 4 END,
       t.due_date ASC NULLS LAST`,
    params
  );
  res.json({ tasks: rows });
});

router.post('/', async (req, res) => {
  const { client_id, visit_id, opportunity_id, assigned_to, title, description, action_type, priority, due_date } = req.body ?? {};
  if (!title) return res.status(400).json({ error: 'title es requerido' });
  const id = uuidv4();
  const { rows } = await query(
    `INSERT INTO tasks (id,client_id,visit_id,opportunity_id,assigned_to,created_by,title,description,action_type,priority,due_date)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [id, client_id, visit_id, opportunity_id, assigned_to || req.user.id, req.user.id, title, description, action_type, priority || 'media', due_date]
  );
  res.status(201).json({ task: rows[0] });
});

router.patch('/:id/status', async (req, res) => {
  const { status, notes } = req.body ?? {};
  const completed_at = status === 'completada' ? new Date() : null;
  const { rows } = await query(
    `UPDATE tasks SET status=$1, notes=$2, completed_at=$3 WHERE id=$4 RETURNING *`,
    [status, notes, completed_at, req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Tarea no encontrada' });
  res.json({ task: rows[0] });
});

router.put('/:id', async (req, res) => {
  const { title, description, action_type, priority, due_date, assigned_to, status, notes } = req.body ?? {};
  const { rows } = await query(
    `UPDATE tasks SET title=$1,description=$2,action_type=$3,priority=$4,due_date=$5,assigned_to=$6,status=$7,notes=$8
     WHERE id=$9 RETURNING *`,
    [title, description, action_type, priority, due_date, assigned_to, status, notes, req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Tarea no encontrada' });
  res.json({ task: rows[0] });
});

router.delete('/:id', async (req, res) => {
  await query('UPDATE tasks SET status=$1 WHERE id=$2', ['cancelada', req.params.id]);
  res.json({ message: 'Tarea cancelada' });
});

module.exports = router;
