'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { prefersReducedMotion, useJSON, type Survey } from '@/lib/site-data'

// Each tile is a short run of consecutive survey frames, played back like a clip.
const CLIP = 6

function sprite(id: number, layer: 'raw' | 'ndvi') {
  const sheet = Math.floor(id / 100), k = id % 100, c = k % 10, r = Math.floor(k / 10)
  return {
    backgroundImage: `url(/survey/thumbs_${layer}_${sheet}.jpg)`,
    backgroundPosition: `${(c / 9) * 100}% ${(r / 9) * 100}%`,
  }
}

function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
}

function smoothstep(t: number) {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

export function Hero() {
  const survey = useJSON<Survey>('/data/survey.json')
  const section = useRef<HTMLElement>(null)
  const [narrow, setNarrow] = useState(false)
  const [step, setStep] = useState(0)
  const [hover, setHover] = useState(-1)
  const [still, setStill] = useState(false)
  const [phase, setPhase] = useState<0 | 1 | 2>(0)

  const cols = narrow ? 4 : 9
  const rows = narrow ? 6 : 5

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 720px)')
    const on = () => setNarrow(mq.matches)
    on()
    mq.addEventListener('change', on)
    setStill(prefersReducedMotion())
    return () => mq.removeEventListener('change', on)
  }, [])

  // scroll progress → --z (0 = wide aerial canopy + 30 m satellite grid, 1 = zoomed into drone frames)
  //                → --q (1 = raw drone frames scattered in 3D, 0 = laid flat in flight order, processed to NDVI)
  useEffect(() => {
    const el = section.current
    if (!el) return
    if (prefersReducedMotion()) {
      el.style.setProperty('--z', '1')
      el.style.setProperty('--q', '0')
      setPhase(2)
      return
    }
    let raf = 0
    const update = () => {
      raf = 0
      const r = el.getBoundingClientRect()
      const span = Math.max(1, el.offsetHeight - window.innerHeight)
      const p = Math.min(1, Math.max(0, -r.top / (span * 0.9)))
      const z = smoothstep((p - 0.02) / 0.44)
      const q = 1 - smoothstep((p - 0.34) / 0.56)
      el.style.setProperty('--z', z.toFixed(4))
      el.style.setProperty('--q', q.toFixed(4))
      const nextPhase: 0 | 1 | 2 = p < 0.28 ? 0 : p < 0.68 ? 1 : 2
      setPhase((prev) => (prev === nextPhase ? prev : nextPhase))
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(raf) }
  }, [narrow])

  // advance the clips while the hero is on screen
  useEffect(() => {
    const el = section.current
    if (!el || prefersReducedMotion()) return
    let id: ReturnType<typeof setInterval> | undefined
    const io = new IntersectionObserver(([e]) => {
      clearInterval(id)
      if (e.isIntersecting) id = setInterval(() => setStep((s) => s + 1), 380)
    })
    io.observe(el)
    return () => { io.disconnect(); clearInterval(id) }
  }, [])

  // tiles: clip start frames in flight order, plus a scatter pose for each
  const tiles = useMemo(() => {
    if (!survey) return []
    const ids = survey.photos.map((p) => p[0]).sort((a, b) => a - b)
    const n = cols * rows
    const rnd = rng(11)
    return Array.from({ length: n }, (_, i) => {
      const start = Math.floor((i / n) * (ids.length - CLIP))
      return {
        frames: ids.slice(start, start + CLIP),
        phase: Math.floor(rnd() * 3),
        dx: (rnd() - 0.5) * 70,
        dy: (rnd() - 0.5) * 90,
        dz: rnd() * 90,
        rz: (rnd() - 0.5) * 26,
        // when this tile switches to NDVI during the settle: a sweep in flight order, with jitter
        t: 0.25 + (i / n) * 0.45 + rnd() * 0.12,
      }
    })
  }, [survey, cols, rows])

  return (
    <section
      id="top"
      ref={section}
      className="relative bg-night text-night-ink"
      style={{ height: still ? 'auto' : narrow ? '230svh' : '290svh' }}
    >
      <div className={`${still ? 'min-h-[100svh]' : 'sticky top-0 h-[100svh]'} flex flex-col overflow-hidden`}>
        <div className="gutter relative z-20 pt-20 pb-3 md:pt-24">
          <div className="shell grid gap-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:items-end">
            <div>
              <h1 className="text-[clamp(40px,6.8vw,104px)] font-medium leading-[0.9] tracking-[-0.05em] text-balance">
                Drones that map forests.
              </h1>
              <div className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[14.5px] text-night-ink">
                <a
                  href="https://shayaanazeem.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-night-line underline-offset-4 transition-colors hover:decoration-night-ink"
                >
                  Shayaan Azeem
                </a>
                <a
                  href="https://rohanth.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-night-line underline-offset-4 transition-colors hover:decoration-night-ink"
                >
                  Rohanth Marem
                </a>
                <span>Arnnav Kudale</span>
                <span className="font-mono text-[12px] text-night-mute">Oakville, Ontario</span>
              </div>
            </div>
            <div>
              <p className="max-w-[46ch] text-[15.5px] leading-relaxed text-night-mute">
                Open source drones and satellite models for measuring forest health, wildfire fuel, and soil carbon.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <a href="#overview" className="bg-night-ink px-5 py-2.5 text-[14px] font-medium text-night transition-opacity hover:opacity-85">
                  Project overview
                </a>
                <a href="/writing" className="border border-night-line px-5 py-2.5 text-[14px] text-night-ink transition-colors hover:border-night-mute">
                  Read the writeups
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="hero-stage relative min-h-0 flex-1">
          {/* Layer 1: Wide oblique aerial forest backdrop that zooms in as you scroll */}
          <div className="hero-aerial pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/forest-canopy.jpg"
              alt=""
              className="size-full object-cover object-center brightness-[0.74] contrast-[1.08] saturate-[0.94]"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, #090B09 0%, rgba(9,11,9,0.28) 18%, rgba(9,11,9,0.06) 52%, rgba(9,11,9,0.45) 84%, #090B09 100%)',
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 82% 76% at 50% 52%, transparent 45%, rgba(9,11,9,0.72) 100%)',
              }}
            />
          </div>

          {/* Layer 2: True 3D perspective-projected 30 x 30 m Landsat pixel subdivided into 20 x 20 (1.5 m) cells */}
          <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
            <div className="hero-sat-plane relative">
              {/* Outer geospatial corner ticks */}
              <span className="absolute -left-2 -top-2 h-3 w-3 border-l-2 border-t-2 border-white" />
              <span className="absolute -right-2 -top-2 h-3 w-3 border-r-2 border-t-2 border-white" />
              <span className="absolute -bottom-2 -left-2 h-3 w-3 border-b-2 border-l-2 border-white" />
              <span className="absolute -bottom-2 -right-2 h-3 w-3 border-b-2 border-r-2 border-white" />

              {/* Single 1.5 x 1.5 m TensorForest cell */}
              <div
                className="absolute border border-white bg-[#e03e2d]"
                style={{
                  left: '45%',
                  top: '25%',
                  width: '5%',
                  height: '5%',
                  boxShadow: '0 0 18px rgba(224, 62, 45, 0.9), 0 0 4px rgba(255, 255, 255, 0.9)',
                }}
              />
            </div>
          </div>

          {/* Layer 3: Editorial resolution callouts (always legible at every viewport width) */}
          <div className="hero-hud pointer-events-none absolute inset-x-0 top-4 z-10 gutter md:top-6">
            <div className="shell flex flex-col justify-between gap-2.5 sm:flex-row sm:items-start">
              <div className="flex max-w-[330px] items-center gap-3 border border-white/15 bg-night/75 px-3.5 py-2.5 backdrop-blur-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/survey/frame_253_raw.jpg"
                  alt="TensorForest aerial drone frame"
                  className="hidden h-12 w-16 shrink-0 border border-white/25 object-cover sm:block"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="inline-block h-2.5 w-2.5 shrink-0 bg-[#e03e2d]" />
                    <span className="text-[13px] font-medium text-white">TensorForest</span>
                    <span className="bg-[#e03e2d] px-1.5 py-0.5 font-mono text-[11px] font-medium text-white">
                      1.5 × 1.5 m
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] leading-snug text-white/80">
                    1/400th of a Landsat pixel · cm drone frames + LiDAR
                  </p>
                </div>
              </div>

              <div className="max-w-[280px] border border-white/15 bg-night/75 px-3.5 py-2.5 backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <span className="inline-block h-2.5 w-2.5 shrink-0 border border-white" />
                  <span className="text-[13px] font-medium text-white">Public Satellites</span>
                  <span className="bg-white px-1.5 py-0.5 font-mono text-[11px] font-medium text-night">
                    30 × 30 m
                  </span>
                </div>
                <p className="mt-1 text-[12px] leading-snug text-white/80">
                  One Landsat pixel averages dozens of trees into a single value
                </p>
              </div>
            </div>
          </div>

          {/* Layer 4: Real Oakville drone survey tiles emerging from the same 3D plane and settling into NDVI */}
          <div
            className="hero-plane relative z-10"
            style={{
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              pointerEvents: phase === 0 ? 'none' : 'auto',
            }}
            aria-hidden
          >
            {tiles.map((t, i) => {
              const id = t.frames[Math.floor((step + t.phase) / 3) % t.frames.length]
              return (
                <div
                  key={i}
                  className="hero-tile"
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(-1)}
                  style={{ ['--dx' as string]: `${t.dx}px`, ['--dy' as string]: `${t.dy}px`, ['--dz' as string]: `${t.dz}px`, ['--rz' as string]: `${t.rz}deg`, ['--t' as string]: t.t }}
                >
                  <div className="frame-tile absolute inset-0" style={sprite(id, 'raw')} />
                  <div className={`frame-tile absolute inset-0 ${hover === i ? '' : 'hero-ndvi'}`} style={{ ...sprite(id, 'ndvi'), opacity: hover === i ? 0 : undefined }} />
                </div>
              )
            })}
          </div>

          {/* Subtle scroll phase indicator */}
          <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 gutter">
            <div className="shell flex items-center justify-between font-mono text-[11.5px] tracking-[0.04em]">
              <div className="flex items-center gap-4 sm:gap-6">
                <span className={phase === 0 ? 'text-white' : 'text-white/40'}>01 Satellite 30 m</span>
                <span className={phase === 1 ? 'text-white' : 'text-white/40'}>02 Drone frames</span>
                <span className={phase === 2 ? 'text-white' : 'text-white/40'}>03 NDVI map</span>
              </div>
              {phase === 0 && !still && (
                <span className="hidden text-white/65 sm:inline">Scroll to zoom into drone frames ↓</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
