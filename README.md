# CRM Comercial Inteligente

Sistema SaaS completo para gestión de clientes, visitas comerciales, oportunidades y objetivos mensuales.

## Stack

| Capa | Tecnología |
|------|-----------|
| Frontend | React 18 + Vite + TailwindCSS + React Query + Zustand |
| Backend | Node.js + Express |
| Base de datos | PostgreSQL (Supabase o Railway) |
| Deploy frontend | Vercel |
| Deploy backend | Render.com |

---

## Módulos incluidos

- ✅ Autenticación JWT con roles (admin / supervisor / vendedor)
- ✅ Gestión completa de clientes con 9 estados
- ✅ Registro de visitas con geolocalización
- ✅ Sistema de alertas diferenciado (nunca visitado vs sin seguimiento)
- ✅ Tareas automáticas post-visita
- ✅ Pipeline Kanban de oportunidades (drag & drop)
- ✅ Objetivos mensuales con semáforo y barra de progreso
- ✅ Dashboard con KPIs y gráficos en tiempo real
- ✅ Reportes (productividad, visitas, embudo, estados) + export CSV
- ✅ Historial completo de actividades por cliente
- ✅ Sistema de notificaciones
- ✅ Dark Mode / Light Mode
- ✅ Mobile first responsive
- ✅ Cron job diario para generación de alertas

---

## Deploy paso a paso

### 1. Base de datos — Supabase (gratis)

1. Creá cuenta en https://supabase.com
2. New Project → elegí región
3. Copiá la **Connection string** (URI) desde Settings → Database
4. Abrí el SQL Editor y ejecutá el contenido de `backend/src/db/schema.sql`

### 2. Backend — Render.com (gratis)

1. Creá cuenta en https://render.com
2. New → Web Service → conectá tu repo GitHub
3. Configuración:
   - Root Directory: `backend`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Environment: `Node`
4. Variables de entorno (Environment tab):

```
DATABASE_URL    = postgresql://...  (de Supabase)
JWT_SECRET      = [generá con: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"]
NODE_ENV        = production
FRONTEND_URL    = https://tu-app.vercel.app
ANTHROPIC_API_KEY = sk-ant-api03-...  (opcional)
```

5. Deploy → tu API queda en `https://crm-backend-xxxx.onrender.com`

### 3. Frontend — Vercel (gratis)

1. Creá cuenta en https://vercel.com
2. Import Git Repository → seleccioná tu repo
3. Framework Preset: **Vite**
4. Root Directory: `frontend`
5. Environment Variables:

```
VITE_API_URL = https://crm-backend-xxxx.onrender.com/api
```

6. Deploy → tu app queda en `https://crm-xxxx.vercel.app`

---

## Desarrollo local

### Requisitos
- Node.js 18+
- PostgreSQL local o cuenta Supabase

### Backend

```bash
cd backend
cp .env.example .env
# Editá .env con tu DATABASE_URL y JWT_SECRET
npm install
npm run dev   # corre en http://localhost:4000
```

### Frontend

```bash
cd frontend
npm install
npm run dev   # corre en http://localhost:5173
```

---

## Credenciales iniciales

Luego de correr el schema SQL, actualizá la contraseña del admin:

```sql
UPDATE users
SET password_hash = '$2b$12$...'  -- generá con bcryptjs
WHERE username = 'admin';
```

O creá el admin desde el endpoint:
```bash
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@crm.com","password":"Admin1234!"}'
```

---

## Estructura del proyecto

```
crm/
├── backend/
│   ├── src/
│   │   ├── index.js              ← servidor Express
│   │   ├── db/
│   │   │   ├── pool.js           ← conexión PostgreSQL
│   │   │   └── schema.sql        ← schema completo
│   │   ├── middleware/
│   │   │   └── auth.js           ← JWT + roles
│   │   ├── routes/
│   │   │   ├── auth.js           ← login, register, users
│   │   │   ├── clients.js        ← CRUD + alertas
│   │   │   ├── visits.js         ← CRUD visitas
│   │   │   ├── opportunities.js  ← Kanban pipeline
│   │   │   ├── tasks.js          ← tareas y seguimientos
│   │   │   ├── objectives.js     ← metas mensuales
│   │   │   ├── dashboard.js      ← stats + reportes
│   │   │   └── activities.js     ← historial + notificaciones
│   │   └── services/
│   │       └── alertsCron.js     ← cron job diario
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx               ← router principal
│   │   ├── main.jsx
│   │   ├── components/
│   │   │   ├── ui/index.jsx      ← design system completo
│   │   │   ├── layout/AppShell.jsx
│   │   │   └── clients/ClientForm.jsx
│   │   ├── pages/
│   │   │   ├── Login.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Clients.jsx
│   │   │   ├── ClientDetail.jsx
│   │   │   ├── Visits.jsx
│   │   │   ├── Opportunities.jsx
│   │   │   ├── Tasks.jsx
│   │   │   ├── Objectives.jsx
│   │   │   ├── Reports.jsx
│   │   │   ├── Users.jsx
│   │   │   └── Notifications.jsx
│   │   ├── stores/
│   │   │   ├── authStore.js
│   │   │   └── themeStore.js
│   │   └── utils/api.js
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── package.json
├── render.yaml
└── .gitignore
```

---

## API Reference rápida

```
POST   /api/auth/login
GET    /api/auth/me                         🔒
GET    /api/clients?search=&status=&page=   🔒
POST   /api/clients                         🔒
GET    /api/clients/:id/timeline            🔒
GET    /api/clients/stats/alerts            🔒
POST   /api/visits                          🔒
GET    /api/opportunities                   🔒
PATCH  /api/opportunities/:id/stage        🔒
POST   /api/tasks                           🔒
PATCH  /api/tasks/:id/status               🔒
GET    /api/objectives?year=&month=         🔒
GET    /api/objectives/team                 🔒 supervisor+
GET    /api/dashboard/stats                 🔒
GET    /api/dashboard/reports?type=         🔒
GET    /api/notifications                   🔒
GET    /health
```
