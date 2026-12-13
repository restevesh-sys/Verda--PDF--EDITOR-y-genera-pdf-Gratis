import React, { useRef, useState } from 'react';
import Tesseract from 'tesseract.js';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Copy,
  Download,
  FileText,
  Italic,
  Loader2,
  PenTool,
  Plus,
  ScanText,
  Trash2,
  Underline,
  Upload,
} from 'lucide-react';
import {
  CanvasElement,
  FONT_OPTIONS,
  PageData,
  PageNumberSettings,
  STAMP_PRESETS,
  TextAlign,
  TextElement,
  ToolType,
  WatermarkSettings,
} from '../types/pdf';
import {
  downloadBlob,
  getPageDisplayDimensions,
  readFileAsDataUrl,
  renderPageToCanvas,
} from '../utils/pdfEngine';

interface InspectorPanelProps {
  activeTab: 'properties' | 'ocr';
  onTabChange: (tab: 'properties' | 'ocr') => void;
  page: PageData;
  pageIndex: number;
  totalPages: number;
  activeTool: ToolType;
  selectedElement: CanvasElement | null;
  watermark: WatermarkSettings;
  pageNumbers: PageNumberSettings;
  drawColor: string;
  drawWidth: number;
  onChangeDrawColor: (color: string) => void;
  onChangeDrawWidth: (width: number) => void;
  onUpdateElement: (id: string, patch: Partial<CanvasElement>, commitHistory?: boolean) => void;
  onDeleteElement: (id: string) => void;
  onDuplicateElement: (id: string) => void;
  onMoveElementLayer: (id: string, direction: 'up' | 'down') => void;
  onInsertStamp: (label: string, color: string) => void;
  onInsertOcrText: (text: string) => void;
  onOpenSignatureModal: () => void;
  onToast: (message: string, type?: 'success' | 'info' | 'error') => void;
}

const INK_SWATCHES = ['#191E18', '#496B2E', '#1B3B6F', '#B42318', '#586357', '#FFFFFF'];

export function InspectorPanel({
  activeTab,
  onTabChange,
  page,
  pageIndex,
  totalPages,
  activeTool,
  selectedElement,
  watermark,
  pageNumbers,
  drawColor,
  drawWidth,
  onChangeDrawColor,
  onChangeDrawWidth,
  onUpdateElement,
  onDeleteElement,
  onDuplicateElement,
  onMoveElementLayer,
  onInsertStamp,
  onInsertOcrText,
  onOpenSignatureModal,
  onToast,
}: InspectorPanelProps) {
  const [ocrLang, setOcrLang] = useState('spa');
  const [ocrText, setOcrText] = useState('');
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrStatus, setOcrStatus] = useState('');
  const [ocrPercent, setOcrPercent] = useState(0);
  const ocrFileRef = useRef<HTMLInputElement | null>(null);

  const dims = getPageDisplayDimensions(page);

  const updateTextStyle = (
    el: TextElement,
    stylePatch: Partial<TextElement['style']>,
    commit = true
  ) => {
    onUpdateElement(
      el.id,
      { style: { ...el.style, ...stylePatch } },
      commit
    );
  };

  const runOcr = async (customImage?: string) => {
    setOcrRunning(true);
    setOcrStatus('Preparando imagen…');
    setOcrPercent(8);
    try {
      let src = customImage;
      if (!src) {
        const canvas = await renderPageToCanvas(
          page,
          pageIndex,
          totalPages,
          watermark,
          pageNumbers,
          2
        );
        src = canvas.toDataURL('image/png');
      }

      const result = await Tesseract.recognize(src, ocrLang, {
        logger: (m) => {
          if (m.status) {
            setOcrStatus(
              m.status === 'recognizing text'
                ? 'Reconociendo texto…'
                : 'Cargando diccionario OCR…'
            );
          }
          if (typeof m.progress === 'number') {
            setOcrPercent(Math.max(8, Math.round(m.progress * 100)));
          }
        },
      });

      const cleaned = result.data.text.trim();
      setOcrText(cleaned);
      if (cleaned) {
        onToast('Texto extraído mediante OCR.');
      } else {
        onToast('No se detectó texto legible en esta imagen.', 'info');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error inesperado';
      onToast(`No se pudo completar el OCR: ${msg}`, 'error');
    } finally {
      setOcrRunning(false);
      setOcrPercent(0);
      setOcrStatus('');
    }
  };

  const handleUploadOcrImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      await runOcr(dataUrl);
    } catch {
      onToast('Error al leer la imagen para OCR.', 'error');
    }
    e.target.value = '';
  };

  const handleExtractNativeText = () => {
    const native = (page.nativeText || '').trim();
    const elementText = page.elements
      .filter((el): el is TextElement => el.type === 'text')
      .map((el) => el.content)
      .join('\n\n')
      .trim();

    const combined = [native, elementText].filter(Boolean).join('\n\n');
    if (!combined) {
      onToast('Esta página no tiene texto digital nativo. Usa "Escanear OCR".', 'info');
      return;
    }
    setOcrText(combined);
    onToast('Texto nativo extraído al instante.');
  };

  const handleCopyOcr = async () => {
    if (!ocrText.trim()) {
      onToast('No hay texto para copiar.', 'info');
      return;
    }
    try {
      await navigator.clipboard.writeText(ocrText);
      onToast('Texto copiado al portapapeles.');
    } catch {
      onToast('No se pudo copiar automáticamente.', 'error');
    }
  };

  const handleDownloadTxt = () => {
    if (!ocrText.trim()) {
      onToast('No hay texto para descargar.', 'info');
      return;
    }
    downloadBlob(
      new Blob([ocrText], { type: 'text/plain;charset=utf-8' }),
      `verdapdf-pagina-${pageIndex + 1}.txt`
    );
    onToast('Archivo .TXT descargado.');
  };

  const wordCount = ocrText.trim() ? ocrText.trim().split(/\s+/).length : 0;

  return (
    <aside className="lg:w-72 xl:w-80 shrink-0 bg-white border-t lg:border-t-0 lg:border-l border-[#191E18]/10 flex flex-col lg:max-h-[760px]">
      {/* Segmented Tab Switcher */}
      <div className="p-3 border-b border-[#191E18]/10">
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F6F7F3] rounded-lg">
          <button
            type="button"
            onClick={() => onTabChange('properties')}
            className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'properties'
                ? 'bg-white text-[#191E18] shadow-xs'
                : 'text-[#586357] hover:text-[#191E18]'
            }`}
          >
            Propiedades
          </button>
          <button
            type="button"
            onClick={() => onTabChange('ocr')}
            className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'ocr'
                ? 'bg-white text-[#191E18] shadow-xs'
                : 'text-[#586357] hover:text-[#191E18]'
            }`}
          >
            OCR y Texto
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="p-4 overflow-y-auto flex-1 space-y-5">
        {activeTab === 'properties' ? (
          <>
            {/* Selected Element Inspector */}
            {selectedElement ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#191E18]/8 pb-2.5">
                  <h3 className="text-xs font-semibold text-[#191E18]">
                    {selectedElement.type === 'text' && 'Cuadro de texto'}
                    {selectedElement.type === 'image' && 'Imagen / Firma'}
                    {selectedElement.type === 'whiteout' && 'Borrador blanco'}
                    {selectedElement.type === 'rect' && 'Rectángulo'}
                    {selectedElement.type === 'ellipse' && 'Elipse'}
                    {selectedElement.type === 'line' && 'Línea'}
                    {selectedElement.type === 'stamp' && 'Sello editorial'}
                  </h3>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onMoveElementLayer(selectedElement.id, 'up')}
                      className="p-1.5 rounded text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA]"
                      title="Traer al frente"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveElementLayer(selectedElement.id, 'down')}
                      className="p-1.5 rounded text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA]"
                      title="Enviar atrás"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateElement(selectedElement.id)}
                      className="p-1.5 rounded text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA]"
                      title="Duplicar (Ctrl+D)"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteElement(selectedElement.id)}
                      className="p-1.5 rounded text-[#586357] hover:text-red-700 hover:bg-red-50"
                      title="Eliminar (Supr)"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* TEXT CONTROLS */}
                {selectedElement.type === 'text' && (
                  <div className="space-y-3.5">
                    <div>
                      <label className="text-[11px] font-medium text-[#586357] block mb-1">
                        Tipografía
                      </label>
                      <select
                        value={selectedElement.style.fontFamily}
                        onChange={(e) =>
                          updateTextStyle(selectedElement, { fontFamily: e.target.value })
                        }
                        className="w-full text-xs bg-[#F6F7F3] border border-[#191E18]/12 rounded-lg px-2.5 py-2 text-[#191E18] focus:border-[#496B2E] focus:outline-none"
                      >
                        {FONT_OPTIONS.map((f) => (
                          <option key={f.value} value={f.value}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] font-medium text-[#586357] block mb-1">
                          Tamaño (px)
                        </label>
                        <input
                          type="number"
                          min={8}
                          max={96}
                          value={selectedElement.style.fontSize}
                          onChange={(e) =>
                            updateTextStyle(selectedElement, {
                              fontSize: Math.min(96, Math.max(8, Number(e.target.value) || 14)),
                            })
                          }
                          className="w-full text-xs font-mono tabular-nums bg-[#F6F7F3] border border-[#191E18]/12 rounded-lg px-2.5 py-1.5 text-[#191E18]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-medium text-[#586357] block mb-1">
                          Interlineado
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={2.6}
                          step={0.1}
                          value={selectedElement.style.lineHeight}
                          onChange={(e) =>
                            updateTextStyle(selectedElement, {
                              lineHeight: Math.min(2.6, Math.max(1, Number(e.target.value) || 1.4)),
                            })
                          }
                          className="w-full text-xs font-mono tabular-nums bg-[#F6F7F3] border border-[#191E18]/12 rounded-lg px-2.5 py-1.5 text-[#191E18]"
                        />
                      </div>
                    </div>

                    {/* Formatting & Alignment */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateTextStyle(selectedElement, { bold: !selectedElement.style.bold })
                          }
                          className={`p-2 rounded-lg border text-xs transition-colors ${
                            selectedElement.style.bold
                              ? 'bg-[#E9F0E2] border-[#496B2E] text-[#385322]'
                              : 'border-[#191E18]/12 text-[#586357] hover:bg-[#F6F7F3]'
                          }`}
                          title="Negrita"
                        >
                          <Bold className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateTextStyle(selectedElement, {
                              italic: !selectedElement.style.italic,
                            })
                          }
                          className={`p-2 rounded-lg border text-xs transition-colors ${
                            selectedElement.style.italic
                              ? 'bg-[#E9F0E2] border-[#496B2E] text-[#385322]'
                              : 'border-[#191E18]/12 text-[#586357] hover:bg-[#F6F7F3]'
                          }`}
                          title="Cursiva"
                        >
                          <Italic className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateTextStyle(selectedElement, {
                              underline: !selectedElement.style.underline,
                            })
                          }
                          className={`p-2 rounded-lg border text-xs transition-colors ${
                            selectedElement.style.underline
                              ? 'bg-[#E9F0E2] border-[#496B2E] text-[#385322]'
                              : 'border-[#191E18]/12 text-[#586357] hover:bg-[#F6F7F3]'
                          }`}
                          title="Subrayado"
                        >
                          <Underline className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        {(
                          [
                            ['left', AlignLeft],
                            ['center', AlignCenter],
                            ['right', AlignRight],
                          ] as [TextAlign, typeof AlignLeft][]
                        ).map(([align, Icon]) => (
                          <button
                            key={align}
                            type="button"
                            onClick={() => updateTextStyle(selectedElement, { align })}
                            className={`p-2 rounded-lg border transition-colors ${
                              selectedElement.style.align === align
                                ? 'bg-[#E9F0E2] border-[#496B2E] text-[#385322]'
                                : 'border-[#191E18]/12 text-[#586357] hover:bg-[#F6F7F3]'
                            }`}
                            title={`Alinear ${align}`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Text Color */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11px] font-medium text-[#586357]">
                          Color de texto
                        </label>
                        <input
                          type="color"
                          value={selectedElement.style.color}
                          onChange={(e) =>
                            updateTextStyle(selectedElement, { color: e.target.value })
                          }
                          className="w-6 h-6 rounded border border-[#191E18]/15 cursor-pointer"
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        {INK_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateTextStyle(selectedElement, { color: hex })}
                            style={{ backgroundColor: hex }}
                            className={`w-6 h-6 rounded-md border ${
                              selectedElement.style.color.toLowerCase() === hex.toLowerCase()
                                ? 'ring-2 ring-[#496B2E] ring-offset-1 border-[#191E18]/30'
                                : 'border-[#191E18]/15'
                            }`}
                            aria-label={`Color ${hex}`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Background Fill */}
                    <div>
                      <label className="text-[11px] font-medium text-[#586357] block mb-1.5">
                        Fondo del bloque (útil para cubrir texto)
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateTextStyle(selectedElement, { bgColor: 'transparent' })
                          }
                          className={`px-2.5 py-1 text-xs rounded-md border ${
                            selectedElement.style.bgColor === 'transparent'
                              ? 'bg-[#E9F0E2] border-[#496B2E] text-[#385322] font-semibold'
                              : 'border-[#191E18]/12 text-[#586357]'
                          }`}
                        >
                          Sin fondo
                        </button>
                        <button
                          type="button"
                          onClick={() => updateTextStyle(selectedElement, { bgColor: '#FFFFFF' })}
                          className={`px-2.5 py-1 text-xs rounded-md border ${
                            selectedElement.style.bgColor === '#FFFFFF'
                              ? 'bg-[#E9F0E2] border-[#496B2E] text-[#385322] font-semibold'
                              : 'border-[#191E18]/12 text-[#586357]'
                          }`}
                        >
                          Blanco
                        </button>
                        <input
                          type="color"
                          value={
                            selectedElement.style.bgColor === 'transparent'
                              ? '#F6F7F3'
                              : selectedElement.style.bgColor
                          }
                          onChange={(e) =>
                            updateTextStyle(selectedElement, { bgColor: e.target.value })
                          }
                          className="w-7 h-7 rounded border border-[#191E18]/15 cursor-pointer"
                          title="Elegir color de fondo"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* SHAPE CONTROLS */}
                {(selectedElement.type === 'rect' ||
                  selectedElement.type === 'ellipse' ||
                  selectedElement.type === 'line') && (
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-medium text-[#586357]">
                        Color de borde / línea
                      </label>
                      <input
                        type="color"
                        value={
                          selectedElement.style.strokeColor === 'transparent'
                            ? '#496B2E'
                            : selectedElement.style.strokeColor
                        }
                        onChange={(e) =>
                          onUpdateElement(selectedElement.id, {
                            style: { ...selectedElement.style, strokeColor: e.target.value },
                          })
                        }
                        className="w-7 h-7 rounded border border-[#191E18]/15 cursor-pointer"
                      />
                    </div>

                    {selectedElement.type !== 'line' && (
                      <div>
                        <label className="text-[11px] font-medium text-[#586357] block mb-1.5">
                          Relleno
                        </label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateElement(selectedElement.id, {
                                style: { ...selectedElement.style, fillColor: 'transparent' },
                              })
                            }
                            className={`px-2.5 py-1 text-xs rounded-md border ${
                              selectedElement.style.fillColor === 'transparent'
                                ? 'bg-[#E9F0E2] border-[#496B2E] text-[#385322] font-semibold'
                                : 'border-[#191E18]/12 text-[#586357]'
                            }`}
                          >
                            Transparente
                          </button>
                          <input
                            type="color"
                            value={
                              selectedElement.style.fillColor === 'transparent'
                                ? '#E9F0E2'
                                : selectedElement.style.fillColor
                            }
                            onChange={(e) =>
                              onUpdateElement(selectedElement.id, {
                                style: { ...selectedElement.style, fillColor: e.target.value },
                              })
                            }
                            className="w-7 h-7 rounded border border-[#191E18]/15 cursor-pointer"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="flex justify-between text-[11px] text-[#586357] mb-1">
                        <span>Grosor</span>
                        <span className="font-mono tabular-nums">
                          {selectedElement.style.strokeWidth}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={selectedElement.type === 'line' ? 1 : 0}
                        max={12}
                        value={selectedElement.style.strokeWidth}
                        onChange={(e) =>
                          onUpdateElement(selectedElement.id, {
                            style: {
                              ...selectedElement.style,
                              strokeWidth: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-[#496B2E]"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] text-[#586357] mb-1">
                        <span>Opacidad</span>
                        <span className="font-mono tabular-nums">
                          {Math.round(selectedElement.style.opacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={selectedElement.style.opacity}
                        onChange={(e) =>
                          onUpdateElement(selectedElement.id, {
                            style: {
                              ...selectedElement.style,
                              opacity: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-[#496B2E]"
                      />
                    </div>
                  </div>
                )}

                {/* STAMP CONTROLS */}
                {selectedElement.type === 'stamp' && (
                  <div className="space-y-3.5">
                    <div>
                      <label className="text-[11px] font-medium text-[#586357] block mb-1">
                        Texto del sello
                      </label>
                      <input
                        type="text"
                        value={selectedElement.label}
                        onChange={(e) =>
                          onUpdateElement(selectedElement.id, {
                            label: e.target.value.toUpperCase(),
                          })
                        }
                        className="w-full text-xs font-semibold bg-[#F6F7F3] border border-[#191E18]/12 rounded-lg px-2.5 py-2 text-[#191E18]"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-medium text-[#586357]">Color</label>
                      <input
                        type="color"
                        value={selectedElement.color}
                        onChange={(e) =>
                          onUpdateElement(selectedElement.id, { color: e.target.value })
                        }
                        className="w-7 h-7 rounded border border-[#191E18]/15 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] text-[#586357] mb-1">
                        <span>Ángulo</span>
                        <span className="font-mono tabular-nums">{selectedElement.rotation}°</span>
                      </div>
                      <input
                        type="range"
                        min={-35}
                        max={35}
                        value={selectedElement.rotation}
                        onChange={(e) =>
                          onUpdateElement(selectedElement.id, {
                            rotation: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#496B2E]"
                      />
                    </div>
                  </div>
                )}

                {/* IMAGE / WHITEOUT CONTROLS */}
                {(selectedElement.type === 'image' || selectedElement.type === 'whiteout') && (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] font-medium text-[#586357] block mb-1">
                          Ancho (px)
                        </label>
                        <input
                          type="number"
                          min={24}
                          max={800}
                          value={Math.round(selectedElement.w)}
                          onChange={(e) =>
                            onUpdateElement(selectedElement.id, {
                              w: Math.max(24, Number(e.target.value) || 100),
                            })
                          }
                          className="w-full text-xs font-mono tabular-nums bg-[#F6F7F3] border border-[#191E18]/12 rounded-lg px-2.5 py-1.5"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-medium text-[#586357] block mb-1">
                          Alto (px)
                        </label>
                        <input
                          type="number"
                          min={16}
                          max={1000}
                          value={Math.round(selectedElement.h)}
                          onChange={(e) =>
                            onUpdateElement(selectedElement.id, {
                              h: Math.max(16, Number(e.target.value) || 60),
                            })
                          }
                          className="w-full text-xs font-mono tabular-nums bg-[#F6F7F3] border border-[#191E18]/12 rounded-lg px-2.5 py-1.5"
                        />
                      </div>
                    </div>

                    {selectedElement.type === 'image' && (
                      <div>
                        <div className="flex justify-between text-[11px] text-[#586357] mb-1">
                          <span>Opacidad</span>
                          <span className="font-mono tabular-nums">
                            {Math.round((selectedElement.opacity ?? 1) * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.15}
                          max={1}
                          step={0.05}
                          value={selectedElement.opacity ?? 1}
                          onChange={(e) =>
                            onUpdateElement(selectedElement.id, {
                              opacity: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#496B2E]"
                        />
                      </div>
                    )}

                    {selectedElement.type === 'whiteout' && (
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-medium text-[#586357]">
                          Color del bloque
                        </label>
                        <input
                          type="color"
                          value={selectedElement.bgColor || '#FFFFFF'}
                          onChange={(e) =>
                            onUpdateElement(selectedElement.id, { bgColor: e.target.value })
                          }
                          className="w-7 h-7 rounded border border-[#191E18]/15 cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* NO ELEMENT SELECTED: CONTEXTUAL TOOL & QUICK INSERTS */
              <div className="space-y-5">
                {(activeTool === 'draw' || activeTool === 'highlight') && (
                  <div className="space-y-3 pb-4 border-b border-[#191E18]/8">
                    <h3 className="text-xs font-semibold text-[#191E18]">
                      {activeTool === 'highlight' ? 'Resaltador activo' : 'Pluma de trazo libre'}
                    </h3>
                    {activeTool === 'draw' && (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-[#586357]">Color de tinta</span>
                          <input
                            type="color"
                            value={drawColor}
                            onChange={(e) => onChangeDrawColor(e.target.value)}
                            className="w-7 h-7 rounded border border-[#191E18]/15 cursor-pointer"
                          />
                        </div>
                        <div className="flex items-center gap-1.5">
                          {INK_SWATCHES.slice(0, 5).map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => onChangeDrawColor(hex)}
                              style={{ backgroundColor: hex }}
                              className={`w-6 h-6 rounded-md border ${
                                drawColor.toLowerCase() === hex.toLowerCase()
                                  ? 'ring-2 ring-[#496B2E] ring-offset-1'
                                  : 'border-[#191E18]/15'
                              }`}
                            />
                          ))}
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] text-[#586357] mb-1">
                            <span>Grosor del trazo</span>
                            <span className="font-mono tabular-nums">{drawWidth}px</span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={12}
                            step={0.5}
                            value={drawWidth}
                            onChange={(e) => onChangeDrawWidth(Number(e.target.value))}
                            className="w-full accent-[#496B2E]"
                          />
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Signature Studio Trigger */}
                <div className="space-y-2.5 pb-4 border-b border-[#191E18]/8">
                  <h3 className="text-xs font-semibold text-[#191E18]">Firma electrónica</h3>
                  <p className="text-xs text-[#586357] leading-relaxed">
                    Dibuja, escribe o sube tu firma y reutilízala en cualquier página.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenSignatureModal}
                    className="w-full py-2 px-3 rounded-lg bg-[#D4E865] hover:bg-[#C5DB52] text-[#191E18] text-xs font-semibold transition-colors flex items-center justify-center gap-2"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    <span>Crear o insertar firma</span>
                  </button>
                </div>

                {/* Quick Editorial Stamps */}
                <div className="space-y-2.5 pb-4 border-b border-[#191E18]/8">
                  <h3 className="text-xs font-semibold text-[#191E18]">Sellos rápidos</h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    {STAMP_PRESETS.map((st) => (
                      <button
                        key={st.label}
                        type="button"
                        onClick={() => onInsertStamp(st.label, st.color)}
                        style={{ color: st.color, borderColor: `${st.color}40` }}
                        className="px-2 py-1.5 rounded-md border text-[11px] font-bold tracking-wide hover:bg-[#F6F7F3] transition-colors text-center"
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quiet Page Summary */}
                <div className="space-y-1.5 text-xs">
                  <h3 className="font-semibold text-[#191E18]">Página actual</h3>
                  <div className="flex justify-between text-[#586357]">
                    <span>Dimensiones</span>
                    <span className="font-mono tabular-nums text-[#191E18]">
                      {dims.width} × {dims.height} pt
                    </span>
                  </div>
                  <div className="flex justify-between text-[#586357]">
                    <span>Rotación</span>
                    <span className="font-mono tabular-nums text-[#191E18]">{page.rotation}°</span>
                  </div>
                  <div className="flex justify-between text-[#586357]">
                    <span>Capas / Trazos</span>
                    <span className="font-mono tabular-nums text-[#191E18]">
                      {page.elements.length} · {page.strokes.length}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          /* OCR & TEXT EXTRACTION TAB */
          <div className="space-y-4 flex flex-col h-full">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[#191E18]">
                Extracción y OCR local
              </h3>
              <p className="text-xs text-[#586357] leading-relaxed">
                Obtén texto nativo al instante o reconoce documentos escaneados con Tesseract en tu navegador.
              </p>
            </div>

            {/* Instant Native Text Extraction */}
            <button
              type="button"
              onClick={handleExtractNativeText}
              className="w-full py-2 px-3 rounded-lg border border-[#191E18]/12 hover:bg-[#F6F7F3] text-[#191E18] text-xs font-semibold transition-colors flex items-center justify-center gap-2"
            >
              <FileText className="w-3.5 h-3.5 text-[#496B2E]" />
              <span>Extraer texto nativo (instantáneo)</span>
            </button>

            <div className="border-t border-[#191E18]/8 pt-3 space-y-2.5">
              <div className="flex items-center gap-2">
                <select
                  value={ocrLang}
                  onChange={(e) => setOcrLang(e.target.value)}
                  className="flex-1 text-xs font-medium bg-[#F6F7F3] border border-[#191E18]/12 rounded-lg px-2.5 py-2 text-[#191E18] focus:border-[#496B2E] focus:outline-none"
                  aria-label="Idioma OCR"
                >
                  <option value="spa">Español (SPA)</option>
                  <option value="eng">Inglés (ENG)</option>
                  <option value="por">Portugués (POR)</option>
                  <option value="fra">Francés (FRA)</option>
                </select>
                <button
                  type="button"
                  disabled={ocrRunning}
                  onClick={() => ocrFileRef.current?.click()}
                  className="px-3 py-2 rounded-lg border border-[#191E18]/12 hover:bg-[#F6F7F3] text-xs font-semibold text-[#191E18] flex items-center gap-1.5 whitespace-nowrap"
                  title="Subir imagen externa para OCR"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Imagen</span>
                </button>
                <input
                  ref={ocrFileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadOcrImage}
                  className="hidden"
                />
              </div>

              <button
                type="button"
                disabled={ocrRunning}
                onClick={() => runOcr()}
                className="w-full py-2.5 px-4 rounded-lg bg-[#496B2E] hover:bg-[#385322] disabled:opacity-60 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2"
              >
                {ocrRunning ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Procesando OCR…</span>
                  </>
                ) : (
                  <>
                    <ScanText className="w-3.5 h-3.5" />
                    <span>Escanear página actual (OCR)</span>
                  </>
                )}
              </button>
            </div>

            {ocrRunning && (
              <div className="space-y-1.5 bg-[#F6F7F3] p-3 rounded-lg border border-[#191E18]/8">
                <div className="flex justify-between text-[11px] text-[#191E18] font-medium">
                  <span>{ocrStatus}</span>
                  <span className="font-mono tabular-nums">{ocrPercent}%</span>
                </div>
                <div className="w-full h-1.5 bg-[#191E18]/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#496B2E] transition-all duration-200"
                    style={{ width: `${ocrPercent}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 flex flex-col gap-1.5 min-h-[190px]">
              <div className="flex items-center justify-between text-[11px] text-[#586357]">
                <label htmlFor="ocrResultArea" className="font-medium text-[#191E18]">
                  Resultado editable
                </label>
                <span className="font-mono tabular-nums">{wordCount} palabras</span>
              </div>
              <textarea
                id="ocrResultArea"
                value={ocrText}
                onChange={(e) => setOcrText(e.target.value)}
                rows={8}
                placeholder="Aquí aparecerá el texto extraído. Puedes editarlo, copiarlo o insertarlo en la página actual."
                className="w-full flex-1 text-xs leading-relaxed bg-[#F6F7F3] border border-[#191E18]/12 rounded-lg p-3 text-[#191E18] focus:outline-none focus:border-[#496B2E] resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyOcr}
                className="py-2 px-3 rounded-lg border border-[#191E18]/12 hover:bg-[#F6F7F3] text-[#191E18] text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="py-2 px-3 rounded-lg border border-[#191E18]/12 hover:bg-[#F6F7F3] text-[#191E18] text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.TXT</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!ocrText.trim()) {
                    onToast('Primero extrae o escribe un texto.', 'info');
                    return;
                  }
                  onInsertOcrText(ocrText.trim());
                }}
                className="col-span-2 py-2.5 px-4 rounded-lg bg-[#D4E865] hover:bg-[#C5DB52] text-[#191E18] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Insertar texto en la página</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
