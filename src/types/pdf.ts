export type ToolType =
  | 'select'
  | 'text'
  | 'draw'
  | 'highlight'
  | 'whiteout'
  | 'rect'
  | 'ellipse'
  | 'line';

export type TextAlign = 'left' | 'center' | 'right';

export interface TextStyle {
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  align: TextAlign;
  color: string;
  bgColor: string; // 'transparent' or hex
  lineHeight: number;
  opacity: number;
}

export interface ShapeStyle {
  strokeColor: string;
  fillColor: string; // 'transparent' or hex
  strokeWidth: number;
  opacity: number;
}

export interface TextElement {
  id: string;
  type: 'text';
  x: number;
  y: number;
  w?: number;
  content: string;
  style: TextStyle;
}

export interface ImageElement {
  id: string;
  type: 'image';
  x: number;
  y: number;
  w: number;
  h: number;
  src: string;
  opacity: number;
  label?: string;
}

export interface WhiteoutElement {
  id: string;
  type: 'whiteout';
  x: number;
  y: number;
  w: number;
  h: number;
  bgColor: string;
}

export interface ShapeElement {
  id: string;
  type: 'rect' | 'ellipse' | 'line';
  x: number;
  y: number;
  w: number;
  h: number;
  style: ShapeStyle;
}

export interface StampElement {
  id: string;
  type: 'stamp';
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  color: string;
  rotation: number;
  opacity: number;
}

export type CanvasElement =
  | TextElement
  | ImageElement
  | WhiteoutElement
  | ShapeElement
  | StampElement;

export interface StrokePoint {
  x: number;
  y: number;
}

export interface Stroke {
  id: string;
  type: 'draw' | 'highlight';
  color: string;
  width: number;
  points: StrokePoint[];
}

export interface PageData {
  id: string;
  width: number;
  height: number;
  rotation: number; // 0 | 90 | 180 | 270
  bgImageDataUrl: string | null;
  nativeText?: string;
  elements: CanvasElement[];
  strokes: Stroke[];
}

export interface WatermarkSettings {
  enabled: boolean;
  text: string;
  opacity: number;
  size: number;
  color: string;
  angle: number;
  tiled: boolean;
}

export interface PageNumberSettings {
  enabled: boolean;
  prefix: string;
  position: 'bottom-center' | 'bottom-right' | 'top-right';
}

export interface DocumentMetadata {
  title: string;
  author: string;
  subject: string;
}

export interface SavedSignature {
  id: string;
  label: string;
  dataUrl: string;
  createdAt: number;
}

export type ToolModalType =
  | null
  | 'templates'
  | 'merge'
  | 'split'
  | 'img2pdf'
  | 'watermark'
  | 'pdf2img'
  | 'metadata'
  | 'compress';

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'info' | 'error';
}

export const PAGE_PRESETS = {
  a4: { label: 'A4 (210 × 297 mm)', width: 595, height: 842 },
  letter: { label: 'Carta (8.5 × 11 in)', width: 612, height: 792 },
  legal: { label: 'Oficio (8.5 × 14 in)', width: 612, height: 1008 },
} as const;

export type PagePresetKey = keyof typeof PAGE_PRESETS;

export const FONT_OPTIONS = [
  { label: 'Plus Jakarta Sans', value: '"Plus Jakarta Sans", sans-serif' },
  { label: 'Playfair Display', value: '"Playfair Display", serif' },
  { label: 'Lora', value: '"Lora", serif' },
  { label: 'DM Sans', value: '"DM Sans", sans-serif' },
  { label: 'Montserrat', value: '"Montserrat", sans-serif' },
  { label: 'JetBrains Mono', value: '"JetBrains Mono", monospace' },
  { label: 'Caveat (Manuscrita)', value: '"Caveat", cursive' },
  { label: 'Georgia', value: 'Georgia, serif' },
] as const;

export const STAMP_PRESETS = [
  { label: 'APROBADO', color: '#385322' },
  { label: 'CONFIDENCIAL', color: '#B42318' },
  { label: 'BORRADOR', color: '#6941C6' },
  { label: 'REVISADO', color: '#175CD3' },
  { label: 'URGENTE', color: '#B54708' },
] as const;
