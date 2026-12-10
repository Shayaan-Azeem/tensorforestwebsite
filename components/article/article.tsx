'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type ReactNode } from 'react'

// Long-form project write-up, laid out like a personal project page:
// back link, centred title and date, a lead figure, Team / Overview, then prose with a
// sticky contents list on wide screens.

type Heading = { id: string; text: string; level: 2 | 3 }

const slug = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

const AUTHOR_LINKS: Record<string, string> = {
  'Shayaan Azeem': 'https://shayaanazeem.com',
  'Rohanth Marem': 'https://rohanth.com',
}

export function Article({
  chapter, title, subtitle, lead, team, overview, findings, children, prev, next,
}: {
  chapter?: string
  title: string
  subtitle: string
  lead: ReactNode
  team: string[]
  overview: ReactNode
  findings?: [string, string][]
  children: ReactNode
  prev?: { href: string; title: string }
  next?: { href: string; title: string }
}) {
  const body = useRef<HTMLDivElement>(null)
  const [heads, setHeads] = useState<Heading[]>([])
  const [active, setActive] = useState('')

  useEffect(() => {
    const el = body.current
    if (!el) return
    const hs = [...el.querySelectorAll<HTMLHeadingElement>('h2[id], h3[id]')]
    setHeads(hs.map((h) => ({ id: h.id, text: h.textContent ?? '', level: h.tagName === 'H2' ? 2 : 3 })))
    const onScroll = () => {
      let cur = ''
      for (const h of hs) if (h.getBoundingClientRect().top < 140) cur = h.id
      setActive(cur)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
      <div className="min-h-screen bg-white text-ink">
        <nav className="fixed left-6 top-36 hidden w-[200px] xl:block" aria-label="Contents">
          <a href="#overview" className={`block py-1 text-[12.5px] leading-snug ${active === '' ? 'text-ink' : 'text-mute hover:text-ink'}`}>Overview</a>
          {heads.map((h) => (
            <a
              key={h.id}
              href={`#${h.id}`}
              className={`block py-1 text-[12.5px] leading-snug transition-colors ${h.level === 3 ? 'pl-3' : ''} ${active === h.id ? 'text-ink' : 'text-mute hover:text-ink'}`}
            >
              {h.text}
            </a>
          ))}
        </nav>

        <div className="mx-auto max-w-[704px] px-4 pb-32 pt-8 md:pt-10">
          <div className="flex items-center justify-between text-[14.5px] text-mute">
            <Link href="/" className="flex items-center gap-2 hover:text-ink"><span aria-hidden>←</span> Back</Link>
            <Link href="/writing" className="hover:text-ink">All writing</Link>
          </div>

          <header className="mt-16 text-center md:mt-20">
            {chapter && (
              <p className="mb-3 font-mono text-[12px] uppercase tracking-[0.12em] text-mute">{chapter}</p>
            )}
            <h1 className="text-[clamp(34px,5vw,44px)] font-medium leading-[1.05] tracking-[-0.035em] text-balance">{title}</h1>
            <p className="mt-3 text-[15px] text-mute">{subtitle}</p>
          </header>

          <div className="mt-10 overflow-hidden ">{lead}</div>

          <div id="overview" className="mt-10 grid scroll-mt-24 gap-6 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-10">
            <div>
              <h2 className="text-[14px] font-medium">Team</h2>
              <ul className="mt-3 space-y-1 text-[15px] text-mute">
                {team.map((n) => (
                  <li key={n}>
                    {AUTHOR_LINKS[n] ? (
                      <a
                        href={AUTHOR_LINKS[n]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline decoration-line underline-offset-4 transition-colors hover:text-ink hover:decoration-ink"
                      >
                        {n}
                      </a>
                    ) : (
                      n
                    )}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="text-[14px] font-medium">Overview</h2>
              <div className="mt-3 text-[15px] leading-relaxed text-mute">{overview}</div>
            </div>
          </div>

          {findings && findings.length > 0 && (
            <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-5 border-y border-line py-6 sm:grid-cols-4">
              {findings.map(([v, l]) => (
                <div key={l}>
                  <dt className="tnum text-[22px] font-medium leading-none tracking-[-0.025em] text-ink">{v}</dt>
                  <dd className="mt-2 text-[13px] leading-snug text-mute">{l}</dd>
                </div>
              ))}
            </dl>
          )}

          <div ref={body} className="article-body mt-12">{children}</div>

          {(prev || next) && (
            <nav aria-label="Article navigation" className="mt-20 grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
              <div>
                {prev && (
                  <Link href={prev.href} className="group block text-[15px] text-mute hover:text-ink">
                    <span className="block font-mono text-[12px] uppercase tracking-[0.08em]">Previous</span>
                    <span className="mt-1 block text-ink group-hover:underline group-hover:underline-offset-4">← {prev.title}</span>
                  </Link>
                )}
              </div>
              <div className="sm:text-right">
                {next ? (
                  <Link href={next.href} className="group block text-[15px] text-mute hover:text-ink">
                    <span className="block font-mono text-[12px] uppercase tracking-[0.08em]">Next</span>
                    <span className="mt-1 block text-ink group-hover:underline group-hover:underline-offset-4">{next.title} →</span>
                  </Link>
                ) : (
                  <Link href="/writing" className="group block text-[15px] text-mute hover:text-ink">
                    <span className="block font-mono text-[12px] uppercase tracking-[0.08em]">End of report</span>
                    <span className="mt-1 block text-ink group-hover:underline group-hover:underline-offset-4">Back to all writing →</span>
                  </Link>
                )}
              </div>
            </nav>
          )}
        </div>
      </div>
  )
}

export function H2({ children }: { children: string }) {
  return <h2 id={slug(children)} className="mt-16 scroll-mt-24 text-[26px] font-medium leading-tight tracking-[-0.02em]">{children}</h2>
}

export function H3({ children }: { children: string }) {
  return <h3 id={slug(children)} className="mt-10 scroll-mt-24 text-[19px] font-medium tracking-[-0.01em]">{children}</h3>
}

export function P({ children }: { children: ReactNode }) {
  return <p className="mt-5 text-[17.5px] leading-[1.6] text-ink-2">{children}</p>
}

// two short points side by side, for "we considered X, but…" moments
export function Pair({ a, b }: { a: ReactNode; b: ReactNode }) {
  return (
    <div className="mt-8 grid gap-6 sm:grid-cols-2 sm:gap-8">
      <p className="text-[18.5px] leading-[1.5] text-ink">{a}</p>
      <p className="text-[18.5px] leading-[1.5] text-ink">{b}</p>
    </div>
  )
}

export function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="mt-5 space-y-2 pl-5 text-[17.5px] leading-[1.6] text-ink-2 [list-style:disc]">
      {items.map((x, i) => <li key={i}>{x}</li>)}
    </ul>
  )
}

export function Numbers({ items }: { items: [string, string][] }) {
  return (
    <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-4">
      {items.map(([v, l]) => (
        <div key={l} className="border-t border-line pt-3">
          <dt className="tnum text-[28px] font-medium leading-none tracking-[-0.03em]">{v}</dt>
          <dd className="mt-2 text-[13.5px] leading-snug text-mute">{l}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Figure({ n, children, caption, wide = false }: { n: number; children: ReactNode; caption: ReactNode; wide?: boolean }) {
  return (
    <figure className={`mt-10 ${wide ? 'md:-mx-24' : ''}`}>
      <div className="overflow-hidden ">{children}</div>
      <figcaption className="mt-3 text-[13.5px] leading-snug text-mute">
        <span className="text-ink">Fig. {n}</span> {caption}
      </figcaption>
    </figure>
  )
}
