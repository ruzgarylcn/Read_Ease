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
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [modeLabel, setModeLabel] = useState<string>('');
  const [warning, setWarning] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const prefetchCacheRef = useRef<Map<number, string>>(new Map());
  const prefetchInFlightRef = useRef<Set<number>>(new Set());
  const playingIndexRef = useRef<number>(0);
  const cancelledRef = useRef<boolean>(false);

  const clearPrefetchCache = useCallback(() => {
    for (const url of prefetchCacheRef.current.values()) {
      URL.revokeObjectURL(url);
    }
    prefetchCacheRef.current.clear();
    prefetchInFlightRef.current.clear();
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
    if (found.length > 0 && !selectedVoiceName) {
      setSelectedVoiceName(found[0].name);
    }
    if (found.length === 0 && !piperAvailable) {
      const msg = 'Bu cihazda yerel Türkçe ses bulunamadı';
      setWarning(msg);
      onStatusChange?.(msg);
    } else {
      setWarning(null);
      onStatusChange?.(null);
    }
  }, [selectedVoiceName, piperAvailable, onStatusChange]);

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
      clearPrefetchCache();
      onPlayingChange?.(false);
    };
  }, [clearPrefetchCache, onPlayingChange]);

  const stopPlayback = useCallback(() => {
    cancelledRef.current = true;
    stopAllSpeech(audioRef.current);
    clearPrefetchCache();
    setPlayingState(false);
    setIsPaused(false);
    onSentenceChange(null);
    onWordCharChange(null);
  }, [clearPrefetchCache, setPlayingState, onSentenceChange, onWordCharChange]);

  // C5: Piper yolunda en fazla 1 cümle ileriden önbellekleme (boşluksuz geçiş)
  const prefetchNextSentence = useCallback(
    (nextIdx: number) => {
      if (!piperAvailable) return;
      if (nextIdx < 0 || nextIdx >= sentences.length) return;
      if (prefetchCacheRef.current.has(nextIdx) || prefetchInFlightRef.current.has(nextIdx)) return;

      prefetchInFlightRef.current.add(nextIdx);
      void requestPiperWav(backendUrl, sentences[nextIdx], rate)
        .then((url) => {
          prefetchInFlightRef.current.delete(nextIdx);
          if (!url) return;
          if (cancelledRef.current) {
            URL.revokeObjectURL(url);
            return;
          }
          prefetchCacheRef.current.set(nextIdx, url);
        })
        .catch(() => {
          prefetchInFlightRef.current.delete(nextIdx);
        });
    },
    [piperAvailable, sentences, backendUrl, rate]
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

      const sentence = sentences[idx];
      const chosenVoice =
        localVoices.find((v) => v.name === selectedVoiceName)?.voice ?? localVoices[0]?.voice;

      // Öncelik 1: SADECE localService === true olan yerel Türkçe ses (bulut sesi ASLA çağrılmaz)
      if (chosenVoice && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(sentence);
        utterance.voice = chosenVoice;
        utterance.lang = chosenVoice.lang || 'tr-TR';
        utterance.rate = rate;

        setModeLabel(`Yerel ses: ${chosenVoice.name}`);
        setWarning(null);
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
      if (piperAvailable) {
        setModeLabel('Yerel Piper TTS (cümle vurgulu)');
        setPlayingState(true);
        setIsPaused(false);

        let wavUrl = prefetchCacheRef.current.get(idx) ?? null;
        if (wavUrl) {
          prefetchCacheRef.current.delete(idx);
        } else {
          wavUrl = await requestPiperWav(backendUrl, sentence, rate);
        }

        if (cancelledRef.current) {
          if (wavUrl) URL.revokeObjectURL(wavUrl);
          return;
        }
        if (!wavUrl) {
          stopPlayback();
          setWarning('Bu cihazda yerel Türkçe ses bulunamadı');
          return;
        }

        const audio = audioRef.current ?? new Audio();
        audioRef.current = audio;
        const currentUrl = wavUrl;
        audio.src = currentUrl;
        audio.playbackRate = 1.0;

        // Bir sonraki cümleyi arka planda hazırla
        prefetchNextSentence(idx + 1);

        audio.onended = () => {
          URL.revokeObjectURL(currentUrl);
          if (cancelledRef.current) return;
          if (idx + 1 < sentences.length) {
            void speakSentenceAt(idx + 1);
          } else {
            stopPlayback();
          }
        };
        await audio.play().catch(() => {
          URL.revokeObjectURL(currentUrl);
          stopPlayback();
          setWarning('Ses oynatılamadı, tekrar deneyelim.');
        });
        return;
      }

      // Hiç yerel ses yok: bulut sesi ASLA çağrılmaz!
      setWarning('Bu cihazda yerel Türkçe ses bulunamadı');
      setModeLabel('');
      stopPlayback();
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
      prefetchNextSentence,
    ]
  );

  const handlePlayOrResume = () => {
    if (sentences.length === 0) return;

    if (isPaused && localVoices.length > 0 && 'speechSynthesis' in window) {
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
    if (localVoices.length > 0 && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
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
          {modeLabel && (
            <span className="text-sm" style={{ color: 'var(--re-text-muted)' }}>
              · {modeLabel}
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
              disabled={sentences.length === 0}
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
            disabled={!isPlaying && !isPaused}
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

        {localVoices.length > 0 && (
          <label className="flex items-center gap-2 text-sm font-semibold">
            <span className="whitespace-nowrap">Yerel ses:</span>
            <select
              value={selectedVoiceName}
              onChange={(e) => setSelectedVoiceName(e.target.value)}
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
            </select>
          </label>
        )}

        <span className="text-sm" style={{ color: 'var(--re-text-muted)' }}>
          Hız, sonraki cümlede geçerli olur. · Yalnızca yerel sesler kullanılır.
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
          {!piperAvailable &&
            ' — Gizlilik gereği bulut sesleri çağrılmaz. Yerel masaüstü kurulumda Piper TTS (tr_TR-dfki-medium) otomatik devreye girer.'}
        </p>
      )}
    </section>
  );
};
