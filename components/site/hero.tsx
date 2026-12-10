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
  const ground = useRef<HTMLDivElement>(null)
  const [leaders, setLeaders] = useState<Line[]>([])

  const cols = narrow ? 4 : 9
  const rows = narrow ? 6 : 5
  // right half of the grid shows what Landsat sees: one averaged colour per square
  const pixelFrom = Math.ceil(cols / 2)
  const cellIndex = cols + 1
  const edgeIndex = cols + cols - 2
  const [pixels, setPixels] = useState<string[]>([])

  useEffect(() => {
    const img = new Image()
    img.src = '/images/forest-nadir.jpg'
    img.onload = () => {
      const bw = 12, bh = 9
      const cv = document.createElement('canvas')
      cv.width = cols * bw
      cv.height = rows * bh
      const ctx = cv.getContext('2d', { willReadFrequently: true })
      if (!ctx) return
      // same crop as background-size: cover on the plane
      const aspect = (cols * 4) / (rows * 3)
      let sw = img.width, sh = img.height
      if (aspect > sw / sh) sh = sw / aspect
      else sw = sh * aspect
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, cv.width, cv.height)
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data
      const out: string[] = []
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          let R = 0, G = 0, B = 0
          for (let y = r * bh; y < (r + 1) * bh; y++) {
            for (let x = c * bw; x < (c + 1) * bw; x++) {
              const k = (y * cv.width + x) * 4
              R += d[k]; G += d[k + 1]; B += d[k + 2]
            }
          }
          const n = bw * bh
          out.push(`rgb(${Math.round(R / n)},${Math.round(G / n)},${Math.round(B / n)})`)
        }
      }
      setPixels(out)
    }
  }, [cols, rows])

  // leader lines from each callout's rule to its grid square, measured from the projected 3D tiles
  const measure = useCallback(() => {
    // forest-ground.jpg is a 5 × 5 mirrored tiling of forest-nadir.jpg; line its centre-bottom tile
    // (column 2, row 3) up with the texture under the grid so the forest runs past the grid seamlessly
    const g = ground.current
    const pl = g?.parentElement
    if (g && pl) {
      const W = pl.offsetWidth, H = pl.offsetHeight
      const tw = W / H > 4 / 3 ? W : (H * 4) / 3
      const th = (tw * 3) / 4
      g.style.backgroundSize = `${5 * tw}px ${5 * th}px`
      g.style.backgroundPosition = `${2 * W + (W - tw) / 2 - 2 * tw}px ${3 * H + (H - th) / 2 - 3 * th}px`
    }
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
      el.style.setProperty('--z', '0')
      el.style.setProperty('--q', '1')
      setPhase(0)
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
      className="relative bg-white text-ink"
      style={{ height: still ? 'auto' : narrow ? '230svh' : '290svh' }}
    >
      <div className={`${still ? 'min-h-[100svh]' : 'sticky top-0 h-[100svh]'} flex flex-col overflow-hidden`}>
        <div className="gutter relative z-20 pt-20 pb-2 text-center md:pt-24">
          <h1 className="text-[clamp(28px,3.4vw,46px)] font-medium leading-[1.08] tracking-[-0.025em] text-balance">
            Drones that map forests
          </h1>
          <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-[14.5px] text-ink">
            <a
              href="https://shayaanazeem.com"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-line underline-offset-4 transition-colors hover:decoration-ink"
            >
              Shayaan Azeem
            </a>
            <a
              href="https://rohanth.com"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-line underline-offset-4 transition-colors hover:decoration-ink"
            >
              Rohanth Marem
            </a>
            <span>Arnnav Kudale</span>
          </div>
        </div>

        <div className="gutter flex min-h-0 flex-1 flex-col pb-5 pt-3">
        <div ref={stage} className="hero-stage hero-figure relative min-h-0 flex-1">
          <div className="hero-shade pointer-events-none absolute inset-0 z-[15]" />
          <p className="sr-only">
            A grid laid over a forest. On the left half each square is sharp, as TensorForest's drone sees it; on the right half each square is a single averaged colour, as a 30 by 30 metre Landsat pixel sees it. Scrolling fills every square with a real drone frame, then lays the grid flat as an NDVI map.
          </p>

          {/* FireSat-style callouts with leader lines into the grid */}
          <div className="hero-callouts pointer-events-none absolute inset-0 z-20" aria-hidden>
            <div className="absolute inset-x-0 top-[5%] hidden px-[4%] sm:block [@media(max-height:560px)]:hidden">
              <div className="shell flex items-start justify-between">
                <div className="max-w-[290px] [text-shadow:0_1px_8px_rgba(0,0,0,0.55)]">
                  <div className="text-[clamp(30px,3.4vw,46px)] font-semibold leading-none tracking-[-0.03em] text-white">TensorForest</div>
                  <div ref={leftRule} className="mt-3 h-0 w-full" />
                  <p className="mt-4 text-[clamp(14px,1.3vw,17px)] leading-snug text-white/90">
                    Our drone frames resolve individual tree crowns at{' '}
                    <span className="rounded bg-[#d93829] px-1.5 py-0.5 text-[0.88em] font-semibold text-white [text-shadow:none]">centimetre</span>{' '}
                    scale.
                  </p>
                </div>
                <div className="max-w-[270px] [text-shadow:0_1px_8px_rgba(0,0,0,0.55)]">
                  <div className="text-[clamp(20px,1.9vw,26px)] font-semibold leading-tight tracking-[-0.02em] text-white">Public Satellites</div>
                  <div className="text-[clamp(14px,1.3vw,17px)] text-white/75">Landsat imagery</div>
                  <div ref={rightRule} className="-ml-16 mt-3 h-0 w-[calc(100%+4rem)]" />
                  <p className="mt-4 text-[clamp(14px,1.3vw,17px)] leading-snug text-white/90">
                    Collapses every{' '}
                    <span className="rounded bg-white px-1.5 py-0.5 text-[0.88em] font-semibold text-night [text-shadow:none]">30 × 30 m</span>{' '}
                    patch of forest into one averaged pixel.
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
            <div className="absolute inset-x-0 top-2.5 grid grid-cols-2 gap-2 px-2.5 sm:hidden">
              <div className="rounded-lg bg-black/45 px-2.5 py-2 backdrop-blur-sm">
                <div className="flex items-center gap-1.5">
                  <span className="inline-block size-2.5 rounded-[2px] border-2 border-[#e0442f]" />
                  <span className="text-[12.5px] font-semibold text-white">TensorForest</span>
                </div>
                <p className="mt-1 text-[11.5px] leading-snug text-white/80">Sharp frames, down to single tree crowns.</p>
              </div>
              <div className="rounded-lg bg-black/45 px-2.5 py-2 backdrop-blur-sm">
                <div className="flex items-center gap-1.5">
                  <span className="text-[12.5px] font-semibold text-white">Landsat</span>
                  <span className="rounded bg-white px-1 py-px text-[10.5px] font-semibold text-night">30 × 30 m</span>
                </div>
                <p className="mt-1 text-[11.5px] leading-snug text-white/80">One averaged pixel per square.</p>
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
            <div ref={ground} className="hero-ground" />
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
                  {i % cols >= pixelFrom && pixels[i] && <div className="hero-pixel absolute inset-0" style={{ background: pixels[i] }} />}
                  {i === cellIndex && <div className="hero-cell absolute inset-0" />}
                  {i === edgeIndex && <div className="hero-sat absolute inset-0" />}
                </div>
              )
            })}
          </div>

        </div>
        </div>
      </div>
    </section>
  )
}
