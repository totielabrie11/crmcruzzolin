// src/pages/Visits.jsx
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, MapPin, Clock, User } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import api from '../utils/api';
import { Card, Button, Badge, Modal, Input, Select, Textarea, Spinner, EmptyState } from '../components/ui';

const RESULT_OPTIONS = ['positivo','neutro','negativo','sin_respuesta'];

export default function Visits() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ client_id:'', visited_at:'', result:'positivo', observations:'', next_action:'', duration_min:'' });

  const { data, isLoading } = useQuery({
    queryKey: ['visits'],
    queryFn: () => api.get('/visits').then(r => r.data),
  });
  const { data: clientsData } = useQuery({
    queryKey: ['clients-list'],
    queryFn: () => api.get('/clients', { params: { limit:200 } }).then(r => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (data) => api.post('/visits', data),
    onSuccess: () => { qc.invalidateQueries(['visits']); setShowForm(false); setForm({ client_id:'', visited_at:'', result:'positivo', observations:'', next_action:'', duration_min:'' }); },
  });

  const visits  = data?.visits  || [];
  const clients = clientsData?.data || [];

  const resultColor = { positivo:'text-green-600', neutro:'text-amber-600', negativo:'text-red-600', sin_respuesta:'text-slate-400' };

  if (isLoading) return <div className="flex justify-center py-16"><Spinner/></div>;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Visitas comerciales</h1>
          <p className="text-sm text-slate-500">{visits.length} registros</p>
        </div>
        <Button icon={Plus} onClick={() => setShowForm(true)}>Registrar visita</Button>
      </div>

      {visits.length === 0 ? (
        <EmptyState icon={MapPin} title="Sin visitas registradas" description="Registrá tu primera visita comercial."
          action={<Button icon={Plus} onClick={() => setShowForm(true)}>Registrar visita</Button>}/>
      ) : (
        <div className="space-y-3">
          {visits.map(v => (
            <Card key={v.id} className="p-4 hover:shadow-card-hover transition-shadow">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-semibold text-slate-900 dark:text-white">{v.razon_social}</p>
                    <span className={`text-xs font-medium capitalize ${resultColor[v.result] || 'text-slate-400'}`}>{v.result?.replace('_',' ')}</span>
                  </div>
                  {v.observations && <p className="text-sm text-slate-500 line-clamp-2 mb-2">{v.observations}</p>}
                  {v.next_action && (
                    <p className="text-xs text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-950/30 px-2 py-1 rounded-md inline-block">
                      → {v.next_action}
                    </p>
                  )}
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {format(new Date(v.visited_at), 'dd MMM', { locale: es })}
                  </p>
                  <p className="text-xs text-slate-400">{format(new Date(v.visited_at), 'HH:mm')}</p>
                  {v.duration_min && <p className="text-xs text-slate-400 mt-0.5">{v.duration_min} min</p>}
                  <p className="text-xs text-slate-400 mt-1 flex items-center gap-1 justify-end"><User size={10}/>{v.user_name?.split(' ')[0]}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title="Registrar visita">
        <div className="space-y-4">
          <Select label="Cliente *" value={form.client_id} onChange={e => setForm(f=>({...f,client_id:e.target.value}))}>
            <option value="">Seleccionar cliente</option>
            {clients.map(c => <option key={c.id} value={c.id}>{c.razon_social}</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Fecha y hora *" type="datetime-local" value={form.visited_at} onChange={e => setForm(f=>({...f,visited_at:e.target.value}))}/>
            <Select label="Resultado" value={form.result} onChange={e => setForm(f=>({...f,result:e.target.value}))}>
              {RESULT_OPTIONS.map(r => <option key={r} value={r} className="capitalize">{r.replace('_',' ')}</option>)}
            </Select>
          </div>
          <Input label="Duración (minutos)" type="number" value={form.duration_min} onChange={e => setForm(f=>({...f,duration_min:e.target.value}))}/>
          <Textarea label="Observaciones" value={form.observations} onChange={e => setForm(f=>({...f,observations:e.target.value}))} rows={3} placeholder="¿Qué pasó en la visita?"/>
          <Textarea label="Próxima acción" value={form.next_action} onChange={e => setForm(f=>({...f,next_action:e.target.value}))} rows={2} placeholder="Ej: Enviar cotización el viernes"/>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="secondary" onClick={() => setShowForm(false)}>Cancelar</Button>
          <Button loading={createMutation.isPending} onClick={() => createMutation.mutate(form)}>Guardar visita</Button>
        </div>
      </Modal>
    </div>
  );
}
