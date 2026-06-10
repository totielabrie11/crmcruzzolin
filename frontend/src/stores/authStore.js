// frontend/src/stores/authStore.js — ACTUALIZADO CON GOOGLE
import { create } from 'zustand';
import api from '../utils/api';

export const useAuthStore = create((set) => ({
  user:  JSON.parse(localStorage.getItem('crm_user')  || 'null'),
  token: localStorage.getItem('crm_token') || null,

  // ── Login con Google ──────────────────────────────────
  loginWithGoogle: async (credential) => {
    const { data } = await api.post('/auth/google', { credential });
    if (data.token) {
      localStorage.setItem('crm_token', data.token);
      localStorage.setItem('crm_user',  JSON.stringify(data.user));
      set({ user: data.user, token: data.token });
    }
    return data;
  },

  // ── Logout ────────────────────────────────────────────
  logout: () => {
    localStorage.removeItem('crm_token');
    localStorage.removeItem('crm_user');
    // Revocar sesión de Google
    if (window.google?.accounts?.id) {
      window.google.accounts.id.disableAutoSelect();
    }
    set({ user: null, token: null });
  },

  updateUser: (user) => {
    localStorage.setItem('crm_user', JSON.stringify(user));
    set({ user });
  },
}));
