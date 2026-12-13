import { Download, Loader2 } from 'lucide-react';

interface TopBarProps {
  onNavigateStudio: () => void;
  onNavigateGuide: () => void;
  onNavigateTools: () => void;
  onFocusOcr: () => void;
  onExportPdf: () => void;
  isExporting: boolean;
}

export function TopBar({
  onNavigateStudio,
  onNavigateGuide,
  onNavigateTools,
  onFocusOcr,
  onExportPdf,
  isExporting,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 bg-[#F6F7F3]/85 backdrop-blur-md border-b border-[#191E18]/10">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#estudio"
          onClick={(e) => {
            e.preventDefault();
            onNavigateStudio();
          }}
          className="flex items-center gap-2.5 text-[#191E18] whitespace-nowrap shrink-0 group"
        >
          <span className="w-8 h-8 rounded-lg bg-[#496B2E] text-white flex items-center justify-center transition-colors group-hover:bg-[#385322]">
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
              <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
            </svg>
          </span>
          <span className="text-lg font-bold tracking-tight">
            Verda<span className="text-[#496B2E]">PDF</span>
          </span>
        </a>

        {/* Zone 2: Clean single-line text navigation */}
        <nav
          aria-label="Navegación principal"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#586357]"
        >
          <button
            type="button"
            onClick={onNavigateStudio}
            className="hover:text-[#191E18] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-[#496B2E]"
          >
            Estudio
          </button>
          <button
            type="button"
            onClick={onNavigateGuide}
            className="hover:text-[#191E18] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-[#496B2E]"
          >
            Cómo funciona
          </button>
          <button
            type="button"
            onClick={onNavigateTools}
            className="hover:text-[#191E18] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-[#496B2E]"
          >
            Herramientas
          </button>
          <button
            type="button"
            onClick={onFocusOcr}
            className="hover:text-[#191E18] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-[#496B2E]"
          >
            OCR
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            disabled={isExporting}
            onClick={onExportPdf}
            className="bg-[#496B2E] hover:bg-[#385322] disabled:opacity-60 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Exportando…</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Exportar PDF</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
