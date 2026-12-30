/**
 * BERONEE 3D Fabric Roll Shaders
 *
 * Implements a physically motivated, constant-arc-length inward Archimedean/exponential
 * spiral cloth curl in GLSL with:
 * - Arbitrary horizontal / diagonal / vertical rolling axis (uAxisAngle)
 * - Zero self-intersection across multiple wraps (nested spiral radius decay)
 * - Gentle organic wind/hand-lift ripple deformation along the crease (uRippleStrength)
 * - Accurate surface normals for specular linen sheen & grazing rim highlights
 * - Double-sided rendering (gl_FrontFacing): Adventurer editorial front / raw woven linen back
 * - Interior coil ambient occlusion + crease contact darkening
 * - Matched analytical cast shadow shader for the Historian underlayer plane
 */

const COMMON_GLSL_MATH = /* glsl */ `
  const float PI = 3.14159265359;

  /**
   * Computes the half-extent of the fabric rectangle projected onto roll direction d.
   */
  float projectedHalfSpan(vec2 d, vec2 planeSize) {
    return 0.5 * (abs(d.x) * planeSize.x + abs(d.y) * planeSize.y);
  }

  /**
   * Maps arc distance dist (> 0) along an inward exponential spiral so successive
   * wraps nest inside one another without z-fighting or UV stretching.
   *
   * Radius profile: r(theta) = rMin + (r0 - rMin) * exp(-decay * theta)
   */
  float spiralRadius(float theta, float r0, float rMin, float decay) {
    return rMin + (r0 - rMin) * exp(-decay * theta);
  }

  /**
   * Exact integral of r(theta) from 0 to theta (very close to arc length for gentle decay).
   */
  float spiralArc(float theta, float r0, float rMin, float decay) {
    float span = r0 - rMin;
    return rMin * theta + (span / decay) * (1.0 - exp(-decay * theta));
  }

  /**
   * Solves spiralArc(theta) = targetDist via safeguarded Newton-Raphson iterations.
   */
  float solveSpiralTheta(float targetDist, float r0, float rMin, float decay) {
    if (targetDist <= 0.0) return 0.0;
    float rAvg = 0.5 * (r0 + rMin);
    float theta = targetDist / max(rAvg, 0.01);
    for (int i = 0; i < 6; i++) {
      float f = spiralArc(theta, r0, rMin, decay) - targetDist;
      float fp = max(spiralRadius(theta, r0, rMin, decay), rMin * 0.5);
      theta = max(0.0, theta - f / fp);
    }
    return theta;
  }

  /**
   * Subtle organic crease-line undulation and breathing wave along the fabric.
   */
  float creaseOffset(float v, float time, float rippleStrength, float progress) {
    float env = smoothstep(0.0, 0.08, progress) * (1.0 - smoothstep(0.92, 1.0, progress));
    float slow = sin(v * 2.15 + time * 0.85) * 0.022;
    float secondary = sin(v * 4.7 - time * 0.52 + 1.4) * 0.009;
    return (slow + secondary) * rippleStrength * env;
  }

  struct RollResult {
    vec3 pos;
    float theta;
    float dist;
    float curlFactor;
    float r0;
    float s0;
  };

  /**
   * Evaluates the deformed 3D position of a fabric point p in local plane space.
   */
  RollResult evaluateFabricPoint(
    vec2 p,
    float progress,
    float radius,
    float axisAngle,
    float rippleStrength,
    float time,
    vec2 planeSize
  ) {
    vec2 d = vec2(cos(axisAngle), sin(axisAngle));
    vec2 t = vec2(-d.y, d.x);

    float s = dot(p, d);
    float v = dot(p, t);

    float halfSpan = projectedHalfSpan(d, planeSize);
    float baseR = max(radius, 0.06);

    // Subtle organic variation in curl radius along the axis so the roll feels like draped cloth
    float activeEnv = smoothstep(0.0, 0.06, progress) * (1.0 - smoothstep(0.95, 1.0, progress));
    float radiusBreath = 1.0 + rippleStrength * activeEnv * (0.045 * sin(v * 1.9 + time * 0.7) + 0.02 * cos(v * 3.6 - time * 0.45));
    float r0 = baseR * radiusBreath;

    // Slight spiral nesting decay so multi-wrap linen layers never intersect
    float rMin = r0 * 0.34;
    float decay = 0.075;

    // Sweep line: starts strictly flat at progress=0, centers roll near 0.5, clears off-screen at 1.0
    float travel = 2.0 * halfSpan + baseR * 2.5;
    float s0Base = halfSpan + 0.002 - progress * travel;
    float s0 = s0Base + creaseOffset(v, time, rippleStrength, progress);

    float dist = s - s0;

    // Subtle low-amplitude linen wind undulation on the flat portion
    float flatRipple = 0.0;
    if (dist <= 0.0) {
      float edgeMask = smoothstep(-halfSpan * 1.6, 0.0, dist);
      float clothWave =
        sin(p.x * 3.1 + time * 1.05) * cos(p.y * 2.4 - time * 0.65) * 0.0085 +
        sin(v * 5.2 + s * 2.8 + time * 0.9) * 0.004;
      // Soft lift right before the crease gives heavy fabric realistic bending tension
      // Use explicit squaring instead of pow(negative, 2.0) to prevent NaN on Metal/ANGLE
      float preArg = dist / max(r0 * 0.55, 0.05);
      float preLift = exp(-(preArg * preArg)) * 0.005 * activeEnv;
      // Dampen ripple cleanly to zero right at the tangent line and at progress extremes
      float tangentLock = smoothstep(0.0, r0 * 0.45, -dist);
      // Keep flat fabric strictly at or above z = 0 so the underlayer can never poke through
      flatRipple = max(0.0, (clothWave * edgeMask * tangentLock + preLift) * rippleStrength * (0.35 + 0.65 * activeEnv));
      vec3 posFlat = vec3(p.x, p.y, flatRipple);
      return RollResult(posFlat, 0.0, dist, 0.0, r0, s0);
    }

    // Solve constant-arc-length inward spiral wrapping
    float theta = solveSpiralTheta(dist, r0, rMin, decay);
    float r = spiralRadius(theta, r0, rMin, decay);

    // Subtle axial breathing wave inside the curled cylinder
    float rollWave = sin(v * 3.1 + theta * 1.4 - time * 0.95) * 0.0045 * rippleStrength * smoothstep(0.0, 1.2, theta);
    r += rollWave;

    // Roll lifts upward from z = 0 smoothly tangent to the sheet
    float sNew = s0 + r * sin(theta);
    float zNew = r0 - r * cos(theta);

    // Reproject back to XY local coordinates
    vec2 xy = d * sNew + t * v;

    // Slight natural cloth flare near top of the roll for organic softness
    float flare = 1.0 - smoothstep(0.0, 1.0, abs(v) / max(halfSpan, 0.1)) * 0.015 * rippleStrength;
    zNew = max(0.0, zNew) * mix(1.0, flare, smoothstep(0.0, PI, theta));

    float curlFactor = smoothstep(0.0, 0.35, theta);
    return RollResult(vec3(xy.x, xy.y, zNew), theta, dist, curlFactor, r0, s0);
  }
`;

export const fabricRollVertexShader = /* glsl */ `
  uniform float uProgress;
  uniform float uRadius;
  uniform float uAxisAngle;
  uniform float uRippleStrength;
  uniform float uTime;
  uniform vec2 uPlaneSize;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalDir;
  varying float vTheta;
  varying float vDist;
  varying float vCurlFactor;
  varying float vRadiusLocal;

  ${COMMON_GLSL_MATH}

  void main() {
    vUv = uv;

    // Local XY coordinates spanning [-planeSize/2, +planeSize/2]
    vec2 p = position.xy;
    float eps = max(uPlaneSize.x, uPlaneSize.y) * 0.0018;

    RollResult center = evaluateFabricPoint(
      p, uProgress, uRadius, uAxisAngle, uRippleStrength, uTime, uPlaneSize
    );
    RollResult px = evaluateFabricPoint(
      p + vec2(eps, 0.0), uProgress, uRadius, uAxisAngle, uRippleStrength, uTime, uPlaneSize
    );
    RollResult py = evaluateFabricPoint(
      p + vec2(0.0, eps), uProgress, uRadius, uAxisAngle, uRippleStrength, uTime, uPlaneSize
    );

    vec3 tx = normalize(px.pos - center.pos);
    vec3 ty = normalize(py.pos - center.pos);
    vec3 localNormal = normalize(cross(tx, ty));

    // Guard against degenerate cross products (WebGL1 & WebGL2 safe NaN check)
    float nLen = length(localNormal);
    if (nLen < 0.001 || localNormal.x != localNormal.x || localNormal.y != localNormal.y || localNormal.z != localNormal.z) {
      localNormal = vec3(0.0, 0.0, 1.0);
    }

    vTheta = center.theta;
    vDist = center.dist;
    vCurlFactor = center.curlFactor;
    vRadiusLocal = center.r0;

    vec4 worldPosition = modelMatrix * vec4(center.pos, 1.0);
    vWorldPos = worldPosition.xyz;
    vNormalDir = normalize(mat3(modelMatrix) * localNormal);

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const fabricRollFragmentShader = /* glsl */ `
  uniform sampler2D uFrontTexture;
  uniform sampler2D uBackTexture;
  uniform vec2 uFrontUvScale;
  uniform vec2 uFrontUvOffset;
  uniform vec2 uBackUvScale;
  uniform vec2 uResolution;
  uniform float uProgress;
  uniform float uRadius;
  uniform float uAxisAngle;
  uniform float uRippleStrength;
  uniform float uTime;
  uniform float uShadowStrength;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalDir;
  varying float vTheta;
  varying float vDist;
  varying float vCurlFactor;
  varying float vRadiusLocal;

  const float PI = 3.14159265359;

  // Lightweight procedural woven linen micro-height for crisp grazing highlights
  float linenWeave(vec2 uv) {
    vec2 g = uv * vec2(260.0, 220.0);
    float warp = sin(g.x * 6.2831853) * 0.5 + 0.5;
    float weft = sin(g.y * 6.2831853) * 0.5 + 0.5;
    float checker = step(0.0, sin(g.x * 3.1415926) * sin(g.y * 3.1415926));
    float thread = mix(warp * 0.85, weft, checker);
    // Subtle slub irregularity
    float slub = sin(uv.x * 47.0 + sin(uv.y * 19.0) * 1.3) * 0.14;
    return clamp(thread + slub, 0.0, 1.0);
  }

  // Analytical micro-normal perturbation from weave height
  vec3 perturbWeaveNormal(vec3 N, vec2 uv, float strength) {
    float e = 0.0012;
    float h0 = linenWeave(uv);
    float hx = linenWeave(uv + vec2(e, 0.0));
    float hy = linenWeave(uv + vec2(0.0, e));
    vec3 bump = vec3((h0 - hx) * strength, (h0 - hy) * strength, 1.0);
    return normalize(N + bump * 0.35);
  }

  // Cover-fit UVs so editorial imagery never distorts across desktop/mobile viewports
  vec2 coverUv(vec2 uv, vec2 scale, vec2 offset) {
    return uv * scale + offset;
  }

  void main() {
    bool isFront = gl_FrontFacing;

    // Flip normal for reverse fabric side so lighting wraps physically on both faces
    vec3 N = normalize(vNormalDir) * (isFront ? 1.0 : -1.0);
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Subtle procedural woven detail increases along the curved lip where light rakes across threads
    float weaveUvFreq = isFront ? 1.0 : 1.35;
    float weaveAmt = mix(0.22, 0.55, vCurlFactor) * (isFront ? 0.65 : 1.15);
    N = perturbWeaveNormal(N, vUv * weaveUvFreq, weaveAmt);

    // Base albedo from high-res editorial front or raw woven linen reverse
    vec2 frontCoords = clamp(coverUv(vUv, uFrontUvScale, uFrontUvOffset), 0.001, 0.999);
    // Tile the reverse linen cleanly at realistic physical scale
    vec2 backCoords = fract(vUv * uBackUvScale);

    vec3 albedoFront = texture2D(uFrontTexture, frontCoords).rgb;
    vec3 albedoBack = texture2D(uBackTexture, backCoords).rgb;

    // Add ultra-subtle woven fiber micro-contrast to front so it unmistakably feels printed on cloth
    float weaveTone = linenWeave(vUv * 1.15);
    albedoFront *= mix(0.972, 1.018, weaveTone);

    // Keep reverse linen refined, slightly warmer-neutral bone/ash grey
    float backWeave = linenWeave(vUv * 1.8);
    albedoBack *= mix(0.92, 1.03, backWeave);

    vec3 baseColor = isFront ? albedoFront : albedoBack;

    // Three-point luxury editorial studio lighting (monochrome neutral white balance)
    vec3 keyDir = normalize(vec3(-0.42, 0.52, 0.74));
    vec3 fillDir = normalize(vec3(0.65, -0.35, 0.66));
    vec3 rimDir = normalize(vec3(0.18, 0.28, -0.94));

    float NdotL = dot(N, keyDir);
    // Wrap diffuse slightly to emulate soft light scattering through cotton/linen fibers
    float wrap = isFront ? 0.18 : 0.26;
    float keyDiffuse = clamp((NdotL + wrap) / (1.0 + wrap), 0.0, 1.0);
    float fillDiffuse = max(dot(N, fillDir), 0.0);

    // Soft anisotropic-like linen sheen along the curved rolling crest
    vec3 H = normalize(keyDir + V);
    float NdotH = max(dot(N, H), 0.0);
    float specPower = isFront ? 22.0 : 14.0;
    float specStrength = isFront ? 0.09 : 0.13;
    float sheen = pow(NdotH, specPower) * specStrength * (0.25 + 0.75 * vCurlFactor);

    // Grazing Fresnel rim along the cylinder silhouette (velvet cloth edge light)
    float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0), 3.0);
    float rim = fresnel * (0.14 + 0.18 * vCurlFactor) * (isFront ? 0.85 : 1.15);

    // Ambient occlusion inside the spiral roll: deeper wraps grow subtly darker
    float coilAO = 1.0;
    if (vTheta > 0.001) {
      float depthRatio = clamp((vTheta - 1.15) / 8.5, 0.0, 1.0);
      // Hollow shadow darker on inner wraps, keeping the outer lip crisp and luminous
      float innerDarken = isFront ? 0.52 : 0.36;
      coilAO = mix(1.0, 1.0 - innerDarken * uShadowStrength, smoothstep(0.0, 1.0, depthRatio));

      // Subtle dark crease line right where the sheet starts lifting off the Historian layer
      float creaseArg = (vTheta - 0.12) / 0.28;
      float creaseBand = exp(-(creaseArg * creaseArg));
      coilAO *= 1.0 - creaseBand * (isFront ? 0.11 : 0.18) * uShadowStrength;

      // Ambient self-shadowing from upper curve overhanging lower curve
      float overhang = smoothstep(0.0, 1.0, clamp(sin(vTheta) * -0.5 + 0.5, 0.0, 1.0));
      coilAO *= mix(1.0, 1.0 - 0.18 * uShadowStrength, overhang * smoothstep(0.4, 2.0, vTheta));
    } else {
      // Very subtle contact darkening on the flat sheet immediately adjacent to the lifting cylinder
      float approachArg = vDist / max(vRadiusLocal * 0.72, 0.08);
      float approachAO = exp(-(approachArg * approachArg));
      float activeEnv = smoothstep(0.0, 0.04, uProgress) * (1.0 - smoothstep(0.96, 1.0, uProgress));
      coilAO *= 1.0 - approachAO * 0.13 * uShadowStrength * activeEnv;
    }

    // Subtle monochrome highlight crest along the uppermost edge of the turning roll
    float crestArg = (vTheta - 1.55) / 0.7;
    float crestBand = exp(-(crestArg * crestArg));
    float crestHighlight = crestBand * (isFront ? 0.04 : 0.075);

    // Combine lighting — preserve faithful contrast on the flat sheet (progress = 0 looks gallery-true)
    float flatBlend = smoothstep(0.0, 0.08, vCurlFactor + smoothstep(0.0, 0.05, uProgress) * 0.15);
    float ambient = isFront ? 0.62 : 0.56;
    float lightLevel = ambient + keyDiffuse * 0.42 + fillDiffuse * 0.16;
    // On flat resting front layer, calibrate exposure to 1.0 so editorial photography reads accurately
    float restingGain = isFront ? mix(1.0, lightLevel, flatBlend) : lightLevel;

    // Subtle cool-white rim for luxury monochrome depth
    vec3 rimTint = vec3(0.96, 0.96, 0.95);
    vec3 color = baseColor * restingGain * coilAO;
    color += rimTint * (sheen + rim + crestHighlight) * coilAO;

    // Subtle rim backlight separation from Historian underlayer when curling
    float backRim = max(dot(-N, rimDir), 0.0) * vCurlFactor * 0.045;
    color += vec3(0.94) * backRim;

    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const underlayerVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec2 vLocalPos;

  void main() {
    vUv = uv;
    vLocalPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const underlayerFragmentShader = /* glsl */ `
  uniform sampler2D uUnderlayerTexture;
  uniform vec2 uUnderlayerUvScale;
  uniform vec2 uUnderlayerUvOffset;
  uniform vec2 uPlaneSize;
  uniform float uProgress;
  uniform float uRadius;
  uniform float uAxisAngle;
  uniform float uRippleStrength;
  uniform float uTime;
  uniform float uShadowStrength;

  varying vec2 vUv;
  varying vec2 vLocalPos;

  float projectedHalfSpan(vec2 d, vec2 planeSize) {
    return 0.5 * (abs(d.x) * planeSize.x + abs(d.y) * planeSize.y);
  }

  float creaseOffset(float v, float time, float rippleStrength, float progress) {
    float env = smoothstep(0.0, 0.08, progress) * (1.0 - smoothstep(0.92, 1.0, progress));
    float slow = sin(v * 2.15 + time * 0.85) * 0.022;
    float secondary = sin(v * 4.7 - time * 0.52 + 1.4) * 0.009;
    return (slow + secondary) * rippleStrength * env;
  }

  // Subtle archival cotton paper grain
  float paperGrain(vec2 uv) {
    vec2 p = uv * vec2(420.0, 420.0);
    float n = sin(p.x * 12.9898 + p.y * 78.233) * 43758.5453;
    return fract(n);
  }

  void main() {
    vec2 coords = clamp(vUv * uUnderlayerUvScale + uUnderlayerUvOffset, 0.001, 0.999);
    vec3 color = texture2D(uUnderlayerTexture, coords).rgb;

    // Very subtle tactile rag-paper micro-grain
    float grain = (paperGrain(vUv) - 0.5) * 0.018;
    color += grain;

    // Analytical cast shadow from the rolling fabric cylinder onto the Historian layer
    vec2 d = vec2(cos(uAxisAngle), sin(uAxisAngle));
    vec2 t = vec2(-d.y, d.x);

    float s = dot(vLocalPos, d);
    float v = dot(vLocalPos, t);

    float halfSpan = projectedHalfSpan(d, uPlaneSize);
    float r0 = max(uRadius, 0.06);
    float travel = 2.0 * halfSpan + r0 * 2.5;
    float s0 = halfSpan + 0.002 - uProgress * travel + creaseOffset(v, uTime, uRippleStrength, uProgress);

    // Distance past the tangent crease line (positive = exposed Historian side)
    float dist = s - s0;
    float activeEnv = smoothstep(0.0, 0.05, uProgress) * (1.0 - smoothstep(0.95, 1.0, uProgress));

    if (dist > -0.02 && activeEnv > 0.001) {
      // Shift penumbra slightly opposite the upper-left key light
      vec2 keyXY = normalize(vec2(-0.42, 0.52));
      float lightShift = dot(-keyXY, d) * r0 * 0.58;

      // Crisp contact shadow right under the roll line
      float contactArg = max(dist, 0.0) / max(r0 * 0.34, 0.05);
      float contact = exp(-pow(max(contactArg, 0.0), 1.45)) * 0.42;

      // Broad soft cylindrical drop shadow projected onto the archival paper
      float shadowCenter = max(0.0, r0 * 0.72 + lightShift);
      float shadowWidth = max(r0 * 1.38, 0.14);
      float penArg = (dist - shadowCenter) / shadowWidth;
      float penumbra = exp(-(penArg * penArg)) * 0.28;

      // Smooth fade at far right/revealed edge
      float shadow = clamp((contact + penumbra) * uShadowStrength * activeEnv, 0.0, 0.62);
      color *= (1.0 - shadow);
    }

    // Subtle global luminance lift as Historian is revealed for museum clarity
    color *= mix(0.94, 1.0, smoothstep(0.0, 1.0, uProgress));

    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
