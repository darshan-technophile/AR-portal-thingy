import React from 'react';
import {
  Camera,
  Circle,
  Eye,
  EyeOff,
  Hexagon,
  Lock,
  Monitor,
  Star,
  Unlock,
  Video,
} from 'lucide-react';
import {
  PORTAL_EFFECTS,
  PORTAL_SHAPES,
  PortalEffect,
  PortalShape,
  PortalState,
} from '../types/portal';

interface ControlSidebarProps {
  selectedPortalId: 'A' | 'B';
  onSelectPortal: (id: 'A' | 'B') => void;
  portalA: PortalState;
  portalB: PortalState;
  onUpdatePortal: (id: 'A' | 'B', patch: Partial<PortalState>) => void;
  inputSource: 'webcam' | 'virtual';
  onChangeInputSource: (source: 'webcam' | 'virtual') => void;
  mirror: boolean;
  onToggleMirror: () => void;
  showLandmarks: boolean;
  onToggleLandmarks: () => void;
  gesturesEnabled: boolean;
  onToggleGestures: () => void;
  smoothing: number;
  onChangeSmoothing: (val: number) => void;
  hasBackgroundPlate: boolean;
  bgCountdown: number | null;
  onCaptureBackground: (delayed: boolean) => void;
}

const ShapeIcon: React.FC<{ shape: PortalShape; className?: string }> = ({
  shape,
  className = 'w-4 h-4',
}) => {
  if (shape === 'circle') return <Circle className={className} aria-hidden="true" />;
  if (shape === 'hexagon') return <Hexagon className={className} aria-hidden="true" />;
  return <Star className={className} aria-hidden="true" />;
};

export const ControlSidebar: React.FC<ControlSidebarProps> = ({
  selectedPortalId,
  onSelectPortal,
  portalA,
  portalB,
  onUpdatePortal,
  inputSource,
  onChangeInputSource,
  mirror,
  onToggleMirror,
  showLandmarks,
  onToggleLandmarks,
  gesturesEnabled,
  onToggleGestures,
  smoothing,
  onChangeSmoothing,
  hasBackgroundPlate,
  bgCountdown,
  onCaptureBackground,
}) => {
  const activePortal = selectedPortalId === 'A' ? portalA : portalB;

  const updateActive = (patch: Partial<PortalState>) => {
    onUpdatePortal(activePortal.id, patch);
  };

  return (
    <aside className="w-full lg:w-[360px] shrink-0 border-t lg:border-t-0 lg:border-r border-slate-800/90 bg-[#0D121C] flex flex-col overflow-y-auto">
      {/* Input Mode & Dual Portal Overview */}
      <div className="p-4 border-b border-slate-800/90 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-400">Input Feed</span>
          <div className="inline-flex rounded-md bg-[#07090E] p-0.5 border border-slate-800">
            <button
              type="button"
              onClick={() => onChangeInputSource('webcam')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                inputSource === 'webcam'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Video className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Webcam</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeInputSource('virtual')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                inputSource === 'virtual'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Virtual Scene</span>
            </button>
          </div>
        </div>

        {/* Portal A / Portal B Selector Tabs */}
        <div>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-md bg-[#07090E] border border-slate-800">
            {[portalA, portalB].map((p) => {
              const isSelected = p.id === selectedPortalId;
              const accentClass =
                p.id === 'A' ? 'text-cyan-400' : 'text-amber-400';
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPortal(p.id)}
                  className={`flex items-center justify-between px-3 py-2 rounded text-left transition-colors ${
                    isSelected
                      ? 'bg-slate-800/90 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs font-semibold whitespace-nowrap">
                    <ShapeIcon shape={p.shape} className={`w-3.5 h-3.5 ${accentClass}`} />
                    <span>{p.label}</span>
                  </span>
                  <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {p.active ? 'On' : 'Off'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected Portal Configuration */}
      <div className="p-4 border-b border-slate-800/90 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              {activePortal.label} Controls
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {activePortal.id === 'A'
                ? 'Controlled by left hand or pointer'
                : 'Controlled by right hand or pointer'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => updateActive({ locked: !activePortal.locked })}
              title={activePortal.locked ? 'Unlock position' : 'Lock position'}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                activePortal.locked
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-[#07090E] border-slate-800 text-slate-300 hover:text-slate-100'
              }`}
            >
              {activePortal.locked ? (
                <>
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Locked</span>
                </>
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Free</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => updateActive({ active: !activePortal.active })}
              title={activePortal.active ? 'Hide portal' : 'Show portal'}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                activePortal.active
                  ? 'bg-slate-800 border-slate-700 text-slate-100'
                  : 'bg-[#07090E] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {activePortal.active ? (
                <>
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Visible</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hidden</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Shape Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">Geometry Shape</span>
            <span className="text-slate-500 font-mono">
              {PORTAL_SHAPES.find((s) => s.id === activePortal.shape)?.gestureHint}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {PORTAL_SHAPES.map((shape) => {
              const selected = activePortal.shape === shape.id;
              return (
                <button
                  key={shape.id}
                  type="button"
                  onClick={() => updateActive({ shape: shape.id })}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                    selected
                      ? activePortal.id === 'A'
                        ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-200'
                        : 'bg-amber-500/15 border-amber-500/50 text-amber-200'
                      : 'bg-[#07090E] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  <ShapeIcon shape={shape.id} className="w-3.5 h-3.5" />
                  <span>{shape.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Visual Effects Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">Visual Effect</span>
            <span className="text-slate-500 font-mono">4 fingers cycles</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {PORTAL_EFFECTS.map((effect) => {
              const selected = activePortal.effect === effect.id;
              return (
                <button
                  key={effect.id}
                  type="button"
                  onClick={() =>
                    updateActive({ effect: effect.id as PortalEffect })
                  }
                  className={`px-3 py-2 rounded border text-left transition-colors ${
                    selected
                      ? activePortal.id === 'A'
                        ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-100'
                        : 'bg-amber-500/15 border-amber-500/50 text-amber-100'
                      : 'bg-[#07090E] border-slate-800 text-slate-300 hover:border-slate-700 hover:text-slate-100'
                  }`}
                >
                  <div className="text-xs font-medium truncate">
                    {effect.label}
                  </div>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            {
              PORTAL_EFFECTS.find((e) => e.id === activePortal.effect)
                ?.shortDesc
            }
          </p>
        </div>

        {/* Effect Intensity Slider */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label
              htmlFor="intensity-slider"
              className="font-medium text-slate-300"
            >
              Effect Intensity
            </label>
            <span className="font-mono tabular-nums text-slate-200">
              {Math.round(activePortal.intensity * 100)}%
            </span>
          </div>
          <input
            id="intensity-slider"
            type="range"
            min={0.1}
            max={1}
            step={0.01}
            value={activePortal.intensity}
            onChange={(e) =>
              updateActive({ intensity: parseFloat(e.target.value) })
            }
            className="studio-slider w-full"
          />
        </div>

        {/* Portal Radius Slider */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="radius-slider" className="font-medium text-slate-300">
              Portal Aperture Radius
            </label>
            <span className="font-mono tabular-nums text-slate-200">
              {Math.round(activePortal.radius * 720)} px
            </span>
          </div>
          <input
            id="radius-slider"
            type="range"
            min={0.07}
            max={0.38}
            step={0.005}
            value={activePortal.radius}
            onChange={(e) =>
              updateActive({ radius: parseFloat(e.target.value) })
            }
            className="studio-slider w-full"
          />
        </div>
      </div>

      {/* Background Reveal Calibration & Tracking Options */}
      <div className="p-4 space-y-5">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">
              Background Plate (Invisibility)
            </span>
            <span
              className={`font-mono ${
                hasBackgroundPlate ? 'text-emerald-400' : 'text-slate-500'
              }`}
            >
              {hasBackgroundPlate ? 'Plate Stored' : 'Not Captured'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onCaptureBackground(false)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded border border-slate-700 bg-slate-800/80 text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Capture Now</span>
            </button>
            <button
              type="button"
              onClick={() => onCaptureBackground(true)}
              disabled={bgCountdown !== null}
              className="inline-flex items-center justify-center px-3 py-2 text-xs font-medium rounded border border-slate-800 bg-[#07090E] text-slate-300 hover:text-slate-100 hover:border-slate-700 transition-colors whitespace-nowrap disabled:opacity-60"
            >
              {bgCountdown !== null
                ? `Capturing in ${bgCountdown}s`
                : '3s Timer Capture'}
            </button>
          </div>
        </div>

        {/* Tracking Behavior */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between text-xs">
            <label
              htmlFor="smoothing-slider"
              className="font-medium text-slate-300"
            >
              Motion Smoothing
            </label>
            <span className="font-mono tabular-nums text-slate-200">
              {Math.round(smoothing * 100)}%
            </span>
          </div>
          <input
            id="smoothing-slider"
            type="range"
            min={0.1}
            max={0.9}
            step={0.05}
            value={smoothing}
            onChange={(e) => onChangeSmoothing(parseFloat(e.target.value))}
            className="studio-slider w-full"
          />

          <div className="space-y-2 pt-2">
            <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
              <span>Gesture Shape & Effect Switching</span>
              <input
                type="checkbox"
                checked={gesturesEnabled}
                onChange={onToggleGestures}
                className="h-4 w-4 accent-cyan-500 rounded border-slate-700 bg-slate-900"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
              <span>Show 21-Point Hand Landmarks</span>
              <input
                type="checkbox"
                checked={showLandmarks}
                onChange={onToggleLandmarks}
                className="h-4 w-4 accent-cyan-500 rounded border-slate-700 bg-slate-900"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
              <span>Mirror Camera Feed</span>
              <input
                type="checkbox"
                checked={mirror}
                onChange={onToggleMirror}
                className="h-4 w-4 accent-cyan-500 rounded border-slate-700 bg-slate-900"
              />
            </label>
          </div>
        </div>
      </div>
    </aside>
  );
};
