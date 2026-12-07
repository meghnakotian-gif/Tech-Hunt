import { useEffect, useRef, useState } from 'react';
import { CalibrationSidebar } from './components/CalibrationSidebar';
import { DailyInputPanel } from './components/DailyInputPanel';
import { EducationalDisclaimer } from './components/EducationalDisclaimer';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { ModuleOverview } from './components/ModuleOverview';
import { ScannerViewport } from './components/ScannerViewport';
import { SystemDetailDrawer } from './components/SystemDetailDrawer';
import { SystemScoresPanel } from './components/SystemScoresPanel';
import {
  cloneDemoDays,
  DailyBiometricLog,
  DEMO_PROFILE,
} from './data/demoProfile';
import {
  BodySystemId,
  evaluateDailySystems,
} from './engine/systemScoringEngine';
import {
  clampSliceDepth,
  createInitialScannerState,
  resolveSliceRegion,
  ScannerState,
} from './engine/twinScannerEngine';

export default function App() {
  const [scannerState, setScannerState] = useState<ScannerState>(() =>
    createInitialScannerState()
  );
  const [days, setDays] = useState<DailyBiometricLog[]>(() => cloneDemoDays());
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(0);
  const [selectedSystem, setSelectedSystem] = useState<BodySystemId | 'all'>('all');
  const [hoveredSystem, setHoveredSystem] = useState<BodySystemId | null>(null);
  const sweepDirectionRef = useRef<1 | -1>(1);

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
  const selectedDay = days[selectedDayIndex] ?? days[0];
  const systemEvaluation = evaluateDailySystems(selectedDay);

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

  const handleReset = () => {
    sweepDirectionRef.current = 1;
    setScannerState(createInitialScannerState());
    setSelectedSystem('all');
  };

  const handleUpdateDay = (index: number, updated: DailyBiometricLog) => {
    setDays((prev) => prev.map((day, idx) => (idx === index ? updated : day)));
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
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#07090E] text-slate-100">
      <Header
        isScanning={scannerState.isScanning}
        onToggleScan={handleToggleScan}
      />

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-stretch">
          <CalibrationSidebar
            scores={systemEvaluation.scores}
            selectedSystem={selectedSystem}
            sliceDepthPercent={scannerState.sliceDepthPercent}
            sliceSummary={sliceSummary}
            onSelectSystem={setSelectedSystem}
            onHoverSystem={setHoveredSystem}
            onChangeSliceDepth={handleChangeSliceDepth}
            onReset={handleReset}
          />

          <ScannerViewport
            days={days}
            selectedDayIndex={selectedDayIndex}
            selectedDay={selectedDay}
            scores={systemEvaluation.scores}
            causalLinks={systemEvaluation.causalLinks}
            selectedSystem={selectedSystem}
            hoveredSystem={hoveredSystem}
            sliceDepthPercent={scannerState.sliceDepthPercent}
            sliceSummary={sliceSummary}
            isScanning={scannerState.isScanning}
            onSelectDay={setSelectedDayIndex}
            onSelectSystem={setSelectedSystem}
            onHoverSystem={setHoveredSystem}
            onSelectSliceDepth={handleChangeSliceDepth}
          />
        </div>

        <DailyInputPanel
          days={days}
          selectedDayIndex={selectedDayIndex}
          onSelectDay={setSelectedDayIndex}
          onUpdateDay={handleUpdateDay}
          onResetDay={handleResetDay}
        />

        <SystemScoresPanel
          selectedDay={selectedDay}
          evaluation={systemEvaluation}
          selectedSystem={selectedSystem}
          onSelectSystem={setSelectedSystem}
        />

        <ModuleOverview />

        <EducationalDisclaimer />
      </main>

      <Footer />

      <SystemDetailDrawer
        system={selectedSystem === 'all' ? null : selectedSystem}
        days={days}
        selectedDayIndex={selectedDayIndex}
        causalLinks={systemEvaluation.causalLinks}
        onClose={() => setSelectedSystem('all')}
        onSelectDay={setSelectedDayIndex}
        onSelectSystem={setSelectedSystem}
      />
    </div>
  );
}
