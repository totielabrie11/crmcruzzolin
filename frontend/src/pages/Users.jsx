// src/pages/Users.jsx
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, User, Shield } from 'lucide-react';
import { clsx } from 'clsx';
import api from '../utils/api';
import { Card, Button, Badge, Modal, Input, Select, Spinner, EmptyState } from '../components/ui';

const ROLES = [
  { value: 'vendedor',    label: 'Vendedor',    color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' },
  { value: 'supervisor',  label: 'Supervisor',  color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
  { value: 'admin',       label: 'Admin',       color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300' },
];

export default function Users() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ username:'', email:'', password:'', full_name:'', role:'vendedor', phone:'' });

  const { data, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => api.get('/auth/users').then(r => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (d) => api.post('/auth/register', d),
    onSuccess: () => { qc.invalidateQueries(['users']); setShowForm(false); setForm({ username:'', email:'', password:'', full_name:'', role:'vendedor', phone:'' }); },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, is_active }) => api.put(`/auth/users/${id}`, { is_active }),
    onSuccess: () => qc.invalidateQueries(['users']),
  });

  const users = data?.users || [];
  const set   = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  if (isLoading) return <div className="flex justify-center py-16"><Spinner/></div>;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Usuarios</h1>
          <p className="text-sm text-slate-500">{users.length} usuarios registrados</p>
        </div>
        <Button icon={Plus} onClick={() => setShowForm(true)}>Nuevo usuario</Button>
      </div>

      {users.length === 0 ? (
        <EmptyState icon={User} title="Sin usuarios" action={<Button icon={Plus} onClick={() => setShowForm(true)}>Crear usuario</Button>}/>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-slate-500 uppercase border-b border-slate-200 dark:border-slate-800">
                <th className="px-5 py-3 text-left">Usuario</th>
                <th className="px-5 py-3 text-left">Email</th>
                <th className="px-5 py-3 text-left">Rol</th>
                <th className="px-5 py-3 text-left">Estado</th>
                <th className="px-5 py-3 text-left">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map(u => {
                const roleInfo = ROLES.find(r => r.value === u.role);
                return (
                  <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-brand-100 dark:bg-brand-950/40 flex items-center justify-center text-brand-600 font-bold text-xs">
                          {u.full_name?.[0]?.toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900 dark:text-white">{u.full_name}</p>
                          <p className="text-xs text-slate-400">@{u.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-slate-500">{u.email}</td>
                    <td className="px-5 py-3">
                      <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium', roleInfo?.color)}>
                        {roleInfo?.label}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium', u.is_active
                        ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800')}>
                        {u.is_active ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <Button variant="ghost" size="sm"
                        onClick={() => toggleMutation.mutate({ id: u.id, is_active: !u.is_active })}>
                        {u.is_active ? 'Desactivar' : 'Activar'}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title="Nuevo usuario">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Nombre completo *" value={form.full_name} onChange={set('full_name')}/>
            <Input label="Username *" value={form.username} onChange={set('username')}/>
          </div>
          <Input label="Email *" type="email" value={form.email} onChange={set('email')}/>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Contraseña *" type="password" value={form.password} onChange={set('password')} placeholder="Mínimo 8 caracteres"/>
            <Input label="Teléfono" value={form.phone} onChange={set('phone')}/>
          </div>
          <Select label="Rol" value={form.role} onChange={set('role')}>
            {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
          </Select>
        </div>
        {createMutation.isError && (
          <div className="mt-3 p-3 rounded-lg bg-red-50 dark:bg-red-950/30 text-sm text-red-600">
            {createMutation.error?.response?.data?.error || 'Error al crear usuario'}
          </div>
        )}
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="secondary" onClick={() => setShowForm(false)}>Cancelar</Button>
          <Button loading={createMutation.isPending} onClick={() => createMutation.mutate(form)}>Crear usuario</Button>
        </div>
      </Modal>
    </div>
  );
}
