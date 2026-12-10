import Link from 'next/link'
import { ARTICLES } from '@/lib/articles'

export const metadata = {
  title: 'Writing | TensorForest',
  description: 'Four part technical writeup covering our drone hardware, the December 2024 Oakville LiDAR and NDVI survey, the fire spread model, and Terraformer peatland carbon predictions.',
  openGraph: {
    title: 'Writing | TensorForest',
    description: 'Four part technical writeup covering our drone hardware, the December 2024 Oakville LiDAR and NDVI survey, the fire spread model, and Terraformer peatland carbon predictions.',
    images: ['/writing/placed.jpg'],
  },
}

export default function Writing() {
  return (
    <main className="min-h-screen bg-white text-ink">
      <div className="mx-auto max-w-[704px] px-4 pb-32 pt-8 md:pt-10">
        <Link href="/" className="flex items-center gap-2 text-[14.5px] text-mute hover:text-ink"><span aria-hidden>←</span> Back</Link>
        <h1 className="mt-16 text-center text-[clamp(34px,5vw,44px)] font-medium tracking-[-0.035em] md:mt-20">Writing</h1>
        <p className="mt-3 text-center text-[15px] text-mute">Field notes on the drone, the Oakville survey, the fire model, and the carbon dataset.</p>
        <ul className="mt-14 border-t border-line">
          {ARTICLES.map((a) => (
            <li key={a.slug} className="border-b border-line">
              <Link href={`/writing/${a.slug}`} className="group grid gap-4 py-6 sm:grid-cols-[36px_minmax(0,1fr)_140px] sm:items-center">
                <span className="font-mono text-[13px] text-mute">{a.num}</span>
                <div>
                  <h2 className="text-[20px] font-medium tracking-[-0.015em] group-hover:underline group-hover:underline-offset-4">{a.title}</h2>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-mute">{a.blurb}</p>
                  <p className="mt-2 font-mono text-[12px] text-mute">{a.stat}</p>
                </div>
                <div className="hidden aspect-[4/3] overflow-hidden bg-paper sm:block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={a.img} alt="" className="size-full object-cover" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}
