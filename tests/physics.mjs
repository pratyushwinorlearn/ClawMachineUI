import assert from 'node:assert/strict'
import { Game, prizes, ready, settings } from '../src/game.ts'
await ready
function advance(game, n) {
  for (let i = 0; i < n; i++) game.tick()
}
function attempt(def, offset = 0) {
  const g = new Game()
  advance(g, 120)
  g.x = def.x + offset
  g.z = def.z
  advance(g, 5)
  const phases = new Set()
  g.grab()
  let held = false,
    entered = false,
    peak = 0
  for (let i = 0; i < 845; i++) {
    phases.add(g.phase)
    g.tick()
    if (g.grip) {
      held = true
      peak = Math.max(peak, g.grip.item.body.translation().y)
    }
    entered ||= g.items.some((t) => t.entered)
    if (g.collected.length) assert(entered)
    if (i === 30) {
      g.grab()
      assert(g.time > 0.2, 'duplicate grab restarted a cycle')
    }
  }
  assert.deepEqual([...phases], ['lower', 'close', 'lift', 'travel', 'release', 'return', 'ready'])
  const result = { ids: g.collected, slips: g.slips, held, peak }
  g.world.free()
  return result
}
for (const d of prizes) {
  const run = attempt(d)
  assert.deepEqual(run.ids, [d.id], d.name)
  assert(run.held && run.peak > 4)
  console.log('Delivered', d.name)
}
assert.equal(attempt(prizes[2], -0.22).slips, 1)
assert.deepEqual(attempt(prizes[2], -0.39).ids, [])
// Brake just before reaching the target to allow for carriage inertia.
function playThrough() {
  const g = new Game()
  advance(g, 140)
  for (const d of prizes) {
    const t = g.items.find((t) => t.def === d)
    assert(t)
    const target = t.body.translation()
    for (let i = 0; i < 420; i++) {
      g.keys.clear()
      const dx = target.x - g.x - g.vx * 0.056,
        dz = target.z - g.z - g.vz * 0.056
      if (Math.abs(dx) > 0.015) g.keys.add(dx > 0 ? 'd' : 'a')
      if (Math.abs(dz) > 0.015) g.keys.add(dz > 0 ? 's' : 'w')
      g.tick()
      if (!g.keys.size) break
    }
    g.keys.clear()
    advance(g, 65)
    g.grab()
    advance(g, 850)
    assert.equal(g.collected.at(-1), d.id)
  }

  assert.deepEqual(
    g.collected,
    prizes.map((d) => d.id),
  )
  g.world.free()
  console.log('All twelve collected in one continuous game')
}
playThrough()
const g = new Game(['duck'])
assert.equal(g.items.length, 11)
g.keys.add('a')
g.keys.add('w')
advance(g, 50)
assert(Math.abs(Math.hypot(g.vx, g.vz) - settings.speed) < 0.01)
advance(g, 260)
assert(g.x >= -1.61 && g.z >= -1.2)
g.clear()
advance(g, 75)
assert.equal(g.vx, 0)
g.world.free()
const f = new Game([], true)
const body = f.items[0].body
body.setLinvel({ x: 3, y: 0, z: 0 }, true)
advance(f, 70)
assert(f.items[1].body.linvel().x > 0, 'object collision')
f.world.free()
console.log('Passed grip, miss, slip, sensors, motion, collision and bounds checks')
