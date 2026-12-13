import { B, clamp, dist, angle, from, routes, type Point, type Vec } from './config'
import { World, inBarn } from './world'
import { ground } from './terrain'
import { Duck } from './player'
import { Navigation } from './navigation'
export type Effect =
  'warn' | 'pop' | 'zip' | 'impact' | 'hit' | 'step' | 'flap' | 'land' | 'walk' | 'win' | 'lost'
export type Sound = (name: Effect, p: Point) => void
type Mode = 'patrol' | 'notice' | 'warn' | 'chase' | 'inspect' | 'search' | 'return'
export class Hunter {
  x: number
  z: number
  y: number
  heading: number
  index = 1
  mode: Mode = 'patrol'
  timer = 0
  cooldown = 0
  stopped = 0
  plan = 0
  phase = 0
  speed = 0
  last: Point
  seen = false
  path: Point[] = []
  jam = 0
  scan = 0
  route: Point[]
  constructor(
    public id: number,
    public nav: Navigation,
  ) {
    this.route = routes[id % routes.length].map(from)
    const { x, z } = this.route[0]
    this.x = x
    this.z = z
    this.y = ground(x, z)
    this.last = { x, z }
    this.heading = Math.atan2(this.route[1].x - x, this.route[1].z - z)
  }
  canSee(p: Duck) {
    const d = dist(p, this),
      facing = Math.atan2(p.x - this.x, p.z - this.z)
    const follow = ['notice', 'warn', 'chase'].includes(this.mode)
    if (
      d > B.sight + (p.alt > 1 ? 5 : 0) + (follow ? 3 : 0) ||
      (d > 2.5 && Math.abs(angle(this.heading, facing)) > (follow ? 1.64 : (B.fov * Math.PI) / 360))
    )
      return false
    return (
      this.nav.world.cast(
        { x: this.x, y: this.y + 1.62, z: this.z },
        { x: p.x, y: p.y + 0.26, z: p.z },
        true,
      ) === 1
    )
  }
  change(m: Mode, delay = 0) {
    this.mode = m
    this.timer = delay
    this.plan = 0
    this.path = []
    this.stopped = 0
    this.jam = 0
  }
  tick(p: Duck, pool: Corks, dt: number, sound: Sound) {
    this.timer -= dt
    this.stopped -= dt
    this.cooldown -= dt
    this.plan -= dt
    this.seen = this.canSee(p)
    this.speed = 0
    const active = this.mode === 'notice' || this.mode === 'warn' || this.mode === 'chase'
    if (this.seen) {
      this.last = { x: p.x, z: p.z }
      this.heading += angle(this.heading, Math.atan2(p.x - this.x, p.z - this.z)) * clamp(dt * 9)
      if (!active) this.change('notice', 0.38)
      if (this.mode === 'notice' && this.timer <= 1e-7) this.change('chase')
      if (this.mode === 'chase' && this.cooldown <= 0) {
        this.change('warn', B.warning)
        sound('warn', this)
      } else if (this.mode === 'warn' && this.timer <= 1e-7) {
        pool.launch(this, p)
        sound('pop', this)
        this.cooldown = B.interval - B.warning
        this.change('chase')
      }
      if (this.mode !== 'chase' || dist(this, p) < 4.8) return
    } else if (active) {
      this.change('inspect', 10)
    }
    if (this.mode === 'search') {
      this.heading = this.scan + 2.46 * Math.sin((B.search - this.timer) * 1.18)
      if (this.timer <= 0) this.change('return')
      return
    }
    if (this.stopped > 0) return
    const patrol = this.mode === 'patrol' || this.mode === 'return'
    const target = patrol ? this.route[this.index] : this.last
    const d = dist(this, target)
    const speed = patrol ? B.patrol : B.chase
    if (this.plan <= 0 || !this.path.length) {
      this.path = this.nav.path(this, target)
      this.plan = patrol ? 12 : 1.05
    }
    if (d < 1.1 || this.jam > 1.6 || !this.path.length || (this.mode === 'inspect' && this.timer <= 0)) {
      if (patrol) {
        this.index = (this.index + 1) % this.route.length
        this.change('patrol')
        this.stopped = Math.random() * 1.72
      } else if (!this.seen) {
        this.change('search', B.search)
        this.scan = this.heading
      }
      return
    }
    const next = this.path[0],
      d2 = dist(this, next),
      len = Math.min(dt * speed, d2)
    if (d2 < 0.063) {
      this.path.shift()
      return
    }
    if (!this.seen)
      this.heading += angle(this.heading, Math.atan2(next.x - this.x, next.z - this.z)) * clamp(10 * dt)
    const old = { x: this.x, z: this.z }
    this.nav.world.move(this, ((next.x - this.x) * len) / d2, ((next.z - this.z) * len) / d2, 0.31)
    if (inBarn(this, this.nav.world.site, 0.52)) {
      this.x = old.x
      this.z = old.z
    }
    this.y = ground(this.x, this.z)
    const actual = dist(old, this)
    this.jam = actual < 0.003 ? this.jam + dt : 0
    this.speed = actual / dt
    this.phase += actual * 4.3
    if (this.phase % Math.PI < actual * 4.3 && dist(this, p) < 18) sound('walk', this)
    if (d2 - len < 0.018) this.path.shift()
  }
}
export type Cork = Vec & {
  vx: number
  vy: number
  vz: number
  age: number
  live: boolean
  whizz: boolean
  burst: number
}
export class Corks {
  items: Cork[] = Array.from({ length: B.count * 3 + 2 }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    live: false,
    whizz: false,
    burst: 0,
  }))
  launch(h: Vec, p: Vec) {
    const c = this.items.find((v) => !v.live && v.burst <= 0)
    if (!c) return
    const dx = p.x - h.x,
      dz = p.z - h.z,
      dy = p.y + 0.22 - h.y - 1.32
    const s = B.cork / Math.max(0.001, Math.hypot(dx, dy, dz))
    Object.assign(c, {
      x: h.x,
      y: h.y + 1.32,
      z: h.z,
      vx: dx * s,
      vy: dy * s,
      vz: dz * s,
      live: true,
      age: 0,
      whizz: false,
    })
  }
  tick(w: World, p: Duck, dt: number, sound: Sound) {
    for (const c of this.items) {
      c.burst = Math.max(0, c.burst - dt)
      if (!c.live) continue
      const dx = c.vx * dt,
        dy = c.vy * dt,
        dz = c.vz * dt
      const end = { x: c.x + dx, y: c.y + dy, z: c.z + dz }
      let t = w.cast(c, end, false, 0.075)
      const x = p.x - c.x,
        y = p.y + 0.225 - c.y,
        z = p.z - c.z
      const q = clamp((x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz || 1))
      const hit = q <= t && Math.hypot(x - dx * q, y - dy * q, z - dz * q) < 0.34
      if (hit) t = q
      c.x += dx * t
      c.y += dy * t
      c.z += dz * t
      c.age += dt
      if (!c.whizz && dist(p, c) < 3.6) {
        sound('zip', c)
        c.whizz = true
      }
      if (hit || t < 1 || c.age * B.cork >= B.range) {
        c.live = false
        c.burst = 0.19
        if (hit && p.hurt()) sound('hit', p)
        else if (t < 1) sound('impact', c)
      }
    }
  }
}
