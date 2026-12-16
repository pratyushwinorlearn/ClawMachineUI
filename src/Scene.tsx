import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Environment, Lightformer, useGLTF, useTexture } from '@react-three/drei'
import * as T from 'three'
import { gsap } from 'gsap'
import { Game, prizes, settings, floor } from './game.ts'

export type Props = {
  game: Game
  paused: boolean
  inspect: string
  angle: number
  reduced: boolean
  onReady: () => void
  onWin: (id: string) => void
  onGrab: () => void
}
function Studio() {
  return (
    <>
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#606060']} />
        <Lightformer position={[-4, 4, 2]} scale={[4, 7, 1]} rotation-y={1.2} intensity={3.7} />
        <Lightformer position={[5, 2, 1]} scale={[2, 8, 1]} rotation-y={-1.4} intensity={3.1} />
        <Lightformer position={[0, 6, 0]} scale={[7, 6, 1]} rotation-x={Math.PI / 2} intensity={2.2} />
        <Lightformer position={[0, 0, -6]} scale={[11, 5, 1]} intensity={1.25} />
        <Lightformer position={[1, 1, 5]} rotation-y={Math.PI} scale={[6, 1.75, 1]} intensity={1.32} />
        <Lightformer position={[0, -4, 0]} scale={[12, 11, 1]} rotation-x={-Math.PI / 2} intensity={0.43} />
      </Environment>
      <directionalLight position={[0, 4.1, 6]} intensity={0.82} />
      <directionalLight
        position={[-4, 9, 5]}
        intensity={1.05}
        castShadow
        shadow-mapSize={[settings.shadow, settings.shadow]}
        shadow-normalBias={0.012}
        shadow-bias={-0.00018}
        shadow-camera-left={-5.5}
        shadow-camera-right={5.5}
        shadow-camera-top={8}
        shadow-camera-bottom={-3}
        shadow-radius={6}
      />
      <directionalLight position={[2, 3, -4]} intensity={0.68} />
    </>
  )
}
function softShadow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const fill = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (const [t, a] of [
    [0, 1],
    [0.31, 0.84],
    [0.53, 0.45],
    [0.8, 0.077],
    [1, 0],
  ])
    fill.addColorStop(t, 'rgba(0,0,0,' + a + ')')
  ctx.fillStyle = fill
  ctx.fillRect(0, 0, 256, 256)
  return new T.CanvasTexture(canvas)
}
function Shadow({
  texture,
  scale,
  alpha,
  x = 0,
  y = 0.003,
  z = 0,
}: {
  texture: T.Texture
  scale: number
  alpha: number
  x?: number
  y?: number
  z?: number
}) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[x, y, z]}>
      <planeGeometry args={[scale, scale * 0.8]} />
      <meshBasicMaterial map={texture} transparent opacity={alpha} depthWrite={false} />
    </mesh>
  )
}
const up = new T.Vector3(0, 1, 0),
  down = new T.Vector3(0, -1, 0)
const buttonStart = new T.Vector3(1.167, 2.243, 2.485)
const joystickCenter = new T.Vector3(-1.23, 2.797, 2.45)
const swing = new T.Vector3()
const point = new T.Vector3()
const dragPlane = new T.Plane(new T.Vector3(0, 0, 1), 0)
export function Scene({ game: g, paused, inspect, angle, reduced, onReady, onWin, onGrab }: Props) {
  const { camera, gl, size, invalidate, setDpr } = useThree()
  const machine = useGLTF('/models/machine.glb')
  const toys = useGLTF('/models/toys.glb')
  const [coat, pebble, lathe] = useTexture([
    '/textures/powder.png',
    '/textures/pebble.png',
    '/textures/lathe.png',
  ])
  const n = machine.nodes
  const stage = useRef<T.Group>(null!),
    target = useRef<T.Group>(null!),
    hero = useRef<T.Group>(null!)
  const cursor = useRef({ down: false, x: 0, y: 0 })
  const aotex = useMemo(softShadow, [])
  const sheen = useMemo(() => {
    const surface = document.createElement('canvas')
    surface.width = surface.height = 512
    const ctx = surface.getContext('2d')!
    const stripe = ctx.createLinearGradient(0, 0, 510, 192)
    for (const [t, a] of [
      [0, 0.19],
      [0.16, 0.04],
      [0.18, 0.135],
      [0.225, 0.16],
      [0.227, 0.008],
      [0.35, 0.005],
      [0.51, 0.11],
      [0.512, 0],
      [0.91, 0],
      [0.98, 0.16],
      [1, 0.02],
    ]) {
      stripe.addColorStop(t, 'rgba(255,255,255,' + a + ')')
    }
    ctx.fillStyle = stripe
    ctx.fillRect(0, 0, 512, 512)
    const map = new T.CanvasTexture(surface)
    const pane = new T.Mesh(
      new T.PlaneGeometry(4.32, 3.9),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    )
    pane.position.z = 0.026
    pane.renderOrder = 5
    return pane
  }, [])
  const models = useMemo(() => prizes.map((p) => toys.nodes[p.id].clone()), [toys])
  const shadows = useMemo(() => models.map(() => new T.Group()), [models])
  const specimen = useMemo(() => {
    if (!inspect) return
    const obj = toys.nodes[inspect].clone()
    obj.position.set(0, 0, 0)
    obj.rotation.set(0, 0, 0)
    return obj
  }, [inspect, toys])
  const timer = useRef({ acc: 0, active: 0, budget: 0, frames: 0, screen: false })
  useLayoutEffect(() => {
    for (const [i, t] of [coat, pebble, lathe].entries()) {
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.repeat.setScalar(i ? 2 : 3)
      t.flipY = false
      t.anisotropy = 4
      t.needsUpdate = true
    }
    for (const mat of [
      ...Object.values(machine.materials),
      ...Object.values(toys.materials),
    ] as T.MeshStandardMaterial[]) {
      if (['Porcelain powder coat', 'Graphite', 'Elastomer', 'Lime', 'Jade', 'Citron'].includes(mat.name)) {
        mat.normalMap = coat
        mat.normalScale.setScalar(mat.name === 'Porcelain powder coat' ? 0.61 : 0.42)
      }
      if (mat.name === 'Leather') mat.normalMap = pebble
      if (mat.name === 'Brushed aluminium') mat.normalMap = lathe
      if (mat.name === 'Glass') {
        mat.transparent = true
        mat.depthWrite = false
        mat.opacity = 0.061
        mat.envMapIntensity = 1.7
      }
      if (mat.name === 'Amethyst') {
        mat.opacity = 0.956
        mat.depthWrite = true
        mat.color.lerp(new T.Color('#b698ff'), 0.22)
      }
      if (mat.name === 'Mirror') mat.envMapIntensity = 1.48
      mat.needsUpdate = true
    }
    machine.scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.receiveShadow = o.material.name !== 'Glass'
        o.castShadow =
          o.receiveShadow && !n.MACHINE_BODY.getObjectById(o.id) && !n.GANTRY_Z.getObjectById(o.id)
        if (o.material.name === 'Glass') o.renderOrder = 4
      }
    })
    for (const model of models)
      model.traverse((o) => {
        o.castShadow = o.receiveShadow = true
      })
    camera.near = 0.06
    camera.far = 90
    onReady()
    n.GLASS_FRONT.add(sheen)
    return () => {
      n.GLASS_FRONT.remove(sheen)
      sheen.geometry.dispose()
      sheen.material.map?.dispose()
      sheen.material.dispose()
      aotex.dispose()
    }
  }, [])
  useLayoutEffect(() => {
    const aspect = size.width / size.height
    const cam = camera as T.PerspectiveCamera
    const portrait = aspect < 1.1 && size.height > 540
    const framing = portrait ? Math.max(13.5, 7.32 / aspect) : Math.max(9.74, 8.7 / aspect)
    const center = new T.Vector3(0, portrait ? 3.11 : 3.39, 0)
    const pos = new T.Vector3(...settings.camera)
    if (angle === 1) pos.set(0, 7.1, 19)
    if (angle === 2) pos.set(0.001, 12.15, 15.45)
    if (g.free) {
      pos.set(0, 3.65, 18)
      center.y = 3.65
    }
    if (inspect) {
      pos.set(0, 3.78, 5)
      center.y = 3.65
    }
    const span = inspect ? Math.max(2.45, 1.49 / aspect) : g.free ? Math.max(8.4, 6 / aspect) : framing
    const fov = T.MathUtils.radToDeg(2 * Math.atan(span / (2 * pos.distanceTo(center))))

    const apply = () => {
      if (inspect) cam.setViewOffset(size.width, size.height, 0, size.height * 0.063, size.width, size.height)
      else cam.clearViewOffset()
      cam.lookAt(inspect || g.free || angle ? 0 : -0.173, center.y, 0)
      cam.updateProjectionMatrix()
      invalidate()
    }
    const duration = !timer.current.screen || reduced || inspect || g.free || cam.position.z < 7 ? 0 : 0.6
    const anim = gsap
      .timeline({ onUpdate: apply })
      .to(cam.position, { x: pos.x, y: pos.y, z: pos.z, duration, ease: 'power2.inOut' })
      .to(cam, { fov, duration, ease: 'power2.inOut' }, 0)
    if (!duration) anim.progress(1)
    timer.current.screen = true
    return () => {
      anim.kill()
    }
  }, [size, inspect, g.free, angle, reduced])
  useLayoutEffect(() => {
    const anim = gsap.timeline({ onUpdate: invalidate })
    if (g.free) {
      anim
        .to(n.GLASS_FRONT.position, { x: -4.63, duration: reduced ? 0 : 0.42 })
        .to(stage.current.position, { x: -22, duration: reduced ? 0 : 0.66, ease: 'power3.inOut' })
        .fromTo(
          hero.current.scale,
          { x: 0.01, y: 0.01, z: 0.01 },
          { x: 1, y: 1, z: 1, duration: reduced ? 0 : 0.51 },
          reduced ? 0 : 0.71,
        )
    } else {
      stage.current.position.x = n.GLASS_FRONT.position.x = 0
      hero.current.scale.setScalar(1)
    }
    return () => {
      anim.kill()
    }
  }, [g.free])
  useLayoutEffect(() => {
    if (!specimen) return
    const scale = prizes.find((p) => p.id === inspect)!.zoom
    const tween = gsap.fromTo(
      specimen.scale,
      { x: 0.18, y: 0.18, z: 0.18 },
      {
        x: scale,
        y: scale,
        z: scale,
        duration: reduced ? 0 : 0.71,
        ease: 'power3.out',
        onUpdate: invalidate,
      },
    )
    specimen.rotation.set(0.15, 0.26, 0)
    return () => {
      tween.kill()
    }
  }, [specimen])
  useEffect(() => {
    const el = gl.domElement
    function start(e: PointerEvent) {
      if (specimen) cursor.current = { down: true, x: e.clientX, y: e.clientY }
    }
    function move(e: PointerEvent) {
      if (specimen && cursor.current.down) {
        const c = cursor.current
        specimen.rotation.y += (e.clientX - c.x) * 0.011
        specimen.rotation.x += (e.clientY - c.y) * 0.011
        c.x = e.clientX
        c.y = e.clientY
        invalidate()
      }
      if (g.drag) {
        const mouse = new T.Vector2((e.clientX / size.width) * 2 - 1, 1 - (e.clientY / size.height) * 2)
        const ray = new T.Raycaster()
        ray.setFromCamera(mouse, camera)
        ray.ray.intersectPlane(dragPlane, g.drag.target)
        invalidate()
      }
    }
    function stop() {
      cursor.current.down = false
      g.drag = undefined
    }
    el.addEventListener('pointerdown', start)
    el.addEventListener('pointerleave', releaseJoystick)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    window.addEventListener('blur', stop)
    return () => {
      el.removeEventListener('pointerdown', start)
      el.removeEventListener('pointerleave', releaseJoystick)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      window.removeEventListener('blur', stop)
    }
  }, [g, specimen, size])
  useFrame((_, delta) => {
    if (document.hidden) return
    const dt = Math.min(delta, 0.066)
    if (specimen) {
      if (!cursor.current.down && !reduced) {
        specimen.rotation.y += 0.237 * dt
        invalidate()
      }
      return
    }
    if (paused) return
    const t = timer.current
    t.acc += dt
    while (t.acc >= settings.step) {
      g.tick()
      t.acc -= settings.step
    }
    if (g.collected.length) onWin(g.collected.shift()!)
    const { x, y, z } = g
    n.GANTRY_X.position.z = z
    n.CLAW_CARRIAGE.position.set(x, 6.063, z)
    n.SPOOL.rotation.x = (settings.top - y) * 11
    n.CLAW_BASE.position.set(x, y, z).add(g.swing)
    const cable = n.CLAW_CABLE
    cable.position.set(x, 5.873, z)
    swing.copy(n.CLAW_BASE.position).addScaledVector(up, 0.35).sub(cable.position)
    cable.scale.y = swing.length() / 0.49
    cable.quaternion.setFromUnitVectors(down, swing.normalize())
    g.angles.forEach((a, i) => (n['CLAW_FINGER_' + 'ABC'[i]].rotation.z = a))
    n.JOYSTICK_LEVER.rotation.set(g.tiltZ * 0.35, 0, -g.tiltX * 0.35)
    n.COLLECTION_FLAP.rotation.x = -Math.sin(Math.PI * g.flap) * 0.87
    const press =
      g.phase === 'lower' || g.phase === 'release'
        ? Math.sin(Math.PI * Math.min(1, g.time * 5))
        : 0
    n.GRAB_BUTTON.position.copy(buttonStart).addScaledVector(point.set(0, 0.927, 0.375), -0.077 * press)
    let level = floor(x, z)
    for (let i = 0; i < models.length; i++) {
      const model = models[i],
        sh = shadows[i]
      const item = g.items.find((t) => t.def === prizes[i])
      model.visible = !!item
      sh.visible = false
      if (!item) continue
      const { body, def } = item,
        p = body.translation()
      model.position.copy(p)
      model.quaternion.copy(body.rotation())
      if (g.free) continue
      const f = floor(p.x, p.z)
      if (p.y > f && f > 1) {
        sh.visible = true
        sh.position.set(p.x, f + 0.006, p.z)
        sh.scale.setScalar(1 / Math.max(1, 1 + 3 * (p.y - f - def.shape[1])))
      }
      if (Math.hypot(x - p.x, z - p.z) < Math.max(...def.shape))
        level = Math.max(level, p.y + def.shape[1] + 0.024)
    }
    target.current.visible = !g.free && g.phase === 'ready' && level > 1 && (g.aiming || angle === 2)
    target.current.position.set(x, level + 0.025, z)
    const active =
      (g.phase !== 'ready' && g.phase !== 'carry') ||
      g.keys.size ||
      g.joystick.x ||
      g.joystick.z ||
      g.vx ||
      g.vz ||
      g.drag ||
      g.items.some((t) => !t.body.isSleeping())
    if (active) t.active = 0
    else t.active += dt
    if (t.active < 0.6) invalidate()
    if (active && delta < 0.1) {
      t.budget += delta
      t.frames++
      if (t.frames >= 80) {
        const mean = t.budget / t.frames
        const dpr = gl.getPixelRatio()
        const next =
          mean > 0.023
            ? Math.max(0.75, dpr - 0.25)
            : mean < 0.0175
              ? Math.min(
                  Math.max(innerWidth < 1700 ? 1.35 : 1, devicePixelRatio),
                  settings.maxDpr,
                  dpr + 0.25,
                )
              : dpr
        if (next !== dpr) setDpr(next)
        t.frames = t.budget = 0
      }
    }
  })
  function pressButton(e: ThreeEvent<PointerEvent>) {
    if (!paused && !g.free && e.intersections.some((hit) => n.GRAB_BUTTON.getObjectById(hit.object.id)))
      onGrab()
  }
  function steer(e: ThreeEvent<PointerEvent>) {
    if (paused || g.free || e.pointerType !== 'mouse' || (g.phase !== 'ready' && g.phase !== 'carry'))
      return
    const center = joystickCenter.clone().project(camera)
    const rim = new T.Vector3(0, 0.39, 0)
      .applyQuaternion(camera.quaternion)
      .add(joystickCenter)
      .project(camera)
    const radius = rim.y - center.y
    const x = ((e.pointer.x - center.x) * size.width) / (radius * size.height)
    const z = (center.y - e.pointer.y) / radius
    const distance = Math.hypot(x, z)
    const gain = distance > 0.19 ? Math.min(1, (distance - 0.19) / 0.62) / distance : 0
    g.joystick.x = x * gain
    g.joystick.z = z * gain
    g.aiming = true
    invalidate()
  }
  function releaseJoystick() {
    g.joystick.x = g.joystick.z = 0
    invalidate()
  }
  return (
    <>
      <Studio />
      <group visible={!inspect}>
        <group ref={stage}>
          <primitive object={machine.scene} onPointerDown={pressButton} />
          {!g.free && !paused && (
            <mesh position={joystickCenter} onPointerMove={steer} onPointerOut={releaseJoystick}>
              <sphereGeometry args={[0.44, 16, 12]} />
              <meshBasicMaterial visible={false} />
            </mesh>
          )}
          <Shadow texture={aotex} scale={10} alpha={0.21} x={0.76} z={-0.29} />
          <Shadow texture={aotex} scale={7.6} alpha={0.49} />
          {[-2, 2].flatMap((x) =>
            [-1.58, 1.58].map((z) => (
              <Shadow key={x + ':' + z} x={x} z={z} texture={aotex} scale={1.31} alpha={0.77} />
            )),
          )}
          <Shadow texture={aotex} scale={11.5} x={1.61} z={-0.45} alpha={0.09} />
        </group>
        <group ref={hero}>
          {models.map((o, i) => (
            <group key={o.uuid}>
              <primitive
                object={o}
                onPointerDown={
                  g.free
                    ? (e: ThreeEvent<PointerEvent>) => {
                        e.stopPropagation()
                        const item = g.items[i]
                        dragPlane.constant = -o.position.z
                        g.drag = { item, target: o.position.clone() }
                        invalidate()
                      }
                    : undefined
                }
              />
              <primitive object={shadows[i]}>
                <Shadow texture={aotex} scale={1.39} alpha={0.6} />
              </primitive>
            </group>
          ))}
        </group>
        <group ref={target} rotation-x={-Math.PI / 2}>
          <mesh>
            <ringGeometry args={[0.132, 0.151, 48]} />
            <meshBasicMaterial color="#171717" side={T.DoubleSide} />
          </mesh>
          <mesh>
            <ringGeometry args={[0.107, 0.132, 48]} />
            <meshBasicMaterial color="white" side={T.DoubleSide} />
          </mesh>
        </group>
      </group>
      {specimen && (
        <group position={[0, 3.65, 0]}>
          <primitive object={specimen} />
        </group>
      )}
    </>
  )
}
