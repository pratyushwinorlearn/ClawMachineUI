import { useState, useEffect, useRef, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, invalidate } from '@react-three/fiber'
import { NeutralToneMapping, PCFShadowMap } from 'three'
import { gsap } from 'gsap'
import { Game, prizes, ready, settings, type Phase } from './game.ts'
import { Scene } from './Scene.tsx'
import * as audio from './audio.ts'

import './style.css'

const root = createRoot(document.getElementById('root')!)
const two = (n: number) => String(n).padStart(2, '0')
const storage = 'claw.collection.1'
const directions: Record<string, string> = {
  a: 'a',
  w: 'w',
  s: 's',
  d: 'd',
  arrowleft: 'a',
  arrowright: 'd',
  arrowup: 'w',
  arrowdown: 's',
}
const paths = {
  off: 'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
  on: 'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8m3-11q7 7 0 14',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  reset: 'M4 11a8 8 0 1 1 2 6 M4 5v6h6',
  view: 'M2 8V4h5 M17 4h5v4 M2 16v4h5 M17 20h5v-4 M7 12a5 5 0 1 1 10 0 5 5 0 1 1-10 0',
  close: 'M5 5l14 14M5 19 19 5',
  back: 'M20 12H4m7-7-7 7 7 7',
  arrow: 'M5 19 19 5H6m13 0v13',
}
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}
function stored(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(storage) || '[]')
    if (Array.isArray(ids)) return prizes.filter((d) => ids.includes(d.id)).map((d) => d.id)
  } catch {}
  return []
}
function App() {
  const [owned, save] = useState(stored)
  const [game, change] = useState(() => new Game(owned))
  const [loaded, setLoaded] = useState(false)
  const [grid, setGrid] = useState(false)
  const [inspect, show] = useState('')
  const [angle, view] = useState(0)
  const [enabled, sound] = useState(false)
  const [replay, setReplay] = useState(false)
  const [phase, setPhase] = useState<Phase>('ready')
  const carrying = phase === 'carry'
  const busy = phase !== 'ready' && !carrying
  const [notice, setNotice] = useState('')
  const [reduced, reduce] = useState(matchMedia('(prefers-reduced-motion: reduce)').matches)
  const shuffle = useRef(0)
  const paused = !!(grid || inspect)
  const hud = useRef<HTMLDivElement>(null!)
  const modal = useRef<HTMLDivElement>(null!)
  const progress = (
    <span className="progress">
      {two(owned.length)}
      <span> / 12</span>
    </span>
  )
  const current = prizes.findIndex((p) => p.id === inspect)
  function persist(ids: string[]) {
    save(ids)
    try {
      localStorage.setItem(storage, JSON.stringify(ids))
    } catch {
      setNotice('Storage unavailable. Progress will last for this tab.')
    }
  }
  function reset(ids = owned, free = game.free, again = false) {
    setReplay(again)
    change(new Game(again ? [] : ids, free, free || (!ids.length && grid) ? 0 : ++shuffle.current))
    setPhase('ready')
    setGrid(false)
    show('')
    view(0)
  }
  function collect(id: string) {
    if (replay) {
      show(id)
      return
    }
    if (!owned.includes(id)) {
      persist([...owned, id])
      show(id)
    }
  }
  function grab() {
    if (!loaded || paused || game.free) return
    game.grab()
    invalidate()
  }
  function back() {
    if (inspect) show('')
    else if (grid) setGrid(false)
    else if (game.free) reset(owned, false)
    else view(0)
  }
  function key(k: string, pressed: boolean) {
    if (pressed) {
      game.keys.add(k)
      game.aiming = true
    } else game.keys.delete(k)
    hud.current
      ?.querySelectorAll('[data-key=' + k + ']')
      .forEach((el) => el.classList.toggle('down', pressed))
    invalidate()
  }
  useEffect(() => {
    game.sound = (effect, level) => {
      if (effect === 'lower' || effect === 'carry' || effect === 'release' || effect === 'ready') setPhase(effect)
      audio.sound(effect, level)
    }
    if (import.meta.env.DEV) Object.assign(window, { claw: game })
    return () => game.world.free()
  }, [game])
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    function motion() {
      reduce(mq.matches)
    }
    mq.addEventListener('change', motion)
    return () => mq.removeEventListener('change', motion)
  }, [])
  useEffect(() => {
    const clear = () => {
      game.clear()
      hud.current?.querySelectorAll('.down').forEach((e) => e.classList.remove('down'))
      audio.pause(document.hidden)
      invalidate()
    }
    clear()
    function keyboard(e: KeyboardEvent) {
      const el = e.target as HTMLElement
      if (e.altKey || e.metaKey || e.ctrlKey || el.matches('textarea, input, select') || el.isContentEditable)
        return
      if (e.key === 'Escape' && e.type === 'keydown' && !e.repeat) {
        back()
        return
      }
      if (paused || !loaded || game.free) return
      const k = directions[e.key.toLowerCase()]
      if (k) {
        e.preventDefault()
        if (!e.repeat) key(k, e.type === 'keydown')
      } else if (e.code === 'Space' && !el.closest('button')) {
        e.preventDefault()
        if (e.type === 'keydown' && !e.repeat) grab()
      }
    }
    window.addEventListener('keydown', keyboard)
    window.addEventListener('keyup', keyboard)
    window.addEventListener('blur', clear)
    document.addEventListener('visibilitychange', clear)
    return () => {
      window.removeEventListener('keydown', keyboard)
      window.removeEventListener('keyup', keyboard)
      window.removeEventListener('blur', clear)
      document.removeEventListener('visibilitychange', clear)
    }
  }, [loaded, game, inspect, grid, angle])
  useEffect(() => {
    if (paused) {
      modal.current?.querySelector('button')?.focus({ preventScroll: true })
      if (!reduced)
        gsap.fromTo(
          modal.current,
          { opacity: 0, y: 9 },
          { opacity: 1, y: 0, duration: 0.46, clearProps: 'all' },
        )
    }
    invalidate()
  }, [grid, inspect])
  function pad(k: string) {
    return (
      <button
        type="button"
        data-key={k}
        key={k}
        aria-label={
          'Move ' + ({ w: 'back', a: 'left', s: 'forward', d: 'right' } as Record<string, string>)[k]
        }
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          key(k, true)
        }}
        onLostPointerCapture={() => key(k, false)}
        onClick={(e) => {
          if (!e.detail) {
            key(k, true)
            setTimeout(() => key(k, false), 100)
          }
        }}
      >
        {k}
      </button>
    )
  }
  return (
    <main
      className={inspect ? 'showcase' : ''}
      onPointerUp={(e) => {
        if (e.pointerType === 'mouse' && document.activeElement instanceof HTMLButtonElement)
          document.activeElement.blur()
      }}
    >
      <Canvas
        frameloop="demand"
        shadows={{ type: PCFShadowMap }}
        dpr={[innerWidth < 1700 ? 1.35 : 1, settings.maxDpr]}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
          toneMapping: NeutralToneMapping,
        }}
        camera={{ position: [5, 8, 19], fov: 26 }}
      >
        <Suspense fallback={null}>
          <Scene
            game={game}
            onReady={() => setLoaded(true)}
            onGrab={grab}
            paused={paused}
            inspect={inspect}
            angle={angle}
            reduced={reduced}
            onWin={collect}
          />
        </Suspense>
      </Canvas>
      {!loaded && (
        <div className="loading" role="status">
          Loading machine…
        </div>
      )}
      <div className="hud" ref={hud} hidden={paused}>
        <div className="count">
          <div>Collected {progress}</div>
          <div className="meter">
            {prizes.map((p, i) => (
              <i className={i < owned.length ? 'filled' : ''} key={p.id} />
            ))}
          </div>
        </div>
        <div className="instructions">
          <h1>
            {game.free ? (
              <>
                Free
                <br />
                mode.
              </>
            ) : owned.length === 12 && !replay ? (
              <>
                All
                <br />
                yours.
              </>
            ) : (
              <>
                Grab
                <br />
                something.
              </>
            )}
          </h1>
          {game.free ? (
            <p>Drag and throw</p>
          ) : owned.length === 12 && !replay ? (
            <div className="unlocked">
              <button className="pill" onClick={() => reset(owned, true)}>
                Free mode <Icon name="arrow" />
              </button>
              <button className="pill" onClick={() => reset(owned, false, true)}>
                Play again
              </button>
            </div>
          ) : (
            <div className="controls">
              <div className="motion">
                <div className="pad">{[...'wasd'].map(pad)}</div>
                <span>Move claw</span>
              </div>
              <button
                className="grab"
                aria-label={carrying ? 'Release prize' : 'Grab'}
                onClick={grab}
                disabled={busy || !loaded}
              >
                <kbd>Space</kbd>
                <span>{carrying ? 'Drop over chute' : busy ? 'Claw moving…' : 'Grab'}</span>
              </button>
              <span className="hover-hint">Hover joystick to steer</span>
            </div>
          )}
        </div>
        <div className="tools">
          {!game.free && (
            <button aria-label="Change view" title="Change camera view" onClick={() => view((angle + 1) % 3)}>
              <Icon name="view" />
              <span>{['View', 'Front', 'Aim'][angle]}</span>
            </button>
          )}
          <button aria-label="Reset machine" title="Rearrange remaining objects" onClick={() => reset()}>
            <Icon name="reset" />
            <span>Reset</span>
          </button>
        </div>
        <button className="sound" aria-pressed={enabled} onClick={() => sound(audio.toggle())}>
          <Icon name={enabled ? 'on' : 'off'} />
          Sound {enabled ? 'on' : 'off'}
        </button>
        <button className="collection" onClick={() => (game.free ? back() : setGrid(true))}>
          <Icon name={game.free ? 'back' : 'grid'} />
          {game.free ? 'Exit Free Mode' : 'Collection'}
        </button>
      </div>
      {inspect ? (
        <div className="reveal" role="dialog" aria-modal="true" aria-label={prizes[current].name} ref={modal}>
          <div className="status">Collected {progress}</div>
          <button className="close" aria-label="Close inspection" onClick={back}>
            <Icon name="close" />
          </button>
          <div className="caption">
            Object {two(current + 1)}
            <h2>{prizes[current].name}</h2>
            <button className="pill" onClick={back}>
              <Icon name="back" />
              Back to {grid ? 'collection' : 'claw'}
            </button>
          </div>
        </div>
      ) : grid ? (
        <div className="gallery" role="dialog" aria-modal="true" aria-label="Collection" ref={modal}>
          <header>
            <h2>Collection</h2>
            {progress}
            <button className="close" aria-label="Close collection" onClick={back}>
              <Icon name="close" />
            </button>
          </header>
          <div className="tiles">
            {prizes.map(({ id, name }, i) => (
              <button key={id} disabled={!owned.includes(id)} onClick={() => show(id)} aria-label={name}>
                {two(i + 1)}
                <img alt="" src={'/collectibles/' + id + '.png'} />
              </button>
            ))}
          </div>
          <footer>
            <button
              disabled={!owned.length}
              onClick={() => {
                if (confirm('Erase your collection and put all 12 objects back?')) {
                  persist([])
                  reset([], false)
                }
              }}
            >
              Reset collection
            </button>
            {owned.length === 12 && (
              <button onClick={() => reset(owned, true)}>
                Free Mode <Icon name="arrow" />
              </button>
            )}
          </footer>
        </div>
      ) : null}
      {notice && <div role="alert">{notice}</div>}
    </main>
  )
}
if (document.createElement('canvas').getContext('webgl2')) {
  ready.then(() => root.render(<App />))
} else
  root.render(
    <div className="fallback">
      <img src="/preview.jpg" alt="CLAW machine preview" />
      <p>WebGL 2 is unavailable. Enable hardware acceleration to play.</p>
    </div>,
  )
