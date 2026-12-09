'use client'

// Frame-by-frame render target for the site film. scripts/render-film.js loads this page,
// calls window.__seek(t) for every frame and screenshots the 1280×720 stage.
// Everything here is drawn from the survey data: real frames, the thumbnail sheets,
// the GPS-placed mosaic, the procedural drone and the fire model on the mapped fuel.

import { Canvas, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Drone } from '@/components/site/drone-model'
import type { Survey } from '@/lib/site-data'

const W = 1280, H = 720
const FILM_DURATION = 17

const SCENES = {
  frames: [0, 3.6],
  ndvi: [3.6, 6.0],
  wall: [6.0, 9.8],
  drone: [9.8, 12.9],
  fire: [12.9, 15.3],
  end: [15.3, 17],
} as const

const CAPTIONS: [number, number, string][] = [
  [0.3, 3.5, 'Oakville, Ontario. December 11, 2024.'],
  [3.8, 5.9, 'Shot in full spectrum, then converted to NDVI.'],
  [7.9, 9.7, '489 aerial frames, placed on the map by GPS.'],
  [10.1, 12.8, 'Prototype 3: a modified GoPro, a downward LiDAR, and a Pi.'],
  [13.2, 15.2, 'The mapped fuel feeds an illustrative fire-spread model.'],
]

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x) }
const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3)
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a))

function load(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image()
    im.onload = () => res(im)
    im.onerror = rej
    im.src = src
  })
}

type Assets = {
  survey: Survey
  frames: Record<string, HTMLImageElement>
  raw: HTMLImageElement[]
  ndvi: HTMLImageElement[]
  mosaicRaw: HTMLImageElement
  mosaicNdvi: HTMLImageElement
  fuel: { w: number; h: number; cls: Uint8Array }
}

// mosaic rectangle on the stage, shared by the wall landing and the fire scene
const MH = 640, MW = Math.round(MH * (1108 / 1074)), MX = (W - MW) / 2, MY = (H - MH) / 2

function cover(ctx: CanvasRenderingContext2D, im: HTMLImageElement, scale: number, ox: number, oy: number) {
  const s = Math.max(W / im.width, H / im.height) * scale
  const w = im.width * s, h = im.height * s
  ctx.drawImage(im, (W - w) / 2 + ox, (H - h) / 2 + oy, w, h)
}

function thumb(ctx: CanvasRenderingContext2D, sheets: HTMLImageElement[], id: number, x: number, y: number, w: number, h: number) {
  const sheet = sheets[Math.floor(id / 100)], k = id % 100
  ctx.drawImage(sheet, (k % 10) * 256, Math.floor(k / 10) * 192, 256, 192, x, y, w, h)
}

// deterministic fire model, same rules as the site section
const FUEL = { 1: { p: 0.58, burn: 4 }, 2: { p: 0.3, burn: 13 } } as const
function makeFire(f: Assets['fuel']) {
  let seed = 42
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const n = f.w * f.h
  let state = new Uint8Array(n)
  const life = new Uint8Array(n)
  const gx = Math.round(f.w * 0.6), gy = Math.round(f.h * 0.27)
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const i = (gy + dy) * f.w + gx + dx
    if (f.cls[i]) { state[i] = 1; life[i] = FUEL[f.cls[i] as 1 | 2].burn }
  }
  const wx = 0.0, wy = 1.0, sp = 0.55 // wind from the north
  const step = () => {
    const next = state.slice()
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const i = y * f.w + x
      if (state[i] !== 1) continue
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue
        const nx = x + dx, ny = y + dy
        if (nx < 0 || ny < 0 || nx >= f.w || ny >= f.h) continue
        const j = ny * f.w + nx
        if (state[j] !== 0 || !f.cls[j]) continue
        const along = (dx * wx + dy * wy) / Math.hypot(dx, dy)
        const p = FUEL[f.cls[j] as 1 | 2].p * (dx && dy ? 0.72 : 1) * Math.exp(2.4 * sp * along) * (0.55 + 0.45 * (1 - sp))
        if (rnd() < Math.min(0.97, p)) { next[j] = 1; life[j] = FUEL[f.cls[j] as 1 | 2].burn + Math.floor(rnd() * 3) }
      }
      if (--life[i] <= 0) next[i] = 2
    }
    state = next
  }
  return { step, get state() { return state } }
}

function DroneRig({ tRef }: { tRef: React.MutableRefObject<number> }) {
  const { advance, camera } = useThree()
  const explode = useRef(0)
  const turn = useRef<THREE.Group>(null)
  const clock = useRef(0)
  useEffect(() => {
    camera.position.set(5.6, 3.0, 6.4).setLength(8.4)
    camera.lookAt(0, 0.45, 0)
    ;(window as unknown as { __droneFrame: () => void }).__droneFrame = () => {
      const t = tRef.current
      const [a, b] = SCENES.drone
      const local = t - a
      explode.current = ease(span(local, 0.5, 2.0))
      if (turn.current) turn.current.rotation.y = -0.5 + local * 0.32
      clock.current += 1000 / 30
      advance(clock.current)
      void b
    }
  }, [advance, camera, tRef])
  return (
    <>
      <hemisphereLight args={['#dfe9ff', '#1a1f1a', 0.7]} />
      <directionalLight position={[4, 6, 3]} intensity={3} />
      <directionalLight position={[-3, 3, 5]} intensity={0.9} />
      <directionalLight position={[-5, 2, -4]} intensity={0.55} color="#9fdcff" />
      <directionalLight position={[0, -4, 2]} intensity={0.35} color="#a3e36a" />
      <group ref={turn} position={[0, -0.1, 0]}>
        <Drone explode={explode} active={null} onPick={() => {}} onHover={() => {}} showLabels={false} />
      </group>
    </>
  )
}

export default function FilmPage() {
  const cv = useRef<HTMLCanvasElement>(null)
  const [assets, setAssets] = useState<Assets | null>(null)
  const [caption, setCaption] = useState<{ text: string; o: number }>({ text: '', o: 0 })
  const [droneOn, setDroneOn] = useState(0)
  const tRef = useRef(0)
  const fire = useRef<ReturnType<typeof makeFire> | null>(null)
  const fireSteps = useRef(0)

  useEffect(() => {
    ;(async () => {
      const survey: Survey = await (await fetch('/data/survey.json')).json()
      const fj: { w: number; h: number; cls: string } = await (await fetch('/data/fuel.json')).json()
      const cls = new Uint8Array(fj.w * fj.h)
      for (let i = 0; i < cls.length; i++) cls[i] = fj.cls.charCodeAt(i) - 48
      const ids = ['219_raw', '220_raw', '221_raw', '253_raw', '253_ndvi']
      const [fr, raw, ndvi, mosaicRaw, mosaicNdvi] = await Promise.all([
        Promise.all(ids.map((k) => load(`/survey/frame_${k}.jpg`))),
        Promise.all([0, 1, 2, 3, 4].map((i) => load(`/survey/thumbs_raw_${i}.jpg`))),
        Promise.all([0, 1, 2, 3, 4].map((i) => load(`/survey/thumbs_ndvi_${i}.jpg`))),
        load('/survey/mosaic_raw.png'),
        load('/survey/mosaic_ndvi.png'),
        document.fonts.ready,
      ])
      const frames: Record<string, HTMLImageElement> = {}
      ids.forEach((k, i) => (frames[k] = fr[i]))
      setAssets({ survey, frames, raw, ndvi, mosaicRaw, mosaicNdvi, fuel: { w: fj.w, h: fj.h, cls } })
    })()
  }, [])

  useEffect(() => {
    if (!assets) return
    const ctx = cv.current!.getContext('2d')!
    const { survey } = assets
    const [e0, e1, n0, n1] = survey.bounds
    const photos = [...survey.photos].sort((a, b) => a[0] - b[0])
    const COLS = 31
    const TW = 256, TH = 192, GAP = 10
    const wallW = COLS * (TW + GAP), wallH = Math.ceil(photos.length / COLS) * (TH + GAP)
    const hero = photos.findIndex((p) => p[0] === 253)
    const heroPos = [(hero % COLS) * (TW + GAP) + TW / 2, Math.floor(hero / COLS) * (TH + GAP) + TH / 2]
    const fuelCanvas = document.createElement('canvas')
    fuelCanvas.width = assets.fuel.w; fuelCanvas.height = assets.fuel.h
    const fctx = fuelCanvas.getContext('2d')!
    const fimg = fctx.createImageData(assets.fuel.w, assets.fuel.h)

    const draw = (t: number) => {
      tRef.current = t
      ctx.globalAlpha = 1
      ctx.filter = 'none'
      ctx.fillStyle = '#090b09'
      ctx.fillRect(0, 0, W, H)

      // 1: three consecutive frames along the forest edge, hard cuts, slow push in
      if (t < SCENES.frames[1]) {
        const k = Math.min(2, Math.floor(t / 1.2))
        const local = (t - k * 1.2) / 1.2
        const im = assets.frames[['219_raw', '220_raw', '221_raw'][k]]
        cover(ctx, im, 1.12 - 0.07 * local, -18 * local, 10 * local)
        ctx.fillStyle = `rgba(9,11,9,${1 - span(t, 0, 0.5)})`
        ctx.fillRect(0, 0, W, H)
      }
      // 2: one frame, full spectrum to NDVI
      else if (t < SCENES.ndvi[1]) {
        const local = t - SCENES.ndvi[0]
        const s = 1.06 - 0.06 * ease(local / 2.4)
        cover(ctx, assets.frames['253_raw'], s, 0, 0)
        const x = W * ease(span(local, 0.6, 1.9))
        if (x > 0) {
          ctx.save(); ctx.beginPath(); ctx.rect(0, 0, x, H); ctx.clip()
          cover(ctx, assets.frames['253_ndvi'], s, 0, 0)
          ctx.restore()
          if (x < W) { ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(x - 1, 0, 2, H) }
        }
      }
      // 3: pull back from that frame to every frame, then each flies to where it was shot
      else if (t < SCENES.wall[1]) {
        const local = t - SCENES.wall[0]
        const zoomP = easeOut(span(local, 0, 1.9))
        const z0 = Math.max(W / TW, H / TH) * 1.0, z1 = Math.min(W / wallW, H / wallH) * 0.94
        const z = Math.exp(Math.log(z0) + (Math.log(z1) - Math.log(z0)) * zoomP)
        const cx = heroPos[0] + (wallW / 2 - heroPos[0]) * zoomP
        const cy = heroPos[1] + (wallH / 2 - heroPos[1]) * zoomP
        const fly = span(local, 1.9, 3.4)
        const mos = ease(span(local, 3.0, 3.6))
        if (mos > 0) { ctx.globalAlpha = mos; ctx.drawImage(assets.mosaicNdvi, MX, MY, MW, MH); ctx.globalAlpha = 1 }
        const footW = MW * 0.085, footH = footW * 0.75
        photos.forEach((p, i) => {
          const wx = (i % COLS) * (TW + GAP), wy = Math.floor(i / COLS) * (TH + GAP)
          let x = (wx - cx) * z + W / 2, y = (wy - cy) * z + H / 2, w = TW * z, h = TH * z
          if (fly > 0) {
            const f = ease(clamp((fly - (i / photos.length) * 0.35) / 0.65))
            const mx = MX + ((p[1] - e0) / (e1 - e0)) * MW - footW / 2
            const my = MY + ((n1 - p[2]) / (n1 - n0)) * MH - footH / 2
            x += (mx - x) * f; y += (my - y) * f; w += (footW - w) * f; h += (footH - h) * f
          }
          if (x > W || y > H || x + w < 0 || y + h < 0) return
          ctx.globalAlpha = 1 - mos * 0.9
          if (i === hero && w > 600) ctx.drawImage(assets.frames['253_ndvi'], x, y, w, h)
          else thumb(ctx, assets.ndvi, p[0], x, y, w, h)
        })
        ctx.globalAlpha = 1
        const out = span(local, 3.5, 3.8)
        ctx.fillStyle = `rgba(9,11,9,${out})`
        ctx.fillRect(0, 0, W, H)
      }
      // 4: drone (rendered by the WebGL layer above this canvas)
      else if (t < SCENES.drone[1]) {
        const g = ctx.createRadialGradient(W / 2, H * 0.62, 40, W / 2, H * 0.62, 620)
        g.addColorStop(0, '#151a15'); g.addColorStop(1, '#090b09')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, W, H)
      }
      // 5: fire on the mapped fuel, over the greyed mosaic
      else if (t < SCENES.fire[1]) {
        const local = t - SCENES.fire[0]
        if (!fire.current) { fire.current = makeFire(assets.fuel); fireSteps.current = 0 }
        const want = Math.floor(local * 30)
        while (fireSteps.current < want) { fire.current.step(); fireSteps.current++ }
        ctx.globalAlpha = ease(span(local, 0, 0.4))
        ctx.filter = 'grayscale(1) brightness(.7) contrast(1.1)'
        ctx.drawImage(assets.mosaicRaw, MX, MY, MW, MH)
        ctx.filter = 'none'
        const d = fimg.data, st = fire.current.state, cls = assets.fuel.cls
        for (let i = 0; i < st.length; i++) {
          const o = i * 4
          if (st[i] === 1) { d[o] = 255; d[o + 1] = 120; d[o + 2] = 40; d[o + 3] = 255 }
          else if (st[i] === 2) { d[o] = 20; d[o + 1] = 16; d[o + 2] = 14; d[o + 3] = 210 }
          else if (cls[i] === 1) { d[o] = 227; d[o + 1] = 194; d[o + 2] = 90; d[o + 3] = 45 }
          else if (cls[i] === 2) { d[o] = 47; d[o + 1] = 138; d[o + 2] = 76; d[o + 3] = 70 }
          else d[o + 3] = 0
        }
        fctx.putImageData(fimg, 0, 0)
        ctx.imageSmoothingEnabled = false
        ctx.drawImage(fuelCanvas, MX, MY, MW, MH)
        ctx.imageSmoothingEnabled = true
        ctx.globalAlpha = 1
        ctx.fillStyle = `rgba(9,11,9,${span(local, 2.1, 2.4)})`
        ctx.fillRect(0, 0, W, H)
      }
      // 6: end card over a dim wall of every frame
      else {
        const local = t - SCENES.end[0]
        const a = ease(span(local, 0, 0.6)) * 0.22
        ctx.globalAlpha = a
        const cols = 24, tw = W / cols, th = tw * 0.75
        photos.forEach((p, i) => {
          const x = (i % cols) * tw, y = Math.floor(i / cols) * th - (local * 14)
          if (y < H) thumb(ctx, assets.ndvi, p[0], x, y, tw - 2, th - 2)
        })
        ctx.globalAlpha = 1
        const g = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 700)
        g.addColorStop(0, 'rgba(9,11,9,.9)'); g.addColorStop(1, 'rgba(9,11,9,.55)')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, W, H)
      }

      const inDrone = t >= SCENES.drone[0] && t < SCENES.drone[1]
      const dl = t - SCENES.drone[0]
      setDroneOn(inDrone ? ease(span(dl, 0, 0.4)) * (1 - ease(span(dl, 2.8, 3.1))) : 0)

      const c = CAPTIONS.find(([a, b]) => t >= a && t < b)
      setCaption(c ? { text: c[2], o: ease(span(t, c[0], c[0] + 0.35)) * (1 - ease(span(t, c[1] - 0.3, c[1]))) } : { text: '', o: 0 })
      return inDrone
    }

    const w = window as unknown as { __seek: (t: number) => Promise<void>; __ready: boolean; __duration: number; __droneFrame?: () => void }
    w.__duration = FILM_DURATION
    w.__seek = async (t: number) => {
      const inDrone = draw(t)
      if (inDrone) w.__droneFrame?.()
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    }
    w.__ready = true

    // live preview when opened in a browser without the render script
    if (!new URLSearchParams(location.search).has('render')) {
      let raf = 0
      const t0 = performance.now()
      const loop = () => {
        const t = ((performance.now() - t0) / 1000) % FILM_DURATION
        if (t < 0.05) { fire.current = null }
        if (draw(t)) w.__droneFrame?.()
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
      return () => cancelAnimationFrame(raf)
    }
  }, [assets])

  const end = caption.text === '' && tRef.current >= SCENES.end[0]
  const endO = end ? ease(span(tRef.current, SCENES.end[0] + 0.3, SCENES.end[0] + 1.0)) : 0

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000' }}>
      <div id="stage" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, overflow: 'hidden', background: '#090b09' }}>
        <canvas ref={cv} width={W} height={H} style={{ position: 'absolute', inset: 0 }} />
        <div style={{ position: 'absolute', inset: 0, opacity: droneOn }}>
          <Canvas frameloop="never" dpr={1} camera={{ fov: 30 }} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}>
            <DroneRig tRef={tRef} />
          </Canvas>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 200, opacity: caption.o, background: 'linear-gradient(transparent, rgba(9,11,9,.7))' }} />
        <div
          style={{ position: 'absolute', left: 56, bottom: 48, opacity: caption.o, color: '#eef1ec', fontSize: 26, letterSpacing: '-0.01em', fontWeight: 450 }}
        >
          {caption.text}
        </div>
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', opacity: endO, color: '#eef1ec' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 112, fontWeight: 500, letterSpacing: '-0.055em', lineHeight: 1 }}>TensorForest</div>
            <div style={{ marginTop: 18, fontSize: 22, color: '#9aa39a' }}>Open-source drones for mapping forests.</div>
          </div>
        </div>
      </div>
    </div>
  )
}
