'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'
import { useInView, useJSON, useNearView, type Survey } from '@/lib/site-data'
import type { LayerKey } from './terrain-stack'
import { Caption, SectionHead, Stat } from './primitives'

const TerrainStack = dynamic(() => import('./terrain-stack'), { ssr: false })

const FRAMES = [
  { id: 219, label: 'Forest edge + trail' },
  { id: 253, label: 'Over the forest' },
  { id: 123, label: 'Field and path' },
  { id: 397, label: 'Open field' },
]

export function SurveySection() {
  const survey = useJSON<Survey>('/data/survey.json')
  const [nearRef, near] = useNearView<HTMLDivElement>('600px')
  const [viewRef, inView] = useInView<HTMLDivElement>('100px')
  const [exploded, setExploded] = useState(true)
  const [focus, setFocus] = useState<LayerKey>('all')
  const [frame, setFrame] = useState(FRAMES[0].id)
  const [split, setSplit] = useState(50)
  const st = survey?.stats
  const lg = survey?.ledger

  return (
    <section id="survey" className="bg-paper">
      <div className="gutter py-24 md:py-32">
        <div className="shell">
          <SectionHead title={<>Five flights over one Oakville forest.</>}>
            On December 11, 2024 we flew three runs over a forest block and two over the open field next to it. Every surviving aerial frame gets paired with the closest LiDAR reading and stacked into three layers: what the camera saw, how green it is, and how tall it stands.
                      <a href="/writing/lidar-ndvi" className="mt-4 block w-fit text-ink underline decoration-1 underline-offset-4 hover:opacity-75">Read what the LiDAR and NDVI showed <span aria-hidden>→</span></a>
          </SectionHead>

          <div ref={nearRef} className="mt-12">
            <div ref={viewRef} className="canvas-host relative h-[min(78vh,720px)] min-h-[460px] overflow-hidden rounded-2xl bg-[radial-gradient(90%_80%_at_50%_30%,#142019_0%,#070907_75%)]">
              {near && survey && <TerrainStack survey={survey} exploded={exploded} focus={focus} running={inView} />}
              {!survey && <div className="absolute inset-0 grid place-items-center text-[13.5px] text-night-mute">Loading survey…</div>}
              <div className="on-night absolute inset-x-4 top-4 flex flex-wrap items-center gap-2">
                <div className="seg">
                  <button aria-pressed={exploded} onClick={() => setExploded(true)}>Exploded</button>
                  <button aria-pressed={!exploded} onClick={() => setExploded(false)}>Stacked</button>
                </div>
                <div className="seg">
                  {([['all', 'All layers'], ['raw', 'Full-spectrum'], ['ndvi', 'NDVI'], ['canopy', 'LiDAR']] as [LayerKey, string][]).map(([k, l]) => (
                    <button key={k} aria-pressed={focus === k} onClick={() => setFocus(k)}>{l}</button>
                  ))}
                </div>
              </div>
              <div className="pointer-events-none absolute bottom-4 left-4 hidden gap-4 rounded-xl bg-night px-3.5 py-2.5 text-[12.5px] text-night-mute sm:flex">
                <span className="flex items-center gap-2"><i className="h-0.5 w-4 bg-night-ink" />drone track</span>
                <span className="flex items-center gap-2"><i className="h-3 w-px bg-laser" />LiDAR pulse</span>
                <span className="flex items-center gap-2"><i className="size-2 rounded-full bg-white" />canopy return &gt; {survey?.floor.toFixed(1)} m</span>
              </div>
              <div className="pointer-events-none absolute bottom-4 right-4 text-[13px] text-night-mute">Drag to rotate</div>
            </div>
            <Caption>
              Photos are placed from GPS, heading, and LiDAR height alone, so expect seams around 5 m. Canopy relief is height above a moving 60 s lower envelope, interpolated between flight lines. GPS altitude on its own was way too noisy for tree height.
            </Caption>
          </div>

          <div className="mt-14 grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
            <Stat value={st ? st.paired : '—'} label={`aerial frames paired with LiDAR, out of ${lg?.photosTotal ?? '…'} shot`} />
            <Stat value={st ? `${(st.forestNdvi / st.fieldNdvi).toFixed(1)}×` : '—'} label={`greener in the forest: median NDVI ${st?.forestNdvi.toFixed(2)} vs ${st?.fieldNdvi.toFixed(2)} in the field`} />
            <Stat value={st ? `${st.maxRelief} m` : '—'} label={`tallest canopy return; only forest flights cleared the field’s ${survey?.floor.toFixed(1)} m noise floor`} />
            <Stat value={st ? `r = ${st.rawR.toFixed(2)}` : '—'} label={`JPEG NDVI vs linear RAW sensor NDVI across ${st?.rawN} frames`} />
          </div>

          <div className="mt-20 grid gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <div>
              <h3 className="text-[15px] font-medium text-ink">One frame, before and after NDVI. Drag the slider.</h3>
              <div className="relative mt-4 aspect-[4/3] overflow-hidden rounded-xl bg-night">
                <img src={`/survey/frame_${frame}_raw.jpg`} alt="Full-spectrum aerial photo from the Oakville survey" className="absolute inset-0 size-full object-cover" />
                <img src={`/survey/frame_${frame}_ndvi.jpg`} alt="NDVI map computed from the same aerial photo" className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 0 0 ${split}%)` }} />
                <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white" style={{ left: `calc(${split}% - 1px)` }}>
                  <div className="absolute top-1/2 -ml-[11px] -mt-[11px] size-6 rounded-full border-2 border-white bg-black/60" />
                </div>
                <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[12.5px] text-white">Full-spectrum</span>
                <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[12.5px] text-white">NDVI</span>
                <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(+e.target.value)} aria-label="Compare full-spectrum photo and NDVI" className="absolute inset-0 size-full cursor-ew-resize opacity-0" />
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {FRAMES.map((f) => (
                  <button key={f.id} onClick={() => setFrame(f.id)} className={`rounded-full border px-3 py-1.5 text-[13px] transition-colors ${frame === f.id ? 'border-ink bg-ink text-white' : 'border-line text-mute hover:text-ink'}`}>
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col justify-end">
              <h3 className="text-[24px] font-medium leading-tight tracking-tight">Yes, it’s supposed to be magenta.</h3>
              <p className="mt-3 text-[15.5px] leading-relaxed text-ink-2">
                With the infrared filter removed, healthy leaves blast the red channel. NDVI turns that into a relative score per pixel. In December the field grass is dormant and frosted, so it scores lower than the forest. Paved trails read higher than the field too, and checking the RAW files confirmed it’s real physics from dark pixels skewing the ratio, not a bug in our code.
              </p>
              {lg && (
                <div className="mt-8">
                  <h3 className="text-[15px] font-medium text-ink">What actually survived cleaning (out of {lg.photosTotal} photos)</h3>
                  <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-paper-2">
                    {[
                      ['matched', '#2f8a4c'], ['ndvi_only', '#8fd45a'], ['on_ground', '#b9b3a6'], ['ground_closeup', '#d8d3c8'],
                    ].map(([k, c]) => (
                      <i key={k} style={{ width: `${((lg.photoStatus[k] ?? 0) / lg.photosTotal) * 100}%`, background: c }} />
                    ))}
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-[13.5px]">
                    {[
                      ['matched', '#2f8a4c', 'paired with LiDAR'], ['ndvi_only', '#8fd45a', 'airborne, logger paused'],
                      ['on_ground', '#b9b3a6', 'sharp, still on the ground'], ['ground_closeup', '#d8d3c8', 'blurry grass close-ups'],
                    ].map(([k, c, l]) => (
                      <div key={k} className="flex items-center gap-2 text-mute">
                        <i className="size-2.5 rounded-sm" style={{ background: c }} />
                        <dt className="flex-1">{l}</dt>
                        <dd className="tnum font-medium text-ink">{lg.photoStatus[k]}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
