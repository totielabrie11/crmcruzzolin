// src/routes/auth.js
const express = require('express');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../db/pool');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

const signToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password)
    return res.status(400).json({ error: 'Email y contraseña requeridos' });

  const { rows } = await query(
    'SELECT * FROM users WHERE email = $1 AND is_active = true',
    [email.toLowerCase().trim()]
  );
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash)))
    return res.status(401).json({ error: 'Credenciales inválidas' });

  const token = signToken(user.id);
  const { password_hash, ...safe } = user;
  res.json({ token, user: safe });
});

// POST /api/auth/register (solo admins crean usuarios)
router.post('/register', requireAuth, requireAdmin, async (req, res) => {
  const { username, email, password, full_name, role = 'vendedor', phone, supervisor_id } = req.body ?? {};
  if (!username || !email || !password || !full_name)
    return res.status(400).json({ error: 'Campos requeridos: username, email, password, full_name' });
  if (password.length < 8)
    return res.status(400).json({ error: 'Contraseña mínimo 8 caracteres' });

  try {
    const hash = await bcrypt.hash(password, 12);
    const { rows } = await query(
      `INSERT INTO users (id, username, email, password_hash, full_name, role, phone, supervisor_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, username, email, full_name, role, phone, created_at`,
      [uuidv4(), username.trim(), email.toLowerCase().trim(), hash, full_name.trim(), role, phone, supervisor_id || null]
    );
    res.status(201).json({ user: rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Username o email ya existe' });
    throw err;
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// PUT /api/auth/change-password
router.put('/change-password', requireAuth, async (req, res) => {
  const { current_password, new_password } = req.body ?? {};
  if (!current_password || !new_password)
    return res.status(400).json({ error: 'current_password y new_password requeridos' });
  if (new_password.length < 8)
    return res.status(400).json({ error: 'Nueva contraseña mínimo 8 caracteres' });

  const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  if (!(await bcrypt.compare(current_password, rows[0].password_hash)))
    return res.status(401).json({ error: 'Contraseña actual incorrecta' });

  const hash = await bcrypt.hash(new_password, 12);
  await query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, req.user.id]);
  res.json({ message: 'Contraseña actualizada' });
});

// GET /api/auth/users  (admin/supervisor)
router.get('/users', requireAuth, async (req, res) => {
  let q = 'SELECT id, username, email, full_name, role, phone, is_active, supervisor_id, avatar_url, created_at FROM users';
  const params = [];
  if (req.user.role === 'supervisor') {
    q += ' WHERE supervisor_id = $1 OR id = $1';
    params.push(req.user.id);
  }
  q += ' ORDER BY full_name ASC';
  const { rows } = await query(q, params);
  res.json({ users: rows });
});

// PUT /api/auth/users/:id  (admin)
router.put('/users/:id', requireAuth, requireAdmin, async (req, res) => {
  const { full_name, role, phone, is_active, supervisor_id } = req.body ?? {};
  const { rows } = await query(
    `UPDATE users SET full_name=$1, role=$2, phone=$3, is_active=$4, supervisor_id=$5
     WHERE id=$6 RETURNING id, username, email, full_name, role, phone, is_active`,
    [full_name, role, phone, is_active, supervisor_id || null, req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Usuario no encontrado' });
  res.json({ user: rows[0] });
});

module.exports = router;
