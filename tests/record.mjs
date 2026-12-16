import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
mkdirSync('.work', { recursive: true })
const browser = await chromium.launch({
  args: ['--enable-gpu', '--use-angle=d3d11', '--force_high_performance_gpu'],
})
const size = { width: 1440, height: 900 }
const page = await browser.newPage({ viewport: size, recordVideo: { dir: '.work', size } })
const start = Date.now()
try {
  await page.goto('http://127.0.0.1:5176')
  await page.waitForFunction(() => window.claw && !document.querySelector('.loading'))
  await page.waitForTimeout(1200)
  const trim = (Date.now() - start) / 1000 - 0.75
  for (const [k, goal] of [
    ['w', -0.72],
    ['s', -0.23],
    ['a', -0.23],
    ['d', 0.39],
  ]) {
    await page.keyboard.down(k)
    await page.waitForFunction(
      ([k, v]) => ({ w: claw.z < v, s: claw.z > v, a: claw.x < v, d: claw.x > v })[k],
      [k, goal],
      { timeout: 2600 },
    )
    await page.keyboard.up(k)
    await page.waitForTimeout(260)
  }
  await page.mouse.click(775, 631)
  await page.getByLabel('Release prize').waitFor()
  await page.keyboard.down('a')
  await page.waitForFunction(() => claw.x < -1.38)
  await page.keyboard.up('a')
  await page.keyboard.down('s')
  await page.waitForFunction(() => claw.z > 1.04)
  await page.keyboard.up('s')
  await page.waitForFunction(() => Math.hypot(claw.vx, claw.vz) < 0.06)
  await page.keyboard.press('Space')
  await page.getByText('Back to claw').waitFor({ timeout: 13000 })
  await page.waitForTimeout(2050)
  await page.getByText('Back to claw').click()
  await page.waitForTimeout(1850)
  await page.close()
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-ss',
    String(trim),
    '-i',
    await page.video().path(),
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '16',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    'review/gameplay.mp4',
  ])
} finally {
  await browser.close()
}
