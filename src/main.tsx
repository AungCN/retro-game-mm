import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { registerServiceWorker } from './platform/offline/offline';
import './platform/offline/install'; // start listening for the install prompt before React mounts
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

registerServiceWorker().catch((err) => console.warn('Service worker registration failed', err));
