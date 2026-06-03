// src/pages/Opportunities.jsx
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, GripVertical } from 'lucide-react';
import api from '../utils/api';
import { Badge, Button, Card, Spinner, Modal, Input, Select, Textarea } from '../components/ui';

const STAGES = [
  { id: 'lead',          label: 'Lead',          color: 'bg-slate-500' },
  { id: 'calificado',    label: 'Calificado',    color: 'bg-blue-500' },
  { id: 'visita',        label: 'Visita',        color: 'bg-indigo-500' },
  { id: 'cotizacion',    label: 'Cotización',    color: 'bg-amber-500' },
  { id: 'negociacion',   label: 'Negociación',   color: 'bg-orange-500' },
  { id: 'cierre_ganado', label: '✓ Ganado',      color: 'bg-green-500' },
  { id: 'cierre_perdido',label: '✗ Perdido',     color: 'bg-red-500' },
];

function OppCard({ opp, onStageChange }) {
  const [dragging, setDragging] = useState(false);
  return (
    <div draggable onDragStart={() => setDragging(true)} onDragEnd={() => setDragging(false)}
      className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm cursor-grab active:cursor-grabbing transition-all hover:shadow-md ${dragging ? 'opacity-50 rotate-1' : ''}`}>
      <p className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2">{opp.title}</p>
      <p className="text-xs text-slate-500 mt-1">{opp.razon_social || opp.nombre_comercial}</p>
      {opp.amount > 0 && (
        <p className="text-xs font-bold text-green-600 dark:text-green-400 mt-2">
          ${Number(opp.amount).toLocaleString('es-AR')}
        </p>
      )}
      <div className="flex items-center justify-between mt-2">
        {opp.probability && (
          <span className="text-xs text-slate-400">{opp.probability}% prob.</span>
        )}
        <span className="text-xs text-slate-400 ml-auto">{opp.assigned_name?.split(' ')[0]}</span>
      </div>
    </div>
  );
}

export default function Opportunities() {
  const qc  = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', client_id: '', amount: '', probability: 10, stage: 'lead', description: '', expected_close_date: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['opportunities'],
    queryFn: () => api.get('/opportunities').then(r => r.data),
  });
  const { data: clientsData } = useQuery({
    queryKey: ['clients-list'],
    queryFn: () => api.get('/clients', { params: { limit: 200 } }).then(r => r.data),
  });

  const moveMutation = useMutation({
    mutationFn: ({ id, stage }) => api.patch(`/opportunities/${id}/stage`, { stage }),
    onSuccess: () => qc.invalidateQueries(['opportunities']),
  });

  const createMutation = useMutation({
    mutationFn: (data) => api.post('/opportunities', data),
    onSuccess: () => { qc.invalidateQueries(['opportunities']); setShowForm(false); },
  });

  const opps = data?.opportunities || [];
  const clients = clientsData?.data || [];

  const oppsByStage = {};
  STAGES.forEach(s => { oppsByStage[s.id] = opps.filter(o => o.stage === s.id); });

  const handleDrop = (e, stage) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('opp_id');
    if (id) moveMutation.mutate({ id, stage });
  };

  if (isLoading) return <div className="flex justify-center py-16"><Spinner/></div>;

  return (
    <div className="p-6 space-y-5 h-full flex flex-col max-w-full">
      <div className="flex items-center justify-between flex-shrink-0">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Pipeline de Oportunidades</h1>
          <p className="text-sm text-slate-500">{opps.length} oportunidades activas</p>
        </div>
        <Button icon={Plus} onClick={() => setShowForm(true)}>Nueva oportunidad</Button>
      </div>

      {/* Kanban board */}
      <div className="flex gap-3 overflow-x-auto pb-4 flex-1">
        {STAGES.map(stage => (
          <div key={stage.id}
            className="flex-shrink-0 w-60 flex flex-col"
            onDragOver={e => e.preventDefault()}
            onDrop={e => handleDrop(e, stage.id)}>
            {/* Column header */}
            <div className="flex items-center gap-2 mb-3">
              <div className={`w-2 h-2 rounded-full ${stage.color}`}/>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">{stage.label}</span>
              <span className="ml-auto text-xs bg-slate-100 dark:bg-slate-800 text-slate-500 w-5 h-5 rounded-full flex items-center justify-center font-bold">
                {oppsByStage[stage.id]?.length || 0}
              </span>
            </div>
            {/* Cards */}
            <div className="flex flex-col gap-2 flex-1 min-h-20 rounded-xl p-2 bg-slate-50 dark:bg-slate-900/50 border border-dashed border-slate-200 dark:border-slate-800">
              {oppsByStage[stage.id]?.map(opp => (
                <div key={opp.id} draggable
                  onDragStart={e => e.dataTransfer.setData('opp_id', opp.id)}>
                  <OppCard opp={opp} onStageChange={(id, s) => moveMutation.mutate({ id, stage: s })}/>
                </div>
              ))}
            </div>
            {/* Stage total */}
            {oppsByStage[stage.id]?.length > 0 && (
              <div className="mt-2 text-xs text-slate-400 text-center">
                ${oppsByStage[stage.id].reduce((s,o) => s + Number(o.amount||0), 0).toLocaleString('es-AR')}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* New opp modal */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title="Nueva oportunidad">
        <div className="space-y-4">
          <Input label="Título *" value={form.title} onChange={e => setForm(f=>({...f,title:e.target.value}))}/>
          <Select label="Cliente *" value={form.client_id} onChange={e => setForm(f=>({...f,client_id:e.target.value}))}>
            <option value="">Seleccionar cliente</option>
            {clients.map(c => <option key={c.id} value={c.id}>{c.razon_social}</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Monto estimado" type="number" value={form.amount} onChange={e => setForm(f=>({...f,amount:e.target.value}))}/>
            <Input label="Probabilidad %" type="number" min="0" max="100" value={form.probability} onChange={e => setForm(f=>({...f,probability:e.target.value}))}/>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Select label="Etapa inicial" value={form.stage} onChange={e => setForm(f=>({...f,stage:e.target.value}))}>
              {STAGES.slice(0,-2).map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
            </Select>
            <Input label="Cierre estimado" type="date" value={form.expected_close_date} onChange={e => setForm(f=>({...f,expected_close_date:e.target.value}))}/>
          </div>
          <Textarea label="Descripción" value={form.description} onChange={e => setForm(f=>({...f,description:e.target.value}))} rows={2}/>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="secondary" onClick={() => setShowForm(false)}>Cancelar</Button>
          <Button loading={createMutation.isPending} onClick={() => createMutation.mutate(form)}>Crear oportunidad</Button>
        </div>
      </Modal>
    </div>
  );
}
