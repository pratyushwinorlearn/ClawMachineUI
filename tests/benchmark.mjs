import { chromium } from 'playwright'
import { preview } from 'vite'
import { execFile } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const server = await preview({ preview: { host: '127.0.0.1', port: 4176, strictPort: true } })
const browser = await chromium.launch({
  args: ['--enable-gpu', '--use-angle=d3d11', '--force_high_performance_gpu'],
})
const stats = []
const round = (n) => Number(n.toFixed(2))
try {
  for (const [width, height] of [
    [1920, 1080],
    [2560, 1440],
  ]) {
    const p = await browser.newPage({ viewport: { width, height } })
    await p.goto('http://127.0.0.1:4176/')
    await p.waitForSelector('canvas')
    await p.waitForSelector('.loading', { state: 'detached' })
    await p.waitForTimeout(1750)
    const renderer = await p.evaluate(() => {
      const gl = document.querySelector('canvas').getContext('webgl2')
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    })
    const cdp = await p.context().newCDPSession(p)
    const swaps = [],
      gpu = []
    cdp.on('Tracing.dataCollected', ({ value }) => {
      for (const e of value) if (e.name === 'Display::DrawAndSwap' && e.ph === 'X') swaps.push(e.ts)
    })
    const sample = () =>
      execFile(
        'nvidia-smi',
        ['--query-gpu=utilization.gpu,memory.used,power.draw', '--format=csv,noheader,nounits'],
        { windowsHide: true },
        (err, out) => {
          if (!err) gpu.push(out.trim().split(',').map(Number))
        },
      )
    const timer = setInterval(sample, 1000)
    await cdp.send('Tracing.start', { categories: 'viz' })
    const buffers = []
    for (const k of 'adswdaws') {
      await p.keyboard.down(k)
      await p.waitForTimeout(810)
      await p.keyboard.up(k)
      buffers.push(await p.evaluate(() => document.querySelector('canvas').width))
    }
    const done = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve))
    await cdp.send('Tracing.end')
    await done
    clearInterval(timer)
    await p.close()
    swaps.sort((a, b) => a - b)
    const gaps = swaps
      .slice(1)
      .map((t, i) => (t - swaps[i]) / 1000)
      .sort((a, b) => a - b)
    if (gaps.length < 10) throw Error('Missing compositor events')
    const mean = gaps.reduce((a, b) => a + b) / gaps.length
    const result = {
      width,
      height,
      browser: browser.version(),
      renderer,
      buffers,
      frames: swaps.length,
      seconds: round((mean * gaps.length) / 1000),
      swapsPerSecond: round(1000 / mean),
      meanMs: round(mean),
      p50: gaps[Math.floor(gaps.length * 0.5)],
      p95: gaps[Math.floor(gaps.length * 0.95)],
      p99: gaps[Math.floor(gaps.length * 0.99)],
      maxMs: gaps.at(-1),
      gpu,
    }
    stats.push(result)
    console.log(result)
  }
  writeFileSync('review/benchmark.json', JSON.stringify(stats, null, 2))
} finally {
  await browser.close()
  server.httpServer.close()
}
