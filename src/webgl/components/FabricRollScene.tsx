'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  FabricRollTransition,
  type FabricRollTransitionProps,
} from '@/webgl/components/FabricRollTransition';
import { WebGLFallback } from '@/webgl/components/WebGLFallback';
import {
  isLikelyMobileDevice,
  isWebGLAvailable,
} from '@/webgl/utils/textureUtils';

export interface FabricRollSceneProps extends FabricRollTransitionProps {
  /** Optional callback notified when WebGL context is lost or unsupported. */
  onFallbackChange?: (active: boolean) => void;
}

const CAMERA_FOV_DEG = 34;

/**
 * Dynamically positions the editorial PerspectiveCamera so that z = 0 fills
 * the exact viewport bounds while preserving authentic 3D perspective depth
 * on the curling fabric roll cylinder as it lifts toward the viewer.
 */
function EditorialCameraRig() {
  const lastAspectRef = useRef(-1);

  useFrame((state) => {
    const persp = state.camera as THREE.PerspectiveCamera;
    if (!persp.isPerspectiveCamera) return;
    const aspect = state.size.width / Math.max(state.size.height, 1);
    if (Math.abs(aspect - lastAspectRef.current) < 0.0005) return;
    lastAspectRef.current = aspect;

    // Keep vertical world height at z = 0 comfortably fixed at 4.0 units
    const targetPlaneHeight = 4.0;
    const vFovRad = (CAMERA_FOV_DEG * Math.PI) / 180;
    const dist = targetPlaneHeight / (2 * Math.tan(vFovRad / 2));

    persp.fov = CAMERA_FOV_DEG;
    persp.aspect = aspect;
    persp.near = 0.1;
    persp.far = 60;
    persp.position.set(0, 0, dist);
    persp.lookAt(0, 0, 0);
    persp.updateProjectionMatrix();
  });

  return null;
}

/**
 * Full-viewport 3D scene wrapper for the BERONEE Fabric Roll Experience.
 * Handles responsive DPR, WebGL availability detection, context loss/restoration,
 * and graceful fallback rendering without crashing the host page.
 */
export function FabricRollScene({
  frontTextureUrl,
  backTextureUrl,
  underlayerTextureUrl,
  progress,
  curlRadius = 0.23,
  axisAngle = 0,
  rippleStrength = 0.85,
  enableDrag = true,
  shadowStrength = 1.0,
  className = '',
  onProgressChange,
  onTextureError,
  onFallbackChange,
}: FabricRollSceneProps) {
  const [fallbackReason, setFallbackReason] = useState<
    'unsupported' | 'context-lost' | 'error' | null
  >(() => (isWebGLAvailable() ? null : 'unsupported'));
  const [isMobile, setIsMobile] = useState(false);
  const cleanupContextRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const checkViewport = () => {
      setIsMobile(isLikelyMobileDevice());
    };
    checkViewport();
    window.addEventListener('resize', checkViewport, { passive: true });
    return () => {
      window.removeEventListener('resize', checkViewport);
      cleanupContextRef.current?.();
      cleanupContextRef.current = null;
    };
  }, []);

  useEffect(() => {
    onFallbackChange?.(fallbackReason !== null);
  }, [fallbackReason, onFallbackChange]);

  const handleCreated = useCallback(
    ({ gl }: { gl: THREE.WebGLRenderer }) => {
      cleanupContextRef.current?.();
      const canvas = gl.domElement;
      const onLost = (event: Event) => {
        event.preventDefault();
        setFallbackReason('context-lost');
      };
      const onRestored = () => {
        setFallbackReason(null);
      };
      canvas.addEventListener('webglcontextlost', onLost, false);
      canvas.addEventListener('webglcontextrestored', onRestored, false);
      cleanupContextRef.current = () => {
        canvas.removeEventListener('webglcontextlost', onLost, false);
        canvas.removeEventListener('webglcontextrestored', onRestored, false);
      };
    },
    []
  );

  if (fallbackReason !== null) {
    return (
      <WebGLFallback
        frontTextureUrl={frontTextureUrl}
        underlayerTextureUrl={underlayerTextureUrl}
        progress={progress}
        onProgressChange={onProgressChange}
        reason={fallbackReason}
        className={className}
      />
    );
  }

  return (
    <div
      className={`relative h-full w-full touch-pan-y select-none bg-neutral-100 ${className}`}
      aria-label="Interactive 3D woven fabric transition from Adventurer to Historian"
    >
      <Canvas
        dpr={isMobile ? [1, 1.5] : [1, 2]}
        camera={{ fov: CAMERA_FOV_DEG, near: 0.1, far: 60, position: [0, 0, 6.5] }}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
        onCreated={handleCreated}
        fallback={
          <WebGLFallback
            frontTextureUrl={frontTextureUrl}
            underlayerTextureUrl={underlayerTextureUrl}
            progress={progress}
            onProgressChange={onProgressChange}
            reason="error"
          />
        }
      >
        <color attach="background" args={['#f4f4f2']} />
        <ambientLight intensity={0.85} color="#ffffff" />
        <directionalLight position={[-4, 5, 7]} intensity={1.1} color="#fafaf8" />
        <EditorialCameraRig />
        <FabricRollTransition
          frontTextureUrl={frontTextureUrl}
          backTextureUrl={backTextureUrl}
          underlayerTextureUrl={underlayerTextureUrl}
          progress={progress}
          curlRadius={curlRadius}
          axisAngle={axisAngle}
          rippleStrength={rippleStrength}
          enableDrag={enableDrag}
          isMobile={isMobile}
          shadowStrength={shadowStrength}
          onProgressChange={onProgressChange}
          onTextureError={onTextureError}
        />
      </Canvas>
    </div>
  );
}
