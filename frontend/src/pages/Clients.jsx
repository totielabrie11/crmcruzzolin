// src/pages/Clients.jsx
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Filter, Building2, Phone, Mail, MapPin } from 'lucide-react';
import { format } from 'date-fns';
import api from '../utils/api';
import { Button, Badge, AlertBadge, Card, Input, Select, Spinner, EmptyState } from '../components/ui';
import ClientForm from '../components/clients/ClientForm';

const STATUS_OPTIONS = [
  { value: '', label: 'Todos los estados' },
  { value: 'prospecto',         label: 'Prospecto' },
  { value: 'contactado',        label: 'Contactado' },
  { value: 'visita_programada', label: 'Visita Programada' },
  { value: 'visitado',          label: 'Visitado' },
  { value: 'cotizado',          label: 'Cotizado' },
  { value: 'negociacion',       label: 'Negociación' },
  { value: 'cliente_activo',    label: 'Cliente Activo' },
  { value: 'cliente_inactivo',  label: 'Inactivo' },
  { value: 'perdido',           label: 'Perdido' },
];

export default function Clients() {
  const navigate     = useNavigate();
  const qc           = useQueryClient();
  const [search, setSearch]   = useState('');
  const [status, setStatus]   = useState('');
  const [showForm, setShowForm] = useState(false);
  const [page, setPage]       = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['clients', search, status, page],
    queryFn: () => api.get('/clients', { params: { search, status, page, limit: 20 } }).then(r => r.data),
    keepPreviousData: true,
  });

  const { data: alertsData } = useQuery({
    queryKey: ['client-alerts'],
    queryFn: () => api.get('/clients/stats/alerts').then(r => r.data),
  });

  const alertMap = {};
  (alertsData?.alerts || []).forEach(a => { alertMap[a.id] = a; });

  const clients   = data?.data || [];
  const pagination = data?.pagination || {};

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Clientes</h1>
          <p className="text-sm text-slate-500">{pagination.total || 0} registros</p>
        </div>
        <Button icon={Plus} onClick={() => setShowForm(true)}>Nuevo cliente</Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Buscar por nombre, CUIT, email…"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
        <Select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }} className="w-44">
          {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex justify-center py-16"><Spinner/></div>
      ) : clients.length === 0 ? (
        <EmptyState icon={Building2} title="Sin clientes" description="Crea tu primer cliente o ajustá los filtros."
          action={<Button icon={Plus} onClick={() => setShowForm(true)}>Nuevo cliente</Button>}/>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 uppercase tracking-wider">
                  <th className="px-4 py-3 text-left">Empresa</th>
                  <th className="px-4 py-3 text-left">Contacto</th>
                  <th className="px-4 py-3 text-left">Ubicación</th>
                  <th className="px-4 py-3 text-left">Estado</th>
                  <th className="px-4 py-3 text-left">Alertas</th>
                  <th className="px-4 py-3 text-left">Última visita</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {clients.map(c => {
                  const alert = alertMap[c.id];
                  return (
                    <tr key={c.id}
                      onClick={() => navigate(`/clientes/${c.id}`)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-brand-100 dark:bg-brand-950/40 flex items-center justify-center text-brand-600 dark:text-brand-400 font-bold text-xs flex-shrink-0">
                            {c.razon_social?.[0]?.toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium text-slate-900 dark:text-white">{c.razon_social}</p>
                            {c.nombre_comercial && <p className="text-xs text-slate-400">{c.nombre_comercial}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {c.contacto_nombre && <p className="text-slate-700 dark:text-slate-300">{c.contacto_nombre}</p>}
                        {c.contacto_email  && <p className="text-xs text-slate-400 flex items-center gap-1"><Mail size={10}/>{c.contacto_email}</p>}
                      </td>
                      <td className="px-4 py-3">
                        {(c.ciudad || c.provincia) && (
                          <span className="flex items-center gap-1 text-slate-500 text-xs">
                            <MapPin size={11}/>{c.ciudad}{c.ciudad && c.provincia ? ', ' : ''}{c.provincia}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3"><Badge status={c.status}/></td>
                      <td className="px-4 py-3">
                        {alert && <AlertBadge type={alert.alert_type} level={alert.alert_level} days={alert.days_since}/>}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400">
                        {c.last_visit_at ? format(new Date(c.last_visit_at), 'dd/MM/yyyy') : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">Página {pagination.page} de {pagination.pages}</p>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={page === 1} onClick={() => setPage(p => p-1)}>Anterior</Button>
                <Button variant="secondary" size="sm" disabled={page === pagination.pages} onClick={() => setPage(p => p+1)}>Siguiente</Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Form modal */}
      <ClientForm open={showForm} onClose={() => setShowForm(false)}
        onSuccess={() => { setShowForm(false); qc.invalidateQueries(['clients']); }}/>
    </div>
  );
}
