// frontend/src/App.jsx — ACTUALIZADO CON GUARDS DE ROL
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './stores/authStore';
import AppShell      from './components/layout/AppShell';
import Login         from './pages/Login';
import Dashboard     from './pages/Dashboard';
import Clients       from './pages/Clients';
import ClientDetail  from './pages/ClientDetail';
import Visits        from './pages/Visits';
import Opportunities from './pages/Opportunities';
import Tasks         from './pages/Tasks';
import Objectives    from './pages/Objectives';
import Reports       from './pages/Reports';
import Notifications from './pages/Notifications';
import UserManagement from './pages/UserManagement';

const qc = new QueryClient({
  defaultOptions: { queries: { staleTime: 30000, retry: 1, refetchOnWindowFocus: false } }
});

// ── Guard: requiere estar logueado y activo ────────────────
function RequireAuth({ children }) {
  const { user, token } = useAuthStore();
  if (!token || !user) return <Navigate to="/login" replace/>;
  if (user.status === 'pending') return <Navigate to="/pendiente" replace/>;
  if (user.status === 'blocked') return <Navigate to="/bloqueado" replace/>;
  if (user.status === 'rejected') return <Navigate to="/denegado" replace/>;
  return children;
}

// ── Guard: requiere rol mínimo ────────────────────────────
const ROLE_LEVEL = { admin: 4, manager: 3, seller: 2, viewer: 1 };
function RequireRole({ minRole, children }) {
  const { user } = useAuthStore();
  if ((ROLE_LEVEL[user?.role] || 0) < (ROLE_LEVEL[minRole] || 99))
    return <Navigate to="/dashboard" replace/>;
  return children;
}

export default function App() {
  const { user } = useAuthStore();
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Routes>
          {/* Públicas */}
          <Route path="/login"    element={user?.status === 'active' ? <Navigate to="/dashboard"/> : <Login/>}/>
          <Route path="/pendiente" element={<StatusPage type="pending"/>}/>
          <Route path="/bloqueado" element={<StatusPage type="blocked"/>}/>
          <Route path="/denegado"  element={<StatusPage type="rejected"/>}/>

          {/* Protegidas */}
          <Route element={<RequireAuth><AppShell/></RequireAuth>}>
            <Route index element={<Navigate to="/dashboard"/>}/>
            <Route path="/dashboard"       element={<Dashboard/>}/>
            <Route path="/clientes"        element={<Clients/>}/>
            <Route path="/clientes/:id"    element={<ClientDetail/>}/>
            <Route path="/visitas"         element={<Visits/>}/>
            <Route path="/oportunidades"   element={<Opportunities/>}/>
            <Route path="/tareas"          element={<Tasks/>}/>
            <Route path="/objetivos"       element={<Objectives/>}/>
            <Route path="/reportes"        element={<Reports/>}/>
            <Route path="/notificaciones"  element={<Notifications/>}/>

            {/* Solo admin */}
            <Route path="/usuarios" element={
              <RequireRole minRole="admin"><UserManagement/></RequireRole>
            }/>
          </Route>

          <Route path="*" element={<Navigate to="/dashboard"/>}/>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

// Pantallas de estado inline para rutas directas
function StatusPage({ type }) {
  const { logout } = useAuthStore();
  const configs = {
    pending:  { emoji:'⏳', title:'Acceso pendiente',    msg:'Tu cuenta está esperando aprobación de un administrador.' },
    blocked:  { emoji:'🚫', title:'Cuenta bloqueada',    msg:'Tu cuenta fue bloqueada. Contactá a asesormotores@cruzzolin.com.ar' },
    rejected: { emoji:'❌', title:'Acceso denegado',     msg:'Tu solicitud fue rechazada. Contactá a asesormotores@cruzzolin.com.ar' },
  };
  const c = configs[type] || configs.rejected;
  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 max-w-sm w-full text-center shadow-2xl">
        <div className="text-5xl mb-4">{c.emoji}</div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">{c.title}</h2>
        <p className="text-sm text-slate-500 mb-6">{c.msg}</p>
        <button onClick={() => { logout(); window.location.href = '/login'; }}
          className="w-full py-2.5 rounded-xl bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 transition-colors">
          Volver al inicio
        </button>
      </div>
    </div>
  );
}
