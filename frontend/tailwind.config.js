// tailwind.config.js
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#f0f0ff',
          100: '#e4e3ff',
          200: '#cccbff',
          300: '#aaa8ff',
          400: '#857dff',
          500: '#6654fb',
          600: '#5535f0',
          700: '#4826d6',
          800: '#3c20ae',
          900: '#321e8a',
          950: '#1e0f5c',
        }
      },
      fontFamily: {
        sans: ['Inter var', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        'card': '0 1px 3px 0 rgba(0,0,0,.08), 0 1px 2px -1px rgba(0,0,0,.06)',
        'card-hover': '0 4px 12px 0 rgba(0,0,0,.12)',
      }
    }
  },
  plugins: [],
}
