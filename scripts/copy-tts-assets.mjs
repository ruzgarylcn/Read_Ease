import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT, 'node_modules', '@echogarden', 'espeak-ng-emscripten');
const OUT_DIR = path.join(ROOT, 'public', 'tts');

function fail(message) {
  console.error(`HATA (copy-tts-assets): ${message}`);
  process.exit(1);
}

function main() {
  const jsSrc = path.join(SRC_DIR, 'espeak-ng.js');
  const dataSrc = path.join(SRC_DIR, 'espeak-ng.data');

  if (!fs.existsSync(jsSrc) || !fs.existsSync(dataSrc)) {
    fail('node_modules/@echogarden/espeak-ng-emscripten içinde espeak-ng.js/data bulunamadı.');
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.cpSync(jsSrc, path.join(OUT_DIR, 'espeak-ng.js'), { force: true });
  fs.cpSync(dataSrc, path.join(OUT_DIR, 'espeak-ng.data'), { force: true });

  const sizeMb = (fs.statSync(path.join(OUT_DIR, 'espeak-ng.data')).size / (1024 * 1024)).toFixed(1);
  console.log(`Yerel TTS varlıkları kopyalandı: espeak-ng.js + espeak-ng.data (${sizeMb} MB) → public/tts/`);
}

main();
