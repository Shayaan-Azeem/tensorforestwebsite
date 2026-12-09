'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion, useInView, useNearView } from '@/lib/site-data'
import { PARTS, type PartKey } from './drone-parts'
import { Caption, SectionHead } from './primitives'

const DroneModel = dynamic(() => import('./drone-model'), { ssr: false })

export function DroneSection() {
  const [nearRef, near] = useNearView<HTMLDivElement>('600px')
  const [viewRef, inView] = useInView<HTMLDivElement>('100px')
  const explode = useRef(0)
  const [amount, setAmount] = useState(0)
  const [touched, setTouched] = useState(false)
  const [picked, setPicked] = useState<PartKey | null>(null)
  const [hover, setHover] = useState<PartKey | null>(null)
  const active = hover ?? picked
  const [wide, setWide] = useState(true)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)')
    const on = () => setWide(mq.matches)
    on(); mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  // first time it scrolls into view: assemble → explode, unless the visitor already moved the slider
  useEffect(() => {
    if (!inView || touched) return
    if (prefersReducedMotion()) { explode.current = 1; setAmount(1); return }
    let raf = 0
    const start = performance.now() + 500
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - start) / 1800))
      explode.current = k
      setAmount(k)
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [inView, touched])

  const sel = PARTS.find((p) => p.key === (active ?? 'camera'))!

  return (
    <section id="drone" className="relative overflow-hidden bg-night text-night-ink">
      <div className="gutter pt-24 md:pt-32">
        <div className="shell">
          <SectionHead dark fig="FIG. 01" kicker="The drone" title={<>One airframe, three ways of seeing.</>}>
            Our third prototype carries a downward LiDAR, a full-spectrum camera and a GPS mast on a carbon quad, with a Raspberry Pi logging
            it all against ArduPilot telemetry. Pull it apart below. Every part is clickable.
          </SectionHead>
        </div>
      </div>

      <div ref={nearRef} className="gutter pb-24 pt-10 md:pb-32">
        <div className="shell grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div ref={viewRef} className="canvas-host relative h-[min(72vh,680px)] min-h-[420px] overflow-hidden rounded-2xl border border-night-line bg-[radial-gradient(80%_70%_at_50%_40%,#162019_0%,#090b09_75%)]">
            <div className="absolute inset-0 bg-[linear-gradient(#1a201a_1px,transparent_1px),linear-gradient(90deg,#1a201a_1px,transparent_1px)] bg-[size:48px_48px] opacity-40 [mask-image:radial-gradient(70%_60%_at_50%_55%,#000,transparent)]" />
            {near && (
              <DroneModel
                explode={explode}
                active={active}
                onPick={(k) => setPicked(k ?? null)}
                onHover={setHover}
                showLabels={amount > 0.55 && wide}
                running={inView}
              />
            )}
            <div className="label pointer-events-none absolute left-4 top-4 text-night-mute">TF-03 · schematic model</div>
            <div className="label pointer-events-none absolute right-4 top-4 hidden text-night-mute sm:block">drag to orbit · scroll to zoom</div>
            <div className="on-night absolute inset-x-4 bottom-4 flex flex-wrap items-center gap-3">
              <div className="seg">
                <button aria-pressed={amount < 0.5} onClick={() => { setTouched(true); animateTo(explode, setAmount, 0) }}>Assembled</button>
                <button aria-pressed={amount >= 0.5} onClick={() => { setTouched(true); animateTo(explode, setAmount, 1) }}>Exploded</button>
              </div>
              <input
                type="range" min={0} max={100} value={Math.round(amount * 100)} aria-label="Explode the drone"
                onChange={(e) => { setTouched(true); explode.current = +e.target.value / 100; setAmount(+e.target.value / 100) }}
                className="h-1 w-40 cursor-pointer accent-[#5ad1ff]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="rounded-2xl border border-night-line bg-night-2 p-5">
              <div className="label flex justify-between text-night-mute">
                <span>{sel.role}</span>
                <span className="tnum">{String(PARTS.indexOf(sel) + 1).padStart(2, '0')} / {String(PARTS.length).padStart(2, '0')}</span>
              </div>
              <h3 className="mt-3 text-[22px] font-medium tracking-tight">{sel.name}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-night-mute">{sel.detail}</p>
            </div>
            <ol className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-night-line bg-night-line sm:grid-cols-2 lg:grid-cols-1">
              {PARTS.map((p, i) => (
                <li key={p.key}>
                  <button
                    onClick={() => setPicked(picked === p.key ? null : p.key)}
                    onMouseEnter={() => setHover(p.key)}
                    onMouseLeave={() => setHover(null)}
                    className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-[14px] transition-colors ${active === p.key ? 'bg-[#0b1d24] text-laser' : 'bg-night-2 text-night-ink hover:bg-[#151a15]'}`}
                  >
                    <span className="label tnum w-5 text-night-mute">{String(i + 1).padStart(2, '0')}</span>
                    <span className="flex-1">{p.name}</span>
                    <span className="label hidden text-night-mute xl:inline">{p.role}</span>
                  </button>
                </li>
              ))}
            </ol>
            <Caption dark>
              Built from photos of the flying airframe; proportions are approximate, not CAD. Figures quoted are from the 11 December 2024 flight log.
            </Caption>
          </div>
        </div>
      </div>
    </section>
  )
}

function animateTo(ref: React.MutableRefObject<number>, set: (v: number) => void, to: number) {
  const from = ref.current, t0 = performance.now(), dur = prefersReducedMotion() ? 1 : 900
  const tick = (now: number) => {
    const k = Math.min(1, (now - t0) / dur)
    const v = from + (to - from) * (1 - Math.pow(1 - k, 3))
    ref.current = v
    set(v)
    if (k < 1) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
