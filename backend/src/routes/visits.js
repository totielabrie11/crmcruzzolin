// src/routes/visits.js
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../db/pool');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const { client_id, user_id, from, to, page = 1, limit = 20 } = req.query;
  const conds = []; const params = []; let p = 1;
  if (req.user.role === 'vendedor') { conds.push(`v.user_id = $${p++}`); params.push(req.user.id); }
  if (client_id) { conds.push(`v.client_id = $${p++}`); params.push(client_id); }
  if (user_id)   { conds.push(`v.user_id = $${p++}`);   params.push(user_id); }
  if (from)      { conds.push(`v.visited_at >= $${p++}`); params.push(from); }
  if (to)        { conds.push(`v.visited_at <= $${p++}`); params.push(to); }
  const where  = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const { rows } = await query(
    `SELECT v.*, c.razon_social, c.nombre_comercial, u.full_name as user_name
     FROM visits v JOIN clients c ON c.id=v.client_id JOIN users u ON u.id=v.user_id
     ${where} ORDER BY v.visited_at DESC LIMIT $${p} OFFSET $${p+1}`,
    [...params, parseInt(limit), offset]
  );
  res.json({ visits: rows });
});

router.post('/', async (req, res) => {
  const { client_id, visited_at, duration_min, result, observations, next_action, lat, lng, address_checkin, photos } = req.body ?? {};
  if (!client_id) return res.status(400).json({ error: 'client_id requerido' });
  const id = uuidv4();
  const { rows } = await query(
    `INSERT INTO visits (id,client_id,user_id,visited_at,duration_min,result,observations,next_action,lat,lng,address_checkin,photos)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [id, client_id, req.user.id, visited_at || new Date(), duration_min, result, observations, next_action, lat, lng, address_checkin, photos ? `{${photos.join(',')}}` : '{}']
  );
  // Log actividad
  await query(
    `INSERT INTO activities (id,client_id,user_id,visit_id,type,subject,notes,occurred_at)
     VALUES ($1,$2,$3,$4,'visita',$5,$6,NOW())`,
    [uuidv4(), client_id, req.user.id, id, 'Visita registrada', observations]
  );
  res.status(201).json({ visit: rows[0] });
});

router.get('/:id', async (req, res) => {
  const { rows } = await query(
    `SELECT v.*,c.razon_social,c.nombre_comercial,u.full_name as user_name FROM visits v
     JOIN clients c ON c.id=v.client_id JOIN users u ON u.id=v.user_id WHERE v.id=$1`,
    [req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Visita no encontrada' });
  res.json({ visit: rows[0] });
});

router.put('/:id', async (req, res) => {
  const { result, observations, next_action, duration_min } = req.body ?? {};
  const { rows } = await query(
    `UPDATE visits SET result=$1,observations=$2,next_action=$3,duration_min=$4
     WHERE id=$5 AND user_id=$6 RETURNING *`,
    [result, observations, next_action, duration_min, req.params.id, req.user.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Visita no encontrada' });
  res.json({ visit: rows[0] });
});

module.exports = router;
