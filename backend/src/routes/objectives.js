// src/routes/objectives.js
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../db/pool');
const { requireAuth, requireSupervisor } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);

// GET /api/objectives?user_id=&year=&month=
router.get('/', async (req, res) => {
  const { user_id, year, month } = req.query;
  const now = new Date();
  const y = parseInt(year)  || now.getFullYear();
  const m = parseInt(month) || now.getMonth() + 1;

  const targetUserId = req.user.role === 'vendedor' ? req.user.id : (user_id || req.user.id);

  // Objetivo base
  const { rows: objRows } = await query(
    `SELECT o.*, u.full_name FROM objectives o
     JOIN users u ON u.id = o.user_id
     WHERE o.user_id=$1 AND o.period_year=$2 AND o.period_month=$3`,
    [targetUserId, y, m]
  );

  const obj = objRows[0] || {
    user_id: targetUserId, period_year: y, period_month: m,
    target_visits: 0, target_new_clients: 0, target_opportunities: 0, target_amount: 0, target_sold: 0
  };

  // Calcular avance real
  const startDate = `${y}-${String(m).padStart(2,'0')}-01`;
  const endDate   = new Date(y, m, 0).toISOString().split('T')[0]; // último día del mes

  const [{ rows: visitRows }, { rows: clientRows }, { rows: oppRows }, { rows: amountRows }, { rows: soldRows }] = await Promise.all([
    query(`SELECT COUNT(*) FROM visits WHERE user_id=$1 AND visited_at BETWEEN $2 AND $3`, [targetUserId, startDate, endDate + ' 23:59:59']),
    query(`SELECT COUNT(*) FROM clients WHERE created_by=$1 AND created_at BETWEEN $2 AND $3`, [targetUserId, startDate, endDate + ' 23:59:59']),
    query(`SELECT COUNT(*) FROM opportunities WHERE created_by=$1 AND created_at BETWEEN $2 AND $3`, [targetUserId, startDate, endDate + ' 23:59:59']),
    query(`SELECT COALESCE(SUM(amount),0) AS total FROM opportunities WHERE assigned_to=$1 AND stage NOT IN ('cierre_perdido') AND created_at BETWEEN $2 AND $3`, [targetUserId, startDate, endDate + ' 23:59:59']),
    query(`SELECT COALESCE(SUM(amount),0) AS total FROM opportunities WHERE assigned_to=$1 AND stage='cierre_ganado' AND actual_close_date BETWEEN $2 AND $3`, [targetUserId, startDate, endDate]),
  ]);

  const actual = {
    visits:        parseInt(visitRows[0].count),
    new_clients:   parseInt(clientRows[0].count),
    opportunities: parseInt(oppRows[0].count),
    amount:        parseFloat(amountRows[0].total),
    sold:          parseFloat(soldRows[0].total),
  };

  const calcPct = (actual, target) => target > 0 ? Math.round((actual / target) * 100) : 0;

  const progress = {
    visits:        { actual: actual.visits,        target: obj.target_visits,        pct: calcPct(actual.visits, obj.target_visits) },
    new_clients:   { actual: actual.new_clients,   target: obj.target_new_clients,   pct: calcPct(actual.new_clients, obj.target_new_clients) },
    opportunities: { actual: actual.opportunities, target: obj.target_opportunities, pct: calcPct(actual.opportunities, obj.target_opportunities) },
    amount:        { actual: actual.amount,        target: obj.target_amount,        pct: calcPct(actual.amount, obj.target_amount) },
    sold:          { actual: actual.sold,          target: obj.target_sold,          pct: calcPct(actual.sold, obj.target_sold) },
  };

  // Semáforo global
  const avgPct = Object.values(progress).reduce((s, v) => s + v.pct, 0) / 5;
  const semaforo = avgPct >= 100 ? 'azul' : avgPct >= 80 ? 'verde' : avgPct >= 41 ? 'amarillo' : 'rojo';

  res.json({ objective: obj, progress, semaforo, avg_pct: Math.round(avgPct) });
});

// POST /api/objectives (admin/supervisor)
router.post('/', requireSupervisor, async (req, res) => {
  const { user_id, period_year, period_month, target_visits, target_new_clients, target_opportunities, target_amount, target_sold, notes } = req.body ?? {};
  if (!user_id || !period_year || !period_month) return res.status(400).json({ error: 'user_id, period_year, period_month requeridos' });

  const id = uuidv4();
  const { rows } = await query(
    `INSERT INTO objectives (id,user_id,created_by,period_year,period_month,target_visits,target_new_clients,target_opportunities,target_amount,target_sold,notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     ON CONFLICT (user_id,period_year,period_month) DO UPDATE SET
       target_visits=$6,target_new_clients=$7,target_opportunities=$8,target_amount=$9,target_sold=$10,notes=$11,updated_at=NOW()
     RETURNING *`,
    [id, user_id, req.user.id, period_year, period_month, target_visits || 0, target_new_clients || 0, target_opportunities || 0, target_amount || 0, target_sold || 0, notes]
  );
  res.status(201).json({ objective: rows[0] });
});

// GET /api/objectives/team  (supervisor/admin — todos los vendedores del equipo)
router.get('/team', requireSupervisor, async (req, res) => {
  const now = new Date();
  const y = parseInt(req.query.year)  || now.getFullYear();
  const m = parseInt(req.query.month) || now.getMonth() + 1;

  const { rows: users } = await query(
    `SELECT id, full_name FROM users WHERE role='vendedor' AND is_active=true ORDER BY full_name`
  );

  const results = await Promise.all(users.map(async (u) => {
    const startDate = `${y}-${String(m).padStart(2,'0')}-01`;
    const endDate   = new Date(y, m, 0).toISOString().split('T')[0];
    const [{ rows: objRows }, { rows: visitRows }] = await Promise.all([
      query(`SELECT * FROM objectives WHERE user_id=$1 AND period_year=$2 AND period_month=$3`, [u.id, y, m]),
      query(`SELECT COUNT(*) FROM visits WHERE user_id=$1 AND visited_at BETWEEN $2 AND $3`, [u.id, startDate, endDate + ' 23:59:59']),
    ]);
    const obj = objRows[0] || {};
    const visits = parseInt(visitRows[0].count);
    const pct = obj.target_visits > 0 ? Math.round((visits / obj.target_visits) * 100) : 0;
    return { user: u, objective: obj, actual_visits: visits, visits_pct: pct };
  }));

  res.json({ team: results });
});

module.exports = router;
