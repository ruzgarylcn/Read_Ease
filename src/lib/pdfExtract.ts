import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Harici CDN yerine yerel paketlenmiş pdf.js worker kullanılır.
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfExtractResult {
  text: string;
  pageCount: number;
  isScanned: boolean;
}

/**
 * Yerel PDF dosyasından Türkçe karakterleri (ı, ğ, ş, İ, ö, ü, ç) koruyarak metin katmanı çıkarır.
 * Metin katmanı boşsa taranmış görüntü uyarısı için isScanned: true döner.
 */
export async function extractTextFromPdf(file: File): Promise<PdfExtractResult> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    useSystemFonts: true,
  });

  const pdf = await loadingTask.promise;
  const pages: string[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    let pageText = '';
    let lastY: number | null = null;

    for (const item of content.items) {
      if ('str' in item) {
        const currentY = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
        if (lastY !== null && currentY !== null && Math.abs(currentY - lastY) > 6) {
          pageText += '\n';
        } else if (pageText.length > 0 && !pageText.endsWith(' ') && !pageText.endsWith('\n')) {
          pageText += ' ';
        }
        pageText += item.str;
        lastY = currentY;
      }
    }

    const cleaned = pageText.normalize('NFC').replace(/[ \t]+/g, ' ').trim();
    if (cleaned) {
      pages.push(cleaned);
    }
  }

  const fullText = pages.join('\n\n').trim();
  return {
    text: fullText,
    pageCount: pdf.numPages,
    isScanned: fullText.length < 15,
  };
}
