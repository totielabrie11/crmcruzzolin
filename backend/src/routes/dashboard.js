// src/routes/dashboard.js
const express = require('express');
const { query } = require('../db/pool');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);

router.get('/stats', async (req, res) => {
  const uid   = req.user.id;
  const role  = req.user.role;
  const scope = role === 'vendedor' ? `AND assigned_to='${uid}'` : '';
  const scopeCreated = role === 'vendedor' ? `AND created_by='${uid}'` : '';
  const scopeVisit   = role === 'vendedor' ? `AND user_id='${uid}'` : '';

  const now = new Date();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-01`;

  const [
    { rows: [clients] },
    { rows: [prospectos] },
    { rows: [visitsMonth] },
    { rows: [openOpps] },
    { rows: [pendingTasks] },
    { rows: [alertsCount] },
    { rows: visitsByDay },
    { rows: oppsByStage },
  ] = await Promise.all([
    query(`SELECT COUNT(*) FROM clients WHERE is_active=true ${scope}`),
    query(`SELECT COUNT(*) FROM clients WHERE status='prospecto' AND is_active=true ${scope}`),
    query(`SELECT COUNT(*) FROM visits WHERE visited_at >= $1 ${scopeVisit}`, [monthStart]),
    query(`SELECT COUNT(*), COALESCE(SUM(amount),0) AS pipeline FROM opportunities WHERE stage NOT IN ('cierre_ganado','cierre_perdido') ${scope.replace('assigned_to','assigned_to')}`),
    query(`SELECT COUNT(*) FROM tasks WHERE status='pendiente' AND (due_date IS NULL OR due_date >= NOW()) ${role==='vendedor'?`AND assigned_to='${uid}'`:''}`),
    query(`SELECT COUNT(*) FROM clients WHERE is_active=true AND status NOT IN ('cliente_inactivo','perdido')
           AND (last_visit_at IS NULL AND EXTRACT(DAY FROM NOW()-created_at)>=7
                OR last_visit_at IS NOT NULL AND EXTRACT(DAY FROM NOW()-GREATEST(last_visit_at,COALESCE(last_activity_at,last_visit_at)))>=7)
           ${scope}`),
    query(`SELECT DATE(visited_at) AS day, COUNT(*) AS count
           FROM visits WHERE visited_at >= NOW()-INTERVAL '30 days' ${scopeVisit}
           GROUP BY day ORDER BY day ASC`),
    query(`SELECT stage, COUNT(*), COALESCE(SUM(amount),0) AS amount
           FROM opportunities WHERE stage NOT IN ('cierre_ganado','cierre_perdido') ${scope.replace('assigned_to','assigned_to')}
           GROUP BY stage`),
  ]);

  res.json({
    totals: {
      clients:       parseInt(clients.count),
      prospectos:    parseInt(prospectos.count),
      visits_month:  parseInt(visitsMonth.count),
      open_opps:     parseInt(openOpps.count),
      pipeline:      parseFloat(openOpps.pipeline),
      pending_tasks: parseInt(pendingTasks.count),
      alerts:        parseInt(alertsCount.count),
    },
    charts: {
      visits_by_day: visitsByDay,
      opps_by_stage: oppsByStage,
    }
  });
});

// GET /api/dashboard/reports
router.get('/reports', async (req, res) => {
  const { type, from, to, user_id } = req.query;
  const uid = req.user.role === 'vendedor' ? req.user.id : (user_id || null);
  const scopeV = uid ? `AND v.user_id='${uid}'` : '';
  const scopeC = uid ? `AND c.assigned_to='${uid}'` : '';

  const dateFrom = from || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
  const dateTo   = to   || new Date().toISOString().split('T')[0];

  if (type === 'visits') {
    const { rows } = await query(
      `SELECT v.*, c.razon_social, u.full_name AS user_name
       FROM visits v JOIN clients c ON c.id=v.client_id JOIN users u ON u.id=v.user_id
       WHERE v.visited_at BETWEEN $1 AND $2 ${scopeV} ORDER BY v.visited_at DESC`,
      [dateFrom, dateTo + ' 23:59:59']
    );
    return res.json({ report: rows });
  }

  if (type === 'productivity') {
    const { rows } = await query(
      `SELECT u.full_name, u.id,
         COUNT(DISTINCT v.id) AS visits,
         COUNT(DISTINCT c.id) FILTER (WHERE c.created_at BETWEEN $1 AND $2) AS new_clients,
         COUNT(DISTINCT o.id) FILTER (WHERE o.stage='cierre_ganado') AS won_opps,
         COALESCE(SUM(o.amount) FILTER (WHERE o.stage='cierre_ganado'),0) AS sold
       FROM users u
       LEFT JOIN visits v ON v.user_id=u.id AND v.visited_at BETWEEN $1 AND $2
       LEFT JOIN clients c ON c.created_by=u.id
       LEFT JOIN opportunities o ON o.assigned_to=u.id AND o.actual_close_date BETWEEN $1 AND $2
       WHERE u.role='vendedor' AND u.is_active=true
       GROUP BY u.id ORDER BY visits DESC`,
      [dateFrom, dateTo + ' 23:59:59']
    );
    return res.json({ report: rows });
  }

  if (type === 'funnel') {
    const { rows } = await query(
      `SELECT stage, COUNT(*) AS count, COALESCE(SUM(amount),0) AS amount
       FROM opportunities
       WHERE created_at BETWEEN $1 AND $2
       GROUP BY stage ORDER BY
         ARRAY_POSITION(ARRAY['lead','calificado','visita','cotizacion','negociacion','cierre_ganado','cierre_perdido'], stage)`,
      [dateFrom, dateTo + ' 23:59:59']
    );
    return res.json({ report: rows });
  }

  if (type === 'clients_status') {
    const { rows } = await query(
      `SELECT status, COUNT(*) FROM clients WHERE is_active=true ${scopeC} GROUP BY status`
    );
    return res.json({ report: rows });
  }

  res.status(400).json({ error: 'type inválido. Opciones: visits, productivity, funnel, clients_status' });
});

module.exports = router;
