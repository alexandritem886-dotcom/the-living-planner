import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/caveat/500.css';
import '@fontsource/caveat/600.css';
import './index.css';
import App from './App';
import { PlannerProvider } from './context/PlannerContext';
import { ToastProvider } from './context/ToastContext';
import { SyncProvider } from './context/SyncContext';
import { UIProvider } from './context/UIContext';
import { PwaProvider } from './context/PwaContext';
import { pwaBridge } from './lib/pwa';

const routerBasename = import.meta.env.BASE_URL === '/' ? '/' : import.meta.env.BASE_URL.replace(/\/$/, '');

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    pwaBridge.emit({ type: 'need-refresh' });
  },
  onOfflineReady() {
    pwaBridge.emit({ type: 'offline-ready' });
  },
  onRegisteredSW(_swUrl, registration) {
    pwaBridge.setRegistration(registration ?? null);
  },
  onRegisterError(error) {
    pwaBridge.emit({ type: 'register-error', message: error instanceof Error ? error.message : String(error) });
  },
});
pwaBridge.setUpdateHandler((reload) => updateSW(reload));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={routerBasename}>
      <ToastProvider>
        <PlannerProvider>
          <SyncProvider>
            <UIProvider>
              <PwaProvider>
                <App />
              </PwaProvider>
            </UIProvider>
          </SyncProvider>
        </PlannerProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
);
