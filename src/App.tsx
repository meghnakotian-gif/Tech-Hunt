import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalibrationSidebar } from './components/CalibrationSidebar';
import { DailyInputPanel } from './components/DailyInputPanel';
import { EducationalDisclaimer } from './components/EducationalDisclaimer';
import { FaceScanModal } from './components/FaceScanModal';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { MobileBottomNav, MobileTabId } from './components/MobileBottomNav';
import { ModuleOverview } from './components/ModuleOverview';
import { ScannerViewport } from './components/ScannerViewport';
import { SystemDetailDrawer } from './components/SystemDetailDrawer';
import { SystemScoresPanel } from './components/SystemScoresPanel';
import { TwinAdvisorPanel } from './components/TwinAdvisorPanel';
import { WeeklyEvolutionPanel } from './components/WeeklyEvolutionPanel';
import { WhatIfPanel } from './components/WhatIfPanel';
import {
  cloneDemoDays,
  DailyBiometricLog,
  DEMO_PROFILE,
} from './data/demoProfile';
import {
  applyWhatIfScenario,
  BodySystemId,
  computeScoreDeltas,
  computeWeeklyEvolution,
  createWhatIfFromDay,
  evaluateDailySystems,
  hasActiveWhatIfChanges,
  WhatIfOverrides,
} from './engine/systemScoringEngine';
import {
  clampSliceDepth,
  createInitialScannerState,
  resolveSliceRegion,
  ScannerState,
} from './engine/twinScannerEngine';
import { useCanHover } from './utils/useCanHover';
import { FaceScanResult } from './utils/faceScanTwinCompare';

export default function App() {
  const canHover = useCanHover();
  const [mobileTab, setMobileTab] = useState<MobileTabId>('scanner');
  const [scannerState, setScannerState] = useState<ScannerState>(() =>
    createInitialScannerState()
  );
  const [days, setDays] = useState<DailyBiometricLog[]>(() => cloneDemoDays());
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(0);
  const [selectedSystem, setSelectedSystem] = useState<BodySystemId | 'all'>('all');
  const [hoveredSystem, setHoveredSystem] = useState<BodySystemId | null>(null);
  const [whatIfOverrides, setWhatIfOverrides] = useState<WhatIfOverrides | null>(null);
  // In-memory Face Scan state only (photos are never stored; engine scores are never altered)
  const [faceScanOpen, setFaceScanOpen] = useState<boolean>(false);
  const [faceScanConsented, setFaceScanConsented] = useState<boolean>(false);
  const [faceScanResult, setFaceScanResult] = useState<FaceScanResult | null>(null);
  const sweepDirectionRef = useRef<1 | -1>(1);
  const hoverTimerRef = useRef<number | null>(null);

  // Debounce hover changes by 80ms on fine-pointer desktops; disabled on mobile/touch
  const handleHoverSystem = useCallback(
    (next: BodySystemId | null) => {
      if (!canHover) {
        return;
      }
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
      }
      hoverTimerRef.current = window.setTimeout(() => {
        hoverTimerRef.current = null;
        setHoveredSystem((prev) => (prev === next ? prev : next));
      }, 80);
    },
    [canHover]
  );

  useEffect(() => {
    if (!canHover) {
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
      setHoveredSystem(null);
    }
  }, [canHover]);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!scannerState.isScanning) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setScannerState((prev) => {
        let nextDepth = prev.sliceDepthPercent + sweepDirectionRef.current;
        if (nextDepth >= 96) {
          nextDepth = 96;
          sweepDirectionRef.current = -1;
        } else if (nextDepth <= 4) {
          nextDepth = 4;
          sweepDirectionRef.current = 1;
        }

        return {
          ...prev,
          sliceDepthPercent: nextDepth,
        };
      });
    }, 45);

    return () => window.clearInterval(intervalId);
  }, [scannerState.isScanning]);

  const sliceSummary = resolveSliceRegion(scannerState.sliceDepthPercent);
  const baselineDay = days[selectedDayIndex] ?? days[0];

  const activeOverrides = useMemo(
    () => whatIfOverrides ?? createWhatIfFromDay(baselineDay),
    [whatIfOverrides, baselineDay]
  );

  const isWhatIfActive = useMemo(
    () =>
      whatIfOverrides !== null &&
      hasActiveWhatIfChanges(baselineDay, whatIfOverrides),
    [whatIfOverrides, baselineDay]
  );

  const liveDay = useMemo(
    () =>
      isWhatIfActive
        ? applyWhatIfScenario(baselineDay, activeOverrides)
        : baselineDay,
    [isWhatIfActive, baselineDay, activeOverrides]
  );

  const baselineEvaluation = useMemo(
    () => evaluateDailySystems(baselineDay),
    [baselineDay]
  );

  const liveEvaluation = useMemo(
    () => (isWhatIfActive ? evaluateDailySystems(liveDay) : baselineEvaluation),
    [isWhatIfActive, liveDay, baselineEvaluation]
  );

  const scoreDeltas = useMemo(
    () => computeScoreDeltas(baselineEvaluation.scores, liveEvaluation.scores),
    [baselineEvaluation.scores, liveEvaluation.scores]
  );

  // Days array reflecting any live What-If preview for the selected day in the trend chart
  const liveDays = useMemo(
    () =>
      isWhatIfActive
        ? days.map((day, idx) => (idx === selectedDayIndex ? liveDay : day))
        : days,
    [isWhatIfActive, days, selectedDayIndex, liveDay]
  );

  const weeklyEvolution = useMemo(
    () => computeWeeklyEvolution(liveDays),
    [liveDays]
  );

  const handleSelectDay = (index: number) => {
    setSelectedDayIndex(index);
    setWhatIfOverrides(null);
  };

  const handleSelectMobileTab = (tab: MobileTabId) => {
    setMobileTab(tab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleInspectDayOnScanner = (index: number) => {
    handleSelectDay(index);
    setMobileTab('scanner');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleScan = () => {
    setScannerState((prev) => ({
      ...prev,
      isScanning: !prev.isScanning,
    }));
  };

  const handleChangeSliceDepth = (depth: number) => {
    setScannerState((prev) => ({
      ...prev,
      sliceDepthPercent: clampSliceDepth(depth),
      isScanning: false,
    }));
  };

  const handleResetScanner = () => {
    sweepDirectionRef.current = 1;
    setScannerState(createInitialScannerState());
    setSelectedSystem('all');
  };

  const handleUpdateDay = (index: number, updated: DailyBiometricLog) => {
    setDays((prev) => prev.map((day, idx) => (idx === index ? updated : day)));
    if (index === selectedDayIndex) {
      setWhatIfOverrides(null);
    }
  };

  const handleResetDay = (index: number) => {
    const baseline = DEMO_PROFILE.days[index];
    if (!baseline) {
      return;
    }
    setDays((prev) =>
      prev.map((day, idx) =>
        idx === index ? { ...baseline, meals: { ...baseline.meals } } : day
      )
    );
    if (index === selectedDayIndex) {
      setWhatIfOverrides(null);
    }
  };

  const handleApplyWhatIf = () => {
    if (!isWhatIfActive) {
      return;
    }
    setDays((prev) =>
      prev.map((day, idx) => (idx === selectedDayIndex ? liveDay : day))
    );
    setWhatIfOverrides(null);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#07090E] pb-20 text-slate-100 md:pb-0">
      <Header
        isScanning={scannerState.isScanning}
        onToggleScan={handleToggleScan}
      />

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 px-4 py-4 sm:gap-7 sm:px-6 sm:py-6 lg:px-8">
        {/* Clear First-Screen One-Sentence Intro (shown on Scanner tab on mobile, always on md+) */}
        <section
          aria-label="Application overview"
          className={`${
            mobileTab === 'scanner' ? 'flex' : 'hidden'
          } flex-col gap-1.5 border-b border-slate-800/80 pb-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6 sm:pb-5 md:flex`}
        >
          <p className="max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-base">
            BodyVerse Twin translates your daily sleep, nutrition, movement, screen time, and stress into a live interactive digital twin showing how everyday habits drive six physiological systems.
          </p>
          <div className="flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap shrink-0">
            <span>Betathon 2026</span>
            <span aria-hidden="true">·</span>
            <span>Fitness Track</span>
          </div>
        </section>

        {/* Scanner Tab View (mobile) / Primary Scanner Section (desktop) */}
        <div
          className={`${
            mobileTab === 'scanner' ? 'flex' : 'hidden'
          } flex-col gap-6 md:flex lg:flex-row lg:items-stretch`}
        >
          <CalibrationSidebar
            scores={liveEvaluation.scores}
            selectedSystem={selectedSystem}
            sliceDepthPercent={scannerState.sliceDepthPercent}
            sliceSummary={sliceSummary}
            canHover={canHover}
            onSelectSystem={setSelectedSystem}
            onHoverSystem={handleHoverSystem}
            onChangeSliceDepth={handleChangeSliceDepth}
            onReset={handleResetScanner}
          />

          <ScannerViewport
            days={days}
            selectedDayIndex={selectedDayIndex}
            selectedDay={liveDay}
            scores={liveEvaluation.scores}
            causalLinks={liveEvaluation.causalLinks}
            selectedSystem={selectedSystem}
            hoveredSystem={hoveredSystem}
            sliceDepthPercent={scannerState.sliceDepthPercent}
            sliceSummary={sliceSummary}
            isScanning={scannerState.isScanning}
            isWhatIfActive={isWhatIfActive}
            canHover={canHover}
            faceScanResult={faceScanResult}
            onSelectDay={handleSelectDay}
            onSelectSystem={setSelectedSystem}
            onHoverSystem={handleHoverSystem}
            onSelectSliceDepth={handleChangeSliceDepth}
            onOpenFaceScan={() => setFaceScanOpen(true)}
          />
        </div>

        {/* What if? Tab View (mobile) / Always Visible (desktop) */}
        <div className={`${mobileTab === 'what-if' ? 'block' : 'hidden'} md:block`}>
          <WhatIfPanel
            baselineDay={baselineDay}
            liveDay={liveDay}
            overrides={activeOverrides}
            isActive={isWhatIfActive}
            baselineScores={baselineEvaluation.scores}
            simulatedScores={liveEvaluation.scores}
            deltas={scoreDeltas}
            selectedSystem={selectedSystem}
            onChangeOverrides={setWhatIfOverrides}
            onReset={() => setWhatIfOverrides(null)}
            onApplyToDay={handleApplyWhatIf}
            onSelectSystem={setSelectedSystem}
          />
        </div>

        {/* AI Insights Tab View (mobile) / Always Visible (desktop) */}
        <div className={`${mobileTab === 'ai-insights' ? 'block' : 'hidden'} md:block`}>
          <TwinAdvisorPanel
            days={liveDays}
            selectedDayIndex={selectedDayIndex}
            selectedDay={liveDay}
            evaluation={liveEvaluation}
            isWhatIfActive={isWhatIfActive}
          />
        </div>

        {/* Daily Log Tab View (mobile) / Always Visible (desktop) */}
        <div
          className={`${
            mobileTab === 'daily-log' ? 'flex' : 'hidden'
          } flex-col gap-6 md:flex sm:gap-7`}
        >
          <div className="order-2 md:order-1">
            <WeeklyEvolutionPanel
              evolution={weeklyEvolution}
              selectedDayIndex={selectedDayIndex}
              selectedSystem={selectedSystem}
              canHover={canHover}
              onSelectDay={handleSelectDay}
              onInspectDayOnScanner={handleInspectDayOnScanner}
              onSelectSystem={setSelectedSystem}
            />
          </div>

          <div className="order-1 md:order-2">
            <DailyInputPanel
              days={days}
              selectedDayIndex={selectedDayIndex}
              onSelectDay={handleSelectDay}
              onUpdateDay={handleUpdateDay}
              onResetDay={handleResetDay}
            />
          </div>

          <div className="order-3">
            <SystemScoresPanel
              selectedDay={liveDay}
              evaluation={liveEvaluation}
              selectedSystem={selectedSystem}
              onSelectSystem={setSelectedSystem}
            />
          </div>
        </div>

        {/* Module Overview (desktop full page) */}
        <div className="hidden md:block">
          <ModuleOverview />
        </div>

        {/* Educational Disclaimer (Daily Log on mobile, always on desktop) */}
        <div className={`${mobileTab === 'daily-log' ? 'block' : 'hidden'} md:block`}>
          <EducationalDisclaimer />
        </div>
      </main>

      <Footer />

      <MobileBottomNav
        activeTab={mobileTab}
        isWhatIfActive={isWhatIfActive}
        onSelectTab={handleSelectMobileTab}
      />

      <SystemDetailDrawer
        system={selectedSystem === 'all' ? null : selectedSystem}
        days={liveDays}
        selectedDayIndex={selectedDayIndex}
        causalLinks={liveEvaluation.causalLinks}
        canHover={canHover}
        onClose={() => setSelectedSystem('all')}
        onSelectDay={handleSelectDay}
        onSelectSystem={setSelectedSystem}
      />

      <FaceScanModal
        isOpen={faceScanOpen}
        selectedDay={liveDay}
        hasConsented={faceScanConsented}
        savedResult={faceScanResult}
        onAcceptConsent={() => setFaceScanConsented(true)}
        onResultComplete={setFaceScanResult}
        onClearResult={() => setFaceScanResult(null)}
        onClose={() => setFaceScanOpen(false)}
      />
    </div>
  );
}
