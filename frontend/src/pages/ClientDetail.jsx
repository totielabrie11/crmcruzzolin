// src/pages/ClientDetail.jsx
import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Edit, MapPin, Phone, Mail, Building2, Calendar, MessageSquare, TrendingUp, CheckSquare, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { clsx } from 'clsx';
import api from '../utils/api';
import { Card, Badge, AlertBadge, Button, Spinner, Modal, Input, Select, Textarea } from '../components/ui';
import ClientForm from '../components/clients/ClientForm';

const activityIcons = {
  visit:     { icon: MapPin,        color: 'bg-purple-100 text-purple-600 dark:bg-purple-900/40 dark:text-purple-400' },
  activity:  { icon: MessageSquare, color: 'bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400' },
  task:      { icon: CheckSquare,   color: 'bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-400' },
};

export default function ClientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [showEdit, setShowEdit] = useState(false);
  const [showActivity, setShowActivity] = useState(false);
  const [actForm, setActForm] = useState({ type: 'llamada', subject: '', notes: '', duration_min: '' });
  const [activeTab, setActiveTab] = useState('timeline');

  const { data, isLoading } = useQuery({
    queryKey: ['client', id],
    queryFn: () => api.get(`/clients/${id}`).then(r => r.data),
  });
  const { data: timelineData } = useQuery({
    queryKey: ['client-timeline', id],
    queryFn: () => api.get(`/clients/${id}/timeline`).then(r => r.data),
  });
  const { data: alertsData } = useQuery({
    queryKey: ['client-alerts'],
    queryFn: () => api.get('/clients/stats/alerts').then(r => r.data),
  });
  const { data: oppsData } = useQuery({
    queryKey: ['client-opps', id],
    queryFn: () => api.get('/opportunities', { params: { client_id: id } }).then(r => r.data),
  });

  const activityMutation = useMutation({
    mutationFn: (d) => api.post('/activities', { ...d, client_id: id }),
    onSuccess: () => { qc.invalidateQueries(['client-timeline', id]); setShowActivity(false); },
  });

  if (isLoading) return <div className="flex justify-center py-16"><Spinner/></div>;

  const client   = data?.client;
  const timeline = timelineData?.timeline || [];
  const opps     = oppsData?.opportunities || [];
  const alert    = (alertsData?.alerts || []).find(a => a.id === id);

  if (!client) return <div className="p-6 text-slate-500">Cliente no encontrado</div>;

  const infoRows = [
    { icon: Building2, label: 'CUIT',    value: client.cuit },
    { icon: Building2, label: 'Rubro',   value: client.rubro },
    { icon: MapPin,    label: 'Dirección', value: [client.direccion, client.ciudad, client.provincia].filter(Boolean).join(', ') },
    { icon: Phone,     label: 'Teléfono', value: client.contacto_telefono },
    { icon: Mail,      label: 'Email',    value: client.contacto_email },
  ].filter(r => r.value);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <button onClick={() => navigate(-1)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-slate-500">
          <ArrowLeft size={18}/>
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">{client.razon_social}</h1>
            <Badge status={client.status}/>
            {client.categoria && <span className="text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-full font-medium">Cat. {client.categoria}</span>}
            {alert && <AlertBadge type={alert.alert_type} level={alert.alert_level} days={alert.days_since}/>}
          </div>
          {client.nombre_comercial && <p className="text-sm text-slate-500 mt-0.5">{client.nombre_comercial}</p>}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={Plus} size="sm" onClick={() => setShowActivity(true)}>Actividad</Button>
          <Button variant="secondary" icon={Edit} size="sm" onClick={() => setShowEdit(true)}>Editar</Button>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Left: Info */}
        <div className="space-y-4">
          <Card className="p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Información</h3>
            {infoRows.map((r, i) => (
              <div key={i} className="flex items-start gap-3">
                <r.icon size={14} className="text-slate-400 mt-0.5 flex-shrink-0"/>
                <div>
                  <p className="text-xs text-slate-400">{r.label}</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{r.value}</p>
                </div>
              </div>
            ))}
            {client.contacto_nombre && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs text-slate-400 mb-1">Contacto principal</p>
                <p className="text-sm font-medium text-slate-900 dark:text-white">{client.contacto_nombre}</p>
                {client.contacto_cargo && <p className="text-xs text-slate-400">{client.contacto_cargo}</p>}
              </div>
            )}
          </Card>

          <Card className="p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Comercial</h3>
            {client.potencial_compra && (
              <div>
                <p className="text-xs text-slate-400">Potencial</p>
                <p className="text-sm capitalize text-slate-700 dark:text-slate-300">{client.potencial_compra}</p>
              </div>
            )}
            {client.facturacion_estimada && (
              <div>
                <p className="text-xs text-slate-400">Facturación estimada</p>
                <p className="text-sm font-bold text-green-600 dark:text-green-400">${Number(client.facturacion_estimada).toLocaleString('es-AR')}</p>
              </div>
            )}
            {client.assigned_name && (
              <div>
                <p className="text-xs text-slate-400">Responsable</p>
                <p className="text-sm text-slate-700 dark:text-slate-300">{client.assigned_name}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-slate-400">Última visita</p>
              <p className="text-sm text-slate-700 dark:text-slate-300">
                {client.last_visit_at ? format(new Date(client.last_visit_at), 'dd/MM/yyyy', { locale: es }) : 'Sin visitas'}
              </p>
            </div>
          </Card>

          {/* Observations */}
          {client.observaciones && (
            <Card className="p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Observaciones</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{client.observaciones}</p>
            </Card>
          )}
        </div>

        {/* Right: Timeline + Opportunities */}
        <div className="md:col-span-2 space-y-4">
          {/* Opportunities */}
          {opps.length > 0 && (
            <Card className="p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">Oportunidades ({opps.length})</h3>
              <div className="space-y-2">
                {opps.map(o => (
                  <div key={o.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">{o.title}</p>
                      <Badge status={o.stage} className="mt-1"/>
                    </div>
                    <div className="text-right">
                      {o.amount > 0 && <p className="text-sm font-bold text-green-600">${Number(o.amount).toLocaleString('es-AR')}</p>}
                      {o.probability && <p className="text-xs text-slate-400">{o.probability}%</p>}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Timeline */}
          <Card className="p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-4">Historial de actividades</h3>
            {timeline.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-sm">Sin actividades registradas aún</div>
            ) : (
              <div className="relative">
                <div className="absolute left-4 top-0 bottom-0 w-px bg-slate-200 dark:bg-slate-700"/>
                <div className="space-y-4">
                  {timeline.map((item, i) => {
                    const cfg = activityIcons[item.type] || activityIcons.activity;
                    const Icon = cfg.icon;
                    const date = item.occurred_at || item.created_at;
                    return (
                      <div key={item.id || i} className="flex gap-4 relative">
                        <div className={clsx('w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 z-10', cfg.color)}>
                          <Icon size={14}/>
                        </div>
                        <div className="flex-1 min-w-0 pb-1">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              {item.type === 'visit' && (
                                <>
                                  <p className="text-sm font-medium text-slate-900 dark:text-white">Visita registrada</p>
                                  {item.result && <p className="text-xs text-slate-500 capitalize">Resultado: {item.result.replace('_',' ')}</p>}
                                  {item.observations && <p className="text-sm text-slate-500 mt-1">{item.observations}</p>}
                                </>
                              )}
                              {item.type === 'activity' && (
                                <>
                                  <p className="text-sm font-medium text-slate-900 dark:text-white capitalize">{item.activity_type?.replace('_',' ')}{item.subject ? ': ' + item.subject : ''}</p>
                                  {item.notes && <p className="text-sm text-slate-500 mt-1">{item.notes}</p>}
                                </>
                              )}
                              {item.type === 'task' && (
                                <>
                                  <p className="text-sm font-medium text-slate-900 dark:text-white">{item.title}</p>
                                  <Badge status={item.status} className="mt-1"/>
                                </>
                              )}
                            </div>
                            {date && <p className="text-xs text-slate-400 flex-shrink-0">{format(new Date(date), 'dd/MM/yy', { locale: es })}</p>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Edit modal */}
      <ClientForm open={showEdit} onClose={() => setShowEdit(false)} initial={client}
        onSuccess={() => { setShowEdit(false); qc.invalidateQueries(['client', id]); }}/>

      {/* Activity modal */}
      <Modal open={showActivity} onClose={() => setShowActivity(false)} title="Registrar actividad">
        <div className="space-y-4">
          <Select label="Tipo" value={actForm.type} onChange={e => setActForm(f=>({...f,type:e.target.value}))}>
            {['llamada','email','whatsapp','reunion','tarea','nota'].map(t => (
              <option key={t} value={t} className="capitalize">{t}</option>
            ))}
          </Select>
          <Input label="Asunto" value={actForm.subject} onChange={e => setActForm(f=>({...f,subject:e.target.value}))}/>
          <Textarea label="Notas" value={actForm.notes} onChange={e => setActForm(f=>({...f,notes:e.target.value}))} rows={3}/>
          <Input label="Duración (min)" type="number" value={actForm.duration_min} onChange={e => setActForm(f=>({...f,duration_min:e.target.value}))}/>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="secondary" onClick={() => setShowActivity(false)}>Cancelar</Button>
          <Button loading={activityMutation.isPending} onClick={() => activityMutation.mutate(actForm)}>Guardar</Button>
        </div>
      </Modal>
    </div>
  );
}
