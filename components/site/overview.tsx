import Link from 'next/link'
import { ARTICLES } from '@/lib/articles'
import { ResolutionGraphic } from '@/components/site/resolution-graphic'

const SUMMARY_NUMBERS: [string, string][] = [
  ['3', 'Drone prototypes built and field tested'],
  ['489', 'Aerial frames kept from 973 Oakville shots'],
  ['3.7M', '3D surface points rebuilt in OpenDroneMap'],
  ['2,791', 'Canadian peatland sites modelled (0.62 pixel R²)'],
]

export function Overview() {
  return (
    <section id="overview" className="bg-white text-ink">
      <div className="gutter py-20 md:py-28">
        <div className="shell">
          <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:gap-12">
            <div>
              <p className="font-mono text-[12px] uppercase tracking-[0.12em] text-mute">Project overview</p>
              <h2 className="mt-3 text-[clamp(28px,3.6vw,44px)] font-medium leading-[1.06] tracking-[-0.03em] text-balance">
                What we built and what we found.
              </h2>
            </div>
            <div className="space-y-4 text-[16.5px] leading-[1.65] text-ink-2">
              <p>
                Commercial wildfire mapping drones cost $25,000 or more, while public satellites only see tens of metres per pixel. Over three hardware iterations in Oakville, Ontario, we built a low cost open source drone carrying a full spectrum GoPro and a downward single point LiDAR to measure vegetation health and canopy structure.
              </p>
              <p>
                To test the full pipeline end to end, we flew five survey missions over an Oakville forest and adjacent field in December 2024, rebuilt 3D site surfaces in OpenDroneMap, fed the mapped fuel boundary into an illustrative fire spread model, and trained Terraformer to estimate underground peatland carbon across Canada.
              </p>
            </div>
          </div>

          <dl className="mt-14 grid grid-cols-2 gap-x-6 gap-y-8 border-t border-line pt-8 md:grid-cols-4">
            {SUMMARY_NUMBERS.map(([value, label]) => (
              <div key={label}>
                <dt className="tnum text-[clamp(28px,3vw,36px)] font-medium leading-none tracking-[-0.03em] text-ink">
                  {value}
                </dt>
                <dd className="mt-2.5 text-[13.5px] leading-snug text-mute">{label}</dd>
              </div>
            ))}
          </dl>

          <ResolutionGraphic />

          <div id="findings" className="mt-20">
            <div className="flex flex-wrap items-baseline justify-between gap-4 pb-5">
              <div>
                <p className="font-mono text-[12px] uppercase tracking-[0.12em] text-mute">Field notes & findings</p>
                <h3 className="mt-2 text-[24px] font-medium tracking-[-0.02em]">Four part technical writeup</h3>
              </div>
              <Link href="/writing" className="text-[14px] text-mute underline underline-offset-4 hover:text-ink">
                View all writing
              </Link>
            </div>

            <ul className="border-t border-line">
              {ARTICLES.map((article) => (
                <li key={article.slug} className="border-b border-line">
                  <Link
                    href={`/writing/${article.slug}`}
                    className="group grid gap-5 py-7 sm:grid-cols-[48px_minmax(0,1fr)_168px] sm:items-center"
                  >
                    <span className="font-mono text-[13px] text-mute">{article.num}</span>
                    <div>
                      <h4 className="text-[20px] font-medium tracking-[-0.015em] text-ink group-hover:underline group-hover:underline-offset-4">
                        {article.title}
                      </h4>
                      <p className="mt-1.5 max-w-[60ch] text-[15px] leading-relaxed text-ink-2">{article.blurb}</p>
                      <p className="mt-2.5 font-mono text-[12.5px] text-mute">{article.stat}</p>
                    </div>
                    <div className="hidden aspect-[4/3] overflow-hidden bg-paper sm:block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={article.img} alt="" loading="lazy" className="size-full object-cover" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
