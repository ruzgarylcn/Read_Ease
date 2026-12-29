import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OCR_DIR = path.join(ROOT, 'public', 'ocr');
const MANIFEST_PATH = path.join(OCR_DIR, 'manifest.json');

function fail(message) {
  console.error(`HATA (verify-ocr-assets): ${message}`);
  process.exit(1);
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function main() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    fail('public/ocr/manifest.json bulunamadı. Önce npm run copy-ocr-assets çalıştırın.');
  }

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf-8'));
  if (!Array.isArray(manifest.files) || manifest.files.length === 0) {
    fail('manifest.json içinde dosya listesi boş.');
  }

  const paths = new Set(manifest.files.map((f) => f.path));
  for (const required of ['worker.min.js', 'lang/tur.traineddata.gz']) {
    if (!paths.has(required)) {
      fail(`Zorunlu OCR varlığı manifest içinde eksik: ${required}`);
    }
  }
  const hasCoreWasm = [...paths].some((p) => p.startsWith('core/') && p.endsWith('.wasm'));
  if (!hasCoreWasm) {
    fail('core/ altında en az bir .wasm çekirdek dosyası bulunmalıdır.');
  }

  for (const entry of manifest.files) {
    const full = path.join(OCR_DIR, entry.path);
    if (!fs.existsSync(full)) {
      fail(`Dosya eksik: public/ocr/${entry.path}`);
    }
    const stat = fs.statSync(full);
    if (stat.size !== entry.size) {
      fail(`Boyut uyuşmazlığı (${entry.path}): beklenen=${entry.size}, gerçek=${stat.size}`);
    }
    const digest = sha256File(full);
    if (digest !== entry.sha256) {
      fail(`SHA-256 uyuşmazlığı (${entry.path}): beklenen=${entry.sha256}, gerçek=${digest}`);
    }
  }

  console.log(`Başarılı: public/ocr altında ${manifest.files.length} dosya ve SHA-256 özeti doğrulandı.`);
}

main();
