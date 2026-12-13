import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImageDown,
  Lock,
  Play,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';

interface VisualGuideSectionProps {
  onStartEditing: () => void;
  onOpenTemplates: () => void;
  onOpenImageExport: () => void;
}

interface GuideStep {
  number: string;
  title: string;
  summary: string;
  detail: string;
  tip: string;
}

const STEPS: GuideStep[] = [
  {
    number: '01',
    title: 'Abre un archivo o elige plantilla',
    summary: 'Arrastra cualquier PDF o imagen al recuadro superior, o inicia con una carta, factura o currículum.',
    detail:
      'Tus documentos se leen al instante dentro de la memoria de tu navegador. También puedes combinar varios archivos antes de empezar.',
    tip: 'Soporta PDF multipágina, PNG, JPG y WebP.',
  },
  {
    number: '02',
    title: 'Edita, firma y agrega capas',
    summary: 'Inserta textos con tipografías editoriales, dibuja, resalta, usa borrador blanco, formas o tu firma.',
    detail:
      'Haz doble clic sobre cualquier bloque de texto para escribir. Ajusta color, relleno, capas y opacidad desde el panel derecho.',
    tip: 'Usa las flechas del teclado para alinear al píxel y Ctrl+Z para deshacer.',
  },
  {
    number: '03',
    title: 'Extrae texto nativo o escanea OCR',
    summary: 'Cambia a la pestaña "OCR y Texto" para copiar texto digital o reconocer documentos escaneados.',
    detail:
      'El motor OCR funciona en español, inglés, portugués y francés sin enviar tus imágenes a ningún servidor externo.',
    tip: 'Con un clic puedes insertar el texto reconocido directamente en la hoja.',
  },
  {
    number: '04',
    title: 'Exporta en PDF o Solo Imágenes HD',
    summary: 'Descarga tu PDF listo para imprimir, optimízalo para correo o genera solo imágenes en 300–400 DPI.',
    detail:
      'Elige PNG sin pérdida, JPG o WebP de alta definición para una página o todo el documento con vista previa en vivo.',
    tip: 'Incluye la firma minimalista Ai studio RestevesH de forma discreta al exportar.',
  },
];

function StepIllustration({ stepIndex }: { stepIndex: number }) {
  if (stepIndex === 0) {
    return (
      <div className="h-32 rounded-xl bg-[#F6F7F3] border border-[#191E18]/8 p-3.5 flex items-center justify-center">
        <div className="w-full h-full border-2 border-dashed border-[#496B2E]/45 rounded-lg bg-white/80 flex flex-col items-center justify-center gap-1.5">
          <div className="w-8 h-9 rounded border border-[#496B2E]/40 bg-[#E9F0E2] flex flex-col justify-center gap-1 px-1.5">
            <div className="h-1 w-full bg-[#496B2E]/70 rounded-xs" />
            <div className="h-1 w-3/4 bg-[#496B2E]/40 rounded-xs" />
            <div className="h-1 w-4/5 bg-[#496B2E]/40 rounded-xs" />
          </div>
          <span className="text-[10px] font-semibold text-[#385322]">
            PDF · PNG · JPG · Plantillas
          </span>
        </div>
      </div>
    );
  }
  if (stepIndex === 1) {
    return (
      <div className="h-32 rounded-xl bg-[#F6F7F3] border border-[#191E18]/8 p-3.5 flex items-center justify-center">
        <div className="w-full h-full rounded-lg bg-white border border-[#191E18]/10 p-2.5 flex flex-col justify-between relative">
          <div className="flex items-center gap-1.5">
            <span className="px-1.5 py-0.5 rounded bg-[#496B2E] text-white text-[9px] font-semibold">
              T
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[#E9F0E2] text-[#385322] text-[9px] font-semibold">
              Firma
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[#F6F7F3] text-[#586357] text-[9px] font-semibold">
              Formas
            </span>
          </div>
          <div className="space-y-1">
            <div className="h-1.5 w-3/4 bg-[#191E18]/75 rounded-xs" />
            <div className="h-1.5 w-1/2 bg-[#D4E865] rounded-xs" />
          </div>
          <div className="flex items-center justify-between">
            <span
              style={{ fontFamily: '"Caveat", cursive' }}
              className="text-base text-[#1B3B6F] leading-none"
            >
              Tu Firma
            </span>
            <span className="text-[8px] font-bold tracking-wider text-[#385322] border border-[#385322]/50 px-1.5 py-0.5">
              APROBADO
            </span>
          </div>
        </div>
      </div>
    );
  }
  if (stepIndex === 2) {
    return (
      <div className="h-32 rounded-xl bg-[#F6F7F3] border border-[#191E18]/8 p-3.5 flex items-center gap-2.5">
        <div className="w-1/2 h-full rounded-lg bg-white border border-[#191E18]/10 p-2 flex flex-col justify-between relative overflow-hidden">
          <div className="space-y-1.5">
            <div className="h-1 w-4/5 bg-[#191E18]/25 rounded-xs" />
            <div className="h-1 w-full bg-[#191E18]/20 rounded-xs" />
            <div className="h-1 w-2/3 bg-[#191E18]/20 rounded-xs" />
          </div>
          <div className="h-0.5 w-full bg-[#496B2E]" />
          <span className="text-[9px] font-mono text-[#496B2E] font-semibold">OCR SPA/ENG</span>
        </div>
        <div className="w-1/2 h-full rounded-lg bg-[#E9F0E2]/70 border border-[#496B2E]/25 p-2 flex flex-col justify-between">
          <span className="text-[9px] font-semibold text-[#385322]">Texto editable</span>
          <div className="space-y-1">
            <div className="h-1 w-full bg-[#385322]/55 rounded-xs" />
            <div className="h-1 w-5/6 bg-[#385322]/40 rounded-xs" />
            <div className="h-1 w-2/3 bg-[#385322]/40 rounded-xs" />
          </div>
          <span className="text-[8px] font-semibold text-[#191E18]">Copiar · .TXT · Insertar</span>
        </div>
      </div>
    );
  }
  return (
    <div className="h-32 rounded-xl bg-[#F6F7F3] border border-[#191E18]/8 p-3.5 flex flex-col justify-between">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-mono font-semibold text-[#385322]">
          300 – 400 DPI HD
        </span>
        <span className="text-[9px] font-mono text-[#586357]">PNG · JPG · WebP · PDF</span>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {['PNG HD', 'JPG HD', 'PDF'].map((fmt, i) => (
          <div
            key={fmt}
            className={`py-2 rounded-md text-center text-[10px] font-bold border ${
              i === 0
                ? 'bg-[#D4E865] text-[#191E18] border-[#496B2E]/30'
                : 'bg-white text-[#191E18] border-[#191E18]/10'
            }`}
          >
            {fmt}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between text-[9px] text-[#586357]">
        <span>Descarga directa</span>
        <span className="font-semibold text-[#496B2E]">Ai studio RestevesH</span>
      </div>
    </div>
  );
}

export function VisualGuideSection({
  onStartEditing,
  onOpenTemplates,
  onOpenImageExport,
}: VisualGuideSectionProps) {
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  const pillars = [
    {
      icon: Sparkles,
      title: '100% Gratuito',
      subtitle: 'Sin cuentas ni planes ocultos',
      description:
        'Todas las funciones —editor, firmas, OCR, plantillas y exportación en alta resolución— están abiertas sin registros ni muros de pago.',
    },
    {
      icon: Wrench,
      title: 'Realmente Funcional',
      subtitle: 'Suite completa en un clic',
      description:
        'Combina, divide, comprime, edita tipografías, agrega sellos, reconoce texto y genera solo imágenes HD con resultados reales listos para compartir.',
    },
    {
      icon: Lock,
      title: 'Seguro y Privado',
      subtitle: 'Procesamiento local en tu equipo',
      description:
        'Tus PDFs e imágenes nunca se suben a servidores ni a bases de datos externas. Todo ocurre de forma privada dentro de tu navegador.',
    },
  ];

  return (
    <section id="como-funciona" className="py-14 lg:py-18 border-t border-[#191E18]/8">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* 3 Core Pillars: Gratuito, Funcional y Seguro */}
        <div className="bg-white/95 backdrop-blur-xs rounded-2xl border border-[#191E18]/10 overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#191E18]/8">
            {pillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div key={pillar.title} className="p-6 sm:p-7 space-y-2.5">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-lg bg-[#E9F0E2] text-[#385322] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-[#191E18] leading-tight">
                        {pillar.title}
                      </h3>
                      <p className="text-xs text-[#496B2E] font-medium">{pillar.subtitle}</p>
                    </div>
                  </div>
                  <p className="text-xs sm:text-[13px] text-[#586357] leading-relaxed">
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Visual Walkthrough Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-[#496B2E]">
              Recorrido visual · Guía paso a paso
            </p>
            <h2
              style={{ textWrap: 'balance' }}
              className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#191E18] leading-tight"
            >
              Cómo usar VerdaPDF en cuatro pasos sencillos
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setTourStep(0);
                setTourOpen(true);
              }}
              className="px-4 py-2.5 rounded-lg bg-[#D4E865] hover:bg-[#C5DB52] text-[#191E18] text-xs font-semibold transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Iniciar recorrido guiado</span>
            </button>
            <button
              type="button"
              onClick={onOpenImageExport}
              className="px-4 py-2.5 rounded-lg bg-white hover:bg-[#FAFBF8] border border-[#191E18]/12 text-[#191E18] text-xs font-semibold transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <ImageDown className="w-3.5 h-3.5 text-[#496B2E]" />
              <span>Generar solo imágenes HD</span>
            </button>
          </div>
        </div>

        {/* 4-Step Visual Walkthrough Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STEPS.map((step, idx) => (
            <div
              key={step.number}
              className="bg-white/95 backdrop-blur-xs rounded-2xl border border-[#191E18]/10 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono tabular-nums font-semibold text-[#496B2E]">
                    Paso {step.number}
                  </span>
                  <span className="text-[#586357] font-mono tabular-nums">{idx + 1}/4</span>
                </div>

                <StepIllustration stepIndex={idx} />

                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-[#191E18] leading-snug">
                    {step.title}
                  </h3>
                  <p className="text-xs text-[#586357] leading-relaxed">{step.summary}</p>
                </div>
              </div>

              <div className="pt-3 border-t border-[#191E18]/8 text-[11px] text-[#385322] font-medium flex items-start gap-1.5">
                <Check className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#496B2E]" />
                <span>{step.tip}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Step-by-Step Walkthrough Modal */}
      {tourOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#191E18]/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTourOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full border border-[#191E18]/10 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#191E18]/8 flex items-center justify-between">
              <div className="text-xs font-mono tabular-nums font-semibold text-[#496B2E]">
                Recorrido interactivo · Paso {STEPS[tourStep].number} de 04
              </div>
              <button
                type="button"
                onClick={() => setTourOpen(false)}
                className="p-1.5 rounded-lg text-[#586357] hover:text-[#191E18] hover:bg-[#F6F7F3]"
                aria-label="Cerrar recorrido"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <StepIllustration stepIndex={tourStep} />

              <div className="space-y-2">
                <h3 className="font-serif text-2xl font-semibold text-[#191E18]">
                  {STEPS[tourStep].title}
                </h3>
                <p className="text-sm text-[#586357] leading-relaxed">
                  {STEPS[tourStep].summary}
                </p>
                <p className="text-xs text-[#586357] leading-relaxed bg-[#F6F7F3] p-3.5 rounded-xl border border-[#191E18]/8">
                  {STEPS[tourStep].detail}
                </p>
              </div>

              {/* Progress Bars */}
              <div className="grid grid-cols-4 gap-1.5">
                {STEPS.map((s, i) => (
                  <button
                    key={s.number}
                    type="button"
                    onClick={() => setTourStep(i)}
                    aria-label={`Ir al paso ${i + 1}`}
                    className={`h-1.5 rounded-full transition-colors ${
                      i <= tourStep ? 'bg-[#496B2E]' : 'bg-[#191E18]/12'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="px-6 py-4 bg-[#F6F7F3] border-t border-[#191E18]/8 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={tourStep === 0}
                onClick={() => setTourStep((s) => Math.max(0, s - 1))}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-[#586357] hover:text-[#191E18] disabled:opacity-35 flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Anterior</span>
              </button>

              {tourStep < STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setTourStep((s) => Math.min(STEPS.length - 1, s + 1))}
                  className="px-4 py-2 rounded-lg bg-[#496B2E] hover:bg-[#385322] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <span>Siguiente</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTourOpen(false);
                      onOpenTemplates();
                    }}
                    className="px-3.5 py-2 rounded-lg border border-[#191E18]/15 bg-white hover:bg-[#FAFBF8] text-[#191E18] text-xs font-semibold"
                  >
                    Ver plantillas
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTourOpen(false);
                      onStartEditing();
                    }}
                    className="px-4 py-2 rounded-lg bg-[#496B2E] hover:bg-[#385322] text-white text-xs font-semibold"
                  >
                    Ir al Estudio
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
