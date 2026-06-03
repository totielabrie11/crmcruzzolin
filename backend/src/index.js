// src/index.js
require('dotenv').config();
const express     = require('express');
const cors        = require('cors');
const helmet      = require('helmet');
const morgan      = require('morgan');
const rateLimit   = require('express-rate-limit');

const authRouter         = require('./routes/auth');
const clientsRouter      = require('./routes/clients');
const visitsRouter       = require('./routes/visits');
const opportunitiesRouter= require('./routes/opportunities');
const tasksRouter        = require('./routes/tasks');
const objectivesRouter   = require('./routes/objectives');
const dashboardRouter    = require('./routes/dashboard');
const activitiesRouter   = require('./routes/activities');
const { notificationsRouter } = require('./routes/activities');
const { startCronJobs }  = require('./services/alertsCron');

const app  = express();
const PORT = process.env.PORT || 4000;

// ── SEGURIDAD ──────────────────────────────────────────────
app.use(helmet());
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 500, standardHeaders: true }));

// ── CORS ───────────────────────────────────────────────────
app.use(cors({
  origin: [
    process.env.FRONTEND_URL,
    'http://localhost:5173',
    'http://localhost:3000',
  ].filter(Boolean),
  credentials: true,
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization'],
}));

// ── MIDDLEWARES ────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use('/uploads', express.static(process.env.UPLOAD_DIR || './uploads'));

// ── HEALTH ─────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// ── API ROUTES ─────────────────────────────────────────────
app.use('/api/auth',          authRouter);
app.use('/api/clients',       clientsRouter);
app.use('/api/visits',        visitsRouter);
app.use('/api/opportunities', opportunitiesRouter);
app.use('/api/tasks',         tasksRouter);
app.use('/api/objectives',    objectivesRouter);
app.use('/api/dashboard',     dashboardRouter);
app.use('/api/activities',    activitiesRouter);
app.use('/api/notifications', notificationsRouter);

// ── RAÍZ ───────────────────────────────────────────────────
app.get('/', (_req, res) => res.json({
  name: 'CRM Comercial Inteligente API',
  version: '1.0.0',
  docs: '/health'
}));

// ── ERROR HANDLER ──────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Error interno del servidor' });
});

// ── START ──────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 CRM API corriendo en puerto ${PORT}`);
  startCronJobs();
});
