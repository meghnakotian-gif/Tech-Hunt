import { useEffect, useRef, useState } from 'react';
import { CalibrationSidebar } from './components/CalibrationSidebar';
import { EducationalDisclaimer } from './components/EducationalDisclaimer';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { ModuleOverview } from './components/ModuleOverview';
import { ScannerViewport } from './components/ScannerViewport';
import { ScanLayerId, ScanPlaneId } from './data/scannerConfig';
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

  const handleToggleScan = () => {
    setScannerState((prev) => ({
      ...prev,
      isScanning: !prev.isScanning,
    }));
  };

  const handleSelectLayer = (activeLayer: ScanLayerId) => {
    setScannerState((prev) => ({
      ...prev,
      activeLayer,
    }));
  };

  const handleSelectPlane = (activePlane: ScanPlaneId) => {
    setScannerState((prev) => ({
      ...prev,
      activePlane,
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
            activeLayer={scannerState.activeLayer}
            activePlane={scannerState.activePlane}
            sliceDepthPercent={scannerState.sliceDepthPercent}
            sliceSummary={sliceSummary}
            onSelectLayer={handleSelectLayer}
            onSelectPlane={handleSelectPlane}
            onChangeSliceDepth={handleChangeSliceDepth}
            onReset={handleReset}
          />

          <ScannerViewport
            activeLayer={scannerState.activeLayer}
            activePlane={scannerState.activePlane}
            sliceDepthPercent={scannerState.sliceDepthPercent}
            sliceSummary={sliceSummary}
            isScanning={scannerState.isScanning}
            onSelectSliceDepth={handleChangeSliceDepth}
          />
        </div>

        <ModuleOverview />

        <EducationalDisclaimer />
      </main>

      <Footer />
    </div>
  );
}
