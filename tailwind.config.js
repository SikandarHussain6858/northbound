/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'northbound-navy': '#0F162A',
        'northbound-dark': '#0B1120',
        'northbound-slate': '#1E293B',
        'northbound-muted': '#475569',
        'northbound-body': '#334155',
        'northbound-border': '#E2E8F0',
        'northbound-light': '#F8FAFC',
        'northbound-accent': '#0F162A',
      },
      fontFamily: {
        poppins: ['Poppins', 'sans-serif'],
        volkhov: ['Volkhov', 'serif'],
        opensans: ['"Open Sans"', 'sans-serif'],
      },
      boxShadow: {
        'northbound-card': '0px 100px 80px 0px rgba(0,0,0,0.02), 0px 64.815px 46.852px 0px rgba(0,0,0,0.02), 0px 38.519px 25.481px 0px rgba(0,0,0,0.01), 0px 20px 13px 0px rgba(0,0,0,0.01), 0px 8.148px 6.519px 0px rgba(0,0,0,0.01), 0px 1.852px 3.148px 0px rgba(0,0,0,0)',
        'northbound-btn': '0px 20px 35px 0px rgba(15,22,42,0.18)',
        'northbound-active': '0px 20px 35px 0px rgba(15,22,42,0.12)',
      },
      borderRadius: {
        'northbound': '24px',
        'northbound-lg': '36px',
      }
    },
  },
  plugins: [],
};
