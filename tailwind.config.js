/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        vara: {
          charcoal: '#3D3D3F',
          offwhite: '#E9ECE9',
          burgundy: '#8B1232',
          sage: '#4D674F',
          navy: '#194765',
          brown: '#382F29',
          lightgray: '#D9D9D9',
          black: '#101014',
        },
      },
      fontFamily: {
        sans: ['"Sora Variable"', '"Sora"', 'system-ui', 'sans-serif'],
        display: ['"Sora Variable"', '"Sora"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'vara-card': '4px 4px 0px rgba(16, 16, 20, 0.22)',
        'vara-hard': '5px 5px 0px #3D3D3F',
      },
    },
  },
  plugins: [],
};
