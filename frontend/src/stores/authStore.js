// src/stores/authStore.js
import { create } from 'zustand';
import api from '../utils/api';

export const useAuthStore = create((set) => ({
  user:  JSON.parse(localStorage.getItem('crm_user') || 'null'),
  token: localStorage.getItem('crm_token') || null,

  login: async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('crm_token', data.token);
    localStorage.setItem('crm_user', JSON.stringify(data.user));
    set({ user: data.user, token: data.token });
    return data.user;
  },

  logout: () => {
    localStorage.removeItem('crm_token');
    localStorage.removeItem('crm_user');
    set({ user: null, token: null });
  },

  updateUser: (user) => {
    localStorage.setItem('crm_user', JSON.stringify(user));
    set({ user });
  }
}));
