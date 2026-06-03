// src/pages/Reports.jsx
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, FunnelChart, Funnel, LabelList, Cell, PieChart, Pie } from 'recharts';
import { Download, BarChart3, Users, TrendingUp, Filter } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { clsx } from 'clsx';
import api from '../utils/api';
import { Card, Button, Select, Spinner } from '../components/ui';

const REPORT_TYPES = [
  { id: 'productivity',   label: 'Productividad por vendedor', icon: Users },
  { id: 'visits',         label: 'Visitas realizadas',         icon: BarChart3 },
  { id: 'funnel',         label: 'Embudo comercial',           icon: TrendingUp },
  { id: 'clients_status', label: 'Estados de clientes',        icon: Filter },
];

const STATUS_COLORS = {
  prospecto:'#94a3b8', contactado:'#60a5fa', visita_programada:'#818cf8',
  visitado:'#a78bfa', cotizado:'#fbbf24', negociacion:'#fb923c',
  cliente_activo:'#4ade80', cliente_inactivo:'#cbd5e1', perdido:'#f87171',
};

const STAGE_COLORS = {
  lead:'#94a3b8', calificado:'#60a5fa', visita:'#818cf8',
  cotizacion:'#fbbf24', negociacion:'#fb923c',
  cierre_ganado:'#4ade80', cierre_perdido:'#f87171',
};

function exportCSV(data, filename) {
  if (!data?.length) return;
  const keys = Object.keys(data[0]);
  const csv  = [keys.join(','), ...data.map(r => keys.map(k => JSON.stringify(r[k] ?? '')).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a'); a.href = url; a.download = filename + '.csv'; a.click();
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const now = new Date();
  const [type, setType]   = useState('productivity');
  const [from, setFrom]   = useState(format(new Date(now.getFullYear(), now.getMonth(), 1), 'yyyy-MM-dd'));
  const [to, setTo]       = useState(format(now, 'yyyy-MM-dd'));

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['report', type, from, to],
    queryFn: () => api.get('/dashboard/reports', { params: { type, from, to } }).then(r => r.data),
  });

  const report = data?.report || [];

  const renderChart = () => {
    if (!report.length) return (
      <div className="flex flex-col items-center justify-center h-48 text-slate-400">
        <BarChart3 size={32} className="mb-2 opacity-30"/>
        <p className="text-sm">Sin datos para el período seleccionado</p>
      </div>
    );

    if (type === 'productivity') return (
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={report} margin={{ top: 5, right: 20, bottom: 20, left: 0 }}>
          <XAxis dataKey="full_name" tick={{ fontSize: 11 }} tickLine={false} interval={0} angle={-25} textAnchor="end"/>
          <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false}/>
          <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,.15)' }}/>
          <Bar dataKey="visits"      name="Visitas"       fill="#6654fb" radius={[4,4,0,0]}/>
          <Bar dataKey="new_clients" name="Clientes nuevos" fill="#4ade80" radius={[4,4,0,0]}/>
          <Bar dataKey="won_opps"    name="Ops. ganadas"  fill="#fbbf24" radius={[4,4,0,0]}/>
        </BarChart>
      </ResponsiveContainer>
    );

    if (type === 'clients_status') {
      const pieData = report.map(r => ({ name: r.status, value: parseInt(r.count), color: STATUS_COLORS[r.status] || '#94a3b8' }));
      return (
        <div className="flex flex-col md:flex-row items-center gap-8">
          <ResponsiveContainer width={240} height={240}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" outerRadius={100} paddingAngle={2} dataKey="value">
                {pieData.map((e, i) => <Cell key={i} fill={e.color}/>)}
              </Pie>
              <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }}/>
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-2 flex-1">
            {pieData.map((e, i) => (
              <div key={i} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: e.color }}/>
                  <span className="capitalize text-slate-600 dark:text-slate-400">{e.name.replace('_',' ')}</span>
                </span>
                <span className="font-bold text-slate-900 dark:text-white">{e.value}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (type === 'funnel') {
      const funnelData = report.map(r => ({
        name: r.stage.replace('_',' '), value: parseInt(r.count), amount: parseFloat(r.amount),
        fill: STAGE_COLORS[r.stage] || '#94a3b8'
      }));
      return (
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={funnelData} layout="vertical" margin={{ left: 20 }}>
            <XAxis type="number" tick={{ fontSize: 11 }} tickLine={false}/>
            <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} tickLine={false} width={90}/>
            <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12, border: 'none' }}/>
            <Bar dataKey="value" name="Oportunidades" radius={[0,4,4,0]}>
              {funnelData.map((e, i) => <Cell key={i} fill={e.fill}/>)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      );
    }

    if (type === 'visits') return (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-slate-500 uppercase border-b border-slate-200 dark:border-slate-800">
              <th className="py-2 text-left">Empresa</th>
              <th className="py-2 text-left">Vendedor</th>
              <th className="py-2 text-left">Fecha</th>
              <th className="py-2 text-left">Resultado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {report.slice(0, 50).map(v => (
              <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="py-2 font-medium text-slate-900 dark:text-white">{v.razon_social}</td>
                <td className="py-2 text-slate-500">{v.user_name}</td>
                <td className="py-2 text-slate-500">{format(new Date(v.visited_at), 'dd/MM/yyyy HH:mm', { locale: es })}</td>
                <td className="py-2 capitalize text-slate-500">{v.result?.replace('_',' ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Reportes</h1>
          <p className="text-sm text-slate-500">Análisis y métricas comerciales</p>
        </div>
        <Button variant="secondary" icon={Download} onClick={() => exportCSV(report, type + '_' + from)}>
          Exportar CSV
        </Button>
      </div>

      {/* Report type tabs */}
      <div className="flex flex-wrap gap-2">
        {REPORT_TYPES.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setType(id)}
            className={clsx('flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all border',
              type === id
                ? 'bg-brand-600 text-white border-brand-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-brand-300')}>
            <Icon size={14}/>{label}
          </button>
        ))}
      </div>

      {/* Date filters */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="text-sm text-slate-500 font-medium">Desde</label>
            <input type="date" value={from} onChange={e => setFrom(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"/>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm text-slate-500 font-medium">Hasta</label>
            <input type="date" value={to} onChange={e => setTo(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"/>
          </div>
        </div>
      </Card>

      {/* Chart area */}
      <Card className="p-6">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-5">
          {REPORT_TYPES.find(r => r.id === type)?.label}
        </h3>
        {isLoading ? <div className="flex justify-center py-12"><Spinner/></div> : renderChart()}
      </Card>

      {/* Summary table for productivity */}
      {type === 'productivity' && report.length > 0 && (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-slate-500 uppercase border-b border-slate-200 dark:border-slate-800">
                <th className="px-5 py-3 text-left">Vendedor</th>
                <th className="px-5 py-3 text-right">Visitas</th>
                <th className="px-5 py-3 text-right">Clientes nuevos</th>
                <th className="px-5 py-3 text-right">Ops. ganadas</th>
                <th className="px-5 py-3 text-right">Monto vendido</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {report.map(r => (
                <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">{r.full_name}</td>
                  <td className="px-5 py-3 text-right text-slate-600 dark:text-slate-400">{r.visits}</td>
                  <td className="px-5 py-3 text-right text-slate-600 dark:text-slate-400">{r.new_clients}</td>
                  <td className="px-5 py-3 text-right text-slate-600 dark:text-slate-400">{r.won_opps}</td>
                  <td className="px-5 py-3 text-right font-semibold text-green-600 dark:text-green-400">
                    ${Number(r.sold || 0).toLocaleString('es-AR')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
