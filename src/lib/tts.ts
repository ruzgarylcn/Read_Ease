import { synthesizeLocalTurkish } from './espeakTts';

/**
 * Gizlilik öncelikli TTS katmanı.
 * KRİTİK: Web Speech API içinde YALNIZCA voice.localService === true olan sesler kullanılır.
 * Chrome "Google ..." bulut sesleri kesinlikle filtrelenir ve ASLA çağrılmaz.
 * Cihazda yerel Türkçe ses yoksa yerel backend /api/tts (Piper WAV) veya
 * tarayıcı içi çevrimdışı eSpeak-NG Türkçe WASM sesi kullanılır.
 */

export interface LocalVoiceInfo {
  voice: SpeechSynthesisVoice;
  name: string;
  lang: string;
}

const CLOUD_VOICE_PATTERNS = [/\bgoogle\b/i, /\bcloud\b/i, /\bonline\b/i, /\bneural cloud\b/i];

// Modül seviyesinde aktif tekil oynatma referansları (özet/sözlük çakışmasını önler)
let activeFallbackAudio: HTMLAudioElement | null = null;
let activeFallbackUrl: string | null = null;
let activeFallbackPlayingCb: ((playing: boolean) => void) | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;

function releaseActiveFallbackAudio(): void {
  if (activeFallbackAudio) {
    activeFallbackAudio.onended = null;
    activeFallbackAudio.onerror = null;
    activeFallbackAudio.pause();
    activeFallbackAudio.currentTime = 0;
    activeFallbackAudio = null;
  }
  if (activeFallbackUrl) {
    URL.revokeObjectURL(activeFallbackUrl);
    activeFallbackUrl = null;
  }
}

export function isStrictlyLocalTurkishVoice(voice: SpeechSynthesisVoice): boolean {
  if (voice.localService !== true) return false;
  if (CLOUD_VOICE_PATTERNS.some((re) => re.test(voice.name))) return false;
  return voice.lang.toLowerCase().startsWith('tr');
}

export function getLocalTurkishVoices(): LocalVoiceInfo[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  const all = window.speechSynthesis.getVoices();
  return all
    .filter(isStrictlyLocalTurkishVoice)
    .map((voice) => ({ voice, name: voice.name, lang: voice.lang }));
}

export interface SpeakCallbacks {
  onWordBoundary?: (charIndex: number, sentenceIndex: number) => void;
  onSentenceStart?: (sentenceIndex: number) => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export function stopAllSpeech(audioEl?: HTMLAudioElement | null): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  activeUtterance = null;
  releaseActiveFallbackAudio();
  if (audioEl) {
    audioEl.pause();
    audioEl.currentTime = 0;
  }
  if (activeFallbackPlayingCb) {
    const cb = activeFallbackPlayingCb;
    activeFallbackPlayingCb = null;
    cb(false);
  }
}

export async function requestPiperWav(
  backendUrl: string,
  text: string,
  rate: number
): Promise<string | null> {
  try {
    const res = await fetch(`${backendUrl.replace(/\/$/, '')}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, rate }),
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('audio')) return null;
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

async function playWavBlobUrl(
  wavUrl: string,
  onPlayingChange: (playing: boolean) => void,
  onWarning: (msg: string | null) => void
): Promise<boolean> {
  // Beklerken başka bir oynatma başladıysa/durdurulduysa temizle
  if (activeFallbackPlayingCb !== onPlayingChange) {
    URL.revokeObjectURL(wavUrl);
    return true;
  }

  const audio = new Audio(wavUrl);
  activeFallbackAudio = audio;
  activeFallbackUrl = wavUrl;

  const finish = () => {
    if (activeFallbackUrl === wavUrl) {
      releaseActiveFallbackAudio();
    } else {
      URL.revokeObjectURL(wavUrl);
    }
    if (activeFallbackPlayingCb === onPlayingChange) {
      activeFallbackPlayingCb = null;
      onPlayingChange(false);
    }
  };

  audio.onended = finish;
  audio.onerror = () => {
    finish();
    onWarning('Yerel ses oynatılamadı, tekrar deneyelim.');
  };

  try {
    await audio.play();
    return true;
  } catch {
    finish();
    onWarning('Yerel ses oynatılamadı, tekrar deneyelim.');
    return false;
  }
}

/**
 * Özet ve sözlük "Dinle" düğmeleri için ortak yerel seslendirme yardımcısı.
 * Öncelik 1: Yerel Türkçe Web Speech sesi (voice.localService === true).
 * Öncelik 2: Yerel backend Piper TTS (/api/tts WAV).
 * Öncelik 3: Yerleşik çevrimdışı eSpeak-NG WASM Türkçe sesi.
 * Bulut sesi ASLA çağrılmaz.
 */
export async function speakTextWithFallback(opts: {
  text: string;
  rate: number;
  backendUrl: string;
  piperAvailable: boolean;
  onPlayingChange: (playing: boolean) => void;
  onWarning: (msg: string | null) => void;
}): Promise<void> {
  const { text, rate, backendUrl, piperAvailable, onPlayingChange, onWarning } = opts;
  const cleanText = text.trim();
  if (!cleanText) return;

  stopAllSpeech();
  onWarning(null);

  const localVoices = getLocalTurkishVoices();
  if (localVoices.length > 0 && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.voice = localVoices[0].voice;
    utterance.lang = localVoices[0].lang || 'tr-TR';
    utterance.rate = rate;
    activeUtterance = utterance;
    activeFallbackPlayingCb = onPlayingChange;
    onPlayingChange(true);

    utterance.onend = () => {
      if (activeUtterance === utterance) activeUtterance = null;
      if (activeFallbackPlayingCb === onPlayingChange) activeFallbackPlayingCb = null;
      onPlayingChange(false);
    };
    utterance.onerror = () => {
      if (activeUtterance === utterance) activeUtterance = null;
      if (activeFallbackPlayingCb === onPlayingChange) activeFallbackPlayingCb = null;
      onPlayingChange(false);
    };
    window.speechSynthesis.speak(utterance);
    return;
  }

  activeFallbackPlayingCb = onPlayingChange;
  onPlayingChange(true);

  if (piperAvailable) {
    const wavUrl = await requestPiperWav(backendUrl, cleanText, rate);
    if (wavUrl) {
      await playWavBlobUrl(wavUrl, onPlayingChange, onWarning);
      return;
    }
  }

  // Yerleşik çevrimdışı Türkçe WASM sesi (dış ağ isteği yok)
  const synth = await synthesizeLocalTurkish(cleanText, rate);
  if (synth?.wavUrl) {
    await playWavBlobUrl(synth.wavUrl, onPlayingChange, onWarning);
    return;
  }

  if (activeFallbackPlayingCb === onPlayingChange) activeFallbackPlayingCb = null;
  onPlayingChange(false);
  onWarning('Bu cihazda yerel Türkçe ses bulunamadı');
}
