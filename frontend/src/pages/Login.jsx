// frontend/src/pages/Login.jsx — CON GOOGLE OAUTH
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { TrendingUp, Shield, Lock } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';

export default function Login() {
  const navigate  = useNavigate();
  const { loginWithGoogle, user } = useAuthStore();
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const [status,   setStatus]   = useState(''); // 'pending' | 'blocked' | 'rejected'

  // Si ya está logueado redirigir
  useEffect(() => { if (user) navigate('/dashboard'); }, [user]);

  // Cargar Google Identity SDK
  useEffect(() => {
    const script = document.createElement('script');
    script.src   = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGoogleButton;
    document.head.appendChild(script);
    return () => document.head.removeChild(script);
  }, []);

  const initGoogleButton = () => {
    if (!window.google) return;
    window.google.accounts.id.initialize({
      client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
      callback:  handleGoogleResponse,
      auto_select: false,
    });
    window.google.accounts.id.renderButton(
      document.getElementById('google-btn'),
      {
        theme: 'outline',
        size: 'large',
        width: 320,
        text: 'continue_with',
        locale: 'es',
        shape: 'rectangular',
      }
    );
  };

  const handleGoogleResponse = async ({ credential }) => {
    setLoading(true);
    setError('');
    setStatus('');
    try {
      const result = await loginWithGoogle(credential);
      if (result.status === 'pending') { setStatus('pending'); return; }
      if (result.status === 'blocked') { setStatus('blocked'); return; }
      navigate('/dashboard');
    } catch (err) {
      const errCode = err.response?.data?.error;
      if (errCode === 'pending') { setStatus('pending'); return; }
      if (errCode === 'blocked') { setStatus('blocked'); return; }
      if (errCode === 'rejected') { setStatus('rejected'); return; }
      setError(err.response?.data?.message || 'Error al iniciar sesión con Google');
    } finally {
      setLoading(false);
    }
  };

  // ── Pantalla: pendiente ────────────────────────────────
  if (status === 'pending') return <StatusScreen type="pending"/>;
  if (status === 'blocked') return <StatusScreen type="blocked"/>;
  if (status === 'rejected') return <StatusScreen type="rejected"/>;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-brand-950 to-slate-900 flex items-center justify-center p-4">
      {/* Background pattern */}
      <div className="absolute inset-0 opacity-5" style={{
        backgroundImage: `radial-gradient(circle at 2px 2px, white 1px, transparent 0)`,
        backgroundSize: '40px 40px'
      }}/>

      <div className="relative w-full max-w-md">
        {/* Card */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
          {/* Header gradiente */}
          <div className="bg-gradient-to-r from-brand-600 to-brand-700 px-8 py-8 text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white/20 backdrop-blur mb-4">
              <TrendingUp size={28} className="text-white"/>
            </div>
            <h1 className="text-2xl font-bold text-white">CRM Cruzzolin</h1>
            <p className="text-brand-200 text-sm mt-1">Sistema de gestión comercial</p>
          </div>

          {/* Body */}
          <div className="px-8 py-8">
            <div className="text-center mb-8">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Bienvenido</h2>
              <p className="text-sm text-slate-500 mt-1">Ingresá con tu cuenta de Google corporativa</p>
            </div>

            {error && (
              <div className="mb-5 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-sm text-red-600 text-center">
                {error}
              </div>
            )}

            {/* Google button container */}
            <div className="flex justify-center mb-6">
              {loading ? (
                <div className="flex items-center gap-3 px-6 py-3 rounded-lg border border-slate-200 text-slate-500 text-sm">
                  <div className="w-4 h-4 border-2 border-brand-600 border-t-transparent rounded-full animate-spin"/>
                  Verificando cuenta…
                </div>
              ) : (
                <div id="google-btn"/>
              )}
            </div>

            {/* Security badge */}
            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
              <Shield size={16} className="text-green-500 flex-shrink-0"/>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Acceso seguro mediante Google OAuth 2.0. Tus credenciales nunca son almacenadas.
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="px-8 pb-6 text-center">
            <p className="text-xs text-slate-400">
              © {new Date().getFullYear()} Cruzzolin · Solo usuarios autorizados
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Pantallas de estado ────────────────────────────────────
function StatusScreen({ type }) {
  const navigate = useNavigate();
  const { logout } = useAuthStore();

  const configs = {
    pending: {
      emoji: '⏳',
      title: 'Solicitud enviada',
      message: 'Tu solicitud de acceso fue recibida.\nUn administrador debe aprobar tu cuenta antes de que puedas ingresar.',
      sub: 'Te notificaremos cuando tu cuenta sea aprobada.',
      color: 'text-amber-600',
      bg: 'from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20',
    },
    blocked: {
      emoji: '🚫',
      title: 'Cuenta bloqueada',
      message: 'Tu cuenta ha sido bloqueada por un administrador.',
      sub: 'Si crees que esto es un error, contactá a: asesormotores@cruzzolin.com.ar',
      color: 'text-red-600',
      bg: 'from-red-50 to-rose-50 dark:from-red-950/20 dark:to-rose-950/20',
    },
    rejected: {
      emoji: '❌',
      title: 'Acceso denegado',
      message: 'Tu solicitud de acceso fue rechazada.',
      sub: 'Si crees que esto es un error, contactá a: asesormotores@cruzzolin.com.ar',
      color: 'text-red-600',
      bg: 'from-red-50 to-rose-50 dark:from-red-950/20 dark:to-rose-950/20',
    },
  };

  const c = configs[type];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-8 max-w-md w-full text-center border border-slate-200 dark:border-slate-800">
        <div className={`inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br ${c.bg} mb-5`}>
          <span className="text-4xl">{c.emoji}</span>
        </div>
        <h2 className={`text-xl font-bold mb-3 ${c.color}`}>{c.title}</h2>
        <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed whitespace-pre-line mb-2">
          {c.message}
        </p>
        <p className="text-xs text-slate-400 mb-6">{c.sub}</p>
        <button
          onClick={() => { logout(); navigate('/login'); }}
          className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
          Volver al inicio
        </button>
      </div>
    </div>
  );
}
