import React, { useEffect, useRef } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useReadEaseStore } from './store';
import { AppView } from './lib/types';
import { ReaderView } from './components/ReaderView';
import { QuizPanel } from './components/QuizPanel';
import { MetricsPanel } from './components/MetricsPanel';
import { TeacherMode } from './components/TeacherMode';
import { PrivacyPanel } from './components/PrivacyPanel';
import { SettingsDrawer } from './components/SettingsDrawer';
import { OfflineIndicator } from './components/PWAInstallButton';

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'read', label: 'Oku' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'metrics', label: 'Ölçüm' },
  { id: 'teacher', label: 'Öğretmen' },
  { id: 'privacy', label: 'Gizlilik' },
];

export default function App() {
  const {
    activeView,
    setActiveView,
    setSettingsOpen,
    settings,
    localModelInfo,
    tickActiveSecond,
    setTimerRunning,
  } = useReadEaseStore();

  const lastActivityRef = useRef<number>(Date.now());

  // Tema değişkenlerini <html> üzerinde uygula
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    root.classList.toggle('dark', settings.theme === 'dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const colors = {
        cream: '#FAF3E0',
        blue: '#E8F0F8',
        mint: '#E6F2E6',
        dark: '#1E1E24',
      };
      metaTheme.setAttribute('content', colors[settings.theme]);
    }
  }, [settings.theme]);

  // Aktif okuma süresi: sekme odak kaybı veya 30 sn hareketsizlikte duraklar
  useEffect(() => {
    const markActive = () => {
      lastActivityRef.current = Date.now();
      if (!document.hidden) {
        setTimerRunning(true);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        setTimerRunning(false);
      } else {
        lastActivityRef.current = Date.now();
        setTimerRunning(true);
      }
    };

    const events = ['mousemove', 'keydown', 'scroll', 'touchstart', 'pointerdown'];
    events.forEach((evt) => window.addEventListener(evt, markActive, { passive: true }));
    document.addEventListener('visibilitychange', onVisibility);

    const interval = window.setInterval(() => {
      if (document.hidden) {
        setTimerRunning(false);
        return;
      }
      const idleMs = Date.now() - lastActivityRef.current;
      if (idleMs >= 30000) {
        setTimerRunning(false);
        return;
      }
      tickActiveSecond();
    }, 1000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, markActive));
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(interval);
    };
  }, [tickActiveSecond, setTimerRunning]);

  const activeEngineLabel =
    settings.preferLocalBackend && localModelInfo.connected
      ? 'Yerel LLM bağlı'
      : 'Kural motoru (önizleme)';

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        backgroundColor: 'var(--re-bg)',
        color: 'var(--re-text)',
      }}
    >
      <a href="#main-content" className="re-skip-link">
        Ana içeriğe atla
      </a>

      {/* Tek satırlı, 3 bölgeli üst çubuk */}
      <header
        className="sticky top-0 z-30 border-b"
        style={{
          backgroundColor: 'var(--re-bg)',
          borderColor: 'var(--re-border)',
        }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6">
          {/* Bölge 1: Tek satır marka adı */}
          <button
            type="button"
            onClick={() => setActiveView('read')}
            className="text-xl font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
            style={{ color: 'var(--re-text)' }}
          >
            ReadEase
          </button>

          {/* Bölge 2: 5 sade tek satır gezinme bağlantısı */}
          <nav aria-label="Ana Gezinme" className="flex items-center gap-1 overflow-x-auto sm:gap-5">
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className="min-h-[40px] px-2.5 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors sm:text-base"
                  style={{
                    color: active ? 'var(--re-accent)' : 'var(--re-text-muted)',
                    borderBottom: active ? '2px solid var(--re-accent)' : '2px solid transparent',
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Bölge 3: Tek birincil eylem */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--re-accent)',
                color: 'var(--re-accent-text)',
              }}
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Ayarlar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Çalışma Alanı */}
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* Dürüst aktif motor bilgisi şeridi (sade metin, kapsül yok) */}
        <div
          className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b pb-3 text-sm"
          style={{ borderColor: 'var(--re-border)', color: 'var(--re-text-muted)' }}
        >
          <span>
            Aktif motor: <strong style={{ color: 'var(--re-text)' }}>{activeEngineLabel}</strong>
          </span>
          <span>
            Dış ağ bağlantısı kapalı · Veriler yalnızca bu cihazda tutulur
          </span>
        </div>

        {activeView === 'read' && <ReaderView />}
        {activeView === 'quiz' && <QuizPanel />}
        {activeView === 'metrics' && <MetricsPanel />}
        {activeView === 'teacher' && <TeacherMode />}
        {activeView === 'privacy' && <PrivacyPanel />}
      </main>

      <footer
        className="border-t py-5"
        style={{ borderColor: 'var(--re-border)', color: 'var(--re-text-muted)' }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 text-sm sm:px-6">
          <span>ReadEase · Disleksi dostu, tamamen çevrimdışı Türkçe okuma asistanı</span>
          <span>KVKK uyumlu · Telemetri ve analitik içermez</span>
        </div>
      </footer>

      <SettingsDrawer />
      <OfflineIndicator />
    </div>
  );
}
