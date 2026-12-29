/**
 * Gizlilik öncelikli TTS katmanı.
 * KRİTİK: Web Speech API içinde YALNIZCA voice.localService === true olan sesler kullanılır.
 * Chrome "Google ..." bulut sesleri kesinlikle filtrelenir ve ASLA çağrılmaz.
 * Cihazda yerel Türkçe ses yoksa isteğe bağlı olarak yerel backend /api/tts (Piper WAV) kullanılır.
 */

export interface LocalVoiceInfo {
  voice: SpeechSynthesisVoice;
  name: string;
  lang: string;
}

const CLOUD_VOICE_PATTERNS = [/\bgoogle\b/i, /\bcloud\b/i, /\bonline\b/i, /\bneural cloud\b/i];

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
  if (audioEl) {
    audioEl.pause();
    audioEl.currentTime = 0;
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
