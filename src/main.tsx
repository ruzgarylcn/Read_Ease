import { createRoot } from 'react-dom/client';
import '@fontsource/opendyslexic/400.css';
import '@fontsource/opendyslexic/700.css';
import '@fontsource/lexend/400.css';
import '@fontsource/lexend/600.css';
import '@fontsource/lexend/700.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import { installNetworkGuard } from './lib/networkGuard';
import { useReadEaseStore } from './store';
import App from './App.tsx';
import './index.css';

// Tüm dış ağ isteklerini başlatmadan önce sarmala ve engelle.
installNetworkGuard();

createRoot(document.getElementById('root')!).render(<App />);

// D2: OpenDyslexic yüklenme doğrulaması
if (typeof document !== 'undefined' && 'fonts' in document) {
  void document.fonts.ready.then(() => {
    const loaded = document.fonts.check('16px "OpenDyslexic"');
    if (!loaded) {
      useReadEaseStore.getState().setFontWarning(true);
    }
  });
}
