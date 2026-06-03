// src/pages/Objectives.jsx
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Target, TrendingUp, Users, MapPin, DollarSign, Trophy } from 'lucide-react';
import { clsx } from 'clsx';
import api from '../utils/api';
import { Card, Spinner } from '../components/ui';
import { useAuthStore } from '../stores/authStore';

function ProgressBar({ pct, color }) {
  const barColor = {
    rojo:     'bg-red-500',
    amarillo: 'bg-amber-400',
    verde:    'bg-green-500',
    azul:     'bg-blue-500',
  }[color] || 'bg-slate-400';

  const bgColor = {
    rojo:     'bg-red-100 dark:bg-red-950/30',
    amarillo: 'bg-amber-100 dark:bg-amber-950/30',
    verde:    'bg-green-100 dark:bg-green-950/30',
    azul:     'bg-blue-100 dark:bg-blue-950/30',
  }[color] || 'bg-slate-100';

  return (
    <div className={clsx('w-full rounded-full h-2', bgColor)}>
      <div
        className={clsx('h-2 rounded-full transition-all duration-700', barColor)}
        style={{ width: `${Math.min(pct, 100)}%` }}
      />
    </div>
  );
}

function ObjectiveRow({ icon: Icon, label, actual, target, pct, color }) {
  const textColors = { rojo:'text-red-600', amarillo:'text-amber-600', verde:'text-green-600', azul:'text-blue-600' };
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon size={15} className="text-slate-400"/>
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{label}</span>
        </div>
        <div className="text-right">
          <span className={clsx('text-sm font-bold', textColors[color])}>{actual}</span>
          <span className="text-xs text-slate-400"> / {target}</span>
          <span className={clsx('ml-2 text-xs font-semibold', textColors[color])}>{pct}%</span>
        </div>
      </div>
      <ProgressBar pct={pct} color={color}/>
    </div>
  );
}

function SemaforoIcon({ color }) {
  const configs = {
    rojo:     { emoji: '🔴', label: 'Atención requerida', bg: 'bg-red-50 dark:bg-red-950/30', border: 'border-red-200 dark:border-red-800', text: 'text-red-700 dark:text-red-400' },
    amarillo: { emoji: '🟡', label: 'En camino',          bg: 'bg-amber-50 dark:bg-amber-950/30', border: 'border-amber-200 dark:border-amber-800', text: 'text-amber-700 dark:text-amber-400' },
    verde:    { emoji: '🟢', label: '¡Buen ritmo!',       bg: 'bg-green-50 dark:bg-green-950/30', border: 'border-green-200 dark:border-green-800', text: 'text-green-700 dark:text-green-400' },
    azul:     { emoji: '🔵', label: '¡Objetivo superado!',bg: 'bg-blue-50 dark:bg-blue-950/30',  border: 'border-blue-200 dark:border-blue-800',  text: 'text-blue-700 dark:text-blue-400' },
  };
  const c = configs[color] || configs.rojo;
  return (
    <div className={clsx('flex items-center gap-3 px-4 py-3 rounded-xl border', c.bg, c.border)}>
      <span className="text-2xl">{c.emoji}</span>
      <div>
        <p className={clsx('text-sm font-bold', c.text)}>{c.label}</p>
        <p className="text-xs text-slate-400">Estado del período</p>
      </div>
    </div>
  );
}

export default function Objectives() {
  const { user }  = useAuthStore();
  const now       = new Date();
  const [year, setYear]   = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const { data, isLoading } = useQuery({
    queryKey: ['objectives', year, month],
    queryFn: () => api.get('/objectives', { params: { year, month } }).then(r => r.data),
  });

  const { data: teamData } = useQuery({
    queryKey: ['objectives-team', year, month],
    queryFn: () => api.get('/objectives/team', { params: { year, month } }).then(r => r.data),
    enabled: user?.role !== 'vendedor',
  });

  const months = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

  const pctColor = (pct) => pct >= 100 ? 'azul' : pct >= 80 ? 'verde' : pct >= 41 ? 'amarillo' : 'rojo';

  if (isLoading) return <div className="flex justify-center py-16"><Spinner/></div>;

  const { progress = {}, semaforo, avg_pct = 0 } = data || {};

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Objetivos mensuales</h1>
          <p className="text-sm text-slate-500">{months[month-1]} {year}</p>
        </div>
        {/* Period selector */}
        <div className="flex gap-2">
          <select value={month} onChange={e => setMonth(parseInt(e.target.value))}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500">
            {months.map((m,i) => <option key={i} value={i+1}>{m}</option>)}
          </select>
          <select value={year} onChange={e => setYear(parseInt(e.target.value))}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500">
            {[now.getFullYear()-1, now.getFullYear(), now.getFullYear()+1].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {/* Hero progress card */}
      <Card className="p-6">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Progreso general</h2>
            <p className="text-sm text-slate-500">{user?.full_name}</p>
          </div>
          <div className="text-right">
            <div className={clsx('text-4xl font-black', {
              'text-red-500': semaforo === 'rojo',
              'text-amber-500': semaforo === 'amarillo',
              'text-green-500': semaforo === 'verde',
              'text-blue-500': semaforo === 'azul',
            })}>{avg_pct}%</div>
            <p className="text-xs text-slate-400">promedio general</p>
          </div>
        </div>

        <div className="mb-4">
          <ProgressBar pct={avg_pct} color={semaforo}/>
        </div>

        <SemaforoIcon color={semaforo}/>

        {/* Range legend */}
        <div className="flex gap-4 mt-4 text-xs text-slate-400">
          <span className="flex items-center gap-1">🔴 0-40%</span>
          <span className="flex items-center gap-1">🟡 41-79%</span>
          <span className="flex items-center gap-1">🟢 80-99%</span>
          <span className="flex items-center gap-1">🔵 100%+</span>
        </div>
      </Card>

      {/* Individual objectives */}
      <Card className="p-6 space-y-5">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Desglose por objetivo</h3>
        {progress.visits && (
          <ObjectiveRow icon={MapPin} label="Visitas realizadas"
            actual={progress.visits.actual} target={progress.visits.target} pct={progress.visits.pct}
            color={pctColor(progress.visits.pct)}/>
        )}
        {progress.new_clients && (
          <ObjectiveRow icon={Users} label="Clientes nuevos"
            actual={progress.new_clients.actual} target={progress.new_clients.target} pct={progress.new_clients.pct}
            color={pctColor(progress.new_clients.pct)}/>
        )}
        {progress.opportunities && (
          <ObjectiveRow icon={TrendingUp} label="Oportunidades generadas"
            actual={progress.opportunities.actual} target={progress.opportunities.target} pct={progress.opportunities.pct}
            color={pctColor(progress.opportunities.pct)}/>
        )}
        {progress.amount && (
          <ObjectiveRow icon={DollarSign} label="Monto potencial"
            actual={`$${((progress.amount.actual||0)/1000).toFixed(0)}k`}
            target={`$${((progress.amount.target||0)/1000).toFixed(0)}k`}
            pct={progress.amount.pct} color={pctColor(progress.amount.pct)}/>
        )}
        {progress.sold && (
          <ObjectiveRow icon={Trophy} label="Monto vendido"
            actual={`$${((progress.sold.actual||0)/1000).toFixed(0)}k`}
            target={`$${((progress.sold.target||0)/1000).toFixed(0)}k`}
            pct={progress.sold.pct} color={pctColor(progress.sold.pct)}/>
        )}
      </Card>

      {/* Team table - admin/supervisor */}
      {user?.role !== 'vendedor' && teamData?.team?.length > 0 && (
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Equipo — {months[month-1]} {year}</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-slate-500 uppercase border-b border-slate-200 dark:border-slate-800">
                  <th className="px-5 py-3 text-left">Vendedor</th>
                  <th className="px-5 py-3 text-left">Visitas</th>
                  <th className="px-5 py-3 text-left">Meta</th>
                  <th className="px-5 py-3 text-left">Progreso</th>
                  <th className="px-5 py-3 text-left">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {teamData.team.map(({ user: u, actual_visits, objective, visits_pct }) => (
                  <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">{u.full_name}</td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-400">{actual_visits}</td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-400">{objective.target_visits || '—'}</td>
                    <td className="px-5 py-3 w-32">
                      <div className="space-y-1">
                        <ProgressBar pct={visits_pct} color={pctColor(visits_pct)}/>
                        <span className="text-xs text-slate-400">{visits_pct}%</span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      {['🔴','🟡','🟢','🔵'][['rojo','amarillo','verde','azul'].indexOf(pctColor(visits_pct))]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
