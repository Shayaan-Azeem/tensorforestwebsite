'use client'

import { Canvas, useFrame, useLoader } from '@react-three/fiber'
import { Html, OrbitControls } from '@react-three/drei'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { lerpRamp, type Survey } from '@/lib/site-data'

export type LayerKey = 'all' | 'raw' | 'ndvi' | 'canopy'
const S = 1 / 55 // metres → scene units
const RELIEF_MAX_M = 12 // relief.png encodes 0–12 m
const VZ = 2.2 // vertical exaggeration for the canopy surface and LiDAR
const CANOPY = ['#0b1712', '#164a33', '#2f8a4c', '#8fd45a', '#eaffb0']

function useReliefTextures() {
  const base = useLoader(THREE.TextureLoader, '/survey/relief.png')
  const [color, setColor] = useState<THREE.Texture | null>(null)
  useEffect(() => {
    const img = base.image as HTMLImageElement
    const c = document.createElement('canvas')
    c.width = img.width; c.height = img.height
    const x = c.getContext('2d')!
    x.drawImage(img, 0, 0)
    const d = x.getImageData(0, 0, c.width, c.height)
    for (let i = 0; i < d.data.length; i += 4) {
      const v = d.data[i] / 255
      const [r, g, b] = lerpRamp(CANOPY, Math.pow(v, 0.8) * 1.15)
      d.data[i] = r; d.data[i + 1] = g; d.data[i + 2] = b
    }
    x.putImageData(d, 0, 0)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    setColor(t)
  }, [base])
  return { base, color }
}

function Stack({ survey, exploded, focus }: { survey: Survey; exploded: boolean; focus: LayerKey }) {
  const [e0, e1, n0, n1] = survey.bounds
  const W = (e1 - e0) * S, H = (n1 - n0) * S
  const cx = ((e0 + e1) / 2) * S, cz = -((n0 + n1) / 2) * S
  const raw = useLoader(THREE.TextureLoader, '/survey/mosaic_raw.png')
  const ndvi = useLoader(THREE.TextureLoader, '/survey/mosaic_ndvi.png')
  raw.colorSpace = ndvi.colorSpace = THREE.SRGBColorSpace
  const { base: reliefTex, color: reliefColor } = useReliefTextures()

  const gap = useRef(exploded ? 1 : 0)
  const l1 = useRef<THREE.Group>(null), l2 = useRef<THREE.Group>(null), l3 = useRef<THREE.Group>(null)
  const mats = useRef<Record<'raw' | 'ndvi' | 'canopy', THREE.Material[]>>({ raw: [], ndvi: [], canopy: [] })

  useFrame((_, dt) => {
    gap.current += ((exploded ? 1 : 0) - gap.current) * Math.min(1, dt * 3.5)
    const g = 0.04 + gap.current * 0.95
    if (l2.current) l2.current.position.y = g
    if (l3.current) l3.current.position.y = g * 2
    ;(['raw', 'ndvi', 'canopy'] as const).forEach((k) => {
      const target = focus === 'all' || focus === k ? 1 : 0.12
      mats.current[k].forEach((m) => { const t = target * (m.userData.base ?? 1); m.opacity += (t - m.opacity) * Math.min(1, dt * 6) })
    })
  })

  // flight tracks and LiDAR pulses sit on the canopy layer
  const { tracks, pulses, hits } = useMemo(() => {
    const sessions = new Map<number, THREE.Vector3[]>()
    const pul: number[] = [], hit: number[] = [], hitCol: number[] = []
    for (const [e, n, agl, rel, , session] of survey.log) {
      const surf = (rel ?? 0) * S * VZ
      const top = surf + agl * S * VZ
      const v = new THREE.Vector3(e * S, top, -n * S)
      if (!sessions.has(session)) sessions.set(session, [])
      sessions.get(session)!.push(v)
      pul.push(e * S, top, -n * S, e * S, surf, -n * S)
      hit.push(e * S, surf + 0.01, -n * S)
      const c = new THREE.Color((rel ?? 0) > survey.floor ? '#ffffff' : '#5ad1ff')
      hitCol.push(c.r, c.g, c.b)
    }
    const trackMat = new THREE.LineBasicMaterial({ color: '#eef2ec', transparent: true, opacity: 0.85 })
    trackMat.userData.base = 0.85
    mats.current.canopy.push(trackMat)
    const tracks = [...sessions.values()].filter((p) => p.length > 1).map((p) => new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), trackMat))
    const pulses = new THREE.BufferGeometry(); pulses.setAttribute('position', new THREE.Float32BufferAttribute(pul, 3))
    const hits = new THREE.BufferGeometry()
    hits.setAttribute('position', new THREE.Float32BufferAttribute(hit, 3))
    hits.setAttribute('color', new THREE.Float32BufferAttribute(hitCol, 3))
    return { tracks, pulses, hits }
  }, [survey])

  const reg = (k: 'raw' | 'ndvi' | 'canopy') => (m: THREE.Material | null) => { if (m && !mats.current[k].includes(m)) { m.userData.base ??= m.opacity; mats.current[k].push(m) } }

  const LayerLabel = ({ n, title, sub, y = 0.02 }: { n: string; title: string; sub: string; y?: number }) => (
    <Html position={[cx + W * 0.36, y, cz]} center={false} zIndexRange={[10, 0]} style={{ pointerEvents: 'none', transform: 'translate(12px, -50%)' }}>
      <div className="whitespace-nowrap border-l border-[#3a443a] pl-2.5">
        <div className="font-mono text-[10.5px] uppercase tracking-wider text-[#8f988e]">{n}</div>
        <div className="text-[13px] font-medium text-[#eef2ec]">{title}</div>
        <div className="text-[11.5px] text-[#8f988e]">{sub}</div>
      </div>
    </Html>
  )

  return (
    <group>
      <group ref={l1}>
        <mesh position={[cx, 0, cz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[W, H]} />
          <meshBasicMaterial ref={reg('raw')} map={raw} transparent alphaTest={0.4} side={THREE.DoubleSide} />
        </mesh>
        <LayerLabel n="L1" title="Full-spectrum orthomosaic" sub="489 GPS-placed frames" />
      </group>
      <group ref={l2}>
        <mesh position={[cx, 0, cz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[W, H]} />
          <meshBasicMaterial ref={reg('ndvi')} map={ndvi} transparent alphaTest={0.4} side={THREE.DoubleSide} />
        </mesh>
        <LayerLabel n="L2" title="NDVI" sub="(red − blue) / (red + blue)" />
      </group>
      <group ref={l3}>
        {reliefColor && (
          <mesh position={[cx, 0, cz]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[W, H, 220, 214]} />
            <meshStandardMaterial
              ref={reg('canopy')}
              map={reliefColor}
              displacementMap={reliefTex}
              displacementScale={RELIEF_MAX_M * S * VZ}
              transparent
              alphaTest={0.4}
              roughness={0.85}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}
        {tracks.map((g, i) => <primitive key={i} object={g} />)}
        <lineSegments geometry={pulses}>
          <lineBasicMaterial ref={reg('canopy')} color="#5ad1ff" transparent opacity={0.3} />
        </lineSegments>
        <points geometry={hits}>
          <pointsMaterial ref={reg('canopy')} size={0.05} vertexColors transparent opacity={1} />
        </points>
        <LayerLabel n="L3" title="LiDAR canopy relief" sub={`tracks, pulses · height ×${VZ}`} y={0.15} />
      </group>
    </group>
  )
}

export default function TerrainStack({ survey, exploded, focus, running }: { survey: Survey; exploded: boolean; focus: LayerKey; running: boolean }) {
  const [e0, e1, n0, n1] = survey.bounds
  const cx = ((e0 + e1) / 2) * S, cz = -((n0 + n1) / 2) * S
  return (
    <Canvas frameloop={running ? 'always' : 'never'} dpr={[1, 2]} camera={{ position: [cx + 5.2, 4.4, cz + 7.4], fov: 36 }} gl={{ antialias: true, alpha: true }}>
      <ambientLight intensity={0.9} />
      <directionalLight position={[3, 6, 2]} intensity={1.6} />
      <group>
        <Stack survey={survey} exploded={exploded} focus={focus} />
      </group>
      <gridHelper args={[16, 32, '#1d241d', '#141a14']} position={[cx, -0.02, cz]} />
      <OrbitControls target={[cx, 0.85, cz]} enablePan={false} minDistance={3.5} maxDistance={14} maxPolarAngle={Math.PI * 0.49} autoRotate autoRotateSpeed={0.35} enableDamping />
    </Canvas>
  )
}
