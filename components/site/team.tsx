import Image from 'next/image'

const SUPPORTERS: [string, string][] = [
  ['/logos/logo.svg', 'Bloomberg Philanthropies'],
  ['/logos/entrepreneurs-first.png', 'Entrepreneurs First'],
  ['/logos/rhf-ingenious.png', 'Ingenious+ (Rideau Hall Foundation)'],
  ['/logos/logo-with-wordmark.webp', 'World Robot Olympiad'],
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
            and Arnnav Kudale. If you manage land, have a dataset, or want to talk drones, email{' '}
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

          <footer className="mt-20 flex flex-wrap items-center justify-between gap-3 border-t border-night-line pt-6 text-[13px] text-night-mute">
            <span>© {new Date().getFullYear()} TensorForest</span>
            <a
              href="https://github.com/TensorForest"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 transition-colors hover:text-night-ink"
              aria-label="TensorForest on GitHub"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
              </svg>
              <span>GitHub</span>
            </a>
          </footer>
        </div>
      </div>
    </section>
  )
}
