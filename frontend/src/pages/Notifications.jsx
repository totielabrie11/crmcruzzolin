// src/pages/Notifications.jsx
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { clsx } from 'clsx';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { Card, Button, Spinner, EmptyState } from '../components/ui';

const typeColors = {
  alerta_roja:  'border-l-red-500',
  alerta_amarilla: 'border-l-amber-400',
  default:      'border-l-brand-500',
};

export default function Notifications() {
  const qc       = useQueryClient();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get('/notifications').then(r => r.data),
  });

  const readAllMutation = useMutation({
    mutationFn: () => api.patch('/notifications/read-all'),
    onSuccess: () => qc.invalidateQueries(['notifications']),
  });

  const readOneMutation = useMutation({
    mutationFn: (id) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries(['notifications']),
  });

  const notifs = data?.notifications || [];

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Notificaciones</h1>
          {data?.unread > 0 && <p className="text-sm text-slate-500">{data.unread} sin leer</p>}
        </div>
        {data?.unread > 0 && (
          <Button variant="secondary" size="sm" icon={CheckCheck} onClick={() => readAllMutation.mutate()}>
            Marcar todas como leídas
          </Button>
        )}
      </div>

      {isLoading ? <div className="flex justify-center py-16"><Spinner/></div>
        : notifs.length === 0 ? (
          <EmptyState icon={Bell} title="Sin notificaciones" description="Estás al día. Aquí aparecerán alertas y avisos del sistema."/>
        ) : (
          <div className="space-y-2">
            {notifs.map(n => (
              <Card key={n.id}
                className={clsx('p-4 border-l-4 cursor-pointer transition-all hover:shadow-card-hover',
                  typeColors[n.type] || typeColors.default,
                  !n.is_read && 'bg-brand-50/30 dark:bg-brand-950/10')}
                onClick={() => { if (!n.is_read) readOneMutation.mutate(n.id); if (n.link) navigate(n.link); }}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      {!n.is_read && <span className="w-2 h-2 rounded-full bg-brand-600 flex-shrink-0"/>}
                      <p className={clsx('text-sm font-medium', n.is_read ? 'text-slate-600 dark:text-slate-400' : 'text-slate-900 dark:text-white')}>
                        {n.title}
                      </p>
                    </div>
                    {n.body && <p className="text-xs text-slate-500 mt-1 ml-4">{n.body}</p>}
                  </div>
                  <p className="text-xs text-slate-400 flex-shrink-0">
                    {formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: es })}
                  </p>
                </div>
              </Card>
            ))}
          </div>
        )}
    </div>
  );
}
