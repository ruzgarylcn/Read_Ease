import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'ocr');
const CORE_OUT = path.join(OUT_DIR, 'core');
const LANG_OUT = path.join(OUT_DIR, 'lang');

function fail(message) {
  console.error(`HATA (copy-ocr-assets): ${message}`);
  process.exit(1);
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function findTrainedData(baseDir) {
  // Öncelik: tessdata_fast / LSTM_ONLY ile hızlı ve küçük 4.0.0_best_int
  const preferred = [
    path.join(baseDir, '4.0.0_best_int', 'tur.traineddata.gz'),
    path.join(baseDir, '4.0.0', 'tur.traineddata.gz'),
  ];
  for (const p of preferred) {
    if (fs.existsSync(p)) return p;
  }

  // Yedek: klasörü özyinelemeli tara
  const stack = [baseDir];
  while (stack.length > 0) {
    const dir = stack.pop();
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.name.endsWith('.traineddata.gz')) return full;
    }
  }
  return null;
}

function main() {
  const workerSrc = path.join(ROOT, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js');
  const coreSrcDir = path.join(ROOT, 'node_modules', 'tesseract.js-core');
  const langPkgDir = path.join(ROOT, 'node_modules', '@tesseract.js-data', 'tur');

  if (!fs.existsSync(workerSrc)) {
    fail('node_modules/tesseract.js/dist/worker.min.js bulunamadı. Önce npm ci çalıştırın.');
  }
  if (!fs.existsSync(coreSrcDir)) {
    fail('node_modules/tesseract.js-core bulunamadı. Önce npm ci çalıştırın.');
  }
  if (!fs.existsSync(langPkgDir)) {
    fail('node_modules/@tesseract.js-data/tur bulunamadı. Önce npm ci çalıştırın.');
  }

  const coreFiles = fs
    .readdirSync(coreSrcDir)
    .filter((f) => /^tesseract-core.*\.(wasm\.js|wasm)$/.test(f))
    .sort();

  if (coreFiles.length === 0) {
    fail('tesseract.js-core içinde hiç tesseract-core*.wasm(.js) dosyası bulunamadı.');
  }

  const langSrc = findTrainedData(langPkgDir);
  if (!langSrc) {
    fail('@tesseract.js-data/tur içinde *.traineddata.gz dil dosyası bulunamadı.');
  }

  // Hedef dizinleri temizle ve yeniden oluştur (README.md korunur)
  fs.mkdirSync(CORE_OUT, { recursive: true });
  fs.mkdirSync(LANG_OUT, { recursive: true });

  const entries = [];
  const recordCopy = (src, dest, relOut) => {
    fs.cpSync(src, dest, { force: true });
    const stat = fs.statSync(dest);
    entries.push({
      path: relOut,
      size: stat.size,
      sha256: sha256File(dest),
    });
  };

  recordCopy(workerSrc, path.join(OUT_DIR, 'worker.min.js'), 'worker.min.js');

  for (const file of coreFiles) {
    recordCopy(path.join(coreSrcDir, file), path.join(CORE_OUT, file), `core/${file}`);
  }

  recordCopy(langSrc, path.join(LANG_OUT, 'tur.traineddata.gz'), 'lang/tur.traineddata.gz');

  const manifest = {
    generatedBy: 'scripts/copy-ocr-assets.mjs',
    langSource: path.relative(ROOT, langSrc).split(path.sep).join('/'),
    files: entries,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf-8');
  console.log(
    `OCR varlıkları kopyalandı: ${entries.length} dosya (dil: ${manifest.langSource}) → public/ocr/`
  );
}

main();
