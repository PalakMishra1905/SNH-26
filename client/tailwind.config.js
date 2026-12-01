/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        devops: {
          bg: '#020617', // slate-950
          surface: '#0f172a', // slate-900
          border: '#1e293b', // slate-800
          healthy: '#10b981', // emerald-500
          warning: '#f59e0b', // amber-500
          critical: '#f43f5e', // rose-500
          accent: '#06b6d4', // cyan-500
        },
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
