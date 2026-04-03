import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        felt: '#0f5132',
        wood: '#5b3a29'
      }
    }
  },
  plugins: []
};

export default config;
