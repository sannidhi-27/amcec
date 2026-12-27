import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Clean up legacy root service worker scopes outside current origin base and register ./sw.js
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', async () => {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const reg of regs) {
        if (!reg.scope.startsWith(window.location.origin + '/amcec/')) {
          await reg.unregister();
        }
      }
      await navigator.serviceWorker.register('./sw.js');
    } catch (err) {
      console.warn('Service worker registration skipped:', err);
    }
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
