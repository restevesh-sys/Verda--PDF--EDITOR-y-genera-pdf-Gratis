import React, { useEffect, useRef, useState } from 'react';
import {
  Eraser,
  Grid,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import {
  CanvasElement,
  PageData,
  PageNumberSettings,
  Stroke,
  TextStyle,
  ToolType,
  WatermarkSettings,
} from '../types/pdf';
import { getPageDisplayDimensions } from '../utils/pdfEngine';
import { uid } from '../utils/templates';

interface CanvasStageProps {
  page: PageData;
  pageIndex: number;
  totalPages: number;
  zoom: number;
  activeTool: ToolType;
  selectedElementId: string | null;
  watermark: WatermarkSettings;
  pageNumbers: PageNumberSettings;
  defaultTextStyle: TextStyle;
  drawColor: string;
  drawWidth: number;
  showGrid: boolean;
  onToggleGrid: () => void;
  onSelectElement: (id: string | null) => void;
  onUpdateElement: (id: string, patch: Partial<CanvasElement>, commitHistory?: boolean) => void;
  onAddElement: (el: CanvasElement) => void;
  onAddStroke: (stroke: Stroke) => void;
  onClearStrokes: () => void;
  onChangeZoom: (nextZoom: number) => void;
  onRotatePage: (delta: number) => void;
  onSetTool: (tool: ToolType) => void;
}

const TOOL_HINTS: Record<ToolType, string> = {
  select: 'Haz clic para seleccionar · Doble clic en texto para editar · Flechas para mover',
  text: 'Haz clic en la página para colocar un nuevo cuadro de texto',
  draw: 'Arrastra sobre la página para trazar o firmar a mano alzada',
  highlight: 'Arrastra sobre cualquier línea para resaltarla',
  whiteout: 'Haz clic en la página para cubrir texto o áreas con borrador blanco',
  rect: 'Haz clic en la página para insertar un rectángulo editable',
  ellipse: 'Haz clic en la página para insertar una elipse o círculo',
  line: 'Haz clic en la página para insertar una línea separadora',
};

export function CanvasStage({
  page,
  pageIndex,
  totalPages,
  zoom,
  activeTool,
  selectedElementId,
  watermark,
  pageNumbers,
  defaultTextStyle,
  drawColor,
  drawWidth,
  showGrid,
  onToggleGrid,
  onSelectElement,
  onUpdateElement,
  onAddElement,
  onAddStroke,
  onClearStrokes,
  onChangeZoom,
  onRotatePage,
  onSetTool,
}: CanvasStageProps) {
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [liveStroke, setLiveStroke] = useState<Stroke | null>(null);
  const isDrawingRef = useRef(false);
  const liveStrokeRef = useRef<Stroke | null>(null);

  const { width: displayW, height: displayH } = getPageDisplayDimensions(page);

  // Render PDF/Image background canvas
  useEffect(() => {
    const canvas = bgCanvasRef.current;
    if (!canvas) return;
    canvas.width = displayW;
    canvas.height = displayH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, displayW, displayH);

    if (page.bgImageDataUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.clearRect(0, 0, displayW, displayH);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, displayW, displayH);
        ctx.save();
        ctx.translate(displayW / 2, displayH / 2);
        ctx.rotate((page.rotation * Math.PI) / 180);
        ctx.drawImage(img, -page.width / 2, -page.height / 2, page.width, page.height);
        ctx.restore();
      };
      img.src = page.bgImageDataUrl;
    }
  }, [page.bgImageDataUrl, page.rotation, page.width, page.height, displayW, displayH]);

  // Render committed strokes + live stroke
  useEffect(() => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    canvas.width = displayW;
    canvas.height = displayH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, displayW, displayH);
    const allStrokes = liveStroke ? [...page.strokes, liveStroke] : page.strokes;

    for (const stroke of allStrokes) {
      if (stroke.points.length < 2) continue;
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
  }, [page.strokes, liveStroke, displayW, displayH]);

  const snap = (val: number) => (showGrid ? Math.round(val / 10) * 10 : Math.round(val));

  const getStageCoords = (clientX: number, clientY: number, el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / zoom,
      y: (clientY - rect.top) / zoom,
    };
  };

  // Freehand draw/highlight handlers
  const handleDrawPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeTool !== 'draw' && activeTool !== 'highlight') return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getStageCoords(e.clientX, e.clientY, e.currentTarget);
    const stroke: Stroke = {
      id: uid('st'),
      type: activeTool,
      color: activeTool === 'highlight' ? '#D4E865' : drawColor,
      width: activeTool === 'highlight' ? 18 : drawWidth,
      points: [pt],
    };
    isDrawingRef.current = true;
    liveStrokeRef.current = stroke;
    setLiveStroke(stroke);
  };

  const handleDrawPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !liveStrokeRef.current) return;
    e.preventDefault();
    const pt = getStageCoords(e.clientX, e.clientY, e.currentTarget);
    const updated: Stroke = {
      ...liveStrokeRef.current,
      points: [...liveStrokeRef.current.points, pt],
    };
    liveStrokeRef.current = updated;
    setLiveStroke(updated);
  };

  const handleDrawPointerUp = () => {
    if (!isDrawingRef.current || !liveStrokeRef.current) return;
    const finished = liveStrokeRef.current;
    isDrawingRef.current = false;
    liveStrokeRef.current = null;
    setLiveStroke(null);
    if (finished.points.length >= 2) {
      onAddStroke(finished);
    }
  };

  // Stage click to insert element based on active tool
  const handleStageMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    setEditingTextId(null);

    const { x: rawX, y: rawY } = getStageCoords(e.clientX, e.clientY, e.currentTarget);
    const x = snap(rawX);
    const y = snap(rawY);

    if (activeTool === 'text') {
      const newText: CanvasElement = {
        id: uid('txt'),
        type: 'text',
        x,
        y,
        content: 'Escribe aquí…',
        style: { ...defaultTextStyle },
      };
      onAddElement(newText);
      onSetTool('select');
      setEditingTextId(newText.id);
      return;
    }

    if (activeTool === 'whiteout') {
      const newWhiteout: CanvasElement = {
        id: uid('wo'),
        type: 'whiteout',
        x,
        y,
        w: 150,
        h: 34,
        bgColor: '#FFFFFF',
      };
      onAddElement(newWhiteout);
      onSetTool('select');
      return;
    }

    if (activeTool === 'rect' || activeTool === 'ellipse') {
      const newShape: CanvasElement = {
        id: uid('shp'),
        type: activeTool,
        x,
        y,
        w: 150,
        h: activeTool === 'ellipse' ? 110 : 88,
        style: {
          strokeColor: '#496B2E',
          fillColor: 'transparent',
          strokeWidth: 2,
          opacity: 1,
        },
      };
      onAddElement(newShape);
      onSetTool('select');
      return;
    }

    if (activeTool === 'line') {
      const newLine: CanvasElement = {
        id: uid('ln'),
        type: 'line',
        x,
        y,
        w: 220,
        h: 16,
        style: {
          strokeColor: '#191E18',
          fillColor: 'transparent',
          strokeWidth: 2,
          opacity: 1,
        },
      };
      onAddElement(newLine);
      onSetTool('select');
      return;
    }

    onSelectElement(null);
  };

  // Drag existing element
  const startDrag = (e: React.MouseEvent, el: CanvasElement) => {
    if (editingTextId === el.id) return;
    e.stopPropagation();
    onSelectElement(el.id);

    const startX = e.clientX;
    const startY = e.clientY;
    const origX = el.x;
    const origY = el.y;
    let moved = false;

    const onMove = (ev: MouseEvent) => {
      const dx = (ev.clientX - startX) / zoom;
      const dy = (ev.clientY - startY) / zoom;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) moved = true;
      onUpdateElement(el.id, { x: snap(origX + dx), y: snap(origY + dy) }, false);
    };

    const onUp = (ev: MouseEvent) => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (moved) {
        const dx = (ev.clientX - startX) / zoom;
        const dy = (ev.clientY - startY) / zoom;
        onUpdateElement(el.id, { x: snap(origX + dx), y: snap(origY + dy) }, true);
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Resize existing element (images, whiteouts, shapes, stamps)
  const startResize = (
    e: React.MouseEvent,
    el: Extract<CanvasElement, { w: number; h: number }>
  ) => {
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = el.w;
    const origH = el.h;

    const onMove = (ev: MouseEvent) => {
      const nextW = Math.max(24, snap(origW + (ev.clientX - startX) / zoom));
      const nextH = Math.max(12, snap(origH + (ev.clientY - startY) / zoom));
      onUpdateElement(el.id, { w: nextW, h: nextH }, false);
    };

    const onUp = (ev: MouseEvent) => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      const nextW = Math.max(24, snap(origW + (ev.clientX - startX) / zoom));
      const nextH = Math.max(12, snap(origH + (ev.clientY - startY) / zoom));
      onUpdateElement(el.id, { w: nextW, h: nextH }, true);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const isFreehandMode = activeTool === 'draw' || activeTool === 'highlight';

  return (
    <main className="flex-1 studio-desk-bg relative flex flex-col min-w-0 min-h-[580px] lg:max-h-[760px]">
      {/* Sub-bar: Page Controls & Zoom */}
      <div className="px-4 py-2.5 bg-white/90 backdrop-blur-sm border-b border-[#191E18]/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs text-[#586357] min-w-0">
          <span className="font-mono tabular-nums font-semibold text-[#191E18] whitespace-nowrap">
            Página {pageIndex + 1} / {totalPages}
          </span>
          <span aria-hidden="true" className="text-[#191E18]/20">
            ·
          </span>
          <span className="truncate hidden sm:inline">{TOOL_HINTS[activeTool]}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onRotatePage(-90)}
            className="p-1.5 rounded-md text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA] transition-colors"
            title="Rotar página 90° izquierda"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onRotatePage(90)}
            className="p-1.5 rounded-md text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA] transition-colors"
            title="Rotar página 90° derecha"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleGrid}
            className={`p-1.5 rounded-md transition-colors ${
              showGrid
                ? 'bg-[#E9F0E2] text-[#385322]'
                : 'text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA]'
            }`}
            title="Activar/Desactivar cuadrícula de ajuste (10px)"
          >
            <Grid className="w-3.5 h-3.5" />
          </button>

          {page.strokes.length > 0 && (
            <button
              type="button"
              onClick={onClearStrokes}
              className="px-2 py-1 rounded-md text-xs font-medium text-red-700 hover:bg-red-50 transition-colors flex items-center gap-1 whitespace-nowrap"
              title="Limpiar todos los trazos dibujados en esta página"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Limpiar trazos</span>
            </button>
          )}

          <div className="w-px h-4 bg-[#191E18]/12 mx-1" />

          <button
            type="button"
            onClick={() => onChangeZoom(Math.max(0.45, +(zoom - 0.15).toFixed(2)))}
            className="p-1.5 rounded-md text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA] transition-colors"
            aria-label="Alejar"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onChangeZoom(1)}
            className="px-1.5 py-0.5 text-xs font-mono tabular-nums font-medium text-[#191E18] hover:bg-[#EEF1EA] rounded min-w-[48px] text-center"
            title="Restablecer zoom a 100%"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => onChangeZoom(Math.min(2, +(zoom + 0.15).toFixed(2)))}
            className="p-1.5 rounded-md text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA] transition-colors"
            aria-label="Acercar"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Stage Area */}
      <div className="flex-1 overflow-auto p-6 sm:p-10 flex justify-center items-start">
        <div
          style={{
            width: Math.round(displayW * zoom),
            height: Math.round(displayH * zoom),
          }}
          className="relative shrink-0"
        >
          <div
            style={{
              width: displayW,
              height: displayH,
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
            }}
            className={`relative bg-white shadow-[0_14px_38px_-12px_rgba(25,30,24,0.22)] ring-1 ring-[#191E18]/10 overflow-hidden select-none ${
              isFreehandMode ? 'cursor-crosshair' : activeTool !== 'select' ? 'cursor-crosshair' : 'cursor-default'
            }`}
          >
            {/* 1. Background Canvas */}
            <canvas
              ref={bgCanvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />

            {/* Optional Snap Grid */}
            {showGrid && (
              <div className="absolute inset-0 pointer-events-none stage-snap-grid" />
            )}

            {/* 2. Freehand Drawing & Highlight Canvas */}
            <canvas
              ref={drawCanvasRef}
              onPointerDown={handleDrawPointerDown}
              onPointerMove={handleDrawPointerMove}
              onPointerUp={handleDrawPointerUp}
              onPointerCancel={handleDrawPointerUp}
              style={{
                touchAction: isFreehandMode ? 'none' : 'auto',
                pointerEvents: isFreehandMode ? 'auto' : 'none',
              }}
              className="absolute inset-0 w-full h-full z-20"
            />

            {/* 3. Watermark Live Layer */}
            {watermark.enabled && watermark.text.trim() && (
              <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
                {watermark.tiled ? (
                  <div className="w-full h-full grid grid-cols-2 grid-rows-3 place-items-center">
                    {Array.from({ length: 6 }).map((_, idx) => (
                      <span
                        key={idx}
                        style={{
                          transform: `rotate(${watermark.angle || -32}deg)`,
                          fontSize: `${watermark.size}px`,
                          color: watermark.color,
                          opacity: watermark.opacity,
                        }}
                        className="font-bold tracking-widest whitespace-nowrap"
                      >
                        {watermark.text}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <span
                      style={{
                        transform: `rotate(${watermark.angle || -32}deg)`,
                        fontSize: `${watermark.size}px`,
                        color: watermark.color,
                        opacity: watermark.opacity,
                      }}
                      className="font-bold tracking-widest whitespace-nowrap"
                    >
                      {watermark.text}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* 4. Page Numbers Live Layer */}
            {pageNumbers.enabled && (
              <div
                className={`absolute pointer-events-none z-10 text-[10.5px] font-mono tabular-nums text-[#586357] ${
                  pageNumbers.position === 'bottom-center'
                    ? 'bottom-4 inset-x-0 text-center'
                    : pageNumbers.position === 'bottom-right'
                    ? 'bottom-6 right-8'
                    : 'top-4 right-8'
                }`}
              >
                {pageNumbers.prefix}
                {pageIndex + 1} / {totalPages}
              </div>
            )}

            {/* 4b. Minimal Export Signature Watermark Preview */}
            <div
              aria-hidden="true"
              className="absolute bottom-2 right-3.5 pointer-events-none z-10 flex items-center gap-1 select-none"
            >
              <svg
                className="w-2 h-2 text-[#496B2E]/45 shrink-0"
                viewBox="0 0 12 12"
                fill="currentColor"
              >
                <path d="M6 1C9.5 3.2 10.5 6.8 8.8 10.2C5.2 9.8 2.8 7.5 3.2 4.2C3.5 2.5 4.6 1.6 6 1Z" />
              </svg>
              <span className="text-[8px] font-semibold tracking-tight text-[#191E18]/35">
                Ai studio RestevesH
              </span>
            </div>

            {/* 5. Interactive Elements Layer */}
            <div
              onMouseDown={handleStageMouseDown}
              style={{ pointerEvents: isFreehandMode ? 'none' : 'auto' }}
              className="absolute inset-0 z-10"
            >
              {page.elements.map((el) => {
                const isSelected = el.id === selectedElementId;

                if (el.type === 'text') {
                  const isEditing = editingTextId === el.id;
                  return (
                    <div
                      key={el.id}
                      onMouseDown={(e) => startDrag(e, el)}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onSelectElement(el.id);
                        setEditingTextId(el.id);
                      }}
                      style={{
                        left: el.x,
                        top: el.y,
                        fontFamily: el.style.fontFamily,
                        fontSize: el.style.fontSize,
                        fontWeight: el.style.bold ? 700 : 400,
                        fontStyle: el.style.italic ? 'italic' : 'normal',
                        textDecoration: el.style.underline ? 'underline' : 'none',
                        textAlign: el.style.align,
                        color: el.style.color,
                        backgroundColor:
                          el.style.bgColor && el.style.bgColor !== 'transparent'
                            ? el.style.bgColor
                            : undefined,
                        lineHeight: el.style.lineHeight || 1.4,
                        opacity: el.style.opacity ?? 1,
                      }}
                      className={`absolute min-w-[60px] px-2 py-1 rounded transition-shadow ${
                        isSelected
                          ? 'ring-1.5 ring-[#496B2E] shadow-sm'
                          : 'hover:ring-1 hover:ring-[#496B2E]/50'
                      } ${isEditing ? 'cursor-text bg-white/95 z-30' : 'cursor-move whitespace-pre-wrap'}`}
                    >
                      {isEditing ? (
                        <textarea
                          autoFocus
                          value={el.content}
                          onChange={(e) =>
                            onUpdateElement(el.id, { content: e.target.value }, false)
                          }
                          onBlur={() => {
                            setEditingTextId(null);
                            onUpdateElement(el.id, { content: el.content }, true);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setEditingTextId(null);
                              onUpdateElement(el.id, { content: el.content }, true);
                            }
                          }}
                          rows={Math.max(1, el.content.split('\n').length)}
                          cols={Math.max(
                            18,
                            ...el.content.split('\n').map((l) => l.length + 2)
                          )}
                          style={{
                            fontFamily: 'inherit',
                            fontSize: 'inherit',
                            fontWeight: 'inherit',
                            fontStyle: 'inherit',
                            textDecoration: 'inherit',
                            textAlign: 'inherit',
                            color: 'inherit',
                            lineHeight: 'inherit',
                          }}
                          className="bg-transparent outline-none resize-none block min-w-[140px]"
                        />
                      ) : (
                        el.content || 'Texto vacío'
                      )}
                    </div>
                  );
                }

                if (el.type === 'whiteout') {
                  return (
                    <div
                      key={el.id}
                      onMouseDown={(e) => startDrag(e, el)}
                      style={{
                        left: el.x,
                        top: el.y,
                        width: el.w,
                        height: el.h,
                        backgroundColor: el.bgColor || '#FFFFFF',
                      }}
                      className={`absolute cursor-move ${
                        isSelected
                          ? 'ring-1.5 ring-[#496B2E]'
                          : 'border border-dashed border-[#496B2E]/35'
                      }`}
                    >
                      {isSelected && (
                        <div
                          onMouseDown={(e) => startResize(e, el)}
                          className="absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-full bg-[#496B2E] border-2 border-white cursor-nwse-resize"
                        />
                      )}
                    </div>
                  );
                }

                if (el.type === 'rect' || el.type === 'ellipse' || el.type === 'line') {
                  return (
                    <div
                      key={el.id}
                      onMouseDown={(e) => startDrag(e, el)}
                      style={{
                        left: el.x,
                        top: el.y,
                        width: el.w,
                        height: el.h,
                        opacity: el.style.opacity,
                      }}
                      className={`absolute cursor-move ${
                        isSelected
                          ? 'ring-1 ring-[#496B2E] ring-offset-2'
                          : 'hover:ring-1 hover:ring-[#496B2E]/40'
                      }`}
                    >
                      {el.type === 'rect' && (
                        <div
                          className="w-full h-full"
                          style={{
                            backgroundColor:
                              el.style.fillColor === 'transparent'
                                ? 'transparent'
                                : el.style.fillColor,
                            border:
                              el.style.strokeWidth > 0 && el.style.strokeColor !== 'transparent'
                                ? `${el.style.strokeWidth}px solid ${el.style.strokeColor}`
                                : 'none',
                          }}
                        />
                      )}
                      {el.type === 'ellipse' && (
                        <div
                          className="w-full h-full rounded-full"
                          style={{
                            backgroundColor:
                              el.style.fillColor === 'transparent'
                                ? 'transparent'
                                : el.style.fillColor,
                            border:
                              el.style.strokeWidth > 0 && el.style.strokeColor !== 'transparent'
                                ? `${el.style.strokeWidth}px solid ${el.style.strokeColor}`
                                : 'none',
                          }}
                        />
                      )}
                      {el.type === 'line' && (
                        <div className="w-full h-full flex items-center">
                          <div
                            className="w-full rounded-full"
                            style={{
                              height: Math.max(1.5, el.style.strokeWidth),
                              backgroundColor: el.style.strokeColor,
                            }}
                          />
                        </div>
                      )}
                      {isSelected && (
                        <div
                          onMouseDown={(e) => startResize(e, el)}
                          className="absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-full bg-[#496B2E] border-2 border-white cursor-nwse-resize"
                        />
                      )}
                    </div>
                  );
                }

                if (el.type === 'stamp') {
                  return (
                    <div
                      key={el.id}
                      onMouseDown={(e) => startDrag(e, el)}
                      style={{
                        left: el.x,
                        top: el.y,
                        width: el.w,
                        height: el.h,
                        opacity: el.opacity ?? 0.85,
                      }}
                      className={`absolute cursor-move flex items-center justify-center ${
                        isSelected ? 'ring-1 ring-[#496B2E] ring-offset-2' : ''
                      }`}
                    >
                      <div
                        style={{
                          borderColor: el.color,
                          color: el.color,
                          transform: `rotate(${el.rotation || -8}deg)`,
                        }}
                        className="w-full h-full border-2 p-1 flex items-center justify-center"
                      >
                        <div
                          style={{ borderColor: el.color }}
                          className="w-full h-full border flex items-center justify-center font-bold tracking-wider text-sm"
                        >
                          {el.label}
                        </div>
                      </div>
                      {isSelected && (
                        <div
                          onMouseDown={(e) => startResize(e, el)}
                          className="absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-full bg-[#496B2E] border-2 border-white cursor-nwse-resize"
                        />
                      )}
                    </div>
                  );
                }

                if (el.type !== 'image') return null;

                // Image element
                return (
                  <div
                    key={el.id}
                    onMouseDown={(e) => startDrag(e, el)}
                    style={{
                      left: el.x,
                      top: el.y,
                      width: el.w,
                      height: el.h,
                      opacity: el.opacity ?? 1,
                    }}
                    className={`absolute cursor-move ${
                      isSelected
                        ? 'ring-1.5 ring-[#496B2E]'
                        : 'hover:ring-1 hover:ring-[#496B2E]/50'
                    }`}
                  >
                    <img
                      src={el.src}
                      alt={el.label || 'Imagen insertada'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain pointer-events-none"
                    />
                    {isSelected && (
                      <div
                        onMouseDown={(e) => startResize(e, el)}
                        className="absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-full bg-[#496B2E] border-2 border-white cursor-nwse-resize"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
