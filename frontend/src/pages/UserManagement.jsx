// frontend/src/pages/UserManagement.jsx
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, Clock, CheckCircle, XCircle, Shield, Ban, Edit } from 'lucide-react';
import { clsx } from 'clsx';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import api from '../utils/api';
import { Card, Button, Select, Spinner, EmptyState } from '../components/ui';

const ROLES = [
  { value: 'admin',   label: 'Admin',   color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300' },
  { value: 'manager', label: 'Manager', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' },
  { value: 'seller',  label: 'Seller',  color: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' },
  { value: 'viewer',  label: 'Viewer',  color: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400' },
];

const STATUS_COLORS = {
  active:   'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  pending:  'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  blocked:  'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  rejected: 'bg-slate-100 text-slate-500 dark:bg-slate-800',
};

function Avatar({ user, size = 8 }) {
  return user.avatar_url
    ? <img src={user.avatar_url} alt={user.full_name} className={`w-${size} h-${size} rounded-full object-cover`}/>
    : <div className={`w-${size} h-${size} rounded-full bg-brand-100 dark:bg-brand-950/40 flex items-center justify-center text-brand-600 font-bold text-xs`}>
        {user.full_name?.[0]?.toUpperCase()}
      </div>;
}

export default function UserManagement() {
  const qc  = useQueryClient();
  const [tab, setTab] = useState('pending');
  const [roleEdit, setRoleEdit] = useState({}); // {userId: role}

  const { data: pendingData, isLoading: loadingPending } = useQuery({
    queryKey: ['users-pending'],
    queryFn:  () => api.get('/auth/users/pending').then(r => r.data),
  });
  const { data: allData, isLoading: loadingAll } = useQuery({
    queryKey: ['users-all'],
    queryFn:  () => api.get('/auth/users/all').then(r => r.data),
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, role }) => api.patch(`/auth/users/${id}/approve`, { role }),
    onSuccess: () => { qc.invalidateQueries(['users-pending']); qc.invalidateQueries(['users-all']); },
  });
  const rejectMutation = useMutation({
    mutationFn: (id) => api.patch(`/auth/users/${id}/reject`),
    onSuccess: () => { qc.invalidateQueries(['users-pending']); qc.invalidateQueries(['users-all']); },
  });
  const blockMutation = useMutation({
    mutationFn: (id) => api.patch(`/auth/users/${id}/block`),
    onSuccess: () => qc.invalidateQueries(['users-all']),
  });
  const roleMutation = useMutation({
    mutationFn: ({ id, role }) => api.patch(`/auth/users/${id}/role`, { role }),
    onSuccess: () => qc.invalidateQueries(['users-all']),
  });

  const pending = pendingData?.users || [];
  const all     = allData?.users     || [];
  const active  = all.filter(u => u.status === 'active');

  const tabs = [
    { id: 'pending', label: 'Pendientes', count: pending.length, icon: Clock,        color: pending.length ? 'text-amber-500' : 'text-slate-400' },
    { id: 'active',  label: 'Activos',    count: active.length,  icon: CheckCircle,  color: 'text-green-500' },
    { id: 'all',     label: 'Todos',      count: all.length,     icon: Users,        color: 'text-brand-500' },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Administración de usuarios</h1>
        <p className="text-sm text-slate-500">Gestión de accesos, roles y estados</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total usuarios', value: all.length,                               color: 'text-brand-600' },
          { label: 'Activos',        value: all.filter(u=>u.status==='active').length, color: 'text-green-600' },
          { label: 'Pendientes',     value: pending.length,                            color: 'text-amber-600' },
          { label: 'Bloqueados',     value: all.filter(u=>u.status==='blocked').length,color: 'text-red-600' },
        ].map((s, i) => (
          <Card key={i} className="p-4 text-center">
            <div className={`text-3xl font-black ${s.color}`}>{s.value}</div>
            <div className="text-xs text-slate-500 mt-1">{s.label}</div>
          </Card>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1 w-fit">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={clsx('flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all',
              tab === t.id ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-700')}>
            <t.icon size={14} className={tab === t.id ? t.color : ''}/>
            {t.label}
            {t.count > 0 && (
              <span className={clsx('text-xs px-1.5 py-0.5 rounded-full font-bold',
                tab === t.id ? 'bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300' : 'bg-slate-200 dark:bg-slate-700 text-slate-500')}>
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── Pending tab ─────────────────────────── */}
      {tab === 'pending' && (
        <Card className="overflow-hidden">
          {loadingPending ? <div className="flex justify-center p-8"><Spinner/></div>
            : pending.length === 0 ? (
              <div className="p-12 text-center">
                <CheckCircle size={40} className="text-green-400 mx-auto mb-3"/>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Sin solicitudes pendientes</p>
                <p className="text-xs text-slate-400 mt-1">Todos los usuarios han sido procesados</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-slate-500 uppercase border-b border-slate-200 dark:border-slate-800">
                    <th className="px-5 py-3 text-left">Usuario</th>
                    <th className="px-5 py-3 text-left">Email</th>
                    <th className="px-5 py-3 text-left">Registrado</th>
                    <th className="px-5 py-3 text-left">Rol a asignar</th>
                    <th className="px-5 py-3 text-left">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pending.map(u => (
                    <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar user={u}/>
                          <span className="font-medium text-slate-900 dark:text-white">{u.full_name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-slate-500">{u.email}</td>
                      <td className="px-5 py-3 text-slate-400 text-xs">
                        {formatDistanceToNow(new Date(u.created_at), { addSuffix: true, locale: es })}
                      </td>
                      <td className="px-5 py-3">
                        <select
                          value={roleEdit[u.id] || 'seller'}
                          onChange={e => setRoleEdit(r => ({ ...r, [u.id]: e.target.value }))}
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                          {ROLES.filter(r => r.value !== 'admin').map(r => (
                            <option key={r.value} value={r.value}>{r.label}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex gap-2">
                          <Button size="sm" icon={CheckCircle}
                            loading={approveMutation.isPending}
                            onClick={() => approveMutation.mutate({ id: u.id, role: roleEdit[u.id] || 'seller' })}>
                            Aprobar
                          </Button>
                          <Button size="sm" variant="danger" icon={XCircle}
                            onClick={() => rejectMutation.mutate(u.id)}>
                            Rechazar
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </Card>
      )}

      {/* ── Active / All tabs ────────────────────── */}
      {(tab === 'active' || tab === 'all') && (
        <Card className="overflow-hidden">
          {loadingAll ? <div className="flex justify-center p-8"><Spinner/></div> : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-slate-500 uppercase border-b border-slate-200 dark:border-slate-800">
                  <th className="px-5 py-3 text-left">Usuario</th>
                  <th className="px-5 py-3 text-left">Email</th>
                  <th className="px-5 py-3 text-left">Último acceso</th>
                  <th className="px-5 py-3 text-left">Rol</th>
                  <th className="px-5 py-3 text-left">Estado</th>
                  <th className="px-5 py-3 text-left">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(tab === 'active' ? active : all).map(u => {
                  const roleInfo = ROLES.find(r => r.value === u.role);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar user={u}/>
                          <span className="font-medium text-slate-900 dark:text-white">{u.full_name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-slate-500 text-xs">{u.email}</td>
                      <td className="px-5 py-3 text-slate-400 text-xs">
                        {u.last_login ? formatDistanceToNow(new Date(u.last_login), { addSuffix: true, locale: es }) : 'Nunca'}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium', roleInfo?.color || '')}>
                            {roleInfo?.label || u.role}
                          </span>
                          <select
                            defaultValue={u.role}
                            onChange={e => roleMutation.mutate({ id: u.id, role: e.target.value })}
                            className="text-xs px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500">
                            {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                          </select>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium capitalize', STATUS_COLORS[u.status] || '')}>
                          {u.status}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        {u.status !== 'blocked' && (
                          <Button size="sm" variant="danger" icon={Ban}
                            onClick={() => blockMutation.mutate(u.id)}>
                            Bloquear
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
      )}
    </div>
  );
}
