import { DailyBiometricLog } from '../data/demoProfile';

export type FaceCueLevel = 'low' | 'medium' | 'high';

export interface FaceScanCue {
  name: string;
  level: FaceCueLevel;
  note: string;
}

/**
 * Numeric & textual Face Scan estimate kept strictly in memory.
 * Never includes or stores raw photo bytes.
 */
export interface FaceScanResult {
  faceDetected: boolean;
  imageQuality: 'good' | 'poor';
  cues: FaceScanCue[];
  overallTiredness: number;
  overallStress: number;
  confidence: FaceCueLevel;
  summary: string;
  scannedAtIso: string;
}

export interface FaceScanComparison {
  alignment: 'matches' | 'mixed' | 'differs';
  shortTag: string;
  sentence: string;
}

function hasEyeTirednessCue(cues: FaceScanCue[]): boolean {
  return cues.some((cue) => {
    const lower = cue.name.toLowerCase();
    const isEyeCue =
      lower.includes('eye') ||
      lower.includes('lid') ||
      lower.includes('puff') ||
      lower.includes('dark');
    return isEyeCue && (cue.level === 'medium' || cue.level === 'high');
  });
}

function hasTensionCue(cues: FaceScanCue[]): boolean {
  return cues.some((cue) => {
    const lower = cue.name.toLowerCase();
    return (
      (lower.includes('tension') || lower.includes('stress')) &&
      (cue.level === 'medium' || cue.level === 'high')
    );
  });
}

/**
 * Compares the visual Face Scan estimate against the selected day's logged
 * habits without modifying any deterministic engine scores.
 */
export function compareFaceScanWithDay(
  scan: FaceScanResult,
  day: DailyBiometricLog
): FaceScanComparison {
  const tiredHigh = scan.overallTiredness >= 55;
  const tiredLow = scan.overallTiredness <= 35;
  const stressHigh = scan.overallStress >= 55;
  const stressLow = scan.overallStress <= 35;

  const shortSleep = day.sleepHours < 6.5 || day.sleepQuality === 'Poor';
  const solidSleep = day.sleepHours >= 7.5 && day.sleepQuality !== 'Poor';
  const loggedHighStress = day.stressLevel >= 7;
  const loggedLowStress = day.stressLevel <= 4;
  const heavyScreens = day.screenHours >= 8;

  const eyeSigns = hasEyeTirednessCue(scan.cues);
  const tensionSigns = hasTensionCue(scan.cues);

  // 1. Strong match: tired face + short/poor sleep
  if ((tiredHigh || eyeSigns) && shortSleep) {
    const cuePhrase = eyeSigns ? 'tired-eye signs' : 'signs of tiredness';
    return {
      alignment: 'matches',
      shortTag: 'Matches short sleep',
      sentence: `Your face shows ${cuePhrase}, which matches your short sleep today (${day.sleepHours}h).`,
    };
  }

  // 2. Strong match: stressed face + high logged stress
  if ((stressHigh || tensionSigns) && loggedHighStress) {
    return {
      alignment: 'matches',
      shortTag: 'Matches high stress',
      sentence: `Your face shows visible facial tension, which matches your high logged stress (${day.stressLevel}/10) today.`,
    };
  }

  // 3. Strong match: eye strain + heavy screen time
  if (eyeSigns && heavyScreens && !solidSleep) {
    return {
      alignment: 'matches',
      shortTag: 'Matches screen load',
      sentence: `Your face shows tired-eye cues, which fits your ${day.screenHours}h of screen time today.`,
    };
  }

  // 4. Strong match: rested & calm face + rested logged day
  if (tiredLow && stressLow && solidSleep && !loggedHighStress) {
    return {
      alignment: 'matches',
      shortTag: 'Matches rested log',
      sentence: `Your face looks rested and relaxed, matching your ${day.sleepHours}h sleep and steady day.`,
    };
  }

  // 5. Honest disagreement: face looks tired despite solid sleep
  if (tiredHigh && solidSleep) {
    const screenNote = heavyScreens
      ? `your ${day.screenHours}h screen time, lighting, or genetics`
      : 'lighting, dehydration, or genetics';
    return {
      alignment: 'differs',
      shortTag: 'Differs from sleep log',
      sentence: `Your face shows tiredness cues even though you logged ${day.sleepHours}h of sleep today — ${screenNote} may explain the difference.`,
    };
  }

  // 6. Honest disagreement: face looks rested despite short sleep
  if (tiredLow && shortSleep) {
    return {
      alignment: 'differs',
      shortTag: 'Looks more rested than log',
      sentence: `Your face looks fairly rested even though you logged only ${day.sleepHours}h of sleep today — lighting or genetics can mask tiredness.`,
    };
  }

  // 7. Honest disagreement: face shows tension despite low logged stress
  if (stressHigh && loggedLowStress) {
    return {
      alignment: 'differs',
      shortTag: 'Differs from stress log',
      sentence: `Your face shows mild tension even though you logged low stress (${day.stressLevel}/10) today — expression or lighting can affect this estimate.`,
    };
  }

  // 8. Honest disagreement: face looks calm despite high logged stress
  if (stressLow && loggedHighStress) {
    return {
      alignment: 'differs',
      shortTag: 'Looks calmer than log',
      sentence: `Your face looks calm even though you logged high stress (${day.stressLevel}/10) today — stress does not always show on the face.`,
    };
  }

  // 9. Mixed / middle ground
  return {
    alignment: 'mixed',
    shortTag: 'Mild visual cues',
    sentence: `Your visual cues sit in the middle range alongside your ${day.sleepHours}h sleep and ${day.stressLevel}/10 logged stress today.`,
  };
}

export interface PreparedFaceImage {
  base64: string;
  mimeType: 'image/jpeg' | 'image/png';
  previewDataUrl: string;
}

const MAX_SCAN_DIMENSION = 960;
const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

function drawScaledToCanvas(
  source: HTMLImageElement | HTMLVideoElement,
  sourceWidth: number,
  sourceHeight: number,
  mirrorHorizontally = false
): PreparedFaceImage {
  const scale = Math.min(
    1,
    MAX_SCAN_DIMENSION / Math.max(sourceWidth, sourceHeight, 1)
  );
  const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
  const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Your browser could not process this photo.');
  }

  if (mirrorHorizontally) {
    ctx.translate(targetWidth, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, 0, 0, targetWidth, targetHeight);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
  const base64 = dataUrl.split(',')[1] ?? '';
  if (!base64) {
    throw new Error('Could not read image data from the captured frame.');
  }

  // Create a compact in-memory thumbnail (240px max) for the result card only
  const thumbScale = Math.min(1, 240 / Math.max(targetWidth, targetHeight, 1));
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = Math.max(1, Math.round(targetWidth * thumbScale));
  thumbCanvas.height = Math.max(1, Math.round(targetHeight * thumbScale));
  const thumbCtx = thumbCanvas.getContext('2d');
  if (thumbCtx) {
    thumbCtx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
  }
  const previewDataUrl = thumbCtx
    ? thumbCanvas.toDataURL('image/jpeg', 0.78)
    : dataUrl;

  return {
    base64,
    mimeType: 'image/jpeg',
    previewDataUrl,
  };
}

export function captureVideoFrameForFaceScan(
  video: HTMLVideoElement
): PreparedFaceImage {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) {
    throw new Error('Camera preview is not ready yet. Please wait a moment and try again.');
  }
  return drawScaledToCanvas(video, width, height, true);
}

export function prepareUploadedFileForFaceScan(
  file: File
): Promise<PreparedFaceImage> {
  return new Promise((resolve, reject) => {
    const lowerType = file.type.toLowerCase();
    const lowerName = file.name.toLowerCase();
    const isAllowedType =
      lowerType === 'image/jpeg' ||
      lowerType === 'image/jpg' ||
      lowerType === 'image/png' ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg') ||
      lowerName.endsWith('.png');

    if (!isAllowedType) {
      reject(new Error('Please choose a JPG or PNG photo.'));
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      reject(new Error('That photo is too large. Please choose a photo under 12 MB.'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const prepared = drawScaledToCanvas(
          img,
          img.naturalWidth || img.width,
          img.naturalHeight || img.height,
          false
        );
        resolve(prepared);
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Could not process that photo.'));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not open that image file. Please try another JPG or PNG photo.'));
    };

    img.src = objectUrl;
  });
}
