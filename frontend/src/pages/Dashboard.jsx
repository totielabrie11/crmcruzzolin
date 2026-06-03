// src/pages/Dashboard.jsx
import { useQuery } from '@tanstack/react-query';
import { Building2, MapPin, TrendingUp, CheckSquare, Bell, DollarSign, Users, AlertTriangle } from 'lucide-react';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import api from '../utils/api';
import { KpiCard, Card, Badge, AlertBadge, Spinner, EmptyState } from '../components/ui';
import { useAuthStore } from '../stores/authStore';

const STAGE_COLORS = {
  lead:'#94a3b8', calificado:'#60a5fa', visita:'#818cf8',
  cotizacion:'#fbbf24', negociacion:'#fb923c',
  cierre_ganado:'#4ade80', cierre_perdido:'#f87171'
};

export default function Dashboard() {
  const { user } = useAuthStore();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => api.get('/dashboard/stats').then(r => r.data),
    refetchInterval: 120000,
  });
  const { data: alertsData } = useQuery({
    queryKey: ['client-alerts'],
    queryFn: () => api.get('/clients/stats/alerts').then(r => r.data),
  });

  if (isLoading) return <div className="flex items-center justify-center h-64"><Spinner/></div>;

  const { totals, charts } = data || { totals: {}, charts: {} };
  const alerts = alertsData?.alerts || [];
  const neverVisited = alerts.filter(a => a.alert_type === 'nunca_visitado').slice(0, 5);
  const noFollowup   = alerts.filter(a => a.alert_type === 'sin_seguimiento').slice(0, 5);

  const visitsChartData = (charts.visits_by_day || []).map(v => ({
    day: format(new Date(v.day), 'dd/MM', { locale: es }),
    visitas: parseInt(v.count)
  }));

  const oppsPieData = (charts.opps_by_stage || []).map(o => ({
    name: o.stage, value: parseInt(o.count), color: STAGE_COLORS[o.stage] || '#94a3b8'
  }));

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          Buen {new Date().getHours() < 12 ? 'día' : new Date().getHours() < 18 ? 'tarde' : 'noche'}, {user?.full_name?.split(' ')[0]} 👋
        </h1>
        <p className="text-sm text-slate-500 mt-0.5 capitalize">
          {format(new Date(), "EEEE d 'de' MMMM", { locale: es })}
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard title="Clientes totales"   value={totals.clients       ?? 0} icon={Building2}    color="brand"/>
        <KpiCard title="Prospectos"         value={totals.prospectos    ?? 0} icon={Users}        color="blue"/>
        <KpiCard title="Visitas del mes"    value={totals.visits_month  ?? 0} icon={MapPin}       color="green"/>
        <KpiCard title="Oportunidades"      value={totals.open_opps     ?? 0} icon={TrendingUp}   color="amber"/>
        <KpiCard title="Pipeline total"     value={`$${((totals.pipeline||0)/1000).toFixed(0)}k`} icon={DollarSign} color="green"/>
        <KpiCard title="Tareas pendientes"  value={totals.pending_tasks ?? 0} icon={CheckSquare}  color="amber"/>
        <KpiCard title="Alertas activas"    value={totals.alerts        ?? 0} icon={Bell}         color={totals.alerts > 0 ? 'red' : 'brand'}/>
      </div>

      {/* Charts row */}
      <div className="grid md:grid-cols-3 gap-6">
        {/* Visitas por día */}
        <Card className="md:col-span-2 p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">Visitas — últimos 30 días</h3>
          {visitsChartData.length ? (
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={visitsChartData}>
                <defs>
                  <linearGradient id="vGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#6654fb" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#6654fb" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" tick={{ fontSize: 11 }} tickLine={false}/>
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false}/>
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,.15)' }}/>
                <Area type="monotone" dataKey="visitas" stroke="#6654fb" strokeWidth={2} fill="url(#vGrad)"/>
              </AreaChart>
            </ResponsiveContainer>
          ) : <EmptyState icon={MapPin} title="Sin visitas registradas aún" description="Las visitas aparecerán aquí"/>}
        </Card>

        {/* Pipeline por etapa */}
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">Pipeline por etapa</h3>
          {oppsPieData.length ? (
            <>
              <ResponsiveContainer width="100%" height={140}>
                <PieChart>
                  <Pie data={oppsPieData} cx="50%" cy="50%" innerRadius={40} outerRadius={60} paddingAngle={3} dataKey="value">
                    {oppsPieData.map((entry, i) => <Cell key={i} fill={entry.color}/>)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }}/>
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1.5 mt-2">
                {oppsPieData.map((e, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{background:e.color}}/><span className="capitalize">{e.name.replace('_',' ')}</span></span>
                    <span className="font-semibold">{e.value}</span>
                  </div>
                ))}
              </div>
            </>
          ) : <EmptyState icon={TrendingUp} title="Sin oportunidades" description="Crea tu primer lead"/>}
        </Card>
      </div>

      {/* Alerts section */}
      {(neverVisited.length > 0 || noFollowup.length > 0) && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Nunca visitados */}
          {neverVisited.length > 0 && (
            <Card className="p-5">
              <div className="flex items-center gap-2 mb-4">
                <AlertTriangle size={16} className="text-amber-500"/>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Clientes sin visita</h3>
                <span className="ml-auto text-xs bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 px-2 py-0.5 rounded-full font-medium">{neverVisited.length}</span>
              </div>
              <div className="space-y-2">
                {neverVisited.map(a => (
                  <div key={a.id} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{a.razon_social}</p>
                      <p className="text-xs text-slate-400">{a.ciudad}, {a.provincia}</p>
                    </div>
                    <AlertBadge type={a.alert_type} level={a.alert_level} days={a.days_since}/>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Sin seguimiento */}
          {noFollowup.length > 0 && (
            <Card className="p-5">
              <div className="flex items-center gap-2 mb-4">
                <Bell size={16} className="text-blue-500"/>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Sin seguimiento post-visita</h3>
                <span className="ml-auto text-xs bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 px-2 py-0.5 rounded-full font-medium">{noFollowup.length}</span>
              </div>
              <div className="space-y-2">
                {noFollowup.map(a => (
                  <div key={a.id} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{a.razon_social}</p>
                      <p className="text-xs text-slate-400">{a.ciudad}, {a.provincia}</p>
                    </div>
                    <AlertBadge type={a.alert_type} level={a.alert_level} days={a.days_since}/>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
