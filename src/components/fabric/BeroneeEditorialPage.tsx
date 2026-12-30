'use client';

import { useCallback, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { FabricRollExperience } from '@/components/fabric/FabricRollExperience';
import { FabricScrollController } from '@/components/fabric/FabricScrollController';
import { FabricControls } from '@/components/fabric/FabricControls';

const ASSETS = {
  front: '/textures/adventurer.jpg',
  back: '/textures/linen-back.jpg',
  underlayer: '/textures/historian.jpg',
  logoDark: '/images/beronee-logo-dark.png',
  logoLight: '/images/beronee-logo-light.png',
} as const;

export interface BeroneeEditorialPageProps {
  /** Force controls panel visible even in production builds (demo page). */
  forceShowControls?: boolean;
  /** Default scroll-driven roll behavior. */
  defaultScrollEnabled?: boolean;
  /** Optional default roll axis angle in degrees. */
  defaultAxisAngle?: number;
  /** Route identifier for subtle nav highlighting. */
  activeRoute?: 'home' | 'demo';
}

export function BeroneeEditorialPage({
  forceShowControls = false,
  defaultScrollEnabled = true,
  defaultAxisAngle = 14,
  activeRoute = 'home',
}: BeroneeEditorialPageProps) {
  const [progress, setProgress] = useState(0);
  const [manualProgress, setManualProgress] = useState(0);
  const [curlRadius, setCurlRadius] = useState(0.23);
  const [axisAngle, setAxisAngle] = useState(defaultAxisAngle);
  const [rippleStrength, setRippleStrength] = useState(0.85);
  const [scrollEnabled, setScrollEnabled] = useState(defaultScrollEnabled);
  const [dragEnabled, setDragEnabled] = useState(true);
  const [controlsOpen, setControlsOpen] = useState(forceShowControls);
  const [textureWarning, setTextureWarning] = useState(false);

  const handleScrollProgress = useCallback((next: number) => {
    setProgress(next);
  }, []);

  const handleManualProgress = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(1, next));
    setManualProgress(clamped);
    setProgress(clamped);
  }, []);

  const handleReset = useCallback(() => {
    setCurlRadius(0.23);
    setAxisAngle(defaultAxisAngle);
    setRippleStrength(0.85);
    setManualProgress(0);
    setProgress(0);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [defaultAxisAngle]);

  const jumpToStage = useCallback(
    (target: number) => {
      if (scrollEnabled) {
        setScrollEnabled(false);
      }
      handleManualProgress(target);
    },
    [scrollEnabled, handleManualProgress]
  );

  const isHistorianDominant = progress >= 0.52;
  const progressPct = Math.round(progress * 100);

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#0c0c0c]">
      {/* Fixed minimal monochrome editorial header */}
      <header className="fixed inset-x-0 top-0 z-30 border-b border-neutral-900/12 bg-[#f7f7f5]/82 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-5 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950"
            aria-label="BERONEE Home"
          >
            <span className="relative block h-9 w-12 shrink-0">
              <Image
                src={ASSETS.logoDark}
                alt="BERONEE handwritten emblem"
                fill
                priority
                sizes="48px"
                className="object-contain"
              />
            </span>
            <span className="flex flex-col leading-none">
              <span className="text-[11px] font-medium tracking-[0.34em] text-neutral-950">
                BERONEE
              </span>
              <span className="mt-1 hidden text-[9px] tracking-[0.18em] text-neutral-500 sm:block">
                ARCHIVE 01 — 02
              </span>
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-5 sm:gap-8"
          >
            <button
              type="button"
              onClick={() => jumpToStage(0)}
              className={`hidden text-[10px] uppercase tracking-[0.26em] transition-colors sm:inline-block ${
                progress < 0.45
                  ? 'text-neutral-950 underline underline-offset-[6px]'
                  : 'text-neutral-500 hover:text-neutral-950'
              }`}
            >
              Adventurer
            </button>
            <button
              type="button"
              onClick={() => jumpToStage(1)}
              className={`hidden text-[10px] uppercase tracking-[0.26em] transition-colors sm:inline-block ${
                progress > 0.65
                  ? 'text-neutral-950 underline underline-offset-[6px]'
                  : 'text-neutral-500 hover:text-neutral-950'
              }`}
            >
              Historian
            </button>
            <a
              href="#craft"
              className="hidden text-[10px] uppercase tracking-[0.26em] text-neutral-500 transition-colors hover:text-neutral-950 md:inline-block"
            >
              Craft
            </a>
            <Link
              href={activeRoute === 'demo' ? '/' : '/fabric-roll-demo'}
              className="text-[10px] uppercase tracking-[0.26em] text-neutral-500 transition-colors hover:text-neutral-950"
            >
              {activeRoute === 'demo' ? 'Flagship' : 'Lab Demo'}
            </Link>
            <button
              type="button"
              onClick={() => setControlsOpen((prev) => !prev)}
              aria-pressed={controlsOpen}
              className="border border-neutral-900/20 bg-white/75 px-3 py-1.5 text-[10px] uppercase tracking-[0.22em] text-neutral-900 transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
            >
              {controlsOpen ? 'Close Lab' : 'Controls'}
            </button>
          </nav>
        </div>
      </header>

      {/* Primary full-viewport 3D Fabric Roll Stage */}
      <main>
        <section
          aria-label="BERONEE interactive 3D fabric reveal"
          className="relative w-full"
        >
          <FabricScrollController
            enabled={scrollEnabled}
            manualProgress={manualProgress}
            scrollDistance="210%"
            onProgressChange={handleScrollProgress}
          >
            <div className="relative h-full w-full">
              <FabricRollExperience
                frontTextureUrl={ASSETS.front}
                backTextureUrl={ASSETS.back}
                underlayerTextureUrl={ASSETS.underlayer}
                progress={progress}
                curlRadius={curlRadius}
                axisAngle={axisAngle}
                rippleStrength={rippleStrength}
                enableDrag={dragEnabled}
                onProgressChange={(next) => {
                  if (scrollEnabled) setScrollEnabled(false);
                  handleManualProgress(next);
                }}
                onTextureError={() => setTextureWarning(true)}
              />

              {/* Subtle top-left editorial watermark caption (unobstructed center roll) */}
              <div className="pointer-events-none absolute left-5 top-22 z-10 max-w-sm sm:left-8 sm:top-24">
                <p className="text-[10px] uppercase tracking-[0.3em] text-neutral-700">
                  {isHistorianDominant
                    ? 'Chapter 02 — Historian'
                    : 'Chapter 01 — Adventurer'}
                </p>
                <h1 className="font-editorial mt-2 text-4xl font-light leading-[0.98] tracking-[-0.015em] text-neutral-950 sm:text-6xl">
                  {isHistorianDominant ? 'Historian' : 'Adventurer'}
                </h1>
                <p className="mt-2.5 max-w-[28ch] text-xs leading-relaxed text-neutral-700">
                  {isHistorianDominant
                    ? 'Monochrome archival ink elevations and carved sandstone studies revealed beneath the raw linen weave.'
                    : 'Monolithic desert stepwells and heavy woven cloth draped across quiet ash-stone light.'}
                </p>
              </div>

              {/* Quiet floating slogan on upper-right (stays balanced above the dune / paper margin) */}
              <div className="pointer-events-none absolute right-5 top-24 z-10 hidden max-w-[220px] text-right lg:block sm:right-8">
                <p className="font-editorial text-lg italic font-light leading-snug text-neutral-800">
                  “Every Discovery Begins with the Unknown.”
                </p>
                <span className="mt-2 inline-block font-mono text-[10px] tracking-[0.22em] text-neutral-500">
                  {String(progressPct).padStart(3, '0')}% UNROLLED
                </span>
              </div>

              {/* Non-intrusive fallback notice if any texture failed to load */}
              {textureWarning && (
                <div className="pointer-events-none absolute left-5 top-56 z-20 border border-neutral-900/20 bg-white/90 px-3 py-1.5 text-[10px] uppercase tracking-[0.2em] text-neutral-800 sm:left-8">
                  Using procedural linen fallback texture
                </div>
              )}

              {/* Bottom editorial scrub bar & quick chapter triggers */}
              <div className="absolute inset-x-0 bottom-0 z-20 border-t border-neutral-900/12 bg-[#f7f7f5]/80 backdrop-blur-md">
                <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-5 py-3 sm:px-8">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => jumpToStage(0)}
                      className={`text-[10px] uppercase tracking-[0.22em] transition-colors ${
                        progress < 0.25 ? 'font-medium text-neutral-950' : 'text-neutral-500 hover:text-neutral-950'
                      }`}
                    >
                      01 Flat
                    </button>
                    <span className="h-px w-4 bg-neutral-900/25" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => jumpToStage(0.5)}
                      className={`text-[10px] uppercase tracking-[0.22em] transition-colors ${
                        progress >= 0.25 && progress <= 0.75
                          ? 'font-medium text-neutral-950'
                          : 'text-neutral-500 hover:text-neutral-950'
                      }`}
                    >
                      02 Mid Curl
                    </button>
                    <span className="h-px w-4 bg-neutral-900/25" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => jumpToStage(1)}
                      className={`text-[10px] uppercase tracking-[0.22em] transition-colors ${
                        progress > 0.75 ? 'font-medium text-neutral-950' : 'text-neutral-500 hover:text-neutral-950'
                      }`}
                    >
                      03 Revealed
                    </button>
                  </div>

                  {/* Sleek hairline inline progress slider */}
                  <div className="flex w-full max-w-xs items-center gap-3 sm:w-auto sm:min-w-[220px]">
                    <label htmlFor="stage-quick-progress" className="sr-only">
                      Fabric roll transition progress
                    </label>
                    <input
                      id="stage-quick-progress"
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={progressPct}
                      onChange={(e) => {
                        if (scrollEnabled) setScrollEnabled(false);
                        handleManualProgress(Number(e.target.value) / 100);
                      }}
                      aria-valuetext={`${progressPct}% revealed`}
                      className="beronee-slider flex-1"
                      style={
                        {
                          '--control-value': progressPct,
                          '--attr-min': 0,
                          '--attr-max': 100,
                        } as React.CSSProperties
                      }
                    />
                    <span className="w-9 text-right font-mono text-[10px] tabular-nums text-neutral-700">
                      {progressPct}%
                    </span>
                  </div>

                  <div className="hidden items-center gap-4 text-[10px] uppercase tracking-[0.22em] text-neutral-600 lg:flex">
                    <span>
                      {dragEnabled ? 'Drag cloth' : 'Drag off'} ·{' '}
                      {scrollEnabled ? 'Scroll active' : 'Manual mode'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setScrollEnabled((prev) => !prev)}
                      className="border-b border-neutral-900/40 pb-0.5 text-neutral-950 transition-opacity hover:opacity-70"
                    >
                      {scrollEnabled ? 'Switch to Manual' : 'Enable Scroll'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </FabricScrollController>
        </section>

        {/* Below-the-fold editorial manifesto section */}
        <section className="border-t border-neutral-900/12 bg-white px-5 py-24 sm:px-8 sm:py-32">
          <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-12 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-3">
              <div className="relative h-24 w-32">
                <Image
                  src={ASSETS.logoDark}
                  alt="BERONEE original handwritten signature logo"
                  fill
                  sizes="128px"
                  className="object-contain object-left"
                />
              </div>
              <p className="mt-4 text-[10px] uppercase tracking-[0.28em] text-neutral-500">
                House Mark · Monochrome Study
              </p>
            </div>
            <div className="lg:col-span-9">
              <p className="text-[10px] uppercase tracking-[0.3em] text-neutral-500">
                Editorial Philosophy
              </p>
              <h2 className="font-editorial mt-5 max-w-4xl text-4xl font-light leading-[1.06] tracking-[-0.015em] text-neutral-950 sm:text-6xl">
                Every Discovery Begins with the Unknown.
              </h2>
              <p className="mt-6 max-w-2xl text-sm leading-relaxed text-neutral-600">
                Conceived as a tactile digital garment study, BERONEE frames two
                opposing chapters inside a single continuous bolt of heavy woven
                linen. Scroll or draw the cloth across the viewport to expose the
                reverse slub weave, sculptural cylindrical tension, and the
                monochrome architectural archive resting beneath.
              </p>
            </div>
          </div>
        </section>

        {/* Three-plate textile & archive dossier */}
        <section
          id="craft"
          className="border-t border-neutral-900/12 bg-[#efefed] px-5 py-24 sm:px-8 sm:py-28"
        >
          <div className="mx-auto max-w-[1400px]">
            <div className="mb-14 flex flex-col justify-between gap-4 border-b border-neutral-900/12 pb-6 sm:flex-row sm:items-end">
              <div>
                <p className="text-[10px] uppercase tracking-[0.3em] text-neutral-500">
                  Material Index
                </p>
                <h2 className="font-editorial mt-2 text-3xl font-light text-neutral-950 sm:text-4xl">
                  Three Surfaces, One Continuous Plane
                </h2>
              </div>
              <p className="text-[10px] uppercase tracking-[0.24em] text-neutral-500">
                Palette: Bone · Ash · Slate · Charcoal
              </p>
            </div>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              {[
                {
                  index: '01',
                  title: 'Adventurer',
                  subtitle: 'Front Editorial Layer',
                  description:
                    'Monumental sandstone stepwells and drifting dunes toned in calm ash-stone grayscale with medium-format texture.',
                  image: ASSETS.front,
                  action: () => {
                    jumpToStage(0);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  },
                },
                {
                  index: '02',
                  title: 'Raw Linen Reverse',
                  subtitle: 'Interior Rolled Surface',
                  description:
                    'Heavyweight interlacing warp and weft cotton-linen threads revealed solely along the curling backside of the mesh.',
                  image: ASSETS.back,
                  action: () => {
                    jumpToStage(0.5);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  },
                },
                {
                  index: '03',
                  title: 'Historian',
                  subtitle: 'Archival Underlayer',
                  description:
                    'Fine architectural elevation drawings, geometric jali studies, and silver-gelatin photography receiving analytical cast shadows.',
                  image: ASSETS.underlayer,
                  action: () => {
                    jumpToStage(1);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  },
                },
              ].map((plate) => (
                <article key={plate.index} className="group flex flex-col">
                  <button
                    type="button"
                    onClick={plate.action}
                    className="relative aspect-[16/10] w-full overflow-hidden border border-neutral-900/12 bg-white text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950"
                  >
                    <Image
                      src={plate.image}
                      alt={`${plate.title} — ${plate.subtitle}`}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    />
                  </button>
                  <div className="mt-4 flex items-baseline justify-between border-b border-neutral-900/12 pb-3">
                    <span className="font-mono text-[10px] tracking-[0.2em] text-neutral-500">
                      PLATE {plate.index}
                    </span>
                    <span className="text-[10px] uppercase tracking-[0.22em] text-neutral-500">
                      {plate.subtitle}
                    </span>
                  </div>
                  <h3 className="font-editorial mt-3 text-2xl font-light text-neutral-950">
                    {plate.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-neutral-600">
                    {plate.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Minimal Swiss specification ledger */}
        <section className="border-t border-neutral-900/12 bg-white px-5 py-24 sm:px-8">
          <div className="mx-auto max-w-[1400px]">
            <div className="mb-10 flex items-end justify-between">
              <h2 className="text-[10px] font-medium uppercase tracking-[0.3em] text-neutral-500">
                Technical Specification
              </h2>
              <span className="font-mono text-[10px] tracking-[0.2em] text-neutral-400">
                WEBGL / GLSL / R3F
              </span>
            </div>

            <dl className="divide-y divide-neutral-900/12 border-y border-neutral-900/12">
              {[
                ['Deformation Model', 'Constant-arc-length inward exponential spiral with 6-step Newton-Raphson solver'],
                ['Surface Subdivision', '168 × 168 desktop · 96 × 96 mobile PlaneGeometry with DoubleSide shading'],
                ['Lighting & AO', 'Three-point studio balance, grazing linen Fresnel rim, procedural warp/weft bump, coil occlusion'],
                ['Shadow Projection', 'Analytical cylindrical penumbra & contact shadow shader on the Historian layer'],
                ['Color Architecture', 'Strict monochrome hierarchy — Bone #F7F7F5, Ash #EFEFED, Slate #525252, Ink #0C0C0C'],
                ['Interaction', 'GSAP ScrollTrigger pin/scrub, pointer drag along roll axis, accessible native range controls'],
              ].map(([term, detail]) => (
                <div
                  key={term}
                  className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-12 sm:gap-6"
                >
                  <dt className="text-[11px] uppercase tracking-[0.2em] text-neutral-950 sm:col-span-4">
                    {term}
                  </dt>
                  <dd className="text-xs leading-relaxed text-neutral-600 sm:col-span-8">
                    {detail}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      {/* Stark charcoal-black footer featuring inverted handwritten logo */}
      <footer className="bg-[#0c0c0c] px-5 py-16 text-[#f7f7f5] sm:px-8 sm:py-20">
        <div className="mx-auto flex max-w-[1400px] flex-col justify-between gap-12 sm:flex-row sm:items-end">
          <div>
            <div className="relative h-20 w-28">
              <Image
                src={ASSETS.logoLight}
                alt="BERONEE handwritten logo in white"
                fill
                sizes="112px"
                className="object-contain object-left"
              />
            </div>
            <p className="font-editorial mt-5 text-xl italic font-light text-neutral-200">
              “Every Discovery Begins with the Unknown.”
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:items-end">
            <div className="flex flex-wrap gap-6 text-[10px] uppercase tracking-[0.26em] text-neutral-400">
              <Link href="/" className="transition-colors hover:text-white">
                Flagship
              </Link>
              <Link
                href="/fabric-roll-demo"
                className="transition-colors hover:text-white"
              >
                Fabric Roll Demo
              </Link>
              <a href="#craft" className="transition-colors hover:text-white">
                Material Index
              </a>
            </div>
            <p className="text-[10px] tracking-[0.2em] text-neutral-500">
              © {new Date().getFullYear()} BERONEE. All rights reserved.
            </p>
          </div>
        </div>
      </footer>

      {/* Controls drawer (visible on demo route or when user toggles Controls) */}
      {controlsOpen && (
        <FabricControls
          forceVisible={true}
          progress={progress}
          curlRadius={curlRadius}
          axisAngle={axisAngle}
          rippleStrength={rippleStrength}
          scrollEnabled={scrollEnabled}
          dragEnabled={dragEnabled}
          onProgressChange={handleManualProgress}
          onCurlRadiusChange={setCurlRadius}
          onAxisAngleChange={setAxisAngle}
          onRippleStrengthChange={setRippleStrength}
          onScrollToggle={setScrollEnabled}
          onDragToggle={setDragEnabled}
          onReset={handleReset}
        />
      )}
    </div>
  );
}
