'use client';

import { useState } from 'react';

export interface FabricControlsProps {
  progress: number;
  curlRadius: number;
  axisAngle: number;
  rippleStrength: number;
  scrollEnabled: boolean;
  dragEnabled: boolean;
  onProgressChange: (value: number) => void;
  onCurlRadiusChange: (value: number) => void;
  onAxisAngleChange: (value: number) => void;
  onRippleStrengthChange: (value: number) => void;
  onScrollToggle: (enabled: boolean) => void;
  onDragToggle: (enabled: boolean) => void;
  onReset: () => void;
  /** Explicitly show controls in production (e.g., on the demo page). */
  forceVisible?: boolean;
  className?: string;
}

const ANGLE_PRESETS = [
  { label: 'Horizontal', angle: 0 },
  { label: 'Diagonal', angle: 34 },
  { label: 'Steep', angle: 58 },
  { label: 'Vertical', angle: 90 },
] as const;

/**
 * Minimal Swiss-editorial monochrome controls panel.
 * Hidden automatically in production builds unless `forceVisible` is set.
 */
export function FabricControls({
  progress,
  curlRadius,
  axisAngle,
  rippleStrength,
  scrollEnabled,
  dragEnabled,
  onProgressChange,
  onCurlRadiusChange,
  onAxisAngleChange,
  onRippleStrengthChange,
  onScrollToggle,
  onDragToggle,
  onReset,
  forceVisible = false,
  className = '',
}: FabricControlsProps) {
  const [expanded, setExpanded] = useState(true);

  if (!forceVisible && process.env.NODE_ENV === 'production') {
    return null;
  }

  const progressPct = Math.round(progress * 100);
  const radiusVal = Number(curlRadius.toFixed(2));
  const rippleVal = Number(rippleStrength.toFixed(2));

  return (
    <aside
      aria-label="Fabric transition controls"
      className={`fixed bottom-16 right-5 z-40 w-[min(320px,calc(100vw-2.5rem))] border border-neutral-900/15 bg-white/92 text-neutral-950 backdrop-blur-md sm:bottom-[4.5rem] ${className}`}
    >
      {/* Header bar */}
      <div className="flex items-center justify-between border-b border-neutral-900/10 px-4 py-2.5">
        <span className="text-[10px] font-medium uppercase tracking-[0.26em] text-neutral-700">
          Atelier Controls
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onReset}
            className="text-[10px] uppercase tracking-[0.2em] text-neutral-500 transition-colors hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="text-[10px] uppercase tracking-[0.2em] text-neutral-700 transition-colors hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
          >
            {expanded ? 'Hide' : 'Show'}
          </button>
        </div>
      </div>

      {/* Compact progress always accessible */}
      <div className="px-4 py-3">
        <div className="mb-1 flex items-center justify-between">
          <label
            htmlFor="fabric-progress-slider"
            className="text-[10px] uppercase tracking-[0.2em] text-neutral-600"
          >
            Roll Progress
          </label>
          <span className="font-mono text-[11px] tabular-nums text-neutral-950">
            {progressPct}%
          </span>
        </div>
        <input
          id="fabric-progress-slider"
          type="range"
          min={0}
          max={100}
          step={1}
          value={progressPct}
          onChange={(e) => {
            if (scrollEnabled) onScrollToggle(false);
            onProgressChange(Number(e.target.value) / 100);
          }}
          aria-valuetext={`${progressPct}% rolled`}
          className="beronee-slider w-full"
          style={
            {
              '--control-value': progressPct,
              '--attr-min': 0,
              '--attr-max': 100,
            } as React.CSSProperties
          }
        />

        {expanded && (
          <div className="mt-3 space-y-3 border-t border-neutral-900/10 pt-3">
            {/* Curl Radius */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  htmlFor="fabric-radius-slider"
                  className="text-[10px] uppercase tracking-[0.2em] text-neutral-600"
                >
                  Curl Radius
                </label>
                <span className="font-mono text-[11px] tabular-nums text-neutral-950">
                  {radiusVal.toFixed(2)}
                </span>
              </div>
              <input
                id="fabric-radius-slider"
                type="range"
                min={0.12}
                max={0.42}
                step={0.01}
                value={radiusVal}
                onChange={(e) => onCurlRadiusChange(Number(e.target.value))}
                aria-valuetext={`${radiusVal.toFixed(2)}`}
                className="beronee-slider w-full"
                style={
                  {
                    '--control-value': radiusVal,
                    '--attr-min': 0.12,
                    '--attr-max': 0.42,
                  } as React.CSSProperties
                }
              />
            </div>

            {/* Axis Angle */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  htmlFor="fabric-angle-slider"
                  className="text-[10px] uppercase tracking-[0.2em] text-neutral-600"
                >
                  Roll Axis
                </label>
                <span className="font-mono text-[11px] tabular-nums text-neutral-950">
                  {Math.round(axisAngle)}°
                </span>
              </div>
              <input
                id="fabric-angle-slider"
                type="range"
                min={-45}
                max={90}
                step={1}
                value={Math.round(axisAngle)}
                onChange={(e) => onAxisAngleChange(Number(e.target.value))}
                aria-valuetext={`${Math.round(axisAngle)} degrees`}
                className="beronee-slider w-full"
                style={
                  {
                    '--control-value': Math.round(axisAngle),
                    '--attr-min': -45,
                    '--attr-max': 90,
                  } as React.CSSProperties
                }
              />
              <div className="mt-1.5 grid grid-cols-4 gap-1">
                {ANGLE_PRESETS.map((preset) => {
                  const active = Math.abs(axisAngle - preset.angle) < 1;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => onAxisAngleChange(preset.angle)}
                      className={`border py-1 text-[9px] uppercase tracking-[0.14em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 ${
                        active
                          ? 'border-neutral-950 bg-neutral-950 text-white'
                          : 'border-neutral-900/15 bg-white text-neutral-600 hover:border-neutral-900/40 hover:text-neutral-950'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ripple Strength */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  htmlFor="fabric-ripple-slider"
                  className="text-[10px] uppercase tracking-[0.2em] text-neutral-600"
                >
                  Cloth Ripple
                </label>
                <span className="font-mono text-[11px] tabular-nums text-neutral-950">
                  {rippleVal.toFixed(2)}
                </span>
              </div>
              <input
                id="fabric-ripple-slider"
                type="range"
                min={0}
                max={2}
                step={0.05}
                value={rippleVal}
                onChange={(e) => onRippleStrengthChange(Number(e.target.value))}
                aria-valuetext={`${rippleVal.toFixed(2)}`}
                className="beronee-slider w-full"
                style={
                  {
                    '--control-value': rippleVal,
                    '--attr-min': 0,
                    '--attr-max': 2,
                  } as React.CSSProperties
                }
              />
            </div>

            {/* Interaction mode toggles */}
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                aria-pressed={scrollEnabled}
                onClick={() => onScrollToggle(!scrollEnabled)}
                className={`border py-1.5 text-[10px] uppercase tracking-[0.2em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 ${
                  scrollEnabled
                    ? 'border-neutral-950 bg-neutral-950 text-white'
                    : 'border-neutral-900/20 bg-white text-neutral-700 hover:border-neutral-950'
                }`}
              >
                Scroll: {scrollEnabled ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                aria-pressed={dragEnabled}
                onClick={() => onDragToggle(!dragEnabled)}
                className={`border py-1.5 text-[10px] uppercase tracking-[0.2em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 ${
                  dragEnabled
                    ? 'border-neutral-950 bg-neutral-950 text-white'
                    : 'border-neutral-900/20 bg-white text-neutral-700 hover:border-neutral-950'
                }`}
              >
                Drag: {dragEnabled ? 'On' : 'Off'}
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
