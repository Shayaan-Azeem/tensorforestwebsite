'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { prefersReducedMotion, useJSON, type Survey } from '@/lib/site-data'
import type { createForest, ForestVariant } from './hero-forest'
import { PALETTE, posterTile } from './hero-intro-style'

type Line = { x1: number; y1: number; x2: number; y2: number; x3: number; y3: number }
type Forest = Awaited<ReturnType<typeof createForest>>

// The ground is the Dec 11 site with only its real woods kept: a satellite tile and our drone orthophoto, both on
// the same 257.7 × 191.4 m footprint, with paths and fields filled in from the surrounding woods by image quilting
// (scripts/hero-world.py). Each grid square is a 15 × 15 m patch, four make one 30 × 30 m Landsat pixel.
// Squares over the real woods carry our survey frames; squares over filled-in ground are imagery only.
const SITE_W = 257.7
const SITE_H = 191.4
const CELL = 15
// where the site has the most real woods
const CENTER: [number, number] = [0.37 * SITE_W, 0.57 * SITE_H]
// survey.json positions are metres from its own origin; shift them into the orthophoto's centred frame
const SHIFT_E = -9.72
const SHIFT_N = 15.42
const SAT = '/hero/core.jpg'
const PINK = '/hero/core-pink.jpg'
const NDVI = '/hero/core-ndvi.jpg'
// white where core.jpg is the real image, 1 m per pixel
const REAL = '/hero/core-real.png'
// core.jpg grown outward into a whole forest; 0.3 m per pixel, 240 m past the site on every side
const WORLD = '/hero/world.jpg'
const WORLD_MPP = 0.3
const WORLD_EXT = 240
const VIEW = { perspective: 1500, originX: 0.5, originY: 0.3 }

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

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

// background that shows exactly the patch [x, x + w] × [y, y + h] (metres) of a site-sized image
function crop(src: string, x: number, y: number, w: number, h: number) {
  const fw = w / SITE_W, fh = h / SITE_H
  return {
    backgroundImage: `url(${src})`,
    backgroundSize: `${100 / fw}% ${100 / fh}%`,
    backgroundPosition: `${(x / SITE_W / (1 - fw)) * 100}% ${(y / SITE_H / (1 - fh)) * 100}%`,
  }
}

const load = (src: string) => new Promise<HTMLImageElement>((ok, fail) => { const im = new Image(); im.onload = () => ok(im); im.onerror = fail; im.src = src })

// how many 15 m squares fit the stage once the grid is laid flat
// Same plane size and shape as the original hero; only the squares are smaller (15 m each)
function layout(w: number, h: number, narrow: boolean) {
  const cols = narrow ? 6 : 12, rows = narrow ? 7 : 5
  const width = !w || !h ? (narrow ? 300 : 900)
    : narrow ? Math.min(w * 0.86, Math.max(220, (h - 320) * 0.9))
    : Math.min(w * 0.92, 1240, Math.max(300, (h - 225) * 2.3))
  return { cols, rows, cell: Math.floor(width / cols) }
}

export function Hero() {
  const survey = useJSON<Survey>('/data/survey.json')
  const section = useRef<HTMLElement>(null)
  const [narrow, setNarrow] = useState(false)
  const [step, setStep] = useState(0)
  const [hover, setHover] = useState(-1)
  const [still, setStill] = useState(false)
  const [variant, setVariant] = useState<ForestVariant>('poster')
  const [phase, setPhase] = useState<0 | 1 | 2>(0)
  const stage = useRef<HTMLDivElement>(null)
  const plane = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const forest = useRef<Forest | null>(null)
  const leftRule = useRef<HTMLDivElement>(null)
  const rightRule = useRef<HTMLDivElement>(null)
  const cellTile = useRef<HTMLDivElement>(null)
  const edgeTile = useRef<HTMLDivElement>(null)
  const [leaders, setLeaders] = useState<Line[]>([])
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [images, setImages] = useState<{ sat: HTMLImageElement; world: HTMLImageElement; real: HTMLImageElement } | null>(null)

  const { cols, rows, cell } = layout(size.w, size.h, narrow)
  const x0 = clamp(CENTER[0] - (cols * CELL) / 2, 0, SITE_W - cols * CELL)
  const y0 = clamp(CENTER[1] - (rows * CELL) / 2, 0, SITE_H - rows * CELL)
  // right-hand columns show what Landsat sees: one averaged colour per 2 × 2 block (30 × 30 m)
  const pixelFrom = cols - 2 * Math.max(1, Math.floor(cols / 4))
  const midRow = Math.max(0, rows / 2 - 1)
  const cellIndex = Math.floor(midRow) * cols + 1
  const [pixels, setPixels] = useState<string[]>([])
  const geo = useRef({ x0, y0, metres: cols * CELL })
  geo.current = { x0, y0, metres: cols * CELL }

  useEffect(() => {
    Promise.all([load(SAT), load(WORLD), load(REAL)]).then(([sat, world, real]) => setImages({ sat, world, real })).catch(() => {})
  }, [])

  useEffect(() => {
    const el = stage.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (!images) return
    const img = images.sat
    const cv = document.createElement('canvas')
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    const sx = img.width / SITE_W, sy = img.height / SITE_H
    cv.width = Math.round(cols * CELL * sx)
    cv.height = Math.round(rows * CELL * sy)
    ctx.drawImage(img, -x0 * sx, -y0 * sy)
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data
    const bw = (cv.width / cols) * 2, bh = (cv.height / rows) * 2
    const out: string[] = []
    const avg: ([number, number, number] | null)[] = []
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const br = Math.floor(r / 2), bc = Math.floor((c - pixelFrom) / 2)
        if (c < pixelFrom) { out.push(''); avg.push(null); continue }
        let R = 0, G = 0, B = 0, n = 0
        const xa = Math.floor((pixelFrom / 2 + bc) * bw), ya = Math.floor(br * bh)
        for (let y = ya; y < Math.min(cv.height, ya + bh); y += 2) {
          for (let x = xa; x < Math.min(cv.width, xa + bw); x += 2) {
            const k = (y * cv.width + x) * 4
            R += d[k]; G += d[k + 1]; B += d[k + 2]; n++
          }
        }
        avg.push(n ? [R / n, G / n, B / n] : null)
        out.push(n ? `rgb(${Math.round(R / n)},${Math.round(G / n)},${Math.round(B / n)})` : '')
      }
    }
    if (variant === 'poster') {
      // In the posterised view each Landsat pixel takes a palette colour. The blocks' averages are all close (it is
      // all woods), so their small real differences are ranked across the palette's middle; otherwise every
      // block would land on the same colour.
      const lum = (a: [number, number, number]) => a[0] * 0.3 + a[1] * 0.55 + a[2] * 0.15
      const ls = avg.filter((a): a is [number, number, number] => !!a).map(lum)
      const sorted = [...ls].sort((x, y) => x - y)
      const gs = avg.filter((a): a is [number, number, number] => !!a).map((a) => a[1] - a[0]).sort((x, y) => x - y)
      const gMid = gs[Math.floor(gs.length / 2)] ?? 0
      avg.forEach((a, i) => {
        if (!a) return
        // By rank rather than by value, so the blocks spread evenly over the levels even when one is an outlier.
        const t = sorted.length > 1 ? sorted.indexOf(lum(a)) / (sorted.length - 1) : 0.5
        out[i] = PALETTE[2 + Math.min(4, Math.floor(t * 5))][a[1] - a[0] > gMid ? 1 : 0]
      })
    }
    setPixels(out)
  }, [images, cols, rows, x0, y0, pixelFrom, variant])

  const draw = useCallback(() => {
    const f = forest.current, st = stage.current, pl = plane.current
    if (f && st && pl) f.frame(st, pl, geo.current.x0, geo.current.y0, geo.current.metres)
  }, [])

  // the generated forest under the grid; rebuilt only when the grid's footprint changes
  useEffect(() => {
    const cv = canvas.current
    if (!images || !cv || !size.w) return
    let live = true
    let made: Forest | null = null
    import('./hero-forest').then(({ createForest }) =>
      createForest(cv, { w: SITE_W, h: SITE_H, world: images.world, mpp: WORLD_MPP, ext: WORLD_EXT, clear: [x0, y0, x0 + cols * CELL, y0 + rows * CELL] }, VIEW, narrow, variant),
    ).then((f) => {
      if (!live) { f.dispose(); return }
      made = f
      forest.current = f
      requestAnimationFrame(draw)
    }).catch(() => {})
    return () => { live = false; made?.dispose(); forest.current = null }
  }, [images, narrow, x0, y0, cols, rows, size.w > 0, draw, variant]) // eslint-disable-line react-hooks/exhaustive-deps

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
    if (new URLSearchParams(location.search).get('hero') === 'photo') setVariant('photo')
    return () => mq.removeEventListener('change', on)
  }, [])

  // scroll progress → --p (0..1 through the pinned hero)
  //                 → --z (0 = tilted grid over the forest, 1 = zoomed in and laid flat, gaps open)
  // tiles key off --p: flash pink as the drone orthophoto, flicker through the frames shot over them, then turn NDVI
  useEffect(() => {
    const el = section.current
    if (!el) return
    if (prefersReducedMotion()) {
      el.style.setProperty('--z', '0')
      el.style.setProperty('--p', '0')
      setPhase(0)
      requestAnimationFrame(() => { measure(); draw() })
      return
    }
    let raf = 0
    const update = () => {
      raf = 0
      const r = el.getBoundingClientRect()
      const span = Math.max(1, el.offsetHeight - window.innerHeight)
      const p = Math.min(1, Math.max(0, -r.top / (span * 0.92)))
      const z = smoothstep((p - 0.03) / 0.3)
      el.style.setProperty('--p', p.toFixed(4))
      el.style.setProperty('--z', z.toFixed(4))
      if (z === 0) measure()
      draw()
      const nextPhase: 0 | 1 | 2 = p < 0.2 ? 0 : p < 0.5 ? 1 : 2
      setPhase((prev) => (prev === nextPhase ? prev : nextPhase))
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(raf) }
  }, [narrow, measure, draw, cols, rows, cell, variant])

  useEffect(() => {
    const id = requestAnimationFrame(() => { measure(); draw() })
    document.fonts?.ready.then(measure)
    return () => cancelAnimationFrame(id)
  }, [narrow, measure, draw, cols, rows, cell])

  // flicker the frames once the tiles have turned into drone imagery
  useEffect(() => {
    const el = section.current
    if (!el || prefersReducedMotion() || phase < 2) return
    let id: ReturnType<typeof setInterval> | undefined
    const io = new IntersectionObserver(([e]) => {
      clearInterval(id)
      if (e.isIntersecting) id = setInterval(() => setStep((s) => s + 1), 150)
    })
    io.observe(el)
    return () => { io.disconnect(); clearInterval(id) }
  }, [phase])

  // each square as posterised pixels: how the grid looks before the zoom swaps in its real imagery
  const styleTiles = useMemo(() => {
    if (variant === 'photo' || !images) return [] as string[]
    const img = images.sat, kx = img.width / SITE_W, ky = img.height / SITE_H
    return Array.from({ length: cols * rows }, (_, i) => {
      const x = x0 + (i % cols) * CELL, y = y0 + Math.floor(i / cols) * CELL
      return posterTile(img, x * kx, y * ky, CELL * kx, CELL * ky, cell)
    })
  }, [variant, images, cols, rows, x0, y0, cell])

  // share of a site rectangle (metres) that is real woods; null until the mask has loaded
  const woods = useMemo(() => {
    if (!images) return null
    const m = images.real, cv = document.createElement('canvas')
    cv.width = m.width; cv.height = m.height
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    ctx.drawImage(m, 0, 0)
    const d = ctx.getImageData(0, 0, m.width, m.height).data, kx = m.width / SITE_W, ky = m.height / SITE_H
    return (x: number, y: number, w: number, h: number) => {
      let n = 0, t = 0
      for (let j = Math.floor(y * ky); j < (y + h) * ky; j++) for (let i = Math.floor(x * kx); i < (x + w) * kx; i++) {
        t++
        if (i >= 0 && j >= 0 && i < m.width && j < m.height && d[(j * m.width + i) * 4] > 127) n++
      }
      return t ? n / t : 0
    }
  }, [images])

  // tiles: every square flickers through survey frames (flown above 15 m): the ones shot over it, or failing that
  // the nearest few, however far. Only frames taken well inside the woods count, so no path or field shows in them;
  // squares over filled-in forest therefore borrow frames from the nearest real woods.
  const tiles = useMemo(() => {
    const rnd = rng(11)
    const shots = (survey?.photos ?? [])
      .filter((p) => p[3] > 15)
      .map((p) => ({ id: p[0], x: p[1] + SHIFT_E + SITE_W / 2, y: SITE_H / 2 - (p[2] + SHIFT_N) }))
      .filter((s) => !woods || woods(s.x - 18, s.y - 18, 36, 36) > 0.85)
    return Array.from({ length: cols * rows }, (_, i) => {
      const c = i % cols, r = Math.floor(i / cols)
      const x = x0 + c * CELL, y = y0 + r * CELL
      let pick = shots.filter((s) => s.x >= x && s.x < x + CELL && s.y >= y && s.y < y + CELL)
      if (pick.length < 3) {
        const mx = x + CELL / 2, my = y + CELL / 2
        pick = shots
          .map((s) => ({ ...s, d: Math.hypot(s.x - mx, s.y - my) }))
          .sort((a, b) => a.d - b.d)
          .slice(0, 16)
          // a random 6 of the nearest 16, so neighbouring squares that borrow don't all show the same frames
          .map((s) => ({ s, k: rnd() }))
          .sort((a, b) => a.k - b.k)
          .slice(0, 6)
          .map((e) => e.s)
          .sort((a, b) => a.id - b.id)
      }
      const every = Math.max(1, Math.floor(pick.length / 8))
      return {
        x, y,
        frames: pick.filter((_, k) => k % every === 0).slice(0, 8).map((s) => s.id),
        phase: Math.floor(rnd() * 8),
        t: Math.min(1, ((c + r) / Math.max(1, cols + rows - 2)) * 0.85 + rnd() * 0.15),
      }
    })
  }, [survey, cols, rows, x0, y0, woods])

  return (
    <section
      id="top"
      ref={section}
      className="relative bg-white text-ink"
      style={{ height: still ? 'auto' : narrow ? '300svh' : '360svh' }}
    >
      <div className={`${still ? 'min-h-[100svh]' : 'sticky top-0 h-[100svh]'} flex flex-col overflow-hidden`}>
        <div className="gutter relative z-20 pt-20 pb-4 text-center md:pt-24">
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
        <div ref={stage} className={`hero-stage hero-figure relative min-h-0 flex-1 ${variant === 'poster' ? 'hero-stage--poster' : ''}`}>
          <canvas ref={canvas} className="absolute inset-0 z-0 size-full" aria-hidden />
          <div className="hero-dim pointer-events-none absolute inset-0 z-[5]" />
          <div className="hero-shade pointer-events-none absolute inset-0 z-[15]" />
          <p className="sr-only">
            An aerial view of the woods we surveyed on December 11, drawn as blocky green pixels, with a grid of 15 by 15 metre squares laid over it. The forest is the site's real woods; its paths and fields, and everything beyond the site, are filled in from those woods for the picture. On the left each square keeps its detail; on the right each block of four is one flat colour, as a 30 metre Landsat pixel sees it. Scrolling zooms into the squares, shows each as a satellite image, swaps it for our drone orthophoto, flickers through frames we shot over the woods, then turns them into NDVI.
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
                <p className="mt-1 text-[11.5px] leading-snug text-white/80">One averaged pixel per 30 m square.</p>
              </div>
            </div>
          </div>

          {/* One grid of real 15 m squares over the real site: satellite → pink drone orthophoto → flickering frames → NDVI */}
          <div
            ref={plane}
            className="hero-plane z-10"
            style={{
              width: cols * cell,
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              pointerEvents: phase === 0 ? 'none' : 'auto',
            }}
            aria-hidden
          >
            {tiles.map((t, i) => {
              const id = t.frames.length ? t.frames[(step + t.phase) % t.frames.length] : -1
              const show = hover === i
              return (
                <div
                  key={i}
                  ref={i === cellIndex ? cellTile : undefined}
                  className="hero-tile"
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(-1)}
                  style={{ ['--t' as string]: t.t }}
                >
                  {styleTiles[i] && <div className="hero-styled absolute inset-0" style={{ backgroundImage: `url(${styleTiles[i]})`, backgroundSize: '100% 100%', imageRendering: 'pixelated' }} />}
                  <div className="hero-img absolute inset-0" style={crop(SAT, t.x, t.y, CELL, CELL)} />
                  {pixels[i] && <div className="hero-pixel absolute inset-0" style={{ background: pixels[i] }} />}
                  <div className="hero-pink absolute inset-0" style={crop(PINK, t.x, t.y, CELL, CELL)} />
                  {id >= 0 && <div className="frame-tile hero-raw absolute inset-0" style={sprite(id, 'raw')} />}
                  <div
                    className={`absolute inset-0 ${id >= 0 ? 'frame-tile' : ''} ${show ? '' : 'hero-ndvi'}`}
                    style={{ ...(id >= 0 ? sprite(id, 'ndvi') : crop(NDVI, t.x, t.y, CELL, CELL)), opacity: show ? 0 : undefined }}
                  />
                  <div className="hero-flash absolute inset-0" />
                  {i === cellIndex && <div className="hero-cell absolute inset-0" />}
                </div>
              )
            })}
            {/* the 2 × 2 block the Landsat callout points at */}
            <div
              ref={edgeTile}
              className="hero-sat pointer-events-none absolute"
              style={{
                left: `${(pixelFrom / cols) * 100}%`,
                top: `${(Math.floor(midRow / 2) * 2 / rows) * 100}%`,
                width: `${(2 / cols) * 100}%`,
                height: `${(2 / rows) * 100}%`,
              }}
            />
          </div>
        </div>
        </div>
      </div>
    </section>
  )
}
