// Renders /film to public/film/tensorforest.mp4.
// Needs a running dev or prod server, playwright (chromium) and ffmpeg on PATH:
//   node scripts/render-film.js http://localhost:3000
const { chromium } = require('playwright')
const { spawn } = require('child_process')
const fs = require('fs')
const path = require('path')

const base = process.argv[2] || 'http://localhost:3000'
const fps = 30
const out = path.join(__dirname, '..', 'public', 'film')

;(async () => {
  fs.mkdirSync(out, { recursive: true })
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => console.error(e.message))
  await page.goto(`${base}/film?render`, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 })
  const duration = await page.evaluate(() => window.__duration)
  const n = Math.round(duration * fps)
  const ff = spawn(process.env.FFMPEG || 'ffmpeg', [
    '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-preset', 'slow', '-movflags', '+faststart',
    path.join(out, 'tensorforest.mp4'),
  ], { stdio: ['pipe', 'inherit', 'inherit'] })
  ff.on('exit', (code) => { if (code) { console.error(`ffmpeg exited with ${code} (needs a build with libx264)`); process.exit(1) } })
  const stage = await page.$('#stage')
  for (let i = 0; i < n; i++) {
    await page.evaluate((t) => window.__seek(t), i / fps)
    const buf = await stage.screenshot({ type: 'png' })
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r))
    if (i === Math.round(15.9 * fps)) fs.writeFileSync(path.join(out, 'poster.jpg'), await stage.screenshot({ type: 'jpeg', quality: 86 }))
    if (i % 60 === 0) process.stdout.write(`frame ${i}/${n}\n`)
  }
  ff.stdin.end()
  await new Promise((r) => ff.on('close', r))
  await browser.close()
  // WebM copy for browsers without H.264
  spawn(process.env.FFMPEG || 'ffmpeg', ['-y', '-i', path.join(out, 'tensorforest.mp4'), '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', '-row-mt', '1', '-an', path.join(out, 'tensorforest.webm')], { stdio: 'inherit' })
})()
