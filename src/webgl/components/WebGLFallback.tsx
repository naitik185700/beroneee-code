'use client';

import { useState } from 'react';
import Image from 'next/image';

export interface WebGLFallbackProps {
  frontTextureUrl: string;
  underlayerTextureUrl: string;
  progress: number;
  onProgressChange?: (value: number) => void;
  reason?: 'unsupported' | 'context-lost' | 'error';
  className?: string;
}

/**
 * Graceful monochrome editorial fallback when WebGL is unavailable,
 * fails to initialize, or loses context. Preserves both Adventurer and
 * Historian layers with an accessible interactive reveal scrubber.
 */
export function WebGLFallback({
  frontTextureUrl,
  underlayerTextureUrl,
  progress,
  onProgressChange,
  reason = 'unsupported',
  className = '',
}: WebGLFallbackProps) {
  const [uncontrolledProgress, setUncontrolledProgress] = useState(progress);
  const currentProgress = onProgressChange ? progress : uncontrolledProgress;
  const clamped = Math.max(0, Math.min(1, currentProgress));
  const revealPercent = Math.round(clamped * 100);

  const handleChange = (next: number) => {
    if (onProgressChange) {
      onProgressChange(next);
    } else {
      setUncontrolledProgress(next);
    }
  };

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-neutral-100 text-neutral-950 ${className}`}
      role="region"
      aria-label="BERONEE editorial fabric reveal fallback view"
    >
      {/* Historian underlayer */}
      <div className="absolute inset-0">
        <Image
          src={underlayerTextureUrl}
          alt="HISTORIAN — monochrome archival architectural drawings"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
      </div>

      {/* Adventurer layer clipped cleanly left-to-right */}
      <div
        className="absolute inset-0 transition-[clip-path] duration-150 ease-out"
        style={{
          clipPath: `inset(0 ${revealPercent}% 0 0)`,
        }}
      >
        <Image
          src={frontTextureUrl}
          alt="ADVENTURER — desert sandstone editorial"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        {/* Subtle vertical crease line indicating the folded edge */}
        {clamped > 0.01 && clamped < 0.99 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-black/30 via-black/10 to-transparent"
          />
        )}
      </div>

      {/* Quiet status notice */}
      <div className="pointer-events-none absolute right-6 top-20 z-10 border border-neutral-900/15 bg-white/85 px-3 py-1.5 text-[10px] uppercase tracking-[0.22em] text-neutral-700 backdrop-blur-sm">
        {reason === 'context-lost'
          ? 'WebGL context interrupted — 2D editorial view active'
          : reason === 'error'
            ? '3D renderer unavailable — 2D editorial view active'
            : '2D editorial fallback — WebGL unavailable'}
      </div>

      {/* Accessible scrub control if parent does not already control progress */}
      <div className="absolute bottom-24 left-1/2 z-10 flex w-[min(360px,calc(100%-3rem))] -translate-x-1/2 items-center gap-3 border border-neutral-900/15 bg-white/90 px-4 py-2.5 backdrop-blur-sm">
        <label
          htmlFor="fallback-reveal-range"
          className="shrink-0 text-[10px] uppercase tracking-[0.2em] text-neutral-600"
        >
          Peel
        </label>
        <input
          id="fallback-reveal-range"
          type="range"
          min={0}
          max={100}
          step={1}
          value={revealPercent}
          onChange={(e) => handleChange(Number(e.target.value) / 100)}
          className="beronee-slider flex-1"
          style={
            {
              '--control-value': revealPercent,
              '--attr-min': 0,
              '--attr-max': 100,
            } as React.CSSProperties
          }
          aria-valuetext={`${revealPercent}% revealed`}
        />
        <span className="w-9 text-right font-mono text-[10px] text-neutral-800">
          {revealPercent}%
        </span>
      </div>
    </div>
  );
}
