import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import prizes from '../src/prizes.json' with { type: 'json' }
const browser = await chromium.launch({
  args: ['--enable-gpu', '--use-angle=d3d11', '--force_high_performance_gpu'],
})
const url = 'http://127.0.0.1:5176/'
const errors = []
async function page(options) {
  const p = await browser.newPage(options)
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 250))
  })
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(12000)
  await p.goto(url)
  await loaded(p)
  return p
}
async function loaded(p) {
  await p.waitForFunction(() => window.claw && !document.querySelector('.loading'))
  await p.waitForTimeout(860)
}
async function shot(p, name) {
  await p.screenshot({ path: 'review/' + name + '.png' })
}
const press = async (p, k, ms) => {
  await p.keyboard.down(k)
  await p.waitForTimeout(ms)
  await p.keyboard.up(k)
}
const phase = (p, state) => p.waitForFunction((state) => claw.phase === state, state)
try {
  const p = await page({ viewport: { width: 1920, height: 1080 } })
  await shot(p, 'hero1080')
  assert.match(await p.locator('canvas').evaluate((el) => getComputedStyle(el).cursor), /arrow.svg/)
  await p.setViewportSize({ width: 2560, height: 1440 })
  await p.waitForTimeout(960)
  await shot(p, 'hero1440')
  await p.getByText('Sound off').click()
  await p.getByText('Sound on').click()
  await p.keyboard.down('w')
  await p.keyboard.down('a')
  await p.waitForFunction(() => claw.vx < -0.9 && claw.vz < -0.9 && claw.tiltZ < -0.4)
  await p.evaluate(() => window.dispatchEvent(new Event('blur')))
  assert(await p.evaluate(() => claw.keys.size === 0 && !claw.vx))
  await p.keyboard.up('w')
  await p.keyboard.up('a')
  await p.keyboard.down('s')
  await p.keyboard.down('d')
  await p.waitForFunction(() => claw.x > 1.6 && claw.z > 1.19)
  await p.keyboard.up('s')
  await p.keyboard.up('d')
  await p.getByLabel('Reset machine').click()
  assert(await p.evaluate(() => claw.items[0].body.translation().x < -1))
  await p.reload()
  await loaded(p)
  await p.mouse.click(1369, 1008)
  await phase(p, 'lower')
  await p.waitForFunction(() => claw.y < 4)
  await shot(p, 'lower')
  await phase(p, 'close')
  await phase(p, 'lift')
  await p.waitForFunction(() => claw.y > 4.8 && claw.grip)
  await shot(p, 'lift')
  await phase(p, 'travel')
  await p.waitForFunction(() => claw.time > 0.77)
  await shot(p, 'travel')
  await phase(p, 'release')
  await p.waitForFunction(() => claw.items.some((t) => t.entered))
  await shot(p, 'chute')
  await p.getByText('Back to claw').waitFor()
  await p.waitForTimeout(820)
  await shot(p, 'reveal')
  await p.mouse.move(1344, 695)
  await p.mouse.down()
  await p.mouse.move(1480, 724, { steps: 6 })
  await p.mouse.up()
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage['claw.collection.1'])), ['ghost'])
  await p.getByText('Back to claw').click()
  await phase(p, 'ready')
  await p.keyboard.press('Space')
  await phase(p, 'close')
  await shot(p, 'empty-close')
  await phase(p, 'travel')
  await shot(p, 'miss')
  assert(await p.evaluate(() => !claw.grip && claw.items.length === 11))
  await phase(p, 'ready')
  console.log('Passed keys, focus, reset, sound, physical GRAB, delivery, inspection, miss')
  await p.reload()
  await loaded(p)
  assert.equal(await p.evaluate(() => claw.items.length), 11)
  await p.getByText('Collection', { exact: true }).click()
  await p.waitForTimeout(700)
  await shot(p, 'collection')
  await p.getByLabel('Ghost').click()
  await p.keyboard.press('Escape')
  p.once('dialog', (d) => d.accept())
  await p.getByText('Reset collection').click()
  await p.waitForFunction(() => claw.items.length === 12)
  // Exercise unlock without writing test data to the player's browser profile.
  await p.evaluate(
    (ids) => localStorage.setItem('claw.collection.1', JSON.stringify(ids)),
    prizes.map((d) => d.id),
  )
  await p.reload()
  await loaded(p)
  await p.getByText('Free mode', { exact: true }).click()
  await p.waitForTimeout(1700)
  await shot(p, 'free')
  await p.mouse.move(1280, 586)
  await p.mouse.down()
  assert(await p.evaluate(() => !!claw.drag))
  await p.mouse.move(1510, 610, { steps: 10 })
  await p.mouse.up()
  await p.waitForTimeout(300)
  assert(await p.evaluate(() => claw.items[4].body.translation().x > 0.25))
  await p.getByLabel('Reset machine').click()
  await p.getByText('Exit Free Mode').click()
  await p.getByText('Play again').click()
  assert(
    await p.evaluate(
      () => claw.items.length === 12 && JSON.parse(localStorage['claw.collection.1']).length === 12,
    ),
  )
  console.log('Passed persistence, reset collection, Free Mode drag, reset, exit and replay')
  await p.close()
  const m = await page({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  await shot(m, 'mobile')
  const btn = await m.getByLabel('Move left').boundingBox()
  const cdp = await m.context().newCDPSession(m)
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: btn.x + 10, y: btn.y + 10 }],
  })
  await m.waitForFunction(() => claw.x < 0.34)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await m.reload()
  await loaded(m)
  await m.getByLabel('Grab', { exact: true }).tap()
  await m.getByText('Back to claw').waitFor()
  await m.getByText('Back to claw').tap()
  await m.getByText('Collection', { exact: true }).tap()
  await m.getByLabel('Close collection').tap()
  assert(await m.evaluate(() => document.documentElement.scrollHeight === innerHeight && !claw.keys.size))
  assert.deepEqual(errors, [])
  console.log('Passed touch, reduced motion and collection dismissal. No browser errors.')
} finally {
  if (errors.length) console.log(errors)
  await browser.close()
}
