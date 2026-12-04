import React from 'react';
import { Video, VideoOff } from 'lucide-react';

export type ActiveNavView = 'stage' | 'gestures' | 'pipeline';

interface TopBarProps {
  activeView: ActiveNavView;
  onSelectView: (view: ActiveNavView) => void;
  cameraActive: boolean;
  cameraStarting: boolean;
  onToggleCamera: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onSelectView,
  cameraActive,
  cameraStarting,
  onToggleCamera,
}) => {
  const navItems: Array<{ id: ActiveNavView; label: string }> = [
    { id: 'stage', label: 'Stage' },
    { id: 'gestures', label: 'Gestures' },
    { id: 'pipeline', label: 'Pipeline' },
  ];

  return (
    <header className="h-14 shrink-0 border-b border-slate-800/90 bg-[#0A0E17] px-5 flex items-center justify-between gap-8">
      {/* Zone 1: Single-element Brand Wordmark */}
      <button
        type="button"
        onClick={() => onSelectView('stage')}
        className="text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm"
      >
        Aperture Vision
      </button>

      {/* Zone 2: Concise single-line navigation links */}
      <nav aria-label="Primary navigation" className="flex items-center gap-6">
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm ${
                isActive
                  ? 'text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-cyan-400"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single Primary Action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onToggleCamera}
          disabled={cameraStarting}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
            cameraActive
              ? 'bg-slate-800 text-slate-100 hover:bg-slate-700 border border-slate-700'
              : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
          } disabled:opacity-60`}
        >
          {cameraActive ? (
            <>
              <VideoOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Stop Camera</span>
            </>
          ) : (
            <>
              <Video className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{cameraStarting ? 'Starting...' : 'Start Camera'}</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
};
