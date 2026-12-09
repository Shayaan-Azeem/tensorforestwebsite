'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { prefersReducedMotion, useInView, useJSON, type Survey } from '@/lib/site-data'
import { Caption, SectionHead } from './primitives'

type Fuel = { w: number; h: number; cls: string }
// spread probability per tick and burn duration (ticks) by fuel class: 1 = dormant grass, 2 = forest
const FUEL = {
  1: { p: 0.58, burn: 4, name: 'Dormant grass', note: 'Fine fuel: catches fast, front sprints, burns out quickly.', color: [227, 194, 90] },
  2: { p: 0.3, burn: 13, name: 'Forest stand', note: 'Heavy fuel: slower front, holds heat way longer.', color: [47, 138, 76] },
} as const
const DIRS: [string, number][] = [['N', -90], ['E', 0], ['S', 90], ['W', 180]]

export function FireSection({ bare = false, minimal = false }: { bare?: boolean; minimal?: boolean } = {}) {
  const survey = useJSON<Survey>('/data/survey.json')
  const fuel = useJSON<Fuel>('/data/fuel.json')
  const [viewRef, inView] = useInView<HTMLDivElement>('0px')
  const canvas = useRef<HTMLCanvasElement>(null)
  const sim = useRef<{ cls: Uint8Array; state: Uint8Array; t: Uint8Array; w: number; h: number; tick: number } | null>(null)
  const bg = useRef<HTMLImageElement | null>(null)
  const [wind, setWind] = useState(0)
  const [speed, setSpeed] = useState(0.55)
  const [showFuel, setShowFuel] = useState(true)
  const [running, setRunning] = useState(true)
  const [stats, setStats] = useState({ grass: 0, forest: 0, front: 0, tick: 0 })
  const started = useRef(false)
  const params = useRef({ wind, speed, showFuel })
  params.current = { wind, speed, showFuel }

  const reset = useCallback(() => {
    if (!fuel) return
    const n = fuel.w * fuel.h
    const cls = new Uint8Array(n)
    for (let i = 0; i < n; i++) cls[i] = fuel.cls.charCodeAt(i) - 48
    sim.current = { cls, state: new Uint8Array(n), t: new Uint8Array(n), w: fuel.w, h: fuel.h, tick: 0 }
    setStats({ grass: 0, forest: 0, front: 0, tick: 0 })
  }, [fuel])

  const ignite = useCallback((gx: number, gy: number) => {
    const s = sim.current
    if (!s) return
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const x = gx + dx, y = gy + dy
      if (x < 0 || y < 0 || x >= s.w || y >= s.h || dx * dx + dy * dy > 5) continue
      const i = y * s.w + x
      if (s.cls[i] && s.state[i] === 0) { s.state[i] = 1; s.t[i] = FUEL[s.cls[i] as 1 | 2].burn }
    }
  }, [])

  useEffect(() => { reset() }, [reset])
  useEffect(() => {
    const im = new Image()
    im.src = '/survey/mosaic_raw.png'
    im.onload = () => { bg.current = im }
  }, [])

  // auto-ignite in the field, upwind of the forest, the first time it's seen
  useEffect(() => {
    if (!inView || started.current || !sim.current) return
    started.current = true
    const s = sim.current
    ignite(Math.round(s.w * 0.6), Math.round(s.h * 0.27))
  }, [inView, ignite, fuel])

  useEffect(() => {
    if (!fuel || !inView) return
    const cv = canvas.current!
    const ctx = cv.getContext('2d')!
    const off = document.createElement('canvas')
    off.width = fuel.w; off.height = fuel.h
    const octx = off.getContext('2d')!
    const img = octx.createImageData(fuel.w, fuel.h)
    let raf = 0, last = 0
    const reduced = prefersReducedMotion()

    const step = () => {
      const s = sim.current!
      const { wind: wd, speed: sp } = params.current
      const wx = Math.cos((wd * Math.PI) / 180), wy = Math.sin((wd * Math.PI) / 180)
      const next = s.state.slice()
      let front = 0
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
        const i = y * s.w + x
        if (s.state[i] !== 1) continue
        front++
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue
          const nx = x + dx, ny = y + dy
          if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue
          const j = ny * s.w + nx
          if (s.state[j] !== 0 || !s.cls[j]) continue
          const diag = dx && dy ? 0.72 : 1
          const along = (dx * wx + dy * wy) / Math.hypot(dx, dy)
          const p = FUEL[s.cls[j] as 1 | 2].p * diag * Math.exp(2.4 * sp * along) * (0.55 + 0.45 * (1 - sp))
          if (Math.random() < Math.min(0.97, p)) { next[j] = 1; s.t[j] = FUEL[s.cls[j] as 1 | 2].burn + Math.floor(Math.random() * 3) }
        }
        if (--s.t[i] <= 0) next[i] = 2
      }
      s.state = next
      s.tick++
      return front
    }

    const draw = () => {
      const s = sim.current!
      const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, devicePixelRatio)
      if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#080a08'
      ctx.fillRect(0, 0, W, H)
      if (bg.current) {
        ctx.globalAlpha = 0.55
        ctx.filter = 'grayscale(1) brightness(.75) contrast(1.1)'
        ctx.drawImage(bg.current, 0, 0, W, H)
        ctx.filter = 'none'
        ctx.globalAlpha = 1
      }
      const d = img.data
      const fuelOn = params.current.showFuel
      for (let i = 0; i < s.cls.length; i++) {
        const o = i * 4, c = s.cls[i], st = s.state[i]
        if (st === 1) {
          const k = s.t[i] / FUEL[c as 1 | 2].burn
          d[o] = 255; d[o + 1] = Math.round(90 + 150 * k); d[o + 2] = Math.round(30 + 120 * k * k); d[o + 3] = 255
        } else if (st === 2) {
          d[o] = 22; d[o + 1] = 15; d[o + 2] = 12; d[o + 3] = 215
        } else if (c && fuelOn) {
          const col = FUEL[c as 1 | 2].color
          d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 70
        } else d[o + 3] = 0
      }
      octx.putImageData(img, 0, 0)
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(off, 0, 0, W, H)
      // glow pass for active front
      ctx.globalCompositeOperation = 'lighter'
      ctx.filter = 'blur(6px)'
      ctx.globalAlpha = 0.85
      ctx.drawImage(off, 0, 0, W, H)
      ctx.filter = 'none'; ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (now - last < (reduced ? 120 : 45)) return
      last = now
      const s = sim.current
      if (!s) return
      if (running) {
        const front = step()
        if (s.tick % 6 === 0 || front === 0) {
          let g = 0, f = 0, G = 0, F = 0
          for (let i = 0; i < s.cls.length; i++) {
            if (s.cls[i] === 1) { G++; if (s.state[i]) g++ } else if (s.cls[i] === 2) { F++; if (s.state[i]) f++ }
          }
          setStats({ grass: g / G, forest: f / F, front, tick: s.tick })
        }
      }
      draw()
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [fuel, inView, running])

  const onPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = sim.current
    if (!s) return
    const r = e.currentTarget.getBoundingClientRect()
    ignite(Math.floor(((e.clientX - r.left) / r.width) * s.w), Math.floor(((e.clientY - r.top) / r.height) * s.h))
    setRunning(true)
  }

  const cell = survey && fuel ? (survey.bounds[1] - survey.bounds[0]) / fuel.w : 0
  const ha = (frac: number, cls: 1 | 2) => {
    if (!fuel || !cell) return '—'
    let n = 0
    for (let i = 0; i < fuel.cls.length; i++) if (fuel.cls.charCodeAt(i) - 48 === cls) n++
    return ((frac * n * cell * cell) / 10000).toFixed(2)
  }

  const lab = (
          <div className={`${bare ? '' : 'mt-12'} grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]`}>
            <div ref={viewRef} className="relative overflow-hidden rounded-2xl bg-[#080a08]">
              <canvas
                ref={canvas}
                onPointerDown={onPointer}
                className="block w-full cursor-crosshair"
                style={{ aspectRatio: fuel ? `${fuel.w} / ${fuel.h}` : '1 / 1', touchAction: 'manipulation' }}
                aria-label="Illustrative fire-spread simulation. Click or tap anywhere on the map to start a fire."
              />
              <div className="pointer-events-none absolute left-4 top-4 text-[13px] text-night-mute">Click anywhere to light a fire</div>
              <div className="pointer-events-none absolute right-4 top-4 grid size-14 place-items-center rounded-full border border-night-line bg-night">
                <div className="h-6 w-0.5 origin-center rounded bg-ember transition-transform duration-500" style={{ transform: `rotate(${wind + 90}deg)` }}>
                  <div className="-ml-[3.5px] size-0 border-x-[4.5px] border-b-[7px] border-x-transparent border-b-ember" />
                </div>
                <span className="absolute -bottom-5 text-[11px] text-night-mute">wind</span>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <div className="on-night grid gap-5">
                <div>
                  <div className="mb-2 text-[13.5px] text-night-mute">Wind blows toward</div>
                  <div className="seg">
                    {DIRS.map(([l, a]) => <button key={l} aria-pressed={wind === a} onClick={() => setWind(a)}>{l}</button>)}
                  </div>
                </div>
                <label className="block">
                  <div className="mb-2 flex justify-between text-[13.5px] text-night-mute"><span>Wind strength</span><span className="tnum text-night-ink">{Math.round(speed * 100)}%</span></div>
                  <input type="range" min={0} max={100} value={Math.round(speed * 100)} onChange={(e) => setSpeed(+e.target.value / 100)} className="h-1 w-full cursor-pointer accent-[#ff6a2b]" />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => setRunning((r) => !r)} className="rounded-full border border-night-line px-4 py-2 text-[13.5px] hover:border-night-mute">{running ? 'Pause' : 'Resume'}</button>
                  <button onClick={() => { reset(); started.current = false }} className="rounded-full border border-night-line px-4 py-2 text-[13.5px] hover:border-night-mute">Reset</button>
                  <button onClick={() => setShowFuel((v) => !v)} aria-pressed={showFuel} className="rounded-full border border-night-line px-4 py-2 text-[13.5px] hover:border-night-mute aria-pressed:bg-night-ink aria-pressed:text-night">Fuel map</button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-6">
                {([1, 2] as const).map((c) => {
                  const frac = c === 1 ? stats.grass : stats.forest
                  return (
                    <div key={c} className="border-t border-night-line pt-3">
                      <div className="flex items-center gap-2 text-[13px] text-night-mute">
                        <i className="size-2.5 rounded-sm" style={{ background: `rgb(${FUEL[c].color.join(',')})` }} />{FUEL[c].name}
                      </div>
                      <div className="tnum mt-2 text-[30px] font-medium leading-none tracking-tight">{Math.round(frac * 100)}<span className="text-[16px] text-night-mute">%</span></div>
                      <div className="tnum mt-1 text-[12.5px] text-night-mute">{ha(frac, c)} ha burned</div>
                      <div className="mt-2 h-1 overflow-hidden rounded bg-night">
                        <i className="block h-full bg-fire transition-[width] duration-300" style={{ width: `${frac * 100}%` }} />
                      </div>
                      <p className="mt-3 text-[12.5px] leading-snug text-night-mute">{FUEL[c].note}</p>
                    </div>
                  )
                })}
              </div>
              <Caption dark>
                Illustrative cellular automaton, not a forecast and not calibrated to Oakville. Fuel classes on this
                {' '}{cell ? `${cell.toFixed(1)} m` : ''} grid come from which flights covered each spot (forest vs field). Spread parameters are made-up relative values.
              </Caption>
            </div>
          </div>
  )

  if (minimal) return (
            <div ref={viewRef} className="relative overflow-hidden rounded-2xl bg-[#080a08]">
              <canvas
                ref={canvas}
                onPointerDown={onPointer}
                className="block w-full cursor-crosshair"
                style={{ aspectRatio: fuel ? `${fuel.w} / ${fuel.h}` : '1 / 1', touchAction: 'manipulation' }}
                aria-label="Illustrative fire-spread simulation. Click or tap anywhere on the map to start a fire."
              />
              <div className="pointer-events-none absolute left-4 top-4 text-[13px] text-night-mute">Click anywhere to light a fire</div>
              <div className="pointer-events-none absolute right-4 top-4 grid size-14 place-items-center rounded-full border border-night-line bg-night">
                <div className="h-6 w-0.5 origin-center rounded bg-ember transition-transform duration-500" style={{ transform: `rotate(${wind + 90}deg)` }}>
                  <div className="-ml-[3.5px] size-0 border-x-[4.5px] border-b-[7px] border-x-transparent border-b-ember" />
                </div>
                <span className="absolute -bottom-5 text-[11px] text-night-mute">wind</span>
              </div>
            </div>
  )

  if (bare) return <div className="rounded-2xl bg-night p-4 text-night-ink sm:p-5">{lab}</div>

  return (
    <section id="fire" className="bg-night text-night-ink">
      <div className="gutter py-24 md:py-32">
        <div className="shell">
          <SectionHead dark title={<>Where a fire runs, and where it sits.</>}>
            To show what a fuel map is actually for, we built an illustrative, uncalibrated fire-spread model on top of our Oakville survey. Click anywhere to start a fire and mess with the wind. Grass carries a fast, thin front; the forest slows it down but stays hot much longer.
                      <a href="/writing/fire" className="mt-4 block w-fit text-night-ink underline decoration-1 underline-offset-4 hover:opacity-75">Read how the fire model works <span aria-hidden>→</span></a>
          </SectionHead>

          {lab}
        </div>
      </div>
    </section>
  )
}
