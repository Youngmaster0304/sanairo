/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          black: '#080A0F',
          blue: '#0095F6',
          gold: '#0095F6',
          pink: '#FF2E88',
        },
        surface: {
          dark: '#10131B',
          card: '#0D1017',
          light: '#FFFFFF',
        },
        sanairo: {
          textPrimary: '#F5F5F5',
          textSecondary: '#9A9A9A',
          success: '#3DDC84',
          warning: '#FFB020',
        }
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        title: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        body: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        serif: ['"Playfair Display"', 'serif'],
      },
      borderRadius: {
        'card': '20px',
        'sheet': '28px',
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'bounce-short': 'bounce 0.5s ease-in-out 1',
        'heart-pop': 'pop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)',
        // Used across screens; defined so screens never cut in hard.
        'fade-in': 'fadeIn 220ms ease-out both',
        'slide-up': 'slideUp 300ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'sheet-up': 'sheetUp 300ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'fade-up': 'fadeUp 460ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'pop-in': 'popIn 440ms cubic-bezier(0.34, 1.56, 0.64, 1) both',
        'float-slow': 'floatSlow 8s ease-in-out infinite',
        'glow-pulse': 'glowPulse 3.6s ease-in-out infinite',
      },
      keyframes: {
        pop: {
          '0%': { transform: 'scale(0.6)', opacity: '0' },
          '55%': { transform: 'scale(1.18)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        sheetUp: {
          '0%': { transform: 'translateY(100%)' },
          '100%': { transform: 'translateY(0)' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        popIn: {
          '0%': { opacity: '0', transform: 'scale(0.9)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        floatSlow: {
          '0%, 100%': { transform: 'translate3d(0, 0, 0) scale(1)' },
          '50%': { transform: 'translate3d(0, -14px, 0) scale(1.04)' },
        },
        glowPulse: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
      }
    },
  },
  plugins: [],
}
