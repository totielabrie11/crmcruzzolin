// backend/src/routes/authGoogle.js
// Reemplaza src/routes/auth.js — mantiene login clásico + agrega Google OAuth
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const jwt      = require('jsonwebtoken');
const { query } = require('../db/pool');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// ── Helpers ───────────────────────────────────────────────
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim().toLowerCase());

const signToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

async function logAudit({ user_id, actor_id, action, details = {}, ip_address }) {
  try {
    await query(
      `INSERT INTO audit_log (id, user_id, actor_id, action, details, ip_address)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [uuidv4(), user_id, actor_id || user_id, action, JSON.stringify(details), ip_address]
    );
  } catch (_) {}
}

// ── POST /api/auth/google ─────────────────────────────────
// Recibe el token de Google desde el frontend y crea/actualiza el usuario
router.post('/google', async (req, res) => {
  const { credential } = req.body ?? {};
  if (!credential) return res.status(400).json({ error: 'Google credential requerido' });

  try {
    // Verificar token con Google
    const googleRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${credential}`
    );
    const googleData = await googleRes.json();

    if (googleData.error || googleData.aud !== process.env.GOOGLE_CLIENT_ID) {
      return res.status(401).json({ error: 'Token de Google inválido' });
    }

    const { sub: google_id, email, name: full_name, picture: avatar_url } = googleData;
    const emailLower = email.toLowerCase();
    const isPreapprovedAdmin = ADMIN_EMAILS.includes(emailLower);

    // Buscar usuario existente
    const { rows: existing } = await query(
      `SELECT * FROM users WHERE email = $1 OR google_id = $2`,
      [emailLower, google_id]
    );

    let user = existing[0];

    if (!user) {
      // Crear usuario nuevo
      const id       = uuidv4();
      const role     = isPreapprovedAdmin ? 'admin' : 'seller';
      const status   = isPreapprovedAdmin ? 'active' : 'pending';
      const username = emailLower.split('@')[0].replace(/[^a-z0-9]/g, '') + '_' + id.slice(0,4);

      const { rows } = await query(
        `INSERT INTO users
           (id, username, email, password_hash, full_name, role, status, google_id, avatar_url,
            approved_at, approved_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING *`,
        [
          id, username, emailLower, 'google_oauth', full_name, role, status,
          google_id, avatar_url,
          isPreapprovedAdmin ? new Date() : null,
          isPreapprovedAdmin ? id : null,
        ]
      );
      user = rows[0];
      await logAudit({ user_id: id, action: 'user_created', details: { email, method: 'google', role, status }, ip_address: req.ip });

    } else {
      // Actualizar datos de Google si cambiaron
      const updates = [];
      const params  = [];
      let p = 1;

      if (!user.google_id) { updates.push(`google_id=$${p++}`); params.push(google_id); }
      if (avatar_url && user.avatar_url !== avatar_url) { updates.push(`avatar_url=$${p++}`); params.push(avatar_url); }
      if (full_name && user.full_name !== full_name) { updates.push(`full_name=$${p++}`); params.push(full_name); }

      // Auto-promover a admin si es email preaprobado
      if (isPreapprovedAdmin && user.role !== 'admin') {
        updates.push(`role='admin'`, `status='active'`, `approved_at=NOW()`);
      }

      updates.push(`last_login=NOW()`);
      params.push(user.id);

      const { rows } = await query(
        `UPDATE users SET ${updates.join(', ')} WHERE id=$${p} RETURNING *`,
        params
      );
      user = rows[0];
    }

    // Verificar estado
    if (user.status === 'blocked') {
      await logAudit({ user_id: user.id, action: 'login_blocked', ip_address: req.ip });
      return res.status(403).json({ error: 'blocked', message: 'Tu cuenta está bloqueada. Contactá al administrador.' });
    }
    if (user.status === 'rejected') {
      return res.status(403).json({ error: 'rejected', message: 'Tu solicitud de acceso fue rechazada.' });
    }
    if (user.status === 'pending') {
      await logAudit({ user_id: user.id, action: 'login_pending', ip_address: req.ip });
      return res.status(202).json({ error: 'pending', message: 'Tu cuenta está pendiente de aprobación.' });
    }

    // Login exitoso
    await query(`UPDATE users SET last_login=NOW() WHERE id=$1`, [user.id]);
    await logAudit({ user_id: user.id, action: 'login_success', details: { method: 'google' }, ip_address: req.ip });

    const token = signToken(user.id);
    const { password_hash, ...safe } = user;
    res.json({ token, user: safe });

  } catch (err) {
    console.error('Google auth error:', err);
    res.status(500).json({ error: 'Error en autenticación con Google' });
  }
});

// ── GET /api/auth/users/pending  (admin) ─────────────────
router.get('/users/pending', requireAuth, requireAdmin, async (req, res) => {
  const { rows } = await query(
    `SELECT id, full_name, email, role, status, avatar_url, created_at, last_login
     FROM users WHERE status='pending' ORDER BY created_at DESC`
  );
  res.json({ users: rows });
});

// ── GET /api/auth/users/all  (admin) ─────────────────────
router.get('/users/all', requireAuth, requireAdmin, async (req, res) => {
  const { rows } = await query(
    `SELECT id, full_name, email, role, status, avatar_url, last_login, created_at,
            approved_at, is_active
     FROM users ORDER BY created_at DESC`
  );
  res.json({ users: rows });
});

// ── PATCH /api/auth/users/:id/approve  (admin) ────────────
router.patch('/users/:id/approve', requireAuth, requireAdmin, async (req, res) => {
  const { role = 'seller' } = req.body ?? {};
  const { rows } = await query(
    `UPDATE users SET status='active', role=$1, approved_by=$2, approved_at=NOW(), is_active=true
     WHERE id=$3 RETURNING id, full_name, email, role, status`,
    [role, req.user.id, req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Usuario no encontrado' });
  await logAudit({ user_id: req.params.id, actor_id: req.user.id, action: 'user_approved', details: { role } });
  res.json({ user: rows[0] });
});

// ── PATCH /api/auth/users/:id/reject  (admin) ─────────────
router.patch('/users/:id/reject', requireAuth, requireAdmin, async (req, res) => {
  const { rows } = await query(
    `UPDATE users SET status='rejected', is_active=false WHERE id=$1 RETURNING id, email, status`,
    [req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Usuario no encontrado' });
  await logAudit({ user_id: req.params.id, actor_id: req.user.id, action: 'user_rejected' });
  res.json({ user: rows[0] });
});

// ── PATCH /api/auth/users/:id/block  (admin) ──────────────
router.patch('/users/:id/block', requireAuth, requireAdmin, async (req, res) => {
  const { rows } = await query(
    `UPDATE users SET status='blocked', is_active=false WHERE id=$1 RETURNING id, email, status`,
    [req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Usuario no encontrado' });
  await logAudit({ user_id: req.params.id, actor_id: req.user.id, action: 'user_blocked' });
  res.json({ user: rows[0] });
});

// ── PATCH /api/auth/users/:id/role  (admin) ───────────────
router.patch('/users/:id/role', requireAuth, requireAdmin, async (req, res) => {
  const { role } = req.body ?? {};
  const validRoles = ['admin','manager','seller','viewer'];
  if (!validRoles.includes(role)) return res.status(400).json({ error: `Rol inválido. Opciones: ${validRoles.join(', ')}` });
  const { rows } = await query(
    `UPDATE users SET role=$1 WHERE id=$2 RETURNING id, email, role`,
    [role, req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Usuario no encontrado' });
  await logAudit({ user_id: req.params.id, actor_id: req.user.id, action: 'role_changed', details: { new_role: role } });
  res.json({ user: rows[0] });
});

// ── GET /api/auth/me ───────────────────────────────────────
router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

// ── GET /api/auth/audit  (admin) ──────────────────────────
router.get('/audit', requireAuth, requireAdmin, async (req, res) => {
  const { rows } = await query(
    `SELECT a.*, u.full_name as user_name, u.email as user_email,
            act.full_name as actor_name
     FROM audit_log a
     LEFT JOIN users u   ON u.id   = a.user_id
     LEFT JOIN users act ON act.id = a.actor_id
     ORDER BY a.created_at DESC LIMIT 100`
  );
  res.json({ logs: rows });
});

module.exports = router;
