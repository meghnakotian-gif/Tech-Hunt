import { Pause, Play } from 'lucide-react';

interface HeaderProps {
  isScanning: boolean;
  onToggleScan: () => void;
}

export function Header({ isScanning, onToggleScan }: HeaderProps) {
  return (
    <header className="relative z-30 border-b border-slate-800/90 bg-[#07090E]/95 backdrop-blur-sm md:sticky md:top-0">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:h-16 sm:gap-8 sm:px-6 lg:px-8">
        <a
          href="#scanner"
          className="font-display max-w-[205px] truncate text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0 transition-colors hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm sm:max-w-none sm:text-lg"
        >
          BodyVerse Twin by Tech Hunt
        </a>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400"
        >
          <a
            href="#scanner"
            className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-slate-100 hover:underline hover:underline-offset-8 hover:decoration-cyan-400/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm"
          >
            Scanner
          </a>
          <a
            href="#what-if"
            className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-slate-100 hover:underline hover:underline-offset-8 hover:decoration-cyan-400/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm"
          >
            What if?
          </a>
          <a
            href="#ai-insights"
            className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-slate-100 hover:underline hover:underline-offset-8 hover:decoration-cyan-400/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm"
          >
            AI Insights
          </a>
          <a
            href="#daily-log"
            className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-slate-100 hover:underline hover:underline-offset-8 hover:decoration-cyan-400/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm"
          >
            Daily Log
          </a>
          <a
            href="#disclaimer"
            className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-slate-100 hover:underline hover:underline-offset-8 hover:decoration-cyan-400/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm"
          >
            Disclaimer
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onToggleScan}
            aria-pressed={isScanning}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#07090E] touch-manipulation cursor-pointer md:min-h-[40px]"
          >
            {isScanning ? (
              <Pause className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{isScanning ? 'Pause Scan' : 'Start Scan'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
