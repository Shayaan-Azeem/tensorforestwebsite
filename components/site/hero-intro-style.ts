// The look of the hero's opening flight, before the scene turns photographic: chunky pixels posterised to a
// small palette of forest greens. Brightness picks the level; greener ground takes the fresher variant.
// Shared by the WebGL pass (hero-forest.ts) and the per-tile images the grid first appears with (hero.tsx).

/** dark → light; each level is [woods, fresh green] */
export const PALETTE: [string, string][] = [
  ['#020503', '#020503'],
  ['#0c1a10', '#0a1f0c'],
  ['#162b1a', '#123413'],
  ['#223f24', '#1d4c1b'],
  ['#345633', '#2f6a27'],
  ['#4d7044', '#4b8a36'],
  ['#74925e', '#79ad50'],
  ['#a9bf8c', '#b3d583'],
]

/** brightness → 0..1 (same curve as the shader) */
export const level = (r: number, g: number, b: number) => Math.min(0.999, Math.max(0, ((r * 0.3 + g * 0.55 + b * 0.15) / 255 - 0.1) * 2.1))

/** a crop of `img` as posterised pixels; returns a data URL (show it with image-rendering: pixelated) */
export function posterTile(img: HTMLImageElement, sx: number, sy: number, sw: number, sh: number, px: number) {
  const n = Math.max(6, Math.round(px / 4))
  const s = document.createElement('canvas')
  s.width = s.height = n
  const sc = s.getContext('2d', { willReadFrequently: true })!
  sc.imageSmoothingQuality = 'high'
  sc.filter = 'blur(1px)'
  sc.drawImage(img, sx, sy, sw, sh, 0, 0, n, n)
  const d = sc.getImageData(0, 0, n, n)
  for (let o = 0; o < d.data.length; o += 4) {
    const r = d.data[o], g = d.data[o + 1], b = d.data[o + 2]
    const hex = PALETTE[Math.floor(level(r, g, b) * PALETTE.length)][g - r > 4 ? 1 : 0]
    d.data[o] = parseInt(hex.slice(1, 3), 16); d.data[o + 1] = parseInt(hex.slice(3, 5), 16); d.data[o + 2] = parseInt(hex.slice(5, 7), 16)
  }
  sc.putImageData(d, 0, 0)
  return s.toDataURL('image/png')
}
