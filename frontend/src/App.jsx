// src/App.jsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './stores/authStore';
import AppShell from './components/layout/AppShell';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Clients from './pages/Clients';
import ClientDetail from './pages/ClientDetail';
import Visits from './pages/Visits';
import Opportunities from './pages/Opportunities';
import Tasks from './pages/Tasks';
import Objectives from './pages/Objectives';
import Reports from './pages/Reports';
import Users from './pages/Users';
import Notifications from './pages/Notifications';

const qc = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30000,
      retry: 1,
      refetchOnWindowFocus: false,
    }
  }
});

function ProtectedRoute({ children, roles }) {
  const { user } = useAuthStore();
  if (!user) return <Navigate to="/login" replace/>;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace/>;
  return children;
}

export default function App() {
  const { user } = useAuthStore();
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={user ? <Navigate to="/dashboard"/> : <Login/>}/>
          <Route element={<ProtectedRoute><AppShell/></ProtectedRoute>}>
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
            <Route path="/usuarios" element={
              <ProtectedRoute roles={['admin']}><Users/></ProtectedRoute>
            }/>
          </Route>
          <Route path="*" element={<Navigate to="/dashboard"/>}/>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
