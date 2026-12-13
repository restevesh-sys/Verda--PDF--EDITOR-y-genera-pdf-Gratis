import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, Trash2, Type, Upload, X } from 'lucide-react';
import { SavedSignature } from '../types/pdf';
import { readFileAsDataUrl } from '../utils/pdfEngine';
import { uid } from '../utils/templates';

interface SignatureModalProps {
  open: boolean;
  onClose: () => void;
  onInsertSignature: (dataUrl: string, label: string) => void;
}

const STORAGE_KEY = 'verdapdf_saved_signatures_v1';
const INK_COLORS = [
  { label: 'Negro tinta', value: '#191E18' },
  { label: 'Azul pluma', value: '#1B3B6F' },
  { label: 'Verde bosque', value: '#385322' },
];

export function SignatureModal({
  open,
  onClose,
  onInsertSignature,
}: SignatureModalProps) {
  const [mode, setMode] = useState<'draw' | 'type' | 'upload'>('draw');
  const [inkColor, setInkColor] = useState('#191E18');
  const [strokeWidth, setStrokeWidth] = useState(2.8);
  const [typedName, setTypedName] = useState('Elena Mendoza');
  const [typedFont, setTypedFont] = useState<'cursive' | 'serif'>('cursive');
  const [savedSignatures, setSavedSignatures] = useState<SavedSignature[]>([]);
  const [hasDrawn, setHasDrawn] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setSavedSignatures(JSON.parse(raw));
    } catch {
      setSavedSignatures([]);
    }
  }, [open]);

  if (!open) return null;

  const persistSignatures = (next: SavedSignature[]) => {
    setSavedSignatures(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next.slice(0, 6)));
    } catch {
      // ignore storage quota
    }
  };

  const clearCanvas = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, c.width, c.height);
    setHasDrawn(false);
  };

  const getPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPtRef.current = getPt(e);
    setHasDrawn(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPtRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const pt = getPt(e);
    ctx.beginPath();
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPtRef.current = pt;
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
    lastPtRef.current = null;
  };

  const buildTypedSignatureDataUrl = (): string => {
    const c = document.createElement('canvas');
    c.width = 540;
    c.height = 170;
    const ctx = c.getContext('2d');
    if (!ctx) return '';
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = inkColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font =
      typedFont === 'cursive'
        ? '600 64px "Caveat", cursive'
        : 'italic 600 44px "Playfair Display", Georgia, serif';
    ctx.fillText(typedName.trim() || 'Firma', c.width / 2, c.height / 2);
    return c.toDataURL('image/png');
  };

  const handleConfirm = (saveForReuse: boolean) => {
    let dataUrl = '';
    let label = 'Firma';

    if (mode === 'draw') {
      if (!canvasRef.current || !hasDrawn) return;
      dataUrl = canvasRef.current.toDataURL('image/png');
      label = 'Firma manuscrita';
    } else if (mode === 'type') {
      if (!typedName.trim()) return;
      dataUrl = buildTypedSignatureDataUrl();
      label = typedName.trim();
    }

    if (!dataUrl) return;
    if (saveForReuse) {
      const next: SavedSignature[] = [
        { id: uid('sig'), label, dataUrl, createdAt: Date.now() },
        ...savedSignatures,
      ].slice(0, 6);
      persistSignatures(next);
    }
    onInsertSignature(dataUrl, label);
    onClose();
  };

  const handleUploadSig = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file);
    const next: SavedSignature[] = [
      { id: uid('sig'), label: file.name, dataUrl, createdAt: Date.now() },
      ...savedSignatures,
    ].slice(0, 6);
    persistSignatures(next);
    onInsertSignature(dataUrl, file.name);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#191E18]/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-xl w-full border border-[#191E18]/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#191E18]/8 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#191E18]">Estudio de Firma</h2>
            <p className="text-xs text-[#586357]">
              Crea una firma limpia y guárdala en tu navegador para reutilizarla.
            </p>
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

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#F6F7F3] rounded-lg">
            <button
              type="button"
              onClick={() => setMode('draw')}
              className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'draw'
                  ? 'bg-white text-[#191E18] shadow-xs'
                  : 'text-[#586357] hover:text-[#191E18]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Dibujar</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('type')}
              className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'type'
                  ? 'bg-white text-[#191E18] shadow-xs'
                  : 'text-[#586357] hover:text-[#191E18]'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>Escribir</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('upload')}
              className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'upload'
                  ? 'bg-white text-[#191E18] shadow-xs'
                  : 'text-[#586357] hover:text-[#191E18]'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Subir PNG</span>
            </button>
          </div>

          {/* Ink Color Picker */}
          {mode !== 'upload' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#586357]">Tinta:</span>
                {INK_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setInkColor(c.value)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                      inkColor === c.value
                        ? 'border-[#496B2E] bg-[#E9F0E2] text-[#191E18]'
                        : 'border-[#191E18]/12 text-[#586357] hover:bg-[#F6F7F3]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              {mode === 'draw' && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#586357]">Grosor</span>
                  <input
                    type="range"
                    min={1.5}
                    max={6}
                    step={0.5}
                    value={strokeWidth}
                    onChange={(e) => setStrokeWidth(Number(e.target.value))}
                    className="w-20 accent-[#496B2E]"
                  />
                </div>
              )}
            </div>
          )}

          {/* DRAW MODE */}
          {mode === 'draw' && (
            <div className="space-y-2">
              <div className="relative rounded-xl border border-[#191E18]/15 bg-[#F6F7F3] overflow-hidden">
                <canvas
                  ref={canvasRef}
                  width={560}
                  height={190}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  style={{ touchAction: 'none' }}
                  className="w-full h-44 cursor-crosshair block"
                />
                <div className="pointer-events-none absolute inset-x-8 bottom-7 border-b border-dashed border-[#191E18]/20" />
                {!hasDrawn && (
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-[#586357]">
                    Traza tu firma aquí con el ratón o pantalla táctil
                  </span>
                )}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={clearCanvas}
                  className="text-xs font-medium text-[#586357] hover:text-[#191E18] flex items-center gap-1"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Limpiar lienzo</span>
                </button>
              </div>
            </div>
          )}

          {/* TYPE MODE */}
          {mode === 'type' && (
            <div className="space-y-3">
              <input
                type="text"
                value={typedName}
                onChange={(e) => setTypedName(e.target.value)}
                placeholder="Tu nombre completo"
                className="w-full bg-[#F6F7F3] border border-[#191E18]/12 rounded-lg px-3.5 py-2.5 text-sm text-[#191E18] focus:border-[#496B2E] focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTypedFont('cursive')}
                  className={`p-4 rounded-xl border text-center transition-colors ${
                    typedFont === 'cursive'
                      ? 'border-[#496B2E] bg-[#E9F0E2]/50'
                      : 'border-[#191E18]/12 bg-[#F6F7F3]'
                  }`}
                >
                  <span
                    style={{ fontFamily: '"Caveat", cursive', color: inkColor }}
                    className="text-3xl block truncate"
                  >
                    {typedName || 'Firma'}
                  </span>
                  <span className="text-[11px] text-[#586357]">Manuscrita natural</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTypedFont('serif')}
                  className={`p-4 rounded-xl border text-center transition-colors ${
                    typedFont === 'serif'
                      ? 'border-[#496B2E] bg-[#E9F0E2]/50'
                      : 'border-[#191E18]/12 bg-[#F6F7F3]'
                  }`}
                >
                  <span
                    style={{ fontFamily: '"Playfair Display", serif', color: inkColor }}
                    className="text-2xl italic block truncate"
                  >
                    {typedName || 'Firma'}
                  </span>
                  <span className="text-[11px] text-[#586357]">Editorial cursiva</span>
                </button>
              </div>
            </div>
          )}

          {/* UPLOAD MODE */}
          {mode === 'upload' && (
            <label className="block border-2 border-dashed border-[#496B2E]/35 hover:border-[#496B2E] rounded-xl p-8 text-center cursor-pointer bg-[#F6F7F3] transition-colors">
              <Upload className="w-6 h-6 mx-auto text-[#496B2E] mb-2" />
              <p className="text-sm font-semibold text-[#191E18]">
                Selecciona una imagen de tu firma
              </p>
              <p className="text-xs text-[#586357] mt-1">
                Se recomienda PNG con fondo transparente
              </p>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadSig}
                className="hidden"
              />
            </label>
          )}

          {/* Saved Signatures */}
          {savedSignatures.length > 0 && (
            <div className="space-y-2 border-t border-[#191E18]/8 pt-4">
              <h3 className="text-xs font-semibold text-[#191E18]">
                Firmas guardadas en este navegador
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {savedSignatures.map((sig) => (
                  <div
                    key={sig.id}
                    className="group relative border border-[#191E18]/10 rounded-lg p-2 bg-[#F6F7F3] hover:border-[#496B2E] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onInsertSignature(sig.dataUrl, sig.label);
                        onClose();
                      }}
                      className="w-full h-12 flex items-center justify-center"
                    >
                      <img
                        src={sig.dataUrl}
                        alt={sig.label}
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full object-contain"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        persistSignatures(savedSignatures.filter((s) => s.id !== sig.id))
                      }
                      className="absolute top-1 right-1 p-1 rounded bg-white/90 text-[#586357] hover:text-red-700 opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Eliminar firma guardada"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {mode !== 'upload' && (
          <div className="px-6 py-4 bg-[#F6F7F3] border-t border-[#191E18]/8 flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-[#586357] hover:text-[#191E18]"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={mode === 'draw' ? !hasDrawn : !typedName.trim()}
              onClick={() => handleConfirm(true)}
              className="px-4 py-2 rounded-lg bg-[#496B2E] hover:bg-[#385322] disabled:opacity-45 text-white text-xs font-semibold transition-colors"
            >
              Guardar e insertar firma
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
