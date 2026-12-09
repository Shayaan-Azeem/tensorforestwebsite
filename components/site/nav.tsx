'use client'

import Image from 'next/image'
import { useEffect, useState } from 'react'

const LINKS = [
  ['Drone', '#drone'],
  ['Survey', '#survey'],
  ['Fire', '#fire'],
  ['Carbon', '#carbon'],
  ['Writing', '/writing'],
  ['Team', '#team'],
]

export function Nav() {
  const [solid, setSolid] = useState(false)
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 40)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${solid ? 'border-b border-night-line bg-night' : 'bg-transparent'}`}
    >
      <nav className="gutter flex h-14 items-center justify-between text-night-ink">
        <a href="#top" className="flex items-center gap-2.5" aria-label="TensorForest home">
          <Image src="/images/tensorforest-logo.png" alt="" width={28} height={28} className="invert" priority />
          <span className="text-[15px] font-medium tracking-tight">TensorForest</span>
        </a>
        <div className="flex items-center gap-1 text-[13.5px]">
          {LINKS.map(([l, h]) => (
            <a key={h} href={h} className="hidden rounded-full px-3 py-1.5 text-night-mute transition-colors hover:text-night-ink sm:block">
              {l}
            </a>
          ))}
          <a
            href="mailto:tensorforest.team@gmail.com"
            className="ml-2 rounded-full bg-night-ink px-3.5 py-1.5 font-medium text-night transition-opacity hover:opacity-85"
          >
            Get in touch
          </a>
        </div>
      </nav>
    </header>
  )
}
