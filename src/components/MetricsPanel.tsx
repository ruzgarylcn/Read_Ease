import React from 'react';
import { BookOpen, CheckCircle2, Download, Play, RotateCcw } from 'lucide-react';
import { buildAnonymousCsv, calculateWpm, useReadEaseStore } from '../store';
import { countWords } from '../lib/textUtils';

function formatDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m} dk ${s.toString().padStart(2, '0')} sn`;
}

export const MetricsPanel: React.FC = () => {
  const {
    settings,
    sessions,
    readingState,
    readingSeconds,
    completedReadingSeconds,
    startReading,
    finishReading,
    resetActiveTimer,
    activeTextContent,
    localModelInfo,
    setActiveView,
  } = useReadEaseStore();

  const effectiveSeconds =
    readingState === 'finished' && completedReadingSeconds !== null
      ? completedReadingSeconds
      : readingSeconds;

  const currentWords = countWords(activeTextContent);
  const currentWpm = calculateWpm(currentWords, effectiveSeconds);

  const avgWpm =
    sessions.length > 0
      ? Math.round(sessions.reduce((acc, s) => acc + s.wpm, 0) / sessions.length)
      : 0;

  const comprehensionSessions = sessions.filter(
    (s) => s.quiz_toplam !== null && s.quiz_toplam > 0 && s.quiz_dogru !== null
  );
  const avgAccuracy =
    comprehensionSessions.length > 0
      ? Math.round(
          (comprehensionSessions.reduce(
            (acc, s) => acc + (s.quiz_dogru ?? 0) / (s.quiz_toplam ?? 1),
            0
          ) /
            comprehensionSessions.length) *
            100
        )
      : null;

  const ratedSessions = sessions.filter((s) => s.memnuniyet !== null);
  const avgSatisfaction =
    ratedSessions.length > 0
      ? (
          ratedSessions.reduce((acc, s) => acc + (s.memnuniyet ?? 0), 0) / ratedSessions.length
        ).toFixed(1)
      : '—';

  const handleDownloadCsv = async () => {
    let csv = buildAnonymousCsv(sessions);
    // Yerel backend bağlıysa SQLite CSV endpoint'ini tercih et (aynı 13 kolonlu şema)
    if (localModelInfo.connected) {
      try {
        const res = await fetch(`${settings.backendUrl.replace(/\/$/, '')}/api/sessions/csv`);
        if (res.ok) {
          csv = await res.text();
        }
      } catch {
        // Yerel CSV ile devam et
      }
    }

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `readease-pilot-anonim-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium" style={{ color: 'var(--re-text-muted)' }}>
            Öğrenci kodu: {settings.studentCode} · Kişisel veri içermez
          </p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Ölçüm Paneli</h1>
        </div>

        <button
          type="button"
          onClick={() => void handleDownloadCsv()}
          disabled={sessions.length === 0}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2 text-base font-semibold cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0"
          style={{
            backgroundColor: 'var(--re-accent)',
            color: 'var(--re-accent-text)',
          }}
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Anonim CSV İndir</span>
        </button>
      </section>

      {/* Aktif Oturum ve Özet Metrikler */}
      <section aria-label="Canlı Ölçüm Özeti" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div
          className="rounded-xl border p-5"
          style={{
            backgroundColor: 'var(--re-surface)',
            borderColor: 'var(--re-border)',
          }}
        >
          <p className="text-sm font-medium" style={{ color: 'var(--re-text-muted)' }}>
            Geçerli Okuma Süresi
          </p>
          <p className="mt-1 text-2xl font-bold re-tabular">{formatDuration(effectiveSeconds)}</p>
          <p className="mt-1 text-xs" style={{ color: 'var(--re-text-muted)' }}>
            Yalnızca Oku sekmesinde ve aktifken artar
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {readingState !== 'reading' ? (
              <button
                type="button"
                onClick={startReading}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--re-bg)',
                  borderColor: 'var(--re-border)',
                  color: 'var(--re-text)',
                }}
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Başlat</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={finishReading}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--re-bg)',
                  borderColor: 'var(--re-success)',
                  color: 'var(--re-success)',
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bitir</span>
              </button>
            )}
            <button
              type="button"
              onClick={resetActiveTimer}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-3 py-1.5 text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--re-bg)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text)',
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sıfırla</span>
            </button>
          </div>
        </div>

        <div
          className="rounded-xl border p-5"
          style={{
            backgroundColor: 'var(--re-surface)',
            borderColor: 'var(--re-border)',
          }}
        >
          <p className="text-sm font-medium" style={{ color: 'var(--re-text-muted)' }}>
            Okuma Hızı (WPM)
          </p>
          <p className="mt-1 text-2xl font-bold re-tabular">
            {sessions.length > 0 ? avgWpm : currentWpm} k/dk
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--re-text-muted)' }}>
            Anlık metin: {currentWords} kelime
          </p>
        </div>

        <div
          className="rounded-xl border p-5"
          style={{
            backgroundColor: 'var(--re-surface)',
            borderColor: 'var(--re-border)',
          }}
        >
          <p className="text-sm font-medium" style={{ color: 'var(--re-text-muted)' }}>
            {comprehensionSessions.length > 0
              ? `Anlama doğruluğu (kâğıt test, n=${comprehensionSessions.length})`
              : 'Anlama doğruluğu (kâğıt test)'}
          </p>
          <p className="mt-1 text-2xl font-bold re-tabular">
            {avgAccuracy !== null ? `%${avgAccuracy}` : '—'}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--re-text-muted)' }}>
            {comprehensionSessions.length > 0
              ? `Toplam ${sessions.length} kayıtlı oturum`
              : 'Henüz anlama testi girilmedi.'}
          </p>
        </div>

        <div
          className="rounded-xl border p-5"
          style={{
            backgroundColor: 'var(--re-surface)',
            borderColor: 'var(--re-border)',
          }}
        >
          <p className="text-sm font-medium" style={{ color: 'var(--re-text-muted)' }}>
            Ortalama Memnuniyet
          </p>
          <p className="mt-1 text-2xl font-bold re-tabular">
            {avgSatisfaction === '—' ? '—' : `${avgSatisfaction} / 5`}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--re-text-muted)' }}>
            {ratedSessions.length > 0
              ? `${ratedSessions.length} puanlı oturum`
              : 'Diğer sekmelerde ve 30 sn boşta duraklar'}
          </p>
        </div>
      </section>

      {/* Oturum Tablosu */}
      <section
        className="rounded-xl border p-5"
        style={{
          backgroundColor: 'var(--re-bg)',
          borderColor: 'var(--re-border)',
        }}
      >
        <div className="mb-3 space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold">Oturum Geçmişi</h2>
            <span className="text-xs" style={{ color: 'var(--re-text-muted)' }}>
              CSV (13 kolon): ogrenci_kodu, oturum_id, tarih, metin_id, mod, seviye, sure_sn, kelime, wpm, quiz_dogru, quiz_toplam, memnuniyet, olcum_tamam
            </span>
          </div>
          <p className="text-xs" style={{ color: 'var(--re-text-muted)' }}>
            quiz_dogru/quiz_toplam alanları kâğıt üzerinde uygulanan anlama testine aittir; girilmediyse boş bırakılır.
          </p>
        </div>

        {sessions.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-4 py-8">
            <p className="max-w-xl text-base leading-relaxed" style={{ color: 'var(--re-text-muted)' }}>
              Henüz kayıtlı oturum yok. Okuma ekranında &apos;Okumayı Bitir&apos; ardından &apos;Oturumu Kaydet&apos; ile ilk ölçümü ekleyin.
            </p>
            <button
              type="button"
              onClick={() => setActiveView('read')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--re-accent)',
                color: 'var(--re-accent-text)',
              }}
            >
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Oku Sekmesine Git</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--re-border)', color: 'var(--re-text-muted)' }}>
                  <th className="py-2.5 pr-3 font-semibold">Öğrenci</th>
                  <th className="py-2.5 pr-3 font-semibold">Tarih</th>
                  <th className="py-2.5 pr-3 font-semibold">Metin</th>
                  <th className="py-2.5 pr-3 font-semibold">Mod</th>
                  <th className="py-2.5 pr-3 font-semibold">Süre</th>
                  <th className="py-2.5 pr-3 font-semibold">WPM</th>
                  <th className="py-2.5 pr-3 font-semibold">Anlama (kâğıt)</th>
                  <th className="py-2.5 pr-3 font-semibold">Memnuniyet</th>
                  <th className="py-2.5 font-semibold">Ölçüm</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.oturum_id} className="border-b" style={{ borderColor: 'var(--re-border)' }}>
                    <td className="py-3 pr-3 font-semibold">{s.ogrenci_kodu}</td>
                    <td className="py-3 pr-3 re-tabular">{s.tarih}</td>
                    <td className="py-3 pr-3">{s.metin_baslik}</td>
                    <td className="py-3 pr-3">{s.mod === 'sade' ? `Sade (${s.seviye})` : 'Orijinal'}</td>
                    <td className="py-3 pr-3 re-tabular">{s.sure_sn} sn</td>
                    <td className="py-3 pr-3 re-tabular font-semibold">{s.wpm}</td>
                    <td className="py-3 pr-3 re-tabular">
                      {s.quiz_toplam === null || s.quiz_toplam === 0
                        ? '—'
                        : `${s.quiz_dogru ?? 0}/${s.quiz_toplam}`}
                    </td>
                    <td className="py-3 pr-3 re-tabular">{s.memnuniyet ? `${s.memnuniyet}/5` : '—'}</td>
                    <td className="py-3 re-tabular">{s.olcum_tamam === 1 ? 'Tam' : 'Yaklaşık'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
