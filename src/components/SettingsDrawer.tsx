import React, { useEffect, useRef } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { DEFAULT_SETTINGS, useReadEaseStore } from '../store';
import { FONTS, THEMES } from '../lib/themes';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsDrawerProps {
  returnFocusRef?: React.RefObject<HTMLButtonElement | null>;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({ returnFocusRef }) => {
  const { settings, settingsOpen, setSettingsOpen, updateSettings, localModelInfo, fontWarning } =
    useReadEaseStore();
  const drawerRef = useRef<HTMLElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!settingsOpen) return;
    closeBtnRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setSettingsOpen(false);
        return;
      }
      if (e.key === 'Tab' && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      returnFocusRef?.current?.focus();
    };
  }, [settingsOpen, setSettingsOpen, returnFocusRef]);

  if (!settingsOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.35)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) setSettingsOpen(false);
      }}
    >
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Okuma Ayarları"
        className="flex h-full w-full max-w-md flex-col border-l p-6 overflow-y-auto"
        style={{
          backgroundColor: 'var(--re-bg)',
          borderColor: 'var(--re-border)',
          color: 'var(--re-text)',
        }}
      >
        <div
          className="flex items-center justify-between gap-4 border-b pb-4"
          style={{ borderColor: 'var(--re-border)' }}
        >
          <h2 className="text-xl font-bold">Okuma Ayarları</h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => setSettingsOpen(false)}
            aria-label="Ayarlar penceresini kapat"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--re-surface)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text)',
            }}
          >
            <X className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Kapat</span>
          </button>
        </div>

        <div className="mt-6 space-y-6">
          {/* Tema */}
          <fieldset>
            <legend className="text-sm font-bold">Tema (en az 4.5:1 kontrast)</legend>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {THEMES.map((t) => {
                const active = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => updateSettings({ theme: t.id })}
                    className="flex min-h-[56px] flex-col items-start rounded-lg border px-3 py-2 text-left cursor-pointer"
                    style={{
                      backgroundColor: t.bg,
                      color: t.text,
                      borderColor: active ? 'var(--re-accent)' : 'var(--re-border)',
                      borderWidth: active ? '3px' : '1px',
                    }}
                    aria-pressed={active}
                  >
                    <span className="text-sm font-bold">{t.label}</span>
                    <span className="text-xs opacity-80">{t.contrastRatio}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Font */}
          <div>
            <label htmlFor="re-font-select" className="block text-sm font-bold">
              Orijinal Metin Yazı Tipi
            </label>
            <select
              id="re-font-select"
              value={settings.fontFamily}
              onChange={(e) => updateSettings({ fontFamily: e.target.value as typeof settings.fontFamily })}
              className="mt-2 min-h-[44px] w-full rounded-lg border px-3 py-2 text-base font-medium"
              style={{
                backgroundColor: 'var(--re-surface)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text)',
              }}
            >
              {FONTS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label} — {f.note}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs" style={{ color: 'var(--re-text-muted)' }}>
              Sadeleştirilmiş metin, özet, sözlük ve quiz her zaman OpenDyslexic kullanır.
            </p>
            {fontWarning && (
              <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--re-warn)' }}>
                OpenDyslexic yüklenemedi; yedek font kullanılıyor.
              </p>
            )}
          </div>

          {/* Boyut ve Aralıklar */}
          <div className="space-y-4">
            <label className="block">
              <div className="flex justify-between text-sm font-semibold">
                <span>Yazı Boyutu</span>
                <span className="re-tabular">{settings.fontSize} px</span>
              </div>
              <input
                type="range"
                min={16}
                max={30}
                step={1}
                value={settings.fontSize}
                onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })}
                className="mt-2 w-full accent-blue-700"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-sm font-semibold">
                <span>Satır Yüksekliği</span>
                <span className="re-tabular">{settings.lineHeight.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={1.4}
                max={2.4}
                step={0.1}
                value={settings.lineHeight}
                onChange={(e) => updateSettings({ lineHeight: Number(e.target.value) })}
                className="mt-2 w-full accent-blue-700"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-sm font-semibold">
                <span>Harf Aralığı</span>
                <span className="re-tabular">{settings.letterSpacing.toFixed(2)} em</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.16}
                step={0.01}
                value={settings.letterSpacing}
                onChange={(e) => updateSettings({ letterSpacing: Number(e.target.value) })}
                className="mt-2 w-full accent-blue-700"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-sm font-semibold">
                <span>Kelime Aralığı</span>
                <span className="re-tabular">{settings.wordSpacing.toFixed(2)} em</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.4}
                step={0.05}
                value={settings.wordSpacing}
                onChange={(e) => updateSettings({ wordSpacing: Number(e.target.value) })}
                className="mt-2 w-full accent-blue-700"
              />
            </label>
          </div>

          {/* Disleksi Destek Anahtarları */}
          <div className="space-y-3 border-t pt-4" style={{ borderColor: 'var(--re-border)' }}>
            <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4">
              <span className="text-base font-semibold">Hece Renklendirme</span>
              <input
                type="checkbox"
                checked={settings.syllableColors}
                onChange={(e) => updateSettings({ syllableColors: e.target.checked })}
                className="h-5 w-5 accent-blue-700"
              />
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4">
              <span className="text-base font-semibold">Okuma Cetveli (fare ve ↑/↓)</span>
              <input
                type="checkbox"
                checked={settings.readingRuler}
                onChange={(e) => updateSettings({ readingRuler: e.target.checked })}
                className="h-5 w-5 accent-blue-700"
              />
            </label>

            {settings.readingRuler && (
              <label className="block pl-1">
                <div className="flex justify-between text-sm font-semibold">
                  <span>Cetvel Yüksekliği</span>
                  <span className="re-tabular">{settings.rulerHeight} px</span>
                </div>
                <input
                  type="range"
                  min={28}
                  max={96}
                  step={4}
                  value={settings.rulerHeight}
                  onChange={(e) => updateSettings({ rulerHeight: Number(e.target.value) })}
                  className="mt-2 w-full accent-blue-700"
                />
              </label>
            )}

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4">
              <span className="text-base font-semibold">Odak Modu (diğer cümleler %40)</span>
              <input
                type="checkbox"
                checked={settings.focusMode}
                onChange={(e) => updateSettings({ focusMode: e.target.checked })}
                className="h-5 w-5 accent-blue-700"
              />
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4">
              <span className="text-base font-semibold">Kalite Modu (ikinci doğrulama)</span>
              <input
                type="checkbox"
                checked={settings.qualityMode}
                onChange={(e) => updateSettings({ qualityMode: e.target.checked })}
                className="h-5 w-5 accent-blue-700"
              />
            </label>

            {/* B4: Yerel LLM kullan anahtarı */}
            <div className="rounded-lg border p-3" style={{ borderColor: 'var(--re-border)', backgroundColor: 'var(--re-surface)' }}>
              <label className="flex min-h-[40px] items-center justify-between gap-4">
                <span className="text-base font-semibold">Yerel LLM kullan</span>
                <input
                  type="checkbox"
                  disabled={!localModelInfo.connected}
                  checked={settings.preferLocalBackend && localModelInfo.connected}
                  onChange={(e) => updateSettings({ preferLocalBackend: e.target.checked })}
                  className="h-5 w-5 accent-blue-700 disabled:opacity-45"
                />
              </label>
              {!localModelInfo.connected && (
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--re-text-muted)' }}>
                  readease/scripts/start.bat ile yerel sunucuyu başlatın.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3 border-t pt-4" style={{ borderColor: 'var(--re-border)' }}>
            <div className="flex flex-wrap items-center gap-3">
              <PWAInstallButton />
              <button
                type="button"
                onClick={() =>
                  updateSettings({
                    theme: DEFAULT_SETTINGS.theme,
                    fontFamily: DEFAULT_SETTINGS.fontFamily,
                    fontSize: DEFAULT_SETTINGS.fontSize,
                    lineHeight: DEFAULT_SETTINGS.lineHeight,
                    letterSpacing: DEFAULT_SETTINGS.letterSpacing,
                    wordSpacing: DEFAULT_SETTINGS.wordSpacing,
                    syllableColors: DEFAULT_SETTINGS.syllableColors,
                    readingRuler: DEFAULT_SETTINGS.readingRuler,
                    rulerHeight: DEFAULT_SETTINGS.rulerHeight,
                    focusMode: DEFAULT_SETTINGS.focusMode,
                    qualityMode: DEFAULT_SETTINGS.qualityMode,
                  })
                }
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--re-surface)',
                  borderColor: 'var(--re-border)',
                  color: 'var(--re-text)',
                }}
              >
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Varsayılanlara Dön</span>
              </button>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--re-text-muted)' }}>
              Tüm ayarlar yalnızca bu cihazda (localStorage) saklanır ve anında uygulanır.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
};
