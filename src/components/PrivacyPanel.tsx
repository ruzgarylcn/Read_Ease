import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { subscribeNetworkGuard } from '../lib/networkGuard';
import { probeLocalBackend } from '../lib/api';
import { verifySyllabifyVectors } from '../lib/syllabify';
import { BlockedRequestEntry } from '../lib/types';
import { useReadEaseStore } from '../store';

export const PrivacyPanel: React.FC = () => {
  const {
    settings,
    updateSettings,
    localModelInfo,
    setLocalModelInfo,
    clearAllData,
  } = useReadEaseStore();

  const [blockedCount, setBlockedCount] = useState(0);
  const [blockedLog, setBlockedLog] = useState<BlockedRequestEntry[]>([]);
  const [probing, setProbing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletedMsg, setDeletedMsg] = useState(false);

  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const confirmBoxRef = useRef<HTMLDivElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  const vectors = verifySyllabifyVectors();

  useEffect(() => {
    return subscribeNetworkGuard((count, log) => {
      setBlockedCount(count);
      setBlockedLog(log);
    });
  }, []);

  // C3: Silme onay kutusunda focus trap, Esc ve odak iadesi
  useEffect(() => {
    if (!confirmDelete) return;
    cancelBtnRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setConfirmDelete(false);
        return;
      }
      if (e.key === 'Tab' && confirmBoxRef.current) {
        const focusables = confirmBoxRef.current.querySelectorAll<HTMLElement>('button:not([disabled])');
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
      deleteTriggerRef.current?.focus();
    };
  }, [confirmDelete]);

  const handleProbeBackend = async () => {
    setProbing(true);
    try {
      const info = await probeLocalBackend(settings.backendUrl);
      setLocalModelInfo(info);
      updateSettings({ preferLocalBackend: info.connected });
    } finally {
      setProbing(false);
    }
  };

  const handleConfirmDelete = async () => {
    await clearAllData();
    setConfirmDelete(false);
    setDeletedMsg(true);
  };

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-medium" style={{ color: 'var(--re-text-muted)' }}>
          Çalışma anında sıfır ağ · CSP ve fetch/XHR kalkanı etkin
        </p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Gizlilik ve Yerel Motor Paneli</h1>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div
          className="rounded-xl border p-6"
          style={{
            backgroundColor: 'var(--re-surface)',
            borderColor: 'var(--re-border)',
          }}
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 shrink-0" style={{ color: 'var(--re-success)' }} aria-hidden="true" />
            <h2 className="text-lg font-bold">Canlı Ağ Kalkanı</h2>
          </div>
          <p className="mt-3 text-3xl font-bold re-tabular">
            Dış ağ isteği: {blockedCount}
          </p>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--re-text-muted)' }}>
            Sarmalanmış fetch ve XHR yalnızca aynı köken, localhost ve 127.0.0.1 adreslerine izin verir.
            Harici font, CDN veya analitik servisi kullanılmaz.
          </p>
          {blockedLog.length > 0 && (
            <div className="mt-4 border-t pt-3" style={{ borderColor: 'var(--re-border)' }}>
              <p className="text-xs font-bold">Engellenen girişimler:</p>
              <ul className="mt-1 space-y-1 text-xs">
                {blockedLog.map((b, i) => (
                  <li key={i} className="truncate">
                    {b.method} {b.url}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div
          className="rounded-xl border p-6 space-y-3"
          style={{
            backgroundColor: 'var(--re-surface)',
            borderColor: 'var(--re-border)',
          }}
        >
          <h2 className="text-lg font-bold">Aktif Motor ve Model Doğrulaması</h2>
          <dl className="space-y-2 text-sm">
            <div>
              <dt className="font-semibold" style={{ color: 'var(--re-text-muted)' }}>Aktif motor</dt>
              <dd className="text-base font-bold">
                {localModelInfo.connected ? localModelInfo.engineName : 'Kural motoru (önizleme)'}
              </dd>
            </div>
            <div>
              <dt className="font-semibold" style={{ color: 'var(--re-text-muted)' }}>Model adı</dt>
              <dd>{localModelInfo.modelName}</dd>
            </div>
            <div>
              <dt className="font-semibold" style={{ color: 'var(--re-text-muted)' }}>SHA-256 doğrulama</dt>
              <dd className="break-all font-mono text-xs">{localModelInfo.sha256}</dd>
            </div>
            <div>
              <dt className="font-semibold" style={{ color: 'var(--re-text-muted)' }}>Önerilen profil</dt>
              <dd>{localModelInfo.ramProfile}</dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <input
              type="text"
              value={settings.backendUrl}
              onChange={(e) => updateSettings({ backendUrl: e.target.value })}
              aria-label="Yerel arka uç adresi"
              className="min-h-[40px] flex-1 rounded-lg border px-3 py-1.5 text-sm"
              style={{
                backgroundColor: 'var(--re-bg)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text)',
              }}
            />
            <button
              type="button"
              onClick={() => void handleProbeBackend()}
              disabled={probing}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--re-accent)',
                color: 'var(--re-accent-text)',
              }}
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{probing ? 'Kontrol ediliyor...' : 'Yerel LLM’i Kontrol Et'}</span>
            </button>
          </div>
        </div>
      </section>

      <section
        className="rounded-xl border p-6"
        style={{ backgroundColor: 'var(--re-bg)', borderColor: 'var(--re-border)' }}
      >
        <h2 className="text-lg font-bold">Türkçe Heceleme Doğrulama Tablosu</h2>
        <p className="mt-1 text-sm" style={{ color: 'var(--re-text-muted)' }}>
          Kural tabanlı heceleyici zorunlu test vektörleriyle cihaz içinde doğrulanır.
        </p>

        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {vectors.map((v) => (
            <div
              key={v.word}
              className="rounded-lg border p-3 text-sm"
              style={{ backgroundColor: 'var(--re-surface)', borderColor: 'var(--re-border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">{v.word}</span>
                <CheckCircle2
                  className="h-4 w-4 shrink-0"
                  style={{ color: v.passed ? 'var(--re-success)' : 'var(--re-danger)' }}
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1 font-medium" style={{ color: 'var(--re-text-muted)' }}>
                {v.actual}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section
        className="rounded-xl border p-6"
        style={{ backgroundColor: 'var(--re-surface)', borderColor: 'var(--re-border)' }}
      >
        <h2 className="text-lg font-bold">Tüm Verileri Sil</h2>
        <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--re-text-muted)' }}>
          Bu cihazdaki tüm oturum kayıtlarını, özel metinleri, quiz sonuçlarını, SQLite veritabanını
          ve önbellekleri kalıcı olarak temizler. Uygulama kabuğu çevrimdışı çalışmaya devam eder.
        </p>

        {!confirmDelete ? (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              ref={deleteTriggerRef}
              type="button"
              onClick={() => {
                setConfirmDelete(true);
                setDeletedMsg(false);
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-5 py-2 text-base font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--re-bg)',
                borderColor: 'var(--re-danger)',
                color: 'var(--re-danger)',
              }}
            >
              <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Tüm Verileri Sil</span>
            </button>
            {deletedMsg && (
              <span className="text-sm font-semibold" style={{ color: 'var(--re-success)' }}>
                Tüm yerel veriler ve önbellekler temizlendi.
              </span>
            )}
          </div>
        ) : (
          <div
            ref={confirmBoxRef}
            role="alertdialog"
            aria-label="Veri silme onayı"
            className="mt-4 rounded-lg border p-4"
            style={{ backgroundColor: 'var(--re-bg)', borderColor: 'var(--re-danger)' }}
          >
            <p className="text-base font-bold">Emin misin? Bu işlem geri alınamaz.</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="min-h-[42px] rounded-lg px-4 py-2 text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--re-danger)', color: '#FFFFFF' }}
              >
                Evet, Hepsini Sil
              </button>
              <button
                ref={cancelBtnRef}
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[42px] rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer"
                style={{ borderColor: 'var(--re-border)', color: 'var(--re-text)' }}
              >
                Vazgeç
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
