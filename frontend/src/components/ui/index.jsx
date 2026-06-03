// src/components/ui/index.jsx
import { clsx } from 'clsx';
import { Loader2, X, AlertCircle } from 'lucide-react';

// ── Badge ────────────────────────────────────────────────
const statusColors = {
  prospecto:          'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
  contactado:         'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  visita_programada:  'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
  visitado:           'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
  cotizado:           'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  negociacion:        'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
  cliente_activo:     'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  cliente_inactivo:   'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400',
  perdido:            'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  lead:               'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
  calificado:         'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  visita:             'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
  cotizacion:         'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  cierre_ganado:      'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  cierre_perdido:     'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  pendiente:          'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  en_progreso:        'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  completada:         'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  cancelada:          'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400',
};

const statusLabels = {
  prospecto:'Prospecto', contactado:'Contactado', visita_programada:'Visita Programada',
  visitado:'Visitado', cotizado:'Cotizado', negociacion:'Negociación',
  cliente_activo:'Cliente Activo', cliente_inactivo:'Inactivo', perdido:'Perdido',
  lead:'Lead', calificado:'Calificado', visita:'Visita', cotizacion:'Cotización',
  cierre_ganado:'Ganado ✓', cierre_perdido:'Perdido ✗',
  pendiente:'Pendiente', en_progreso:'En Progreso', completada:'Completada', cancelada:'Cancelada',
};

export function Badge({ status, label, className }) {
  return (
    <span className={clsx('inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
      statusColors[status] || 'bg-gray-100 text-gray-700', className)}>
      {label || statusLabels[status] || status}
    </span>
  );
}

// ── Button ────────────────────────────────────────────────
const btnVariants = {
  primary:   'bg-brand-600 hover:bg-brand-700 text-white shadow-sm',
  secondary: 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700',
  danger:    'bg-red-600 hover:bg-red-700 text-white',
  ghost:     'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800',
};
const btnSizes = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-base',
};

export function Button({ variant='primary', size='md', loading, disabled, className, children, icon: Icon, ...props }) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={clsx('inline-flex items-center gap-2 rounded-lg font-medium transition-all focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed',
        btnVariants[variant], btnSizes[size], className)}
    >
      {loading ? <Loader2 size={14} className="animate-spin"/> : Icon ? <Icon size={14}/> : null}
      {children}
    </button>
  );
}

// ── Card ──────────────────────────────────────────────────
export function Card({ className, children, ...props }) {
  return (
    <div {...props} className={clsx('bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-card', className)}>
      {children}
    </div>
  );
}

// ── Input ─────────────────────────────────────────────────
export function Input({ label, error, className, ...props }) {
  return (
    <div className="space-y-1">
      {label && <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">{label}</label>}
      <input
        {...props}
        className={clsx(
          'w-full px-3 py-2 rounded-lg border text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 transition-colors',
          'focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent',
          error ? 'border-red-400' : 'border-slate-200 dark:border-slate-700',
          className
        )}
      />
      {error && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle size={12}/>{error}</p>}
    </div>
  );
}

// ── Select ────────────────────────────────────────────────
export function Select({ label, error, className, children, ...props }) {
  return (
    <div className="space-y-1">
      {label && <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">{label}</label>}
      <select
        {...props}
        className={clsx(
          'w-full px-3 py-2 rounded-lg border text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white transition-colors',
          'focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent',
          error ? 'border-red-400' : 'border-slate-200 dark:border-slate-700',
          className
        )}
      >
        {children}
      </select>
    </div>
  );
}

// ── Textarea ──────────────────────────────────────────────
export function Textarea({ label, error, className, ...props }) {
  return (
    <div className="space-y-1">
      {label && <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">{label}</label>}
      <textarea
        {...props}
        className={clsx(
          'w-full px-3 py-2 rounded-lg border text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 transition-colors resize-none',
          'focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent',
          error ? 'border-red-400' : 'border-slate-200 dark:border-slate-700',
          className
        )}
      />
    </div>
  );
}

// ── Modal ─────────────────────────────────────────────────
export function Modal({ open, onClose, title, children, size = 'md' }) {
  if (!open) return null;
  const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm"/>
      <div
        className={clsx('relative w-full bg-white dark:bg-slate-900 rounded-2xl shadow-2xl overflow-hidden', widths[size])}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
            <X size={18}/>
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

// ── Spinner ───────────────────────────────────────────────
export function Spinner({ className }) {
  return <Loader2 className={clsx('animate-spin text-brand-600', className)} size={24}/>;
}

// ── EmptyState ────────────────────────────────────────────
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      {Icon && <div className="mb-4 p-4 rounded-2xl bg-slate-100 dark:bg-slate-800"><Icon size={32} className="text-slate-400"/></div>}
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">{title}</h3>
      {description && <p className="text-sm text-slate-500 mb-4">{description}</p>}
      {action}
    </div>
  );
}

// ── KPI Card ─────────────────────────────────────────────
export function KpiCard({ title, value, subtitle, icon: Icon, color = 'brand', trend }) {
  const colors = {
    brand:  'bg-brand-50 dark:bg-brand-950/30 text-brand-600 dark:text-brand-400',
    green:  'bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400',
    amber:  'bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400',
    red:    'bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400',
    blue:   'bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400',
  };
  return (
    <Card className="p-5 hover:shadow-card-hover transition-shadow">
      <div className="flex items-start justify-between">
        <div className={clsx('p-2.5 rounded-xl', colors[color])}>
          {Icon && <Icon size={20}/>}
        </div>
        {trend !== undefined && (
          <span className={clsx('text-xs font-medium', trend >= 0 ? 'text-green-600' : 'text-red-500')}>
            {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
          </span>
        )}
      </div>
      <div className="mt-4">
        <div className="text-2xl font-bold text-slate-900 dark:text-white">{value}</div>
        <div className="text-sm font-medium text-slate-600 dark:text-slate-400 mt-0.5">{title}</div>
        {subtitle && <div className="text-xs text-slate-400 mt-0.5">{subtitle}</div>}
      </div>
    </Card>
  );
}

// ── Alert Badge (para alertas de clientes) ───────────────
export function AlertBadge({ type, level, days }) {
  const colors = {
    azul:     'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    amarillo: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    rojo:     'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 border-red-200 dark:border-red-800',
  };
  const dots = { azul: '🔵', amarillo: '🟡', rojo: '🔴' };
  const label = type === 'nunca_visitado' ? 'Sin visita' : 'Sin seguimiento';
  return (
    <span className={clsx('inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border', colors[level])}>
      {dots[level]} {label} · {days}d
    </span>
  );
}
