// Illustrative resolution comparison modeled on oblique forest canopy imagery:
// one 30 x 30 m Landsat pixel subdivided into 400 (20 x 20) cells of 1.5 x 1.5 m
// from our Oakville fuel grid.

type Pt = [number, number]

const L: Pt = [165, 340]
const T: Pt = [685, 195]
const R: Pt = [1035, 395]
const B: Pt = [515, 605]

function quadPt(u: number, v: number): Pt {
  const x = (1 - u) * (1 - v) * L[0] + u * (1 - v) * T[0] + u * v * R[0] + (1 - u) * v * B[0]
  const y = (1 - u) * (1 - v) * L[1] + u * (1 - v) * T[1] + u * v * R[1] + (1 - u) * v * B[1]
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10]
}

const STEPS = 20
const U_LINES = Array.from({ length: STEPS - 1 }, (_, i) => {
  const u = (i + 1) / STEPS
  return [quadPt(u, 0), quadPt(u, 1)] as const
})
const V_LINES = Array.from({ length: STEPS - 1 }, (_, i) => {
  const v = (i + 1) / STEPS
  return [quadPt(0, v), quadPt(1, v)] as const
})

// Single highlighted 1.5 x 1.5 m cell near upper center of the 30 x 30 m Landsat pixel
const CELL_U = 10
const CELL_V = 2
const CELL_PTS = [
  quadPt(CELL_U / STEPS, CELL_V / STEPS),
  quadPt((CELL_U + 1) / STEPS, CELL_V / STEPS),
  quadPt((CELL_U + 1) / STEPS, (CELL_V + 1) / STEPS),
  quadPt(CELL_U / STEPS, (CELL_V + 1) / STEPS),
]
const CELL_POLY = CELL_PTS.map(([x, y]) => `${x},${y}`).join(' ')
const CELL_TOP = quadPt((CELL_U + 0.5) / STEPS, CELL_V / STEPS)
const OUTER_TARGET = quadPt(1, 0.22)
const OUTER_POLY = [L, T, R, B].map(([x, y]) => `${x},${y}`).join(' ')

export function ResolutionGraphic() {
  return (
    <figure className="mt-16">
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-night">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/forest-canopy.jpg"
          alt="Oblique aerial forest canopy showing a 30 m Landsat pixel subdivided into 400 cells of 1.5 m"
          className="size-full object-cover brightness-[0.82] contrast-[1.06]"
        />

        {/* Subtle dark edge scrims for crisp white typography */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(125deg, rgba(9,11,9,0.72) 0%, rgba(9,11,9,0.18) 38%, rgba(9,11,9,0.08) 62%, rgba(9,11,9,0.68) 100%)',
          }}
        />

        {/* Perspective 20x20 grid + leader lines */}
        <svg
          viewBox="0 0 1200 675"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 size-full"
          aria-hidden
        >
          {/* Inner 20x20 grid lines */}
          <g stroke="rgba(255,255,255,0.42)" strokeWidth="1">
            {U_LINES.map(([a, b], i) => (
              <line key={`u-${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
            ))}
            {V_LINES.map(([a, b], i) => (
              <line key={`v-${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
            ))}
          </g>

          {/* Outer 30 x 30 m Landsat pixel perimeter */}
          <polygon points={OUTER_POLY} fill="rgba(9,11,9,0.12)" stroke="#ffffff" strokeWidth="2.5" />

          {/* Single 1.5 x 1.5 m TensorForest cell */}
          <polygon points={CELL_POLY} fill="#d93829" stroke="#ffffff" strokeWidth="2.2" />

          {/* Leader lines on desktop, placed cleanly between headings and body text */}
          <g className="hidden md:block" stroke="#ffffff" strokeWidth="2" fill="none">
            <polyline points={`48,104 345,104 ${CELL_TOP[0]},${CELL_TOP[1]}`} />
            <polyline points={`1152,104 892,104 ${OUTER_TARGET[0]},${OUTER_TARGET[1]}`} />
          </g>
        </svg>

        {/* Desktop floating callouts aligned to the SVG horizontal rule at y=104 (15.4%) */}
        <div className="pointer-events-none absolute inset-0 hidden md:block">
          <p className="absolute left-[4%] top-[6%] text-[clamp(26px,3vw,42px)] font-semibold leading-none tracking-[-0.03em] text-white drop-shadow-[0_1px_8px_rgba(0,0,0,0.45)]">
            TensorForest
          </p>
          <p className="absolute left-[4%] top-[18.5%] max-w-[290px] text-[clamp(13px,1.2vw,16px)] leading-[1.45] text-white/95 drop-shadow-[0_1px_6px_rgba(0,0,0,0.65)]">
            Maps canopy and fuel at <span className="font-semibold">1/400th</span> the area of a Landsat pixel, down to{' '}
            <span className="inline-block bg-[#d93829] px-1.5 py-0.5 font-mono text-[0.9em] font-medium text-white">
              1.5 × 1.5 m
            </span>{' '}
            fuel cells and centimetre scale aerial frames.
          </p>

          <p className="absolute right-[4%] top-[6.5%] w-[260px] text-[clamp(20px,2vw,28px)] font-semibold leading-none tracking-[-0.02em] text-white drop-shadow-[0_1px_8px_rgba(0,0,0,0.45)]">
            Public Satellites
          </p>
          <p className="absolute right-[4%] top-[18.5%] w-[260px] text-[clamp(13px,1.2vw,16px)] leading-[1.45] text-white/95 drop-shadow-[0_1px_6px_rgba(0,0,0,0.65)]">
            Landsat sees forests at{' '}
            <span className="inline-block bg-white px-1.5 py-0.5 font-mono text-[0.9em] font-medium text-night">
              30 × 30 m
            </span>{' '}
            per pixel, averaging dozens of trees into a single value.
          </p>
        </div>
      </div>

      {/* Compact mobile callouts below image so text never crowds the grid */}
      <div className="mt-4 grid gap-4 border-b border-line pb-4 sm:grid-cols-2 md:hidden">
        <div>
          <p className="text-[15px] font-medium text-ink">
            TensorForest{' '}
            <span className="ml-1 inline-block bg-[#d93829] px-1.5 py-0.5 font-mono text-[12px] text-white">
              1.5 × 1.5 m
            </span>
          </p>
          <p className="mt-1.5 text-[14px] leading-snug text-ink-2">
            1/400th the area of a Landsat pixel, with centimetre scale aerial imagery and downward LiDAR canopy height.
          </p>
        </div>
        <div>
          <p className="text-[15px] font-medium text-ink">
            Public Satellites{' '}
            <span className="ml-1 inline-block border border-line bg-paper px-1.5 py-0.5 font-mono text-[12px] text-ink">
              30 × 30 m
            </span>
          </p>
          <p className="mt-1.5 text-[14px] leading-snug text-ink-2">
            Landsat averages dozens of trees into a single pixel across a 900 m² patch of forest.
          </p>
        </div>
      </div>

      <figcaption className="mt-3 text-[13.5px] leading-snug text-mute">
        Illustrative scale comparison. One 30 m Landsat pixel holds 400 cells from our 1.5 m Oakville fuel grid, while Prototype 3 captures centimetre scale full spectrum frames and downward LiDAR height.
      </figcaption>
    </figure>
  )
}
