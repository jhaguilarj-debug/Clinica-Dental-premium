import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#F0F4F8',
          100: '#D9E2EC',
          200: '#BCCCDC',
          300: '#9FB3C8',
          400: '#829AB1',
          500: '#627D98',
          600: '#486581',
          700: '#334E68',
          800: '#243B53',
          900: '#102A43',
          950: '#0A1B2E',
        },
        brand: {
          50: '#EAF4F8',
          100: '#D3EAF2',
          200: '#A7D5E5',
          300: '#6FB9D1',
          400: '#3D99B7',
          500: '#176B87',
          600: '#12576F',
          700: '#0E4557',
          800: '#0B3442',
          900: '#08252F',
        },
        celeste: '#EAF4F8',
        success: '#16A34A',
        danger: '#DC2626',
        ink: '#102A43',
        muted: '#64748B',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 42, 67, 0.04), 0 8px 24px -12px rgba(16, 42, 67, 0.12)',
        float: '0 24px 60px -20px rgba(16, 42, 67, 0.28)',
        sidebar: '8px 0 40px -24px rgba(16, 42, 67, 0.5)',
      },
      backgroundImage: {
        'brand-gradient': 'linear-gradient(135deg, #102A43 0%, #0E4557 55%, #176B87 100%)',
        'hero-gradient': 'radial-gradient(1200px 500px at 10% -10%, rgba(23,107,135,0.18), transparent 60%), radial-gradient(900px 400px at 100% 0%, rgba(22,163,74,0.10), transparent 55%)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        'slide-in': { from: { opacity: '0', transform: 'translateX(20px)' }, to: { opacity: '1', transform: 'translateX(0)' } },
        'pulse-soft': { '0%, 100%': { opacity: '1' }, '50%': { opacity: '0.55' } },
        'tooth-float': { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
      },
      animation: {
        'fade-in': 'fade-in 0.35s ease-out both',
        'slide-in': 'slide-in 0.3s ease-out both',
        'pulse-soft': 'pulse-soft 2.4s ease-in-out infinite',
        'tooth-float': 'tooth-float 6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
