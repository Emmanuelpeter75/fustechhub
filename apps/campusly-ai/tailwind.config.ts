import type { Config } from 'tailwindcss';

// Stitch colours, fonts and glass styles are added when the UI is built.
export default {
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {},
  },
  plugins: [],
} satisfies Config;
