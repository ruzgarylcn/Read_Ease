import React, { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        style={{
          backgroundColor: 'var(--re-accent)',
          color: 'var(--re-accent-text)',
        }}
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Uygulamayı Kur</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            backgroundColor: 'var(--re-surface)',
            borderColor: 'var(--re-border)',
            color: 'var(--re-text)',
          }}
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Ana Ekrana Ekle</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ backgroundColor: 'rgba(0, 0, 0, 0.45)' }}
            role="dialog"
            aria-modal="true"
            aria-label="iOS Kurulum Rehberi"
          >
            <div
              className="w-full max-w-md rounded-xl border p-6"
              style={{
                backgroundColor: 'var(--re-bg)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text)',
              }}
            >
              <h3 className="text-lg font-bold">iPhone veya iPad’e Ekle</h3>
              <p className="mt-3 text-base leading-relaxed" style={{ color: 'var(--re-text-muted)' }}>
                1. Safari araç çubuğundaki Paylaş simgesine dokun.
                <br />
                2. Aşağı kaydır ve Ana Ekrana Ekle seçeneğini seç.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[42px] w-full rounded-lg px-4 py-2 text-base font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--re-accent)',
                  color: 'var(--re-accent-text)',
                }}
              >
                Kapat
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold"
      style={{
        backgroundColor: 'var(--re-warn-bg)',
        borderColor: 'var(--re-border)',
        color: 'var(--re-warn)',
      }}
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Çevrimdışı mod açık</span>
    </div>
  );
};
