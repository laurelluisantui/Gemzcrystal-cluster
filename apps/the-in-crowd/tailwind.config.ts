import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#171717', soft: '#262626', line: '#333333' },
        cream: { DEFAULT: '#F8E9D9', light: '#FDF5EE', deep: '#F1DCC8' },
        blush: { DEFAULT: '#FBE3EC', deep: '#F7CFE0' },
        pink: { DEFAULT: '#F49AC2', soft: '#F7B7D2', hot: '#D72570', deep: '#B01A5A' },
        lilac: { DEFAULT: '#C9BAF5', soft: '#E3DAFB' },
        lime: { DEFAULT: '#DDF477', soft: '#ECF9B5' },
        coral: { DEFAULT: '#EF6243', soft: '#F9B4A3' },
        peach: { DEFAULT: '#FFD3B8' },
      },
      fontFamily: {
        display: ['"DM Serif Display"', 'Georgia', 'serif'],
        hand: ['"Permanent Marker"', '"Comic Sans MS"', 'cursive'],
        script: ['Caveat', '"Segoe Print"', 'cursive'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 0 rgba(23,23,23,.06), 0 6px 18px -8px rgba(215,37,112,.25)',
        pop: '0 12px 40px -12px rgba(23,23,23,.45)',
        polaroid: '0 8px 18px -6px rgba(23,23,23,.4)',
      },
      borderRadius: { xl2: '1.25rem' },
    },
  },
  plugins: [],
} satisfies Config;
