-- ============================================================
-- CRM COMERCIAL INTELIGENTE — ESQUEMA POSTGRESQL COMPLETO
-- ============================================================

-- Extensiones
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";   -- coordenadas GPS (opcional, comentar si no disponible)

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE user_role AS ENUM ('admin', 'supervisor', 'vendedor');

CREATE TYPE client_status AS ENUM (
  'prospecto', 'contactado', 'visita_programada', 'visitado',
  'cotizado', 'negociacion', 'cliente_activo', 'cliente_inactivo', 'perdido'
);

CREATE TYPE opportunity_stage AS ENUM (
  'lead', 'calificado', 'visita', 'cotizacion',
  'negociacion', 'cierre_ganado', 'cierre_perdido'
);

CREATE TYPE activity_type AS ENUM (
  'llamada', 'email', 'whatsapp', 'reunion', 'visita', 'tarea', 'nota'
);

CREATE TYPE task_status AS ENUM ('pendiente', 'en_progreso', 'completada', 'cancelada');

CREATE TYPE alert_type AS ENUM ('nunca_visitado', 'sin_seguimiento');

CREATE TYPE alert_level AS ENUM ('azul', 'amarillo', 'rojo');

-- ============================================================
-- TABLA: users
-- ============================================================
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  username      VARCHAR(60)  UNIQUE NOT NULL,
  email         VARCHAR(120) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name     VARCHAR(120) NOT NULL,
  role          user_role    NOT NULL DEFAULT 'vendedor',
  phone         VARCHAR(30),
  avatar_url    VARCHAR(500),
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
  supervisor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLA: clients
-- ============================================================
CREATE TABLE clients (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  -- Información básica
  razon_social          VARCHAR(200) NOT NULL,
  nombre_comercial      VARCHAR(200),
  cuit                  VARCHAR(20)  UNIQUE,
  rubro                 VARCHAR(100),
  company_size          VARCHAR(30),   -- micro, pequeña, mediana, grande
  website               VARCHAR(300),
  -- Ubicación
  pais                  VARCHAR(80)  NOT NULL DEFAULT 'Argentina',
  provincia             VARCHAR(80),
  ciudad                VARCHAR(80),
  direccion             VARCHAR(300),
  codigo_postal         VARCHAR(15),
  lat                   DECIMAL(10, 7),
  lng                   DECIMAL(10, 7),
  -- Contacto principal
  contacto_nombre       VARCHAR(120),
  contacto_cargo        VARCHAR(80),
  contacto_telefono     VARCHAR(30),
  contacto_whatsapp     VARCHAR(30),
  contacto_email        VARCHAR(120),
  -- Información comercial
  status                client_status NOT NULL DEFAULT 'prospecto',
  categoria             VARCHAR(50),    -- A, B, C
  potencial_compra      VARCHAR(50),    -- bajo, medio, alto, muy_alto
  facturacion_estimada  DECIMAL(15, 2),
  moneda                VARCHAR(5)  DEFAULT 'ARS',
  observaciones         TEXT,
  -- Campos de control
  assigned_to           UUID REFERENCES users(id) ON DELETE SET NULL,
  created_by            UUID REFERENCES users(id) ON DELETE SET NULL,
  last_visit_at         TIMESTAMPTZ,
  last_activity_at      TIMESTAMPTZ,
  is_active             BOOLEAN NOT NULL DEFAULT TRUE,
  custom_fields         JSONB   DEFAULT '{}',
  tags                  TEXT[]  DEFAULT '{}',
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLA: visits
-- ============================================================
CREATE TABLE visits (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id       UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  visited_at      TIMESTAMPTZ NOT NULL,
  duration_min    INTEGER,
  result          VARCHAR(50),  -- positivo, neutro, negativo, sin_respuesta
  observations    TEXT,
  next_action     TEXT,
  lat             DECIMAL(10, 7),
  lng             DECIMAL(10, 7),
  address_checkin VARCHAR(300),
  photos          TEXT[]  DEFAULT '{}',
  attachments     JSONB   DEFAULT '[]',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLA: tasks (acciones post-visita y generales)
-- ============================================================
CREATE TABLE tasks (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id       UUID REFERENCES clients(id) ON DELETE CASCADE,
  visit_id        UUID REFERENCES visits(id) ON DELETE SET NULL,
  opportunity_id  UUID,  -- FK se agrega luego
  assigned_to     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title           VARCHAR(200) NOT NULL,
  description     TEXT,
  action_type     VARCHAR(80),  -- enviar_cotizacion, llamar, demo, propuesta, visita_tecnica, otro
  status          task_status  NOT NULL DEFAULT 'pendiente',
  priority        VARCHAR(20)  DEFAULT 'media',   -- baja, media, alta, urgente
  due_date        TIMESTAMPTZ,
  completed_at    TIMESTAMPTZ,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLA: opportunities
-- ============================================================
CREATE TABLE opportunities (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id             UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  assigned_to           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title                 VARCHAR(200) NOT NULL,
  description           TEXT,
  stage                 opportunity_stage NOT NULL DEFAULT 'lead',
  amount                DECIMAL(15, 2),
  currency              VARCHAR(5) DEFAULT 'ARS',
  probability           INTEGER CHECK(probability BETWEEN 0 AND 100),
  expected_close_date   DATE,
  actual_close_date     DATE,
  lost_reason           TEXT,
  products              JSONB DEFAULT '[]',
  competitors           TEXT[],
  tags                  TEXT[] DEFAULT '{}',
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- FK circular resuelta
ALTER TABLE tasks ADD CONSTRAINT fk_tasks_opportunity
  FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE SET NULL;

-- ============================================================
-- TABLA: activities (historial completo)
-- ============================================================
CREATE TABLE activities (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id     UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  visit_id      UUID REFERENCES visits(id) ON DELETE SET NULL,
  opportunity_id UUID REFERENCES opportunities(id) ON DELETE SET NULL,
  task_id       UUID REFERENCES tasks(id) ON DELETE SET NULL,
  type          activity_type NOT NULL,
  subject       VARCHAR(200),
  notes         TEXT,
  duration_min  INTEGER,
  outcome       VARCHAR(50),
  occurred_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLA: objectives (metas mensuales por vendedor)
-- ============================================================
CREATE TABLE objectives (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id               UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period_year           INTEGER NOT NULL,
  period_month          INTEGER NOT NULL CHECK(period_month BETWEEN 1 AND 12),
  -- Metas
  target_visits         INTEGER DEFAULT 0,
  target_new_clients    INTEGER DEFAULT 0,
  target_opportunities  INTEGER DEFAULT 0,
  target_amount         DECIMAL(15, 2) DEFAULT 0,
  target_sold           DECIMAL(15, 2) DEFAULT 0,
  -- Notas
  notes                 TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, period_year, period_month)
);

-- ============================================================
-- TABLA: alerts
-- ============================================================
CREATE TABLE alerts (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id   UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        alert_type  NOT NULL,
  level       alert_level NOT NULL,
  days_since  INTEGER NOT NULL,
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  dismissed   BOOLEAN NOT NULL DEFAULT FALSE,
  triggered_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLA: notifications
-- ============================================================
CREATE TABLE notifications (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       VARCHAR(200) NOT NULL,
  body        TEXT,
  type        VARCHAR(50),
  link        VARCHAR(500),
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLA: password_reset_tokens
-- ============================================================
CREATE TABLE password_reset_tokens (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token      VARCHAR(255) UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- ÍNDICES
-- ============================================================
CREATE INDEX idx_clients_status        ON clients(status);
CREATE INDEX idx_clients_assigned      ON clients(assigned_to);
CREATE INDEX idx_clients_last_visit    ON clients(last_visit_at);
CREATE INDEX idx_clients_last_activity ON clients(last_activity_at);
CREATE INDEX idx_clients_provincia     ON clients(provincia);
CREATE INDEX idx_clients_ciudad        ON clients(ciudad);
CREATE INDEX idx_clients_geo           ON clients(lat, lng);

CREATE INDEX idx_visits_client         ON visits(client_id);
CREATE INDEX idx_visits_user           ON visits(user_id);
CREATE INDEX idx_visits_date           ON visits(visited_at);

CREATE INDEX idx_tasks_assigned        ON tasks(assigned_to);
CREATE INDEX idx_tasks_status          ON tasks(status);
CREATE INDEX idx_tasks_due             ON tasks(due_date);
CREATE INDEX idx_tasks_client          ON tasks(client_id);

CREATE INDEX idx_opps_client           ON opportunities(client_id);
CREATE INDEX idx_opps_assigned         ON opportunities(assigned_to);
CREATE INDEX idx_opps_stage            ON opportunities(stage);
CREATE INDEX idx_opps_close            ON opportunities(expected_close_date);

CREATE INDEX idx_activities_client     ON activities(client_id);
CREATE INDEX idx_activities_user       ON activities(user_id);
CREATE INDEX idx_activities_occurred   ON activities(occurred_at);

CREATE INDEX idx_objectives_user       ON objectives(user_id);
CREATE INDEX idx_objectives_period     ON objectives(period_year, period_month);

CREATE INDEX idx_alerts_user           ON alerts(user_id);
CREATE INDEX idx_alerts_client         ON alerts(client_id);
CREATE INDEX idx_alerts_read           ON alerts(is_read, dismissed);

CREATE INDEX idx_notifications_user    ON notifications(user_id, is_read);

-- ============================================================
-- FUNCIÓN updated_at automático
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated       BEFORE UPDATE ON users        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_clients_updated     BEFORE UPDATE ON clients      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_visits_updated      BEFORE UPDATE ON visits       FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_tasks_updated       BEFORE UPDATE ON tasks        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_opps_updated        BEFORE UPDATE ON opportunities FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_objectives_updated  BEFORE UPDATE ON objectives   FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- TRIGGER: actualizar last_visit_at en client tras insert de visita
-- ============================================================
CREATE OR REPLACE FUNCTION update_client_last_visit()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE clients
  SET last_visit_at    = NEW.visited_at,
      last_activity_at = NOW(),
      status           = CASE
                           WHEN status = 'prospecto' THEN 'visitado'::client_status
                           WHEN status = 'visita_programada' THEN 'visitado'::client_status
                           ELSE status
                         END
  WHERE id = NEW.client_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_visit_update_client
  AFTER INSERT ON visits
  FOR EACH ROW EXECUTE FUNCTION update_client_last_visit();

-- ============================================================
-- TRIGGER: crear tarea automática al registrar una visita
-- ============================================================
CREATE OR REPLACE FUNCTION create_followup_task()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO tasks (client_id, visit_id, assigned_to, created_by, title, action_type, due_date, priority)
  VALUES (
    NEW.client_id,
    NEW.id,
    NEW.user_id,
    NEW.user_id,
    'Seguimiento post-visita',
    'otro',
    NOW() + INTERVAL '3 days',
    'media'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_visit_create_task
  AFTER INSERT ON visits
  FOR EACH ROW EXECUTE FUNCTION create_followup_task();

-- ============================================================
-- TRIGGER: actualizar last_activity_at al registrar actividad
-- ============================================================
CREATE OR REPLACE FUNCTION update_client_last_activity()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE clients SET last_activity_at = NOW() WHERE id = NEW.client_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_activity_update_client
  AFTER INSERT ON activities
  FOR EACH ROW EXECUTE FUNCTION update_client_last_activity();

-- ============================================================
-- DATOS INICIALES
-- ============================================================

-- Usuario administrador (password: Admin1234!)
INSERT INTO users (id, username, email, password_hash, full_name, role)
VALUES (
  uuid_generate_v4(),
  'admin',
  'admin@crm.com',
  '$2b$12$placeholder_hash_change_on_first_run',
  'Administrador Principal',
  'admin'
);
