let audio: AudioContext | undefined
let active = false,
  lastHit = 0
export function toggle() {
  audio ??= new AudioContext()
  active = !active
  pause(false)
  sound('tick')
  return active
}
export function pause(hidden: boolean) {
  if (audio) void (hidden || !active ? audio.suspend() : audio.resume())
}
export function sound(kind: string, level = 1) {
  if (!active || !audio || document.hidden) return
  const ctx = audio,
    t = ctx.currentTime
  function tone(f: number, end: number, d: number, vol: number, offset = 0, wave: OscillatorType = 'sine') {
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      start = t + offset
    o.type = wave
    o.frequency.setValueAtTime(f, start)
    o.frequency.exponentialRampToValueAtTime(end, start + d)
    g.gain.setValueAtTime(0, start)
    g.gain.linearRampToValueAtTime(vol * level, start + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, start + d)
    o.connect(g).connect(ctx.destination)
    o.start(start)
    o.stop(start + d)
  }
  if (kind === 'hit') {
    if (t - lastHit < 0.085) return
    lastHit = t
    tone(201, 69, 0.123, 0.14)
  } else if (kind === 'win') {
    ;[523, 784, 1046].forEach((n, i) => tone(n, n, 0.53, 0.065, i * 0.084))
  } else if (kind === 'drop') tone(275, 63, 0.21, 0.09)
  else if (kind === 'close' || kind === 'release') {
    for (let i = 0; i < 4; i++) tone(612, 189, 0.045, 0.029, i * 0.054, 'triangle')
  } else if (kind !== 'ready' && kind !== 'carry') {
    tone(294, 61, 0.095, 0.1)
    if (kind === 'tick') return
    const lift = kind === 'lift'
    tone(lift ? 145 : 220, lift ? 265 : 125, kind === 'move' ? 0.41 : 1.17, 0.032, 0.046, 'triangle')
    tone(84, 91, 0.75, 0.036)
  }
}
