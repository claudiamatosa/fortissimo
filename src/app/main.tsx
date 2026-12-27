import '@fontsource-variable/besley';
import '@fontsource-variable/cabin';
import '@fontsource/kalam/latin-700.css';
// Base styles come first, so components can override them.
import '@/design-system/tokens/tokens.css';
import '@/design-system/base.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { showColours } from '@/app/hooks/useColours';
import { createRouter } from '@/app/routing/router';
import { I18nProvider } from '@/i18n/I18nProvider';
import { loadLocale } from '@/i18n/locales';
import { browserEngine } from '@/logic/engine/browserEngine';
import { startInstall } from '@/logic/install/installer';
import { startOffline } from '@/logic/offline/updates';
import { browserLibrary } from '@/logic/project/library';
import { engineWithServer, readerWithServer } from '@/logic/server/onServer';
import { App } from './App';

async function chooseEngine() {
  const isTest = import.meta.env.MODE === 'e2e' && !location.search.includes('engine=real');
  return isTest ? (await import('@/logic/engine/e2eEngine')).e2eEngine : browserEngine;
}

/** homr-web, or its stand-in in end-to-end tests unless they ask for the real one. */
async function chooseSheetReader() {
  const isTest = import.meta.env.MODE === 'e2e' && !location.search.includes('sheet=real');
  return isTest
    ? (await import('@/logic/sheet/e2eSheetReader')).e2eSheetReader
    : (await import('@/logic/sheet/browserSheetReader')).browserSheetReader;
}

// Before anything is drawn, so the page doesn't change colour as it opens.
showColours();
// Only built apps: the development server changes its files all the time.
if (import.meta.env.PROD) void startOffline();
// In every mode: the event can come before the page is drawn.
startInstall();
const [engine, reader, language] = await Promise.all([chooseEngine(), chooseSheetReader(), loadLocale()]);
const router = createRouter(engineWithServer(engine), browserLibrary(), readerWithServer(reader));
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider {...language}>
      <App router={router} />
    </I18nProvider>
  </StrictMode>,
);
