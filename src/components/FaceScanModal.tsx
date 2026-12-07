import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  RotateCcw,
  ScanFace,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { analyzeFaceScanImage } from '../ai/geminiTwinClient';
import { DailyBiometricLog } from '../data/demoProfile';
import {
  captureVideoFrameForFaceScan,
  compareFaceScanWithDay,
  FaceCueLevel,
  FaceScanResult,
  PreparedFaceImage,
  prepareUploadedFileForFaceScan,
} from '../utils/faceScanTwinCompare';

type ScanStep = 'consent' | 'choose' | 'camera' | 'analyzing' | 'result';

interface FaceScanModalProps {
  isOpen: boolean;
  selectedDay: DailyBiometricLog;
  hasConsented: boolean;
  savedResult: FaceScanResult | null;
  onAcceptConsent: () => void;
  onResultComplete: (result: FaceScanResult) => void;
  onClearResult: () => void;
  onClose: () => void;
}

function getGaugeTone(value: number): {
  stroke: string;
  textClass: string;
  label: string;
} {
  if (value <= 35) {
    return {
      stroke: '#10B981',
      textClass: 'text-emerald-400',
      label: 'Low',
    };
  }
  if (value <= 65) {
    return {
      stroke: '#F59E0B',
      textClass: 'text-amber-300',
      label: 'Moderate',
    };
  }
  return {
    stroke: '#FB3765',
    textClass: 'text-rose-400',
    label: 'Elevated',
  };
}

function getCueLevelTone(level: FaceCueLevel): {
  textClass: string;
  barClass: string;
  barWidth: string;
  label: string;
} {
  if (level === 'high') {
    return {
      textClass: 'text-rose-400',
      barClass: 'bg-rose-400',
      barWidth: '100%',
      label: 'High',
    };
  }
  if (level === 'medium') {
    return {
      textClass: 'text-amber-300',
      barClass: 'bg-amber-400',
      barWidth: '62%',
      label: 'Medium',
    };
  }
  return {
    textClass: 'text-emerald-400',
    barClass: 'bg-emerald-400',
    barWidth: '28%',
    label: 'Low',
  };
}

function getConfidenceTone(confidence: FaceCueLevel): {
  textClass: string;
  borderClass: string;
  label: string;
} {
  if (confidence === 'high') {
    return {
      textClass: 'text-emerald-300',
      borderClass: 'border-emerald-500/40 bg-emerald-500/10',
      label: 'High confidence',
    };
  }
  if (confidence === 'medium') {
    return {
      textClass: 'text-amber-300',
      borderClass: 'border-amber-500/40 bg-amber-500/10',
      label: 'Medium confidence',
    };
  }
  return {
    textClass: 'text-slate-300',
    borderClass: 'border-slate-700 bg-slate-800/70',
    label: 'Low confidence',
  };
}

function MetricArcGauge({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const tone = getGaugeTone(clamped);
  const radius = 42;
  const circumference = Math.PI * radius; // Semi-circle arc length
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div className="flex flex-col items-center rounded-md border border-slate-800 bg-[#070A12] px-3 py-3.5">
      <div className="relative h-[68px] w-[112px]">
        <svg
          viewBox="0 0 112 68"
          className="h-full w-full overflow-visible"
          aria-hidden="true"
        >
          {/* Background track arc */}
          <path
            d="M 14 56 A 42 42 0 0 1 98 56"
            fill="none"
            stroke="#1E293B"
            strokeWidth="8"
            strokeLinecap="round"
          />
          {/* Value arc */}
          <path
            d="M 14 56 A 42 42 0 0 1 98 56"
            fill="none"
            stroke={tone.stroke}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 320ms ease-out' }}
          />
        </svg>
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
          <span className={`font-mono text-2xl font-semibold tabular-nums leading-none ${tone.textClass}`}>
            {clamped}
          </span>
          <span className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
            / 100
          </span>
        </div>
      </div>

      <div className="mt-2 text-center">
        <div className="text-xs font-medium text-slate-200">{label}</div>
        <div className={`font-mono text-[11px] ${tone.textClass}`}>
          {tone.label}
        </div>
      </div>
    </div>
  );
}

export function FaceScanModal({
  isOpen,
  selectedDay,
  hasConsented,
  savedResult,
  onAcceptConsent,
  onResultComplete,
  onClearResult,
  onClose,
}: FaceScanModalProps) {
  const [step, setStep] = useState<ScanStep>('consent');
  const [consentChecked, setConsentChecked] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState<boolean>(false);

  // Ephemeral in-memory thumbnail preview only for the active result view; discarded on retake/close
  const [tempThumbnailUrl, setTempThumbnailUrl] = useState<string | null>(null);
  const [activeResult, setActiveResult] = useState<FaceScanResult | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const cancelPendingRequest = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  // Initialize modal state whenever opened or closed
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      cancelPendingRequest();
      // Discard temporary thumbnail from memory when modal closes so photo is never kept
      setTempThumbnailUrl(null);
      setErrorMessage(null);
      return;
    }

    setErrorMessage(null);
    if (!hasConsented) {
      setConsentChecked(false);
      setStep('consent');
    } else if (savedResult) {
      setActiveResult(savedResult);
      setStep('result');
    } else {
      setStep('choose');
    }
  }, [isOpen, hasConsented, savedResult, stopCamera, cancelPendingRequest]);

  // Attach MediaStream to <video> element once the camera step renders
  useEffect(() => {
    if (step !== 'camera' || !streamRef.current || !videoRef.current) {
      return;
    }
    const videoEl = videoRef.current;
    videoEl.srcObject = streamRef.current;
    const playPromise = videoEl.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Handled by user interaction / autoplay policy gracefully
      });
    }
  }, [step]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Cleanup camera & pending requests on unmount
  useEffect(() => {
    return () => {
      stopCamera();
      cancelPendingRequest();
    };
  }, [stopCamera, cancelPendingRequest]);

  const runAnalysis = useCallback(
    async (prepared: PreparedFaceImage) => {
      stopCamera();
      cancelPendingRequest();
      setErrorMessage(null);
      setTempThumbnailUrl(prepared.previewDataUrl);
      setStep('analyzing');

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const apiResult = await analyzeFaceScanImage(
          prepared.base64,
          prepared.mimeType,
          controller.signal
        );

        const completed: FaceScanResult = {
          faceDetected: apiResult.faceDetected,
          imageQuality: apiResult.imageQuality,
          cues: apiResult.cues,
          overallTiredness: apiResult.overallTiredness,
          overallStress: apiResult.overallStress,
          confidence: apiResult.confidence,
          summary: apiResult.summary,
          scannedAtIso: new Date().toISOString(),
        };

        setActiveResult(completed);
        setStep('result');

        // Only attach to the scanner Visual Cue card when a clear face was read
        if (completed.faceDetected && completed.imageQuality === 'good') {
          onResultComplete(completed);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setStep('choose');
          return;
        }
        const message =
          err instanceof Error && err.message.trim()
            ? err.message.trim()
            : 'We could not complete the face scan right now. Please try again.';
        setErrorMessage(message);
        setStep('choose');
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [stopCamera, cancelPendingRequest, onResultComplete]
  );

  const handleStartCamera = useCallback(async () => {
    setErrorMessage(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setErrorMessage(
        'Camera access is not supported in this browser. Please use Upload photo instead.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'user' },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraReady(false);
      setStep('camera');
    } catch (err) {
      const errName = err instanceof DOMException ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setErrorMessage(
          'Camera permission was denied. Please allow camera access in your browser settings, or choose Upload photo instead.'
        );
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setErrorMessage(
          'No front camera was detected on this device. You can upload a JPG or PNG photo instead.'
        );
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        setErrorMessage(
          'Your camera appears to be in use by another app. Close the other app and try again, or upload a photo.'
        );
      } else {
        setErrorMessage(
          'Could not open the camera right now. Please check camera permissions or use Upload photo.'
        );
      }
    }
  }, []);

  const handleCapturePhoto = useCallback(() => {
    const videoEl = videoRef.current;
    if (!videoEl) {
      setErrorMessage('Camera preview is unavailable. Please try again.');
      stopCamera();
      setStep('choose');
      return;
    }

    try {
      const prepared = captureVideoFrameForFaceScan(videoEl);
      void runAnalysis(prepared);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not capture frame from camera. Please try again.'
      );
    }
  }, [runAnalysis, stopCamera]);

  const handleFileChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      // Reset input value so selecting the same file again still triggers onChange
      event.target.value = '';
      if (!file) {
        return;
      }

      setErrorMessage(null);
      try {
        const prepared = await prepareUploadedFileForFaceScan(file);
        void runAnalysis(prepared);
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Could not read that photo. Please select a valid JPG or PNG file.'
        );
      }
    },
    [runAnalysis]
  );

  const handleRetake = useCallback(() => {
    stopCamera();
    cancelPendingRequest();
    setTempThumbnailUrl(null);
    setActiveResult(null);
    setErrorMessage(null);
    setStep('choose');
  }, [stopCamera, cancelPendingRequest]);

  const handleContinueFromConsent = useCallback(() => {
    if (!consentChecked) {
      return;
    }
    onAcceptConsent();
    setStep('choose');
  }, [consentChecked, onAcceptConsent]);

  const comparison = useMemo(() => {
    if (!activeResult || !activeResult.faceDetected || activeResult.imageQuality !== 'good') {
      return null;
    }
    return compareFaceScanWithDay(activeResult, selectedDay);
  }, [activeResult, selectedDay]);

  if (!isOpen) {
    return null;
  }

  const isQualityFailure =
    activeResult !== null &&
    (!activeResult.faceDetected || activeResult.imageQuality === 'poor');

  const confidenceTone = activeResult
    ? getConfidenceTone(activeResult.confidence)
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="face-scan-dialog-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-xl border border-slate-800 bg-[#0A0E17] text-slate-100 shadow-2xl sm:max-w-2xl sm:rounded-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <ScanFace className="h-5 w-5 shrink-0 text-cyan-300" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="face-scan-dialog-title"
                className="font-display truncate text-base font-semibold text-slate-100 sm:text-lg"
              >
                Face Scan
              </h2>
              <p className="truncate text-xs text-slate-400">
                Visual tiredness &amp; stress cue estimate · Photo not stored
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Face Scan"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer sm:min-h-[36px] sm:min-w-[36px]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {/* Hidden file input for JPG/PNG upload */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* STEP 1: FIRST-SCAN CONSENT GATE */}
          {step === 'consent' && (
            <div className="space-y-5">
              <div className="rounded-md border border-cyan-500/30 bg-cyan-950/20 p-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck
                    className="mt-0.5 h-5 w-5 shrink-0 text-cyan-300"
                    aria-hidden="true"
                  />
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-slate-100">
                      Before your first scan
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-200">
                      Your photo is analyzed once and is not stored. This is a wellness estimate, not a medical diagnosis.
                    </p>
                    <p className="text-xs leading-relaxed text-slate-400">
                      Only the numeric estimate is kept in memory for your current session, and it will never overwrite your deterministic BodyVerse Twin engine scores.
                    </p>
                  </div>
                </div>
              </div>

              <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-md border border-slate-800 bg-[#070A12] px-4 py-3 text-sm text-slate-200 transition-colors hover:border-slate-700">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-600 bg-slate-900 accent-cyan-400 focus-visible:ring-2 focus-visible:ring-cyan-400"
                />
                <span className="leading-snug">
                  I understand my photo is analyzed once, not stored, and this is a wellness estimate rather than a medical diagnosis.
                </span>
              </label>

              <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-md border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!consentChecked}
                  onClick={handleContinueFromConsent}
                  className="min-h-[44px] rounded-md bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-300 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 touch-manipulation cursor-pointer"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: CHOOSE INPUT (CAMERA OR UPLOAD) */}
          {step === 'choose' && (
            <div className="space-y-4">
              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-md border border-rose-500/40 bg-rose-950/30 p-3.5 text-sm text-rose-200"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
                    aria-hidden="true"
                  />
                  <p className="leading-relaxed">{errorMessage}</p>
                </div>
              )}

              <p className="text-sm leading-relaxed text-slate-300">
                Take a quick front-facing photo or upload an existing JPG or PNG portrait in even lighting. Your browser will ask for camera permission when using the camera.
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleStartCamera}
                  className="flex min-h-[112px] flex-col items-start justify-between rounded-md border border-cyan-500/40 bg-[#070A12] p-4 text-left transition-colors hover:border-cyan-400 hover:bg-cyan-950/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer"
                >
                  <Camera className="h-5 w-5 text-cyan-300" aria-hidden="true" />
                  <div className="mt-3">
                    <div className="text-sm font-semibold text-slate-100">
                      Use camera
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Opens your front camera with a face guide. Permission required.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[112px] flex-col items-start justify-between rounded-md border border-slate-800 bg-[#070A12] p-4 text-left transition-colors hover:border-slate-600 hover:bg-slate-900/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer"
                >
                  <Upload className="h-5 w-5 text-slate-300" aria-hidden="true" />
                  <div className="mt-3">
                    <div className="text-sm font-semibold text-slate-100">
                      Upload photo
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Select a clear front-facing JPG or PNG photo from your device.
                    </p>
                  </div>
                </button>
              </div>

              <p className="text-xs text-slate-500">
                Your photo is analyzed once and is not stored. Works on desktop and mobile.
              </p>
            </div>
          )}

          {/* STEP 3: LIVE FRONT CAMERA PREVIEW WITH FACE-POSITION GUIDE */}
          {step === 'camera' && (
            <div className="space-y-4">
              <div className="relative mx-auto aspect-[3/4] max-h-[420px] w-full max-w-[340px] overflow-hidden rounded-md border border-slate-800 bg-[#05070C]">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  onLoadedMetadata={() => setCameraReady(true)}
                  className="h-full w-full -scale-x-100 object-cover"
                />

                {/* Face-position oval guide overlay */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 300 400"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  <defs>
                    <mask id="face-guide-mask">
                      <rect x="0" y="0" width="300" height="400" fill="white" />
                      <ellipse cx="150" cy="186" rx="88" ry="118" fill="black" />
                    </mask>
                  </defs>
                  {/* Subtle dark outer framing mask */}
                  <rect
                    x="0"
                    y="0"
                    width="300"
                    height="400"
                    fill="rgba(7, 9, 14, 0.45)"
                    mask="url(#face-guide-mask)"
                  />
                  {/* Crisp dashed cyan oval guide */}
                  <ellipse
                    cx="150"
                    cy="186"
                    rx="88"
                    ry="118"
                    fill="none"
                    stroke="#22D3EE"
                    strokeWidth="2"
                    strokeDasharray="8 6"
                    strokeOpacity="0.9"
                  />
                  {/* Eye-level horizontal tick marks */}
                  <line
                    x1="54"
                    y1="168"
                    x2="70"
                    y2="168"
                    stroke="#67E8F9"
                    strokeWidth="1.5"
                    strokeOpacity="0.75"
                  />
                  <line
                    x1="230"
                    y1="168"
                    x2="246"
                    y2="168"
                    stroke="#67E8F9"
                    strokeWidth="1.5"
                    strokeOpacity="0.75"
                  />
                </svg>

                {/* Bottom contrast scrim framing hint */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 pb-3 pt-8 text-center text-xs text-slate-100">
                  Center your face in the oval with even front lighting
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setStep('choose');
                  }}
                  className="min-h-[44px] rounded-md border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={!cameraReady}
                  onClick={handleCapturePhoto}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-cyan-400 px-6 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-300 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 touch-manipulation cursor-pointer"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>{cameraReady ? 'Capture photo' : 'Starting camera...'}</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: ANALYZING */}
          {step === 'analyzing' && (
            <div className="flex flex-col items-center py-6 text-center">
              {tempThumbnailUrl && (
                <div className="relative h-32 w-32 overflow-hidden rounded-md border border-cyan-400/50 bg-[#070A12]">
                  <img
                    src={tempThumbnailUrl}
                    alt="Temporary face preview being analyzed"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover opacity-80"
                  />
                </div>
              )}

              <div className="mt-4 flex items-center gap-2 text-sm font-medium text-cyan-300">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Estimating visible tiredness and stress cues...</span>
              </div>
              <p className="mt-1.5 max-w-sm text-xs text-slate-400">
                Your photo is checked once and discarded right after analysis.
              </p>

              <button
                type="button"
                onClick={() => {
                  cancelPendingRequest();
                  setTempThumbnailUrl(null);
                  setStep('choose');
                }}
                className="mt-5 min-h-[44px] rounded-md border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {/* STEP 5: RESULT SCREEN (OR FRIENDLY NO-FACE / POOR-IMAGE NOTICE) */}
          {step === 'result' && activeResult && (
            <div className="space-y-5">
              {isQualityFailure ? (
                <div className="space-y-4">
                  <div className="flex flex-col items-start gap-4 rounded-md border border-amber-500/40 bg-amber-950/20 p-4 sm:flex-row sm:items-center">
                    {tempThumbnailUrl && (
                      <img
                        src={tempThumbnailUrl}
                        alt="Submitted photo thumbnail"
                        referrerPolicy="no-referrer"
                        className="h-20 w-20 shrink-0 rounded-md border border-slate-700 object-cover"
                      />
                    )}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
                        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {!activeResult.faceDetected
                            ? 'No clear face found'
                            : 'Photo is too dark or blurry'}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-slate-200">
                        {!activeResult.faceDetected
                          ? 'We could not clearly detect a face in this photo, so we did not guess. Center your face looking forward and retake.'
                          : 'Lighting or focus made it hard to read facial cues reliably, so we did not guess. Face a brighter light source and retake.'}
                      </p>
                      {activeResult.summary && (
                        <p className="text-xs text-slate-400">
                          {activeResult.summary}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={onClose}
                      className="min-h-[44px] rounded-md border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={handleRetake}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 touch-manipulation cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>Retake</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Top Summary Block: Thumbnail + Confidence + Plain Summary */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                    {tempThumbnailUrl ? (
                      <div className="h-24 w-24 shrink-0 overflow-hidden rounded-md border border-slate-700 bg-[#070A12]">
                        <img
                          src={tempThumbnailUrl}
                          alt="Analyzed face thumbnail (not stored)"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-md border border-slate-800 bg-[#070A12] px-2 text-center text-[11px] text-slate-500">
                        <ScanFace className="mb-1 h-5 w-5 text-cyan-400/70" aria-hidden="true" />
                        <span>Photo not stored</span>
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {confidenceTone && (
                          <span
                            className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${confidenceTone.borderClass} ${confidenceTone.textClass}`}
                          >
                            {confidenceTone.label}
                          </span>
                        )}
                        <span className="font-mono text-[11px] text-slate-500">
                          Visual wellness check
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-slate-200">
                        {activeResult.summary}
                      </p>
                    </div>
                  </div>

                  {/* Tiredness & Stress Arc Gauges */}
                  <div className="grid grid-cols-2 gap-3">
                    <MetricArcGauge
                      label="Visible Tiredness"
                      value={activeResult.overallTiredness}
                    />
                    <MetricArcGauge
                      label="Visible Stress"
                      value={activeResult.overallStress}
                    />
                  </div>

                  {/* Twin Connection: Comparison with Selected Day's Logged Data */}
                  {comparison && (
                    <div className="rounded-md border border-slate-800 bg-[#070A12] px-4 py-3.5">
                      <div className="flex items-center gap-2 text-xs font-medium text-cyan-300">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          Compared with {selectedDay.dayLabel} ({selectedDay.sleepHours}h sleep · Stress {selectedDay.stressLevel}/10)
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-100">
                        {comparison.sentence}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Shown as an extra Visual cue card on your scanner without changing engine scores.
                      </p>
                    </div>
                  )}

                  {/* Individual Cue Breakdown Rows */}
                  {activeResult.cues.length > 0 && (
                    <div>
                      <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-400">
                        Observed visual cues
                      </h3>
                      <div className="divide-y divide-slate-800/80 rounded-md border border-slate-800 bg-[#070A12]">
                        {activeResult.cues.map((cue, idx) => {
                          const tone = getCueLevelTone(cue.level);
                          return (
                            <div
                              key={`${cue.name}-${idx}`}
                              className="flex flex-col gap-1.5 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-medium text-slate-200">
                                  {cue.name}
                                </div>
                                {cue.note && (
                                  <p className="mt-0.5 text-xs text-slate-400">
                                    {cue.note}
                                  </p>
                                )}
                              </div>

                              <div className="flex shrink-0 items-center gap-2.5">
                                <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-800">
                                  <div
                                    className={`h-full rounded-full ${tone.barClass}`}
                                    style={{ width: tone.barWidth }}
                                  />
                                </div>
                                <span
                                  className={`w-14 text-right font-mono text-xs font-semibold ${tone.textClass}`}
                                >
                                  {tone.label}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Required Estimate Note & Privacy Statement */}
                  <div className="rounded-md border border-slate-800/80 bg-[#07090E] px-3.5 py-2.5 text-xs leading-relaxed text-slate-400">
                    <span className="font-medium text-slate-300">
                      Estimate only. Lighting and genetics affect results.
                    </span>{' '}
                    Your photo is not saved — only the numeric estimate is kept in memory for this session.
                  </div>

                  {/* Footer Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onClearResult();
                        handleRetake();
                      }}
                      className="min-h-[44px] rounded-md px-3 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800/70 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer"
                    >
                      Clear scan
                    </button>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleRetake}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span>Retake</span>
                      </button>
                      <button
                        type="button"
                        onClick={onClose}
                        className="min-h-[44px] rounded-md bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 touch-manipulation cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
