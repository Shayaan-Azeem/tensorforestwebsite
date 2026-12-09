import Image from 'next/image'
import { SectionHead } from './primitives'
import { Film } from './film'

const PROTOTYPES = [
  {
    n: 'v1', img: '/drones/v1.png', title: 'Imagery and risk maps',
    body: 'Our first build. It pulled vegetation indices out of aerial photos to flag higher-risk patches of forest.',
    aside: 'Won 1st place at the WRO Toronto Regional (Future Innovators) and made nationals.',
  },
  {
    n: 'v2', img: '/drones/v2.png', title: 'Autonomy and onboard inference',
    body: 'We added autonomous flight and tried running models right on the drone to process bigger regions in real time.',
    aside: 'We crashed it during testing. Honestly humbling.',
  },
  {
    n: 'v3', img: '/drones/v3.png', title: 'LiDAR, NDVI, and surface models',
    body: 'Dropped the onboard inference and focused on clean data: a full-spectrum camera, a downward LiDAR, and flight logs for orthomosaics and canopy height. The one in the 3D view below.',
    aside: 'Survived December in Oakville and came back with 973 photos.',
  },
]

const MILESTONES = [
  ['1st place', 'WRO Toronto Regional (Future Innovators), advanced to nationals'],
  ['$5,000', 'Youth Climate Action Fund grant, Town of Oakville × Bloomberg Philanthropies'],
  ['~$10K', 'Total funding raised across the project, backed by Bloomberg Philanthropies'],
  ['Town of Oakville', 'Partnered with the town to test and map local parks and forest blocks'],
]

export function Story() {
  return (
    <section className="bg-paper">
      <div className="gutter py-24 md:py-32">
        <div className="shell">
          <Film />
          <div className="mt-14 grid gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]">
            <dl className="grid content-start gap-5 text-[14.5px]">
              <div><dt className="text-mute">Team</dt><dd className="mt-1 leading-relaxed">Arnnav Kudale<br />Shayaan Azeem<br />Rohanth Marem</dd></div>
              <div><dt className="text-mute">Based in</dt><dd className="mt-1">Oakville, Ontario</dd></div>
              <div><dt className="text-mute">Code</dt><dd className="mt-1"><a href="https://github.com/TensorForest" className="underline decoration-line underline-offset-4 hover:decoration-ink">Open source on GitHub</a></dd></div>
            </dl>
            <div>
              <p className="text-[clamp(24px,2.6vw,36px)] font-medium leading-[1.18] tracking-[-0.025em] text-ink">
                UNEP projects extreme wildfires rising 14% by 2030 and 50% by 2100. Satellites are too coarse or too stale, manual surveys are slow, and high-end wildfire drones cost $25,000 or more.
                <span className="text-mute"> We built an open-source drone to collect the data cheaply, then turned it into maps you can read without GIS training.</span>
              </p>
            </div>
          </div>

          <div className="mt-20">
            <SectionHead title="Three prototypes, one crash." />
            <div className="mt-10 grid gap-10 md:grid-cols-3 md:gap-6">
              {PROTOTYPES.map((p) => (
                <article key={p.n}>
                  <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-paper-2">
                    <Image src={p.img} alt={`TensorForest drone prototype ${p.n}`} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover" />
                  </div>
                  <div className="pt-4">
                    <h3 className="text-[18px] font-medium tracking-tight"><span className="text-mute">{p.n}</span> {p.title}</h3>
                    <p className="mt-2 text-[14.5px] leading-relaxed text-ink-2">{p.body}</p>
                    <p className="mt-3 text-[13.5px] italic text-mute">{p.aside}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="mt-20 grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {MILESTONES.map(([a, b]) => (
              <div key={a} className="border-t border-line pt-3">
                <div className="text-[22px] font-medium tracking-tight">{a}</div>
                <div className="mt-1.5 text-[13.5px] leading-snug text-mute">{b}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
