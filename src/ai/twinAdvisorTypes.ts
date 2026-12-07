import { ScanLayerId, ScanPlaneId } from '../data/scannerConfig';
import { AnatomicalSliceSummary } from '../engine/twinScannerEngine';

export interface TwinAnalysisInput {
  layer: ScanLayerId;
  plane: ScanPlaneId;
  slice: AnatomicalSliceSummary;
}

export interface TwinPipelineContract {
  adapterName: string;
  inputSignature: string;
  focusSummary: string;
  disclaimerRequired: boolean;
}

export function buildTwinPipelineContract(input: TwinAnalysisInput): TwinPipelineContract {
  const layerLabelMap: Record<ScanLayerId, string> = {
    [ScanLayerId.Surface]: 'Anthropometric posture envelope',
    [ScanLayerId.Musculoskeletal]: 'Joint load and skeletal symmetry model',
    [ScanLayerId.Cardiovascular]: 'Aerobic cardiac zone reference',
    [ScanLayerId.Metabolic]: 'Regional energy-output estimate',
  };

  return {
    adapterName: 'BodyVerse Local Reference Adapter',
    inputSignature: `${input.layer} / ${input.plane} / ${input.slice.elevationMm} mm`,
    focusSummary: `${layerLabelMap[input.layer]} centered on ${input.slice.regionName} (${input.slice.anatomicalLandmark}).`,
    disclaimerRequired: true,
  };
}
