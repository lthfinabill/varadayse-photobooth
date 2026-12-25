import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/sora';
import App from './App';
import './styles/index.css';

// Setelah deploy baru, potongan JS lama bisa hilang: muat ulang sekali.
window.addEventListener('vite:preloadError', () => {
  const last = Number(sessionStorage.getItem('chunk-reload') || 0);
  if (Date.now() - last > 10000) {
    sessionStorage.setItem('chunk-reload', String(Date.now()));
    window.location.reload();
  }
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
