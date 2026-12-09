'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { prefersReducedMotion, useJSON, type Survey } from '@/lib/site-data'

const TILE_W = 128 // px, 4:3 tiles

function sprite(id: number, layer: 'raw' | 'ndvi') {
  const sheet = Math.floor(id / 100), k = id % 100, c = k % 10, r = Math.floor(k / 10)
  return {
    backgroundImage: `url(/survey/thumbs_${layer}_${sheet}.jpg)`,
    backgroundPosition: `${(c / 9) * 100}% ${(r / 9) * 100}%`,
  }
}

export function Hero() {
  const survey = useJSON<Survey>('/data/survey.json')
  const host = useRef<HTMLDivElement>(null)
  const [dims, setDims] = useState({ cols: 12, rows: 9 })
  const [sweep, setSweep] = useState(-6)
  const [ndviReady, setNdviReady] = useState(false)

  useEffect(() => {
    const el = host.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight
      const cols = Math.ceil(w / TILE_W) + 1
      setDims({ cols, rows: Math.ceil(h / ((w / (cols - 1)) * 0.75)) + 1 })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // preload NDVI sheets after first paint, then run a slow "scan" across the wall
  useEffect(() => {
    const t = setTimeout(() => {
      let n = 0
      for (let i = 0; i < 5; i++) {
        const im = new Image()
        im.onload = () => { if (++n === 5) setNdviReady(true) }
        im.src = `/survey/thumbs_ndvi_${i}.jpg`
      }
    }, 600)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (!ndviReady || prefersReducedMotion()) return
    const id = setInterval(() => setSweep((s) => (s > dims.cols + 8 ? -8 : s + 1)), 260)
    return () => clearInterval(id)
  }, [ndviReady, dims.cols])

  const ids = useMemo(() => {
    if (!survey) return []
    const pool = survey.photos.map((p) => p[0])
    // deterministic shuffle so neighbouring tiles aren't consecutive frames
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const out: number[] = []
    for (let i = 0; i < dims.cols * dims.rows; i++) out.push(pool[Math.floor(rnd() * pool.length)])
    return out
  }, [survey, dims])

  return (
    <section id="top" className="relative isolate flex min-h-[100svh] flex-col justify-end overflow-hidden bg-night text-night-ink">
      <div ref={host} className="absolute inset-0 -z-10" aria-hidden>
        <div
          className="drift absolute -inset-[6%] grid content-start gap-px opacity-[0.62]"
          style={{ gridTemplateColumns: `repeat(${dims.cols}, minmax(0, 1fr))` }}
        >
          {ids.map((id, i) => {
            const col = i % dims.cols
            const on = ndviReady && Math.abs(col - sweep) < 3
            return (
              <div key={i} className="relative aspect-[4/3] overflow-hidden bg-night-2">
                <div className="frame-tile absolute inset-0" style={sprite(id, 'raw')} />
                {ndviReady && <div className="frame-tile absolute inset-0" style={{ ...sprite(id, 'ndvi'), opacity: on ? 1 : 0 }} />}
              </div>
            )
          })}
        </div>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(9,11,9,.55)_0%,rgba(9,11,9,.25)_35%,rgba(9,11,9,.85)_78%,#090b09_100%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_15%_85%,rgba(9,11,9,.92),transparent_70%)]" />
      </div>

      <div className="gutter pb-10 pt-32 md:pb-14">
        <div className="shell">
          <p className="label rise text-night-mute" style={{ animationDelay: '.05s' }}>
            Open-source mapping drones · Oakville, Ontario
          </p>
          <h1 className="rise mt-5 max-w-[11ch] text-[clamp(56px,10vw,156px)] font-medium leading-[0.88] tracking-[-0.055em]" style={{ animationDelay: '.12s' }}>
            Forests, measured from above.
          </h1>
          <div className="rise mt-8 grid gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-end" style={{ animationDelay: '.25s' }}>
            <p className="max-w-[52ch] text-[17px] leading-relaxed text-night-mute">
              We build drones that fly LiDAR and a full-spectrum camera over real forests, then turn what they see into{' '}
              <span className="text-night-ink">vegetation, fuel and carbon maps</span> anyone can use, no GIS degree required.
            </p>
            <div className="flex flex-wrap gap-2">
              <a href="#drone" className="rounded-full bg-night-ink px-5 py-2.5 text-[14px] font-medium text-night transition-opacity hover:opacity-85">
                Meet the drone
              </a>
              <a href="#survey" className="rounded-full border border-night-line bg-night/40 px-5 py-2.5 text-[14px] text-night-ink backdrop-blur transition-colors hover:border-night-mute">
                Explore the data
              </a>
            </div>
          </div>
          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-night-line pt-4">
            <div className="label flex flex-wrap gap-x-6 gap-y-1 text-night-mute">
              <span><b className="font-medium text-night-ink">973</b> frames</span>
              <span><b className="font-medium text-night-ink">592</b> LiDAR samples</span>
              <span><b className="font-medium text-night-ink">5</b> flights</span>
              <span><b className="font-medium text-night-ink">2,791</b> carbon sites modelled</span>
            </div>
            <span className="label text-night-mute">
              Background: every aerial frame from 11 Dec 2024 · <span className="text-spectrum">full-spectrum</span> → <span className="text-leaf">NDVI</span> scan
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
