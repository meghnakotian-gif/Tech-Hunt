export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-800/90 bg-[#07090E]">
      <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-3 px-4 py-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div className="font-medium text-slate-200">
          Team Tech Hunt | Betathon 2026
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-400">
          <span>Fitness Track</span>
          <span aria-hidden="true">·</span>
          <span>Educational Use Only</span>
          <span aria-hidden="true">·</span>
          <a
            href="#disclaimer"
            className="text-slate-300 underline-offset-4 transition-colors hover:text-cyan-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm"
          >
            Read Disclaimer
          </a>
        </div>
      </div>
    </footer>
  );
}
