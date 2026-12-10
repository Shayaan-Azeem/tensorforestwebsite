'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { prefersReducedMotion, useJSON, type Survey } from '@/lib/site-data'

// Each tile is a short run of consecutive survey frames, played back like a clip.
const CLIP = 6

type Line = { x1: number; y1: number; x2: number; y2: number; x3: number; y3: number }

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
  const stage = useRef<HTMLDivElement>(null)
  const leftRule = useRef<HTMLDivElement>(null)
  const rightRule = useRef<HTMLDivElement>(null)
  const cellTile = useRef<HTMLDivElement>(null)
  const edgeTile = useRef<HTMLDivElement>(null)
  const [leaders, setLeaders] = useState<Line[]>([])

  const cols = narrow ? 4 : 9
  const rows = narrow ? 6 : 5
  // the red highlighted grid square and the outer-edge square the satellite callout points at
  const cellIndex = cols + 2
  const edgeIndex = cols - 1

  // leader lines from each callout's rule to its grid square, measured from the projected 3D tiles
  const measure = useCallback(() => {
    const st = stage.current?.getBoundingClientRect()
    const lr = leftRule.current?.getBoundingClientRect()
    const rr = rightRule.current?.getBoundingClientRect()
    const ct = cellTile.current?.getBoundingClientRect()
    const et = edgeTile.current?.getBoundingClientRect()
    if (!st || !lr || !rr || !ct || !et || !lr.width) return
    const r = (n: number) => Math.round(n)
    setLeaders([
      { x1: r(lr.left - st.left), y1: r(lr.top - st.top), x2: r(lr.right - st.left), y2: r(lr.top - st.top), x3: r(ct.left + ct.width / 2 - st.left), y3: r(ct.top + ct.height / 2 - st.top) },
      { x1: r(rr.right - st.left), y1: r(rr.top - st.top), x2: r(rr.left - st.left), y2: r(rr.top - st.top), x3: r(et.left + et.width / 2 - st.left), y3: r(et.top + et.height / 2 - st.top) },
    ])
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 720px)')
    const on = () => setNarrow(mq.matches)
    on()
    mq.addEventListener('change', on)
    setStill(prefersReducedMotion())
    return () => mq.removeEventListener('change', on)
  }, [])

  // scroll progress → --z (0 = forest texture under an empty grid, 1 = every grid square filled with its drone frame)
  //                → --q (1 = grid tilted in 3D, 0 = laid flat facing the viewer, processed to NDVI)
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
      const z = smoothstep((p - 0.04) / 0.4)
      const q = 1 - smoothstep((p - 0.44) / 0.5)
      el.style.setProperty('--z', z.toFixed(4))
      el.style.setProperty('--q', q.toFixed(4))
      if (z === 0) measure()
      const nextPhase: 0 | 1 | 2 = p < 0.2 ? 0 : p < 0.62 ? 1 : 2
      setPhase((prev) => (prev === nextPhase ? prev : nextPhase))
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(raf) }
  }, [narrow, measure])

  useEffect(() => {
    if (!survey) return
    const id = requestAnimationFrame(measure)
    document.fonts?.ready.then(measure)
    return () => cancelAnimationFrame(id)
  }, [survey, narrow, measure])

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

  // tiles: one clip per grid square in flight order; frames fill the grid along its diagonal
  const tiles = useMemo(() => {
    if (!survey) return []
    const ids = survey.photos.map((p) => p[0]).sort((a, b) => a - b)
    const n = cols * rows
    const rnd = rng(11)
    return Array.from({ length: n }, (_, i) => {
      const start = Math.floor((i / n) * (ids.length - CLIP))
      const c = i % cols, r = Math.floor(i / cols)
      return {
        frames: ids.slice(start, start + CLIP),
        phase: Math.floor(rnd() * 3),
        t: ((c + r) / (cols + rows - 2)) * 0.42 + rnd() * 0.06,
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

        <div ref={stage} className="hero-stage relative min-h-0 flex-1 pb-11">
          <p className="sr-only">
            A grid laid over a forest. Each square is one TensorForest drone frame, far finer than a 30 by 30 metre Landsat pixel. Scrolling fills every square with its frame, then lays the grid flat as an NDVI map.
          </p>

          {/* FireSat-style callouts with leader lines into the grid */}
          <div className="hero-callouts pointer-events-none absolute inset-0 z-20" aria-hidden>
            <div className="gutter absolute inset-x-0 top-[3%] hidden sm:block [@media(max-height:560px)]:hidden">
              <div className="shell flex items-start justify-between">
                <div className="max-w-[290px] [text-shadow:0_1px_8px_rgba(0,0,0,0.55)]">
                  <div className="text-[clamp(30px,3.4vw,46px)] font-semibold leading-none tracking-[-0.03em] text-white">TensorForest</div>
                  <div ref={leftRule} className="mt-3 h-0 w-full" />
                  <p className="mt-4 text-[clamp(14px,1.3vw,17px)] leading-snug text-white/90">
                    Each square is one of our drone frames, sharp enough to see individual tree crowns.
                  </p>
                </div>
                <div className="max-w-[270px] [text-shadow:0_1px_8px_rgba(0,0,0,0.55)]">
                  <div className="text-[clamp(20px,1.9vw,26px)] font-semibold leading-tight tracking-[-0.02em] text-white">Public Satellites</div>
                  <div className="text-[clamp(14px,1.3vw,17px)] text-white/75">Landsat imagery</div>
                  <div ref={rightRule} className="-ml-16 mt-3 h-0 w-[calc(100%+4rem)]" />
                  <p className="mt-4 text-[clamp(14px,1.3vw,17px)] leading-snug text-white/90">
                    Sees forests at{' '}
                    <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[0.88em] font-semibold text-night [text-shadow:none]">30 × 30 m</span>{' '}
                    per pixel, averaging dozens of trees.
                  </p>
                </div>
              </div>
            </div>
            <svg className="absolute inset-0 hidden size-full sm:block [@media(max-height:560px)]:hidden" fill="none" stroke="#fff" strokeWidth="1.5">
              {leaders.map((l, i) => (
                <polyline key={i} points={`${l.x1},${l.y1} ${l.x2},${l.y2} ${l.x3},${l.y3}`} />
              ))}
              {leaders.map((l, i) => (
                <circle key={`d-${i}`} cx={l.x3} cy={l.y3} r="3" fill="#fff" stroke="none" />
              ))}
            </svg>

            {/* phones: compact labels instead of leader lines */}
            <div className="gutter absolute inset-x-0 top-2 grid grid-cols-2 gap-2 sm:hidden">
              <div className="rounded-lg bg-white/[0.06] px-2.5 py-2">
                <div className="flex items-center gap-1.5">
                  <span className="inline-block size-2.5 rounded-[2px] bg-[#d93829]" />
                  <span className="text-[12.5px] font-semibold text-white">TensorForest</span>
                </div>
                <p className="mt-1 text-[11.5px] leading-snug text-white/80">Each square is one drone frame.</p>
              </div>
              <div className="rounded-lg bg-white/[0.06] px-2.5 py-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[12.5px] font-semibold text-white">Landsat</span>
                  <span className="rounded bg-white px-1 py-px font-mono text-[10.5px] font-semibold text-night">30 × 30 m</span>
                </div>
                <p className="mt-1 text-[11.5px] leading-snug text-white/80">Averages dozens of trees.</p>
              </div>
            </div>
          </div>

          {/* One grid: forest texture + cell lines first, then each cell fills with its real survey frame, then NDVI */}
          <div
            className="hero-plane z-10"
            style={{
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              pointerEvents: phase === 0 ? 'none' : 'auto',
            }}
            aria-hidden
          >
            <div className="hero-texture" />
            {tiles.map((t, i) => {
              const id = t.frames[Math.floor((step + t.phase) / 3) % t.frames.length]
              return (
                <div
                  key={i}
                  ref={i === cellIndex ? cellTile : i === edgeIndex ? edgeTile : undefined}
                  className="hero-tile"
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(-1)}
                  style={{ ['--t' as string]: t.t }}
                >
                  <div className="frame-tile hero-raw absolute inset-0" style={sprite(id, 'raw')} />
                  <div className={`frame-tile absolute inset-0 ${hover === i ? '' : 'hero-ndvi'}`} style={{ ...sprite(id, 'ndvi'), opacity: hover === i ? 0 : undefined }} />
                  {i === cellIndex && <div className="hero-cell absolute inset-0" />}
                </div>
              )
            })}
          </div>

          {/* Subtle scroll phase indicator */}
          <div className="pointer-events-none absolute inset-x-0 bottom-3.5 z-20 gutter">
            <div className="shell flex items-center justify-between font-mono text-[11.5px] tracking-[0.04em]">
              <div className="flex items-center gap-4 sm:gap-6">
                <span className={phase === 0 ? 'text-white' : 'text-white/40'}>01 Survey grid</span>
                <span className={phase === 1 ? 'text-white' : 'text-white/40'}>02 Drone frames</span>
                <span className={phase === 2 ? 'text-white' : 'text-white/40'}>03 NDVI map</span>
              </div>
              {phase === 0 && !still && (
                <span className="hidden text-white/65 sm:inline">Scroll to fill the grid with drone frames ↓</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
