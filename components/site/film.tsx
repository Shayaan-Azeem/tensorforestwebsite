'use client'

import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '@/lib/site-data'

// 17 s cut made from the survey data (rendered by scripts/render-film.js from /film).
// Plays muted while on screen, pauses when scrolled away.
export function Film() {
  const v = useRef<HTMLVideoElement>(null)
  const [still, setStill] = useState(false)

  useEffect(() => {
    const el = v.current
    if (!el) return
    if (prefersReducedMotion()) { setStill(true); return }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) el.play().catch(() => setStill(true))
      else el.pause()
    }, { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div className="overflow-hidden rounded-2xl bg-night">
      <video
        ref={v}
        className="block aspect-video w-full"
        poster="/film/poster.jpg"
        muted
        loop
        playsInline
        preload="metadata"
        controls={still}
        aria-label="Short clip built from our December 2024 Oakville survey: aerial frames converted to NDVI and placed by GPS, an exploded view of prototype 3, and an illustrative fire-spread simulation running on the mapped fuel."
      >
        <source src="/film/tensorforest.mp4" type="video/mp4" />
        <source src="/film/tensorforest.webm" type="video/webm" />
      </video>
    </div>
  )
}
