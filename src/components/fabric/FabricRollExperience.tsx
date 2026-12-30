'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useSyncExternalStore } from 'react';
import type { FabricRollSceneProps } from '@/webgl/components/FabricRollScene';
import { WebGLFallback } from '@/webgl/components/WebGLFallback';
import { isWebGLAvailable } from '@/webgl/utils/textureUtils';

const subscribeNoop = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;
const getWebGLSnapshot = () => isWebGLAvailable();
const getWebGLServerSnapshot = () => false;

function FabricLoadingState() {
  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center gap-5 bg-[#f4f4f2] text-neutral-900"
      role="status"
      aria-live="polite"
    >
      <div className="relative h-14 w-20 opacity-85">
        <Image
          src="/images/beronee-logo-dark.png"
          alt="BERONEE handwritten mark"
          fill
          priority
          sizes="80px"
          className="object-contain"
        />
      </div>
      <div className="flex flex-col items-center gap-2">
        <span className="h-px w-24 animate-pulse bg-neutral-900/40" />
        <p className="text-[10px] uppercase tracking-[0.32em] text-neutral-500">
          Preparing Loom
        </p>
      </div>
    </div>
  );
}

const DynamicFabricRollScene = dynamic(
  () =>
    import('@/webgl/components/FabricRollScene').then(
      (mod) => mod.FabricRollScene
    ),
  {
    ssr: false,
    loading: () => <FabricLoadingState />,
  }
);

export type FabricRollExperienceProps = FabricRollSceneProps;

/**
 * Client-side wrapper that safely defers WebGL initialization to the browser,
 * preventing SSR hydration mismatches and providing clean loading & fallback states.
 */
export function FabricRollExperience(props: FabricRollExperienceProps) {
  const mounted = useSyncExternalStore(
    subscribeNoop,
    getClientSnapshot,
    getServerSnapshot
  );
  const webglReady = useSyncExternalStore(
    subscribeNoop,
    getWebGLSnapshot,
    getWebGLServerSnapshot
  );

  if (!mounted) {
    return (
      <div className={`relative h-full w-full ${props.className ?? ''}`}>
        <FabricLoadingState />
      </div>
    );
  }

  if (!webglReady) {
    return (
      <WebGLFallback
        frontTextureUrl={props.frontTextureUrl}
        underlayerTextureUrl={props.underlayerTextureUrl}
        progress={props.progress}
        onProgressChange={props.onProgressChange}
        reason="unsupported"
        className={props.className}
      />
    );
  }

  return <DynamicFabricRollScene {...props} />;
}
