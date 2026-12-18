import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App';
import { readInitialPublicSettingsFromDom } from './app/public-settings-store';
import './styles/index.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element #root not found');
}

const initialSettings = readInitialPublicSettingsFromDom();
const appNode = (
  <StrictMode>
    <App initialSettings={initialSettings} />
  </StrictMode>
);

if (
  initialSettings &&
  rootElement.hasChildNodes() &&
  rootElement.firstElementChild !== null
) {
  hydrateRoot(rootElement, appNode);
} else {
  createRoot(rootElement).render(appNode);
}
