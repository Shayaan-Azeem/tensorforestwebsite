'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { lerpRamp, PEAT, rgb, useJSON, useNearView, type Carbon } from '@/lib/site-data'
import { Caption, SectionHead, Stat } from './primitives'

type Geo = { features: { id: string; geometry: { type: string; coordinates: number[][][] | number[][][][] } }[] }
export type Mode = 'd100' | 'pred' | 'd30'

// Albers equal-area conic tuned for Canada
const D = Math.PI / 180
const [P1, P2, P0, L0] = [50 * D, 70 * D, 40 * D, -96 * D]
const NN = (Math.sin(P1) + Math.sin(P2)) / 2
const CC = Math.cos(P1) ** 2 + 2 * NN * Math.sin(P1)
const R0 = Math.sqrt(CC - 2 * NN * Math.sin(P0)) / NN
function albers(lon: number, lat: number): [number, number] {
  const r = Math.sqrt(CC - 2 * NN * Math.sin(lat * D)) / NN, th = NN * (lon * D - L0)
  return [r * Math.sin(th), -(R0 - r * Math.cos(th))]
}

const code = (v: number | null, scale: number) => (v && v > 0 ? Math.min(1, Math.log1p(v) / Math.log1p(scale)) : -1)
const peat = (t: number) => lerpRamp(PEAT, t)

export const FEATURE_NAMES: Record<string, [string, 'loc' | 'ter' | 'spec']> = {
  lat: ['Latitude', 'loc'], lon: ['Longitude', 'loc'],
  elevation_mean5: ['Elevation, local mean', 'ter'], elevation_tile: ['Elevation, tile mean', 'ter'], elevation: ['Elevation', 'ter'],
  elevation_mean17: ['Elevation, wide mean', 'ter'], slope: ['Slope', 'ter'], relief_tile: ['Relief', 'ter'],
  ndmi_tile: ['Moisture index (NDMI)', 'spec'], lst_tile: ['Surface temperature', 'spec'], nir08_tile: ['Near-infrared', 'spec'],
  ndwi_tile: ['Water index (NDWI)', 'spec'], ndvi_tile: ['NDVI', 'spec'], swir16_tile: ['Shortwave infrared', 'spec'], ndmi_mean17: ['NDMI, wide mean', 'spec'],
}
export const GROUP_COLOR = { loc: '#0e110e', ter: '#97602c', spec: '#e15fd8' }

export function CanadaMap({ carbon, mode }: { carbon: Carbon; mode: Mode }) {
  const land = useJSON<Geo>('/data/land.json')
  const cv = useRef<HTMLCanvasElement>(null)
  const [tip, setTip] = useState<{ x: number; y: number; i: number } | null>(null)
  const proj = useRef<{ pts: [number, number][]; } | null>(null)

  useEffect(() => {
    const c = cv.current
    if (!c || !land) return
    const draw = () => {
      const W = c.clientWidth, H = c.clientHeight, dpr = Math.min(2, devicePixelRatio)
      c.width = W * dpr; c.height = H * dpr
      const x = c.getContext('2d')!
      x.setTransform(dpr, 0, 0, dpr, 0, 0)
      // fit to Canada's extent
      const ca = land.features.find((f) => f.id === '124')!
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9
      const polys = (f: Geo['features'][number]) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as number[][][][]
      polys(ca).forEach((p) => p[0].forEach(([lo, la]) => { if (la < 41) return; const [px, py] = albers(lo, la); minX = Math.min(minX, px); maxX = Math.max(maxX, px); minY = Math.min(minY, py); maxY = Math.max(maxY, py) }))
      const pad = 10, s = Math.min((W - pad * 2) / (maxX - minX), (H - pad * 2) / (maxY - minY))
      const ox = (W - (maxX - minX) * s) / 2 - minX * s, oy = (H - (maxY - minY) * s) / 2 - minY * s
      const P = (lo: number, la: number): [number, number] => { const [px, py] = albers(lo, la); return [px * s + ox, py * s + oy] }
      x.clearRect(0, 0, W, H)
      land.features.forEach((f) => {
        x.beginPath()
        polys(f).forEach((poly) => poly.forEach((ring) => ring.forEach(([lo, la], k) => { const [px, py] = P(lo, la); k ? x.lineTo(px, py) : x.moveTo(px, py) })))
        x.fillStyle = f.id === '124' ? '#e4e7e0' : '#eceee9'
        x.fill('evenodd')
        x.strokeStyle = f.id === '124' ? '#c9cec4' : '#dfe2db'
        x.lineWidth = 0.6
        x.stroke()
      })
      const pts: [number, number][] = []
      const scale = mode === 'd30' ? carbon.atlas.scale.d30 : carbon.atlas.scale.d100
      const order = carbon.sites.map((_, i) => i)
      const val = (i: number) => { const s = carbon.sites[i]; return mode === 'd30' ? s[2] : mode === 'pred' ? s[4] : s[3] }
      order.sort((a, b) => (val(a) ?? 0) - (val(b) ?? 0))
      const r = Math.max(1.6, Math.min(3.2, W / 300))
      carbon.sites.forEach((st, i) => { pts[i] = P(st[0], st[1]) })
      order.forEach((i) => {
        const t = code(val(i), scale)
        const [px, py] = pts[i]
        x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2)
        x.fillStyle = t < 0 ? '#b9c8d1' : rgb(peat(0.08 + t * 0.92))
        x.fill()
      })
      proj.current = { pts }
    }
    draw()
    const ro = new ResizeObserver(draw); ro.observe(c)
    return () => ro.disconnect()
  }, [land, carbon, mode])

  const onMove = (e: React.PointerEvent) => {
    const p = proj.current
    if (!p) return
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const mx = e.clientX - r.left, my = e.clientY - r.top
    let best = -1, bd = 100
    p.pts.forEach(([x, y], i) => { const d = (x - mx) ** 2 + (y - my) ** 2; if (d < bd) { bd = d; best = i } })
    setTip(best >= 0 ? { x: mx, y: my, i: best } : null)
  }
  const s = tip ? carbon.sites[tip.i] : null
  return (
    <div className="relative">
      <canvas ref={cv} onPointerMove={onMove} onPointerLeave={() => setTip(null)} className="block aspect-[1.32] w-full" aria-label="Map of Canada showing 2,791 peatland sites coloured by soil carbon" />
      {tip && s && (
        <div className="pointer-events-none absolute z-10 w-52 rounded-lg border border-line bg-white/95 p-2.5 text-[12.5px] shadow-lg" style={{ left: Math.min(tip.x + 14, 9999), top: tip.y + 14, transform: tip.x > 400 ? 'translateX(calc(-100% - 28px))' : undefined }}>
          <div className="text-[12px] text-mute">{s[1].toFixed(2)}°N · {Math.abs(s[0]).toFixed(2)}°W</div>
          <dl className="tnum mt-1.5 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5">
            <dt className="text-mute">0–30 cm</dt><dd>{s[2]?.toFixed(1) ?? '—'} kg/m²</dd>
            <dt className="text-mute">0–100 cm</dt><dd>{s[3]?.toFixed(1) ?? '—'} kg/m²</dd>
            <dt className="text-mute">Predicted 0–100</dt><dd className="font-medium">{s[4]?.toFixed(1) ?? '—'} kg/m²</dd>
          </dl>
        </div>
      )}
    </div>
  )
}

export function Scatter({ carbon }: { carbon: Carbon }) {
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = cv.current
    if (!c) return
    const draw = () => {
      const W = c.clientWidth, H = c.clientHeight, dpr = Math.min(2, devicePixelRatio)
      c.width = W * dpr; c.height = H * dpr
      const x = c.getContext('2d')!
      x.setTransform(dpr, 0, 0, dpr, 0, 0)
      const M = { l: 40, r: 10, t: 10, b: 30 }
      const lo = Math.log10(1), hi = Math.log10(300)
      const X = (v: number) => M.l + ((Math.log10(v) - lo) / (hi - lo)) * (W - M.l - M.r)
      const Y = (v: number) => H - M.b - ((Math.log10(v) - lo) / (hi - lo)) * (H - M.t - M.b)
      x.font = '11px var(--font-geist-mono), monospace'; x.fillStyle = '#6a7169'; x.strokeStyle = '#d9ddd5'; x.lineWidth = 1
      ;[1, 3, 10, 30, 100, 300].forEach((v) => {
        x.beginPath(); x.moveTo(M.l, Y(v)); x.lineTo(W - M.r, Y(v)); x.stroke()
        x.textAlign = 'right'; x.fillText(String(v), M.l - 6, Y(v) + 4)
        x.textAlign = 'center'; x.fillText(String(v), X(v), H - M.b + 16)
      })
      x.strokeStyle = '#0e110e'; x.setLineDash([4, 4]); x.beginPath(); x.moveTo(X(1), Y(1)); x.lineTo(X(300), Y(300)); x.stroke(); x.setLineDash([])
      carbon.sites.forEach((s) => {
        if (!s[3] || !s[4] || s[3] < 1 || s[4] < 1) return
        x.fillStyle = rgb(peat(0.25 + code(s[3], carbon.atlas.scale.d100) * 0.7))
        x.globalAlpha = 0.55
        x.beginPath(); x.arc(X(s[3]), Y(s[4]), 2, 0, Math.PI * 2); x.fill()
      })
      x.globalAlpha = 1
      x.fillStyle = '#0e110e'; x.textAlign = 'left'; x.fillText('predicted ↑', M.l + 4, M.t + 10)
      x.textAlign = 'right'; x.fillText('target map →', W - M.r, H - M.b - 6)
    }
    draw()
    const ro = new ResizeObserver(draw); ro.observe(c)
    return () => ro.disconnect()
  }, [carbon])
  return <canvas ref={cv} className="block aspect-square w-full" aria-label="Predicted versus target tile-mean soil carbon on log scales" />
}

export function TileWall({ carbon }: { carbon: Carbon }) {
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const im = new Image()
    im.src = '/data/atlas_d100.png'
    im.onload = () => {
      const { columns: cols, tile: t } = carbon.atlas
      const src = document.createElement('canvas'); src.width = im.width; src.height = im.height
      const sx = src.getContext('2d')!; sx.drawImage(im, 0, 0)
      const d = sx.getImageData(0, 0, im.width, im.height).data
      const lut: number[][] = Array.from({ length: 256 }, (_, k) => (k === 0 ? [185, 200, 209] : peat((k - 1) / 254)))
      const n = carbon.sites.length
      const order = [...Array(n).keys()].sort((a, b) => (carbon.sites[b][3] ?? 0) - (carbon.sites[a][3] ?? 0))
      const px = 8, outCols = 96, rows = Math.ceil(n / outCols), step = t / px
      const c = cv.current!; c.width = outCols * px; c.height = rows * px
      const x = c.getContext('2d')!, out = x.createImageData(c.width, c.height)
      order.forEach((si, k) => {
        const r0 = Math.floor(si / cols) * t, c0 = (si % cols) * t
        const or = Math.floor(k / outCols) * px, oc = (k % outCols) * px
        for (let yy = 0; yy < px; yy++) for (let xx = 0; xx < px; xx++) {
          const v = d[((r0 + Math.floor(yy * step)) * im.width + c0 + Math.floor(xx * step)) * 4]
          const o = ((or + yy) * c.width + oc + xx) * 4, col = lut[v]
          out.data[o] = col[0]; out.data[o + 1] = col[1]; out.data[o + 2] = col[2]; out.data[o + 3] = 255
        }
      })
      x.putImageData(out, 0, 0)
    }
  }, [carbon])
  return <canvas ref={cv} className="block w-full rounded-lg [image-rendering:pixelated]" aria-label="All 2,791 peatland tiles sorted from highest to lowest soil carbon" />
}

export function Samples({ carbon }: { carbon: Carbon }) {
  const ref = useRef<HTMLDivElement>(null)
  const rows = carbon.samples.slice(0, 6)
  useEffect(() => {
    const im = new Image()
    im.src = '/data/samples.png'
    im.onload = () => {
      const src = document.createElement('canvas'); src.width = im.width; src.height = im.height
      const sx = src.getContext('2d')!; sx.drawImage(im, 0, 0)
      ref.current?.querySelectorAll('canvas').forEach((c) => {
        const r = +c.dataset.r!, col = +c.dataset.c!
        const d = sx.getImageData(col * 64, r * 64, 64, 64)
        for (let i = 0; i < d.data.length; i += 4) {
          const k = d.data[i], cc = k === 0 ? [185, 200, 209] : peat((k - 1) / 254)
          d.data[i] = cc[0]; d.data[i + 1] = cc[1]; d.data[i + 2] = cc[2]; d.data[i + 3] = 255
        }
        c.width = c.height = 64
        c.getContext('2d')!.putImageData(d, 0, 0)
      })
    }
  }, [carbon])
  return (
    <div ref={ref} className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {rows.map((s) => (
        <figure key={s.id} className="m-0">
          <div className="grid grid-cols-2 gap-1">
            <canvas data-r={s.row} data-c={2} className="aspect-square w-full rounded [image-rendering:pixelated]" />
            <canvas data-r={s.row} data-c={3} className="aspect-square w-full rounded [image-rendering:pixelated]" />
          </div>
          <figcaption className="tnum mt-1.5 text-[12px] leading-snug text-mute">
            <b className="font-medium text-ink">{s.t_d100.toFixed(0)}</b> target · <b className="font-medium text-ink">{s.p_d100.toFixed(0)}</b> predicted
          </figcaption>
        </figure>
      ))}
    </div>
  )
}

export function CarbonSection() {
  const [nearRef, near] = useNearView<HTMLDivElement>('800px')
  const carbon = useJSON<Carbon>(near ? '/data/carbon.json' : '')
  const [mode, setMode] = useState<Mode>('d100')
  const best = carbon?.runs[0]
  const tf = carbon?.runs.find((r) => r.key === 'terraformer_all_t4')
  const runs = useMemo(() => carbon?.runs.filter((r) => r.key !== 'mean') ?? [], [carbon])
  const maxImp = carbon ? carbon.importance[0][1] : 1

  return (
    <section id="carbon" ref={nearRef} className="bg-paper">
      <div className="gutter py-24 md:py-32">
        <div className="shell">
          <SectionHead title={<>Most of the carbon is underground.</>}>
            Our drone measures what’s above ground, but in Canada’s peatlands most of the carbon sits below the surface where satellites can’t see. We trained a model called Terraformer on Landsat imagery and terrain to predict it, and only tested it on regions it had never seen.
                      <a href="/writing/soil-carbon" className="mt-4 block w-fit text-ink underline decoration-1 underline-offset-4 hover:opacity-75">Read how we built the carbon model <span aria-hidden>→</span></a>
          </SectionHead>

          <div className="mt-14 grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
            <Stat value={carbon ? carbon.summary.sites.toLocaleString() : '2,791'} label="peatland sites across Canada, each a 16 km square at two depths" />
            <Stat value={carbon ? `${Math.round(carbon.deepShare * 100)}%` : '—'} label="of carbon in the top metre sits deeper than 30 cm" />
            <Stat value={carbon ? `${carbon.medianRatio.toFixed(1)}×` : '—'} label="median ratio of 0–100 cm to 0–30 cm stock" />
            <Stat value={best ? `R² ${best.d100.toFixed(2)}` : '—'} label="pixel R² on unseen regions (Terraformer + LightGBM average)" />
          </div>

          <div className="mt-16 grid gap-10 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-[15px] font-medium text-ink">All 2,791 sites, coloured by carbon</h3>
                <div className="seg">
                  {([['d100', '0–100 cm map'], ['pred', 'Predicted'], ['d30', '0–30 cm map']] as [Mode, string][]).map(([k, l]) => (
                    <button key={k} aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>
                  ))}
                </div>
              </div>
              <div className="mt-4">{carbon ? <CanadaMap carbon={carbon} mode={mode} /> : <div className="aspect-[1.32] w-full rounded-xl bg-paper-2" />}</div>
              <div className="mt-2 flex items-center gap-2 text-[12px] text-mute">
                <span>low</span>
                <span className="h-2 w-40 rounded-sm" style={{ background: `linear-gradient(90deg,${PEAT.join(',')})` }} />
                <span>high kg C/m² (log)</span>
                <span className="ml-3 inline-block size-2 rounded-full bg-[#b9c8d1]" /> water
              </div>
              <Caption>“Predicted” shows out-of-fold predictions from a model that never trained on that region. Hover any dot to compare.</Caption>
            </div>

            <div>
              <h3 className="text-[15px] font-medium text-ink">Model leaderboard (R² on unseen regions)</h3>
              <div className="mt-4 grid gap-2.5">
                {runs.map((r) => {
                  const hl = r.key === 'ensemble' || r.key === 'terraformer_all_t4'
                  return (
                    <div key={r.key} className="grid grid-cols-[minmax(0,1fr)_3.2rem] items-center gap-x-3 text-[13.5px]">
                      <div className={hl ? 'font-medium text-ink' : 'text-ink-2'}>{r.label}</div>
                      <div className="tnum row-span-2 text-right font-medium">{r.d100.toFixed(2)}</div>
                      <div className="mt-1 h-2 overflow-hidden rounded-sm bg-paper-2">
                        <i className="block h-full rounded-sm" style={{ width: `${Math.max(0, r.d100) / 0.7 * 100}%`, background: hl ? '#0e110e' : r.key.startsWith('lgbm') ? '#97602c' : '#8a9086' }} />
                      </div>
                    </div>
                  )
                })}
              </div>
              <Caption>
                Pixel R² for 0–100 cm across five spatial cross-validation folds (3° blocks). Predicting the training mean scores below zero. On imagery alone, Terraformer hits
                {' '}{carbon?.runs.find((r) => r.key === 'terraformer_spectral_t4')?.d100.toFixed(2)} vs LightGBM’s {carbon?.runs.find((r) => r.key === 'lgbm_spectral')?.d100.toFixed(2)} because it reads spatial patterns across the tile.
              </Caption>
            </div>
          </div>

          <div className="mt-20 grid gap-10 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.1fr)]">
            <div>
              <h3 className="text-[15px] font-medium text-ink">Predicted vs target</h3>
              <div className="mt-4">{carbon && <Scatter carbon={carbon} />}</div>
              <Caption>Tile means for all 2,791 sites in kg C/m² (log scales). The models get each square’s overall carbon level right (rank correlation {tf?.spearman.toFixed(2)}), but miss most of the fine detail inside it.</Caption>
            </div>
            <div>
              <h3 className="text-[15px] font-medium text-ink">What the model actually uses</h3>
              <div className="mt-4 grid gap-2">
                {carbon?.importance.map(([k, v]) => {
                  const [name, g] = FEATURE_NAMES[k] ?? [k, 'spec']
                  return (
                    <div key={k} className="grid grid-cols-[9.5rem_minmax(0,1fr)] items-center gap-3 text-[12.5px]">
                      <span className="truncate text-ink-2">{name}</span>
                      <i className="block h-2 rounded-sm" style={{ width: `${(v / maxImp) * 100}%`, background: GROUP_COLOR[g] }} />
                    </div>
                  )
                })}
              </div>
              <div className="mt-3 flex flex-wrap gap-3 text-[12px] text-mute">
                <span className="flex items-center gap-1.5"><i className="size-2 rounded-sm" style={{ background: GROUP_COLOR.loc }} />location</span>
                <span className="flex items-center gap-1.5"><i className="size-2 rounded-sm" style={{ background: GROUP_COLOR.ter }} />terrain</span>
                <span className="flex items-center gap-1.5"><i className="size-2 rounded-sm" style={{ background: GROUP_COLOR.spec }} />Landsat imagery</span>
              </div>
              <Caption>LightGBM gain for the top 12 of 19 inputs. Turns out where a site is and how the land is shaped do almost all the work. Imagery alone tops out around R² 0.2.</Caption>
            </div>
            <div className="md:col-span-2 lg:col-span-1">
              <h3 className="text-[15px] font-medium text-ink">Unseen tiles, target | predicted</h3>
              <div className="mt-4">{carbon && <Samples carbon={carbon} />}</div>
              <Caption>Six sites from held-out regions, 0–100 cm. Slate is open water.</Caption>
            </div>
          </div>

          <div className="mt-20">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h3 className="text-[15px] font-medium text-ink">Every tile in the dataset, richest first</h3>
              <div className="text-[13px] text-mute">{carbon ? `${(carbon.summary.land_pixels / 1e6).toFixed(1)}M land pixels` : ''}</div>
            </div>
            <div className="mt-4">{carbon ? <TileWall carbon={carbon} /> : <div className="aspect-[3.3] w-full rounded-lg bg-paper-2" />}</div>
            <Caption>
              Each square is one site’s 0–100 cm carbon tile (downsampled here; source grid is ~250 m per pixel). Targets come from a 2016 national modelled soil-carbon map, not field cores, so Terraformer learns to reproduce that map. Units assumed kg C/m².
            </Caption>
          </div>
        </div>
      </div>
    </section>
  )
}
