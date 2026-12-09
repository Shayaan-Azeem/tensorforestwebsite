'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { lerpRamp, NDVI_RAMP, rgb, useInView, useJSON, useNearView, type Carbon, type Survey } from '@/lib/site-data'
import type { LayerKey } from '@/components/site/terrain-stack'
import { CanadaMap, FEATURE_NAMES, GROUP_COLOR, Samples, Scatter, TileWall, type Mode } from '@/components/site/carbon-section'
import { PARTS, type PartKey } from '@/components/site/drone-parts'

const TerrainStack = dynamic(() => import('@/components/site/terrain-stack'), { ssr: false })
const DroneModel = dynamic(() => import('@/components/site/drone-model'), { ssr: false })

const FOREST_FLIGHTS = [0, 1, 2] // Old Forest, Forest 1, Forest 2; 3 and 4 are the field flights

export function useSurvey() {
  return useJSON<Survey>('/data/survey.json')
}

export function useCarbon() {
  const [ref, near] = useNearView<HTMLDivElement>('900px')
  const carbon = useJSON<Carbon>(near ? '/data/carbon.json' : '')
  return [ref, carbon] as const
}

/* ---------- survey ---------- */

export function TerrainFigure({ initial = 'all', minimal = false }: { initial?: LayerKey; minimal?: boolean }) {
  const survey = useSurvey()
  const [nearRef, near] = useNearView<HTMLDivElement>('600px')
  const [viewRef, inView] = useInView<HTMLDivElement>('100px')
  const [exploded, setExploded] = useState(true)
  const [focus, setFocus] = useState<LayerKey>(initial)
  return (
    <div ref={nearRef}>
      <div ref={viewRef} className="canvas-host relative h-[min(70vh,560px)] min-h-[400px] bg-night">
        {near && survey && <TerrainStack survey={survey} exploded={exploded} focus={focus} running={inView} />}
        {!minimal && <div className="on-night absolute inset-x-3 top-3 flex flex-wrap gap-2">
          <div className="seg">
            <button aria-pressed={exploded} onClick={() => setExploded(true)}>Exploded</button>
            <button aria-pressed={!exploded} onClick={() => setExploded(false)}>Stacked</button>
          </div>
          <div className="seg">
            {([['all', 'All'], ['raw', 'Full-spectrum'], ['ndvi', 'NDVI'], ['canopy', 'LiDAR']] as [LayerKey, string][]).map(([k, l]) => (
              <button key={k} aria-pressed={focus === k} onClick={() => setFocus(k)}>{l}</button>
            ))}
          </div>
        </div>}
      </div>
    </div>
  )
}

export function CompareFigure({ ids }: { ids: [number, string][] }) {
  const [id, setId] = useState(ids[0][0])
  const [split, setSplit] = useState(50)
  return (
    <div>
      <div className="relative aspect-[4/3] bg-night">
        <img src={`/survey/frame_${id}_raw.jpg`} alt="Full-spectrum aerial frame" className="absolute inset-0 size-full object-cover" />
        <img src={`/survey/frame_${id}_ndvi.jpg`} alt="NDVI of the same frame" className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 0 0 ${split}%)` }} />
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white" style={{ left: `calc(${split}% - 1px)` }} />
        <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[12.5px] text-white">Full-spectrum</span>
        <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[12.5px] text-white">NDVI</span>
        <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(+e.target.value)} aria-label="Compare full-spectrum and NDVI" className="absolute inset-0 size-full cursor-ew-resize opacity-0" />
      </div>
      {ids.length > 1 && (
        <div className="flex flex-wrap gap-1.5 bg-paper p-2.5">
          {ids.map(([f, l]) => (
            <button key={f} onClick={() => setId(f)} className={`rounded-full border px-3 py-1.5 text-[13px] ${id === f ? 'border-ink bg-ink text-white' : 'border-line text-mute hover:text-ink'}`}>{l}</button>
          ))}
        </div>
      )}
    </div>
  )
}

// every logged LiDAR sample and paired frame over the orthomosaic, coloured by flight
const FLIGHT_COLORS = ['#2f8a4c', '#5fbf6a', '#a3e36a', '#e3c25a', '#d89a3a']
export function TracksFigure() {
  const survey = useSurvey()
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!survey || !cv.current) return
    const c = cv.current, ctx = c.getContext('2d')!
    const im = new Image()
    im.src = '/survey/mosaic_raw.png'
    im.onload = () => {
      const W = c.clientWidth, dpr = Math.min(2, devicePixelRatio), H = W * (im.height / im.width)
      c.width = W * dpr; c.height = H * dpr; c.style.height = `${H}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#090b09'; ctx.fillRect(0, 0, W, H)
      ctx.filter = 'grayscale(1) brightness(.55)'; ctx.drawImage(im, 0, 0, W, H); ctx.filter = 'none'
      const [e0, e1, n0, n1] = survey.bounds
      const X = (e: number) => ((e - e0) / (e1 - e0)) * W, Y = (n: number) => ((n1 - n) / (n1 - n0)) * H
      for (let f = 0; f < survey.flights.length; f++) {
        const rows = survey.log.filter((r) => r[4] === f)
        ctx.strokeStyle = FLIGHT_COLORS[f]; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.9
        ctx.beginPath()
        rows.forEach((r, i) => (i ? ctx.lineTo(X(r[0]), Y(r[1])) : ctx.moveTo(X(r[0]), Y(r[1]))))
        ctx.stroke()
        ctx.fillStyle = FLIGHT_COLORS[f]
        rows.forEach((r) => { ctx.beginPath(); ctx.arc(X(r[0]), Y(r[1]), 2, 0, 7); ctx.fill() })
      }
      ctx.globalAlpha = 1
    }
  }, [survey])
  return (
    <div className="bg-night">
      <canvas ref={cv} className="block w-full" aria-label="Flight tracks of the five survey flights over the orthomosaic" />
      <div className="flex flex-wrap gap-x-4 gap-y-1 px-3 pb-3 pt-2 text-[12.5px] text-night-mute">
        {survey?.flights.map((f, i) => (
          <span key={f} className="flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: FLIGHT_COLORS[i] }} />{f.replace(/ (PL|NL)$/, '')}</span>
        ))}
      </div>
    </div>
  )
}

// NDVI of every paired frame, forest flights vs field flights
export function NdviHistogram() {
  const survey = useSurvey()
  if (!survey) return <div className="aspect-[2/1] bg-paper" />
  const bins = 24, lo = -0.05, hi = 0.65
  const count = (forest: boolean) => {
    const h = new Array(bins).fill(0)
    survey.photos.forEach((p) => {
      if (FOREST_FLIGHTS.includes(p[6]) !== forest) return
      const b = Math.floor(((p[5] - lo) / (hi - lo)) * bins)
      if (b >= 0 && b < bins) h[b]++
    })
    return h
  }
  const f = count(true), g = count(false), max = Math.max(...f, ...g)
  const W = 640, H = 240, bw = W / bins
  const med = (forest: boolean) => (forest ? survey.stats.forestNdvi : survey.stats.fieldNdvi)
  const x = (v: number) => ((v - lo) / (hi - lo)) * W
  return (
    <div className="bg-paper p-4">
      <svg viewBox={`0 0 ${W} ${H + 28}`} className="block w-full" role="img" aria-label="Histogram of NDVI for forest and field frames">
        {g.map((v, i) => <rect key={`g${i}`} x={i * bw + 1} y={H - (v / max) * H} width={bw - 2} height={(v / max) * H} fill="#d8b85a" opacity={0.75} />)}
        {f.map((v, i) => <rect key={`f${i}`} x={i * bw + 1} y={H - (v / max) * H} width={bw - 2} height={(v / max) * H} fill="#2f8a4c" opacity={0.75} />)}
        {[true, false].map((fo) => (
          <g key={String(fo)}>
            <line x1={x(med(fo))} x2={x(med(fo))} y1={0} y2={H} stroke="#0e110e" strokeDasharray="3 3" />
            <text x={x(med(fo)) + 5} y={12} fontSize={12} fill="#0e110e">{fo ? 'forest' : 'field'} median {med(fo).toFixed(2)}</text>
          </g>
        ))}
        <line x1={0} x2={W} y1={H} y2={H} stroke="#c9ccc4" />
        {[0, 0.2, 0.4, 0.6].map((v) => <text key={v} x={x(v)} y={H + 18} fontSize={12} fill="#6b716a" textAnchor="middle">{v.toFixed(1)}</text>)}
      </svg>
      <div className="mt-2 flex gap-4 text-[12.5px] text-mute">
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-[#2f8a4c]" />forest flights</span>
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-[#d8b85a]" />field flights</span>
      </div>
    </div>
  )
}

// canopy relief along the flight, per LiDAR sample, with the noise floor marked
export function ReliefStrip() {
  const survey = useSurvey()
  if (!survey) return <div className="aspect-[3/1] bg-paper" />
  const rows = survey.log.filter((r) => r[3] !== null)
  const W = 640, H = 200, max = 16
  const bw = W / rows.length
  return (
    <div className="bg-paper p-4">
      <svg viewBox={`0 0 ${W} ${H + 8}`} className="block w-full" role="img" aria-label="Canopy relief for each LiDAR sample in flight order">
        {rows.map((r, i) => {
          const v = r[3] as number, h = (Math.min(v, max) / max) * H
          return <rect key={i} x={i * bw} y={H - h} width={Math.max(0.8, bw - 0.3)} height={h} fill={v > survey.floor ? '#2f8a4c' : '#b9b3a6'} />
        })}
        <line x1={0} x2={W} y1={H - (survey.floor / max) * H} y2={H - (survey.floor / max) * H} stroke="#0e110e" strokeDasharray="3 3" />
        <text x={4} y={H - (survey.floor / max) * H - 5} fontSize={12} fill="#0e110e">field noise floor {survey.floor.toFixed(1)} m</text>
      </svg>
      <div className="mt-2 flex gap-4 text-[12.5px] text-mute">
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-[#2f8a4c]" />above the floor</span>
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-[#b9b3a6]" />within noise</span>
      </div>
    </div>
  )
}

export function NdviRampKey() {
  return (
    <div className="flex items-center gap-2 text-[12.5px] text-mute">
      <span>low</span>
      <span className="h-2 w-40 rounded-sm" style={{ background: `linear-gradient(90deg,${[0, 0.25, 0.5, 0.75, 1].map((t) => rgb(lerpRamp(NDVI_RAMP, t))).join(',')})` }} />
      <span>high NDVI</span>
    </div>
  )
}

/* ---------- drone ---------- */

export function DroneFigure({ minimal = false }: { minimal?: boolean } = {}) {
  const [nearRef, near] = useNearView<HTMLDivElement>('600px')
  const [viewRef, inView] = useInView<HTMLDivElement>('100px')
  const explode = useRef(0.85)
  const [amount, setAmount] = useState(0.85)
  const [picked, setPicked] = useState<PartKey | null>(null)
  const [hover, setHover] = useState<PartKey | null>(null)
  const active = hover ?? picked
  const sel = PARTS.find((p) => p.key === active)
  return (
    <div ref={nearRef} className="bg-night text-night-ink">
      <div ref={viewRef} className="canvas-host relative h-[min(64vh,520px)] min-h-[380px]">
        {near && <DroneModel explode={explode} active={active} onPick={(k) => setPicked(k ?? null)} onHover={setHover} showLabels={amount > 0.55} running={inView} />}
        {!minimal && <div className="on-night absolute inset-x-3 bottom-3 flex items-center gap-3">
          <input
            type="range" min={0} max={100} value={Math.round(amount * 100)} aria-label="Take the drone apart"
            onChange={(e) => { explode.current = +e.target.value / 100; setAmount(+e.target.value / 100) }}
            className="h-1 w-40 cursor-pointer accent-[#5ad1ff]"
          />
          <span className="text-[12.5px] text-night-mute">Slide to take it apart. Click a part.</span>
        </div>}
      </div>
      {!minimal && <div className="min-h-[96px] border-t border-night-line px-4 py-3 text-[14px]">
        {sel ? (<><div className="font-medium">{sel.name}</div><p className="mt-1 leading-relaxed text-night-mute">{sel.detail}</p></>) : <p className="text-night-mute">Nothing selected.</p>}
      </div>}
    </div>
  )
}

/* ---------- carbon ---------- */

export function MapFigure({ minimal = false }: { minimal?: boolean } = {}) {
  const [ref, carbon] = useCarbon()
  const [mode, setMode] = useState<Mode>('d100')
  return (
    <div ref={ref} className="bg-paper p-3">
      {!minimal && <div className="seg mb-2">
        {([['d100', 'Measured 0–100 cm'], ['pred', 'Predicted'], ['d30', '0–30 cm']] as [Mode, string][]).map(([k, l]) => (
          <button key={k} aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>
        ))}
      </div>}
      {carbon ? <CanadaMap carbon={carbon} mode={mode} /> : <div className="aspect-[1.32]" />}
    </div>
  )
}

export function ScatterFigure() {
  const [ref, carbon] = useCarbon()
  return <div ref={ref} className="mx-auto max-w-[460px] bg-paper p-3">{carbon ? <Scatter carbon={carbon} /> : <div className="aspect-square" />}</div>
}

export function SamplesFigure() {
  const [ref, carbon] = useCarbon()
  return <div ref={ref} className="bg-paper p-3">{carbon ? <Samples carbon={carbon} /> : <div className="aspect-[3/2]" />}</div>
}

export function TileWallFigure() {
  const [ref, carbon] = useCarbon()
  return <div ref={ref} className="bg-paper p-3">{carbon ? <TileWall carbon={carbon} /> : <div className="aspect-[3/1]" />}</div>
}

export function LeaderboardFigure() {
  const [ref, carbon] = useCarbon()
  const runs = carbon?.runs.filter((r) => r.key !== 'mean') ?? []
  return (
    <div ref={ref} className="bg-paper p-4">
      <table className="w-full text-[13.5px]">
        <thead className="text-left text-mute">
          <tr><th className="pb-2 font-normal">Model and inputs</th><th className="pb-2 text-right font-normal">0–30 cm</th><th className="pb-2 text-right font-normal">0–100 cm</th><th className="pb-2 text-right font-normal">tile mean</th></tr>
        </thead>
        <tbody className="tnum">
          {runs.map((r) => (
            <tr key={r.key} className="border-t border-line">
              <td className={`py-2 ${r.key === 'ensemble' ? 'font-medium' : ''}`}>{r.label}</td>
              <td className="py-2 text-right">{r.d30.toFixed(2)}</td>
              <td className="py-2 text-right font-medium">{r.d100.toFixed(2)}</td>
              <td className="py-2 text-right">{r.tile.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ImportanceFigure() {
  const [ref, carbon] = useCarbon()
  const max = carbon ? carbon.importance[0][1] : 1
  return (
    <div ref={ref} className="bg-paper p-4">
      <div className="grid gap-1.5">
        {carbon?.importance.map(([k, v]) => {
          const [name, g] = FEATURE_NAMES[k] ?? [k, 'spec']
          return (
            <div key={k} className="grid grid-cols-[150px_minmax(0,1fr)] items-center gap-3 text-[13px]">
              <span className="truncate text-ink-2">{name}</span>
              <i className="block h-2 rounded-sm" style={{ width: `${(v / max) * 100}%`, background: GROUP_COLOR[g] }} />
            </div>
          )
        })}
      </div>
      <div className="mt-3 flex gap-4 text-[12.5px] text-mute">
        <span className="flex items-center gap-1.5"><i className="size-2 rounded-sm" style={{ background: GROUP_COLOR.loc }} />location</span>
        <span className="flex items-center gap-1.5"><i className="size-2 rounded-sm" style={{ background: GROUP_COLOR.ter }} />terrain</span>
        <span className="flex items-center gap-1.5"><i className="size-2 rounded-sm" style={{ background: GROUP_COLOR.spec }} />Landsat imagery</span>
      </div>
    </div>
  )
}
