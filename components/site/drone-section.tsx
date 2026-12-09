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
          <SectionHead dark title={<>Prototype 3, piece by piece.</>}>
            After crashing v2, we stopped trying to run models in the air and just built a solid data collector. It’s a prebuilt carbon quad with a downward LiDAR, a full-spectrum GoPro, a GPS mast, and a Raspberry Pi logging everything against ArduPilot. Click any part to see what it does.
                      <a href="/writing/drone" className="mt-4 block w-fit text-night-ink underline decoration-1 underline-offset-4 hover:opacity-75">Read how the drone works <span aria-hidden>→</span></a>
          </SectionHead>
        </div>
      </div>

      <div ref={nearRef} className="gutter pb-24 pt-10 md:pb-32">
        <div className="shell grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div ref={viewRef} className="canvas-host relative h-[min(72vh,680px)] min-h-[420px] overflow-hidden rounded-2xl bg-night-2">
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
            <div className="pointer-events-none absolute right-4 top-4 hidden text-[13px] text-night-mute sm:block">Drag to rotate</div>
            <div className="on-night absolute inset-x-4 bottom-4 flex flex-wrap items-center gap-3">
              <div className="seg">
                <button aria-pressed={amount < 0.5} onClick={() => { setTouched(true); animateTo(explode, setAmount, 0) }}>Assembled</button>
                <button aria-pressed={amount >= 0.5} onClick={() => { setTouched(true); animateTo(explode, setAmount, 1) }}>Exploded</button>
              </div>
              <input
                type="range" min={0} max={100} value={Math.round(amount * 100)} aria-label="Explode the drone model"
                onChange={(e) => { setTouched(true); explode.current = +e.target.value / 100; setAmount(+e.target.value / 100) }}
                className="h-1 w-40 cursor-pointer accent-[#5ad1ff]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="min-h-[170px]">
              <h3 className="text-[22px] font-medium tracking-tight">{sel.name}</h3>
              <p className="mt-1 text-[14px] text-night-mute">{sel.role}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-night-mute">{sel.detail}</p>
            </div>
            <ol className="grid grid-cols-1 border-t border-night-line sm:grid-cols-2 sm:gap-x-6 lg:grid-cols-1">
              {PARTS.map((p, i) => (
                <li key={p.key}>
                  <button
                    onClick={() => setPicked(picked === p.key ? null : p.key)}
                    onMouseEnter={() => setHover(p.key)}
                    onMouseLeave={() => setHover(null)}
                    className={`flex w-full items-center gap-3 border-b border-night-line py-2.5 text-left text-[14.5px] transition-colors ${active === p.key ? 'text-laser' : 'text-night-ink hover:text-white'}`}
                  >
                    <span className="tnum w-5 text-night-mute">{i + 1}</span>
                    <span className="flex-1">{p.name}</span>
                  </button>
                </li>
              ))}
            </ol>
            <Caption dark>
              Modelled from photos of the flying airframe, so proportions are approximate, not CAD. All numbers come from the December 11, 2024 flight log.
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
