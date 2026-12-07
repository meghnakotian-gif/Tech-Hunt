import {
  ClipboardList,
  Scan,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { ComponentType } from 'react';

export type MobileTabId = 'scanner' | 'what-if' | 'ai-insights' | 'daily-log';

interface MobileBottomNavProps {
  activeTab: MobileTabId;
  isWhatIfActive: boolean;
  onSelectTab: (tab: MobileTabId) => void;
}

const MOBILE_TABS: {
  id: MobileTabId;
  label: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}[] = [
  { id: 'scanner', label: 'Scanner', icon: Scan },
  { id: 'what-if', label: 'What if?', icon: SlidersHorizontal },
  { id: 'ai-insights', label: 'AI Insights', icon: Sparkles },
  { id: 'daily-log', label: 'Daily Log', icon: ClipboardList },
];

export function MobileBottomNav({
  activeTab,
  isWhatIfActive,
  onSelectTab,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile sections"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800 bg-[#07090E]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid h-16 grid-cols-4 items-stretch">
        {MOBILE_TABS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          const showSimIndicator = id === 'what-if' && isWhatIfActive;

          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-[48px] min-w-[44px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium tracking-tight transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-400 touch-manipulation cursor-pointer ${
                isActive
                  ? 'text-cyan-300'
                  : 'text-slate-400 active:text-slate-200'
              }`}
            >
              {/* Top active accent bar */}
              <span
                aria-hidden="true"
                className={`absolute inset-x-4 top-0 h-0.5 rounded-full bg-cyan-400 transition-opacity duration-150 ${
                  isActive ? 'opacity-100' : 'opacity-0'
                }`}
              />

              <span className="relative flex items-center justify-center">
                <Icon className="h-5 w-5 shrink-0" aria-hidden={true} />
                {showSimIndicator && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-1.5 -top-0.5 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-[#07090E]"
                  />
                )}
              </span>

              <span className="whitespace-nowrap leading-none">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
