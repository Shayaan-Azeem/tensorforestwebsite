import Image from 'next/image'

const TEAM = ['Arnnav Kudale', 'Shayaan Azeem', 'Rohanth Marem']
const SUPPORTERS: [string, string][] = [
  ['/logos/Entrepreneurs_First_Logo.png', 'Entrepreneurs First'],
  ['/logos/RHF-ingenious-en-colour.png', 'RHF Ingenious'],
  ['/logos/logo-with-wordmark.webp', 'Supporter'],
  ['/logos/logo.svg', 'Supporter'],
  ['/logos/Screen Shot 2021-06-21 at 2.28.27 PM.png', 'Partner'],
]

export function Team() {
  return (
    <section id="team" className="bg-night text-night-ink">
      <div className="gutter py-24 md:py-32">
        <div className="shell">
          <div className="label flex items-center gap-3 text-night-mute">
            <span className="text-night-ink">FIG. 05</span><span className="h-px w-8 bg-night-line" /><span>Team</span>
          </div>
          <h2 className="mt-6 max-w-[16ch] text-[clamp(40px,7vw,104px)] font-medium leading-[0.92] tracking-[-0.05em]">
            Want to fly with us?
          </h2>
          <div className="mt-10 grid gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-end">
            <div>
              <p className="max-w-[48ch] text-[17px] leading-relaxed text-night-mute">
                We&apos;re looking for land managers to survey with, people to build with, and support to scale up. If you have a forest, a dataset or an idea, we
                want to hear it.
              </p>
              <a href="mailto:tensorforest.team@gmail.com" className="mt-6 inline-flex items-center gap-2 rounded-full bg-night-ink px-5 py-3 text-[15px] font-medium text-night transition-opacity hover:opacity-85">
                tensorforest.team@gmail.com <span aria-hidden>→</span>
              </a>
            </div>
            <ul className="grid gap-px overflow-hidden rounded-2xl border border-night-line bg-night-line">
              {TEAM.map((n) => (
                <li key={n} className="flex items-center justify-between bg-night-2 px-5 py-3.5 text-[15px]">
                  {n}<span className="label text-night-mute">Founder</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-20 border-t border-night-line pt-8">
            <p className="label text-night-mute">Supported by</p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {SUPPORTERS.map(([src, alt]) => (
                <div key={src} className="grid h-14 place-items-center rounded-xl bg-night-ink/90 px-5 transition-colors hover:bg-white">
                  <Image src={src} alt={alt} width={96} height={48} className="h-8 w-auto object-contain grayscale" />
                </div>
              ))}
            </div>
          </div>

          <footer className="label mt-20 flex flex-wrap justify-between gap-3 border-t border-night-line pt-6 text-night-mute">
            <span>© {new Date().getFullYear()} TensorForest · Oakville, Ontario</span>
            <a href="https://github.com/TensorForest" className="hover:text-night-ink">GitHub ↗</a>
          </footer>
        </div>
      </div>
    </section>
  )
}
