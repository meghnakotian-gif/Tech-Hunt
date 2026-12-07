import {
  REFERENCE_STATURE_MM,
  ScanLayerId,
  ScanPlaneId,
  SCAN_PLANES,
} from '../data/scannerConfig';

export interface ScannerState {
  activeLayer: ScanLayerId;
  activePlane: ScanPlaneId;
  sliceDepthPercent: number;
  isScanning: boolean;
}

export interface AnatomicalSliceSummary {
  elevationMm: number;
  regionName: string;
  anatomicalLandmark: string;
  sliceDepthPercent: number;
}

export interface CrosshairReading {
  horizontalMm: number;
  verticalMm: number;
  horizontalAxis: string;
  verticalAxis: string;
}

export function createInitialScannerState(): ScannerState {
  return {
    activeLayer: ScanLayerId.Musculoskeletal,
    activePlane: ScanPlaneId.Coronal,
    sliceDepthPercent: 34,
    isScanning: false,
  };
}

export function clampSliceDepth(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function resolveSliceRegion(sliceDepthPercent: number): AnatomicalSliceSummary {
  const clamped = clampSliceDepth(sliceDepthPercent);
  const elevationMm = Math.round(((100 - clamped) / 100) * REFERENCE_STATURE_MM);

  if (clamped < 14) {
    return {
      elevationMm,
      regionName: 'Cranial Zone',
      anatomicalLandmark: 'Cranial vault & cervical axis',
      sliceDepthPercent: clamped,
    };
  }
  if (clamped < 26) {
    return {
      elevationMm,
      regionName: 'Cervical & Shoulder',
      anatomicalLandmark: 'Clavicle & glenohumeral joint',
      sliceDepthPercent: clamped,
    };
  }
  if (clamped < 44) {
    return {
      elevationMm,
      regionName: 'Thoracic Cavity',
      anatomicalLandmark: 'Sternum, rib cage & cardiac focus',
      sliceDepthPercent: clamped,
    };
  }
  if (clamped < 58) {
    return {
      elevationMm,
      regionName: 'Core & Lumbar',
      anatomicalLandmark: 'Abdominal wall & lumbar vertebrae',
      sliceDepthPercent: clamped,
    };
  }
  if (clamped < 72) {
    return {
      elevationMm,
      regionName: 'Pelvic & Hip',
      anatomicalLandmark: 'Iliac crest & hip articulation',
      sliceDepthPercent: clamped,
    };
  }
  if (clamped < 88) {
    return {
      elevationMm,
      regionName: 'Femoral & Knee',
      anatomicalLandmark: 'Quadriceps, femur & patellar axis',
      sliceDepthPercent: clamped,
    };
  }

  return {
    elevationMm,
    regionName: 'Tibial & Ankle',
    anatomicalLandmark: 'Lower leg musculature & plantar base',
    sliceDepthPercent: clamped,
  };
}

export function projectCrosshairCoordinates(
  normalizedX: number,
  normalizedY: number,
  planeId: ScanPlaneId
): CrosshairReading {
  const plane = SCAN_PLANES.find((item) => item.id === planeId) ?? SCAN_PLANES[0];
  const clampedX = Math.max(0, Math.min(1, normalizedX));
  const clampedY = Math.max(0, Math.min(1, normalizedY));

  const horizontalMm = Math.round((clampedX - 0.5) * 900);
  const verticalMm = Math.round((1 - clampedY) * REFERENCE_STATURE_MM);

  return {
    horizontalMm,
    verticalMm,
    horizontalAxis: plane.axes.horizontal,
    verticalAxis: plane.axes.vertical,
  };
}
