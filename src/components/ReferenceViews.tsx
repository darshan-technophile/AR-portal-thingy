import React from 'react';
import { ArrowDown, ArrowLeft, Circle, Hexagon, Star } from 'lucide-react';

interface ReferenceViewProps {
  mode: 'gestures' | 'pipeline';
  onReturnToStage: () => void;
}

export const ReferenceView: React.FC<ReferenceViewProps> = ({
  mode,
  onReturnToStage,
}) => {
  if (mode === 'gestures') {
    const gestures = [
      {
        posture: 'Thumb & Index Pinch',
        action: 'Resize Portal',
        detail:
          'Bring thumb tip and index tip closer to shrink the portal aperture, or spread them apart to expand up to 340 px. Scaling is normalized against palm size so distance from the camera stays consistent.',
      },
      {
        posture: 'Open Palm',
        action: 'Smooth Portal Translation',
        detail:
          'Move either hand freely across the frame to guide its assigned portal. Left hand controls Portal A (Cyan) and right hand controls Portal B (Amber) independently.',
      },
      {
        posture: '1 Finger Extended',
        action: 'Switch to Circle Portal',
        detail:
          'Hold up only the index finger for 0.45 s until the confirmation ring completes around your fingertip.',
      },
      {
        posture: '2 Fingers Extended',
        action: 'Switch to Hexagon Portal',
        detail:
          'Hold a two-finger peace posture for 0.45 s to morph that hand’s portal into a regular hexagon.',
      },
      {
        posture: '3 Fingers Extended',
        action: 'Switch to Star Portal',
        detail:
          'Hold three fingers up for 0.45 s to morph that hand’s portal into a 5-pointed star.',
      },
      {
        posture: '4 Fingers Extended',
        action: 'Cycle Visual Effect',
        detail:
          'Hold four fingers up (thumb tucked) for 0.45 s to step through Background Reveal, Swirl, Thermal Vision, Pixelation, Neon Edge, and Grayscale.',
      },
      {
        posture: 'Closed Fist',
        action: 'Lock or Unlock Portal',
        detail:
          'Hold a closed fist for 0.55 s to freeze a portal in place so you can lower your hand. Repeat to release.',
      },
    ];

    return (
      <div className="flex-1 overflow-y-auto p-6 lg:p-10 bg-[#07090E]">
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-6">
            <div>
              <h1 className="text-2xl font-semibold text-slate-100">
                Two-Hand Gesture Reference
              </h1>
              <p className="text-sm text-slate-400 mt-1.5 max-w-2xl">
                Each hand independently tracks and modulates its own portal in
                real time. Dwell confirmation prevents accidental switching
                during rapid movement.
              </p>
            </div>
            <button
              type="button"
              onClick={onReturnToStage}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Return to Stage</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {gestures.map((g) => (
              <div
                key={g.posture}
                className="p-5 rounded-md border border-slate-800 bg-[#0D121C] space-y-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-slate-100">
                    {g.posture}
                  </span>
                  <span className="text-xs font-mono text-cyan-400">
                    {g.action}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {g.detail}
                </p>
              </div>
            ))}
          </div>

          <div className="p-5 rounded-md border border-slate-800 bg-[#0D121C] flex flex-wrap items-center justify-between gap-6">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-slate-100">
                Supported Portal Geometries
              </h2>
              <p className="text-xs text-slate-400">
                Rendered with exact analytical Signed Distance Functions (SDF)
                for crisp anti-aliased optical borders.
              </p>
            </div>
            <div className="flex items-center gap-6 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Circle className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                <span>Circle</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Hexagon className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <span>Hexagon</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Star className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                <span>5-Point Star</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const stages = [
    {
      step: '01',
      title: 'Webcam Capture',
      detail:
        'Streams 1280×720 RGB video at up to 60 fps via getUserMedia into an off-screen HTMLVideoElement and WebGL2 texture unit.',
    },
    {
      step: '02',
      title: 'MediaPipe Hand Tracking',
      detail:
        'Runs the self-hosted MediaPipe HandLandmarker WASM + GPU delegate model to locate up to two hands simultaneously.',
    },
    {
      step: '03',
      title: 'Two-Hand Landmark Detection',
      detail:
        'Extracts 21 3D hand coordinates per hand and matches left/right hands consistently to Portal A and Portal B.',
    },
    {
      step: '04',
      title: 'Gesture Recognition',
      detail:
        'Computes scale-normalized thumb-to-index pinch distance and wrist-to-fingertip extension ratios with a 450 ms dwell filter.',
    },
    {
      step: '05',
      title: 'Portal Position & Size',
      detail:
        'Applies exponential moving-average smoothing to portal coordinates and radius for fluid, jitter-free motion.',
    },
    {
      step: '06',
      title: 'WebGL2 Visual Effects & Output',
      detail:
        'Evaluates dual SDF portal masks and fragment shaders (Background Reveal, Swirl, Thermal, Pixelation, Neon Edge, Grayscale) in a single GPU pass.',
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-10 bg-[#07090E]">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <h1 className="text-2xl font-semibold text-slate-100">
              Real-Time Processing Pipeline
            </h1>
            <p className="text-sm text-slate-400 mt-1.5">
              End-to-end client-side computer vision and GPU shader compositing
              architecture running locally in your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onReturnToStage}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Return to Stage</span>
          </button>
        </div>

        <div className="space-y-3">
          {stages.map((stage, idx) => (
            <React.Fragment key={stage.step}>
              <div className="p-4 rounded-md border border-slate-800 bg-[#0D121C] flex items-start gap-4">
                <span className="font-mono text-xs text-cyan-400 pt-0.5 tabular-nums">
                  {stage.step}
                </span>
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold text-slate-100">
                    {stage.title}
                  </h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {stage.detail}
                  </p>
                </div>
              </div>
              {idx < stages.length - 1 && (
                <div className="flex justify-center text-slate-600">
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};
