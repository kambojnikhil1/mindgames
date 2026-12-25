// node render.cjs <dev server address> <folder for the PNGs> <width> [season numbers]
// Then turn them into webp: python3 -c "from PIL import Image; ..." (see the README one folder up).
const { chromium } = require('playwright')
const fs = require('fs')
;(async () => {
  const [, , base, out, width, ...only] = process.argv
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const p = await b.newPage({ viewport: { width: 1200, height: 700 } })
  p.on('pageerror', (e) => console.log('ERR', e.message))
  p.on('console', (m) => m.type() === 'error' && console.log('ERR', m.text()))
  await p.goto(`${base}/scripts/farm-assets/villages/index.html`)
  await p.waitForFunction(() => window.draw, null, { timeout: 30000 })
  for (const s of only.length ? only.map(Number) : [0, 1, 2, 3, 4, 5, 6, 7]) {
    const r = await p.evaluate(([s, w]) => window.draw(s, w), [s, Number(width)])
    fs.writeFileSync(`${out}/village-${s + 1}.png`, Buffer.from(r.url.split(',')[1], 'base64'))
    fs.writeFileSync(`${out}/village.json`, JSON.stringify({ stops: r.stops, road: r.road, height: r.height }))
    console.log(s + 1, r.height)
  }
  await b.close()
})()
