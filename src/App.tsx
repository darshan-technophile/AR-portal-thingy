import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Monitor,
  Video,
} from 'lucide-react';
import { ControlSidebar } from './components/ControlSidebar';
import { ReferenceView } from './components/ReferenceViews';
import { ActiveNavView, TopBar } from './components/TopBar';
import {
  analyzeHandLandmarks,
  formatGestureName,
} from './cv/gestureRecognizer';
import { HandTrackerService } from './cv/handTracker';
import { drawHandOverlay } from './cv/overlayDrawer';
import { VirtualSceneGenerator } from './cv/virtualScene';
import { PortalRenderer } from './engine/PortalRenderer';
import {
  DetectedGesture,
  PORTAL_EFFECTS,
  PortalEffect,
  PortalShape,
  PortalState,
  TrackedHandInfo,
} from './types/portal';

const INITIAL_PORTAL_A: PortalState = {
  id: 'A',
  label: 'Portal A',
  x: 0.34,
  y: 0.5,
  radius: 0.17,
  shape: 'circle',
  effect: 'swirl',
  intensity: 0.82,
  active: true,
  locked: false,
  accentHex: '#06B6D4',
  accentRgb: [0.024, 0.714, 0.831],
};

const INITIAL_PORTAL_B: PortalState = {
  id: 'B',
  label: 'Portal B',
  x: 0.66,
  y: 0.5,
  radius: 0.17,
  shape: 'hexagon',
  effect: 'thermal',
  intensity: 0.9,
  active: true,
  locked: false,
  accentHex: '#F59E0B',
  accentRgb: [0.961, 0.62, 0.043],
};

interface DwellTracker {
  gesture: DetectedGesture;
  startedAt: number;
  cooldownUntil: number;
}

interface TelemetrySnapshot {
  fps: number;
  handsCount: number;
  handAGesture: string | null;
  handBGesture: string | null;
  portalACoords: { x: number; y: number; r: number };
  portalBCoords: { x: number; y: number; r: number };
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveNavView>('stage');
  const [selectedPortalId, setSelectedPortalId] = useState<'A' | 'B'>('A');
  const [portalA, setPortalA] = useState<PortalState>(INITIAL_PORTAL_A);
  const [portalB, setPortalB] = useState<PortalState>(INITIAL_PORTAL_B);

  const [inputSource, setInputSource] = useState<'webcam' | 'virtual'>('webcam');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [modelStatus, setModelStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');

  const [mirror, setMirror] = useState(true);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [gesturesEnabled, setGesturesEnabled] = useState(true);
  const [smoothing, setSmoothing] = useState(0.65);

  const [hasBackgroundPlate, setHasBackgroundPlate] = useState(false);
  const [bgCountdown, setBgCountdown] = useState<number | null>(null);
  const [draggingPortal, setDraggingPortal] = useState<'A' | 'B' | null>(null);

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>({
    fps: 0,
    handsCount: 0,
    handAGesture: null,
    handBGesture: null,
    portalACoords: { x: 435, y: 360, r: 122 },
    portalBCoords: { x: 845, y: 360, r: 122 },
  });

  // DOM & Engine Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<PortalRenderer | null>(null);
  const trackerRef = useRef<HandTrackerService | null>(null);
  const virtualSceneRef = useRef<VirtualSceneGenerator | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // High-frequency mutable state refs for 60fps loop
  const portalARef = useRef<PortalState>(INITIAL_PORTAL_A);
  const portalBRef = useRef<PortalState>(INITIAL_PORTAL_B);
  const mirrorRef = useRef(mirror);
  const showLandmarksRef = useRef(showLandmarks);
  const gesturesEnabledRef = useRef(gesturesEnabled);
  const smoothingRef = useRef(smoothing);
  const inputSourceRef = useRef(inputSource);
  const cameraActiveRef = useRef(cameraActive);
  const modelReadyRef = useRef(false);

  const dwellRef = useRef<{ A: DwellTracker; B: DwellTracker }>({
    A: { gesture: 'none', startedAt: 0, cooldownUntil: 0 },
    B: { gesture: 'none', startedAt: 0, cooldownUntil: 0 },
  });

  const frameSizeRef = useRef<{ width: number; height: number }>({
    width: 1280,
    height: 720,
  });

  // Sync React controls to refs
  useEffect(() => {
    mirrorRef.current = mirror;
  }, [mirror]);
  useEffect(() => {
    showLandmarksRef.current = showLandmarks;
  }, [showLandmarks]);
  useEffect(() => {
    gesturesEnabledRef.current = gesturesEnabled;
  }, [gesturesEnabled]);
  useEffect(() => {
    smoothingRef.current = smoothing;
  }, [smoothing]);
  useEffect(() => {
    inputSourceRef.current = inputSource;
  }, [inputSource]);
  useEffect(() => {
    cameraActiveRef.current = cameraActive;
  }, [cameraActive]);

  const updatePortalState = useCallback(
    (id: 'A' | 'B', patch: Partial<PortalState>) => {
      if (id === 'A') {
        const next = { ...portalARef.current, ...patch };
        portalARef.current = next;
        setPortalA(next);
      } else {
        const next = { ...portalBRef.current, ...patch };
        portalBRef.current = next;
        setPortalB(next);
      }
    },
    []
  );

  // Initialize WebGL2 renderer & Virtual Scene once canvas mounts
  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    if (!glCanvas) return;

    try {
      const renderer = new PortalRenderer(glCanvas);
      rendererRef.current = renderer;
      const vScene = new VirtualSceneGenerator(1280, 720);
      virtualSceneRef.current = vScene;

      // Pre-capture clean virtual background plate
      const cleanPlate = vScene.renderFrame(0, false);
      renderer.captureBackgroundPlate(cleanPlate);
      setHasBackgroundPlate(true);
    } catch (err) {
      setCameraError(
        err instanceof Error ? err.message : 'Failed to initialize WebGL2 renderer.'
      );
    }

    return () => {
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraStarting(false);
  }, []);

  const startCamera = useCallback(async () => {
    if (cameraStarting) return;
    setCameraError(null);
    setCameraStarting(true);
    setInputSource('webcam');

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Webcam access is not available in this browser context.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
        },
        audio: false,
      });

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        throw new Error('Video surface not mounted.');
      }
      video.srcObject = stream;
      await video.play();

      setCameraActive(true);
      setCameraStarting(false);

      // Initialize MediaPipe HandLandmarker in parallel
      if (!trackerRef.current) {
        trackerRef.current = new HandTrackerService();
      }
      if (!modelReadyRef.current) {
        setModelStatus('loading');
        trackerRef.current
          .init()
          .then(() => {
            modelReadyRef.current = true;
            setModelStatus('ready');
          })
          .catch(() => {
            setModelStatus('error');
          });
      }
    } catch (err) {
      setCameraStarting(false);
      setCameraActive(false);
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to access webcam. Please check camera permissions.';
      setCameraError(message);
    }
  }, [cameraStarting]);

  const handleToggleCamera = useCallback(() => {
    if (cameraActive) {
      stopCamera();
    } else {
      void startCamera();
    }
  }, [cameraActive, startCamera, stopCamera]);

  const handleChangeInputSource = useCallback(
    (source: 'webcam' | 'virtual') => {
      setInputSource(source);
      if (source === 'virtual') {
        setCameraError(null);
        // Capture clean virtual plate for invisibility effect
        if (virtualSceneRef.current && rendererRef.current) {
          const clean = virtualSceneRef.current.renderFrame(0, false);
          rendererRef.current.captureBackgroundPlate(clean);
          setHasBackgroundPlate(true);
        }
      }
    },
    []
  );

  const performBackgroundCapture = useCallback(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;

    if (inputSourceRef.current === 'webcam' && cameraActiveRef.current && videoRef.current) {
      if (videoRef.current.readyState >= 2) {
        renderer.captureBackgroundPlate(videoRef.current);
        setHasBackgroundPlate(true);
      }
    } else if (virtualSceneRef.current) {
      const clean = virtualSceneRef.current.renderFrame(0, false);
      renderer.captureBackgroundPlate(clean);
      setHasBackgroundPlate(true);
    }
  }, []);

  const handleCaptureBackground = useCallback(
    (delayed: boolean) => {
      if (!delayed) {
        performBackgroundCapture();
        return;
      }
      if (bgCountdown !== null) return;
      setBgCountdown(3);
    },
    [bgCountdown, performBackgroundCapture]
  );

  // Countdown timer for 3-second delayed background capture
  useEffect(() => {
    if (bgCountdown === null) return;
    if (bgCountdown <= 0) {
      performBackgroundCapture();
      setBgCountdown(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setBgCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [bgCountdown, performBackgroundCapture]);

  // Cleanup camera and MediaPipe on unmount
  useEffect(() => {
    return () => {
      stopCamera();
      trackerRef.current?.dispose();
    };
  }, [stopCamera]);

  // Main 60fps CV + WebGL2 rendering loop
  useEffect(() => {
    let rafId = 0;
    let frameCount = 0;
    let fpsAccumStart = performance.now();
    let currentFps = 0;
    let lastTelemetryPush = 0;
    const startTime = performance.now();

    const applyDwellGesture = (
      portalId: 'A' | 'B',
      gesture: DetectedGesture,
      now: number
    ): { progress: number; label: string | null } => {
      const tracker = dwellRef.current[portalId];

      const actionGestures: DetectedGesture[] = [
        'one_finger',
        'two_fingers',
        'three_fingers',
        'four_fingers',
        'fist',
      ];

      if (!gesturesEnabledRef.current || !actionGestures.includes(gesture)) {
        tracker.gesture = 'none';
        tracker.startedAt = 0;
        return { progress: 0, label: null };
      }

      if (now < tracker.cooldownUntil) {
        return { progress: 0, label: null };
      }

      if (tracker.gesture !== gesture) {
        tracker.gesture = gesture;
        tracker.startedAt = now;
      }

      const requiredMs = gesture === 'fist' ? 580 : 440;
      const elapsed = now - tracker.startedAt;
      const progress = Math.min(1, elapsed / requiredMs);

      const labelMap: Record<string, string> = {
        one_finger: 'Circle',
        two_fingers: 'Hexagon',
        three_fingers: 'Star',
        four_fingers: 'Next Effect',
        fist: (portalId === 'A' ? portalARef.current.locked : portalBRef.current.locked)
          ? 'Unlock'
          : 'Lock',
      };

      if (progress >= 1) {
        tracker.cooldownUntil = now + 900;
        tracker.gesture = 'none';

        const currentPortal = portalId === 'A' ? portalARef.current : portalBRef.current;

        if (gesture === 'fist') {
          updatePortalState(portalId, { locked: !currentPortal.locked });
        } else if (!currentPortal.locked) {
          if (gesture === 'one_finger') {
            updatePortalState(portalId, { shape: 'circle' as PortalShape });
          } else if (gesture === 'two_fingers') {
            updatePortalState(portalId, { shape: 'hexagon' as PortalShape });
          } else if (gesture === 'three_fingers') {
            updatePortalState(portalId, { shape: 'star' as PortalShape });
          } else if (gesture === 'four_fingers') {
            const idx = PORTAL_EFFECTS.findIndex((e) => e.id === currentPortal.effect);
            const nextEffect =
              PORTAL_EFFECTS[(idx + 1) % PORTAL_EFFECTS.length].id as PortalEffect;
            updatePortalState(portalId, { effect: nextEffect });
          }
        }
        return { progress: 0, label: null };
      }

      return { progress, label: labelMap[gesture] ?? null };
    };

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);

      const renderer = rendererRef.current;
      const overlayCanvas = overlayCanvasRef.current;
      if (!renderer || !overlayCanvas) return;

      const elapsedSec = (now - startTime) * 0.001;
      let texSource: TexImageSource | null = null;
      let width = 1280;
      let height = 720;
      const trackedHands: TrackedHandInfo[] = [];

      if (
        inputSourceRef.current === 'webcam' &&
        cameraActiveRef.current &&
        videoRef.current &&
        videoRef.current.readyState >= 2
      ) {
        const video = videoRef.current;
        width = video.videoWidth || 1280;
        height = video.videoHeight || 720;
        texSource = video;

        // Run MediaPipe Hand Tracking
        if (modelReadyRef.current && trackerRef.current) {
          const result = trackerRef.current.detectVideoFrame(video, now);
          if (result && result.landmarks.length > 0) {
            const analyses = result.landmarks.map((lm, i) => ({
              landmarks: lm,
              handedness: result.handednesses[i]?.[0]?.categoryName ?? 'Hand',
              analysis: analyzeHandLandmarks(lm, mirrorRef.current),
            }));

            // Assign detected hands to Portal A & Portal B cleanly
            // Use nearest-neighbor continuity when 2 hands are present
            const assignments: Array<{
              portalId: 'A' | 'B';
              item: (typeof analyses)[number];
            }> = [];

            if (analyses.length === 1) {
              const single = analyses[0];
              const dA = Math.hypot(
                single.analysis.centerX - portalARef.current.x,
                single.analysis.centerY - portalARef.current.y
              );
              const dB = Math.hypot(
                single.analysis.centerX - portalBRef.current.x,
                single.analysis.centerY - portalBRef.current.y
              );
              const targetId: 'A' | 'B' = dA <= dB ? 'A' : 'B';
              assignments.push({ portalId: targetId, item: single });
            } else {
              const [h0, h1] = analyses;
              const costDirect =
                Math.hypot(h0.analysis.centerX - portalARef.current.x, h0.analysis.centerY - portalARef.current.y) +
                Math.hypot(h1.analysis.centerX - portalBRef.current.x, h1.analysis.centerY - portalBRef.current.y);
              const costSwapped =
                Math.hypot(h1.analysis.centerX - portalARef.current.x, h1.analysis.centerY - portalARef.current.y) +
                Math.hypot(h0.analysis.centerX - portalBRef.current.x, h0.analysis.centerY - portalBRef.current.y);

              if (costDirect <= costSwapped) {
                assignments.push({ portalId: 'A', item: h0 });
                assignments.push({ portalId: 'B', item: h1 });
              } else {
                assignments.push({ portalId: 'A', item: h1 });
                assignments.push({ portalId: 'B', item: h0 });
              }
            }

            const alpha = 1 - smoothingRef.current * 0.85;

            for (const { portalId, item } of assignments) {
              const pRef = portalId === 'A' ? portalARef : portalBRef;
              const { analysis } = item;

              const dwell = applyDwellGesture(portalId, analysis.gesture, now);

              if (!pRef.current.locked) {
                const nextX =
                  pRef.current.x + (analysis.centerX - pRef.current.x) * alpha;
                const nextY =
                  pRef.current.y + (analysis.centerY - pRef.current.y) * alpha;

                let nextRadius = pRef.current.radius;
                if (
                  analysis.gesture === 'pinch' ||
                  analysis.gesture === 'open_palm'
                ) {
                  nextRadius =
                    pRef.current.radius +
                    (analysis.suggestedRadius - pRef.current.radius) * alpha;
                }

                pRef.current = {
                  ...pRef.current,
                  x: nextX,
                  y: nextY,
                  radius: nextRadius,
                };
              }

              trackedHands.push({
                portalId,
                handedness: item.handedness,
                landmarks: item.landmarks,
                centerX: analysis.centerX,
                centerY: analysis.centerY,
                pinchDistance: analysis.pinchDistance,
                normalizedPinch: analysis.normalizedPinch,
                gesture: analysis.gesture,
                dwellProgress: dwell.progress,
                dwellLabel: dwell.label,
              });
            }
          }
        }
      } else if (virtualSceneRef.current) {
        texSource = virtualSceneRef.current.renderFrame(elapsedSec, true);
        width = 1280;
        height = 720;
      }

      frameSizeRef.current = { width, height };

      if (texSource) {
        renderer.render(
          texSource,
          width,
          height,
          portalARef.current,
          portalBRef.current,
          inputSourceRef.current === 'webcam' ? mirrorRef.current : false,
          elapsedSec
        );
      }

      if (overlayCanvas.width !== width || overlayCanvas.height !== height) {
        overlayCanvas.width = width;
        overlayCanvas.height = height;
      }
      const ctx = overlayCanvas.getContext('2d');
      if (ctx) {
        drawHandOverlay(
          ctx,
          width,
          height,
          trackedHands,
          mirrorRef.current,
          showLandmarksRef.current && inputSourceRef.current === 'webcam'
        );
      }

      // Measure real FPS & push throttled UI telemetry
      frameCount++;
      if (now - fpsAccumStart >= 500) {
        currentFps = Math.round((frameCount * 1000) / (now - fpsAccumStart));
        frameCount = 0;
        fpsAccumStart = now;
      }

      if (now - lastTelemetryPush >= 100) {
        lastTelemetryPush = now;
        const handA = trackedHands.find((h) => h.portalId === 'A');
        const handB = trackedHands.find((h) => h.portalId === 'B');
        if (handA) {
          setPortalA(portalARef.current);
        }
        if (handB) {
          setPortalB(portalBRef.current);
        }
        setTelemetry({
          fps: currentFps,
          handsCount: trackedHands.length,
          handAGesture: handA ? formatGestureName(handA.gesture) : null,
          handBGesture: handB ? formatGestureName(handB.gesture) : null,
          portalACoords: {
            x: Math.round(portalARef.current.x * width),
            y: Math.round(portalARef.current.y * height),
            r: Math.round(portalARef.current.radius * height),
          },
          portalBCoords: {
            x: Math.round(portalBRef.current.x * width),
            y: Math.round(portalBRef.current.y * height),
            r: Math.round(portalBRef.current.radius * height),
          },
        });
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [updatePortalState]);

  // Direct pointer interaction (drag portals + scroll to resize)
  const getNormalizedPointer = (
    e: React.PointerEvent<HTMLCanvasElement> | React.WheelEvent<HTMLCanvasElement>
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(0.98, Math.max(0.02, (e.clientX - rect.left) / rect.width));
    const y = Math.min(0.98, Math.max(0.02, (e.clientY - rect.top) / rect.height));
    return { x, y, aspect: rect.width / Math.max(rect.height, 1) };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y, aspect } = getNormalizedPointer(e);
    const pA = portalARef.current;
    const pB = portalBRef.current;

    const distA = Math.hypot((x - pA.x) * aspect, y - pA.y);
    const distB = Math.hypot((x - pB.x) * aspect, y - pB.y);

    let target: 'A' | 'B' | null = null;
    if (pB.active && distB <= pB.radius * 1.15 && distB <= distA) {
      target = 'B';
    } else if (pA.active && distA <= pA.radius * 1.15) {
      target = 'A';
    } else if (pB.active && distB <= pB.radius * 1.15) {
      target = 'B';
    } else {
      target = distA <= distB ? 'A' : 'B';
    }

    if (target) {
      setSelectedPortalId(target);
      setDraggingPortal(target);
      e.currentTarget.setPointerCapture(e.pointerId);
      updatePortalState(target, { x, y });
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingPortal) return;
    const { x, y } = getNormalizedPointer(e);
    updatePortalState(draggingPortal, { x, y });
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingPortal) return;
    setDraggingPortal(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleCanvasWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const { x, y, aspect } = getNormalizedPointer(e);
    const pA = portalARef.current;
    const pB = portalBRef.current;
    const distA = Math.hypot((x - pA.x) * aspect, y - pA.y);
    const distB = Math.hypot((x - pB.x) * aspect, y - pB.y);

    const targetId =
      distA <= pA.radius * 1.25
        ? 'A'
        : distB <= pB.radius * 1.25
        ? 'B'
        : selectedPortalId;

    const current = targetId === 'A' ? pA : pB;
    const delta = e.deltaY < 0 ? 0.014 : -0.014;
    const nextRadius = Math.min(0.38, Math.max(0.07, current.radius + delta));
    updatePortalState(targetId, { radius: nextRadius });
  };

  const handleSaveSnapshot = () => {
    const glCanvas = glCanvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    if (!glCanvas) return;

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = glCanvas.width;
    exportCanvas.height = glCanvas.height;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(glCanvas, 0, 0);
    if (overlayCanvas) {
      ctx.drawImage(overlayCanvas, 0, 0);
    }

    const link = document.createElement('a');
    link.download = `aperture-vision-${Date.now()}.png`;
    link.href = exportCanvas.toDataURL('image/png');
    link.click();
  };

  const getEffectLabel = (effect: PortalEffect) =>
    PORTAL_EFFECTS.find((e) => e.id === effect)?.label ?? effect;

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#07090E] text-slate-100 overflow-x-hidden">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        cameraActive={cameraActive}
        cameraStarting={cameraStarting}
        onToggleCamera={handleToggleCamera}
      />

      {activeView !== 'stage' ? (
        <ReferenceView
          mode={activeView}
          onReturnToStage={() => setActiveView('stage')}
        />
      ) : (
        <main className="flex-1 flex flex-col-reverse lg:flex-row min-h-0">
          <ControlSidebar
            selectedPortalId={selectedPortalId}
            onSelectPortal={setSelectedPortalId}
            portalA={portalA}
            portalB={portalB}
            onUpdatePortal={updatePortalState}
            inputSource={inputSource}
            onChangeInputSource={handleChangeInputSource}
            mirror={mirror}
            onToggleMirror={() => setMirror((v) => !v)}
            showLandmarks={showLandmarks}
            onToggleLandmarks={() => setShowLandmarks((v) => !v)}
            gesturesEnabled={gesturesEnabled}
            onToggleGestures={() => setGesturesEnabled((v) => !v)}
            smoothing={smoothing}
            onChangeSmoothing={setSmoothing}
            hasBackgroundPlate={hasBackgroundPlate}
            bgCountdown={bgCountdown}
            onCaptureBackground={handleCaptureBackground}
          />

          {/* Primary Optical Viewport Stage */}
          <section className="flex-1 flex flex-col min-w-0 bg-[#07090E]">
            {/* Viewport Top Utility Strip */}
            <div className="h-11 shrink-0 px-4 border-b border-slate-800/80 flex items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-3 font-mono tabular-nums text-slate-300 truncate">
                <span>{telemetry.fps} FPS</span>
                <span className="text-slate-600" aria-hidden="true">
                  /
                </span>
                <span>
                  {inputSource === 'webcam'
                    ? cameraActive
                      ? `${telemetry.handsCount} ${
                          telemetry.handsCount === 1 ? 'Hand' : 'Hands'
                        } Tracked`
                      : 'Camera Standby'
                    : 'Virtual Optics Stage'}
                </span>
                {inputSource === 'webcam' && cameraActive && modelStatus === 'loading' && (
                  <>
                    <span className="text-slate-600" aria-hidden="true">
                      /
                    </span>
                    <span className="text-amber-300">Loading Hand Tracker...</span>
                  </>
                )}
                {modelStatus === 'error' && (
                  <>
                    <span className="text-slate-600" aria-hidden="true">
                      /
                    </span>
                    <span className="text-rose-400">Hand Tracker Unavailable</span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCaptureBackground(false)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border border-slate-800 bg-[#0D121C] text-slate-300 hover:text-slate-100 hover:border-slate-700 transition-colors whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Capture Background</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveSnapshot}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border border-slate-800 bg-[#0D121C] text-slate-300 hover:text-slate-100 hover:border-slate-700 transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Save Frame</span>
                </button>
              </div>
            </div>

            {/* Interactive Canvas Container */}
            <div className="flex-1 relative flex items-center justify-center p-3 lg:p-5 min-h-[340px] overflow-hidden">
              <video
                ref={videoRef}
                playsInline
                muted
                className="hidden"
              />

              <div className="relative w-full h-full max-w-full max-h-full aspect-video rounded-md overflow-hidden border border-slate-800 bg-[#0B0F18] flex items-center justify-center">
                <canvas
                  ref={glCanvasRef}
                  className="w-full h-full object-contain block"
                />
                <canvas
                  ref={overlayCanvasRef}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                  onWheel={handleCanvasWheel}
                  className="absolute inset-0 w-full h-full object-contain cursor-crosshair touch-none"
                />

                {/* Background Capture Countdown Overlay */}
                {bgCountdown !== null && (
                  <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-xs font-medium text-slate-300">
                      Step clear of frame for background plate
                    </span>
                    <span className="text-5xl font-mono font-semibold text-cyan-400 mt-2 tabular-nums">
                      {bgCountdown}
                    </span>
                  </div>
                )}

                {/* Standby Prompt when Webcam Selected & Not Yet Active */}
                {inputSource === 'webcam' && !cameraActive && (
                  <div className="absolute inset-0 bg-[#07090E]/82 flex items-center justify-center p-6">
                    <div className="max-w-md w-full border border-slate-800 bg-[#0D121C] rounded-md p-6 text-center space-y-4">
                      <div className="space-y-1.5">
                        <h1 className="text-lg font-semibold text-slate-100">
                          Start Two-Hand Portal Tracking
                        </h1>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          Enable your webcam to control two independent portals
                          with MediaPipe hand landmarks, pinch resizing, and
                          real-time shaders.
                        </p>
                      </div>

                      {cameraError && (
                        <div className="p-3 rounded border border-rose-500/40 bg-rose-950/30 text-xs text-rose-200 text-left">
                          {cameraError}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={startCamera}
                          disabled={cameraStarting}
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors whitespace-nowrap"
                        >
                          <Video className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {cameraStarting ? 'Starting Camera...' : 'Enable Webcam'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleChangeInputSource('virtual')}
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap"
                        >
                          <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Launch Virtual Stage</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Coordinate & Portal State Strip */}
            <div className="shrink-0 border-t border-slate-800/80 bg-[#0A0E17] px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs font-mono tabular-nums">
              <div className="flex items-center gap-2.5 text-slate-300">
                <span className="font-sans font-semibold text-cyan-400">
                  Portal A
                </span>
                <span className="text-slate-500">·</span>
                <span>
                  ({telemetry.portalACoords.x}, {telemetry.portalACoords.y})
                </span>
                <span className="text-slate-500">·</span>
                <span>r {telemetry.portalACoords.r}px</span>
                <span className="text-slate-500">·</span>
                <span className="font-sans text-slate-200 capitalize">
                  {portalA.shape}
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-sans text-slate-200">
                  {getEffectLabel(portalA.effect)}
                </span>
                {telemetry.handAGesture && (
                  <>
                    <span className="text-slate-500">·</span>
                    <span className="font-sans text-cyan-300">
                      {telemetry.handAGesture}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2.5 text-slate-300">
                <span className="font-sans font-semibold text-amber-400">
                  Portal B
                </span>
                <span className="text-slate-500">·</span>
                <span>
                  ({telemetry.portalBCoords.x}, {telemetry.portalBCoords.y})
                </span>
                <span className="text-slate-500">·</span>
                <span>r {telemetry.portalBCoords.r}px</span>
                <span className="text-slate-500">·</span>
                <span className="font-sans text-slate-200 capitalize">
                  {portalB.shape}
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-sans text-slate-200">
                  {getEffectLabel(portalB.effect)}
                </span>
                {telemetry.handBGesture && (
                  <>
                    <span className="text-slate-500">·</span>
                    <span className="font-sans text-amber-300">
                      {telemetry.handBGesture}
                    </span>
                  </>
                )}
              </div>
            </div>
          </section>
        </main>
      )}
    </div>
  );
}
