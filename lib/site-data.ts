'use client'

import { useEffect, useRef, useState } from 'react'

export type Survey = {
  bounds: [number, number, number, number]
  origin: [number, number]
  date: string
  floor: number
  flights: string[]
  /** e, n, agl, relief, flightIdx, session */
  log: [number, number, number, number | null, number, number][]
  /** id, e, n, agl, relief, ndvi, flightIdx, file, clock */
  photos: [number, number, number, number, number | null, number, number, string, string][]
  ledger: {
    photosTotal: number
    photoStatus: Record<string, number>
    logRows: number
    logStatus: Record<string, number>
    clockOffsetS: number
    gpsDisagreementM: number
  }
  featured: number[]
  ramp: [number, string][]
  sheets: { cols: number; rows: number; w: number; h: number }
  stats: { paired: number; forestNdvi: number; fieldNdvi: number; maxRelief: number; aboveFloor: number; rawR: number; rawN: number }
}

export type Run = { key: string; label: string; d30: number; d100: number; tile: number; spearman: number; params?: number; minutes?: number }

export type Carbon = {
  /** lon, lat, d30, d100, predicted d100 (out-of-fold), fold */
  sites: [number, number, number | null, number | null, number | null, number | null][]
  summary: { sites: number; land_pixels: number; folds: number; blocks: number }
  deepShare: number
  medianRatio: number
  runs: Run[]
  importance: [string, number][]
  curve: number[]
  samples: { row: number; id: string; t_d30: number; p_d30: number; t_d100: number; p_d100: number; lat: number; lon: number }[]
  atlas: { columns: number; tile: number; scale: { d30: number; d100: number } }
}

const cache = new Map<string, Promise<unknown>>()
export function loadJSON<T>(url: string): Promise<T> {
  if (!cache.has(url)) cache.set(url, fetch(url).then((r) => r.json()))
  return cache.get(url) as Promise<T>
}

export function useJSON<T>(url: string): T | null {
  const [data, setData] = useState<T | null>(null)
  useEffect(() => {
    if (!url) return
    let live = true
    loadJSON<T>(url).then((d) => live && setData(d))
    return () => { live = false }
  }, [url])
  return data
}

/** true once the element has scrolled near the viewport (stays true) */
export function useNearView<T extends Element>(margin = '300px') {
  const ref = useRef<T | null>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || near) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [near, margin])
  return [ref, near] as const
}

/** live visibility, for pausing render loops off-screen */
export function useInView<T extends Element>(margin = '0px') {
  const ref = useRef<T | null>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [margin])
  return [ref, inView] as const
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** sand → peat ramp used for soil carbon, light to dark */
export const PEAT = ['#f7eed8', '#e6c98f', '#c99550', '#97602c', '#5c3416', '#26140a']
/** NDVI ramp from the survey export */
export const NDVI_RAMP: [number, string][] = [
  [0, '#2a1d14'], [0.25, '#5b4325'], [0.5, '#8a7a33'], [0.75, '#7fbf4a'], [1, '#c7f28b'],
]

export function lerpRamp(stops: string[] | [number, string][], t: number): [number, number, number] {
  const s: [number, string][] = typeof stops[0] === 'string'
    ? (stops as string[]).map((c, i, a) => [i / (a.length - 1), c])
    : (stops as [number, string][])
  t = Math.max(0, Math.min(1, t))
  for (let i = 1; i < s.length; i++) {
    if (t <= s[i][0]) {
      const k = (t - s[i - 1][0]) / (s[i][0] - s[i - 1][0] || 1)
      const a = parseInt(s[i - 1][1].slice(1), 16), b = parseInt(s[i][1].slice(1), 16)
      const ch = (sh: number) => Math.round(((a >> sh) & 255) + (((b >> sh) & 255) - ((a >> sh) & 255)) * k)
      return [ch(16), ch(8), ch(0)]
    }
  }
  const z = parseInt(s[s.length - 1][1].slice(1), 16)
  return [(z >> 16) & 255, (z >> 8) & 255, z & 255]
}
export const rgb = (c: [number, number, number]) => `rgb(${c[0]},${c[1]},${c[2]})`
