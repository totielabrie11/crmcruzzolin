// backend/src/middleware/auth.js  — VERSIÓN ACTUALIZADA
const jwt   = require('jsonwebtoken');
const { query } = require('../db/pool');

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Token requerido' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const { rows } = await query(
      `SELECT id, username, email, full_name, role, status, is_active,
              supervisor_id, avatar_url, last_login
       FROM users WHERE id = $1`,
      [payload.userId]
    );
    const user = rows[0];
    if (!user)               return res.status(401).json({ error: 'Usuario no encontrado' });
    if (!user.is_active)     return res.status(401).json({ error: 'Cuenta inactiva' });
    if (user.status === 'blocked')  return res.status(403).json({ error: 'blocked' });
    if (user.status === 'pending')  return res.status(403).json({ error: 'pending' });
    if (user.status === 'rejected') return res.status(403).json({ error: 'rejected' });

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

// ── Guardas de rol ─────────────────────────────────────────
const ROLE_HIERARCHY = { admin: 4, manager: 3, seller: 2, viewer: 1 };

const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role))
    return res.status(403).json({ error: `Acceso restringido. Rol requerido: ${roles.join(' o ')}` });
  next();
};

const requireMinRole = (minRole) => (req, res, next) => {
  const userLevel = ROLE_HIERARCHY[req.user?.role] || 0;
  const minLevel  = ROLE_HIERARCHY[minRole] || 99;
  if (userLevel < minLevel)
    return res.status(403).json({ error: 'Sin permisos suficientes' });
  next();
};

const requireAdmin      = requireRole('admin');
const requireManager    = requireMinRole('manager');
const requireSupervisor = requireMinRole('manager'); // alias compatibilidad

module.exports = { requireAuth, requireRole, requireMinRole, requireAdmin, requireManager, requireSupervisor };
