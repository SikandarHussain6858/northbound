/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'surface-bg': '#F8F9FA',
        'surface-card': '#FFFFFF',
        'text-primary': '#1E293B',
        'text-secondary': '#64748B',
        'accent-coral': {
          DEFAULT: '#FD7444',
          hover: '#E86333',
          light: '#FFF0EB',
        },
        'action-destructive': '#EF4444',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      spacing: {
        'xs': '4px',
        'sm': '8px',
        'md': '16px',
        'lg': '24px',
        'xl': '32px',
        '2xl': '48px',
        '3xl': '64px',
      },
    },
  },
  plugins: [],
};
