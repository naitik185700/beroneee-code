import * as THREE from 'three';

export interface CoverUvParams {
  scale: THREE.Vector2;
  offset: THREE.Vector2;
}

/**
 * Computes object-fit: cover UV scale & offset so editorial photography
 * preserves its exact aspect ratio without stretching on any screen size.
 */
export function computeCoverUv(
  textureAspect: number,
  planeAspect: number
): CoverUvParams {
  const safeTex = textureAspect > 0 ? textureAspect : 16 / 9;
  const safePlane = planeAspect > 0 ? planeAspect : 16 / 9;

  if (safePlane > safeTex) {
    // Viewport is wider than image: fit width, crop top/bottom symmetrically
    const scaleY = safeTex / safePlane;
    return {
      scale: new THREE.Vector2(1, scaleY),
      offset: new THREE.Vector2(0, (1 - scaleY) * 0.5),
    };
  }

  // Viewport is taller than image: fit height, crop left/right symmetrically
  const scaleX = safePlane / safeTex;
  return {
    scale: new THREE.Vector2(scaleX, 1),
    offset: new THREE.Vector2((1 - scaleX) * 0.5, 0),
  };
}

/**
 * Extracts natural aspect ratio from a loaded THREE.Texture.
 */
export function getTextureAspect(texture: THREE.Texture | null): number {
  if (!texture || !texture.image) return 16 / 9;
  const img = texture.image as {
    width?: number;
    height?: number;
    naturalWidth?: number;
    naturalHeight?: number;
  };
  const width = img.naturalWidth ?? img.width ?? 0;
  const height = img.naturalHeight ?? img.height ?? 0;
  if (width > 0 && height > 0) {
    return width / height;
  }
  return 16 / 9;
}

/**
 * Configures optimal color space, filtering, wrapping, and anisotropy on a texture.
 */
export function configureEditorialTexture(
  texture: THREE.Texture,
  options: {
    repeat?: boolean;
    maxAnisotropy?: number;
    isColor?: boolean;
  } = {}
): THREE.Texture {
  const { repeat = false, maxAnisotropy = 4, isColor = true } = options;

  if (isColor) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }

  texture.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  texture.needsUpdate = true;

  return texture;
}

/**
 * Generates a high-craft procedural monochrome woven linen fallback texture
 * using an offscreen Canvas so the scene never crashes if an image fails to load.
 */
export function createProceduralFallbackTexture(
  variant: 'front' | 'back' | 'underlayer'
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    if (variant === 'front') {
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, '#ededeb');
      grad.addColorStop(0.55, '#d6d5d1');
      grad.addColorStop(1, '#555552');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    } else if (variant === 'back') {
      ctx.fillStyle = '#e5e4e0';
      ctx.fillRect(0, 0, size, size);
    } else {
      ctx.fillStyle = '#f4f4f2';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = 'rgba(20, 20, 20, 0.14)';
      ctx.lineWidth = 1;
      for (let i = 0; i < size; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(size, i);
        ctx.stroke();
      }
    }

    // Subtle warp and weft threads
    for (let y = 0; y < size; y += 4) {
      ctx.fillStyle =
        y % 8 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(20,20,20,0.045)';
      ctx.fillRect(0, y, size, 1.5);
    }
    for (let x = 0; x < size; x += 4) {
      ctx.fillStyle =
        x % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(20,20,20,0.04)';
      ctx.fillRect(x, 0, 1.5, size);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = variant === 'back' ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = variant === 'back' ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Checks whether the current browser environment can create a WebGL context.
 */
export function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

/**
 * Lightweight heuristic for selecting reduced subdivision / DPR settings on mobile.
 */
export function isLikelyMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.innerWidth < 768 ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
  );
}
