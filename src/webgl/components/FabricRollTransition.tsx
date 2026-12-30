'use client';

import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import {
  fabricRollFragmentShader,
  fabricRollVertexShader,
  underlayerFragmentShader,
  underlayerVertexShader,
} from '@/webgl/shaders/fabricRollShader';
import {
  computeCoverUv,
  configureEditorialTexture,
  createProceduralFallbackTexture,
  getTextureAspect,
} from '@/webgl/utils/textureUtils';

export interface FabricRollTransitionProps {
  /** Editorial front image (Layer 1 — ADVENTURER). */
  frontTextureUrl: string;
  /** Reverse woven cloth texture exposed on the rolling edge. */
  backTextureUrl: string;
  /** Hidden editorial image revealed underneath (Layer 2 — HISTORIAN). */
  underlayerTextureUrl: string;
  /** Target roll progress from 0 (flat front) to 1 (fully revealed underlayer). */
  progress: number;
  /** Physical curl radius relative to the viewport height (recommended 0.14–0.45). */
  curlRadius?: number;
  /** Roll direction angle in degrees (0 = horizontal right→left, 38 = diagonal, 90 = vertical). */
  axisAngle?: number;
  /** Subtle organic wind / hand-lift ripple multiplier (0–2). */
  rippleStrength?: number;
  /** Enables pointer drag directly on the 3D fabric surface. */
  enableDrag?: boolean;
  /** Optional class name for host containers when reused outside a Canvas. */
  className?: string;
  /** Optional mobile performance tier (reduces geometry subdivisions). */
  isMobile?: boolean;
  /** Optional shadow depth multiplier (0–1.5). */
  shadowStrength?: number;
  /** Optional callback invoked during pointer drag so UI & scroll stay in sync. */
  onProgressChange?: (nextProgress: number) => void;
  /** Optional notification when texture loading fails and procedural fallback engages. */
  onTextureError?: (error: Error) => void;
}

interface InternalFabricMeshProps
  extends Omit<
    FabricRollTransitionProps,
    'frontTextureUrl' | 'backTextureUrl' | 'underlayerTextureUrl' | 'onTextureError'
  > {
  frontTexture: THREE.Texture;
  backTexture: THREE.Texture;
  underlayerTexture: THREE.Texture;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

interface DynamicUniformValues {
  progress: number;
  radius: number;
  axisAngle: number;
  rippleStrength: number;
  time: number;
  shadowStrength: number;
}

function applyDynamicUniforms(
  mesh: THREE.Mesh | null,
  values: DynamicUniformValues
): void {
  const mat = mesh?.material as THREE.ShaderMaterial | undefined;
  if (!mat?.uniforms) return;
  const u = mat.uniforms;
  if (u.uProgress) u.uProgress.value = values.progress;
  if (u.uRadius) u.uRadius.value = values.radius;
  if (u.uAxisAngle) u.uAxisAngle.value = values.axisAngle;
  if (u.uRippleStrength) u.uRippleStrength.value = values.rippleStrength;
  if (u.uTime) u.uTime.value = values.time;
  if (u.uShadowStrength) u.uShadowStrength.value = values.shadowStrength;
}

/**
 * Core GPU-deformed mesh pair:
 *  1. Analytical-shadow underlayer (Historian)
 *  2. High-subdivision spiral-rolled double-sided fabric (Adventurer / linen reverse)
 */
function FabricRollMeshes({
  frontTexture,
  backTexture,
  underlayerTexture,
  progress,
  curlRadius = 0.24,
  axisAngle = 0,
  rippleStrength = 0.85,
  enableDrag = true,
  isMobile = false,
  shadowStrength = 1.0,
  onProgressChange,
}: InternalFabricMeshProps) {
  const { gl, viewport, size } = useThree();

  // Geometry dimensions matched to the exact full-bleed viewport plane at z = 0
  // Slight overscan (1.015) prevents hairline background gaps during extreme ripples
  const planeWidth = viewport.width * 1.015;
  const planeHeight = viewport.height * 1.015;
  const planeAspect = planeWidth / Math.max(planeHeight, 0.001);

  const segmentsX = isMobile ? 96 : 168;
  const segmentsY = isMobile ? 96 : 168;

  // Mesh refs so uniform mutations happen strictly through refs inside effects/useFrame
  const fabricMeshRef = useRef<THREE.Mesh | null>(null);
  const underlayerMeshRef = useRef<THREE.Mesh | null>(null);
  const glElementRef = useRef<HTMLCanvasElement | null>(null);

  // High-frequency animation refs (zero React re-renders per frame)
  const physicalRadius = Math.max(
    0.08,
    curlRadius * Math.min(planeHeight, planeWidth * 1.15)
  );
  const axisRadians = (axisAngle * Math.PI) / 180;

  const targetProgressRef = useRef(clamp01(progress));
  const currentProgressRef = useRef(clamp01(progress));
  const radiusRef = useRef(physicalRadius);
  const currentRadiusRef = useRef(physicalRadius);
  const axisRef = useRef(axisRadians);
  const currentAxisRef = useRef(axisRadians);
  const rippleRef = useRef(rippleStrength);
  const shadowRef = useRef(shadowStrength);
  const elapsedRef = useRef(0);
  const onProgressRef = useRef(onProgressChange);
  const sizeRef = useRef({ width: size.width, height: size.height });

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    startProgress: number;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startProgress: 0,
  });

  // Owned high-subdivision geometries with clean disposal
  const fabricGeometry = useMemo(
    () => new THREE.PlaneGeometry(planeWidth, planeHeight, segmentsX, segmentsY),
    [planeWidth, planeHeight, segmentsX, segmentsY]
  );

  const underlayerGeometry = useMemo(
    () => new THREE.PlaneGeometry(planeWidth, planeHeight, 1, 1),
    [planeWidth, planeHeight]
  );

  useEffect(() => {
    return () => {
      fabricGeometry.dispose();
    };
  }, [fabricGeometry]);

  useEffect(() => {
    return () => {
      underlayerGeometry.dispose();
    };
  }, [underlayerGeometry]);

  // Configure textures for faithful color space & anisotropic grazing clarity
  useEffect(() => {
    glElementRef.current = gl.domElement;
    const maxAniso = gl.capabilities.getMaxAnisotropy();
    configureEditorialTexture(frontTexture, {
      repeat: false,
      maxAnisotropy: maxAniso,
    });
    configureEditorialTexture(backTexture, {
      repeat: true,
      maxAnisotropy: maxAniso,
    });
    configureEditorialTexture(underlayerTexture, {
      repeat: false,
      maxAnisotropy: maxAniso,
    });
  }, [gl, frontTexture, backTexture, underlayerTexture]);

  // Cover-fit UV parameters preserving editorial photography proportions
  const frontCover = useMemo(
    () => computeCoverUv(getTextureAspect(frontTexture), planeAspect),
    [frontTexture, planeAspect]
  );

  const underlayerCover = useMemo(
    () => computeCoverUv(getTextureAspect(underlayerTexture), planeAspect),
    [underlayerTexture, planeAspect]
  );

  // Tiled woven linen scale proportional to physical viewport aspect
  const backUvScale = useMemo(() => {
    const repeatX = planeAspect >= 1 ? 2.4 * planeAspect : 2.4;
    const repeatY = planeAspect >= 1 ? 2.4 : 2.4 / Math.max(planeAspect, 0.25);
    return new THREE.Vector2(repeatX, repeatY);
  }, [planeAspect]);

  // Owned custom ShaderMaterials (initial uniform values cloned once per texture set)
  const fabricMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: fabricRollVertexShader,
      fragmentShader: fabricRollFragmentShader,
      side: THREE.DoubleSide,
      transparent: false,
      depthWrite: true,
      uniforms: {
        uFrontTexture: { value: frontTexture },
        uBackTexture: { value: backTexture },
        uFrontUvScale: { value: new THREE.Vector2(1, 1) },
        uFrontUvOffset: { value: new THREE.Vector2(0, 0) },
        uBackUvScale: { value: new THREE.Vector2(2.4, 2.4) },
        uPlaneSize: { value: new THREE.Vector2(1, 1) },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uProgress: { value: 0 },
        uRadius: { value: 0.9 },
        uAxisAngle: { value: 0 },
        uRippleStrength: { value: 0.85 },
        uTime: { value: 0 },
        uShadowStrength: { value: 1.0 },
      },
    });
  }, [frontTexture, backTexture]);

  const underlayerMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: underlayerVertexShader,
      fragmentShader: underlayerFragmentShader,
      side: THREE.FrontSide,
      transparent: false,
      depthWrite: true,
      uniforms: {
        uUnderlayerTexture: { value: underlayerTexture },
        uUnderlayerUvScale: { value: new THREE.Vector2(1, 1) },
        uUnderlayerUvOffset: { value: new THREE.Vector2(0, 0) },
        uPlaneSize: { value: new THREE.Vector2(1, 1) },
        uProgress: { value: 0 },
        uRadius: { value: 0.9 },
        uAxisAngle: { value: 0 },
        uRippleStrength: { value: 0.85 },
        uTime: { value: 0 },
        uShadowStrength: { value: 1.0 },
      },
    });
  }, [underlayerTexture]);

  useEffect(() => {
    return () => {
      fabricMaterial.dispose();
    };
  }, [fabricMaterial]);

  useEffect(() => {
    return () => {
      underlayerMaterial.dispose();
    };
  }, [underlayerMaterial]);

  // Sync reactive props into mutable refs
  useEffect(() => {
    if (!dragStateRef.current.active) {
      targetProgressRef.current = clamp01(progress);
    }
  }, [progress]);

  useEffect(() => {
    radiusRef.current = physicalRadius;
    axisRef.current = axisRadians;
    rippleRef.current = rippleStrength;
    shadowRef.current = shadowStrength;
    onProgressRef.current = onProgressChange;
    sizeRef.current = { width: size.width, height: size.height };
  }, [
    physicalRadius,
    axisRadians,
    rippleStrength,
    shadowStrength,
    onProgressChange,
    size.width,
    size.height,
  ]);

  // Sync sizing & UV cover uniforms onto live mesh materials
  useEffect(() => {
    const fMat = fabricMeshRef.current?.material as
      | THREE.ShaderMaterial
      | undefined;
    if (fMat?.uniforms) {
      const fU = fMat.uniforms;
      if (fU.uPlaneSize)
        (fU.uPlaneSize.value as THREE.Vector2).set(planeWidth, planeHeight);
      if (fU.uResolution)
        (fU.uResolution.value as THREE.Vector2).set(size.width, size.height);
      if (fU.uFrontUvScale)
        (fU.uFrontUvScale.value as THREE.Vector2).copy(frontCover.scale);
      if (fU.uFrontUvOffset)
        (fU.uFrontUvOffset.value as THREE.Vector2).copy(frontCover.offset);
      if (fU.uBackUvScale)
        (fU.uBackUvScale.value as THREE.Vector2).copy(backUvScale);
    }

    const uMat = underlayerMeshRef.current?.material as
      | THREE.ShaderMaterial
      | undefined;
    if (uMat?.uniforms) {
      const uU = uMat.uniforms;
      if (uU.uPlaneSize)
        (uU.uPlaneSize.value as THREE.Vector2).set(planeWidth, planeHeight);
      if (uU.uUnderlayerUvScale)
        (uU.uUnderlayerUvScale.value as THREE.Vector2).copy(
          underlayerCover.scale
        );
      if (uU.uUnderlayerUvOffset)
        (uU.uUnderlayerUvOffset.value as THREE.Vector2).copy(
          underlayerCover.offset
        );
    }
  }, [
    planeWidth,
    planeHeight,
    size.width,
    size.height,
    frontCover,
    underlayerCover,
    backUvScale,
  ]);

  const handlePointerDown = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      if (!enableDrag) return;
      event.stopPropagation();
      dragStateRef.current = {
        active: true,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startProgress: targetProgressRef.current,
      };
      const dom = glElementRef.current;
      if (dom) {
        dom.style.cursor = 'grabbing';
        try {
          dom.setPointerCapture(event.pointerId);
        } catch {
          // Ignore capture errors on synthetic pointer events
        }
      }
    },
    [enableDrag]
  );

  useEffect(() => {
    const dom = glElementRef.current;
    if (!enableDrag || !dom) return;

    dom.style.cursor = 'grab';

    const onPointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag.active || drag.pointerId !== e.pointerId) return;

      const dx = e.clientX - drag.startX;
      const dy = -(e.clientY - drag.startY); // Match WebGL Y-up orientation

      const angle = axisRef.current;
      const projDist = dx * Math.cos(angle) + dy * Math.sin(angle);

      const dims = sizeRef.current;
      const denom = Math.max(
        220,
        Math.abs(Math.cos(angle)) * dims.width +
          Math.abs(Math.sin(angle)) * dims.height
      );

      // Dragging opposite roll direction peels the cloth forward (natural grab feel)
      const next = clamp01(drag.startProgress - (projDist / denom) * 1.15);
      targetProgressRef.current = next;
      onProgressRef.current?.(next);
    };

    const endDrag = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag.active || drag.pointerId !== e.pointerId) return;
      drag.active = false;
      drag.pointerId = null;
      dom.style.cursor = 'grab';
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      dom.style.cursor = 'default';
    };
  }, [enableDrag]);

  // Smooth exponential damping for silky editorial motion
  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    elapsedRef.current += delta;

    const damping = dragStateRef.current.active ? 16 : 7.5;
    currentProgressRef.current = THREE.MathUtils.damp(
      currentProgressRef.current,
      targetProgressRef.current,
      damping,
      delta
    );
    currentRadiusRef.current = THREE.MathUtils.damp(
      currentRadiusRef.current,
      radiusRef.current,
      6.0,
      delta
    );
    currentAxisRef.current = THREE.MathUtils.damp(
      currentAxisRef.current,
      axisRef.current,
      6.0,
      delta
    );

    const dynamicValues: DynamicUniformValues = {
      progress: currentProgressRef.current,
      radius: currentRadiusRef.current,
      axisAngle: currentAxisRef.current,
      rippleStrength: rippleRef.current,
      time: elapsedRef.current,
      shadowStrength: shadowRef.current,
    };

    applyDynamicUniforms(fabricMeshRef.current, dynamicValues);
    applyDynamicUniforms(underlayerMeshRef.current, dynamicValues);
  });

  return (
    <group>
      {/* Layer 2 — HISTORIAN archival underlayer with analytical cast shadow */}
      <mesh
        ref={underlayerMeshRef}
        geometry={underlayerGeometry}
        material={underlayerMaterial}
        position={[0, 0, -0.06]}
        renderOrder={0}
        frustumCulled={false}
      />

      {/* Layer 1 — ADVENTURER heavy woven fabric roll with double-sided linen reverse */}
      <mesh
        ref={fabricMeshRef}
        geometry={fabricGeometry}
        material={fabricMaterial}
        position={[0, 0, 0]}
        renderOrder={1}
        frustumCulled={false}
        onPointerDown={handlePointerDown}
      />
    </group>
  );
}

/**
 * Loader component using @react-three/drei's useTexture hook (strictly typed).
 */
function TexturedFabricRoll(props: FabricRollTransitionProps) {
  const { frontTextureUrl, backTextureUrl, underlayerTextureUrl, ...rest } = props;
  const frontTexture = useTexture(frontTextureUrl);
  const backTexture = useTexture(backTextureUrl);
  const underlayerTexture = useTexture(underlayerTextureUrl);

  return (
    <FabricRollMeshes
      {...rest}
      frontTexture={frontTexture}
      backTexture={backTexture}
      underlayerTexture={underlayerTexture}
    />
  );
}

/**
 * Procedural fallback rendered inside the R3F Canvas if image texture loading fails.
 */
function ProceduralFallbackFabricRoll(props: FabricRollTransitionProps) {
  const { ...rest } = props;
  const textures = useMemo(() => {
    const front = createProceduralFallbackTexture('front');
    const back = createProceduralFallbackTexture('back');
    const underlayer = createProceduralFallbackTexture('underlayer');
    return { front, back, underlayer };
  }, []);

  useEffect(() => {
    return () => {
      textures.front.dispose();
      textures.back.dispose();
      textures.underlayer.dispose();
    };
  }, [textures]);

  return (
    <FabricRollMeshes
      {...rest}
      frontTexture={textures.front}
      backTexture={textures.back}
      underlayerTexture={textures.underlayer}
    />
  );
}

interface TextureErrorBoundaryState {
  hasError: boolean;
}

interface TextureErrorBoundaryProps {
  fallback: ReactNode;
  onError?: (error: Error) => void;
  children: ReactNode;
}

class TextureErrorBoundary extends Component<
  TextureErrorBoundaryProps,
  TextureErrorBoundaryState
> {
  constructor(props: TextureErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): TextureErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error) {
    this.props.onError?.(error);
  }

  override render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

/**
 * Reusable React Three Fiber 3D fabric roll component.
 * Mount directly inside any R3F <Canvas> across BERONEE editorial sections.
 */
export function FabricRollTransition(props: FabricRollTransitionProps) {
  const fallbackMesh = <ProceduralFallbackFabricRoll {...props} />;

  return (
    <TextureErrorBoundary
      fallback={fallbackMesh}
      onError={props.onTextureError}
    >
      <Suspense fallback={fallbackMesh}>
        <TexturedFabricRoll {...props} />
      </Suspense>
    </TextureErrorBoundary>
  );
}
