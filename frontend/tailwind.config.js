/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eefcf6',
          100: '#d5f7e8',
          500: '#0f9d63',
          600: '#0c7f50',
          700: '#0a6640',
        },
      },
    },
  },
  plugins: [],
};
