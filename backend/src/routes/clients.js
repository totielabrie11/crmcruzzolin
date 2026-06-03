// src/routes/clients.js
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, withTransaction } = require('../db/pool');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

// ── GET /api/clients ─────────────────────────────────────
router.get('/', async (req, res) => {
  const {
    search, status, provincia, ciudad, categoria,
    assigned_to, potencial, page = 1, limit = 25, sort = 'updated_at', order = 'DESC'
  } = req.query;

  const conditions = ['c.is_active = true'];
  const params = [];
  let p = 1;

  // Scope por rol
  if (req.user.role === 'vendedor') {
    conditions.push(`c.assigned_to = $${p++}`);
    params.push(req.user.id);
  }

  if (search) {
    conditions.push(`(c.razon_social ILIKE $${p} OR c.nombre_comercial ILIKE $${p} OR c.cuit ILIKE $${p} OR c.contacto_email ILIKE $${p})`);
    params.push(`%${search}%`); p++;
  }
  if (status)      { conditions.push(`c.status = $${p++}`);      params.push(status); }
  if (provincia)   { conditions.push(`c.provincia ILIKE $${p++}`); params.push(`%${provincia}%`); }
  if (ciudad)      { conditions.push(`c.ciudad ILIKE $${p++}`);    params.push(`%${ciudad}%`); }
  if (categoria)   { conditions.push(`c.categoria = $${p++}`);    params.push(categoria); }
  if (assigned_to) { conditions.push(`c.assigned_to = $${p++}`); params.push(assigned_to); }
  if (potencial)   { conditions.push(`c.potencial_compra = $${p++}`); params.push(potencial); }

  const where = 'WHERE ' + conditions.join(' AND ');
  const allowedSort = ['updated_at','created_at','razon_social','last_visit_at','last_activity_at'];
  const sortCol = allowedSort.includes(sort) ? sort : 'updated_at';
  const offset  = (parseInt(page) - 1) * parseInt(limit);

  const [{ rows: countRows }, { rows }] = await Promise.all([
    query(`SELECT COUNT(*) FROM clients c ${where}`, params),
    query(
      `SELECT c.*, u.full_name AS assigned_name
       FROM clients c
       LEFT JOIN users u ON u.id = c.assigned_to
       ${where}
       ORDER BY c.${sortCol} ${order === 'ASC' ? 'ASC' : 'DESC'}
       LIMIT $${p} OFFSET $${p+1}`,
      [...params, parseInt(limit), offset]
    )
  ]);

  res.json({
    data: rows,
    pagination: {
      total: parseInt(countRows[0].count),
      page: parseInt(page),
      limit: parseInt(limit),
      pages: Math.ceil(countRows[0].count / parseInt(limit))
    }
  });
});

// ── GET /api/clients/:id ─────────────────────────────────
router.get('/:id', async (req, res) => {
  const { rows } = await query(
    `SELECT c.*, u.full_name AS assigned_name, u2.full_name AS created_by_name
     FROM clients c
     LEFT JOIN users u  ON u.id  = c.assigned_to
     LEFT JOIN users u2 ON u2.id = c.created_by
     WHERE c.id = $1 AND c.is_active = true`,
    [req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Cliente no encontrado' });
  res.json({ client: rows[0] });
});

// ── POST /api/clients ────────────────────────────────────
router.post('/', async (req, res) => {
  const {
    razon_social, nombre_comercial, cuit, rubro, company_size, website,
    pais, provincia, ciudad, direccion, codigo_postal, lat, lng,
    contacto_nombre, contacto_cargo, contacto_telefono, contacto_whatsapp, contacto_email,
    status, categoria, potencial_compra, facturacion_estimada, moneda, observaciones,
    assigned_to, tags, custom_fields
  } = req.body ?? {};

  if (!razon_social) return res.status(400).json({ error: 'razon_social es requerido' });

  const id = uuidv4();
  const { rows } = await query(
    `INSERT INTO clients (
      id, razon_social, nombre_comercial, cuit, rubro, company_size, website,
      pais, provincia, ciudad, direccion, codigo_postal, lat, lng,
      contacto_nombre, contacto_cargo, contacto_telefono, contacto_whatsapp, contacto_email,
      status, categoria, potencial_compra, facturacion_estimada, moneda, observaciones,
      assigned_to, created_by, tags, custom_fields
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29)
    RETURNING *`,
    [
      id, razon_social, nombre_comercial, cuit, rubro, company_size, website,
      pais || 'Argentina', provincia, ciudad, direccion, codigo_postal, lat, lng,
      contacto_nombre, contacto_cargo, contacto_telefono, contacto_whatsapp, contacto_email,
      status || 'prospecto', categoria, potencial_compra, facturacion_estimada, moneda || 'ARS', observaciones,
      assigned_to || req.user.id, req.user.id,
      tags ? `{${tags.join(',')}}` : '{}',
      custom_fields ? JSON.stringify(custom_fields) : '{}'
    ]
  );
  res.status(201).json({ client: rows[0] });
});

// ── PUT /api/clients/:id ─────────────────────────────────
router.put('/:id', async (req, res) => {
  const fields = [
    'razon_social','nombre_comercial','cuit','rubro','company_size','website',
    'pais','provincia','ciudad','direccion','codigo_postal','lat','lng',
    'contacto_nombre','contacto_cargo','contacto_telefono','contacto_whatsapp','contacto_email',
    'status','categoria','potencial_compra','facturacion_estimada','moneda','observaciones',
    'assigned_to','tags','custom_fields'
  ];
  const updates = [];
  const params  = [];
  let p = 1;
  fields.forEach(f => {
    if (req.body[f] !== undefined) {
      updates.push(`${f} = $${p++}`);
      params.push(req.body[f]);
    }
  });
  if (!updates.length) return res.status(400).json({ error: 'Sin campos para actualizar' });
  params.push(req.params.id);
  const { rows } = await query(
    `UPDATE clients SET ${updates.join(', ')} WHERE id = $${p} AND is_active = true RETURNING *`,
    params
  );
  if (!rows.length) return res.status(404).json({ error: 'Cliente no encontrado' });
  res.json({ client: rows[0] });
});

// ── DELETE /api/clients/:id (soft delete) ────────────────
router.delete('/:id', requireAdmin, async (req, res) => {
  const { rows } = await query(
    'UPDATE clients SET is_active = false WHERE id = $1 RETURNING id',
    [req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Cliente no encontrado' });
  res.json({ message: 'Cliente eliminado' });
});

// ── GET /api/clients/:id/timeline ────────────────────────
router.get('/:id/timeline', async (req, res) => {
  const { rows: visits } = await query(
    `SELECT 'visit' as type, id, visited_at as occurred_at, result, observations, user_id FROM visits WHERE client_id = $1`,
    [req.params.id]
  );
  const { rows: activities } = await query(
    `SELECT 'activity' as type, id, occurred_at, type as activity_type, subject, notes, user_id FROM activities WHERE client_id = $1`,
    [req.params.id]
  );
  const { rows: tasks } = await query(
    `SELECT 'task' as type, id, created_at as occurred_at, title, status, due_date, action_type FROM tasks WHERE client_id = $1`,
    [req.params.id]
  );
  const timeline = [...visits, ...activities, ...tasks].sort(
    (a, b) => new Date(b.occurred_at) - new Date(a.occurred_at)
  );
  res.json({ timeline });
});

// ── GET /api/clients/stats/alerts ────────────────────────
router.get('/stats/alerts', async (req, res) => {
  const scope = req.user.role === 'vendedor' ? `AND c.assigned_to = '${req.user.id}'` : '';

  const { rows } = await query(`
    SELECT
      c.id, c.razon_social, c.nombre_comercial, c.status, c.provincia, c.ciudad,
      c.last_visit_at, c.last_activity_at, c.assigned_to, u.full_name as assigned_name,
      CASE
        WHEN c.last_visit_at IS NULL THEN 'nunca_visitado'
        ELSE 'sin_seguimiento'
      END AS alert_type,
      CASE
        WHEN c.last_visit_at IS NULL THEN
          EXTRACT(DAY FROM NOW() - c.created_at)::INT
        ELSE
          EXTRACT(DAY FROM NOW() - GREATEST(c.last_visit_at, COALESCE(c.last_activity_at, c.last_visit_at)))::INT
      END AS days_since,
      CASE
        WHEN c.last_visit_at IS NULL THEN
          CASE
            WHEN EXTRACT(DAY FROM NOW() - c.created_at) >= 30 THEN 'rojo'
            WHEN EXTRACT(DAY FROM NOW() - c.created_at) >= 15 THEN 'amarillo'
            ELSE 'azul'
          END
        ELSE
          CASE
            WHEN EXTRACT(DAY FROM NOW() - GREATEST(c.last_visit_at, COALESCE(c.last_activity_at, c.last_visit_at))) >= 30 THEN 'rojo'
            WHEN EXTRACT(DAY FROM NOW() - GREATEST(c.last_visit_at, COALESCE(c.last_activity_at, c.last_visit_at))) >= 15 THEN 'amarillo'
            WHEN EXTRACT(DAY FROM NOW() - GREATEST(c.last_visit_at, COALESCE(c.last_activity_at, c.last_visit_at))) >= 7  THEN 'azul'
            ELSE NULL
          END
      END AS alert_level
    FROM clients c
    LEFT JOIN users u ON u.id = c.assigned_to
    WHERE c.is_active = true
      ${scope}
      AND c.status NOT IN ('cliente_inactivo','perdido')
      AND (
        c.last_visit_at IS NULL AND EXTRACT(DAY FROM NOW() - c.created_at) >= 7
        OR
        c.last_visit_at IS NOT NULL AND
          EXTRACT(DAY FROM NOW() - GREATEST(c.last_visit_at, COALESCE(c.last_activity_at, c.last_visit_at))) >= 7
      )
    ORDER BY days_since DESC
  `);

  res.json({ alerts: rows.filter(r => r.alert_level !== null) });
});

module.exports = router;
