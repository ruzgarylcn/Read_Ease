/**
 * Tamamen yerel, çevrimdışı tarayıcı içi Türkçe TTS katmanı (eSpeak-NG Emscripten/WASM).
 * Varlıklar aynı kökenden (/tts/espeak-ng.js ve /tts/espeak-ng.data) yüklenir;
 * dış ağ isteği ASLA yapılmaz.
 */

export interface WordTiming {
  charIndex: number;
  length: number;
  audioPosMs: number;
}

export interface LocalSynthesisResult {
  wavUrl: string;
  timings: WordTiming[];
  sampleRate: number;
  durationMs: number;
}

interface EspeakEvent {
  get_type: () => number;
  get_text_position: () => number;
  get_length: () => number;
  get_audio_position: () => number;
}

interface EspeakWorkerInstance {
  set_voice: (lang: string, name: string) => number;
  set_rate: (wpm: number) => void;
  set_volume: (vol: number) => void;
  set_pitch: (pitch: number) => void;
  get_samplerate: () => number;
  getSizeOfEventStruct_: () => number;
  synth_: (text: string, callbackPtr: number) => void;
}

interface EspeakModule {
  HEAP16: Int16Array;
  espeak_EVENT: unknown;
  espeakEVENT_LIST_TERMINATED: number;
  espeakEVENT_WORD: number;
  eSpeakNGWorker: new () => EspeakWorkerInstance;
  addFunction: (
    fn: (samplesPtr: number, numSamples: number, eventsPtr: number) => number,
    signature: string
  ) => number;
  removeFunction: (fnPtr: number) => void;
  wrapPointer: (ptr: number, cls: unknown) => EspeakEvent;
}

let modulePromise: Promise<EspeakModule> | null = null;
let workerInstance: EspeakWorkerInstance | null = null;

async function ensureEspeak(): Promise<{ mod: EspeakModule; worker: EspeakWorkerInstance }> {
  if (!modulePromise) {
    // Vite dev sunucusu public/ altındaki dosyaların doğrudan import edilmesini engeller.
    // Aynı kökenden fetch ile okuyup import.meta.url'yi mutlak /tts/ adresine sabitleyerek Blob ESM olarak yükleriz.
    modulePromise = (async () => {
      const scriptUrl = new URL('/tts/espeak-ng.js', window.location.origin).href;
      const res = await fetch(scriptUrl);
      if (!res.ok) {
        throw new Error(`Yerel TTS betiği yüklenemedi (${res.status})`);
      }
      const source = (await res.text()).replaceAll('import.meta.url', JSON.stringify(scriptUrl));
      const blob = new Blob([source], { type: 'text/javascript' });
      const blobUrl = URL.createObjectURL(blob);
      try {
        const mod = (await import(/* @vite-ignore */ blobUrl)) as {
          default: () => Promise<EspeakModule>;
        };
        return await mod.default();
      } finally {
        URL.revokeObjectURL(blobUrl);
      }
    })().catch((err) => {
      modulePromise = null;
      throw err;
    });
  }
  const mod = await modulePromise;
  if (!workerInstance) {
    const worker = new mod.eSpeakNGWorker();
    worker.set_voice('tr', '');
    worker.set_volume(100);
    worker.set_pitch(50);
    workerInstance = worker;
  }
  return { mod, worker: workerInstance };
}

/**
 * 16-bit mono PCM örneklerini standart RIFF/WAVE ikili dosyasına dönüştürür.
 */
function encodeWavMono16(chunks: Int16Array[], sampleRate: number): Blob {
  const totalSamples = chunks.reduce((sum, c) => sum + c.length, 0);
  const dataBytes = totalSamples * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // Linear PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (const chunk of chunks) {
    for (let i = 0; i < chunk.length; i++) {
      view.setInt16(offset, chunk[i], true);
      offset += 2;
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Verilen Türkçe metni yerel WASM eSpeak-NG ile WAV'a dönüştürür ve kelime zamanlamalarını döndürür.
 */
export async function synthesizeLocalTurkish(
  text: string,
  rate = 1.0
): Promise<LocalSynthesisResult | null> {
  const clean = text.trim();
  if (!clean || typeof window === 'undefined') return null;

  try {
    const { mod, worker } = await ensureEspeak();
    // Disleksi dostu net okuma için 1.0x hızı 150 kelime/dk olarak ayarla.
    const wpm = Math.max(85, Math.min(260, Math.round(150 * rate)));
    worker.set_voice('tr', '');
    worker.set_rate(wpm);

    const sampleRate = worker.get_samplerate() || 22050;
    const eventSize = worker.getSizeOfEventStruct_();
    const chunks: Int16Array[] = [];
    const timings: WordTiming[] = [];

    const callbackPtr = mod.addFunction((samplesPtr, numSamples, eventsPtr) => {
      if (samplesPtr && numSamples > 0) {
        const view = new Int16Array(mod.HEAP16.buffer, samplesPtr, numSamples);
        chunks.push(new Int16Array(view));
      }
      if (eventsPtr && eventSize > 0) {
        let ptr = eventsPtr;
        for (let i = 0; i < 128; i++) {
          const ev = mod.wrapPointer(ptr, mod.espeak_EVENT);
          const type = ev.get_type();
          if (type === mod.espeakEVENT_LIST_TERMINATED) break;
          if (type === mod.espeakEVENT_WORD) {
            timings.push({
              charIndex: Math.max(0, ev.get_text_position() - 1),
              length: Math.max(0, ev.get_length()),
              audioPosMs: Math.max(0, ev.get_audio_position()),
            });
          }
          ptr += eventSize;
        }
      }
      return 0;
    }, 'iiii');

    try {
      worker.synth_(clean, callbackPtr);
    } finally {
      mod.removeFunction(callbackPtr);
    }

    const totalSamples = chunks.reduce((sum, c) => sum + c.length, 0);
    if (totalSamples === 0) return null;

    const blob = encodeWavMono16(chunks, sampleRate);
    return {
      wavUrl: URL.createObjectURL(blob),
      timings,
      sampleRate,
      durationMs: Math.round((totalSamples / sampleRate) * 1000),
    };
  } catch {
    return null;
  }
}

export const BUILTIN_LOCAL_TR_VOICE_ID = '__readease_espeak_tr__';
export const BUILTIN_LOCAL_TR_VOICE_LABEL = 'ReadEase Yerel Türkçe (eSpeak-NG)';
