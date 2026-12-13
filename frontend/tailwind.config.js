/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: {
          bg: '#FAF9F6',
          card: '#FFFFFF',
          border: '#E2E0D8',
          ink: '#18181B',
          muted: '#52525B',
        },
        charcoal: {
          bg: '#0F1115',
          card: '#161920',
          border: '#262A34',
          ink: '#F3F4F6',
          muted: '#9CA3AF',
        },
        buy: {
          light: '#1E3A8A',
          dark: '#60A5FA',
        },
        rent: {
          light: '#C2410C',
          dark: '#FB923C',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['Newsreader', 'Georgia', 'Cambria', 'Times New Roman', 'serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
