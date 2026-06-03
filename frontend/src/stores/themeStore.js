// src/stores/themeStore.js
import { create } from 'zustand';

const saved = localStorage.getItem('crm_theme') || 'dark';
if (saved === 'dark') document.documentElement.classList.add('dark');

export const useThemeStore = create((set, get) => ({
  theme: saved,
  toggle: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark');
    localStorage.setItem('crm_theme', next);
    set({ theme: next });
  }
}));
