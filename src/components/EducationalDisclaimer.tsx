import { useState } from 'react';
import { Check, Info } from 'lucide-react';
import { EDUCATIONAL_DISCLAIMER } from '../data/scannerConfig';

export function EducationalDisclaimer() {
  const [acknowledged, setAcknowledged] = useState(false);

  return (
    <section
      id="disclaimer"
      aria-labelledby="disclaimer-heading"
      className="rounded-lg border border-slate-800 bg-[#0B0F19] px-5 py-5 sm:px-6"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="max-w-3xl">
          <div className="flex items-center gap-2 text-amber-300">
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h2
              id="disclaimer-heading"
              className="font-display text-base font-semibold tracking-wide text-slate-100"
            >
              {EDUCATIONAL_DISCLAIMER.heading}
            </h2>
          </div>

          <p className="mt-2.5 text-sm font-medium leading-relaxed text-slate-200">
            {EDUCATIONAL_DISCLAIMER.lead}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
            {EDUCATIONAL_DISCLAIMER.body}
          </p>
        </div>

        <div className="flex shrink-0 items-center pt-1">
          <button
            type="button"
            onClick={() => setAcknowledged((prev) => !prev)}
            aria-pressed={acknowledged}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-md border px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
              acknowledged
                ? 'border-cyan-400/50 bg-cyan-500/12 text-cyan-200'
                : 'border-slate-700 bg-[#07090E] text-slate-200 hover:border-slate-600 hover:bg-slate-800/60'
            }`}
          >
            {acknowledged && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
            <span>{acknowledged ? 'Notice Acknowledged' : 'Acknowledge Notice'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
