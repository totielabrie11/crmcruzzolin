// src/services/alertsCron.js
const cron = require('node-cron');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../db/pool');

async function generateAlerts() {
  console.log('[Cron] Generando alertas de clientes...');

  // Limpiar alertas viejas no leídas
  await query(`DELETE FROM alerts WHERE triggered_at < NOW() - INTERVAL '7 days'`);

  // 1. Clientes NUNCA visitados con 7+ días desde creación
  const { rows: neverVisited } = await query(`
    SELECT c.id AS client_id, c.assigned_to AS user_id,
      EXTRACT(DAY FROM NOW() - c.created_at)::INT AS days_since
    FROM clients c
    WHERE c.is_active = true
      AND c.last_visit_at IS NULL
      AND c.status NOT IN ('cliente_inactivo','perdido')
      AND EXTRACT(DAY FROM NOW() - c.created_at) >= 7
  `);

  for (const row of neverVisited) {
    const level = row.days_since >= 30 ? 'rojo' : row.days_since >= 15 ? 'amarillo' : 'azul';
    // Evitar duplicados
    const { rows: existing } = await query(
      `SELECT id FROM alerts WHERE client_id=$1 AND type='nunca_visitado' AND dismissed=false`,
      [row.client_id]
    );
    if (!existing.length) {
      await query(
        `INSERT INTO alerts (id,client_id,user_id,type,level,days_since) VALUES ($1,$2,$3,'nunca_visitado',$4,$5)`,
        [uuidv4(), row.client_id, row.user_id, level, row.days_since]
      );
    } else {
      await query(`UPDATE alerts SET level=$1, days_since=$2, triggered_at=NOW() WHERE id=$3`, [level, row.days_since, existing[0].id]);
    }
  }

  // 2. Clientes visitados SIN seguimiento posterior 7+ días
  const { rows: noFollowup } = await query(`
    SELECT c.id AS client_id, c.assigned_to AS user_id,
      EXTRACT(DAY FROM NOW() - GREATEST(c.last_visit_at, COALESCE(c.last_activity_at, c.last_visit_at)))::INT AS days_since
    FROM clients c
    WHERE c.is_active = true
      AND c.last_visit_at IS NOT NULL
      AND c.status NOT IN ('cliente_inactivo','perdido')
      AND EXTRACT(DAY FROM NOW() - GREATEST(c.last_visit_at, COALESCE(c.last_activity_at, c.last_visit_at))) >= 7
  `);

  for (const row of noFollowup) {
    const level = row.days_since >= 30 ? 'rojo' : row.days_since >= 15 ? 'amarillo' : 'azul';
    const { rows: existing } = await query(
      `SELECT id FROM alerts WHERE client_id=$1 AND type='sin_seguimiento' AND dismissed=false`,
      [row.client_id]
    );
    if (!existing.length) {
      await query(
        `INSERT INTO alerts (id,client_id,user_id,type,level,days_since) VALUES ($1,$2,$3,'sin_seguimiento',$4,$5)`,
        [uuidv4(), row.client_id, row.user_id, level, row.days_since]
      );
    } else {
      await query(`UPDATE alerts SET level=$1, days_since=$2, triggered_at=NOW() WHERE id=$3`, [level, row.days_since, existing[0].id]);
    }
  }

  // 3. Crear notificaciones para alertas rojas nuevas
  const { rows: redAlerts } = await query(`
    SELECT a.*, c.razon_social FROM alerts a
    JOIN clients c ON c.id = a.client_id
    WHERE a.level = 'rojo' AND a.is_read = false
      AND NOT EXISTS (
        SELECT 1 FROM notifications n
        WHERE n.user_id = a.user_id AND n.link LIKE '%' || a.client_id || '%'
          AND n.created_at > NOW() - INTERVAL '1 day'
      )
  `);

  for (const alert of redAlerts) {
    await query(
      `INSERT INTO notifications (id,user_id,title,body,type,link)
       VALUES ($1,$2,$3,$4,'alerta_roja',$5)`,
      [
        uuidv4(), alert.user_id,
        `🔴 Alerta: ${alert.razon_social}`,
        alert.type === 'nunca_visitado'
          ? `${alert.days_since} días sin visita. Requiere atención urgente.`
          : `${alert.days_since} días sin seguimiento post-visita.`,
        `/clientes/${alert.client_id}`
      ]
    );
  }

  console.log(`[Cron] Alertas generadas: ${neverVisited.length} nunca visitados, ${noFollowup.length} sin seguimiento`);
}

function startCronJobs() {
  // Cada día a las 8:00 AM
  cron.schedule('0 8 * * *', generateAlerts, { timezone: 'America/Argentina/Buenos_Aires' });
  // También al iniciar
  generateAlerts().catch(console.error);
  console.log('[Cron] Jobs de alertas activados');
}

module.exports = { startCronJobs, generateAlerts };
