/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#060d1f',
          900: '#0b1530',
          800: '#102045',
          700: '#183061',
          600: '#22417d',
        },
        electric: {
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
        },
        brand: {
          primary: '#1d4ed8',
          accent: '#06b6d4',
          surface: '#f8fafc',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(11, 21, 48, 0.06), 0 1px 2px rgba(11, 21, 48, 0.04)',
        elevated: '0 10px 25px -5px rgba(11, 21, 48, 0.12), 0 4px 10px -4px rgba(11, 21, 48, 0.06)',
      },
    },
  },
  plugins: [],
};
