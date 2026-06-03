// src/middleware/auth.js
const jwt = require('jsonwebtoken');
const { query } = require('../db/pool');

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Token requerido' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const { rows } = await query(
      'SELECT id, username, email, full_name, role, is_active, supervisor_id FROM users WHERE id = $1',
      [payload.userId]
    );
    if (!rows.length || !rows[0].is_active)
      return res.status(401).json({ error: 'Usuario no encontrado o inactivo' });
    req.user = rows[0];
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role))
    return res.status(403).json({ error: 'Sin permisos suficientes' });
  next();
};

const requireAdmin     = requireRole('admin');
const requireSupervisor = requireRole('admin', 'supervisor');

// Filtro de scope: vendedor solo ve sus propios datos, supervisor ve su equipo, admin ve todo
function scopeFilter(req) {
  if (req.user.role === 'admin') return {};
  if (req.user.role === 'supervisor') return { supervisor_id: req.user.id };
  return { assigned_to: req.user.id };
}

module.exports = { requireAuth, requireRole, requireAdmin, requireSupervisor, scopeFilter };
