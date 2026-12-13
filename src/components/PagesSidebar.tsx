import React, { useState } from 'react';
import {
  Copy,
  GripVertical,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { PAGE_PRESETS, PageData, PagePresetKey } from '../types/pdf';

interface PagesSidebarProps {
  pages: PageData[];
  currentPageIndex: number;
  onSelectPage: (index: number) => void;
  onAddPage: (preset: PagePresetKey) => void;
  onRotatePage: (index: number, delta: number) => void;
  onDuplicatePage: (index: number) => void;
  onDeletePage: (index: number) => void;
  onReorderPages: (fromIndex: number, toIndex: number) => void;
}

export function PagesSidebar({
  pages,
  currentPageIndex,
  onSelectPage,
  onAddPage,
  onRotatePage,
  onDuplicatePage,
  onDeletePage,
  onReorderPages,
}: PagesSidebarProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [preset, setPreset] = useState<PagePresetKey>('a4');

  const handleDragStart = (e: React.DragEvent, idx: number) => {
    setDragIndex(idx);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(idx));
  };

  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== idx) setDragOverIndex(idx);
  };

  const handleDrop = (e: React.DragEvent, toIdx: number) => {
    e.preventDefault();
    if (dragIndex !== null && dragIndex !== toIdx) {
      onReorderPages(dragIndex, toIdx);
    }
    setDragIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDragIndex(null);
    setDragOverIndex(null);
  };

  return (
    <aside className="lg:w-56 xl:w-60 shrink-0 bg-[#F6F7F3] border-b lg:border-b-0 lg:border-r border-[#191E18]/10 flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#191E18]/8 flex items-center justify-between gap-2">
        <div className="text-xs font-semibold text-[#191E18] flex items-center gap-1.5">
          <span>Páginas</span>
          <span className="text-[#586357] font-mono tabular-nums">· {pages.length}</span>
        </div>
        <button
          type="button"
          onClick={() => onAddPage(preset)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#496B2E] hover:text-[#385322] hover:bg-[#E9F0E2] px-2 py-1 rounded-md transition-colors whitespace-nowrap"
          title="Añadir página en blanco"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Añadir</span>
        </button>
      </div>

      {/* Page Size Selector */}
      <div className="px-4 py-2 border-b border-[#191E18]/6 flex items-center justify-between gap-2">
        <label htmlFor="newPagePreset" className="text-[11px] text-[#586357] shrink-0">
          Formato
        </label>
        <select
          id="newPagePreset"
          value={preset}
          onChange={(e) => setPreset(e.target.value as PagePresetKey)}
          className="text-[11px] font-medium bg-white border border-[#191E18]/12 rounded-md px-2 py-1 text-[#191E18] focus:border-[#496B2E] focus:outline-none"
        >
          {Object.entries(PAGE_PRESETS).map(([key, info]) => (
            <option key={key} value={key}>
              {info.label}
            </option>
          ))}
        </select>
      </div>

      {/* Scrollable Thumbnails */}
      <div className="p-3 flex lg:flex-col gap-3 overflow-x-auto lg:overflow-y-auto lg:max-h-[680px] flex-1">
        {pages.map((pg, idx) => {
          const isActive = idx === currentPageIndex;
          const isDropTarget = dragOverIndex === idx && dragIndex !== idx;

          return (
            <div
              key={pg.id}
              draggable
              onDragStart={(e) => handleDragStart(e, idx)}
              onDragOver={(e) => handleDragOver(e, idx)}
              onDrop={(e) => handleDrop(e, idx)}
              onDragEnd={handleDragEnd}
              onClick={() => onSelectPage(idx)}
              className={`shrink-0 w-36 lg:w-full rounded-xl p-2 border transition-all select-none cursor-pointer ${
                isActive
                  ? 'bg-white border-[#496B2E] ring-2 ring-[#496B2E]/15'
                  : 'bg-white/75 border-[#191E18]/10 hover:bg-white hover:border-[#191E18]/20'
              } ${isDropTarget ? 'border-dashed border-[#496B2E] bg-[#E9F0E2]/40' : ''}`}
            >
              {/* Preview Frame */}
              <div className="relative aspect-[3/4] bg-[#F6F7F3] rounded-lg overflow-hidden border border-[#191E18]/8 flex items-center justify-center mb-2">
                {pg.bgImageDataUrl ? (
                  <img
                    src={pg.bgImageDataUrl}
                    alt={`Miniatura página ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain transition-transform"
                    style={{ transform: `rotate(${pg.rotation}deg)` }}
                  />
                ) : (
                  <div className="w-full h-full bg-white p-2.5 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="h-1.5 w-3/5 bg-[#496B2E]/35 rounded-sm" />
                      <div className="h-1 w-4/5 bg-[#191E18]/12 rounded-sm" />
                      <div className="h-1 w-2/3 bg-[#191E18]/10 rounded-sm" />
                    </div>
                    <div className="text-[10px] font-mono tabular-nums text-[#586357] text-center">
                      {pg.elements.length} {pg.elements.length === 1 ? 'capa' : 'capas'}
                    </div>
                  </div>
                )}

                <span className="absolute top-1.5 left-1.5 bg-[#191E18]/80 text-white text-[10px] font-mono tabular-nums font-semibold px-1.5 py-0.5 rounded">
                  {idx + 1}
                </span>

                <span
                  className="absolute top-1.5 right-1.5 text-[#586357]/70 hover:text-[#191E18] cursor-grab active:cursor-grabbing bg-white/80 rounded p-0.5"
                  title="Arrastra para reordenar"
                >
                  <GripVertical className="w-3 h-3" />
                </span>
              </div>

              {/* Action Row */}
              <div
                className="flex items-center justify-between gap-0.5"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => onRotatePage(idx, -90)}
                    className="p-1.5 rounded-md text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA] transition-colors"
                    title="Rotar 90° izquierda"
                    aria-label="Rotar página a la izquierda"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRotatePage(idx, 90)}
                    className="p-1.5 rounded-md text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA] transition-colors"
                    title="Rotar 90° derecha"
                    aria-label="Rotar página a la derecha"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicatePage(idx)}
                    className="p-1.5 rounded-md text-[#586357] hover:text-[#191E18] hover:bg-[#EEF1EA] transition-colors"
                    title="Duplicar página"
                    aria-label="Duplicar página"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onDeletePage(idx)}
                  disabled={pages.length <= 1}
                  className="p-1.5 rounded-md text-[#586357] hover:text-red-700 hover:bg-red-50 disabled:opacity-35 transition-colors"
                  title="Eliminar página"
                  aria-label="Eliminar página"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
