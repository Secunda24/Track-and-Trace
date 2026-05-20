/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        intel: {
          900: '#0a0f1a',
          800: '#0f1729',
          700: '#162033',
          600: '#1e2d47',
          500: '#2a3f5f',
          400: '#3d5a80',
          300: '#5a7fa8',
          200: '#8fabbf',
          100: '#c5d5e0',
          50: '#e8eef2',
        },
        accent: {
          red: '#e63946',
          amber: '#f4a261',
          green: '#2a9d8f',
          cyan: '#00b4d8',
          blue: '#0077b6',
          gold: '#d4a373',
        },
        fbi: {
          dark: '#0d1117',
          panel: '#161b22',
          border: '#30363d',
          text: '#c9d1d9',
          muted: '#8b949e',
          accent: '#58a6ff',
          danger: '#f85149',
          warning: '#d29922',
          success: '#3fb950',
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Consolas', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'scan': 'scan 4s linear infinite',
        'fade-in': 'fadeIn 0.5s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
      },
      keyframes: {
        scan: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100%)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      }
    },
  },
  plugins: [],
}
