// The ground drawn underneath the hero's CSS 3D grid. In the aerial view it reads the grid's computed CSS transform
// every frame and reproduces the same projection, so the imagery here lines up pixel-for-pixel with the tiles.
//
// world.jpg is the Dec 11 satellite image with only its real woods kept: paths, fields and everything beyond the
// site are filled by image quilting from those woods (scripts/hero-world.py). Set dressing, not data.
// It is draped over a mesh shaped from the photo itself: bright sunlit crowns become low domes, lit from the
// photo's own sun. The 'poster' variant redraws the whole scene as posterised green pixels (hero-intro-style.ts).
// Model space: metres, x east, y south (down the image), z up.
import type * as THREE_NS from 'three'
import { PALETTE } from './hero-intro-style'

type Three = typeof THREE_NS

export type ForestView = {
  /** CSS perspective (px) and perspective-origin (fraction of stage) used by .hero-stage */
  perspective: number
  originX: number
  originY: number
}

export type ForestSite = {
  w: number
  h: number
  world: HTMLImageElement
  /** metres per pixel of world.jpg and how far (m) it extends past the site on every side */
  mpp: number
  ext: number
  /** grid rectangle in site metres: the ground stays flat under and around it */
  clear: [number, number, number, number]
}

function canvasOf(img: HTMLImageElement | HTMLCanvasElement, w = img.width, h = img.height) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.imageSmoothingQuality = 'high'
  x.drawImage(img, 0, 0, w, h)
  return { canvas: c, data: x.getImageData(0, 0, w, h).data, w, h }
}

function blur(src: Float32Array, w: number, h: number, r: number) {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length), n = 2 * r + 1
  for (let y = 0; y < h; y++) {
    let acc = 0
    for (let x = -r; x <= r; x++) acc += src[y * w + Math.min(w - 1, Math.max(0, x))]
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = acc / n
      acc += src[y * w + Math.min(w - 1, x + r + 1)] - src[y * w + Math.max(0, x - r)]
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0
    for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x]
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / n
      acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]
    }
  }
  return out
}

/** 'photo': the photographic forest. 'poster': the same scene drawn as posterised pixels. */
export type ForestVariant = 'photo' | 'poster'

export async function createForest(canvas: HTMLCanvasElement, site: ForestSite, view: ForestView, narrow: boolean, variant: ForestVariant = 'photo') {
  const THREE: Three = await import('three')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, narrow ? 1.5 : 1.25))
  renderer.outputColorSpace = THREE.SRGBColorSpace

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera()
  const group = new THREE.Group()
  group.matrixAutoUpdate = false
  scene.add(group)

  const POSTER = variant === 'poster'
  const { w: W, h: H, ext } = site
  const [gx0, gy0, gx1, gy1] = site.clear
  const WX0 = -ext, WY0 = -ext, WW = W + 2 * ext, WH = H + 2 * ext
  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy())
  const tex = (src: HTMLImageElement) => {
    const t = new THREE.Texture(src)
    t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.needsUpdate = true
    return t
  }

  // --- canopy relief ------------------------------------------------------------------------------------------
  // Sunlit crowns are the bright blobs of the photo. Smoothing at crown scale and subtracting the stand average gives
  // rounded domes (crowns up, gaps down); the mesh is then lit from the photo's own sun (south-east, shadows fall
  // north-west) so the domes shade like the trees in the image. Made-up geometry, chosen to look right, not measured.
  const STEP = narrow ? 2 : 1.4 // metres between mesh vertices
  const sx = Math.round(WW / STEP), sy = Math.round(WH / STEP), nx = sx + 1, ny = sy + 1
  const lumImg = canvasOf(site.world, nx, ny)
  const lum = new Float32Array(nx * ny)
  for (let i = 0; i < lum.length; i++) lum[i] = (lumImg.data[i * 4] * 0.3 + lumImg.data[i * 4 + 1] * 0.55 + lumImg.data[i * 4 + 2] * 0.15) / 255
  const cr = Math.max(1, Math.round(1.2 / STEP)), sr = Math.round(5 / STEP)
  const crown = blur(blur(lum, nx, ny, cr), nx, ny, cr)
  const stand = blur(blur(lum, nx, ny, sr), nx, ny, sr)
  const AMP = 24, RELIEF = 3 // metres
  const zs = new Float32Array(nx * ny)
  for (let row = 0; row < ny; row++) for (let i = 0; i < nx; i++) {
    const l = row * nx + i
    const x = WX0 + (i / sx) * WW, y = WY0 + (row / sy) * WH
    const near = Math.max(gx0 - x, x - gx1, gy0 - y, y - gy1) // metres outside the grid
    const edge = Math.min(x - WX0, WX0 + WW - x, y - WY0, WY0 + WH - y) // metres inside the mesh rim
    const taper = Math.min(1, Math.max(0, (near - 4) / 14)) * Math.min(1, Math.max(0, edge / 40))
    zs[l] = RELIEF * Math.tanh(((crown[l] - stand[l]) * AMP) / RELIEF) * taper
  }
  const geo = new THREE.PlaneGeometry(WW, WH, sx, sy)
  const pos = geo.attributes.position as THREE_NS.BufferAttribute
  const uv = geo.attributes.uv as THREE_NS.BufferAttribute
  const col = new Float32Array(pos.count * 3)
  const sun = new THREE.Vector3(0.55, 0.5, 0.67).normalize()
  const AMB = 0.5, flat = AMB + (1 - AMB) * sun.z
  for (let j = 0; j <= sy; j++) for (let i = 0; i <= sx; i++) {
    const k = j * nx + i
    // PlaneGeometry row 0 is its +y edge; keep that orientation (south in our y-down space) so faces stay up
    const row = sy - j, l = row * nx + i
    const x = WX0 + (i / sx) * WW, y = WY0 + (row / sy) * WH
    pos.setXYZ(k, x, y, zs[l])
    uv.setXY(k, (x - WX0) / WW, (y - WY0) / WH)
    const dzx = (zs[row * nx + Math.min(sx, i + 1)] - zs[row * nx + Math.max(0, i - 1)]) / (2 * STEP)
    const dzy = (zs[Math.min(sy, row + 1) * nx + i] - zs[Math.max(0, row - 1) * nx + i]) / (2 * STEP)
    const inv = 1 / Math.hypot(dzx, dzy, 1)
    const lit = AMB + (1 - AMB) * Math.max(0, (-dzx * sun.x - dzy * sun.y + sun.z) * inv)
    col[k * 3] = col[k * 3 + 1] = col[k * 3 + 2] = Math.min(1.25, Math.max(0.65, lit / flat))
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const worldTex = tex(site.world)
  const ground = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: worldTex, vertexColors: true, side: THREE.DoubleSide }))
  group.add(ground)

  // beyond the grown area: the same texture, mirrored, out to the horizon (lost in the haze)
  const farTex = tex(site.world)
  farTex.wrapS = farTex.wrapT = THREE.MirroredRepeatWrapping
  const FAR = 9
  farTex.repeat.set(FAR, FAR)
  farTex.offset.set(-(FAR - 1) / 2, -(FAR - 1) / 2)
  const farMesh = new THREE.Mesh(new THREE.PlaneGeometry(WW * FAR, WH * FAR), new THREE.MeshBasicMaterial({ map: farTex, side: THREE.DoubleSide }))
  farMesh.position.set(W / 2, H / 2, -0.3)
  group.add(farMesh)

  // aerial haze: distant canopy fades toward a pale sky-lit grey, the main cue that the ground recedes
  const HAZE = new THREE.Color(0x8a9184)
  scene.fog = new THREE.Fog(HAZE.clone(), 1, 2)
  renderer.setClearColor(HAZE)

  // --- poster look: render the scene offscreen, then redraw it as chunky posterised pixels ---------------------
  let fx: null | { rt: THREE_NS.WebGLRenderTarget; quad: THREE_NS.Mesh; mat: THREE_NS.ShaderMaterial; cam: THREE_NS.OrthographicCamera; scene: THREE_NS.Scene } = null
  if (POSTER) {
    const N = PALETTE.length
    const rt = new THREE.WebGLRenderTarget(2, 2, { colorSpace: THREE.LinearSRGBColorSpace })
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: rt.texture }, uRes: { value: new THREE.Vector2(2, 2) }, uCell: { value: 4 },
        uWoods: { value: PALETTE.map((p) => new THREE.Color(p[0])) }, uFresh: { value: PALETTE.map((p) => new THREE.Color(p[1])) },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tScene; uniform vec2 uRes; uniform float uCell;
        uniform vec3 uWoods[${N}]; uniform vec3 uFresh[${N}];
        varying vec2 vUv;
        void main() {
          // colour averaged over ~3 cells so the posterised levels form smooth bands, not speckle
          vec2 q = uCell / uRes, o = (floor(gl_FragCoord.xy / uCell) + 0.5) * q;
          vec3 c = vec3(0.0);
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture2D(tScene, o + q * vec2(float(i), float(j))).rgb;
          vec3 s = pow(c / 9.0, vec3(1.0 / 2.2));
          // same curve as level() in hero-intro-style.ts
          float l = clamp((dot(s, vec3(0.3, 0.55, 0.15)) - 0.1) * 2.1, 0.0, 0.999);
          int k = int(floor(l * ${N}.0));
          vec3 art = s.g - s.r > 0.016 ? uFresh[k] : uWoods[k];
          gl_FragColor = vec4(art, 1.0);
          #include <colorspace_fragment>
        }`,
      depthTest: false, depthWrite: false,
    })
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)
    const qs = new THREE.Scene(); qs.add(quad)
    fx = { rt, quad, mat, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene: qs }
  }
  const DB = new THREE.Vector2()

  // --- projection that matches CSS `perspective` on .hero-stage -------------------------------------------
  const F = new THREE.Matrix4().makeScale(1, -1, 1)
  const A = new THREE.Matrix4(), S = new THREE.Matrix4(), T = new THREE.Matrix4(), M = new THREE.Matrix4()
  let sw = 0, sh = 0

  function frame(stage: HTMLElement, plane: HTMLElement, x0: number, y0: number, metres: number) {
    const W2 = stage.clientWidth, H2 = stage.clientHeight
    if (!W2 || !H2) return
    if (W2 !== sw || H2 !== sh) { sw = W2; sh = H2; renderer.setSize(W2, H2, false) }
    const fog = scene.fog as THREE_NS.Fog
    fog.near = view.perspective * 1.15; fog.far = view.perspective * 6.5
    const d = view.perspective, Px = W2 * view.originX, Py = H2 * view.originY, n = 20, far = 600000
    camera.position.set(Px, -Py, d)
    camera.rotation.set(0, 0, 0)
    camera.updateMatrixWorld()
    camera.projectionMatrix.makePerspective((-Px * n) / d, ((W2 - Px) * n) / d, (Py * n) / d, (-(H2 - Py) * n) / d, n, far)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()

    const tr = getComputedStyle(plane).transform
    const dm = tr && tr !== 'none' ? new DOMMatrix(tr) : new DOMMatrix()
    M.fromArray(dm.toFloat32Array())
    const cx = plane.offsetWidth / 2, cy = plane.offsetHeight / 2
    A.makeTranslation(plane.offsetLeft + cx, plane.offsetTop + cy, 0).multiply(M).multiply(T.makeTranslation(-cx, -cy, 0))
    const k = plane.offsetWidth / metres
    S.makeScale(k, k, k).multiply(T.makeTranslation(-x0, -y0, 0))
    group.matrix.copy(F).multiply(A).multiply(S)
    group.matrixWorldNeedsUpdate = true

    if (!fx) { renderer.render(scene, camera); return }
    renderer.getDrawingBufferSize(DB)
    if (fx.rt.width !== DB.x || fx.rt.height !== DB.y) fx.rt.setSize(DB.x, DB.y)
    const u = fx.mat.uniforms
    u.uRes.value.copy(DB)
    u.uCell.value = Math.max(2, Math.round((narrow ? 4 : 5) * renderer.getPixelRatio()))
    renderer.setRenderTarget(fx.rt)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(fx.scene, fx.cam)
  }

  function dispose() {
    renderer.dispose()
    scene.traverse((o) => {
      const m = o as THREE_NS.Mesh
      m.geometry?.dispose()
      ;(m.material as THREE_NS.Material | undefined)?.dispose()
    })
    worldTex.dispose(); farTex.dispose()
    if (fx) { fx.rt.dispose(); fx.mat.dispose(); fx.quad.geometry.dispose() }
  }

  return { frame, dispose }
}
