import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Google Maps Platform demo-key quota & auth defense (Case A)
declare global {
  interface Window {
    gm_authFailure?: () => void;
    __gmpQuotaTripped?: boolean;
  }
}

const dispatchMapsQuotaBanner = () => {
  if (window.__gmpQuotaTripped) return;
  window.__gmpQuotaTripped = true;
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

window.gm_authFailure = () => {
  dispatchMapsQuotaBanner();
};

const originalConsoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  const joined = args
    .map((a) => (typeof a === 'string' ? a : a instanceof Error ? a.message : ''))
    .join(' ');
  if (
    /OverQuotaMapError|QuotaExceededError|ApiTargetBlockedMapError|InvalidKeyMapError/i.test(
      joined,
    )
  ) {
    dispatchMapsQuotaBanner();
  }
  originalConsoleError(...args);
};

createRoot(document.getElementById('root')!).render(<App />);
