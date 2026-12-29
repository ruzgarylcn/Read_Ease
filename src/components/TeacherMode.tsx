import React, { useState } from 'react';
import { Lock, LogOut, Plus, Trash2, Unlock } from 'lucide-react';
import { useReadEaseStore } from '../store';
import { SimplifyLevel } from '../lib/types';

export const TeacherMode: React.FC = () => {
  const {
    settings,
    updateSettings,
    library,
    setCustomText,
    deleteLibraryText,
    sessions,
    teacherUnlocked,
    setTeacherUnlocked,
  } = useReadEaseStore();

  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [newPin, setNewPin] = useState('');
  const [pinChangedMsg, setPinChangedMsg] = useState<string | null>(null);

  // Yeni metin paketi formu
  const [packTitle, setPackTitle] = useState('');
  const [packGrade, setPackGrade] = useState('Ortaokul · 6. Sınıf');
  const [packSubject, setPackSubject] = useState('Fen Bilimleri');
  const [packContent, setPackContent] = useState('');
  const [packSavedMsg, setPackSavedMsg] = useState<string | null>(null);

  // Öğrenci kodu filtresi
  const [filterCode, setFilterCode] = useState('');

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === settings.teacherPin) {
      setTeacherUnlocked(true);
      setPinError(null);
      setPinInput('');
    } else {
      setPinError('PIN kodu eşleşmedi, tekrar deneyelim. (Varsayılan: 1234)');
    }
  };

  const handleChangePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,8}$/.test(newPin.trim())) {
      setPinChangedMsg('PIN yalnızca 4 ile 8 haneli rakamlardan oluşmalıdır.');
      return;
    }
    updateSettings({ teacherPin: newPin.trim() });
    setNewPin('');
    setPinChangedMsg('Yeni PIN kodu bu cihazda kaydedildi.');
  };

  const handleAddPack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!packTitle.trim() || !packContent.trim()) return;
    setCustomText(packTitle.trim(), packContent.trim(), true, packGrade, packSubject, 'ogretmen');
    setPackTitle('');
    setPackContent('');
    setPackSavedMsg('Metin paketi kitaplığa eklendi.');
  };

  if (!teacherUnlocked) {
    return (
      <section
        aria-label="Öğretmen ve Ebeveyn Girişi"
        className="mx-auto max-w-md rounded-xl border p-6 sm:p-8"
        style={{
          backgroundColor: 'var(--re-surface)',
          borderColor: 'var(--re-border)',
        }}
      >
        <div className="flex items-center gap-2">
          <Lock className="h-5 w-5 shrink-0" style={{ color: 'var(--re-accent)' }} aria-hidden="true" />
          <h1 className="text-2xl font-bold">Öğretmen / Ebeveyn Modu</h1>
        </div>
        <p className="mt-2 text-base leading-relaxed" style={{ color: 'var(--re-text-muted)' }}>
          Seviye kilidi, metin paketleri ve öğrenci koduna göre raporlar için PIN kodunu girin.
        </p>

        <form onSubmit={handleUnlock} className="mt-5 space-y-4">
          <label className="block">
            <span className="text-sm font-bold">PIN Kodu (varsayılan: 1234)</span>
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="1234"
              className="mt-1 min-h-[46px] w-full rounded-lg border px-4 py-2 text-lg re-tabular"
              style={{
                backgroundColor: 'var(--re-bg)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text)',
              }}
            />
          </label>

          {pinError && (
            <p role="alert" className="text-sm font-semibold" style={{ color: 'var(--re-danger)' }}>
              {pinError}
            </p>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg px-5 py-2 text-base font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--re-accent)',
              color: 'var(--re-accent-text)',
            }}
          >
            <Unlock className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Kilidi Aç</span>
          </button>
        </form>
      </section>
    );
  }

  const filteredSessions = filterCode.trim()
    ? sessions.filter((s) =>
        s.ogrenci_kodu.toLocaleLowerCase('tr-TR').includes(filterCode.trim().toLocaleLowerCase('tr-TR'))
      )
    : sessions;

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium" style={{ color: 'var(--re-text-muted)' }}>
            PIN doğrulandı · Yönetim ekranı açık
          </p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Öğretmen / Ebeveyn Modu</h1>
        </div>
        <button
          type="button"
          onClick={() => setTeacherUnlocked(false)}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer"
          style={{
            backgroundColor: 'var(--re-surface)',
            borderColor: 'var(--re-border)',
            color: 'var(--re-text)',
          }}
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Modu Kilitle</span>
        </button>
      </section>

      {/* Öğrenci Kodu, Seviye Kilidi ve PIN Güncelleme */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div
          className="rounded-xl border p-5 space-y-4"
          style={{ backgroundColor: 'var(--re-surface)', borderColor: 'var(--re-border)' }}
        >
          <h2 className="text-lg font-bold">Öğrenci Kodu ve Seviye Kilidi</h2>

          <label className="block">
            <span className="text-sm font-semibold">Anonim Öğrenci Kodu</span>
            <input
              type="text"
              value={settings.studentCode}
              onChange={(e) => updateSettings({ studentCode: e.target.value.toUpperCase() })}
              placeholder="OGR-01"
              className="mt-1 min-h-[44px] w-full rounded-lg border px-3 py-2 text-base"
              style={{
                backgroundColor: 'var(--re-bg)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text)',
              }}
            />
          </label>

          <fieldset>
            <legend className="text-sm font-semibold">Sadeleştirme Seviyesi Kilidi</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {([null, 1, 2, 3] as Array<SimplifyLevel | null>).map((lvl) => {
                const active = settings.lockedLevel === lvl;
                return (
                  <button
                    key={String(lvl)}
                    type="button"
                    onClick={() => updateSettings({ lockedLevel: lvl })}
                    className="min-h-[40px] rounded-lg border px-3.5 py-2 text-sm font-semibold cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--re-accent)' : 'var(--re-bg)',
                      borderColor: active ? 'var(--re-accent)' : 'var(--re-border)',
                      color: active ? 'var(--re-accent-text)' : 'var(--re-text)',
                    }}
                    aria-pressed={active}
                  >
                    {lvl === null ? 'Kilit Yok' : `Seviye ${lvl} Kilitli`}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>

        <div
          className="rounded-xl border p-5 space-y-4"
          style={{ backgroundColor: 'var(--re-surface)', borderColor: 'var(--re-border)' }}
        >
          <h2 className="text-lg font-bold">PIN Kodunu Değiştir</h2>
          <form onSubmit={handleChangePin} className="space-y-3">
            <label className="block">
              <span className="text-sm font-semibold">Yeni PIN (4–8 rakam)</span>
              <input
                type="password"
                inputMode="numeric"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="Örn: 4829"
                className="mt-1 min-h-[44px] w-full rounded-lg border px-3 py-2 text-base re-tabular"
                style={{
                  backgroundColor: 'var(--re-bg)',
                  borderColor: 'var(--re-border)',
                  color: 'var(--re-text)',
                }}
              />
            </label>
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--re-accent)', color: 'var(--re-accent-text)' }}
            >
              <span>PIN’i Güncelle</span>
            </button>
            {pinChangedMsg && (
              <p className="text-sm font-medium" style={{ color: 'var(--re-text-muted)' }}>
                {pinChangedMsg}
              </p>
            )}
          </form>
        </div>
      </section>

      {/* Metin Paketi Ekleme */}
      <section
        className="rounded-xl border p-5"
        style={{ backgroundColor: 'var(--re-bg)', borderColor: 'var(--re-border)' }}
      >
        <h2 className="text-lg font-bold">Kitaplığa Metin Paketi Ekle</h2>
        <form onSubmit={handleAddPack} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block sm:col-span-1">
              <span className="text-sm font-semibold">Başlık</span>
              <input
                type="text"
                value={packTitle}
                onChange={(e) => setPackTitle(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-lg border px-3 py-2 text-base"
                style={{ backgroundColor: 'var(--re-surface)', borderColor: 'var(--re-border)', color: 'var(--re-text)' }}
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold">Düzey</span>
              <input
                type="text"
                value={packGrade}
                onChange={(e) => setPackGrade(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-lg border px-3 py-2 text-base"
                style={{ backgroundColor: 'var(--re-surface)', borderColor: 'var(--re-border)', color: 'var(--re-text)' }}
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold">Ders / Konu</span>
              <input
                type="text"
                value={packSubject}
                onChange={(e) => setPackSubject(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-lg border px-3 py-2 text-base"
                style={{ backgroundColor: 'var(--re-surface)', borderColor: 'var(--re-border)', color: 'var(--re-text)' }}
              />
            </label>
          </div>
          <label className="block">
            <span className="text-sm font-semibold">Metin İçeriği</span>
            <textarea
              rows={4}
              value={packContent}
              onChange={(e) => setPackContent(e.target.value)}
              className="mt-1 w-full rounded-lg border p-3 text-base"
              style={{ backgroundColor: 'var(--re-surface)', borderColor: 'var(--re-border)', color: 'var(--re-text)' }}
            />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--re-accent)', color: 'var(--re-accent-text)' }}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Kitaplığa Kaydet</span>
            </button>
            {packSavedMsg && (
              <span className="text-sm font-semibold" style={{ color: 'var(--re-success)' }}>
                {packSavedMsg}
              </span>
            )}
          </div>
        </form>

        <div className="mt-6 border-t pt-4" style={{ borderColor: 'var(--re-border)' }}>
          <h3 className="text-base font-bold">Mevcut Kitaplık ({library.length})</h3>
          <ul className="mt-2 divide-y" style={{ borderColor: 'var(--re-border)' }}>
            {library.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-semibold">{item.title}</span>
                  <span className="ml-2 text-sm" style={{ color: 'var(--re-text-muted)' }}>
                    · {item.gradeLabel} · {item.wordCount} kelime
                  </span>
                </div>
                {item.source !== 'ornek' && (
                  <button
                    type="button"
                    onClick={() => deleteLibraryText(item.id)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-3 py-1 text-xs font-semibold cursor-pointer"
                    style={{ borderColor: 'var(--re-border)', color: 'var(--re-danger)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sil</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Öğrenci Koduna Göre Rapor */}
      <section
        className="rounded-xl border p-5"
        style={{ backgroundColor: 'var(--re-bg)', borderColor: 'var(--re-border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Öğrenci Koduna Göre Rapor</h2>
          <input
            type="text"
            value={filterCode}
            onChange={(e) => setFilterCode(e.target.value)}
            placeholder="Kod filtrele (örn: OGR-01)"
            className="min-h-[40px] rounded-lg border px-3 py-1.5 text-sm"
            style={{ backgroundColor: 'var(--re-surface)', borderColor: 'var(--re-border)', color: 'var(--re-text)' }}
          />
        </div>

        {filteredSessions.length === 0 ? (
          <p className="mt-4 text-sm" style={{ color: 'var(--re-text-muted)' }}>
            Bu filtreye uygun oturum bulunamadı.
          </p>
        ) : (
          <ul className="mt-3 divide-y" style={{ borderColor: 'var(--re-border)' }}>
            {filteredSessions.map((s) => (
              <li key={s.oturum_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span>
                  <strong>{s.ogrenci_kodu}</strong> · {s.tarih} · {s.metin_baslik} ({s.mod})
                </span>
                <span className="re-tabular font-semibold">
                  {s.wpm} k/dk · Quiz {s.quiz_dogru}/{s.quiz_toplam} · Memnuniyet {s.memnuniyet ?? '—'}/5
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
