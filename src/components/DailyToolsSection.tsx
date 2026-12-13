import {
  ArrowRight,
  Combine,
  FileImage,
  FileSliders,
  Gauge,
  ImageDown,
  LayoutTemplate,
  Scissors,
  Stamp,
} from 'lucide-react';
import { ToolModalType } from '../types/pdf';

interface DailyToolsSectionProps {
  onOpenTool: (tool: Exclude<ToolModalType, null>) => void;
}

const TOOLS: Array<{
  id: Exclude<ToolModalType, null>;
  index: string;
  category: string;
  title: string;
  description: string;
  actionLabel: string;
  icon: typeof Combine;
}> = [
  {
    id: 'merge',
    index: '01',
    category: 'Organización',
    title: 'Unir múltiples PDFs',
    description:
      'Reúne contratos, anexos o reportes en un solo archivo, reordenando cada documento antes de combinarlo.',
    actionLabel: 'Unir archivos',
    icon: Combine,
  },
  {
    id: 'split',
    index: '02',
    category: 'Extracción',
    title: 'Dividir por páginas o rangos',
    description:
      'Extrae páginas específicas con selección visual o rangos como 1-3, 5 para crear documentos independientes.',
    actionLabel: 'Dividir PDF',
    icon: Scissors,
  },
  {
    id: 'img2pdf',
    index: '03',
    category: 'Conversión',
    title: 'Imágenes a PDF multipágina',
    description:
      'Convierte fotografías, recibos o láminas PNG, JPG y WebP en un PDF ajustado a tamaño A4 u original.',
    actionLabel: 'Convertir imágenes',
    icon: FileImage,
  },
  {
    id: 'watermark',
    index: '04',
    category: 'Protección',
    title: 'Marca de agua y numeración',
    description:
      'Aplica marcas diagonales simples o en mosaico y numera automáticamente el encabezado o pie de página.',
    actionLabel: 'Configurar marcas',
    icon: Stamp,
  },
  {
    id: 'pdf2img',
    index: '05',
    category: 'Alta Resolución',
    title: 'Generar solo imágenes HD',
    description:
      'Descarga páginas individuales o todo tu PDF únicamente como imágenes PNG, JPG o WebP hasta 400 DPI.',
    actionLabel: 'Generar imágenes HD',
    icon: ImageDown,
  },
  {
    id: 'compress',
    index: '06',
    category: 'Optimización',
    title: 'Comprimir y optimizar peso',
    description:
      'Reduce el tamaño del archivo para correo y web o exporta en máxima densidad para impresión editorial.',
    actionLabel: 'Optimizar PDF',
    icon: Gauge,
  },
  {
    id: 'metadata',
    index: '07',
    category: 'Propiedades',
    title: 'Editar metadatos del archivo',
    description:
      'Personaliza título, autor y asunto integrados dentro de las propiedades internas del PDF final.',
    actionLabel: 'Editar metadatos',
    icon: FileSliders,
  },
  {
    id: 'templates',
    index: '08',
    category: 'Creación',
    title: 'Plantillas listas para editar',
    description:
      'Arranca con cartas formales, facturas, currículums y actas de conformidad con retícula limpia.',
    actionLabel: 'Ver plantillas',
    icon: LayoutTemplate,
  },
];

export function DailyToolsSection({ onOpenTool }: DailyToolsSectionProps) {
  return (
    <section id="herramientas" className="py-16 lg:py-20 border-t border-[#191E18]/8">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <p className="text-xs font-medium text-[#496B2E]">
              Herramientas documentales · Procesamiento 100% local
            </p>
            <h2
              style={{ textWrap: 'balance' }}
              className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#191E18] leading-tight"
            >
              Utilidades esenciales para el trabajo diario con PDF
            </h2>
          </div>
          <p className="text-sm text-[#586357] max-w-md leading-relaxed">
            Cada herramienta ejecuta la conversión directamente en la memoria de tu navegador, sin subir tus archivos a servidores externos.
          </p>
        </div>

        {/* Clean 4-column Architectural Grid (Single Elevation, Hairline Dividers) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onOpenTool(tool.id)}
                className="group text-left bg-white/95 backdrop-blur-xs hover:bg-white border border-[#191E18]/10 hover:border-[#496B2E]/50 rounded-2xl p-6 transition-all flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono tabular-nums text-[#586357]">
                      {tool.index} · {tool.category}
                    </span>
                    <span className="w-9 h-9 rounded-lg bg-[#F6F7F3] group-hover:bg-[#E9F0E2] text-[#496B2E] flex items-center justify-center transition-colors">
                      <Icon className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-[#191E18] group-hover:text-[#385322] transition-colors">
                      {tool.title}
                    </h3>
                    <p className="text-xs text-[#586357] leading-relaxed">
                      {tool.description}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#191E18]/6 flex items-center justify-between text-xs font-semibold text-[#191E18] group-hover:text-[#496B2E] transition-colors">
                  <span>{tool.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
