import R from '@dimforge/rapier3d-compat'
import prizes from './prizes.json' with { type: 'json' }
import { Quaternion, Vector3 } from 'three'

export const settings = {
  step: 1 / 120,
  speed: 1.65,
  acceleration: 15,
  top: 5.04,
  open: 0.68,
  lower: 0.93,
  close: 0.52,
  lift: 1.08,
  release: 0.56,
  strength: 16,
  captureRadius: 0.198,
  breakDistance: 0.129,
  camera: [5.6, 8.15, 18.8],
  maxDpr: 2,
  shadow: 2048,
}
export { prizes }
export const ready = R.init()
const { step: dt, top, open } = settings
const clamp = (x: number, limit: number) => Math.max(-limit, Math.min(limit, x))
const smooth = (v: number) => v * v * (3 - 2 * v)
const vec = (v: R.Vector) => new Vector3(v.x, v.y, v.z)
const hole = { x: -1.465, z: 1.15 }
export const floor = (x: number, z: number) =>
  z < -0.741 ? 2.763 : z < 0.428 ? 2.538 : x < -0.75 ? 0.61 : 2.374
type Prize = (typeof prizes)[number]
export type Item = { body: R.RigidBody; def: Prize; entered: boolean }
const Y = new Vector3(0, 1, 0)
const links = [
  [0, 0, 0.32, -0.48],
  [0.32, -0.48, 0.157, -0.815],
  [0.157, -0.815, -0.067, -0.917],
]
const dirs = [30, 150, 270].map(
  (a) => new Vector3(Math.cos((a * Math.PI) / 180), 0, -Math.sin((a * Math.PI) / 180)),
)
export type Phase = 'ready' | 'lower' | 'close' | 'lift' | 'carry' | 'release'
export class Game {
  world = new R.World({ x: 0, y: -9.81, z: 0 })
  items: Item[] = []
  keys = new Set<string>()
  joystick = { x: 0, z: 0 }
  x = 0.49
  z = -0.14
  y = top
  vx = 0
  vz = 0
  tiltX = 0
  tiltZ = 0
  swing = new Vector3()
  phase: Phase = 'ready'
  time = 0
  depth = 0
  angles = [open, open, open]
  fingers: R.Collider[][] = []
  sensor: R.Collider
  entry: R.Collider
  grip?: { item: Item; offset: Vector3; force: number }
  flap = 0
  slips = 0
  collected: string[] = []
  free = false
  aiming = false
  drag?: { item: Item; target: Vector3 }
  sound: (kind: string, level?: number) => void = () => {}
  constructor(owned: string[] = [], free = false, shuffle = 0) {
    this.free = free
    const w = this.world
    w.timestep = dt
    w.numSolverIterations = 7
    const wall = (x: number, y: number, z: number, a: number, b: number, c: number, sensor = false) =>
      w.createCollider(
        R.ColliderDesc.cuboid(a, b, c).setTranslation(x, y, z).setSensor(sensor).setFriction(0.78),
      )
    this.entry = wall(hole.x, 2.04, hole.z, 0.64, 0.069, 0.65, true)
    this.sensor = wall(hole.x, 0.79, hole.z, 0.659, 0.123, 0.66, true)
    if (free) {
      w.gravity = { x: 0, y: 0, z: 0 }
      for (const sign of [-1, 1]) {
        wall(sign * 2.81, 3.6, 0, 0.1, 5, 2)
        wall(0, 3.65 + sign * 3.19, 0, 3, 0.1, 2)
        wall(0, 3.6, sign * 0.92, 3, 5, 0.1)
      }
    } else {
      wall(0, 2.513, -1.325, 2.25, 0.25, 0.584)
      wall(0, 2.288, -0.1565, 2.25, 0.25, 0.5845)
      wall(0.748, 2.124, 1.18, 1.5, 0.25, 0.752)
      for (const sign of [-1, 1]) {
        wall(2.316 * sign, 4, 0, 0.1, 3.8, 2.1)
        wall(0, 4, 1.99 * sign, 2.3, 3.8, 0.066)
      }
      wall(-0.732, 1.583, 1.178, 0.03, 1.074, 0.748)
      wall(-1.467, 1.576, 0.422, 0.735, 1.074, 0.029)
      wall(-1.467, 0.51, 1.17, 0.76, 0.1, 0.78)
      wall(0, 6.3, 0, 2.3, 0.1, 2)
      this.fingers = dirs.map(() =>
        links.map(([a, b, c, d]) => {
          const body = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
          return w.createCollider(
            R.ColliderDesc.capsule(Math.hypot(c - a, d - b) / 2, 0.054).setSensor(true),
            body,
          )
        }),
      )
    }
    const remaining = prizes.filter((d) => free || !owned.includes(d.id))
    for (const [i, d] of remaining.entries()) {
      const slot = shuffle ? prizes[(i * 5 + shuffle) % 12] : d
      const [a, b, c] = d.shape
      const { x, z } = slot
      const pos = free
        ? new Vector3(((i % 3) - 1) * 1.73, 5.92 - Math.floor(i / 3) * 1.49, 0)
        : new Vector3(x, floor(x, z) + b + 0.028, z)
      const body = w.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(pos.x, pos.y, pos.z)
          .setRotation(new Quaternion().setFromAxisAngle(Y, (slot.turn * Math.PI) / 180))
          .setCcdEnabled(true)
          .setLinearDamping(free ? 0.26 : 0.53)
          .setAngularDamping(free ? 0.52 : 2.65),
      )
      const bevel = ['puzzle', 'console', 'mystery'].includes(d.id) ? 0.06 : Math.min(a, b, c) * 0.48
      const shape =
        d.id === 'basket' || d.id === 'capture'
          ? R.ColliderDesc.ball(a)
          : R.ColliderDesc.roundCuboid(a - bevel, b - bevel, c - bevel, bevel)
      w.createCollider(
        shape
          .setMass(d.mass)
          .setFriction(d.mu)
          .setRestitution(free ? 0.8 : d.bounce),
        body,
      )
      this.items.push({ body, def: d, entered: false })
    }
  }
  grab() {
    if (this.free) return
    if (this.phase === 'carry') {
      this.grip = undefined
      this.vx = this.vz = 0
      this.setPhase('release')
      return
    }
    if (this.phase !== 'ready') return
    this.vx = this.vz = 0
    this.depth = Math.max(2.374, floor(this.x, this.z)) + 0.986
    this.setPhase('lower')
  }
  setPhase(phase: Phase) {
    if (phase === 'lower') this.aiming = false
    this.phase = phase
    this.time = 0
    this.sound(phase)
  }
  clear() {
    this.keys.clear()
    this.joystick.x = this.joystick.z = 0
    this.vx = this.vz = 0
    this.drag = undefined
  }
  drive() {
    const on = (s: string) => Number(this.keys.has(s))
    const dx = this.keys.size ? on('d') - on('a') : this.joystick.x,
      dz = this.keys.size ? on('s') - on('w') : this.joystick.z
    const mag = Math.max(1, Math.hypot(dx, dz))
    const speed = (this.phase === 'carry' ? settings.speed * 0.7 : settings.speed) / mag
    const ax = (dx * speed - this.vx) * dt * settings.acceleration
    const az = (dz * speed - this.vz) * dt * settings.acceleration
    if ((dx || dz) && !this.vx && !this.vz) this.sound('move')
    this.vx += ax
    this.vz += az
    this.x = clamp(this.x + this.vx * dt, 1.607)
    this.z = clamp(this.z + this.vz * dt, 1.197)
    this.swing.x = this.swing.x * 0.94 - ax * 0.022
    this.swing.z = this.swing.z * 0.94 - az * 0.022
    if (Math.hypot(this.vx, this.vz) < 0.002) this.vx = this.vz = 0
  }
  // Sensor capsules follow the same hinge transforms as the exported links.
  articulate() {
    this.fingers.forEach((finger, i) => {
      // Fold only the outside tine near the frame.
      const side = dirs[i].x * this.x > 0 ? Math.abs(this.x) : 0
      const edge = dirs[i].z > 0 ? this.z : 0
      const limit = Math.max(0.36, open - 2.4 * Math.max(0, side - 1.47, edge - 1.084))
      if (this.phase === 'ready') this.angles[i] = Math.min(limit, this.angles[i] + dt * 2)
      else this.angles[i] = Math.min(limit, this.angles[i])
      const a = this.angles[i],
        s = Math.sin(a),
        c = Math.cos(a)
      const point = (u: number, v: number) =>
        dirs[i]
          .clone()
          .multiplyScalar(0.17 + u * c - v * s)
          .add(new Vector3(this.x, this.y + u * s + v * c, this.z))
          .add(this.swing)
      finger.forEach((col, j) => {
        const [x, y, u, v] = links[j],
          start = point(x, y),
          end = point(u, v)
        const rb = col.parent()!
        rb.setNextKinematicRotation(
          new Quaternion().setFromUnitVectors(Y, end.clone().sub(start).normalize()),
        )
        rb.setNextKinematicTranslation(start.lerp(end, 0.5))
      })
    })
  }
  // Torque-limited pads: resolve shallow contacts without kinematic crushing.
  contacts() {
    const stopped = [false, false, false]
    for (const item of this.items) {
      const { body, def } = item
      const delta = vec(body.translation()).sub(new Vector3(this.x, this.y, this.z))
      const radius = Math.hypot(delta.x, delta.z)
      if (radius > 1.32 || delta.y < -1.53 || delta.y > 0) continue
      let hits = 0
      this.fingers.forEach((finger, i) => {
        for (const pad of finger.slice(1)) {
          const contact = pad.contactCollider(body.collider(0), 0)
          if (!contact) continue
          const n = vec(contact.normal1)
          const v = vec(body.linvel())
          const impulse = Math.min(0.063, Math.max(0, -contact.distance * 3 - v.dot(n) * 0.1))
          const friction = v
            .addScaledVector(n, -v.dot(n))
            .multiplyScalar(-0.18)
            .clampLength(0, impulse * def.mu)
          body.applyImpulseAtPoint(
            friction.addScaledVector(n, impulse).multiplyScalar(def.mass),
            contact.point2,
            true,
          )
          if (this.phase === 'close' && n.dot(dirs[i]) <= 0 && radius < 0.48) {
            hits++
            stopped[i] = true
          }
          break
        }
      })
      if (hits >= 2 && radius < settings.captureRadius && delta.y < -0.38 && delta.y > -0.867 && !this.grip) {
        const alignment = 1 - (radius / settings.captureRadius) ** 2
        const force = (settings.strength * alignment * (0.32 + def.mu) * hits) / 3
        this.grip = { item, offset: delta, force }
      }
    }
    if (this.phase === 'close') {
      for (let i = 0; i < 3; i++)
        if (!stopped[i]) this.angles[i] = Math.max(0, this.angles[i] - (open * dt) / (settings.close * 0.86))
    }
  }
  pull(item: Item, target: Vector3, velocity: Vector3, limit: number) {
    const body = item.body
    const diff = target.clone().sub(vec(body.translation()))
    const force = diff
      .clone()
      .multiplyScalar(1350)
      .addScaledVector(velocity.sub(vec(body.linvel())), 69)
    if (!this.free) force.y += 9.81
    body.applyImpulse(force.multiplyScalar(body.mass()).clampLength(0, limit).multiplyScalar(dt), true)
    if (!this.free) {
      body.setAngvel(vec(body.angvel()).multiplyScalar(0.83), true)
      if (diff.length() > settings.breakDistance) {
        this.grip = undefined
        this.slips++
      }
    }
  }
  tick() {
    const last = new Vector3(this.x, this.y, this.z)
    this.flap = Math.max(0, this.flap - dt * 1.35)
    this.time += dt
    const phase = this.phase
    if (this.free) {
      if (this.drag) this.pull(this.drag.item, this.drag.target, new Vector3(), 32)
    } else {
      if (phase === 'ready' || phase === 'carry') this.drive()
      else {
        this.swing.multiplyScalar(0.93)
        const t = Math.min(1, this.time / settings[phase]),
          k = smooth(t)
        if (phase === 'lower') {
          this.y = top + (this.depth - top) * k
          if (t === 1) this.setPhase('close')
        }
        if (phase === 'close' && t === 1) this.setPhase('lift')
        if (phase === 'lift') {
          this.y = this.depth + (top - this.depth) * k
          if (t === 1) this.setPhase(this.grip ? 'carry' : 'ready')
        }
        if (phase === 'release') {
          this.angles = this.angles.map((a) => Math.min(open, a + (open * dt) / 0.32))
          if (t === 1) this.setPhase('ready')
        }
      }
      this.tiltX += (this.vx / settings.speed - this.tiltX) * 0.14
      this.tiltZ += (this.vz / settings.speed - this.tiltZ) * 0.14
      this.articulate()
      if (this.grip) {
        const pos = new Vector3(this.x, this.y, this.z)
        this.pull(
          this.grip.item,
          pos.clone().add(this.swing).add(this.grip.offset),
          pos.sub(last).divideScalar(dt),
          this.grip.force,
        )
      }
      if (this.phase === 'carry' && !this.grip) this.setPhase('ready')
    }
    this.world.step()
    if (phase === 'lower' || phase === 'close') this.contacts()
    for (const item of [...this.items]) {
      const { body, def } = item
      if (body.isSleeping()) continue
      const speed = vec(body.linvel()).length()
      if (speed > 1.1)
        this.world.contactPairsWith(body.collider(0), () => this.sound('hit', Math.min(speed / 6, 1)))
      if (this.free) continue
      if (!item.entered && this.world.intersectionPair(this.entry, body.collider(0))) {
        item.entered = true
        this.sound('drop')
      }
      if (item.entered && this.world.intersectionPair(this.sensor, body.collider(0))) {
        this.flap = 1
        this.collected.push(def.id)
        this.items.splice(this.items.indexOf(item), 1)
        if (this.grip?.item === item) this.grip = undefined
        this.world.removeRigidBody(body)
        this.sound('win')
      }
    }
  }
}
