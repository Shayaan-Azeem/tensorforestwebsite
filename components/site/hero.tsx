'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { prefersReducedMotion, useJSON, type Survey } from '@/lib/site-data'

// Each tile is a short run of consecutive survey frames, played back like a clip.
const CLIP = 6

type Pt = [number, number]

// Perspective quad matching Google FireSat's oblique forest proportion inside 1200 x 580
const QL: Pt = [128, 282]
const QT: Pt = [696, 152]
const QR: Pt = [1096, 354]
const QB: Pt = [488, 536]

function quadPt(u: number, v: number): Pt {
  const x = (1 - u) * (1 - v) * QL[0] + u * (1 - v) * QT[0] + u * v * QR[0] + (1 - u) * v * QB[0]
  const y = (1 - u) * (1 - v) * QL[1] + u * (1 - v) * QT[1] + u * v * QR[1] + (1 - u) * v * QB[1]
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10]
}

const STEPS = 20
const U_LINES = Array.from({ length: STEPS - 1 }, (_, i) => [quadPt((i + 1) / STEPS, 0), quadPt((i + 1) / STEPS, 1)] as const)
const V_LINES = Array.from({ length: STEPS - 1 }, (_, i) => [quadPt(0, (i + 1) / STEPS), quadPt(1, (i + 1) / STEPS)] as const)

// Highlighted 1.5 x 1.5 m TensorForest cell inside the 30 x 30 m Landsat pixel
const CELL_U = 7
const CELL_V = 2
const CELL_POLY = [
  quadPt(CELL_U / STEPS, CELL_V / STEPS),
  quadPt((CELL_U + 1) / STEPS, CELL_V / STEPS),
  quadPt((CELL_U + 1) / STEPS, (CELL_V + 1) / STEPS),
  quadPt(CELL_U / STEPS, (CELL_V + 1) / STEPS),
].map(([x, y]) => `${x},${y}`).join(' ')
const CELL_TOP = quadPt((CELL_U + 0.5) / STEPS, CELL_V / STEPS)
const OUTER_TARGET = quadPt(1, 0.24)
const OUTER_POLY = [QL, QT, QR, QB].map(([x, y]) => `${x},${y}`).join(' ')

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

  // scroll progress → --z (0 = sunlit aerial canopy + 30 m satellite grid, 1 = zoomed into drone frames)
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
        <div className="gutter relative z-20 pt-20 pb-4 md:pt-24">
          <div className="shell grid gap-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:items-end">
            <div>
              <h1 className="text-[clamp(40px,6.4vw,96px)] font-medium leading-[0.9] tracking-[-0.05em] text-balance">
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
              </div>
            </div>
            <div>
              <p className="max-w-[46ch] text-[15.5px] leading-relaxed text-night-mute">
                Open source drones and satellite models for measuring forest health, wildfire fuel, and soil carbon.
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <a href="#overview" className="rounded-lg bg-night-ink px-5 py-2.5 text-[14px] font-medium text-night transition-opacity hover:opacity-85">
                  Project overview
                </a>
                <a href="/writing" className="rounded-lg border border-night-line px-5 py-2.5 text-[14px] text-night-ink transition-colors hover:border-night-mute">
                  Read the writeups
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="hero-stage relative min-h-0 flex-1 pb-11">
          {/* Layer 1: FireSat-style rounded sunlit aerial canopy + borderless callouts & diagonal leader lines */}
          <div className="hero-aerial-card pointer-events-none absolute inset-x-0 inset-y-0 z-10 flex items-center justify-center gutter pb-11">
            <div className="shell relative h-full max-h-[540px] w-full overflow-hidden rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.65)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/forest-canopy.jpg"
                alt="Sunlit aerial forest canopy showing a 30 m Landsat pixel subdivided into 400 cells of 1.5 m"
                className="size-full object-cover object-center brightness-[0.92] contrast-[1.06] saturate-[1.12]"
              />

              {/* Subtle top scrim only, keeping the sunlit green forest bright and vivid */}
              <div
                aria-hidden
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(to bottom, rgba(10,18,10,0.52) 0%, rgba(10,18,10,0.16) 34%, rgba(10,18,10,0.04) 68%, rgba(10,18,10,0.22) 100%)',
                }}
              />

              {/* Unified scalable SVG: 20x20 perspective grid + FireSat-style borderless typography & 45° leader lines */}
              <svg
                viewBox="0 0 1200 580"
                preserveAspectRatio="xMidYMid meet"
                className="absolute inset-0 size-full"
                role="img"
                aria-label="TensorForest maps 1.5 by 1.5 metre cells, 1/400th the area of a 30 by 30 metre Landsat satellite pixel"
              >
                <defs>
                  <filter id="tf-shadow" x="-10%" y="-10%" width="120%" height="120%">
                    <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000000" floodOpacity="0.48" />
                  </filter>
                </defs>

                {/* Inner 20 x 20 grid lines */}
                <g stroke="rgba(255,255,255,0.44)" strokeWidth="1">
                  {U_LINES.map(([a, b], i) => (
                    <line key={`u-${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
                  ))}
                  {V_LINES.map(([a, b], i) => (
                    <line key={`v-${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
                  ))}
                </g>

                {/* Outer 30 x 30 m Landsat pixel perimeter */}
                <polygon points={OUTER_POLY} fill="rgba(8,14,8,0.08)" stroke="#ffffff" strokeWidth="2.6" />

                {/* Single highlighted 1.5 x 1.5 m TensorForest cell */}
                <polygon points={CELL_POLY} fill="#d93829" stroke="#ffffff" strokeWidth="2.2" />

                {/* Left callout: TensorForest (borderless display type + underline + diagonal leader to red cell) */}
                <g className="hidden sm:block" filter="url(#tf-shadow)">
                  <text x="48" y="84" fill="#ffffff" fontSize="50" fontWeight="600" letterSpacing="-1.4" fontFamily="var(--font-sans), sans-serif">
                    TensorForest
                  </text>
                  <polyline points={`48,104 330,104 ${CELL_TOP[0]},${CELL_TOP[1]}`} fill="none" stroke="#ffffff" strokeWidth="2.2" />
                  <text x="48" y="138" fill="#ffffff" fontSize="20" fontWeight="400" fontFamily="var(--font-sans), sans-serif">
                    Maps canopy at 1/400th
                  </text>
                  <text x="48" y="166" fill="#ffffff" fontSize="20" fontWeight="400" fontFamily="var(--font-sans), sans-serif">
                    the size of Landsat pixels,
                  </text>
                  <text x="48" y="194" fill="#ffffff" fontSize="20" fontWeight="400" fontFamily="var(--font-sans), sans-serif">
                    down to
                  </text>
                  <rect x="128" y="173" width="118" height="27" rx="4" fill="#d93829" />
                  <text x="187" y="192" textAnchor="middle" fill="#ffffff" fontSize="17" fontWeight="600" fontFamily="var(--font-mono), monospace">
                    1.5 × 1.5 m
                  </text>
                  <text x="254" y="194" fill="#ffffff" fontSize="20" fontWeight="400" fontFamily="var(--font-sans), sans-serif">
                    cells.
                  </text>
                </g>

                {/* Right callout: Public Satellites (borderless type + underline + diagonal leader to outer perimeter) */}
                <g className="hidden sm:block" filter="url(#tf-shadow)">
                  <text x="908" y="68" fill="#ffffff" fontSize="28" fontWeight="600" letterSpacing="-0.6" fontFamily="var(--font-sans), sans-serif">
                    Public Satellites
                  </text>
                  <text x="908" y="95" fill="rgba(255,255,255,0.9)" fontSize="20" fontWeight="500" fontFamily="var(--font-sans), sans-serif">
                    Landsat imagery
                  </text>
                  <polyline points={`1148,110 908,110 ${OUTER_TARGET[0]},${OUTER_TARGET[1]}`} fill="none" stroke="#ffffff" strokeWidth="2.2" />
                  <text x="908" y="142" fill="#ffffff" fontSize="20" fontWeight="400" fontFamily="var(--font-sans), sans-serif">
                    Sees forests at
                  </text>
                  <rect x="908" y="153" width="108" height="27" rx="4" fill="#ffffff" />
                  <text x="962" y="172" textAnchor="middle" fill="#090B09" fontSize="17" fontWeight="600" fontFamily="var(--font-mono), monospace">
                    30 × 30 m
                  </text>
                  <text x="1024" y="173" fill="#ffffff" fontSize="20" fontWeight="400" fontFamily="var(--font-sans), sans-serif">
                    per pixel,
                  </text>
                  <text x="908" y="202" fill="#ffffff" fontSize="20" fontWeight="400" fontFamily="var(--font-sans), sans-serif">
                    averaging dozens of trees.
                  </text>
                </g>
              </svg>

              {/* Legible HTML callouts on small phones where scaled SVG text would drop below 10px */}
              <div className="pointer-events-none absolute inset-x-3 top-3 grid grid-cols-2 gap-2 sm:hidden">
                <div className="rounded-lg bg-night/70 px-2.5 py-2 backdrop-blur-sm">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[12px] font-semibold text-white">TensorForest</span>
                    <span className="rounded bg-[#d93829] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-white">1.5 × 1.5 m</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-white/90">1/400th of a Landsat pixel.</p>
                </div>
                <div className="rounded-lg bg-night/70 px-2.5 py-2 backdrop-blur-sm">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[12px] font-semibold text-white">Landsat</span>
                    <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-night">30 × 30 m</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-white/90">Averages dozens of trees.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Layer 2: Real Oakville drone survey tiles emerging from the same 3D plane and settling into NDVI */}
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
          <div className="pointer-events-none absolute inset-x-0 bottom-3.5 z-20 gutter">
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
