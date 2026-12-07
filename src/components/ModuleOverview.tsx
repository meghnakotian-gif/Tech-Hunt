import { useState } from 'react';
import {
  WORKSPACE_MODULES,
  WorkspaceModuleDefinition,
} from '../data/scannerConfig';

export function ModuleOverview() {
  const [selectedId, setSelectedId] = useState<WorkspaceModuleDefinition['id']>('engine');
  const activeModule =
    WORKSPACE_MODULES.find((item) => item.id === selectedId) ?? WORKSPACE_MODULES[0];

  return (
    <section
      id="modules"
      aria-labelledby="modules-heading"
      className="rounded-lg border border-slate-800 bg-[#0B0F19]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800 px-5 py-4">
        <h2
          id="modules-heading"
          className="font-display text-lg font-semibold tracking-tight text-slate-100"
        >
          Workspace Architecture
        </h2>
        <span className="text-xs text-slate-400">
          Modular TypeScript layout · Select a directory to inspect
        </span>
      </div>

      <div
        className="grid grid-cols-1 divide-y divide-slate-800 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
        role="tablist"
        aria-label="Project source directories"
      >
        {WORKSPACE_MODULES.map((mod) => {
          const isSelected = mod.id === selectedId;
          return (
            <button
              key={mod.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedId(mod.id)}
              className={`flex flex-col items-start px-5 py-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-400 cursor-pointer ${
                isSelected
                  ? 'bg-cyan-500/10 text-slate-100'
                  : 'bg-transparent text-slate-300 hover:bg-slate-800/40'
              }`}
            >
              <span
                className={`font-mono text-xs ${
                  isSelected ? 'text-cyan-300' : 'text-slate-400'
                }`}
              >
                {mod.directory}
              </span>
              <span className="mt-1.5 text-sm font-semibold text-slate-100">
                {mod.title}
              </span>
              <span className="mt-1 text-xs leading-relaxed text-slate-400">
                {mod.role}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col justify-between gap-2 border-t border-slate-800 px-5 py-4 sm:flex-row sm:items-center">
        <div className="text-xs text-slate-300">
          <span className="font-mono text-cyan-300">{activeModule.directory}</span>
          <span className="mx-2 text-slate-600" aria-hidden="true">
            ·
          </span>
          <span>{activeModule.integrationNote}</span>
        </div>
      </div>
    </section>
  );
}
