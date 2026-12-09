import Image from 'next/image'
import { SectionHead } from './primitives'

const PROTOTYPES = [
  {
    n: 'v1', img: '/drones/v1.png', title: 'Risk maps from imagery',
    body: 'Generated forest risk maps using feature extraction on aerial imagery and vegetation indices.',
    aside: 'We competed and won bronze at the World Robot Olympiad with this.',
  },
  {
    n: 'v2', img: '/drones/v2.png', title: 'Autonomy and onboard inference',
    body: 'Added autonomous flight and onboard inference, so we could process data in real time while covering bigger regions.',
    aside: 'We ended up crashing it during testing ;(',
  },
  {
    n: 'v3', img: '/drones/v3.png', title: 'LiDAR, NDVI and surface models',
    body: 'Builds detailed vegetation maps, digital surface models and orthomosaics. The drone in the model above.',
    aside: "Don't worry, we taught the drone to fly better.",
  },
]

const MILESTONES = [
  ['1st place', 'WRO Toronto Regional, Future Innovators; advanced to nationals'],
  ['Bronze', 'World Robot Olympiad'],
  ['$5,000', 'Youth Climate Action Fund grant, Town of Oakville × Bloomberg Philanthropies'],
  ['City partner', 'Mapping parks and forested land with the Town of Oakville'],
]

export function Story() {
  return (
    <section className="bg-paper">
      <div className="gutter py-24 md:py-32">
        <div className="shell">
          <div className="grid gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <p className="label text-mute"><span className="text-ink">00</span> · Hi! We&apos;re TensorForest</p>
            <div>
              <p className="text-[clamp(24px,2.6vw,36px)] font-medium leading-[1.18] tracking-[-0.025em] text-ink">
                Wildfires and forest loss are getting worse, and the people managing land rarely have good data on what&apos;s actually growing there.
                <span className="text-mute"> We&apos;ve spent the past year building AI drones that collect it: high-quality, real-world vegetation data, turned into maps you can
                use without GIS expertise. And it&apos;s open source.</span>
              </p>
            </div>
          </div>

          <div className="mt-20">
            <SectionHead fig="FIG. 00" kicker="Three prototypes" title="Built, flown, crashed, rebuilt." />
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {PROTOTYPES.map((p) => (
                <article key={p.n} className="group overflow-hidden rounded-2xl border border-line bg-white">
                  <div className="relative aspect-[4/3] overflow-hidden bg-paper-2">
                    <Image src={p.img} alt={`TensorForest prototype ${p.n}`} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
                    <span className="label absolute left-3 top-3 rounded-full bg-white/85 px-2 py-1 text-ink backdrop-blur">{p.n}</span>
                  </div>
                  <div className="p-5">
                    <h3 className="text-[18px] font-medium tracking-tight">{p.title}</h3>
                    <p className="mt-2 text-[14.5px] leading-relaxed text-ink-2">{p.body}</p>
                    <p className="mt-3 text-[13.5px] italic text-mute">{p.aside}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="mt-16 grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {MILESTONES.map(([a, b]) => (
              <div key={a} className="bg-paper p-5">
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
