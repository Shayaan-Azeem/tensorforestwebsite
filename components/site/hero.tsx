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

export function Hero() {
  const survey = useJSON<Survey>('/data/survey.json')
  const section = useRef<HTMLElement>(null)
  const [narrow, setNarrow] = useState(false)
  const [step, setStep] = useState(0)
  const [hover, setHover] = useState(-1)
  const [still, setStill] = useState(false)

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

  // scroll progress → --q (1 = raw frames scattered on the ground, 0 = laid flat in flight order, processed to NDVI)
  useEffect(() => {
    const el = section.current
    if (!el) return
    if (prefersReducedMotion()) { el.style.setProperty('--q', '0'); return }
    let raf = 0
    const update = () => {
      raf = 0
      const r = el.getBoundingClientRect()
      const span = Math.max(1, el.offsetHeight - window.innerHeight)
      const p = Math.min(1, Math.max(0, -r.top / (span * 0.85)))
      const e = p * p * (3 - 2 * p)
      el.style.setProperty('--q', (1 - e).toFixed(4))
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
      style={{ height: still ? 'auto' : narrow ? '190svh' : '230svh' }}
    >
      <div className={`${still ? 'min-h-[100svh]' : 'sticky top-0 h-[100svh]'} flex flex-col overflow-hidden`}>
        <div className="gutter pt-24 md:pt-28">
          <div className="shell grid gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:items-end">
            <div>
              <h1 className="text-[clamp(44px,7.4vw,112px)] font-medium leading-[0.9] tracking-[-0.05em] text-balance">
                Drones that map forests.
              </h1>
              <div className="mt-5 flex flex-wrap items-baseline gap-x-5 gap-y-1.5 text-[15px] text-night-ink">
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
                <span className="font-mono text-[12.5px] text-night-mute">Oakville, Ontario</span>
              </div>
            </div>
            <div>
              <p className="max-w-[46ch] text-[16.5px] leading-relaxed text-night-mute">
                Open source drones and satellite models for measuring forest health, wildfire fuel, and soil carbon.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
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

        <div className="hero-stage relative min-h-0 flex-1" aria-hidden>
          <div className="hero-plane" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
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
        </div>
      </div>
    </section>
  )
}
