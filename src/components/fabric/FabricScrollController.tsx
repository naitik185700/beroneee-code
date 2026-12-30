'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export interface FabricScrollControllerProps {
  /** Whether scroll position drives the fabric roll progress. */
  enabled: boolean;
  /** External manual progress value (0–1) used when scroll mode is disabled. */
  manualProgress?: number;
  /** Scroll distance while the full-viewport editorial scene stays pinned. */
  scrollDistance?: string;
  /** Callback invoked with normalized progress [0, 1] on scroll updates. */
  onProgressChange: (progress: number) => void;
  /** Optional class name for the outer trigger container. */
  className?: string;
  /** Full-viewport visual experience rendered inside the pinned stage. */
  children: ReactNode;
}

/**
 * Integrates GSAP ScrollTrigger to smoothly drive the 3D fabric roll transition
 * while preserving natural document scrolling and proper cleanup on unmount.
 */
export function FabricScrollController({
  enabled,
  manualProgress = 0,
  scrollDistance = '220%',
  onProgressChange,
  className = '',
  children,
}: FabricScrollControllerProps) {
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const pinnedRef = useRef<HTMLDivElement | null>(null);
  const onProgressRef = useRef(onProgressChange);

  useEffect(() => {
    onProgressRef.current = onProgressChange;
  }, [onProgressChange]);

  // Forward manual external progress when scroll mode is disabled
  useEffect(() => {
    if (!enabled) {
      onProgressRef.current(Math.max(0, Math.min(1, manualProgress)));
    }
  }, [enabled, manualProgress]);

  useEffect(() => {
    if (!enabled || !triggerRef.current || !pinnedRef.current) {
      return;
    }

    const triggerEl = triggerRef.current;
    const pinnedEl = pinnedRef.current;
    const proxy = { value: 0 };

    const ctx = gsap.context(() => {
      gsap.to(proxy, {
        value: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: triggerEl,
          start: 'top top',
          end: `+=${scrollDistance}`,
          pin: pinnedEl,
          scrub: 0.45,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            onProgressRef.current(Math.max(0, Math.min(1, self.progress)));
          },
        },
      });
    }, triggerEl);

    return () => {
      ctx.revert();
    };
  }, [enabled, scrollDistance]);

  return (
    <div ref={triggerRef} className={`relative w-full ${className}`}>
      <div
        ref={pinnedRef}
        className="relative h-svh min-h-[560px] w-full overflow-hidden"
      >
        {children}
      </div>
    </div>
  );
}
