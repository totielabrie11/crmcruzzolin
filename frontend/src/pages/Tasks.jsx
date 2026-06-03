// src/pages/Tasks.jsx
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, CheckSquare, Clock, AlertTriangle } from 'lucide-react';
import { format, isPast } from 'date-fns';
import { es } from 'date-fns/locale';
import { clsx } from 'clsx';
import api from '../utils/api';
import { Card, Button, Badge, Modal, Input, Select, Textarea, Spinner, EmptyState } from '../components/ui';

const ACTION_TYPES = ['enviar_cotizacion','llamar','demo','propuesta','visita_tecnica','seguimiento','otro'];
const PRIORITIES   = ['baja','media','alta','urgente'];
const priColors = { baja:'text-slate-400', media:'text-blue-500', alta:'text-amber-500', urgente:'text-red-500' };

export default function Tasks() {
  const qc = useQueryClient();
  const [filter, setFilter]   = useState('pendiente');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title:'', action_type:'otro', priority:'media', due_date:'', description:'', client_id:'' });

  const { data, isLoading } = useQuery({
    queryKey: ['tasks', filter],
    queryFn: () => api.get('/tasks', { params: { status: filter || undefined } }).then(r => r.data),
  });
  const { data: clientsData } = useQuery({
    queryKey: ['clients-list'],
    queryFn: () => api.get('/clients', { params: { limit:200 } }).then(r => r.data),
  });

  const completeMutation = useMutation({
    mutationFn: (id) => api.patch(`/tasks/${id}/status`, { status: 'completada' }),
    onSuccess: () => qc.invalidateQueries(['tasks']),
  });
  const createMutation = useMutation({
    mutationFn: (data) => api.post('/tasks', data),
    onSuccess: () => { qc.invalidateQueries(['tasks']); setShowForm(false); },
  });

  const tasks   = data?.tasks   || [];
  const clients = clientsData?.data || [];

  const tabs = [
    { id:'pendiente',  label:'Pendientes' },
    { id:'en_progreso',label:'En progreso' },
    { id:'completada', label:'Completadas' },
    { id:'',           label:'Todas' },
  ];

  if (isLoading) return <div className="flex justify-center py-16"><Spinner/></div>;

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Tareas y seguimientos</h1>
        <Button icon={Plus} onClick={() => setShowForm(true)}>Nueva tarea</Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1 w-fit">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setFilter(t.id)}
            className={clsx('px-4 py-1.5 rounded-lg text-sm font-medium transition-all',
              filter === t.id ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700')}>
            {t.label}
          </button>
        ))}
      </div>

      {tasks.length === 0 ? (
        <EmptyState icon={CheckSquare} title="Sin tareas" description="¡Estás al día!"/>
      ) : (
        <div className="space-y-2">
          {tasks.map(t => {
            const overdue = t.due_date && isPast(new Date(t.due_date)) && t.status !== 'completada';
            return (
              <Card key={t.id} className={clsx('p-4', overdue && 'border-red-200 dark:border-red-800')}>
                <div className="flex items-start gap-3">
                  <button
                    onClick={() => t.status !== 'completada' && completeMutation.mutate(t.id)}
                    className={clsx('mt-0.5 flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-all',
                      t.status === 'completada' ? 'bg-green-500 border-green-500 text-white' : 'border-slate-300 dark:border-slate-600 hover:border-brand-500')}>
                    {t.status === 'completada' && <span className="text-xs">✓</span>}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className={clsx('text-sm font-medium', t.status==='completada' ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white')}>
                        {t.title}
                      </p>
                      <span className={clsx('text-xs font-semibold capitalize', priColors[t.priority])}>{t.priority}</span>
                      {overdue && <span className="flex items-center gap-0.5 text-xs text-red-500"><AlertTriangle size={11}/>Vencida</span>}
                    </div>
                    {t.razon_social && <p className="text-xs text-slate-400 mt-0.5">{t.razon_social}</p>}
                    {t.description  && <p className="text-xs text-slate-500 mt-1">{t.description}</p>}
                  </div>
                  <div className="text-right flex-shrink-0">
                    {t.due_date && (
                      <p className={clsx('text-xs', overdue ? 'text-red-500 font-medium' : 'text-slate-400')}>
                        {format(new Date(t.due_date), 'dd/MM', { locale:es })}
                      </p>
                    )}
                    <Badge status={t.status} className="mt-1"/>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title="Nueva tarea">
        <div className="space-y-4">
          <Input label="Título *" value={form.title} onChange={e => setForm(f=>({...f,title:e.target.value}))}/>
          <div className="grid grid-cols-2 gap-4">
            <Select label="Tipo de acción" value={form.action_type} onChange={e => setForm(f=>({...f,action_type:e.target.value}))}>
              {ACTION_TYPES.map(a => <option key={a} value={a} className="capitalize">{a.replace('_',' ')}</option>)}
            </Select>
            <Select label="Prioridad" value={form.priority} onChange={e => setForm(f=>({...f,priority:e.target.value}))}>
              {PRIORITIES.map(p => <option key={p} value={p} className="capitalize">{p}</option>)}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Select label="Cliente" value={form.client_id} onChange={e => setForm(f=>({...f,client_id:e.target.value}))}>
              <option value="">Sin cliente</option>
              {clients.map(c => <option key={c.id} value={c.id}>{c.razon_social}</option>)}
            </Select>
            <Input label="Fecha límite" type="datetime-local" value={form.due_date} onChange={e => setForm(f=>({...f,due_date:e.target.value}))}/>
          </div>
          <Textarea label="Descripción" value={form.description} onChange={e => setForm(f=>({...f,description:e.target.value}))} rows={2}/>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="secondary" onClick={() => setShowForm(false)}>Cancelar</Button>
          <Button loading={createMutation.isPending} onClick={() => createMutation.mutate(form)}>Crear tarea</Button>
        </div>
      </Modal>
    </div>
  );
}
