import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Eraser,
  FolderOpen,
  Highlighter,
  ImageDown,
  ImagePlus,
  Info,
  LayoutTemplate,
  Minus,
  MousePointer2,
  PenTool,
  Pencil,
  Redo2,
  SlidersHorizontal,
  Square,
  Stamp,
  Type,
  Undo2,
  Upload,
  X,
  AlertCircle,
} from 'lucide-react';
import { CanvasStage } from './components/CanvasStage';
import { DailyToolsSection } from './components/DailyToolsSection';
import { FallingLeavesBg } from './components/FallingLeavesBg';
import { InspectorPanel } from './components/InspectorPanel';
import { PagesSidebar } from './components/PagesSidebar';
import { SignatureModal } from './components/SignatureModal';
import { ToolModals } from './components/ToolModals';
import { TopBar } from './components/TopBar';
import { VisualGuideSection } from './components/VisualGuideSection';
import {
  CanvasElement,
  DocumentMetadata,
  PageData,
  PageNumberSettings,
  PagePresetKey,
  Stroke,
  ToastItem,
  ToolModalType,
  ToolType,
  WatermarkSettings,
} from './types/pdf';
import {
  buildPdfBytes,
  downloadPdfBytes,
  loadImage,
  loadImageFileToPage,
  loadPdfBytesToPages,
  loadPdfFileToPages,
  readFileAsDataUrl,
  sanitizeFilename,
} from './utils/pdfEngine';
import {
  TemplateId,
  buildTemplatePage,
  createBlankPage,
  createDefaultTextStyle,
  uid,
} from './utils/templates';

const INITIAL_PAGES: PageData[] = [buildTemplatePage('letter', 'a4')];

export default function App() {
  const [pages, setPages] = useState<PageData[]>(INITIAL_PAGES);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [zoom, setZoom] = useState(0.95);
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'properties' | 'ocr'>('properties');
  const [showGrid, setShowGrid] = useState(false);

  const [drawColor, setDrawColor] = useState('#191E18');
  const [drawWidth, setDrawWidth] = useState(2.5);

  const [watermark, setWatermark] = useState<WatermarkSettings>({
    enabled: false,
    text: 'CONFIDENCIAL',
    opacity: 0.14,
    size: 48,
    color: '#496B2E',
    angle: -32,
    tiled: false,
  });

  const [pageNumbers, setPageNumbers] = useState<PageNumberSettings>({
    enabled: false,
    prefix: 'Página ',
    position: 'bottom-center',
  });

  const [metadata, setMetadata] = useState<DocumentMetadata>({
    title: 'Carta de Presentación',
    author: 'VerdaPDF',
    subject: 'Editado localmente en VerdaPDF',
  });

  const [activeModal, setActiveModal] = useState<ToolModalType>(null);
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Undo / Redo history stack
  const historyRef = useRef<PageData[][]>([structuredClone(INITIAL_PAGES)]);
  const historyIdxRef = useRef(0);
  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });

  const mainFileInputRef = useRef<HTMLInputElement | null>(null);
  const insertImageInputRef = useRef<HTMLInputElement | null>(null);

  const currentPage = pages[currentPageIndex] || pages[0];
  const selectedElement =
    currentPage?.elements.find((el) => el.id === selectedElementId) || null;

  const pushToast = useCallback(
    (message: string, type: ToastItem['type'] = 'success') => {
      const id = uid('toast');
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const syncHistoryFlags = () => {
    setHistoryMeta({
      canUndo: historyIdxRef.current > 0,
      canRedo: historyIdxRef.current < historyRef.current.length - 1,
    });
  };

  const commitPages = useCallback((nextPages: PageData[]) => {
    setPages(nextPages);
    const trimmed = historyRef.current.slice(0, historyIdxRef.current + 1);
    trimmed.push(structuredClone(nextPages));
    if (trimmed.length > 30) trimmed.shift();
    historyRef.current = trimmed;
    historyIdxRef.current = trimmed.length - 1;
    syncHistoryFlags();
  }, []);

  const handleUndo = useCallback(() => {
    if (historyIdxRef.current <= 0) return;
    historyIdxRef.current -= 1;
    const restored = structuredClone(historyRef.current[historyIdxRef.current]);
    setPages(restored);
    setCurrentPageIndex((idx) => Math.min(idx, restored.length - 1));
    setSelectedElementId(null);
    syncHistoryFlags();
    pushToast('Cambio deshecho.', 'info');
  }, [pushToast]);

  const handleRedo = useCallback(() => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    historyIdxRef.current += 1;
    const restored = structuredClone(historyRef.current[historyIdxRef.current]);
    setPages(restored);
    setCurrentPageIndex((idx) => Math.min(idx, restored.length - 1));
    setSelectedElementId(null);
    syncHistoryFlags();
    pushToast('Cambio rehecho.', 'info');
  }, [pushToast]);

  // Element Mutations
  const handleAddElement = useCallback(
    (el: CanvasElement) => {
      const next = pages.map((pg, idx) =>
        idx === currentPageIndex ? { ...pg, elements: [...pg.elements, el] } : pg
      );
      commitPages(next);
      setSelectedElementId(el.id);
    },
    [pages, currentPageIndex, commitPages]
  );

  const handleUpdateElement = useCallback(
    (id: string, patch: Partial<CanvasElement>, commitHistory = true) => {
      setPages((prev) => {
        const next = prev.map((pg, idx) => {
          if (idx !== currentPageIndex) return pg;
          return {
            ...pg,
            elements: pg.elements.map((el) =>
              el.id === id ? ({ ...el, ...patch } as CanvasElement) : el
            ),
          };
        });
        if (commitHistory) {
          const trimmed = historyRef.current.slice(0, historyIdxRef.current + 1);
          trimmed.push(structuredClone(next));
          if (trimmed.length > 30) trimmed.shift();
          historyRef.current = trimmed;
          historyIdxRef.current = trimmed.length - 1;
          syncHistoryFlags();
        }
        return next;
      });
    },
    [currentPageIndex]
  );

  const handleDeleteElement = useCallback(
    (id: string) => {
      const next = pages.map((pg, idx) =>
        idx === currentPageIndex
          ? { ...pg, elements: pg.elements.filter((el) => el.id !== id) }
          : pg
      );
      commitPages(next);
      setSelectedElementId(null);
    },
    [pages, currentPageIndex, commitPages]
  );

  const handleDuplicateElement = useCallback(
    (id: string) => {
      const target = currentPage?.elements.find((el) => el.id === id);
      if (!target) return;
      const clone: CanvasElement = {
        ...structuredClone(target),
        id: uid('el'),
        x: target.x + 18,
        y: target.y + 18,
      };
      handleAddElement(clone);
      pushToast('Elemento duplicado.', 'info');
    },
    [currentPage, handleAddElement, pushToast]
  );

  const handleMoveElementLayer = useCallback(
    (id: string, direction: 'up' | 'down') => {
      const idx = currentPage.elements.findIndex((el) => el.id === id);
      if (idx === -1) return;
      const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
      if (targetIdx < 0 || targetIdx >= currentPage.elements.length) return;
      const reordered = [...currentPage.elements];
      [reordered[idx], reordered[targetIdx]] = [reordered[targetIdx], reordered[idx]];
      const next = pages.map((pg, i) =>
        i === currentPageIndex ? { ...pg, elements: reordered } : pg
      );
      commitPages(next);
    },
    [currentPage, pages, currentPageIndex, commitPages]
  );

  // Stroke Mutations
  const handleAddStroke = useCallback(
    (stroke: Stroke) => {
      const next = pages.map((pg, idx) =>
        idx === currentPageIndex ? { ...pg, strokes: [...pg.strokes, stroke] } : pg
      );
      commitPages(next);
    },
    [pages, currentPageIndex, commitPages]
  );

  const handleClearStrokes = useCallback(() => {
    const next = pages.map((pg, idx) =>
      idx === currentPageIndex ? { ...pg, strokes: [] } : pg
    );
    commitPages(next);
    pushToast('Trazos de la página eliminados.', 'info');
  }, [pages, currentPageIndex, commitPages, pushToast]);

  // Page Mutations
  const handleAddPage = (preset: PagePresetKey) => {
    const next = [...pages, createBlankPage(preset)];
    commitPages(next);
    setCurrentPageIndex(next.length - 1);
    setSelectedElementId(null);
    pushToast('Página en blanco añadida.');
  };

  const handleRotatePage = (index: number, delta: number) => {
    const next = pages.map((pg, idx) =>
      idx === index ? { ...pg, rotation: (pg.rotation + delta + 360) % 360 } : pg
    );
    commitPages(next);
  };

  const handleDuplicatePage = (index: number) => {
    const copy: PageData = {
      ...structuredClone(pages[index]),
      id: uid('pg'),
    };
    const next = [...pages];
    next.splice(index + 1, 0, copy);
    commitPages(next);
    setCurrentPageIndex(index + 1);
    setSelectedElementId(null);
    pushToast('Página duplicada.');
  };

  const handleDeletePage = (index: number) => {
    if (pages.length <= 1) {
      pushToast('El documento debe tener al menos una página.', 'info');
      return;
    }
    const next = pages.filter((_, idx) => idx !== index);
    commitPages(next);
    setCurrentPageIndex((curr) => Math.min(curr, next.length - 1));
    setSelectedElementId(null);
    pushToast('Página eliminada.', 'info');
  };

  const handleReorderPages = (fromIndex: number, toIndex: number) => {
    const next = [...pages];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    commitPages(next);
    setCurrentPageIndex(toIndex);
  };

  // File Upload (PDF or Image)
  const handleOpenFile = async (file: File) => {
    setIsLoadingFile(true);
    try {
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const loaded = await loadPdfFileToPages(file);
        commitPages(loaded);
        setCurrentPageIndex(0);
        setSelectedElementId(null);
        setMetadata((prev) => ({
          ...prev,
          title: file.name.replace(/\.pdf$/i, ''),
        }));
        pushToast(`PDF cargado (${loaded.length} páginas).`);
      } else if (file.type.startsWith('image/')) {
        const page = await loadImageFileToPage(file);
        commitPages([page]);
        setCurrentPageIndex(0);
        setSelectedElementId(null);
        setMetadata((prev) => ({
          ...prev,
          title: file.name.replace(/\.[^.]+$/, ''),
        }));
        pushToast('Imagen cargada como página editable.');
      } else {
        pushToast('Formato no compatible. Usa PDF, PNG, JPG o WebP.', 'error');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al abrir el archivo';
      pushToast(msg, 'error');
    } finally {
      setIsLoadingFile(false);
    }
  };

  const handleLoadPdfBytesInStudio = async (bytes: Uint8Array, title: string) => {
    const loaded = await loadPdfBytesToPages(bytes);
    commitPages(loaded);
    setCurrentPageIndex(0);
    setSelectedElementId(null);
    setMetadata((prev) => ({ ...prev, title }));
  };

  const handleInsertImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const img = await loadImage(dataUrl);
      const maxW = 220;
      const ratio = img.height / Math.max(1, img.width);
      const w = Math.min(maxW, img.width);
      const h = Math.max(40, Math.round(w * ratio));
      handleAddElement({
        id: uid('img'),
        type: 'image',
        x: 72,
        y: 120,
        w,
        h,
        src: dataUrl,
        opacity: 1,
        label: file.name,
      });
      setActiveTool('select');
      pushToast('Imagen insertada. Puedes moverla o redimensionarla.');
    } catch {
      pushToast('No se pudo insertar la imagen.', 'error');
    }
    e.target.value = '';
  };

  const handleInsertSignature = (dataUrl: string, label: string) => {
    handleAddElement({
      id: uid('sig'),
      type: 'image',
      x: 76,
      y: 360,
      w: 190,
      h: 72,
      src: dataUrl,
      opacity: 1,
      label,
    });
    setActiveTool('select');
    pushToast('Firma insertada en la página actual.');
  };

  const handleInsertStamp = (label: string, color: string) => {
    handleAddElement({
      id: uid('stmp'),
      type: 'stamp',
      x: 340,
      y: 84,
      w: 168,
      h: 52,
      label,
      color,
      rotation: -8,
      opacity: 0.85,
    });
    setActiveTool('select');
    pushToast(`Sello "${label}" insertado.`);
  };

  const handleInsertOcrText = (text: string) => {
    handleAddElement({
      id: uid('ocr'),
      type: 'text',
      x: 52,
      y: 72,
      content: text,
      style: createDefaultTextStyle({ fontSize: 13, lineHeight: 1.45 }),
    });
    setActiveTool('select');
    setInspectorTab('properties');
    pushToast('Texto OCR insertado como capa editable.');
  };

  const handleSelectTemplate = (templateId: TemplateId, preset: PagePresetKey) => {
    const newPage = buildTemplatePage(templateId, preset);
    commitPages([newPage]);
    setCurrentPageIndex(0);
    setSelectedElementId(null);
    const names: Record<TemplateId, string> = {
      blank: 'Documento en Blanco',
      letter: 'Carta Formal',
      invoice: 'Factura de Servicios',
      resume: 'Currículum Editorial',
      agreement: 'Acta de Conformidad',
    };
    setMetadata((prev) => ({ ...prev, title: names[templateId] }));
    pushToast(`Plantilla "${names[templateId]}" cargada.`);
  };

  const handleExportPdf = async () => {
    setIsExporting(true);
    try {
      const bytes = await buildPdfBytes(pages, watermark, pageNumbers, metadata, {
        scale: 2,
        imageFormat: 'png',
      });
      downloadPdfBytes(bytes, `${sanitizeFilename(metadata.title)}.pdf`);
      pushToast('PDF exportado y descargado.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al exportar';
      pushToast(msg, 'error');
    } finally {
      setIsExporting(false);
    }
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedElementId) {
        e.preventDefault();
        handleDuplicateElement(selectedElementId);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElementId) {
        e.preventDefault();
        handleDeleteElement(selectedElementId);
        return;
      }
      if (
        selectedElement &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        handleUpdateElement(
          selectedElement.id,
          { x: selectedElement.x + dx, y: selectedElement.y + dy },
          true
        );
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedElementId,
    selectedElement,
    handleUndo,
    handleRedo,
    handleDuplicateElement,
    handleDeleteElement,
    handleUpdateElement,
  ]);

  const scrollToId = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const toolbarTools: Array<{
    id: ToolType;
    label: string;
    icon: typeof MousePointer2;
  }> = [
    { id: 'select', label: 'Mover', icon: MousePointer2 },
    { id: 'text', label: 'Texto', icon: Type },
    { id: 'draw', label: 'Trazar', icon: Pencil },
    { id: 'highlight', label: 'Resaltar', icon: Highlighter },
    { id: 'whiteout', label: 'Borrador', icon: Eraser },
    { id: 'rect', label: 'Rectángulo', icon: Square },
    { id: 'ellipse', label: 'Elipse', icon: Circle },
    { id: 'line', label: 'Línea', icon: Minus },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F3] text-[#191E18] relative">
      {/* Autumn-falling translucent green leaves background */}
      <FallingLeavesBg />

      <div className="relative z-10 flex flex-col min-h-screen">
        {/* Top Bar (Strict 3-zone contract) */}
        <TopBar
          onNavigateStudio={() => scrollToId('estudio')}
          onNavigateGuide={() => scrollToId('como-funciona')}
          onNavigateTools={() => scrollToId('herramientas')}
          onFocusOcr={() => {
            setInspectorTab('ocr');
            scrollToId('estudio');
          }}
          onExportPdf={handleExportPdf}
          isExporting={isExporting}
        />

        {/* Compact Editorial Intro & Instant Dropzone */}
        <section className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-2.5">
              <div className="text-xs font-medium text-[#586357] flex flex-wrap items-center gap-2">
                <span className="text-[#496B2E] font-semibold">Gratuito</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#496B2E] font-semibold">Funcional</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#496B2E] font-semibold">100% Seguro en local</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => scrollToId('como-funciona')}
                  className="underline underline-offset-2 hover:text-[#191E18] transition-colors"
                >
                  Ver recorrido visual
                </button>
              </div>
              <h1
                style={{ textWrap: 'balance' }}
                className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight text-[#191E18] leading-[1.1]"
              >
                Edita, firma y transforma documentos PDF sin salir del navegador.
              </h1>
            </div>

          {/* Interactive Drag & Drop Upload Box */}
          <div className="lg:col-span-5">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingOver(true);
              }}
              onDragLeave={() => setIsDraggingOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingOver(false);
                const f = e.dataTransfer.files?.[0];
                if (f) handleOpenFile(f);
              }}
              onClick={() => mainFileInputRef.current?.click()}
              className={`rounded-2xl border-2 border-dashed p-4 transition-colors cursor-pointer flex items-center justify-between gap-4 ${
                isDraggingOver
                  ? 'border-[#496B2E] bg-[#E9F0E2]/70'
                  : 'border-[#496B2E]/30 bg-white hover:border-[#496B2E] hover:bg-[#FAFBF8]'
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#E9F0E2] text-[#496B2E] flex items-center justify-center shrink-0">
                  <Upload className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#191E18] truncate">
                    {isLoadingFile ? 'Cargando documento…' : 'Arrastra un PDF o imagen aquí'}
                  </p>
                  <p className="text-xs text-[#586357] truncate">
                    PDF, PNG, JPG o WebP · Privacidad total en local
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  mainFileInputRef.current?.click();
                }}
                className="px-4 py-2 rounded-lg bg-[#D4E865] hover:bg-[#C5DB52] text-[#191E18] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Abrir archivo
              </button>
              <input
                ref={mainFileInputRef}
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleOpenFile(f);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </div>
          </div>
        </div>
      </section>

      {/* MAIN STUDIO WORKSPACE */}
      <section id="estudio" className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pb-10">
        <div className="bg-white rounded-2xl border border-[#191E18]/10 overflow-hidden flex flex-col">
          {/* STUDIO TOP TOOLBAR */}
          <div className="px-3 sm:px-4 py-2.5 bg-[#FAFBF8] border-b border-[#191E18]/10 flex flex-wrap items-center justify-between gap-2.5">
            {/* Document Title + Quick File/Template Actions */}
            <div className="flex items-center gap-2 min-w-0">
              <input
                type="text"
                value={metadata.title}
                onChange={(e) => setMetadata({ ...metadata, title: e.target.value })}
                aria-label="Nombre del documento"
                className="text-xs font-semibold text-[#191E18] bg-white border border-[#191E18]/12 hover:border-[#191E18]/25 focus:border-[#496B2E] focus:outline-none rounded-lg px-2.5 py-1.5 w-40 sm:w-48 truncate"
              />
              <button
                type="button"
                onClick={() => mainFileInputRef.current?.click()}
                className="p-2 rounded-lg text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA] transition-colors"
                title="Abrir PDF o imagen"
                aria-label="Abrir archivo"
              >
                <FolderOpen className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('templates')}
                className="p-2 rounded-lg text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA] transition-colors"
                title="Plantillas editoriales"
                aria-label="Plantillas"
              >
                <LayoutTemplate className="w-4 h-4" />
              </button>
            </div>

            {/* Core Editing Tools */}
            <div className="flex flex-wrap items-center gap-1 bg-white p-1 rounded-xl border border-[#191E18]/10">
              {toolbarTools.map((t) => {
                const Icon = t.icon;
                const active = activeTool === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setActiveTool(t.id);
                      if (t.id === 'draw' || t.id === 'highlight') {
                        setSelectedElementId(null);
                        setInspectorTab('properties');
                      }
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#496B2E] text-white'
                        : 'text-[#586357] hover:text-[#191E18] hover:bg-[#F6F7F3]'
                    }`}
                    title={t.label}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden xl:inline">{t.label}</span>
                  </button>
                );
              })}

              <div className="w-px h-5 bg-[#191E18]/10 mx-0.5" />

              <button
                type="button"
                onClick={() => insertImageInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#586357] hover:text-[#191E18] hover:bg-[#F6F7F3] flex items-center gap-1.5 whitespace-nowrap"
                title="Insertar imagen"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Imagen</span>
              </button>
              <input
                ref={insertImageInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleInsertImageFile}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => setSignatureModalOpen(true)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#385322] bg-[#E9F0E2] hover:bg-[#DCE8D1] flex items-center gap-1.5 whitespace-nowrap transition-colors"
                title="Abrir estudio de firma"
              >
                <PenTool className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Firmar</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('pdf2img')}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#191E18] bg-[#D4E865]/80 hover:bg-[#D4E865] flex items-center gap-1.5 whitespace-nowrap transition-colors"
                title="Generar solo imágenes en alta resolución (PNG, JPG, WebP hasta 400 DPI)"
              >
                <ImageDown className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Solo Imágenes HD</span>
              </button>
            </div>

            {/* Secondary Document Controls & Undo/Redo */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveModal('watermark')}
                className={`p-2 rounded-lg transition-colors ${
                  watermark.enabled || pageNumbers.enabled
                    ? 'bg-[#E9F0E2] text-[#385322]'
                    : 'text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA]'
                }`}
                title="Marca de agua y numeración"
                aria-label="Marca de agua y numeración"
              >
                <Stamp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('compress')}
                className="p-2 rounded-lg text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA] transition-colors"
                title="Comprimir y optimizar PDF"
                aria-label="Optimizar PDF"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>

              <div className="w-px h-5 bg-[#191E18]/10 mx-1" />

              <button
                type="button"
                onClick={handleUndo}
                disabled={!historyMeta.canUndo}
                className="p-2 rounded-lg text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA] disabled:opacity-30 transition-colors"
                title="Deshacer (Ctrl+Z)"
                aria-label="Deshacer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={!historyMeta.canRedo}
                className="p-2 rounded-lg text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA] disabled:opacity-30 transition-colors"
                title="Rehacer (Ctrl+Y)"
                aria-label="Rehacer"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 3-COLUMN STUDIO BODY */}
          <div className="flex flex-col lg:flex-row min-h-[620px]">
            <PagesSidebar
              pages={pages}
              currentPageIndex={currentPageIndex}
              onSelectPage={(idx) => {
                setCurrentPageIndex(idx);
                setSelectedElementId(null);
              }}
              onAddPage={handleAddPage}
              onRotatePage={handleRotatePage}
              onDuplicatePage={handleDuplicatePage}
              onDeletePage={handleDeletePage}
              onReorderPages={handleReorderPages}
            />

            <CanvasStage
              page={currentPage}
              pageIndex={currentPageIndex}
              totalPages={pages.length}
              zoom={zoom}
              activeTool={activeTool}
              selectedElementId={selectedElementId}
              watermark={watermark}
              pageNumbers={pageNumbers}
              defaultTextStyle={createDefaultTextStyle()}
              drawColor={drawColor}
              drawWidth={drawWidth}
              showGrid={showGrid}
              onToggleGrid={() => setShowGrid((v) => !v)}
              onSelectElement={(id) => {
                setSelectedElementId(id);
                if (id) setInspectorTab('properties');
              }}
              onUpdateElement={handleUpdateElement}
              onAddElement={handleAddElement}
              onAddStroke={handleAddStroke}
              onClearStrokes={handleClearStrokes}
              onChangeZoom={setZoom}
              onRotatePage={(delta) => handleRotatePage(currentPageIndex, delta)}
              onSetTool={setActiveTool}
            />

            <InspectorPanel
              activeTab={inspectorTab}
              onTabChange={setInspectorTab}
              page={currentPage}
              pageIndex={currentPageIndex}
              totalPages={pages.length}
              activeTool={activeTool}
              selectedElement={selectedElement}
              watermark={watermark}
              pageNumbers={pageNumbers}
              drawColor={drawColor}
              drawWidth={drawWidth}
              onChangeDrawColor={setDrawColor}
              onChangeDrawWidth={setDrawWidth}
              onUpdateElement={handleUpdateElement}
              onDeleteElement={handleDeleteElement}
              onDuplicateElement={handleDuplicateElement}
              onMoveElementLayer={handleMoveElementLayer}
              onInsertStamp={handleInsertStamp}
              onInsertOcrText={handleInsertOcrText}
              onOpenSignatureModal={() => setSignatureModalOpen(true)}
              onToast={pushToast}
            />
          </div>
        </div>
      </section>

      {/* VISUAL WALKTHROUGH & GRATUITO / FUNCIONAL / SEGURO */}
      <VisualGuideSection
        onStartEditing={() => scrollToId('estudio')}
        onOpenTemplates={() => setActiveModal('templates')}
        onOpenImageExport={() => setActiveModal('pdf2img')}
      />

      {/* DAILY TOOLS SECTION */}
      <DailyToolsSection onOpenTool={(tool) => setActiveModal(tool)} />

      {/* MINIMAL FOOTER WITH AI STUDIO RESTEVESH SIGNATURE */}
      <footer className="mt-auto bg-white/90 backdrop-blur-xs border-t border-[#191E18]/8 py-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#586357]">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="font-bold text-[#191E18]">
                Verda<span className="text-[#496B2E]">PDF</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>Gratuito, funcional y 100% seguro en tu navegador</span>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => setActiveModal('pdf2img')}
                className="hover:text-[#191E18] transition-colors"
              >
                Solo Imágenes HD
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('merge')}
                className="hover:text-[#191E18] transition-colors"
              >
                Unir PDFs
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('split')}
                className="hover:text-[#191E18] transition-colors"
              >
                Dividir
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('templates')}
                className="hover:text-[#191E18] transition-colors"
              >
                Plantillas
              </button>
              <button
                type="button"
                onClick={() => {
                  setInspectorTab('ocr');
                  scrollToId('estudio');
                }}
                className="hover:text-[#191E18] transition-colors"
              >
                OCR
              </button>
            </div>
          </div>

          {/* Bottom Minimal Signature Emblem */}
          <div className="pt-4 border-t border-[#191E18]/6 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#586357]/80">
            <span>Procesamiento 100% local · Sin subida de archivos a servidores</span>
            <div className="inline-flex items-center gap-1.5 text-[#191E18]/65">
              <svg
                className="w-3 h-3 text-[#496B2E]"
                viewBox="0 0 12 12"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M6 1C9.5 3.2 10.5 6.8 8.8 10.2C5.2 9.8 2.8 7.5 3.2 4.2C3.5 2.5 4.6 1.6 6 1Z" />
              </svg>
              <span className="font-semibold tracking-tight">Ai studio RestevesH</span>
            </div>
          </div>
        </div>
      </footer>
      </div>

      {/* MODALS */}
      <SignatureModal
        open={signatureModalOpen}
        onClose={() => setSignatureModalOpen(false)}
        onInsertSignature={handleInsertSignature}
      />

      <ToolModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        pages={pages}
        currentPageIndex={currentPageIndex}
        watermark={watermark}
        pageNumbers={pageNumbers}
        metadata={metadata}
        onSelectTemplate={handleSelectTemplate}
        onUpdateWatermark={setWatermark}
        onUpdatePageNumbers={setPageNumbers}
        onUpdateMetadata={setMetadata}
        onLoadPdfBytesInStudio={handleLoadPdfBytesInStudio}
        onToast={pushToast}
      />

      {/* TOAST NOTIFICATIONS */}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto px-4 py-3 rounded-xl shadow-lg text-xs font-medium flex items-center gap-2.5 border ${
              toast.type === 'error'
                ? 'bg-red-700 text-white border-red-800'
                : toast.type === 'info'
                ? 'bg-[#191E18] text-white border-[#191E18]'
                : 'bg-[#385322] text-white border-[#2E441C]'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : toast.type === 'info' ? (
              <Info className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="opacity-70 hover:opacity-100"
              aria-label="Cerrar aviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
