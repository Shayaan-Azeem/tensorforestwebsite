'use client'

import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { ContactShadows, Html, OrbitControls } from '@react-three/drei'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'

import { PARTS, type PartKey } from './drone-parts'
export { PARTS, type PartKey }

const DIAG = [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const
const R = 1.05 // motor offset along each axis

const carbon = () => new THREE.MeshStandardMaterial({ color: '#16181a', roughness: 0.55, metalness: 0.25 })

function PartGroup({
  k, explode, offset, active, onPick, onHover, children,
}: {
  k: PartKey; explode: React.MutableRefObject<number>; offset: [number, number, number]
  active: PartKey | null; onPick: (k: PartKey) => void; onHover: (k: PartKey | null) => void; children: ReactNode
}) {
  const g = useRef<THREE.Group>(null)
  const glow = useRef(0)
  // give each part its own materials so highlighting one part doesn't light up shared ones
  useEffect(() => {
    g.current?.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (mesh.isMesh && !mesh.userData.cloned) {
        const m = mesh.material as THREE.Material
        mesh.material = m.clone()
        ;(mesh.material as THREE.Material).userData = { ...m.userData }
        mesh.userData.cloned = true
      }
    })
  }, [])
  useFrame((_, dt) => {
    if (!g.current) return
    const t = explode.current
    const e = t * t * (3 - 2 * t)
    g.current.position.set(offset[0] * e, offset[1] * e, offset[2] * e)
    const target = active === k ? 1 : 0
    glow.current += (target - glow.current) * Math.min(1, dt * 8)
    g.current.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (m && 'emissive' in m && !m.userData.keep) {
        m.emissive.set('#5ad1ff')
        m.emissiveIntensity = glow.current * 0.35
      }
    })
  })
  return (
    <group
      ref={g}
      onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onPick(k) }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); onHover(k); document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { onHover(null); document.body.style.cursor = '' }}
    >
      {children}
    </group>
  )
}

function Label({ n, text, pos, show, active }: { n: number; text: string; pos: [number, number, number]; show: boolean; active: boolean }) {
  return (
    <Html position={pos} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none', transition: 'opacity .35s', opacity: show || active ? 1 : 0 }}>
      <div className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-wider backdrop-blur ${active ? 'border-laser bg-[#06222c]/90 text-laser' : 'border-[#2a312a] bg-[#090b09]/80 text-[#cfd6cd]'}`}>
        <span className="tnum opacity-70">{String(n).padStart(2, '0')}</span>
        {text}
      </div>
    </Html>
  )
}

function Props({ spin }: { spin: React.MutableRefObject<number> }) {
  const refs = useRef<(THREE.Group | null)[]>([])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8b9399', roughness: 0.35, metalness: 0.1, transparent: true, opacity: 0.55 }), [])
  useFrame((_, dt) => {
    refs.current.forEach((r, i) => { if (r) r.rotation.y += dt * spin.current * (i % 3 === 0 ? 1 : -1) })
  })
  return (
    <>
      {DIAG.map(([x, z], i) => (
        <group key={i} position={[x * R, 0.3, z * R]} ref={(el) => { refs.current[i] = el }}>
          {[0, 1, 2].map((b) => (
            <group key={b} rotation={[0, (b * Math.PI * 2) / 3, 0]}>
              <mesh position={[0.38, 0, 0]} rotation={[0.18, 0, 0]} material={mat}>
                <boxGeometry args={[0.72, 0.012, 0.11]} />
              </mesh>
            </group>
          ))}
          <mesh material={carbon()}>
            <cylinderGeometry args={[0.05, 0.05, 0.05, 16]} />
          </mesh>
        </group>
      ))}
    </>
  )
}

function Drone({ explode, active, onPick, onHover, showLabels }: {
  explode: React.MutableRefObject<number>; active: PartKey | null; onPick: (k: PartKey) => void; onHover: (k: PartKey | null) => void; showLabels: boolean
}) {
  const root = useRef<THREE.Group>(null)
  const spin = useRef(14)
  const mats = useMemo(() => ({
    carbon: carbon(),
    plate: new THREE.MeshStandardMaterial({ color: '#202326', roughness: 0.6, metalness: 0.3 }),
    metal: new THREE.MeshStandardMaterial({ color: '#b7bec4', roughness: 0.25, metalness: 0.9 }),
    stator: new THREE.MeshStandardMaterial({ color: '#0d0e0f', roughness: 0.4, metalness: 0.6 }),
    pcbGreen: new THREE.MeshStandardMaterial({ color: '#1f6b3f', roughness: 0.5, metalness: 0.2 }),
    pcbBlack: new THREE.MeshStandardMaterial({ color: '#121417', roughness: 0.5, metalness: 0.3 }),
    chip: new THREE.MeshStandardMaterial({ color: '#2a2d31', roughness: 0.3, metalness: 0.5 }),
    gopro: new THREE.MeshStandardMaterial({ color: '#0f1011', roughness: 0.7, metalness: 0.1 }),
    filter: Object.assign(new THREE.MeshStandardMaterial({ color: '#1f6b5c', roughness: 0.05, metalness: 0.6 }), { userData: { keep: true } }),
    glass: Object.assign(new THREE.MeshStandardMaterial({ color: '#0c2733', roughness: 0.05, metalness: 0.8 }), { userData: { keep: true } }),
    yellow: new THREE.MeshStandardMaterial({ color: '#e6b422', roughness: 0.5 }),
    red: new THREE.MeshStandardMaterial({ color: '#c0392b', roughness: 0.5 }),
    orange: new THREE.MeshStandardMaterial({ color: '#e8742a', roughness: 0.5 }),
    lipo: new THREE.MeshStandardMaterial({ color: '#2b2f33', roughness: 0.8 }),
    strap: new THREE.MeshStandardMaterial({ color: '#0b0c0d', roughness: 0.9 }),
  }), [])

  useFrame((state, dt) => {
    if (!root.current) return
    const t = explode.current
    root.current.position.y = Math.sin(state.clock.elapsedTime * 1.3) * 0.04 * (1 - t)
    spin.current = 14 * (1 - t) + 0.6
  })

  const pg = { explode, active, onPick, onHover }
  const lab = (k: PartKey) => ({ n: PARTS.findIndex((p) => p.key === k) + 1, text: PARTS.find((p) => p.key === k)!.name.split(' ').slice(0, 2).join(' '), show: showLabels, active: active === k })

  return (
    <group ref={root}>
      {/* frame */}
      <PartGroup k="frame" offset={[0, 0, 0]} {...pg}>
        <mesh material={mats.plate} position={[0, 0, 0]}><boxGeometry args={[0.62, 0.04, 1.15]} /></mesh>
        <mesh material={mats.plate} position={[0, 0.32, 0]}><boxGeometry args={[0.58, 0.03, 0.95]} /></mesh>
        {[[-0.24, -0.4], [0.24, -0.4], [-0.24, 0.4], [0.24, 0.4]].map(([x, z], i) => (
          <mesh key={i} material={mats.metal} position={[x, 0.16, z]}><cylinderGeometry args={[0.025, 0.025, 0.32, 8]} /></mesh>
        ))}
        {DIAG.map(([x, z], i) => (
          <mesh key={i} material={mats.carbon} position={[x * R * 0.52, 0.02, z * R * 0.52]} rotation={[0, Math.atan2(x, z), 0]}>
            <boxGeometry args={[0.15, 0.06, 1.42]} />
          </mesh>
        ))}
        <Label {...lab('frame')} pos={[-0.95, 0.05, 0.25]} />
      </PartGroup>

      {/* motors */}
      <PartGroup k="motors" offset={[0, 0.35, 0]} {...pg}>
        {DIAG.map(([x, z], i) => (
          <group key={i} position={[x * R, 0.13, z * R]}>
            <mesh material={mats.stator}><cylinderGeometry args={[0.15, 0.15, 0.16, 28]} /></mesh>
            <mesh material={mats.metal} position={[0, 0.09, 0]}><cylinderGeometry args={[0.12, 0.14, 0.03, 28]} /></mesh>
            <mesh material={mats.metal} position={[0, 0.13, 0]}><cylinderGeometry args={[0.022, 0.022, 0.08, 10]} /></mesh>
          </group>
        ))}
        <Label {...lab('motors')} pos={[R + 0.1, 0.45, R]} />
      </PartGroup>

      {/* props */}
      <PartGroup k="props" offset={[0, 0.85, 0]} {...pg}>
        <Props spin={spin} />
        <Label {...lab('props')} pos={[-R - 0.2, 0.4, R]} />
      </PartGroup>

      {/* flight controller stack */}
      <PartGroup k="fc" offset={[0, 1.05, 0.1]} {...pg}>
        <mesh material={mats.pcbBlack} position={[0, 0.1, 0]}><boxGeometry args={[0.36, 0.035, 0.36]} /></mesh>
        <mesh material={mats.pcbBlack} position={[0, 0.2, 0]}><boxGeometry args={[0.36, 0.035, 0.36]} /></mesh>
        <mesh material={mats.chip} position={[0, 0.23, 0]}><boxGeometry args={[0.12, 0.02, 0.12]} /></mesh>
        <mesh material={mats.orange} position={[0.2, 0.15, 0.1]} rotation={[0, 0, 0.6]}><cylinderGeometry args={[0.012, 0.012, 0.3, 6]} /></mesh>
        <Label {...lab('fc')} pos={[0.55, 0.25, 0]} />
      </PartGroup>

      {/* Raspberry Pi under the rear */}
      <PartGroup k="pi" offset={[0, -0.85, 0.75]} {...pg}>
        <group position={[0, -0.09, 0.3]}>
          <mesh material={mats.pcbGreen}><boxGeometry args={[0.36, 0.022, 0.56]} /></mesh>
          <mesh material={mats.chip} position={[0, -0.03, 0.05]}><boxGeometry args={[0.15, 0.03, 0.15]} /></mesh>
          <mesh material={mats.metal} position={[0.12, -0.05, -0.28]}><boxGeometry args={[0.16, 0.07, 0.12]} /></mesh>
          <mesh material={mats.metal} position={[-0.12, -0.05, -0.28]}><boxGeometry args={[0.16, 0.07, 0.12]} /></mesh>
          <mesh material={mats.chip} position={[0.18, -0.025, 0.2]}><boxGeometry args={[0.08, 0.02, 0.2]} /></mesh>
        </group>
        <Label {...lab('pi')} pos={[0.6, -0.15, 0.35]} />
      </PartGroup>

      {/* LiDAR rangefinder, belly, facing down */}
      <PartGroup k="lidar" offset={[0, -1.2, -0.35]} {...pg}>
        <group position={[0, -0.12, -0.28]}>
          <mesh material={mats.pcbBlack}><boxGeometry args={[0.3, 0.12, 0.2]} /></mesh>
          <mesh material={mats.glass} position={[-0.07, -0.065, 0]} rotation={[0, 0, 0]}><cylinderGeometry args={[0.045, 0.045, 0.02, 20]} /></mesh>
          <mesh material={mats.glass} position={[0.07, -0.065, 0]}><cylinderGeometry args={[0.045, 0.045, 0.02, 20]} /></mesh>
        </group>
        <Label {...lab('lidar')} pos={[-0.6, -0.25, -0.3]} />
      </PartGroup>

      {/* full-spectrum GoPro, top front */}
      <PartGroup k="camera" offset={[0, 0.65, -1.15]} {...pg}>
        <group position={[0, 0.58, -0.32]} rotation={[-0.25, 0, 0]}>
          <mesh material={mats.gopro}><boxGeometry args={[0.58, 0.44, 0.3]} /></mesh>
          <mesh material={mats.strap} position={[0, 0, 0]}><boxGeometry args={[0.62, 0.12, 0.34]} /></mesh>
          <mesh material={mats.gopro} position={[0, 0, -0.17]}><boxGeometry args={[0.38, 0.36, 0.05]} /></mesh>
          <mesh material={mats.filter} position={[0, 0, -0.2]}><boxGeometry args={[0.3, 0.28, 0.012]} /></mesh>
        </group>
        <Label {...lab('camera')} pos={[0.05, 0.98, -0.45]} />
      </PartGroup>

      {/* battery, top rear */}
      <PartGroup k="battery" offset={[0, 1.25, 0.45]} {...pg}>
        <group position={[0, 0.5, 0.22]}>
          <mesh material={mats.lipo}><boxGeometry args={[0.4, 0.3, 0.78]} /></mesh>
          <mesh material={mats.strap} position={[0, 0, -0.15]}><boxGeometry args={[0.44, 0.32, 0.06]} /></mesh>
          <mesh material={mats.strap} position={[0, 0, 0.18]}><boxGeometry args={[0.44, 0.32, 0.06]} /></mesh>
          <mesh material={mats.yellow} position={[0.12, 0.05, -0.47]}><boxGeometry args={[0.1, 0.07, 0.14]} /></mesh>
          <mesh material={mats.red} position={[0.12, 0.05, -0.38]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.02, 0.02, 0.12, 6]} /></mesh>
        </group>
        <Label {...lab('battery')} pos={[1.05, 0.5, 0.25]} />
      </PartGroup>

      {/* GPS mast, rear */}
      <PartGroup k="gps" offset={[0.5, 0.7, 0.9]} {...pg}>
        <group position={[0.18, 0.34, 0.45]} rotation={[0.35, 0, 0]}>
          <mesh material={mats.carbon} position={[0, 0.35, 0]}><cylinderGeometry args={[0.02, 0.025, 0.7, 8]} /></mesh>
          <mesh material={mats.gopro} position={[0, 0.74, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.07, 0.07, 0.14, 20]} /></mesh>
          <mesh material={mats.glass} position={[0, 0.74, -0.075]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.045, 0.045, 0.01, 20]} /></mesh>
        </group>
        <Label {...lab('gps')} pos={[0.3, 1.45, 0.75]} />
      </PartGroup>
    </group>
  )
}

// pull the camera back on tall/narrow canvases so the exploded drone still fits
function FitCamera() {
  const { camera, size } = useThree()
  useEffect(() => {
    const aspect = size.width / size.height
    const k = aspect < 1.1 ? 1 + (1.1 - aspect) * 0.9 : 1
    camera.position.setLength(9.2 * k)
  }, [camera, size])
  return null
}

export default function DroneModel({
  explode, active, onPick, onHover, showLabels, running,
}: {
  explode: React.MutableRefObject<number>; active: PartKey | null; onPick: (k: PartKey) => void; onHover: (k: PartKey | null) => void; showLabels: boolean; running: boolean
}) {
  return (
    <Canvas
      frameloop={running ? 'always' : 'never'}
      dpr={[1, 2]}
      camera={{ position: [5.6, 3.4, 6.4], fov: 32 }}
      onPointerMissed={() => onPick(null as unknown as PartKey)}
      gl={{ antialias: true, alpha: true }}
    >
      <FitCamera />
      <hemisphereLight args={['#dfe9ff', '#1a1f1a', 0.7]} />
      <directionalLight position={[4, 6, 3]} intensity={2.2} />
      <directionalLight position={[-5, 2, -4]} intensity={0.55} color="#9fdcff" />
      <directionalLight position={[0, -4, 2]} intensity={0.35} color="#a3e36a" />
      <group position={[0, -0.1, 0]}>
        <Drone explode={explode} active={active} onPick={onPick} onHover={onHover} showLabels={showLabels} />
      </group>
      <ContactShadows position={[0, -1.75, 0]} opacity={0.55} scale={9} blur={2.6} far={4} color="#000000" />
      <OrbitControls enablePan={false} minDistance={4} maxDistance={18} maxPolarAngle={Math.PI * 0.62} autoRotate autoRotateSpeed={0.6} enableDamping />
    </Canvas>
  )
}
