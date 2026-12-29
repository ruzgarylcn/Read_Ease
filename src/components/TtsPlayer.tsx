import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
} from 'lucide-react';
import {
  getLocalTurkishVoices,
  LocalVoiceInfo,
  requestPiperWav,
  stopAllSpeech,
} from '../lib/tts';
import {
  BUILTIN_LOCAL_TR_VOICE_ID,
  BUILTIN_LOCAL_TR_VOICE_LABEL,
  LocalSynthesisResult,
  synthesizeLocalTurkish,
} from '../lib/espeakTts';

interface TtsPlayerProps {
  sentences: string[];
  rate: number;
  onRateChange: (rate: number) => void;
  backendUrl: string;
  piperAvailable: boolean;
  activeSentenceIndex: number | null;
  onSentenceChange: (index: number | null) => void;
  onWordCharChange: (charIndex: number | null) => void;
  onPlayingChange?: (playing: boolean) => void;
  onStatusChange?: (message: string | null) => void;
}

export const TtsPlayer: React.FC<TtsPlayerProps> = ({
  sentences,
  rate,
  onRateChange,
  backendUrl,
  piperAvailable,
  activeSentenceIndex,
  onSentenceChange,
  onWordCharChange,
  onPlayingChange,
  onStatusChange,
}) => {
  const [localVoices, setLocalVoices] = useState<LocalVoiceInfo[]>([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>(BUILTIN_LOCAL_TR_VOICE_ID);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [modeLabel, setModeLabel] = useState<string>('');
  const [warning, setWarning] = useState<string | null>(null);
  const [loadingLocalVoice, setLoadingLocalVoice] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const prefetchCacheRef = useRef<Map<number, { wavUrl: string; timings: LocalSynthesisResult['timings'] }>>(
    new Map()
  );
  const prefetchInFlightRef = useRef<Set<number>>(new Set());
  const playingIndexRef = useRef<number>(0);
  const cancelledRef = useRef<boolean>(false);
  const currentUrlRef = useRef<string | null>(null);
  const userChoseVoiceRef = useRef<boolean>(false);

  const clearPrefetchCache = useCallback(() => {
    for (const item of prefetchCacheRef.current.values()) {
      URL.revokeObjectURL(item.wavUrl);
    }
    prefetchCacheRef.current.clear();
    prefetchInFlightRef.current.clear();
  }, []);

  const releaseCurrentUrl = useCallback(() => {
    if (currentUrlRef.current) {
      URL.revokeObjectURL(currentUrlRef.current);
      currentUrlRef.current = null;
    }
  }, []);

  const setPlayingState = useCallback(
    (playing: boolean) => {
      setIsPlaying(playing);
      onPlayingChange?.(playing);
    },
    [onPlayingChange]
  );

  const refreshVoices = useCallback(() => {
    const found = getLocalTurkishVoices();
    setLocalVoices(found);
    if (!userChoseVoiceRef.current) {
      setSelectedVoiceName(found.length > 0 ? found[0].name : BUILTIN_LOCAL_TR_VOICE_ID);
    }
    setWarning(null);
    onStatusChange?.(null);
  }, [onStatusChange]);

  useEffect(() => {
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
      return () => {
        window.speechSynthesis.removeEventListener('voiceschanged', refreshVoices);
      };
    }
  }, [refreshVoices]);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      stopAllSpeech(audioRef.current);
      releaseCurrentUrl();
      clearPrefetchCache();
      onPlayingChange?.(false);
    };
  }, [clearPrefetchCache, releaseCurrentUrl, onPlayingChange]);

  const stopPlayback = useCallback(() => {
    cancelledRef.current = true;
    stopAllSpeech(audioRef.current);
    if (audioRef.current) {
      audioRef.current.ontimeupdate = null;
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
    }
    releaseCurrentUrl();
    clearPrefetchCache();
    setLoadingLocalVoice(false);
    setPlayingState(false);
    setIsPaused(false);
    onSentenceChange(null);
    onWordCharChange(null);
  }, [clearPrefetchCache, releaseCurrentUrl, setPlayingState, onSentenceChange, onWordCharChange]);

  // C5: Piper veya yerleşik eSpeak-NG yolunda en fazla 1 cümle ileriden önbellekleme (boşluksuz geçiş)
  const prefetchNextSentence = useCallback(
    (nextIdx: number, mode: 'piper' | 'espeak') => {
      if (nextIdx < 0 || nextIdx >= sentences.length) return;
      if (prefetchCacheRef.current.has(nextIdx) || prefetchInFlightRef.current.has(nextIdx)) return;

      prefetchInFlightRef.current.add(nextIdx);
      const task =
        mode === 'piper'
          ? requestPiperWav(backendUrl, sentences[nextIdx], rate).then((wavUrl) =>
              wavUrl ? { wavUrl, timings: [] } : null
            )
          : synthesizeLocalTurkish(sentences[nextIdx], rate).then((res) =>
              res ? { wavUrl: res.wavUrl, timings: res.timings } : null
            );

      void task
        .then((entry) => {
          prefetchInFlightRef.current.delete(nextIdx);
          if (!entry) return;
          if (cancelledRef.current) {
            URL.revokeObjectURL(entry.wavUrl);
            return;
          }
          prefetchCacheRef.current.set(nextIdx, entry);
        })
        .catch(() => {
          prefetchInFlightRef.current.delete(nextIdx);
        });
    },
    [sentences, backendUrl, rate]
  );

  const speakSentenceAt = useCallback(
    async (idx: number) => {
      if (idx < 0 || idx >= sentences.length) {
        stopPlayback();
        return;
      }

      cancelledRef.current = false;
      playingIndexRef.current = idx;
      onSentenceChange(idx);
      onWordCharChange(null);
      releaseCurrentUrl();

      const sentence = sentences[idx];
      const useBuiltinEspeak = selectedVoiceName === BUILTIN_LOCAL_TR_VOICE_ID;
      const chosenVoice = !useBuiltinEspeak
        ? localVoices.find((v) => v.name === selectedVoiceName)?.voice ?? localVoices[0]?.voice
        : undefined;

      // Öncelik 1: SADECE localService === true olan yerel Türkçe ses (bulut sesi ASLA çağrılmaz)
      if (chosenVoice && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(sentence);
        utterance.voice = chosenVoice;
        utterance.lang = chosenVoice.lang || 'tr-TR';
        utterance.rate = rate;

        setModeLabel(`Yerel ses: ${chosenVoice.name}`);
        setWarning(null);
        setLoadingLocalVoice(false);
        setPlayingState(true);
        setIsPaused(false);

        utterance.onboundary = (event) => {
          if (event.name === 'word') {
            onWordCharChange(event.charIndex);
          }
        };

        utterance.onend = () => {
          if (cancelledRef.current) return;
          if (idx + 1 < sentences.length) {
            void speakSentenceAt(idx + 1);
          } else {
            stopPlayback();
          }
        };

        utterance.onerror = () => {
          if (cancelledRef.current) return;
          stopPlayback();
          setWarning('Seslendirme sırasında bir şeyler ters gitti, tekrar deneyelim.');
        };

        window.speechSynthesis.speak(utterance);
        return;
      }

      // Öncelik 2: Yerel Piper TTS (tr_TR-dfki-medium) WAV + 1 cümle ahead prefetch
      if (piperAvailable && !useBuiltinEspeak) {
        setModeLabel('Yerel Piper TTS (cümle vurgulu)');
        setPlayingState(true);
        setIsPaused(false);

        let entry = prefetchCacheRef.current.get(idx) ?? null;
        if (entry) {
          prefetchCacheRef.current.delete(idx);
        } else {
          const wavUrl = await requestPiperWav(backendUrl, sentence, rate);
          entry = wavUrl ? { wavUrl, timings: [] } : null;
        }

        if (cancelledRef.current) {
          if (entry) URL.revokeObjectURL(entry.wavUrl);
          return;
        }
        if (entry) {
          const audio = audioRef.current ?? new Audio();
          audioRef.current = audio;
          currentUrlRef.current = entry.wavUrl;
          audio.src = entry.wavUrl;
          audio.playbackRate = 1.0;
          audio.ontimeupdate = null;

          prefetchNextSentence(idx + 1, 'piper');

          audio.onended = () => {
            releaseCurrentUrl();
            if (cancelledRef.current) return;
            if (idx + 1 < sentences.length) {
              void speakSentenceAt(idx + 1);
            } else {
              stopPlayback();
            }
          };
          await audio.play().catch(() => {
            releaseCurrentUrl();
            stopPlayback();
            setWarning('Ses oynatılamadı, tekrar deneyelim.');
          });
          return;
        }
      }

      // Öncelik 3: Yerleşik çevrimdışı eSpeak-NG Türkçe WASM sesi (kelime vurgulu, dış ağ yok)
      setModeLabel(BUILTIN_LOCAL_TR_VOICE_LABEL);
      setWarning(null);
      setIsPaused(false);

      let cached = prefetchCacheRef.current.get(idx) ?? null;
      if (cached) {
        prefetchCacheRef.current.delete(idx);
      } else {
        setLoadingLocalVoice(true);
        const res = await synthesizeLocalTurkish(sentence, rate);
        setLoadingLocalVoice(false);
        cached = res ? { wavUrl: res.wavUrl, timings: res.timings } : null;
      }

      if (cancelledRef.current) {
        if (cached) URL.revokeObjectURL(cached.wavUrl);
        return;
      }

      if (!cached) {
        stopPlayback();
        setWarning('Yerel Türkçe ses başlatılamadı, lütfen tekrar deneyin.');
        return;
      }

      const audio = audioRef.current ?? new Audio();
      audioRef.current = audio;
      currentUrlRef.current = cached.wavUrl;
      audio.src = cached.wavUrl;
      audio.playbackRate = 1.0;

      const timings = cached.timings;
      let lastTimingIdx = -1;
      audio.ontimeupdate = () => {
        if (timings.length === 0) return;
        const ms = audio.currentTime * 1000;
        let activeIdx = -1;
        for (let i = 0; i < timings.length; i++) {
          if (timings[i].audioPosMs <= ms + 40) activeIdx = i;
          else break;
        }
        if (activeIdx !== lastTimingIdx) {
          lastTimingIdx = activeIdx;
          onWordCharChange(activeIdx >= 0 ? timings[activeIdx].charIndex : null);
        }
      };

      audio.onended = () => {
        audio.ontimeupdate = null;
        onWordCharChange(null);
        releaseCurrentUrl();
        if (cancelledRef.current) return;
        if (idx + 1 < sentences.length) {
          void speakSentenceAt(idx + 1);
        } else {
          stopPlayback();
        }
      };

      setPlayingState(true);
      prefetchNextSentence(idx + 1, 'espeak');

      await audio.play().catch(() => {
        releaseCurrentUrl();
        stopPlayback();
        setWarning('Ses oynatılamadı, tekrar deneyelim.');
      });
    },
    [
      sentences,
      localVoices,
      selectedVoiceName,
      rate,
      piperAvailable,
      backendUrl,
      onSentenceChange,
      onWordCharChange,
      setPlayingState,
      stopPlayback,
      releaseCurrentUrl,
      prefetchNextSentence,
    ]
  );

  const handlePlayOrResume = () => {
    if (sentences.length === 0) return;

    if (
      isPaused &&
      selectedVoiceName !== BUILTIN_LOCAL_TR_VOICE_ID &&
      localVoices.length > 0 &&
      'speechSynthesis' in window
    ) {
      window.speechSynthesis.resume();
      setIsPaused(false);
      setPlayingState(true);
      return;
    }

    if (isPaused && audioRef.current) {
      void audioRef.current.play();
      setIsPaused(false);
      setPlayingState(true);
      return;
    }

    const startIdx = activeSentenceIndex ?? 0;
    void speakSentenceAt(startIdx);
  };

  const handlePause = () => {
    if (
      selectedVoiceName !== BUILTIN_LOCAL_TR_VOICE_ID &&
      localVoices.length > 0 &&
      'speechSynthesis' in window &&
      window.speechSynthesis.speaking
    ) {
      window.speechSynthesis.pause();
      setIsPaused(true);
      setPlayingState(false);
      return;
    }
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setIsPaused(true);
      setPlayingState(false);
    }
  };

  const handlePrev = () => {
    const nextIdx = Math.max(0, (activeSentenceIndex ?? playingIndexRef.current) - 1);
    void speakSentenceAt(nextIdx);
  };

  const handleNext = () => {
    const nextIdx = Math.min(sentences.length - 1, (activeSentenceIndex ?? playingIndexRef.current) + 1);
    void speakSentenceAt(nextIdx);
  };

  return (
    <section
      aria-label="Sesli Okuyucu"
      className="rounded-xl border p-4 sm:p-5"
      style={{
        backgroundColor: 'var(--re-surface)',
        borderColor: 'var(--re-border)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Volume2 className="h-5 w-5 shrink-0" style={{ color: 'var(--re-accent)' }} aria-hidden="true" />
          <h2 className="text-base font-bold">Sesli Okuyucu</h2>
          {(loadingLocalVoice || modeLabel) && (
            <span className="text-sm" style={{ color: 'var(--re-text-muted)' }}>
              · {loadingLocalVoice ? 'Yerel Türkçe ses hazırlanıyor...' : modeLabel}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            disabled={sentences.length === 0}
            aria-label="Önceki cümleyi oku"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--re-bg)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text)',
            }}
          >
            <SkipBack className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Önceki</span>
          </button>

          {!isPlaying ? (
            <button
              type="button"
              onClick={handlePlayOrResume}
              disabled={sentences.length === 0 || loadingLocalVoice}
              aria-label={isPaused ? 'Seslendirmeye devam et' : 'Metni dinle'}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--re-accent)',
                color: 'var(--re-accent-text)',
              }}
            >
              <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isPaused ? 'Devam' : 'Dinle'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePause}
              aria-label="Seslendirmeyi duraklat"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--re-accent)',
                color: 'var(--re-accent-text)',
              }}
            >
              <Pause className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Duraklat</span>
            </button>
          )}

          <button
            type="button"
            onClick={stopPlayback}
            disabled={!isPlaying && !isPaused && !loadingLocalVoice}
            aria-label="Seslendirmeyi durdur"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--re-bg)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text)',
            }}
          >
            <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Durdur</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            disabled={sentences.length === 0}
            aria-label="Sonraki cümleyi oku"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--re-bg)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text)',
            }}
          >
            <SkipForward className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Sonraki</span>
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-6">
        <label className="flex items-center gap-3 text-sm font-semibold">
          <span className="whitespace-nowrap">
            Hız: <span className="re-tabular">{rate.toFixed(1)}x</span>
          </span>
          <input
            type="range"
            min={0.6}
            max={1.4}
            step={0.1}
            value={rate}
            onChange={(e) => onRateChange(Number(e.target.value))}
            className="w-36 accent-blue-700"
            aria-label="Okuma hızı"
          />
        </label>

        <label className="flex items-center gap-2 text-sm font-semibold">
          <span className="whitespace-nowrap">Yerel ses:</span>
          <select
            value={selectedVoiceName}
            onChange={(e) => {
              userChoseVoiceRef.current = true;
              setSelectedVoiceName(e.target.value);
            }}
            className="min-h-[40px] rounded-lg border px-3 py-1.5 text-sm font-medium"
            style={{
              backgroundColor: 'var(--re-bg)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text)',
            }}
          >
            {localVoices.map((v) => (
              <option key={v.name} value={v.name}>
                {v.name} ({v.lang})
              </option>
            ))}
            <option value={BUILTIN_LOCAL_TR_VOICE_ID}>
              {BUILTIN_LOCAL_TR_VOICE_LABEL} (tr)
            </option>
          </select>
        </label>

        <span className="text-sm" style={{ color: 'var(--re-text-muted)' }}>
          Hız, sonraki cümlede geçerli olur. · %100 çevrimdışı yerel ses kullanılır.
        </span>
      </div>

      {warning && (
        <p
          role="alert"
          className="mt-3 rounded-lg border px-4 py-2.5 text-sm font-semibold"
          style={{
            backgroundColor: 'var(--re-warn-bg)',
            borderColor: 'var(--re-border)',
            color: 'var(--re-warn)',
          }}
        >
          {warning}
        </p>
      )}
    </section>
  );
};
