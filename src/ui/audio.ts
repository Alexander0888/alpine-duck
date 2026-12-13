import { assets } from '../render/assets'
import type { Game } from '../game/game'
import { dist, clamp, type Point } from '../game/config'
import { stream, onBridge } from '../game/terrain'
import type { Effect } from '../game/hunters'
export const defaultSettings = {
  master: 0.72,
  music: 0.27,
  ambient: 0.69,
  sensitivity: 1,
  quality: 1,
  shadows: true,
  mute: false,
  drag: false,
}
export type Settings = typeof defaultSettings
export function load<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem('duck.' + key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem('duck.' + key, JSON.stringify(value))
  } catch {
    /* Private browsing */
  }
}
export class AudioWorld {
  ctx?: AudioContext
  master!: GainNode
  ambient!: GainNode
  music!: GainNode
  river!: GainNode
  pan!: StereoPannerNode
  noise!: AudioBuffer
  next = 0
  phrase = 0
  birds = 0
  bells = 0
  cows = 0
  moo = 0
  wood = 0
  loops = new Set<string>()
  constructor(
    public game: Game,
    public options: Settings,
  ) {
    game.sound = (e, p) => this.effect(e, p)
  }
  async start() {
    if (this.ctx) {
      await this.ctx.resume()
      return
    }
    if (!window.AudioContext) return
    const c = (this.ctx = new AudioContext())
    this.master = c.createGain()
    this.master.connect(c.destination)
    this.music = c.createGain()
    this.music.connect(this.master)
    this.ambient = c.createGain()
    this.ambient.connect(this.master)
    this.river = c.createGain()
    this.pan = c.createStereoPanner()
    this.river.connect(this.pan).connect(this.ambient)
    this.river.gain.value = 0
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    this.mix()
    await c.resume()
    for (const [k, buf] of assets.sounds) {
      try {
        const src = c.createBufferSource()
        src.buffer = await c.decodeAudioData(buf.slice(0))
        src.loop = true
        const gain = c.createGain()
        gain.gain.value = k === 'wind' ? 0.22 : k === 'birds' ? 0.46 : 0.85
        src.connect(gain).connect(k === 'river' ? this.river : this.ambient)
        src.start()
        this.loops.add(k)
      } catch (e) {
        console.warn('Синтез вместо записи', k, e)
      }
    }
  }
  mix() {
    if (!this.ctx) return
    const t = this.ctx.currentTime,
      s = this.options
    this.master.gain.setTargetAtTime(s.mute ? 0 : s.master, t, 0.028)
    this.music.gain.setTargetAtTime(s.music, t, 0.03)
    this.ambient.gain.setTargetAtTime(s.ambient, t, 0.03)
  }
  spatial(p: Point) {
    const d = dist(p, this.game.player),
      yaw = this.game.input.yaw
    return clamp(
      ((p.x - this.game.player.x) * Math.cos(yaw) + (p.z - this.game.player.z) * Math.sin(yaw)) /
        Math.max(1, d),
      -1,
      1,
    )
  }
  tone(
    freq: number,
    end: number,
    len: number,
    vol: number,
    kind: OscillatorType | 'noise' = 'sine',
    p?: Point,
    delay = 0,
    bus = this.master,
  ) {
    const c = this.ctx
    if (!c) return
    const t = c.currentTime + delay,
      g = c.createGain()
    let source: AudioScheduledSourceNode
    if (kind === 'noise') {
      const n = c.createBufferSource(),
        filter = c.createBiquadFilter()
      n.buffer = this.noise
      n.loop = true
      filter.type = 'bandpass'
      filter.frequency.value = freq
      filter.frequency.exponentialRampToValueAtTime(end, t + len)
      n.connect(filter).connect(g)
      source = n
    } else {
      const o = c.createOscillator()
      o.type = kind
      o.frequency.setValueAtTime(freq, t)
      o.frequency.exponentialRampToValueAtTime(end, t + len)
      o.connect(g)
      source = o
    }
    vol *= p ? 1 / (1 + dist(this.game.player, p) * 0.058) : 1
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol, t + Math.min(len * 0.16, 0.068))
    g.gain.exponentialRampToValueAtTime(0.00001, t + len)
    if (p) {
      const pan = c.createStereoPanner()
      pan.pan.value = this.spatial(p)
      g.connect(pan).connect(bus)
    } else g.connect(bus)
    source.start(t)
    source.stop(t + len + 0.01)
  }
  bell(freq: number, p: Point, gain: number, len: number, bus = this.ambient) {
    for (const [k, v] of [
      [1, 1],
      [2.02, 0.47],
      [2.74, 0.26],
      [4.22, 0.11],
    ])
      this.tone(freq * k, freq * k, len, gain * v, 'sine', p, 0, bus)
  }
  effect(e: Effect, p: Point) {
    if (!this.ctx) return
    const t = this.tone.bind(this)
    switch (e) {
      case 'warn':
        t(590, 960, 0.24, 0.28, 'triangle', p)
        t(670, 1160, 0.32, 0.32, 'triangle', p, 0.27)
        break
      case 'pop':
        t(580, 120, 0.135, 0.6, 'sine', p)
        t(3400, 700, 0.12, 0.42, 'noise', p)
        break
      case 'zip':
        t(1400, 320, 0.32, 0.19, 'noise', p)
        break
      case 'impact':
        t(1400, 520, 0.11, 0.2, 'noise', p)
        break
      case 'land':
        t(270, 80, 0.19, 0.24)
        t(1400, 230, 0.3, 0.16, 'noise')
        break
      case 'flap':
        t(470, 1800, 0.22, 0.117, 'noise')
        break
      case 'step':
        if (onBridge(p.x, p.z)) t(234, 126, 0.078, 0.121, 'triangle')
        else t(1100, 540, 0.075, 0.057, 'noise')
        break
      case 'walk':
        t(140, 74, 0.16, 0.18, 'sine', p)
        t(1100, 780, 0.15, 0.19, 'noise', p)
        break
      case 'hit':
        for (let i = 1; i <= 4; i++) t(360 * i, 178 * i, 0.255, 0.155 / i, 'sawtooth')
        t(1160, 560, 0.22, 0.22, 'noise')
        break
      case 'win':
      case 'lost':
        ;(e === 'win' ? [392, 494, 587, 784, 988, 1175] : [392, 311, 233]).forEach((f, i) =>
          t(f, f, 1.53, 0.22, 'triangle', undefined, i * 0.16),
        )
        break
    }
  }
  update() {
    const c = this.ctx,
      g = this.game,
      p = g.player
    if (!c || c.state !== 'running' || g.stage === 'paused' || g.stage === 'win' || g.stage === 'lost')
      return
    const now = c.currentTime,
      bank = { x: p.x, z: stream(p.x) },
      river = clamp(1 - dist(p, bank) / 23)
    this.river.gain.setTargetAtTime(river, now, 0.12)
    this.pan.pan.setTargetAtTime(this.spatial(bank), now, 0.12)
    if (now > this.next) {
      const tune = [
        293.66, 369.99, 440, 554.37, 493.88, 440, 369.99, 0, 246.94, 329.63, 440, 493.88, 369.99, 329.63,
        293.66, 0,
      ]
      const f = tune[this.phrase % tune.length]
      if (f) this.tone(f, f, 3.9, 0.18, 'sine', undefined, 0, this.music)
      if (this.phrase % 4 === 0)
        this.tone(f * 0.5, f * 0.5, 5.9, 0.16, 'triangle', undefined, 0, this.music)
      this.phrase++
      this.next = now + 1.17
    }
    if (now > this.birds) {
      this.birds = now + 3 + Math.random() * 4
      if (!this.loops.has('birds'))
        this.tone(2160, 3100, 0.35, 0.062, 'sine', { x: p.x + 7, z: p.z - 9 }, 0, this.ambient)
      if (!this.loops.has('wind')) this.tone(820, 560, 6, 0.06, 'noise', undefined, 0, this.ambient)
      if (!this.loops.has('river') && river)
        this.tone(2100, 1900, 5, river * 0.23, 'noise', bank, 0, this.ambient)
    }
    if (now > this.bells) {
      this.bells = now + 49
      this.bell(392, { x: 5, z: -14 }, 0.37, 6)
    }
    if (now > this.cows) {
      this.cows = now + 2.1 + Math.random() * 2
      const cow = g.cows.filter((c) => c.id % 2 === 0).sort((a, b) => dist(a, p) - dist(b, p))[0]
      if (cow && dist(cow, p) < 52) {
        this.bell(712 + Math.random() * 169, cow, 0.142, 1.15)
        if (now > this.moo) {
          this.moo = now + 24
          for (let i = 1; i < 6; i++)
            this.tone(147 * i, 98 * i, 1.83, 0.125 / i, 'triangle', cow, 0, this.ambient)
        }
      }
    }
    if (now > this.wood) {
      this.wood = now + 14
      if (g.inside || onBridge(p.x, p.z)) this.tone(280, 368, 0.46, 0.046, 'sawtooth', p, 0, this.ambient)
    }
  }
}
