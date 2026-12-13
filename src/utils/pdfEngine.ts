import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  DocumentMetadata,
  PageData,
  PageNumberSettings,
  WatermarkSettings,
} from '../types/pdf';
import { uid } from './templates';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    reader.readAsDataURL(file);
  });
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo cargar la imagen.'));
    img.src = src;
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadPdfBytes(bytes: Uint8Array, filename: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  downloadBlob(new Blob([copy], { type: 'application/pdf' }), filename);
}

export function sanitizeFilename(name: string): string {
  const cleaned = (name || 'documento-verdapdf')
    .trim()
    .replace(/[^a-z0-9áéíóúñ_-]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  return cleaned || 'documento-verdapdf';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function parsePageRanges(str: string, maxPages: number): number[] {
  const set = new Set<number>();
  str.split(',').forEach((segment) => {
    const trimmed = segment.trim();
    if (!trimmed) return;
    if (trimmed.includes('-')) {
      const [startRaw, endRaw] = trimmed.split('-');
      const start = parseInt(startRaw.trim(), 10);
      const end = parseInt(endRaw.trim(), 10);
      if (!Number.isNaN(start) && !Number.isNaN(end)) {
        const lo = Math.max(1, Math.min(start, end));
        const hi = Math.min(maxPages, Math.max(start, end));
        for (let p = lo; p <= hi; p++) {
          set.add(p - 1);
        }
      }
    } else {
      const single = parseInt(trimmed, 10);
      if (!Number.isNaN(single) && single >= 1 && single <= maxPages) {
        set.add(single - 1);
      }
    }
  });
  return Array.from(set).sort((a, b) => a - b);
}

export async function loadPdfBytesToPages(bytes: Uint8Array): Promise<PageData[]> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdfDoc = await loadingTask.promise;
  const pages: PageData[] = [];

  for (let i = 1; i <= pdfDoc.numPages; i++) {
    const pdfPage = await pdfDoc.getPage(i);
    const baseViewport = pdfPage.getViewport({ scale: 1 });
    const renderScale = 2;
    const viewport = pdfPage.getViewport({ scale: renderScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Contexto 2D no disponible.');

    await pdfPage.render({ canvasContext: ctx, viewport, canvas }).promise;

    let nativeText = '';
    try {
      const textContent = await pdfPage.getTextContent();
      nativeText = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    } catch {
      nativeText = '';
    }

    pages.push({
      id: uid('pg'),
      width: Math.round(baseViewport.width),
      height: Math.round(baseViewport.height),
      rotation: 0,
      bgImageDataUrl: canvas.toDataURL('image/png'),
      nativeText,
      elements: [],
      strokes: [],
    });
  }

  return pages;
}

export async function loadPdfFileToPages(file: File): Promise<PageData[]> {
  const buf = await file.arrayBuffer();
  return loadPdfBytesToPages(new Uint8Array(buf));
}

export async function loadImageFileToPage(file: File): Promise<PageData> {
  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(dataUrl);
  // Fit nicely inside A4 proportions while maintaining aspect ratio
  const maxW = 595;
  const maxH = 842;
  const scale = Math.min(maxW / img.width, maxH / img.height, 1);
  const width = Math.max(320, Math.round(img.width * scale));
  const height = Math.max(320, Math.round(img.height * scale));

  return {
    id: uid('pg'),
    width,
    height,
    rotation: 0,
    bgImageDataUrl: dataUrl,
    elements: [],
    strokes: [],
  };
}

export function getPageDisplayDimensions(page: PageData): { width: number; height: number } {
  const isSwapped = page.rotation % 180 !== 0;
  return {
    width: isSwapped ? page.height : page.width,
    height: isSwapped ? page.width : page.height,
  };
}

export async function renderPageToCanvas(
  page: PageData,
  pageIdx: number,
  totalPages: number,
  watermark: WatermarkSettings,
  pageNumbers: PageNumberSettings,
  scale = 2
): Promise<HTMLCanvasElement> {
  const { width: displayW, height: displayH } = getPageDisplayDimensions(page);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(displayW * scale);
  canvas.height = Math.round(displayH * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Contexto 2D no disponible.');

  ctx.scale(scale, scale);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, displayW, displayH);

  // 1. Background image (rotated if needed)
  if (page.bgImageDataUrl) {
    const img = await loadImage(page.bgImageDataUrl);
    ctx.save();
    ctx.translate(displayW / 2, displayH / 2);
    ctx.rotate((page.rotation * Math.PI) / 180);
    ctx.drawImage(img, -page.width / 2, -page.height / 2, page.width, page.height);
    ctx.restore();
  }

  // 2. Freehand strokes & highlights
  for (const stroke of page.strokes) {
    if (!stroke.points || stroke.points.length < 2) continue;
    ctx.save();
    ctx.beginPath();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;
    ctx.globalAlpha = stroke.type === 'highlight' ? 0.34 : 1;
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 3. Layered interactive elements
  for (const el of page.elements) {
    if (el.type === 'whiteout') {
      ctx.save();
      ctx.fillStyle = el.bgColor || '#FFFFFF';
      ctx.fillRect(el.x, el.y, el.w, el.h);
      ctx.restore();
    } else if (el.type === 'rect') {
      ctx.save();
      ctx.globalAlpha = el.style.opacity;
      if (el.style.fillColor && el.style.fillColor !== 'transparent') {
        ctx.fillStyle = el.style.fillColor;
        ctx.fillRect(el.x, el.y, el.w, el.h);
      }
      if (el.style.strokeWidth > 0 && el.style.strokeColor !== 'transparent') {
        ctx.strokeStyle = el.style.strokeColor;
        ctx.lineWidth = el.style.strokeWidth;
        ctx.strokeRect(el.x, el.y, el.w, el.h);
      }
      ctx.restore();
    } else if (el.type === 'ellipse') {
      ctx.save();
      ctx.globalAlpha = el.style.opacity;
      ctx.beginPath();
      ctx.ellipse(
        el.x + el.w / 2,
        el.y + el.h / 2,
        Math.max(1, el.w / 2),
        Math.max(1, el.h / 2),
        0,
        0,
        Math.PI * 2
      );
      if (el.style.fillColor && el.style.fillColor !== 'transparent') {
        ctx.fillStyle = el.style.fillColor;
        ctx.fill();
      }
      if (el.style.strokeWidth > 0 && el.style.strokeColor !== 'transparent') {
        ctx.strokeStyle = el.style.strokeColor;
        ctx.lineWidth = el.style.strokeWidth;
        ctx.stroke();
      }
      ctx.restore();
    } else if (el.type === 'line') {
      ctx.save();
      ctx.globalAlpha = el.style.opacity;
      ctx.strokeStyle = el.style.strokeColor;
      ctx.lineWidth = Math.max(1, el.style.strokeWidth);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(el.x, el.y + el.h / 2);
      ctx.lineTo(el.x + el.w, el.y + el.h / 2);
      ctx.stroke();
      ctx.restore();
    } else if (el.type === 'image') {
      try {
        const img = await loadImage(el.src);
        ctx.save();
        ctx.globalAlpha = el.opacity ?? 1;
        ctx.drawImage(img, el.x, el.y, el.w, el.h);
        ctx.restore();
      } catch {
        // skip broken image
      }
    } else if (el.type === 'stamp') {
      ctx.save();
      ctx.globalAlpha = el.opacity ?? 0.85;
      ctx.translate(el.x + el.w / 2, el.y + el.h / 2);
      ctx.rotate(((el.rotation || -8) * Math.PI) / 180);
      ctx.strokeStyle = el.color;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-el.w / 2, -el.h / 2, el.w, el.h);
      ctx.lineWidth = 1;
      ctx.strokeRect(-el.w / 2 + 4, -el.h / 2 + 4, el.w - 8, el.h - 8);
      ctx.fillStyle = el.color;
      ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(el.label, 0, 1);
      ctx.restore();
    } else if (el.type === 'text') {
      ctx.save();
      ctx.globalAlpha = el.style.opacity ?? 1;
      const weight = el.style.bold ? '700' : '400';
      const italic = el.style.italic ? 'italic' : 'normal';
      ctx.font = `${italic} ${weight} ${el.style.fontSize}px ${el.style.fontFamily}`;
      ctx.textBaseline = 'top';

      const lines = (el.content || '').split('\n');
      const lineHeightPx = el.style.fontSize * (el.style.lineHeight || 1.4);
      const maxLineW = Math.max(
        el.w || 0,
        ...lines.map((line) => ctx.measureText(line).width)
      );

      if (el.style.bgColor && el.style.bgColor !== 'transparent') {
        ctx.fillStyle = el.style.bgColor;
        ctx.fillRect(
          el.x,
          el.y,
          maxLineW + 16,
          lines.length * lineHeightPx + 8
        );
      }

      ctx.fillStyle = el.style.color || '#191E18';
      lines.forEach((line, idx) => {
        const lineW = ctx.measureText(line).width;
        let xDraw = el.x + 8;
        if (el.style.align === 'center') {
          xDraw = el.x + 8 + (maxLineW - lineW) / 2;
        } else if (el.style.align === 'right') {
          xDraw = el.x + 8 + (maxLineW - lineW);
        }
        const yDraw = el.y + 4 + idx * lineHeightPx;
        ctx.fillText(line, xDraw, yDraw);
        if (el.style.underline) {
          ctx.fillRect(
            xDraw,
            yDraw + el.style.fontSize + 1,
            lineW,
            Math.max(1, el.style.fontSize / 14)
          );
        }
      });
      ctx.restore();
    }
  }

  // 4. Watermark
  if (watermark.enabled && watermark.text.trim()) {
    ctx.save();
    ctx.font = `700 ${watermark.size}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = watermark.color;
    ctx.globalAlpha = watermark.opacity;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (watermark.tiled) {
      const stepX = Math.max(200, watermark.size * 4.2);
      const stepY = Math.max(150, watermark.size * 3.2);
      for (let y = 60; y < displayH + 120; y += stepY) {
        for (let x = 60; x < displayW + 120; x += stepX) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(((watermark.angle || -32) * Math.PI) / 180);
          ctx.fillText(watermark.text, 0, 0);
          ctx.restore();
        }
      }
    } else {
      ctx.translate(displayW / 2, displayH / 2);
      ctx.rotate(((watermark.angle || -32) * Math.PI) / 180);
      ctx.fillText(watermark.text, 0, 0);
    }
    ctx.restore();
  }

  // 5. Page Numbers
  if (pageNumbers.enabled) {
    ctx.save();
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.fillStyle = '#586357';
    const label = `${pageNumbers.prefix}${pageIdx + 1} / ${totalPages}`;
    if (pageNumbers.position === 'bottom-center') {
      ctx.textAlign = 'center';
      ctx.fillText(label, displayW / 2, displayH - 22);
    } else if (pageNumbers.position === 'bottom-right') {
      ctx.textAlign = 'right';
      ctx.fillText(label, displayW - 32, displayH - 30);
    } else {
      ctx.textAlign = 'right';
      ctx.fillText(label, displayW - 32, 26);
    }
    ctx.restore();
  }

  // 6. Minimal signature watermark: "Ai studio RestevesH"
  ctx.save();
  const markRightX = displayW - 14;
  const markBottomY = displayH - 11;
  ctx.font = '600 8px "Plus Jakarta Sans", sans-serif';
  const brandText = 'Ai studio RestevesH';
  const textW = ctx.measureText(brandText).width;
  const iconX = markRightX - textW - 11;
  const iconY = markBottomY - 3;

  // Tiny minimal organic leaf emblem
  ctx.beginPath();
  ctx.moveTo(iconX, iconY - 3.5);
  ctx.quadraticCurveTo(iconX + 4.2, iconY - 1, iconX + 2.8, iconY + 3.2);
  ctx.quadraticCurveTo(iconX - 1.2, iconY + 2.4, iconX, iconY - 3.5);
  ctx.closePath();
  ctx.fillStyle = 'rgba(73, 107, 46, 0.44)';
  ctx.fill();

  // Crisp subtle signature text
  ctx.fillStyle = 'rgba(25, 30, 24, 0.34)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(brandText, markRightX, markBottomY);
  ctx.restore();

  return canvas;
}

export type ImageExportFormat = 'png' | 'jpeg' | 'webp';

export async function exportCanvasAsImageFile(
  canvas: HTMLCanvasElement,
  filename: string,
  format: ImageExportFormat,
  quality = 0.94
): Promise<number> {
  const mime =
    format === 'jpeg'
      ? 'image/jpeg'
      : format === 'webp'
      ? 'image/webp'
      : 'image/png';
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('No se pudo codificar la imagen.'))),
      mime,
      format === 'png' ? undefined : quality
    );
  });
  downloadBlob(blob, filename);
  return blob.size;
}

export interface ExportPdfOptions {
  scale?: number; // 1.5 | 2 | 2.5
  imageFormat?: 'png' | 'jpeg';
  jpegQuality?: number; // 0.55 - 0.95
}

export async function buildPdfBytes(
  pages: PageData[],
  watermark: WatermarkSettings,
  pageNumbers: PageNumberSettings,
  metadata: DocumentMetadata,
  options: ExportPdfOptions = {}
): Promise<Uint8Array> {
  const { scale = 2, imageFormat = 'png', jpegQuality = 0.85 } = options;
  const outPdf = await PDFDocument.create();
  outPdf.setTitle(metadata.title || 'Documento VerdaPDF');
  outPdf.setAuthor(metadata.author || 'VerdaPDF');
  outPdf.setSubject(metadata.subject || '');
  outPdf.setCreator('VerdaPDF Estudio');

  for (let i = 0; i < pages.length; i++) {
    const pg = pages[i];
    const { width: displayW, height: displayH } = getPageDisplayDimensions(pg);
    const canvas = await renderPageToCanvas(
      pg,
      i,
      pages.length,
      watermark,
      pageNumbers,
      scale
    );

    const mime = imageFormat === 'jpeg' ? 'image/jpeg' : 'image/png';
    const dataUrl = canvas.toDataURL(mime, jpegQuality);
    const bytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
    const embedded =
      imageFormat === 'jpeg'
        ? await outPdf.embedJpg(bytes)
        : await outPdf.embedPng(bytes);

    const pdfPage = outPdf.addPage([displayW, displayH]);
    pdfPage.drawImage(embedded, {
      x: 0,
      y: 0,
      width: displayW,
      height: displayH,
    });
  }

  return outPdf.save();
}

export async function mergePdfFiles(files: File[]): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const merged = await PDFDocument.create();
  for (const file of files) {
    const arr = await file.arrayBuffer();
    const doc = await PDFDocument.load(arr);
    const copied = await merged.copyPages(doc, doc.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }
  const bytes = await merged.save();
  return { bytes, pageCount: merged.getPageCount() };
}

export async function splitPdfByIndices(
  source: File | Uint8Array,
  indices: number[]
): Promise<Uint8Array> {
  const bytes = source instanceof File ? await source.arrayBuffer() : source;
  const srcDoc = await PDFDocument.load(bytes);
  const outDoc = await PDFDocument.create();
  const validIndices = indices.filter((idx) => idx >= 0 && idx < srcDoc.getPageCount());
  if (validIndices.length === 0) {
    throw new Error('No se seleccionaron páginas válidas.');
  }
  const copied = await outDoc.copyPages(srcDoc, validIndices);
  copied.forEach((p) => outDoc.addPage(p));
  return outDoc.save();
}

export async function convertImagesToPdfBytes(
  files: File[],
  fitMode: 'a4' | 'original' = 'a4'
): Promise<Uint8Array> {
  const outDoc = await PDFDocument.create();
  const a4W = 595;
  const a4H = 842;

  for (const file of files) {
    const dataUrl = await readFileAsDataUrl(file);
    const imgEl = await loadImage(dataUrl);

    // Normalize any image (PNG, JPG, WebP) cleanly via canvas so pdf-lib never chokes
    const normCanvas = document.createElement('canvas');
    normCanvas.width = imgEl.width;
    normCanvas.height = imgEl.height;
    const nCtx = normCanvas.getContext('2d');
    if (!nCtx) continue;
    nCtx.fillStyle = '#FFFFFF';
    nCtx.fillRect(0, 0, imgEl.width, imgEl.height);
    nCtx.drawImage(imgEl, 0, 0);

    const jpgBytes = await fetch(normCanvas.toDataURL('image/jpeg', 0.92)).then((r) =>
      r.arrayBuffer()
    );
    const embedded = await outDoc.embedJpg(jpgBytes);

    if (fitMode === 'a4') {
      const margin = 28;
      const availW = a4W - margin * 2;
      const availH = a4H - margin * 2;
      const ratio = Math.min(availW / embedded.width, availH / embedded.height);
      const drawW = embedded.width * ratio;
      const drawH = embedded.height * ratio;
      const page = outDoc.addPage([a4W, a4H]);
      page.drawImage(embedded, {
        x: (a4W - drawW) / 2,
        y: (a4H - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    } else {
      const page = outDoc.addPage([embedded.width, embedded.height]);
      page.drawImage(embedded, {
        x: 0,
        y: 0,
        width: embedded.width,
        height: embedded.height,
      });
    }
  }

  return outDoc.save();
}

export async function getPdfPageCount(file: File): Promise<number> {
  const bytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(bytes);
  return doc.getPageCount();
}
