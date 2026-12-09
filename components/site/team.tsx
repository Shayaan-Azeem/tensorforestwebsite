import Image from 'next/image'

const SUPPORTERS: [string, string][] = [
  ['/logos/entrepreneurs-first.png', 'Entrepreneurs First'],
  ['/logos/rhf-ingenious.png', 'Ingenious+ (Rideau Hall Foundation)'],
  ['/logos/logo-with-wordmark.webp', 'World Robot Olympiad'],
  ['/logos/logo.svg', 'Supporter'],
  ['/logos/Screen Shot 2021-06-21 at 2.28.27 PM.png', 'Town of Oakville'],
]

export function Team() {
  return (
    <section id="team" className="bg-night text-night-ink">
      <div className="gutter py-16 md:py-20">
        <div className="shell">
          <p className="max-w-[60ch] text-[17px] leading-relaxed text-night-mute">
            TensorForest is{' '}
            <a href="https://shayaanazeem.com" target="_blank" rel="noopener noreferrer" className="text-night-ink underline decoration-night-line underline-offset-4 hover:decoration-night-ink">Shayaan Azeem</a>,{' '}
            <a href="https://rohanth.com" target="_blank" rel="noopener noreferrer" className="text-night-ink underline decoration-night-line underline-offset-4 hover:decoration-night-ink">Rohanth Marem</a>{' '}
            and Arnnav Kudale, from Oakville, Ontario. If you manage land, have a dataset, or want to talk drones, email{' '}
            <a href="mailto:tensorforest.team@gmail.com" className="text-night-ink underline underline-offset-4 hover:opacity-80">tensorforest.team@gmail.com</a>.
          </p>

          <div className="mt-12 border-t border-night-line pt-8">
            <p className="text-[13.5px] text-night-mute">Supported by</p>
            <div className="mt-6 flex flex-wrap items-center gap-x-10 gap-y-6">
              {SUPPORTERS.map(([src, alt]) => (
                <Image
                  key={src}
                  src={src}
                  alt={alt}
                  width={140}
                  height={40}
                  className="h-7 w-auto object-contain brightness-0 invert opacity-70 transition-opacity hover:opacity-100 md:h-8"
                />
              ))}
            </div>
          </div>

          <footer className="mt-20 text-[13px] flex flex-wrap justify-between gap-3 border-t border-night-line pt-6 text-night-mute">
            <span>© {new Date().getFullYear()} TensorForest · Oakville, Ontario</span>
            <a href="https://github.com/TensorForest" className="hover:text-night-ink">GitHub ↗</a>
          </footer>
        </div>
      </div>
    </section>
  )
}
