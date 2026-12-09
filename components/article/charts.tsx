'use client'

// Article charts. Plain SVG, sized to the container in real pixels so text stays legible on phones.
// Palette (validated with the dataviz checker, light surface):
//   forest #2f7d45 / field #c08a1e, and Terraformer #3b62b0 / LightGBM #c08a1e.
// Text always uses ink tokens; colour only marks identity, and every series is also direct-labelled.

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useJSON, useNearView, type Carbon, type Survey } from '@/lib/site-data'

const INK = '#0e110e', MUTE = '#6b716a', GRID = '#e4e6e1', AXIS = '#c9ccc4'
const FOREST = '#2f7d45', FIELD = '#c08a1e', TF = '#3b62b0', GBM = '#c08a1e'
const FOREST_FLIGHTS = new Set([0, 1, 2])
const FLIGHT_NAMES = ['Old Forest', 'Forest 1', 'Forest 2', 'Field 1', 'Field 2']

function useWidth<T extends HTMLElement>() {
  const [w, setW] = useState(0)
  const ro = useRef<ResizeObserver | null>(null)
  const ref = useCallback((el: T | null) => {
    ro.current?.disconnect()
    if (!el) return
    ro.current = new ResizeObserver(() => setW(el.clientWidth))
    ro.current.observe(el)
    setW(el.clientWidth)
  }, [])
  useEffect(() => () => ro.current?.disconnect(), [])
  return [ref, w] as const
}

function Frame({ children, legend, note }: { children: ReactNode; legend?: [string, string][]; note?: ReactNode }) {
  return (
    <div className="border border-line bg-white p-4 sm:p-5">
      {legend && (
        <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-mute">
          {legend.map(([c, l]) => (
            <span key={l} className="flex items-center gap-1.5"><i className="inline-block size-2.5" style={{ background: c }} />{l}</span>
          ))}
        </div>
      )}
      {children}
      {note && <p className="mt-3 text-[12.5px] leading-snug text-mute">{note}</p>}
    </div>
  )
}

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
const pearson = (x: number[], y: number[]) => {
  const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n
  let sxy = 0, sxx = 0, syy = 0
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2 }
  return sxy / Math.sqrt(sxx * syy)
}
// deterministic jitter so dots don't move between renders
const jit = (i: number) => (((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1 - 0.5

function ticks(lo: number, hi: number, n = 5) {
  const step0 = (hi - lo) / n, mag = 10 ** Math.floor(Math.log10(step0))
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= step0)!
  const out: number[] = []
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(6))
  return out
}

/* ------------------------------------------------------------------ survey */

// One row per flight: every sample as a dot, the median as a tick, forest vs field by colour and by group.
export function FlightStrip({ metric }: { metric: 'ndvi' | 'relief' }) {
  const survey = useJSON<Survey>('/data/survey.json')
  const [ref, W] = useWidth<HTMLDivElement>()
  const rows = useMemo(() => {
    if (!survey) return []
    return FLIGHT_NAMES.map((name, f) => {
      const vals = metric === 'ndvi'
        ? survey.photos.filter((p) => p[6] === f).map((p) => p[5])
        : survey.log.filter((r) => r[4] === f && r[3] !== null).map((r) => r[3] as number)
      return { name, f, vals, med: vals.length ? median(vals) : NaN, forest: FOREST_FLIGHTS.has(f) }
    }).filter((r) => r.vals.length)
  }, [survey, metric])
  if (!survey) return <Frame><div className="h-[260px]" /></Frame>
  const lo = 0, hi = metric === 'ndvi' ? 0.7 : 16
  const L = W < 480 ? 74 : 96, R = 16, rowH = 38, T = 8, B = 34
  const H = T + rows.length * rowH + B
  const x = (v: number) => L + ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (W - L - R)
  const floor = survey.floor
  const unit = metric === 'ndvi' ? '' : ' m'
  return (
    <Frame
      legend={[[FOREST, 'forest flights'], [FIELD, 'field flights']]}
      note={metric === 'ndvi'
        ? `Each dot is one paired aerial frame (n = ${survey.photos.length}). The black tick and number are the flight’s median.`
        : `Each dot is one LiDAR sample with a relief value. The field flights show how far the measure wanders when nothing tall is there; that sets the ${floor.toFixed(2)} m floor.`}
    >
      <div ref={ref}>
        {W > 0 && (
          <svg width={W} height={H} role="img" aria-label={metric === 'ndvi' ? 'NDVI of every frame by flight' : 'Canopy relief of every LiDAR sample by flight'}>
            {ticks(lo, hi).map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={T} y2={H - B} stroke={GRID} />
                <text x={x(t)} y={H - B + 16} fontSize={11.5} fill={MUTE} textAnchor="middle">{t}{unit}</text>
              </g>
            ))}
            <text x={W - R} y={H - 4} fontSize={11.5} fill={MUTE} textAnchor="end">{metric === 'ndvi' ? 'relative NDVI →' : 'height above local ground →'}</text>
            {metric === 'relief' && (
              <g>
                <rect x={x(lo)} y={T} width={x(floor) - x(lo)} height={rows.length * rowH} fill="#f3f4f1" />
                <line x1={x(floor)} x2={x(floor)} y1={T} y2={T + rows.length * rowH} stroke={INK} />
                <text x={x(floor) + 4} y={T + 11} fontSize={11.5} fill={INK} stroke="#fff" strokeWidth={3} paintOrder="stroke">noise floor {floor.toFixed(2)} m</text>
              </g>
            )}
            {rows.map((r, i) => {
              const cy = T + i * rowH + rowH / 2
              return (
                <g key={r.name}>
                  <text x={0} y={cy + 4} fontSize={12.5} fill={INK}>{r.name}</text>
                  {r.vals.map((v, k) => (
                    <circle key={k} cx={x(v)} cy={cy + jit(k + r.f * 997) * (rowH - 14)} r={2.6} fill={r.forest ? FOREST : FIELD} fillOpacity={0.55}>
                      <title>{`${r.name}: ${v.toFixed(metric === 'ndvi' ? 3 : 2)}${unit}`}</title>
                    </circle>
                  ))}
                  <line x1={x(r.med)} x2={x(r.med)} y1={cy - rowH / 2 + 4} y2={cy + rowH / 2 - 4} stroke={INK} strokeWidth={2} />
                  <text x={x(r.med) + 5} y={cy - rowH / 2 + 12} fontSize={11.5} fill={INK} stroke="#fff" strokeWidth={3} paintOrder="stroke">{r.med.toFixed(metric === 'ndvi' ? 2 : 1)}{unit}</text>
                </g>
              )
            })}
          </svg>
        )}
      </div>
    </Frame>
  )
}

// NDVI against canopy relief for every paired frame, with r computed from the data shown.
export function NdviVsRelief() {
  const survey = useJSON<Survey>('/data/survey.json')
  const [ref, W] = useWidth<HTMLDivElement>()
  if (!survey) return <Frame><div className="h-[300px]" /></Frame>
  const pts = survey.photos.filter((p) => p[4] !== null).map((p) => ({ x: p[4] as number, y: p[5], forest: FOREST_FLIGHTS.has(p[6]) }))
  const r = pearson(pts.map((p) => p.x), pts.map((p) => p.y))
  const L = 44, R = 14, T = 12, B = 36, H = Math.min(340, Math.max(240, W * 0.55))
  const X = (v: number) => L + (Math.min(16, Math.max(0, v)) / 16) * (W - L - R)
  const Y = (v: number) => T + (1 - v / 0.75) * (H - T - B)
  return (
    <Frame legend={[[FOREST, 'forest flights'], [FIELD, 'field flights']]} note={`${pts.length} frames with a relief value. Pearson r = ${r.toFixed(2)}. The shaded band is inside the field noise floor, where relief means nothing.`}>
      <div ref={ref}>
        {W > 0 && (
          <svg width={W} height={H} role="img" aria-label="NDVI against canopy relief">
            <rect x={X(0)} y={T} width={X(survey.floor) - X(0)} height={H - T - B} fill="#f3f4f1" />
            {ticks(0, 16, 4).map((t) => (
              <g key={`x${t}`}><line x1={X(t)} x2={X(t)} y1={T} y2={H - B} stroke={GRID} /><text x={X(t)} y={H - B + 16} fontSize={11.5} fill={MUTE} textAnchor="middle">{t} m</text></g>
            ))}
            {[0, 0.2, 0.4, 0.6].map((t) => (
              <g key={`y${t}`}><line x1={L} x2={W - R} y1={Y(t)} y2={Y(t)} stroke={GRID} /><text x={L - 6} y={Y(t) + 4} fontSize={11.5} fill={MUTE} textAnchor="end">{t.toFixed(1)}</text></g>
            ))}
            {pts.map((p, i) => (
              <circle key={i} cx={X(p.x)} cy={Y(p.y)} r={3} fill={p.forest ? FOREST : FIELD} fillOpacity={0.6} stroke="#fff" strokeWidth={1}>
                <title>{`relief ${p.x.toFixed(1)} m, NDVI ${p.y.toFixed(2)}`}</title>
              </circle>
            ))}
            <text x={W - R} y={H - 4} fontSize={11.5} fill={MUTE} textAnchor="end">canopy relief →</text>
            <text x={L + 4} y={T + 10} fontSize={11.5} fill={MUTE} stroke="#fff" strokeWidth={3} paintOrder="stroke">NDVI ↑</text>
          </svg>
        )}
      </div>
    </Frame>
  )
}

// Where all 973 photos and 592 log rows went: one segmented bar each, kept segment highlighted.
export function CleaningBars() {
  const survey = useJSON<Survey>('/data/survey.json')
  const [ref, W] = useWidth<HTMLDivElement>()
  if (!survey) return <Frame><div className="h-[170px]" /></Frame>
  const lg = survey.ledger
  const bars: { title: string; total: number; segs: [string, number, string][] }[] = [
    { title: `Photos (${lg.photosTotal})`, total: lg.photosTotal, segs: [
      ['paired with LiDAR', lg.photoStatus.matched, FOREST], ['airborne, logger paused', lg.photoStatus.ndvi_only, '#7fb08a'],
      ['sharp, on the ground', lg.photoStatus.on_ground, '#bfc3bb'], ['blurry ground close-up', lg.photoStatus.ground_closeup, '#d9dcd5'],
    ] },
    { title: `LiDAR log rows (${lg.logRows})`, total: lg.logRows, segs: [
      ['usable', lg.logStatus.ok, FOREST], ['too tilted', lg.logStatus.tilted, '#bfc3bb'], ['180 m error code', lg.logStatus.out_of_range, '#d9dcd5'],
    ] },
  ]
  const barH = 26
  return (
    <Frame note="Green is what made it into the maps. Photos were sorted by sharpness (aerial frames score about 25 and up, grass close-ups under 15) and by whether the drone was in the air.">
      <div ref={ref} className="grid gap-6">
        {W > 0 && bars.map((b) => {
          let acc = 0
          return (
            <div key={b.title}>
              <div className="mb-1.5 text-[13px] font-medium text-ink">{b.title}</div>
              <svg width={W} height={barH} role="img" aria-label={b.title}>
                {b.segs.map(([l, v, c]) => {
                  const x0 = (acc / b.total) * W, w = (v / b.total) * W
                  acc += v
                  return <rect key={l} x={x0} y={0} width={Math.max(0, w - 2)} height={barH} fill={c}><title>{`${l}: ${v}`}</title></rect>
                })}
              </svg>
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[12.5px] text-mute">
                {b.segs.map(([l, v, c]) => (
                  <span key={l} className="flex items-center gap-1.5"><i className="inline-block size-2.5" style={{ background: c }} /><b className="tnum font-medium text-ink">{v}</b> {l}</span>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </Frame>
  )
}

/* ------------------------------------------------------------------- drone */

// What each sensor produces, how often, and how the two streams get joined.
export function DataFlow() {
  const box = (x: number, y: number, w: number, h: number, title: string, sub: string, strong = false) => (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={strong ? INK : '#fff'} stroke={INK} />
      <text x={x + 10} y={y + 20} fontSize={13} fontWeight={500} fill={strong ? '#fff' : INK}>{title}</text>
      <text x={x + 10} y={y + 37} fontSize={11.5} fill={strong ? '#c9ccc4' : MUTE}>{sub}</text>
    </g>
  )
  const arrow = (x1: number, y1: number, x2: number, y2: number, label?: string, lx?: number, ly?: number) => (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} markerEnd="url(#ah)" />
      {label && <text x={lx ?? (x1 + x2) / 2} y={ly ?? (y1 + y2) / 2 - 5} fontSize={11} fill={MUTE} textAnchor="middle">{label}</text>}
    </g>
  )
  return (
    <Frame note="Two streams that never talk to each other in the air. The camera has its own clock and GPS; everything else goes through the Pi. They’re joined on the ground by lining up the two GPS tracks.">
      <div className="overflow-x-auto">
        <svg viewBox="0 0 680 330" className="block w-full min-w-[560px]" role="img" aria-label="Data flow from the drone’s sensors to the paired dataset">
          <defs><marker id="ah" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill={INK} /></marker></defs>
          {box(0, 10, 190, 50, 'Full-spectrum GoPro', 'frame every 1–3 s')}
          {box(0, 120, 190, 50, 'LiDAR rangefinder', 'one range, straight down')}
          {box(0, 210, 190, 50, 'Flight controller', 'ArduPilot: GPS, attitude, battery')}
          {box(250, 160, 160, 50, 'Raspberry Pi', 'getdata.py, blocking reads')}
          {box(250, 10, 160, 50, 'Photos + EXIF GPS', '973 JPEGs, camera clock')}
          {box(250, 260, 160, 50, 'Flight log', '592 rows, every 4–9 s')}
          {box(470, 120, 210, 50, 'Align GPS tracks', 'camera clock −1 s, 4.6 m median')}
          {box(470, 230, 210, 50, 'Pair within 10 s', 'nearest LiDAR row per frame', true)}
          {arrow(190, 35, 250, 35)}
          {arrow(190, 145, 250, 175)}
          {arrow(190, 235, 250, 195)}
          {arrow(330, 210, 330, 260)}
          {arrow(410, 35, 520, 120)}
          {arrow(410, 285, 470, 255)}
          {arrow(575, 170, 575, 230)}
          <text x={575} y={312} fontSize={12} fill={INK} textAnchor="middle">→ 489 paired frames</text>
        </svg>
      </div>
    </Frame>
  )
}

/* -------------------------------------------------------------------- fire */

const FUEL = { 1: { p: 0.58, burn: 4 }, 2: { p: 0.3, burn: 13 } } as const
const prob = (cls: 1 | 2, dx: number, dy: number, windDeg: number, s: number) => {
  const wx = Math.cos((windDeg * Math.PI) / 180), wy = Math.sin((windDeg * Math.PI) / 180)
  const along = (dx * wx + dy * wy) / Math.hypot(dx, dy)
  return Math.min(0.97, FUEL[cls].p * (dx && dy ? 0.72 : 1) * Math.exp(2.4 * s * along) * (0.55 + 0.45 * (1 - s)))
}

// The whole model in one picture: chance per tick that each neighbour of a burning cell catches.
export function SpreadRule() {
  const [s, setS] = useState(0.55)
  const grid = (cls: 1 | 2, title: string) => (
    <div>
      <div className="mb-2 text-[13px] font-medium text-ink">{title}</div>
      <div className="grid w-fit grid-cols-3 gap-[2px] bg-white">
        {[-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => {
          if (!dx && !dy) return <div key="c" className="grid size-[68px] place-items-center bg-[#d2451e] text-[11.5px] text-white">burning</div>
          const v = prob(cls, dx, dy, 0, s)
          return (
            <div key={`${dx}${dy}`} className="grid size-[68px] place-items-center text-[14px] tnum" style={{ background: `rgba(210,69,30,${0.08 + v * 0.8})`, color: v > 0.5 ? '#fff' : INK }}>
              {Math.round(v * 100)}%
            </div>
          )
        }))}
      </div>
    </div>
  )
  return (
    <Frame note="Chance per tick that each neighbour catches, wind blowing east (right). Once lit, a grass cell burns for 4 ticks and a forest cell for 13 to 15.">
      <label className="mb-4 flex items-center gap-3 text-[13px] text-mute">
        Wind strength
        <input type="range" min={0} max={100} value={Math.round(s * 100)} onChange={(e) => setS(+e.target.value / 100)} className="h-1 w-40 accent-[#d2451e]" />
        <span className="tnum text-ink">{Math.round(s * 100)}%</span>
      </label>
      <div className="flex flex-wrap gap-8">
        {grid(1, 'Neighbour is grass')}
        {grid(2, 'Neighbour is forest')}
      </div>
    </Frame>
  )
}

type Fuel = { w: number; h: number; cls: string }
function simulate(f: Fuel, windDeg: number, s: number, ticks: number, seed: number) {
  let sd = seed
  const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647)
  const n = f.w * f.h, cls = new Uint8Array(n)
  for (let i = 0; i < n; i++) cls[i] = f.cls.charCodeAt(i) - 48
  let st = new Uint8Array(n); const life = new Uint8Array(n)
  const gx = Math.round(f.w * 0.6), gy = Math.round(f.h * 0.27)
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const i = (gy + dy) * f.w + gx + dx
    if (dx * dx + dy * dy <= 5 && cls[i]) { st[i] = 1; life[i] = FUEL[cls[i] as 1 | 2].burn }
  }
  const totals = [0, 0, 0]
  for (let i = 0; i < n; i++) totals[cls[i]]++
  const out: { g: number; f: number }[] = []
  for (let t = 0; t < ticks; t++) {
    const next = st.slice()
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const i = y * f.w + x
      if (st[i] !== 1) continue
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue
        const nx = x + dx, ny = y + dy
        if (nx < 0 || ny < 0 || nx >= f.w || ny >= f.h) continue
        const j = ny * f.w + nx
        if (st[j] !== 0 || !cls[j]) continue
        if (rnd() < prob(cls[j] as 1 | 2, dx, dy, windDeg, s)) { next[j] = 1; life[j] = FUEL[cls[j] as 1 | 2].burn + Math.floor(rnd() * 3) }
      }
      if (--life[i] <= 0) next[i] = 2
    }
    st = next
    let g = 0, fo = 0
    for (let i = 0; i < n; i++) if (st[i]) { if (cls[i] === 1) g++; else if (cls[i] === 2) fo++ }
    out.push({ g: g / totals[1], f: fo / totals[2] })
  }
  return out
}

// Share of each fuel reached by the fire over time, calm vs windy, from the same ignition point.
export function BurnCurves() {
  const [nearRef, near] = useNearView<HTMLDivElement>('400px')
  const fuel = useJSON<Fuel>(near ? '/data/fuel.json' : '')
  const [ref, W] = useWidth<HTMLDivElement>()
  const T = 160
  const runs = useMemo(() => fuel ? [
    { title: 'No wind', data: simulate(fuel, 0, 0, T, 7) },
    { title: 'Strong wind toward the east', data: simulate(fuel, 0, 0.9, T, 7) },
  ] : null, [fuel])
  const panelW = W > 560 ? (W - 24) / 2 : W
  const H = 210, L = 36, R = 84, Tp = 30, B = 28
  return (
    <div ref={nearRef}>
      <Frame note="One seeded run of the model per panel, same ignition point in the field. Lines show the share of each fuel class that has caught by each tick. Simulated, not observed.">
        <div ref={ref} className="flex flex-wrap gap-6">
          {W > 0 && runs?.map((run) => {
            const X = (t: number) => L + (t / (T - 1)) * (panelW - L - R)
            const Y = (v: number) => Tp + (1 - v) * (H - Tp - B)
            const path = (k: 'g' | 'f') => run.data.map((d, t) => `${t ? 'L' : 'M'}${X(t).toFixed(1)},${Y(d[k]).toFixed(1)}`).join('')
            const end = run.data[run.data.length - 1]
            return (
              <svg key={run.title} width={panelW} height={H} role="img" aria-label={`Burn progress, ${run.title}`}>
                <text x={0} y={13} fontSize={13} fontWeight={500} fill={INK}>{run.title}</text>
                {[0, 0.5, 1].map((v) => (
                  <g key={v}><line x1={L} x2={panelW - R} y1={Y(v)} y2={Y(v)} stroke={GRID} /><text x={L - 6} y={Y(v) + 4} fontSize={11} fill={MUTE} textAnchor="end">{v * 100}%</text></g>
                ))}
                <line x1={L} x2={panelW - R} y1={Y(0)} y2={Y(0)} stroke={AXIS} />
                {[0, 50, 100, 150].map((t) => <text key={t} x={X(t)} y={H - B + 15} fontSize={11} fill={MUTE} textAnchor="middle">{t}</text>)}
                <text x={panelW - R + 4} y={H - B + 15} fontSize={11} fill={MUTE}>ticks</text>
                <path d={path('g')} fill="none" stroke={FIELD} strokeWidth={2} />
                <path d={path('f')} fill="none" stroke={FOREST} strokeWidth={2} />
                <text x={panelW - R + 4} y={Y(end.g) + 4} fontSize={11.5} fill={INK}>grass {Math.round(end.g * 100)}%</text>
                <text x={panelW - R + 4} y={Y(end.f) + (Math.abs(Y(end.f) - Y(end.g)) < 14 ? 16 : 4)} fontSize={11.5} fill={INK}>forest {Math.round(end.f * 100)}%</text>
              </svg>
            )
          })}
          {!runs && <div className="h-[200px]" />}
        </div>
      </Frame>
    </div>
  )
}

/* ------------------------------------------------------------------ carbon */

function useCarbonNear() {
  const [ref, near] = useNearView<HTMLDivElement>('800px')
  const carbon = useJSON<Carbon>(near ? '/data/carbon.json' : '')
  return [ref, carbon] as const
}

// Carbon in the top metre against latitude, every site plus the median per degree.
export function CarbonByLatitude() {
  const [nearRef, carbon] = useCarbonNear()
  const [ref, W] = useWidth<HTMLDivElement>()
  const H = 300, L = 46, R = 12, T = 12, B = 34
  const sites = (carbon?.sites ?? []).filter((s) => (s[3] ?? 0) > 0) as number[][]
  const bins = useMemo(() => {
    const m = new Map<number, number[]>()
    sites.forEach((s) => { const k = Math.floor(s[1]); m.set(k, [...(m.get(k) ?? []), s[3]]) })
    return [...m.entries()].filter(([, v]) => v.length >= 8).sort((a, b) => a[0] - b[0]).map(([k, v]) => [k + 0.5, median(v)] as [number, number])
  }, [sites])
  const lat0 = 42, lat1 = 70, lo = Math.log10(2), hi = Math.log10(400)
  const X = (lat: number) => L + ((lat - lat0) / (lat1 - lat0)) * (W - L - R)
  const Y = (v: number) => T + (1 - (Math.log10(Math.max(2, v)) - lo) / (hi - lo)) * (H - T - B)
  return (
    <div ref={nearRef}>
      <Frame note={`${sites.length.toLocaleString('en-US')} sites with data. Grey dots are sites; the line is the median per 1° of latitude (bins with at least 8 sites). Log scale.`}>
        <div ref={ref}>
          {W > 0 && carbon && (
            <svg width={W} height={H} role="img" aria-label="Soil carbon 0 to 100 cm against latitude">
              {[45, 50, 55, 60, 65, 70].map((t) => (
                <g key={t}><line x1={X(t)} x2={X(t)} y1={T} y2={H - B} stroke={GRID} /><text x={X(t)} y={H - B + 16} fontSize={11.5} fill={MUTE} textAnchor="middle">{t}°N</text></g>
              ))}
              {[3, 10, 30, 100, 300].map((t) => (
                <g key={t}><line x1={L} x2={W - R} y1={Y(t)} y2={Y(t)} stroke={GRID} /><text x={L - 6} y={Y(t) + 4} fontSize={11.5} fill={MUTE} textAnchor="end">{t}</text></g>
              ))}
              {sites.map((s, i) => <circle key={i} cx={X(s[1])} cy={Y(s[3])} r={1.6} fill="#a9ada5" fillOpacity={0.55} />)}
              <path d={bins.map(([k, v], i) => `${i ? 'L' : 'M'}${X(k)},${Y(v)}`).join('')} fill="none" stroke={INK} strokeWidth={2} />
              {[[53.5, 'northern Manitoba'], [66.5, 'lower Mackenzie']].map(([lat, label]) => {
                const b = bins.reduce((a, c) => (Math.abs(c[0] - (lat as number)) < Math.abs(a[0] - (lat as number)) ? c : a), bins[0])
                return b && (
                  <g key={label as string}>
                    <circle cx={X(b[0])} cy={Y(b[1])} r={4} fill={INK} stroke="#fff" strokeWidth={2} />
                    <text x={X(b[0]) > W - 90 ? X(b[0]) + 6 : X(b[0])} y={Y(b[1]) - 10} fontSize={11.5} fill={INK} textAnchor={X(b[0]) > W - 90 ? 'end' : 'middle'} stroke="#fff" strokeWidth={3} paintOrder="stroke">{label} · {Math.round(b[1])}</text>
                  </g>
                )
              })}
              <text x={L} y={T + 2} fontSize={11.5} fill={MUTE} dy={8} dx={4}>kg C/m², 0–100 cm</text>
            </svg>
          )}
        </div>
      </Frame>
    </div>
  )
}

// Shallow vs deep stock per site. Everything sits above the 1:1 line by construction; the median ratio is drawn.
export function DepthFigure() {
  const [nearRef, carbon] = useCarbonNear()
  const [ref, W] = useWidth<HTMLDivElement>()
  const S = Math.min(W, 420), L = 44, B = 34, T = 10, R = 10
  const sites = (carbon?.sites ?? []).filter((s) => (s[2] ?? 0) > 0 && (s[3] ?? 0) > 0) as number[][]
  const lo = Math.log10(0.8), hi = Math.log10(400)
  const P = (v: number) => (Math.log10(Math.min(400, Math.max(0.8, v))) - lo) / (hi - lo)
  const X = (v: number) => L + P(v) * (S - L - R), Y = (v: number) => T + (1 - P(v)) * (S - T - B)
  const ratio = carbon?.medianRatio ?? 2.62
  return (
    <div ref={nearRef}>
      <Frame note={`Each dot is one site’s tile mean. Below the 1:1 line is impossible: the top metre includes the top 30 cm. The dark line is the median ratio, ${ratio.toFixed(2)}×.`}>
        <div ref={ref}>
          {W > 0 && carbon && (
            <svg width={S} height={S} role="img" aria-label="Carbon in the top 30 cm against the top metre">
              {[1, 3, 10, 30, 100, 300].map((t) => (
                <g key={t}>
                  <line x1={X(t)} x2={X(t)} y1={T} y2={S - B} stroke={GRID} /><text x={X(t)} y={S - B + 16} fontSize={11.5} fill={MUTE} textAnchor="middle">{t}</text>
                  <line x1={L} x2={S - R} y1={Y(t)} y2={Y(t)} stroke={GRID} /><text x={L - 6} y={Y(t) + 4} fontSize={11.5} fill={MUTE} textAnchor="end">{t}</text>
                </g>
              ))}
              {sites.map((s, i) => <circle key={i} cx={X(s[2])} cy={Y(s[3])} r={1.6} fill={TF} fillOpacity={0.35} />)}
              <line x1={X(0.8)} y1={Y(0.8)} x2={X(400)} y2={Y(400)} stroke={MUTE} />
              <text x={X(150)} y={Y(150) + 16} fontSize={11.5} fill={MUTE} textAnchor="middle">1:1</text>
              <line x1={X(0.8)} y1={Y(0.8 * ratio)} x2={X(400 / ratio)} y2={Y(400)} stroke={INK} strokeWidth={2} />
              <text x={X(2)} y={Y(2 * ratio) - 8} fontSize={11.5} fill={INK} stroke="#fff" strokeWidth={3} paintOrder="stroke">median {ratio.toFixed(2)}×</text>
              <text x={S - R} y={S - 4} fontSize={11.5} fill={MUTE} textAnchor="end">0–30 cm, kg C/m² →</text>
              <text x={L + 4} y={T + 12} fontSize={11.5} fill={MUTE}>0–100 cm ↑</text>
            </svg>
          )}
        </div>
      </Frame>
    </div>
  )
}

// The ablation: what each input set buys, for both model families, with the ensemble and baseline marked.
export function AblationChart() {
  const [nearRef, carbon] = useCarbonNear()
  const [ref, W] = useWidth<HTMLDivElement>()
  const get = (k: string) => carbon?.runs.find((r) => r.key === k)?.d100 ?? NaN
  const groups: [string, string, string][] = [
    ['Imagery only', 'terraformer_spectral_t4', 'lgbm_spectral'],
    ['+ terrain', 'terraformer_spectral_terrain_t4', 'lgbm_spectral_terrain'],
    ['+ location', 'terraformer_all_t4', 'lgbm_all'],
  ]
  const H = 260, L = 40, R = 12, T = 24, B = 40, max = 0.7
  const Y = (v: number) => T + (1 - Math.max(0, v) / max) * (H - T - B)
  const gw = (W - L - R) / groups.length, bw = Math.min(46, gw / 3.2)
  return (
    <div ref={nearRef}>
      <Frame
        legend={[[TF, 'Terraformer (sees the whole tile)'], [GBM, 'LightGBM (one pixel at a time)']]}
        note={carbon ? `Pixel R², 0–100 cm, on regions never seen in training. Averaging the two full models gives ${get('ensemble').toFixed(2)} (dashed); a plain U-Net with every input gets ${get('unet_all').toFixed(2)}. Predicting the training mean scores ${get('mean').toFixed(2).replace('-', '−')}, below this axis.` : undefined}
      >
        <div ref={ref}>
          {W > 0 && carbon && (
            <svg width={W} height={H} role="img" aria-label="R squared by input set and model">
              {[0, 0.2, 0.4, 0.6].map((t) => (
                <g key={t}><line x1={L} x2={W - R} y1={Y(t)} y2={Y(t)} stroke={t ? GRID : AXIS} /><text x={L - 6} y={Y(t) + 4} fontSize={11.5} fill={MUTE} textAnchor="end">{t.toFixed(1)}</text></g>
              ))}
              <line x1={L} x2={W - R} y1={Y(get('ensemble'))} y2={Y(get('ensemble'))} stroke={INK} strokeDasharray="4 3" />
              <text x={L + 4} y={Y(get('ensemble')) - 5} fontSize={11.5} fill={INK}>average of both {get('ensemble').toFixed(2)}</text>
              {groups.map(([label, tk, gk], i) => {
                const cx = L + gw * i + gw / 2
                return (
                  <g key={label}>
                    {[[tk, TF, -1], [gk, GBM, 1]].map(([k, c, side]) => {
                      const v = get(k as string), x = cx + (side as number) * (bw / 2 + 1) - bw / 2
                      return (
                        <g key={k as string}>
                          <rect x={x} y={Y(v)} width={bw} height={Y(0) - Y(v)} fill={c as string}><title>{`${label}: ${v.toFixed(3)}`}</title></rect>
                          <text x={x + bw / 2} y={v > 0.15 ? Y(v) + 15 : Y(v) - 5} fontSize={11.5} fill={v > 0.15 ? '#fff' : INK} textAnchor="middle">{v.toFixed(2)}</text>
                        </g>
                      )
                    })}
                    <text x={cx} y={H - B + 18} fontSize={12.5} fill={INK} textAnchor="middle">{label}</text>
                  </g>
                )
              })}
            </svg>
          )}
        </div>
      </Frame>
    </div>
  )
}
