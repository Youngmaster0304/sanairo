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
          black: '#0D0D0D',
          gold: '#F5B700',
          pink: '#FF2E88',
        },
        surface: {
          dark: '#1A1A1A',
          card: '#161616',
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
        display: ['Poppins', 'sans-serif'],
        title: ['Poppins', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
        serif: ['"Playfair Display"', 'serif'],
      },
      borderRadius: {
        'card': '16px',
        'sheet': '24px',
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'bounce-short': 'bounce 0.5s ease-in-out 1',
        'heart-pop': 'pop 0.3s ease-out',
        // Used across screens but previously undefined, so screens cut in hard.
        'fade-in': 'fadeIn 180ms ease-out both',
        'slide-up': 'slideUp 260ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'sheet-up': 'sheetUp 280ms cubic-bezier(0.16, 1, 0.3, 1) both',
      },
      keyframes: {
        pop: {
          '0%': { transform: 'scale(0.8)', opacity: '0.5' },
          '50%': { transform: 'scale(1.2)' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        sheetUp: {
          '0%': { transform: 'translateY(100%)' },
          '100%': { transform: 'translateY(0)' },
        },
      }
    },
  },
  plugins: [],
}
