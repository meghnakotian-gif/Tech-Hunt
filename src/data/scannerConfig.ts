export enum ScanLayerId {
  Surface = 'surface',
  Musculoskeletal = 'musculoskeletal',
  Cardiovascular = 'cardiovascular',
  Metabolic = 'metabolic',
}

export enum ScanPlaneId {
  Coronal = 'coronal',
  Sagittal = 'sagittal',
  Transverse = 'transverse',
}

export interface ScanLayerDefinition {
  id: ScanLayerId;
  label: string;
  anatomicalFocus: string;
  resolutionMm: string;
  summary: string;
}

export interface ScanPlaneDefinition {
  id: ScanPlaneId;
  label: string;
  axes: {
    horizontal: string;
    vertical: string;
  };
  description: string;
}

export interface WorkspaceModuleDefinition {
  id: 'engine' | 'components' | 'data' | 'ai';
  directory: string;
  title: string;
  role: string;
  integrationNote: string;
}

export const REFERENCE_STATURE_MM = 1750;

export const SCAN_LAYERS: ScanLayerDefinition[] = [
  {
    id: ScanLayerId.Surface,
    label: 'Surface Mesh',
    anatomicalFocus: 'Posture alignment & body symmetry envelope',
    resolutionMm: '1.20 mm',
    summary: 'Outer anthropometric wireframe prepared for full-body posture capture and proportion tracking.',
  },
  {
    id: ScanLayerId.Musculoskeletal,
    label: 'Musculoskeletal',
    anatomicalFocus: 'Skeletal landmarks, joint axes & load symmetry',
    resolutionMm: '0.85 mm',
    summary: 'Structural bone and major muscle-group overlay for biomechanics and range-of-motion simulations.',
  },
  {
    id: ScanLayerId.Cardiovascular,
    label: 'Cardiovascular',
    anatomicalFocus: 'Thoracic cardiac zone & vascular pathway guide',
    resolutionMm: '0.60 mm',
    summary: 'Educational circulatory reference mapping heart-rate exertion zones across aerobic training states.',
  },
  {
    id: ScanLayerId.Metabolic,
    label: 'Metabolic',
    anatomicalFocus: 'Thermal distribution & regional energy output',
    resolutionMm: '2.00 mm',
    summary: 'Conceptual energy-expenditure overlay designed for future fitness recovery and workload modeling.',
  },
];

export const SCAN_PLANES: ScanPlaneDefinition[] = [
  {
    id: ScanPlaneId.Coronal,
    label: 'Coronal',
    axes: { horizontal: 'Medial-Lateral', vertical: 'Superior-Inferior' },
    description: 'Frontal full-body cross-section dividing anterior and posterior planes.',
  },
  {
    id: ScanPlaneId.Sagittal,
    label: 'Sagittal',
    axes: { horizontal: 'Anterior-Posterior', vertical: 'Superior-Inferior' },
    description: 'Lateral profile alignment tracking spinal curvature and gait posture.',
  },
  {
    id: ScanPlaneId.Transverse,
    label: 'Transverse',
    axes: { horizontal: 'Medial-Lateral', vertical: 'Anterior-Posterior' },
    description: 'Axial horizontal slice aligned to the current scan elevation.',
  },
];

export const WORKSPACE_MODULES: WorkspaceModuleDefinition[] = [
  {
    id: 'engine',
    directory: '/src/engine',
    title: 'Simulation Engine',
    role: 'Coordinate projection, slice elevation mapping, and digital twin state transitions.',
    integrationNote: 'Connect kinematic solvers, posture scoring equations, or wearable sensor streams here.',
  },
  {
    id: 'components',
    directory: '/src/components',
    title: 'Scanner Interface',
    role: 'Modular header, interactive scanner stage, calibration controls, disclaimer, and footer.',
    integrationNote: 'Swap or extend the main scanner placeholder with 2D canvas or WebGL anatomical renderers.',
  },
  {
    id: 'data',
    directory: '/src/data',
    title: 'Anatomical Reference Data',
    role: 'Layer specifications, scan plane geometry metadata, and educational reference datasets.',
    integrationNote: 'Store standardized anthropometric tables, workout protocols, and region definitions here.',
  },
  {
    id: 'ai',
    directory: '/src/ai',
    title: 'Analysis Adapter',
    role: 'Typed input/output contracts prepared for future fitness twin interpretation modules.',
    integrationNote: 'Add structured coaching or recovery recommendation pipelines behind the exported interfaces.',
  },
];

export const EDUCATIONAL_DISCLAIMER = {
  heading: 'Educational-Use Disclaimer',
  lead: 'BodyVerse Twin by Tech Hunt is an educational fitness-visualization prototype developed for Betathon 2026 (Fitness Track).',
  body: 'All anatomical illustrations, spatial measurements, and digital twin overlays displayed in this interface are simulated reference visuals created strictly for academic demonstration and personal fitness education. This application is not a certified medical scanner or diagnostic device and must not be used to diagnose, treat, cure, or prevent any medical condition. Always consult a qualified healthcare professional before making medical or clinical decisions.',
};
