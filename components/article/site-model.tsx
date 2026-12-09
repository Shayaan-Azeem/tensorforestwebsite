'use client'

// OpenDroneMap reconstructions of the three Oakville sites, one at a time, in a plain three.js scene.
// Each site ships as model.json (metadata + checks), geometry.json (base64 height grid + quantized
// point cloud), an orthophoto and a satellite tile resampled to the same footprint.

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { NDVI_RAMP, lerpRamp, useNearView } from '@/lib/site-data'

type Meta = {
  site: string
  size_m: [number, number]
  grid: [number, number]
  points_total: number
  points_shown: number
  cameras: [number, number, number, string][]
  pulses: [number, number, number, number, number][]
  satellite: { shift_east_m: number; shift_north_m: number; edge_corr_before: number; edge_corr_after: number; registered: boolean }
  lidar: null | {
    n: number; r: number; median_diff_m: number; mad_m: number
    by_cover: Record<string, { n: number; r: number; median_diff_m: number; mad_m: number }>
  }
  lidar_ground: null | { n: number; mad_about_terrain_m: number }
  surface_source: 'photos' | 'lidar'
}
type Geo = { heights: string; points: string; colors: string; pointLow: number[]; pointSpan: number[] }
type Site = { meta: Meta; heights: Uint16Array; pts: Float32Array; cols: Uint8Array; ortho: HTMLImageElement; sat: HTMLImageElement; ndvi: HTMLCanvasElement }
type Layer = 'photo' | 'ndvi' | 'sat' | 'points'

const SITES = [
  { id: 'dec11', label: 'Dec 11', where: 'forest + field', placed: '302 of 456 photos',
    blurb: 'The five flights from this article. Stills rebuilt into a surface, then checked against satellite imagery and the LiDAR log.' },
  { id: 'dec10', label: 'Dec 10', where: 'soccer field', placed: '117 of 292 video frames',
    blurb: 'The first field test, about 150 m south. No stills that day, so it’s rebuilt from GoPro video frames geotagged with the flight controller’s GPS (the GoPro’s own GPS froze). The camera path solved; the grass didn’t, so the ground here comes from the LiDAR.' },
  { id: 'dec14', label: 'Dec 14', where: 'ravine forest', placed: '144 of 205 photos',
    blurb: 'A leafless ravine forest about 3 km east. The LiDAR logger wasn’t running, so nothing checks the heights. Bare branches give the matcher little to hold, so the sharp walls are partly noise.' },
] as const
const LAYERS: [Layer, string][] = [['photo', 'Full-spectrum'], ['ndvi', 'NDVI'], ['sat', 'Satellite'], ['points', 'Point cloud']]

const b64 = (s: string) => { const bin = atob(s), out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out.buffer }
const img = (src: string) => new Promise<HTMLImageElement>((ok, fail) => { const im = new Image(); im.onload = () => ok(im); im.onerror = fail; im.src = src })

function ndviCanvas(im: HTMLImageElement) {
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height
  const ctx = c.getContext('2d')!; ctx.drawImage(im, 0, 0)
  const px = ctx.getImageData(0, 0, c.width, c.height), d = px.data, vals: number[] = []
  for (let i = 0; i < d.length; i += 4 * 97) if (d[i + 3] > 0) vals.push((d[i] - d[i + 2]) / (d[i] + d[i + 2] + 1e-6))
  vals.sort((a, b) => a - b)
  const lo = vals[Math.floor(vals.length * 0.02)], hi = vals[Math.floor(vals.length * 0.98)]
  const lut = Array.from({ length: 256 }, (_, k) => lerpRamp(NDVI_RAMP, k / 255))
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue
    const v = (d[i] - d[i + 2]) / (d[i] + d[i + 2] + 1e-6), t = Math.max(0, Math.min(255, Math.round(((v - lo) / (hi - lo)) * 255)))
    d[i] = lut[t][0]; d[i + 1] = lut[t][1]; d[i + 2] = lut[t][2]
  }
  ctx.putImageData(px, 0, 0)
  return c
}

const cache = new Map<string, Promise<Site>>()
function loadSite(id: string) {
  if (!cache.has(id)) cache.set(id, (async () => {
    const base = `/models/${id}/`
    const [meta, geo, ortho, sat] = await Promise.all([
      fetch(base + 'model.json').then((r) => r.json()) as Promise<Meta>,
      fetch(base + 'geometry.json').then((r) => r.json()) as Promise<Geo>,
      img(base + 'ortho.webp'), img(base + 'sat.jpg'),
    ])
    const packed = new Uint16Array(b64(geo.points)), pts = new Float32Array(packed.length)
    for (let i = 0; i < packed.length; i++) pts[i] = geo.pointLow[i % 3] + (packed[i] / 65535) * geo.pointSpan[i % 3]
    return { meta, heights: new Uint16Array(b64(geo.heights)), pts, cols: new Uint8Array(b64(geo.colors)), ortho, sat, ndvi: ndviCanvas(ortho) }
  })())
  return cache.get(id)!
}

function surfaceGeometry(meta: Meta, heights: Uint16Array) {
  const [gx, gy] = meta.grid, [w, h] = meta.size_m
  const pos = new Float32Array(gx * gy * 3), uv = new Float32Array(gx * gy * 2), index: number[] = []
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) {
    const k = j * gx + i, z = heights[k]
    pos[k * 3] = -w / 2 + (i / (gx - 1)) * w
    pos[k * 3 + 1] = z === 65535 ? 0 : z / 100
    pos[k * 3 + 2] = -(h / 2 - (j / (gy - 1)) * h)
    uv[k * 2] = i / (gx - 1); uv[k * 2 + 1] = 1 - j / (gy - 1)
  }
  const ok = (k: number) => heights[k] !== 65535
  for (let j = 0; j < gy - 1; j++) for (let i = 0; i < gx - 1; i++) {
    const a = j * gx + i, b = a + 1, c = a + gx, d = c + 1
    if (ok(a) && ok(b) && ok(c) && ok(d)) index.push(a, c, b, b, c, d)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setIndex(index)
  return g
}

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const x = c.getContext('2d')!; x.beginPath(); x.arc(32, 32, 28, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill()
  return new THREE.CanvasTexture(c)
}

type Parts = { surface: THREE.Mesh; cloud: THREE.Points; cams: THREE.Object3D; pulses: THREE.Object3D; tex: Record<Exclude<Layer, 'points'>, THREE.Texture> }

function compose(site: Site, renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, controls: OrbitControls, dot: THREE.Texture) {
  const { meta } = site
  const scene = new THREE.Scene()
  const [w, h] = meta.size_m, span = Math.max(w, h)
  scene.fog = new THREE.Fog(0x0a0c0a, span * 1.6, span * 3.2)
  const grid = new THREE.GridHelper(Math.ceil((span * 1.4) / 10) * 10, Math.ceil((span * 1.4) / 10), 0x232a24, 0x161b17)
  grid.position.y = -0.4; scene.add(grid)
  const mk = (src: HTMLImageElement | HTMLCanvasElement) => {
    const t = src instanceof HTMLCanvasElement ? new THREE.CanvasTexture(src) : new THREE.Texture(src)
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.needsUpdate = true
    return t
  }
  const tex = { photo: mk(site.ortho), ndvi: mk(site.ndvi), sat: mk(site.sat) }
  const surface = new THREE.Mesh(surfaceGeometry(meta, site.heights), new THREE.MeshBasicMaterial({ map: tex.photo, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }))
  scene.add(surface)

  const n = site.pts.length / 3, pp = new Float32Array(n * 3), pc = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    pp[i * 3] = site.pts[i * 3]; pp[i * 3 + 1] = site.pts[i * 3 + 2]; pp[i * 3 + 2] = -site.pts[i * 3 + 1]
    pc[i * 3] = site.cols[i * 3] / 255; pc[i * 3 + 1] = site.cols[i * 3 + 1] / 255; pc[i * 3 + 2] = site.cols[i * 3 + 2] / 255
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3))
  const cloud = new THREE.Points(pg, new THREE.PointsMaterial({ size: Math.max(0.18, span / 900), vertexColors: true }))
  scene.add(cloud)

  const cams = new THREE.Group(), cpos: number[] = []
  meta.cameras.forEach(([e, nn, z]) => cpos.push(e, z, -nn))
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cpos, 3))
  cams.add(new THREE.Points(cg, new THREE.PointsMaterial({ size: Math.max(1.2, span / 160), color: 0xeef0ec, map: dot, alphaTest: 0.5 })))
  scene.add(cams)

  const pulses = new THREE.Group()
  if (meta.pulses.length) {
    const beam: number[] = [], hits: number[] = [], hcol: number[] = []
    meta.pulses.forEach(([e, nn, z, agl, surf]) => {
      beam.push(e, z, -nn, e, z - agl, -nn); hits.push(e, z - agl, -nn)
      const c = new THREE.Color(Math.abs(z - agl - surf) <= 2 ? 0x5ad1ff : 0xe76624); hcol.push(c.r, c.g, c.b)
    })
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(beam, 3))
    pulses.add(new THREE.LineSegments(bg, new THREE.LineBasicMaterial({ color: 0x5ad1ff, transparent: true, opacity: 0.35 })))
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hits, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(hcol, 3))
    pulses.add(new THREE.Points(hg, new THREE.PointsMaterial({ size: Math.max(1, span / 200), vertexColors: true, map: dot, alphaTest: 0.5 })))
  }
  scene.add(pulses)

  surface.geometry.computeBoundingBox()
  const mid = new THREE.Vector3(); surface.geometry.boundingBox!.getCenter(mid)
  const near = window.innerWidth < 600 ? 1.5 : 1
  camera.position.set(span * 0.42 * near, span * 0.55 * near, span * 0.78 * near).add(mid)
  controls.target.copy(mid)
  controls.minDistance = span * 0.08; controls.maxDistance = span * 3
  camera.far = span * 8; camera.updateProjectionMatrix()
  return { scene, parts: { surface, cloud, cams, pulses, tex } as Parts }
}

const sign = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)} m`
function checks(meta: Meta): [string, string][] {
  const s = meta.satellite, off = Math.hypot(s.shift_east_m, s.shift_north_m)
  const out: [string, string][] = [
    [`${meta.size_m[0].toFixed(0)} × ${meta.size_m[1].toFixed(0)} m`, `${(meta.points_total / 1e6).toFixed(1)} million surface points`],
    s.registered
      ? [`${off.toFixed(1)} m`, `off from satellite imagery (${Math.abs(s.shift_east_m).toFixed(1)} m ${s.shift_east_m >= 0 ? 'east' : 'west'}, ${Math.abs(s.shift_north_m).toFixed(1)} m ${s.shift_north_m >= 0 ? 'north' : 'south'})`]
      : ['No lock', 'never lined up with satellite imagery, so placement rests on GPS alone'],
  ]
  if (meta.surface_source === 'lidar' && meta.lidar_ground) {
    out.push([`±${meta.lidar_ground.mad_about_terrain_m.toFixed(1)} m`, `LiDAR ground points (${meta.lidar_ground.n} frames) against the terrain model the surface is set on`])
  } else if (meta.lidar?.by_cover) {
    const { open, forest } = meta.lidar.by_cover
    if (open) out.push([sign(open.median_diff_m), `model vs LiDAR over open ground, ${open.n} frames, r = ${open.r.toFixed(2)}`])
    if (forest) out.push([sign(forest.median_diff_m), `over the forest, ${forest.n} frames: the model sits on bare branch tops, the laser slips lower`])
  } else {
    out.push(['No LiDAR', 'logger wasn’t running, so heights can’t be checked'])
  }
  return out
}

export function SiteModel() {
  const [nearRef, near] = useNearView<HTMLDivElement>('600px')
  const host = useRef<HTMLDivElement>(null)
  const three = useRef<{ renderer: THREE.WebGLRenderer; camera: THREE.PerspectiveCamera; controls: OrbitControls; dot: THREE.Texture; scene?: THREE.Scene; parts?: Parts } | null>(null)
  const [site, setSite] = useState<(typeof SITES)[number]['id']>('dec11')
  const [layer, setLayer] = useState<Layer>('photo')
  const [showCams, setShowCams] = useState(true)
  const [showPulses, setShowPulses] = useState(true)
  const [meta, setMeta] = useState<Meta | null>(null)
  const [status, setStatus] = useState<string | null>('Loading model…')

  useEffect(() => {
    if (!near || !host.current) return
    const el = host.current
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }) } catch { setStatus('The 3D view needs WebGL.'); return }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    el.prepend(renderer.domElement)
    renderer.domElement.style.display = 'block'
    const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 4000)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.maxPolarAngle = Math.PI * 0.49
    controls.autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    controls.autoRotateSpeed = 0.3
    controls.addEventListener('start', () => { controls.autoRotate = false })
    three.current = { renderer, camera, controls, dot: dotTexture() }
    const resize = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'; camera.aspect = w / h; camera.updateProjectionMatrix() }
    const ro = new ResizeObserver(resize); ro.observe(el); resize()
    let raf = 0, visible = true
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    io.observe(el)
    const loop = () => { raf = requestAnimationFrame(loop); if (!visible) return; controls.update(); const s = three.current?.scene; if (s) renderer.render(s, camera) }
    loop()
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); controls.dispose(); renderer.dispose(); renderer.domElement.remove(); three.current = null }
  }, [near])

  useEffect(() => {
    if (!near) return
    let live = true
    setStatus('Loading model…')
    loadSite(site).then((s) => {
      const T = three.current
      if (!live || !T) return
      const { scene, parts } = compose(s, T.renderer, T.camera, T.controls, T.dot)
      T.scene = scene; T.parts = parts
      setMeta(s.meta); setStatus(null)
    }).catch(() => live && setStatus('Couldn’t load this model.'))
    return () => { live = false }
  }, [site, near])

  useEffect(() => {
    const p = three.current?.parts
    if (!p) return
    const pointsOnly = layer === 'points'
    p.surface.visible = !pointsOnly; p.cloud.visible = pointsOnly
    if (!pointsOnly) { const m = p.surface.material as THREE.MeshBasicMaterial; m.map = p.tex[layer]; m.needsUpdate = true }
    p.cams.visible = showCams; p.pulses.visible = showPulses
  }, [layer, showCams, showPulses, meta])

  const info = SITES.find((s) => s.id === site)!
  const hasPulses = !!meta?.pulses.length
  return (
    <div ref={nearRef} className="on-night bg-night text-night-ink">
      <div className="flex flex-wrap items-center gap-2 border-b border-night-line p-3">
        <div className="seg">{SITES.map((s) => <button key={s.id} aria-pressed={site === s.id} onClick={() => setSite(s.id)}>{s.label}<span className="hidden sm:inline"> · {s.where}</span></button>)}</div>
        <div className="seg">{LAYERS.map(([k, l]) => <button key={k} aria-pressed={layer === k} onClick={() => setLayer(k)}>{l}</button>)}</div>
        <div className="seg">
          <button aria-pressed={showCams} onClick={() => setShowCams((v) => !v)}>Cameras</button>
          {hasPulses && <button aria-pressed={showPulses} onClick={() => setShowPulses((v) => !v)}>LiDAR</button>}
        </div>
      </div>
      <div ref={host} className="relative h-[min(68svh,560px)] min-h-[340px] cursor-grab touch-none active:cursor-grabbing">
        {status && <div className="absolute inset-0 grid place-items-center text-[13px] text-night-mute">{status}</div>}
        <div className="pointer-events-none absolute bottom-3 left-3 grid gap-1 bg-night/80 p-2.5 text-[12px] text-night-mute">
          <span className="flex items-center gap-2"><i className="inline-block size-2 bg-[#eef0ec]" />camera positions solved from the {site === 'dec10' ? 'video frames' : 'photos'} ({meta?.cameras.length ?? '…'})</span>
          {hasPulses && showPulses && <>
            <span className="flex items-center gap-2"><i className="inline-block size-2 bg-[#5ad1ff]" />LiDAR return within 2 m of the surface</span>
            <span className="flex items-center gap-2"><i className="inline-block size-2 bg-[#e76624]" />return more than 2 m off it</span>
          </>}
          {layer === 'points' && meta && <span>{meta.points_shown.toLocaleString('en-US')} of {meta.points_total.toLocaleString('en-US')} points shown</span>}
          {layer === 'sat' && <span>Esri World Imagery draped on the model</span>}
        </div>
      </div>
      <div className="border-t border-night-line p-4">
        <p className="max-w-[70ch] text-[13.5px] leading-relaxed text-night-mute"><span className="text-night-ink">{info.placed} placed.</span> {info.blurb}</p>
        {meta && (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {checks(meta).map(([a, b]) => (
              <div key={a} className="border border-night-line p-3">
                <div className="tnum text-[17px] font-medium text-night-ink">{a}</div>
                <div className="mt-1 text-[12.5px] leading-snug text-night-mute">{b}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
