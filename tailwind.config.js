/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        hand: ['"Caveat"', 'cursive'],
      },
      colors: {
        plum: {
          50: '#fbf7fc',
          100: '#f5edf8',
          200: '#ebd9f0',
          300: '#dcc0e6',
          400: '#c79bd6',
          500: '#b17cc4',
          600: '#9661ab',
          700: '#7a4d8d',
          800: '#5f3c6e',
          900: '#452c50',
        },
        blush: {
          50: '#fff7fa',
          100: '#fdebf2',
          200: '#fbd7e5',
          300: '#f6b6ce',
          400: '#ee8fb2',
          500: '#e16a96',
          600: '#c94f7c',
        },
        lilac: {
          50: '#f7f5ff',
          100: '#eeebfd',
          200: '#ddd7fb',
          300: '#c5b9f5',
          400: '#a795ec',
          500: '#8b74dd',
        },
        cream: '#fdfaf6',
        ink: '#3d2b47',
      },
      boxShadow: {
        soft: '0 18px 45px -24px rgba(96, 58, 116, 0.30)',
        lift: '0 24px 60px -28px rgba(96, 58, 116, 0.38)',
        inset: 'inset 0 1px 0 rgba(255,255,255,0.8)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translateY(0) rotate(0deg)' },
          '50%': { transform: 'translateY(-6px) rotate(4deg)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '200% 0' },
          '100%': { backgroundPosition: '-200% 0' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.4s ease-out both',
        'fade-in': 'fade-in 0.25s ease-out both',
        'float-slow': 'float-slow 6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
