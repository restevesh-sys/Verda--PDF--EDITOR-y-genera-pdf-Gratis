import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  FilePlus2,
  FolderOpen,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DocumentMetadata,
  PAGE_PRESETS,
  PageData,
  PageNumberSettings,
  PagePresetKey,
  ToolModalType,
  WatermarkSettings,
} from '../types/pdf';
import {
  ImageExportFormat,
  buildPdfBytes,
  convertImagesToPdfBytes,
  downloadPdfBytes,
  exportCanvasAsImageFile,
  formatBytes,
  getPageDisplayDimensions,
  getPdfPageCount,
  loadPdfFileToPages,
  mergePdfFiles,
  parsePageRanges,
  renderPageToCanvas,
  sanitizeFilename,
  splitPdfByIndices,
} from '../utils/pdfEngine';
import { TEMPLATES_LIST, TemplateId } from '../utils/templates';

interface ToolModalsProps {
  activeModal: ToolModalType;
  onClose: () => void;
  pages: PageData[];
  currentPageIndex: number;
  watermark: WatermarkSettings;
  pageNumbers: PageNumberSettings;
  metadata: DocumentMetadata;
  onSelectTemplate: (templateId: TemplateId, preset: PagePresetKey) => void;
  onUpdateWatermark: (next: WatermarkSettings) => void;
  onUpdatePageNumbers: (next: PageNumberSettings) => void;
  onUpdateMetadata: (next: DocumentMetadata) => void;
  onLoadPdfBytesInStudio: (bytes: Uint8Array, title: string) => Promise<void>;
  onToast: (message: string, type?: 'success' | 'info' | 'error') => void;
}

export function ToolModals({
  activeModal,
  onClose,
  pages,
  currentPageIndex,
  watermark,
  pageNumbers,
  metadata,
  onSelectTemplate,
  onUpdateWatermark,
  onUpdatePageNumbers,
  onUpdateMetadata,
  onLoadPdfBytesInStudio,
  onToast,
}: ToolModalsProps) {
  const [busy, setBusy] = useState(false);

  // Templates
  const [templatePreset, setTemplatePreset] = useState<PagePresetKey>('a4');

  // Merge
  const [mergeList, setMergeList] = useState<Array<{ file: File; pageCount: number }>>([]);

  // Split
  const [splitFile, setSplitFile] = useState<File | null>(null);
  const [splitTotalPages, setSplitTotalPages] = useState<number>(pages.length);
  const [splitRange, setSplitRange] = useState('1');
  const [selectedSplitPages, setSelectedSplitPages] = useState<number[]>([0]);

  // Img2Pdf
  const [imgFiles, setImgFiles] = useState<File[]>([]);
  const [imgFitMode, setImgFitMode] = useState<'a4' | 'original'>('a4');

  // Watermark & Page Numbers local draft
  const [wmDraft, setWmDraft] = useState<WatermarkSettings>(watermark);
  const [pnDraft, setPnDraft] = useState<PageNumberSettings>(pageNumbers);

  // Metadata local draft
  const [metaDraft, setMetaDraft] = useState<DocumentMetadata>(metadata);

  // Compress local state
  const [compressPreset, setCompressPreset] = useState<'web' | 'balanced' | 'print'>('balanced');

  // High-res image generator state ("Solo Imágenes HD")
  const [imgExportFormat, setImgExportFormat] = useState<ImageExportFormat>('png');
  const [imgExportScale, setImgExportScale] = useState<2 | 3 | 4>(3);
  const [imgExportQuality, setImgExportQuality] = useState<number>(0.94);
  const [imgExportScope, setImgExportScope] = useState<'current' | 'all'>('current');
  const [externalImgPages, setExternalImgPages] = useState<PageData[] | null>(null);
  const [externalImgName, setExternalImgName] = useState<string>('');
  const [imgPreviewUrl, setImgPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (activeModal === 'watermark') {
      setWmDraft(watermark);
      setPnDraft(pageNumbers);
    } else if (activeModal === 'metadata') {
      setMetaDraft(metadata);
    } else if (activeModal === 'split') {
      setSplitFile(null);
      setSplitTotalPages(pages.length);
      setSplitRange(pages.length > 1 ? `1-${pages.length}` : '1');
      setSelectedSplitPages(pages.map((_, idx) => idx));
    } else if (activeModal === 'merge') {
      setMergeList([]);
    } else if (activeModal === 'img2pdf') {
      setImgFiles([]);
    } else if (activeModal === 'pdf2img') {
      setExternalImgPages(null);
      setExternalImgName('');
      setImgExportScope('current');
    }
  }, [activeModal, watermark, pageNumbers, metadata, pages]);

  // Live preview for Solo Imágenes HD
  useEffect(() => {
    if (activeModal !== 'pdf2img') {
      setImgPreviewUrl(null);
      return;
    }
    let cancelled = false;
    const sourcePages = externalImgPages || pages;
    const previewIdx = externalImgPages ? 0 : currentPageIndex;
    const targetPage = sourcePages[previewIdx];
    if (!targetPage) return;

    renderPageToCanvas(
      targetPage,
      previewIdx,
      sourcePages.length,
      watermark,
      pageNumbers,
      1
    )
      .then((c) => {
        if (!cancelled) setImgPreviewUrl(c.toDataURL('image/png'));
      })
      .catch(() => {
        if (!cancelled) setImgPreviewUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [activeModal, externalImgPages, pages, currentPageIndex, watermark, pageNumbers]);

  if (!activeModal) return null;

  // MERGE HANDLERS
  const handleAddMergeFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setBusy(true);
    try {
      const additions = await Promise.all(
        files.map(async (file) => ({
          file,
          pageCount: await getPdfPageCount(file),
        }))
      );
      setMergeList((prev) => [...prev, ...additions]);
    } catch {
      onToast('Uno de los archivos PDF no pudo leerse.', 'error');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const moveMergeItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= mergeList.length) return;
    setMergeList((prev) => {
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const executeMerge = async (openInStudio: boolean) => {
    if (mergeList.length < 2) {
      onToast('Agrega al menos 2 archivos PDF para unirlos.', 'error');
      return;
    }
    setBusy(true);
    try {
      const { bytes, pageCount } = await mergePdfFiles(mergeList.map((m) => m.file));
      if (openInStudio) {
        await onLoadPdfBytesInStudio(bytes, 'documento-unido');
        onToast(`Documento unido abierto en el estudio (${pageCount} páginas).`);
      } else {
        downloadPdfBytes(bytes, 'unido-verdapdf.pdf');
        onToast(`PDF unido descargado (${pageCount} páginas).`);
      }
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al unir PDFs';
      onToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  // SPLIT HANDLERS
  const handleSplitFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const count = await getPdfPageCount(file);
      setSplitFile(file);
      setSplitTotalPages(count);
      setSplitRange(`1-${Math.min(count, 2)}`);
      setSelectedSplitPages(Array.from({ length: Math.min(count, 2) }, (_, i) => i));
    } catch {
      onToast('No se pudo leer ese PDF.', 'error');
    }
  };

  const toggleSplitPage = (idx: number) => {
    setSelectedSplitPages((prev) => {
      const next = prev.includes(idx)
        ? prev.filter((p) => p !== idx)
        : [...prev, idx].sort((a, b) => a - b);
      setSplitRange(next.map((p) => p + 1).join(', '));
      return next;
    });
  };

  const executeSplit = async (openInStudio: boolean) => {
    const indices = parsePageRanges(splitRange, splitTotalPages);
    if (!indices.length) {
      onToast(`Rango inválido. El documento tiene ${splitTotalPages} páginas.`, 'error');
      return;
    }
    setBusy(true);
    try {
      const source = splitFile
        ? splitFile
        : await buildPdfBytes(pages, watermark, pageNumbers, metadata, { scale: 2 });
      const outBytes = await splitPdfByIndices(source, indices);
      if (openInStudio) {
        await onLoadPdfBytesInStudio(outBytes, `${metadata.title}-extraido`);
        onToast(`Se cargaron ${indices.length} páginas extraídas en el estudio.`);
      } else {
        downloadPdfBytes(outBytes, 'extraido-verdapdf.pdf');
        onToast(`Se extrajeron ${indices.length} páginas correctamente.`);
      }
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al dividir PDF';
      onToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  // IMG2PDF HANDLERS
  const executeImg2Pdf = async (openInStudio: boolean) => {
    if (!imgFiles.length) {
      onToast('Selecciona al menos una imagen.', 'error');
      return;
    }
    setBusy(true);
    try {
      const bytes = await convertImagesToPdfBytes(imgFiles, imgFitMode);
      if (openInStudio) {
        await onLoadPdfBytesInStudio(bytes, 'imagenes-a-pdf');
        onToast(`PDF de ${imgFiles.length} página(s) cargado en el estudio.`);
      } else {
        downloadPdfBytes(bytes, 'imagenes-verdapdf.pdf');
        onToast('PDF creado desde tus imágenes.');
      }
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al convertir imágenes';
      onToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  // EXPORT IMAGES IN HIGH RESOLUTION ("Solo Imágenes HD")
  const handleExternalPdfForImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const loaded = await loadPdfFileToPages(file);
      setExternalImgPages(loaded);
      setExternalImgName(file.name.replace(/\.pdf$/i, ''));
      setImgExportScope(loaded.length > 1 ? 'all' : 'current');
      onToast(`PDF listo para generar ${loaded.length} imagen(es) HD.`);
    } catch {
      onToast('No se pudo leer el archivo PDF seleccionado.', 'error');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const executeExportImages = async () => {
    setBusy(true);
    try {
      const sourcePages = externalImgPages || pages;
      const baseTitle = externalImgPages ? externalImgName : metadata.title;
      const targets =
        imgExportScope === 'all'
          ? sourcePages.map((_, i) => i)
          : [externalImgPages ? 0 : currentPageIndex];

      const ext =
        imgExportFormat === 'jpeg'
          ? 'jpg'
          : imgExportFormat === 'webp'
          ? 'webp'
          : 'png';

      let totalBytes = 0;
      for (const idx of targets) {
        const canvas = await renderPageToCanvas(
          sourcePages[idx],
          idx,
          sourcePages.length,
          watermark,
          pageNumbers,
          imgExportScale
        );
        const size = await exportCanvasAsImageFile(
          canvas,
          `${sanitizeFilename(baseTitle)}-pag-${idx + 1}-${imgExportScale}x.${ext}`,
          imgExportFormat,
          imgExportQuality
        );
        totalBytes += size;
      }

      const dpiLabel =
        imgExportScale === 4 ? '400 DPI' : imgExportScale === 3 ? '300 DPI' : '150 DPI';
      onToast(
        `${targets.length} imagen(es) ${ext.toUpperCase()} (${dpiLabel} · ${formatBytes(totalBytes)}) descargada(s).`
      );
      onClose();
    } catch {
      onToast('No se pudieron generar las imágenes en alta resolución.', 'error');
    } finally {
      setBusy(false);
    }
  };

  // COMPRESS & EXPORT
  const executeCompressedExport = async () => {
    setBusy(true);
    try {
      const cfg =
        compressPreset === 'web'
          ? { scale: 1.35, imageFormat: 'jpeg' as const, jpegQuality: 0.62 }
          : compressPreset === 'balanced'
          ? { scale: 1.75, imageFormat: 'jpeg' as const, jpegQuality: 0.8 }
          : { scale: 2.4, imageFormat: 'png' as const, jpegQuality: 0.95 };

      const bytes = await buildPdfBytes(pages, watermark, pageNumbers, metadata, cfg);
      downloadPdfBytes(
        bytes,
        `${sanitizeFilename(metadata.title)}-${compressPreset}.pdf`
      );
      onToast(`PDF optimizado descargado (${formatBytes(bytes.byteLength)}).`);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al optimizar';
      onToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const titles: Record<Exclude<ToolModalType, null>, { title: string; subtitle: string }> = {
    templates: {
      title: 'Plantillas editoriales',
      subtitle: 'Empieza un documento desde cero con estructura limpia y editable.',
    },
    merge: {
      title: 'Unir archivos PDF',
      subtitle: 'Combina y ordena múltiples PDFs en un único documento.',
    },
    split: {
      title: 'Dividir y extraer páginas',
      subtitle: 'Selecciona las páginas exactas que deseas conservar.',
    },
    img2pdf: {
      title: 'Imágenes a PDF',
      subtitle: 'Agrupa fotografías o capturas PNG, JPG y WebP en un solo PDF.',
    },
    watermark: {
      title: 'Marca de agua y numeración',
      subtitle: 'Protege y numera automáticamente todas las páginas del documento.',
    },
    pdf2img: {
      title: 'Generar Solo Imágenes en Alta Resolución',
      subtitle: 'Exporta cualquier página en PNG, JPG o WebP hasta 400 DPI con máxima nitidez.',
    },
    metadata: {
      title: 'Propiedades y metadatos',
      subtitle: 'Define el nombre del archivo, autor y asunto al exportar.',
    },
    compress: {
      title: 'Optimizar y comprimir PDF',
      subtitle: 'Elige el equilibrio ideal entre ligereza para web o calidad de impresión.',
    },
  };

  const headerInfo = titles[activeModal];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#191E18]/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-2xl w-full border border-[#191E18]/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#191E18]/8 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#191E18]">{headerInfo.title}</h2>
            <p className="text-xs text-[#586357] mt-0.5">{headerInfo.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#586357] hover:text-[#191E18] hover:bg-[#F6F7F3]"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-5">
          {/* 1. TEMPLATES */}
          {activeModal === 'templates' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 bg-[#F6F7F3] px-4 py-2.5 rounded-xl border border-[#191E18]/8">
                <label htmlFor="tplFormat" className="text-xs font-semibold text-[#191E18]">
                  Tamaño de página
                </label>
                <select
                  id="tplFormat"
                  value={templatePreset}
                  onChange={(e) => setTemplatePreset(e.target.value as PagePresetKey)}
                  className="text-xs font-medium bg-white border border-[#191E18]/12 rounded-lg px-3 py-1.5"
                >
                  {Object.entries(PAGE_PRESETS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {TEMPLATES_LIST.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      onSelectTemplate(tpl.id, templatePreset);
                      onClose();
                    }}
                    className="text-left p-4 rounded-xl border border-[#191E18]/10 bg-[#F6F7F3]/70 hover:bg-[#E9F0E2]/60 hover:border-[#496B2E] transition-colors space-y-1.5"
                  >
                    <div className="text-[11px] font-medium text-[#496B2E]">{tpl.category}</div>
                    <div className="text-sm font-bold text-[#191E18]">{tpl.title}</div>
                    <p className="text-xs text-[#586357] leading-relaxed">{tpl.description}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 2. MERGE */}
          {activeModal === 'merge' && (
            <div className="space-y-4">
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#496B2E]/35 hover:border-[#496B2E] rounded-xl p-6 bg-[#F6F7F3] cursor-pointer transition-colors">
                <FilePlus2 className="w-6 h-6 text-[#496B2E] mb-2" />
                <span className="text-sm font-semibold text-[#191E18]">
                  Agregar archivos PDF
                </span>
                <span className="text-xs text-[#586357] mt-0.5">
                  Puedes seleccionar varios a la vez y reordenarlos abajo
                </span>
                <input
                  type="file"
                  accept=".pdf"
                  multiple
                  onChange={handleAddMergeFiles}
                  className="hidden"
                />
              </label>

              {mergeList.length > 0 && (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-[#586357]">
                    <span>{mergeList.length} archivo(s) en cola</span>
                    <span className="font-mono tabular-nums">
                      Total: {mergeList.reduce((acc, m) => acc + m.pageCount, 0)} pág.
                    </span>
                  </div>
                  <div className="divide-y divide-[#191E18]/8 border border-[#191E18]/10 rounded-xl overflow-hidden">
                    {mergeList.map((item, idx) => (
                      <div
                        key={`${item.file.name}-${idx}`}
                        className="px-3.5 py-2.5 bg-white flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#191E18] truncate">
                            {idx + 1}. {item.file.name}
                          </div>
                          <div className="text-[#586357] font-mono tabular-nums text-[11px]">
                            {item.pageCount} pág. · {formatBytes(item.file.size)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveMergeItem(idx, -1)}
                            disabled={idx === 0}
                            className="p-1.5 rounded hover:bg-[#EEF1EA] disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveMergeItem(idx, 1)}
                            disabled={idx === mergeList.length - 1}
                            className="p-1.5 rounded hover:bg-[#EEF1EA] disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setMergeList((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1.5 rounded text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={busy || mergeList.length < 2}
                  onClick={() => executeMerge(true)}
                  className="py-2.5 px-4 rounded-lg border border-[#191E18]/15 hover:bg-[#F6F7F3] disabled:opacity-45 text-xs font-semibold text-[#191E18] flex items-center justify-center gap-2"
                >
                  <FolderOpen className="w-4 h-4 text-[#496B2E]" />
                  <span>Unir y abrir en Estudio</span>
                </button>
                <button
                  type="button"
                  disabled={busy || mergeList.length < 2}
                  onClick={() => executeMerge(false)}
                  className="py-2.5 px-4 rounded-lg bg-[#496B2E] hover:bg-[#385322] disabled:opacity-45 text-white text-xs font-semibold flex items-center justify-center gap-2"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  <span>Unir y descargar PDF</span>
                </button>
              </div>
            </div>
          )}

          {/* 3. SPLIT */}
          {activeModal === 'split' && (
            <div className="space-y-4">
              <div className="bg-[#F6F7F3] p-4 rounded-xl border border-[#191E18]/8 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#191E18]">
                    Origen: {splitFile ? splitFile.name : `Documento actual (${pages.length} pág.)`}
                  </span>
                  <label className="text-[#496B2E] hover:text-[#385322] font-semibold cursor-pointer">
                    Cambiar PDF…
                    <input
                      type="file"
                      accept=".pdf"
                      onChange={handleSplitFileChange}
                      className="hidden"
                    />
                  </label>
                </div>

                {splitTotalPages <= 24 && (
                  <div className="space-y-1.5">
                    <span className="text-[11px] text-[#586357] block">
                      Haz clic en las páginas que quieres extraer:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from({ length: splitTotalPages }).map((_, idx) => {
                        const active = selectedSplitPages.includes(idx);
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => toggleSplitPage(idx)}
                            className={`w-9 h-9 rounded-lg text-xs font-mono tabular-nums font-semibold border transition-colors ${
                              active
                                ? 'bg-[#496B2E] text-white border-[#496B2E]'
                                : 'bg-white text-[#191E18] border-[#191E18]/12 hover:border-[#496B2E]'
                            }`}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-[#191E18] block mb-1">
                  Rango de páginas (ej. 1-3, 5)
                </label>
                <input
                  type="text"
                  value={splitRange}
                  onChange={(e) => {
                    setSplitRange(e.target.value);
                    setSelectedSplitPages(parsePageRanges(e.target.value, splitTotalPages));
                  }}
                  className="w-full bg-[#F6F7F3] border border-[#191E18]/12 rounded-lg px-3.5 py-2 text-sm font-mono focus:border-[#496B2E] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => executeSplit(true)}
                  className="py-2.5 px-4 rounded-lg border border-[#191E18]/15 hover:bg-[#F6F7F3] text-xs font-semibold text-[#191E18]"
                >
                  Abrir extracción en Estudio
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => executeSplit(false)}
                  className="py-2.5 px-4 rounded-lg bg-[#496B2E] hover:bg-[#385322] text-white text-xs font-semibold flex items-center justify-center gap-2"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Extraer y descargar PDF</span>
                </button>
              </div>
            </div>
          )}

          {/* 4. IMG2PDF */}
          {activeModal === 'img2pdf' && (
            <div className="space-y-4">
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#496B2E]/35 hover:border-[#496B2E] rounded-xl p-6 bg-[#F6F7F3] cursor-pointer transition-colors">
                <Upload className="w-6 h-6 text-[#496B2E] mb-2" />
                <span className="text-sm font-semibold text-[#191E18]">
                  Seleccionar imágenes (PNG, JPG, WebP)
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  onChange={(e) =>
                    setImgFiles((prev) => [...prev, ...Array.from(e.target.files || [])])
                  }
                  className="hidden"
                />
              </label>

              {imgFiles.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#586357]">
                    <span>{imgFiles.length} imagen(es) seleccionada(s)</span>
                    <button
                      type="button"
                      onClick={() => setImgFiles([])}
                      className="text-red-700 hover:underline"
                    >
                      Limpiar
                    </button>
                  </div>
                  <div className="max-h-36 overflow-y-auto divide-y divide-[#191E18]/8 border border-[#191E18]/10 rounded-xl">
                    {imgFiles.map((f, idx) => (
                      <div
                        key={`${f.name}-${idx}`}
                        className="px-3 py-2 text-xs flex items-center justify-between"
                      >
                        <span className="truncate font-medium text-[#191E18]">{f.name}</span>
                        <span className="font-mono tabular-nums text-[#586357] ml-2">
                          {formatBytes(f.size)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between bg-[#F6F7F3] px-4 py-2.5 rounded-xl">
                <span className="text-xs font-semibold text-[#191E18]">Ajuste de página</span>
                <div className="flex items-center gap-1 p-0.5 bg-white rounded-lg border border-[#191E18]/10">
                  <button
                    type="button"
                    onClick={() => setImgFitMode('a4')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold ${
                      imgFitMode === 'a4' ? 'bg-[#496B2E] text-white' : 'text-[#586357]'
                    }`}
                  >
                    Ajustar a A4
                  </button>
                  <button
                    type="button"
                    onClick={() => setImgFitMode('original')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold ${
                      imgFitMode === 'original' ? 'bg-[#496B2E] text-white' : 'text-[#586357]'
                    }`}
                  >
                    Tamaño original
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busy || !imgFiles.length}
                  onClick={() => executeImg2Pdf(true)}
                  className="py-2.5 px-4 rounded-lg border border-[#191E18]/15 hover:bg-[#F6F7F3] disabled:opacity-45 text-xs font-semibold text-[#191E18]"
                >
                  Convertir y abrir en Estudio
                </button>
                <button
                  type="button"
                  disabled={busy || !imgFiles.length}
                  onClick={() => executeImg2Pdf(false)}
                  className="py-2.5 px-4 rounded-lg bg-[#496B2E] hover:bg-[#385322] disabled:opacity-45 text-white text-xs font-semibold flex items-center justify-center gap-2"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Descargar PDF</span>
                </button>
              </div>
            </div>
          )}

          {/* 5. WATERMARK & PAGE NUMBERS */}
          {activeModal === 'watermark' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#F6F7F3] border border-[#191E18]/8 space-y-3">
                <label className="flex items-center gap-2.5 text-sm font-semibold text-[#191E18] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wmDraft.enabled}
                    onChange={(e) => setWmDraft({ ...wmDraft, enabled: e.target.checked })}
                    className="w-4 h-4 accent-[#496B2E]"
                  />
                  <span>Activar marca de agua</span>
                </label>

                <input
                  type="text"
                  value={wmDraft.text}
                  onChange={(e) => setWmDraft({ ...wmDraft, text: e.target.value })}
                  placeholder="CONFIDENCIAL"
                  className="w-full bg-white border border-[#191E18]/12 rounded-lg px-3 py-2 text-sm"
                />

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="text-[11px] text-[#586357] block mb-1">Tamaño</label>
                    <input
                      type="number"
                      min={16}
                      max={110}
                      value={wmDraft.size}
                      onChange={(e) =>
                        setWmDraft({ ...wmDraft, size: Number(e.target.value) || 48 })
                      }
                      className="w-full bg-white border border-[#191E18]/12 rounded-lg px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#586357] block mb-1">Opacidad</label>
                    <input
                      type="number"
                      step={0.05}
                      min={0.05}
                      max={0.8}
                      value={wmDraft.opacity}
                      onChange={(e) =>
                        setWmDraft({ ...wmDraft, opacity: Number(e.target.value) || 0.16 })
                      }
                      className="w-full bg-white border border-[#191E18]/12 rounded-lg px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#586357] block mb-1">Ángulo</label>
                    <input
                      type="number"
                      min={-90}
                      max={90}
                      value={wmDraft.angle}
                      onChange={(e) =>
                        setWmDraft({ ...wmDraft, angle: Number(e.target.value) || -32 })
                      }
                      className="w-full bg-white border border-[#191E18]/12 rounded-lg px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#586357] block mb-1">Color</label>
                    <input
                      type="color"
                      value={wmDraft.color}
                      onChange={(e) => setWmDraft({ ...wmDraft, color: e.target.value })}
                      className="w-full h-8 bg-white border border-[#191E18]/12 rounded-lg p-0.5 cursor-pointer"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-[#586357] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wmDraft.tiled}
                    onChange={(e) => setWmDraft({ ...wmDraft, tiled: e.target.checked })}
                    className="accent-[#496B2E]"
                  />
                  <span>Repetir en mosaico sobre toda la hoja</span>
                </label>
              </div>

              <div className="p-4 rounded-xl bg-[#F6F7F3] border border-[#191E18]/8 space-y-3">
                <label className="flex items-center gap-2.5 text-sm font-semibold text-[#191E18] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pnDraft.enabled}
                    onChange={(e) => setPnDraft({ ...pnDraft, enabled: e.target.checked })}
                    className="w-4 h-4 accent-[#496B2E]"
                  />
                  <span>Numeración automática de páginas</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={pnDraft.prefix}
                    onChange={(e) => setPnDraft({ ...pnDraft, prefix: e.target.value })}
                    placeholder="Prefijo (ej. Página )"
                    className="bg-white border border-[#191E18]/12 rounded-lg px-3 py-2 text-xs"
                  />
                  <select
                    value={pnDraft.position}
                    onChange={(e) =>
                      setPnDraft({
                        ...pnDraft,
                        position: e.target.value as PageNumberSettings['position'],
                      })
                    }
                    className="bg-white border border-[#191E18]/12 rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="bottom-center">Inferior centro</option>
                    <option value="bottom-right">Inferior derecha</option>
                    <option value="top-right">Superior derecha</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onUpdateWatermark(wmDraft);
                  onUpdatePageNumbers(pnDraft);
                  onToast('Marca de agua y numeración aplicadas.');
                  onClose();
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-[#496B2E] hover:bg-[#385322] text-white text-xs font-semibold"
              >
                Aplicar cambios al documento
              </button>
            </div>
          )}

          {/* 6. SOLO IMÁGENES EN ALTA RESOLUCIÓN */}
          {activeModal === 'pdf2img' && (() => {
            const sourcePages = externalImgPages || pages;
            const refPage = sourcePages[externalImgPages ? 0 : currentPageIndex] || sourcePages[0];
            const dims = getPageDisplayDimensions(refPage);
            const outW = Math.round(dims.width * imgExportScale);
            const outH = Math.round(dims.height * imgExportScale);

            return (
              <div className="space-y-4">
                {/* Source switcher + preview */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-[#F6F7F3] p-4 rounded-xl border border-[#191E18]/8">
                  <div className="sm:col-span-4 flex justify-center">
                    <div className="w-28 aspect-[3/4] bg-white rounded-lg border border-[#191E18]/12 overflow-hidden flex items-center justify-center shadow-xs">
                      {imgPreviewUrl ? (
                        <img
                          src={imgPreviewUrl}
                          alt="Vista previa de imagen a exportar"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span className="text-[11px] text-[#586357]">Vista previa</span>
                      )}
                    </div>
                  </div>
                  <div className="sm:col-span-8 space-y-2.5">
                    <div>
                      <div className="text-xs font-semibold text-[#191E18]">
                        Origen: {externalImgPages ? `${externalImgName}.pdf` : metadata.title}
                      </div>
                      <div className="text-[11px] text-[#586357] font-mono tabular-nums mt-0.5">
                        {sourcePages.length} pág. · Salida estimada: {outW} × {outH} px
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#FAFBF8] border border-[#191E18]/15 text-xs font-semibold text-[#191E18] cursor-pointer inline-flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5 text-[#496B2E]" />
                        <span>Subir otro PDF solo para imágenes</span>
                        <input
                          type="file"
                          accept=".pdf"
                          onChange={handleExternalPdfForImages}
                          className="hidden"
                        />
                      </label>
                      {externalImgPages && (
                        <button
                          type="button"
                          onClick={() => {
                            setExternalImgPages(null);
                            setExternalImgName('');
                          }}
                          className="text-xs text-[#496B2E] font-semibold hover:underline"
                        >
                          Usar documento del estudio
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Format Picker */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#191E18] block">
                    Formato de imagen
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'png', title: 'PNG', desc: 'Sin pérdida (máxima nitidez)' },
                        { id: 'jpeg', title: 'JPG', desc: 'Alta calidad y peso ligero' },
                        { id: 'webp', title: 'WebP', desc: 'Moderno HD y compacto' },
                      ] as Array<{ id: ImageExportFormat; title: string; desc: string }>
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setImgExportFormat(f.id)}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          imgExportFormat === f.id
                            ? 'border-[#496B2E] bg-[#E9F0E2]/65'
                            : 'border-[#191E18]/12 bg-[#F6F7F3] hover:bg-white'
                        }`}
                      >
                        <div className="text-sm font-bold text-[#191E18]">{f.title}</div>
                        <div className="text-[11px] text-[#586357] leading-snug mt-0.5">
                          {f.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Resolution Picker */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#191E18] block">
                    Resolución de salida
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { scale: 2, label: '150 DPI', sub: 'HD Estándar (2x)' },
                        { scale: 3, label: '300 DPI', sub: 'Alta Definición (3x)' },
                        { scale: 4, label: '400 DPI', sub: 'Ultra HD Impresión (4x)' },
                      ] as Array<{ scale: 2 | 3 | 4; label: string; sub: string }>
                    ).map((r) => (
                      <button
                        key={r.scale}
                        type="button"
                        onClick={() => setImgExportScale(r.scale)}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          imgExportScale === r.scale
                            ? 'border-[#496B2E] bg-[#E9F0E2]/65'
                            : 'border-[#191E18]/12 bg-[#F6F7F3] hover:bg-white'
                        }`}
                      >
                        <div className="text-sm font-mono tabular-nums font-bold text-[#191E18]">
                          {r.label}
                        </div>
                        <div className="text-[11px] text-[#586357] mt-0.5">{r.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quality Slider for JPG / WebP */}
                {imgExportFormat !== 'png' && (
                  <div className="bg-[#F6F7F3] p-3.5 rounded-xl border border-[#191E18]/8 space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#191E18]">
                        Calidad de compresión ({imgExportFormat.toUpperCase()})
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#496B2E]">
                        {Math.round(imgExportQuality * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.75}
                      max={1}
                      step={0.01}
                      value={imgExportQuality}
                      onChange={(e) => setImgExportQuality(Number(e.target.value))}
                      className="w-full accent-[#496B2E]"
                    />
                  </div>
                )}

                {/* Scope Picker */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F6F7F3] px-4 py-2.5 rounded-xl border border-[#191E18]/8">
                  <span className="text-xs font-semibold text-[#191E18]">Páginas a descargar</span>
                  <div className="flex items-center gap-1 p-0.5 bg-white rounded-lg border border-[#191E18]/10">
                    <button
                      type="button"
                      onClick={() => setImgExportScope('current')}
                      className={`px-3 py-1 rounded-md text-xs font-semibold ${
                        imgExportScope === 'current'
                          ? 'bg-[#496B2E] text-white'
                          : 'text-[#586357]'
                      }`}
                    >
                      Página actual
                    </button>
                    <button
                      type="button"
                      onClick={() => setImgExportScope('all')}
                      className={`px-3 py-1 rounded-md text-xs font-semibold ${
                        imgExportScope === 'all'
                          ? 'bg-[#496B2E] text-white'
                          : 'text-[#586357]'
                      }`}
                    >
                      Todas ({sourcePages.length})
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={executeExportImages}
                  className="w-full py-3 px-4 rounded-lg bg-[#496B2E] hover:bg-[#385322] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  {busy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Generando imágenes en alta resolución…</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      <span>
                        Descargar{' '}
                        {imgExportScope === 'all'
                          ? `${sourcePages.length} imagen(es)`
                          : 'imagen'}{' '}
                        {imgExportFormat.toUpperCase()} ({outW} × {outH} px)
                      </span>
                    </>
                  )}
                </button>
              </div>
            );
          })()}

          {/* 7. METADATA */}
          {activeModal === 'metadata' && (
            <div className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-[#191E18] block mb-1">
                  Título del documento (nombre del archivo)
                </label>
                <input
                  type="text"
                  value={metaDraft.title}
                  onChange={(e) => setMetaDraft({ ...metaDraft, title: e.target.value })}
                  className="w-full bg-[#F6F7F3] border border-[#191E18]/12 rounded-lg px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#191E18] block mb-1">Autor</label>
                <input
                  type="text"
                  value={metaDraft.author}
                  onChange={(e) => setMetaDraft({ ...metaDraft, author: e.target.value })}
                  className="w-full bg-[#F6F7F3] border border-[#191E18]/12 rounded-lg px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#191E18] block mb-1">
                  Asunto / Descripción
                </label>
                <input
                  type="text"
                  value={metaDraft.subject}
                  onChange={(e) => setMetaDraft({ ...metaDraft, subject: e.target.value })}
                  className="w-full bg-[#F6F7F3] border border-[#191E18]/12 rounded-lg px-3.5 py-2 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  onUpdateMetadata({
                    title: metaDraft.title.trim() || 'Documento VerdaPDF',
                    author: metaDraft.author.trim(),
                    subject: metaDraft.subject.trim(),
                  });
                  onToast('Metadatos guardados.');
                  onClose();
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-[#496B2E] hover:bg-[#385322] text-white text-xs font-semibold"
              >
                Guardar propiedades
              </button>
            </div>
          )}

          {/* 8. COMPRESS / OPTIMIZE */}
          {activeModal === 'compress' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'web' as const,
                    label: 'Ligero Web',
                    detail: 'Menor peso para correo o mensajería',
                  },
                  {
                    id: 'balanced' as const,
                    label: 'Equilibrado',
                    detail: 'Buena nitidez con compresión inteligente',
                  },
                  {
                    id: 'print' as const,
                    label: 'Alta Impresión',
                    detail: 'PNG sin pérdida a alta densidad',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCompressPreset(opt.id)}
                    className={`p-3.5 rounded-xl border text-left transition-colors ${
                      compressPreset === opt.id
                        ? 'border-[#496B2E] bg-[#E9F0E2]/60'
                        : 'border-[#191E18]/12 bg-[#F6F7F3]'
                    }`}
                  >
                    <div className="text-sm font-bold text-[#191E18]">{opt.label}</div>
                    <p className="text-[11px] text-[#586357] mt-1 leading-relaxed">
                      {opt.detail}
                    </p>
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={executeCompressedExport}
                className="w-full py-2.5 px-4 rounded-lg bg-[#496B2E] hover:bg-[#385322] text-white text-xs font-semibold flex items-center justify-center gap-2"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span>Generar y descargar PDF optimizado</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
