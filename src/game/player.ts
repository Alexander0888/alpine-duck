import { B, angle, clamp, dist, start } from './config'
import { World, inBarn, overlaps } from './world'
import { ground } from './terrain'
export type Input = { x: number; z: number; yaw: number; space: boolean }
export class Duck {
  x = start.x
  z = start.z
  y = ground(this.x, this.z)
  vx = 0
  vz = 0
  heading = Math.PI
  alt = 0
  fuel = B.flight
  landed = 0
  flying = false
  held = false
  flights = 0
  meters = 0
  speed = 0
  health = B.hearts
  immune = 0
  phase = 0
  lastClear = { ...start }
  step(w: World, input: Input, dt: number) {
    this.immune = Math.max(0, this.immune - dt)
    const inside = inBarn(this, w.site)
    if (!this.held && input.space && this.alt === 0 && this.fuel > 1e-6 && !inside) {
      this.flying = true
      this.flights++
    }
    this.held = input.space
    if (!input.space || this.fuel <= 1e-6 || inside) this.flying = false
    if (this.flying) {
      this.fuel = Math.max(0, this.fuel - dt)
      this.alt = Math.min(B.altitude, this.alt + dt * 4.7)
      this.landed = 0
    } else if (this.alt > 0) this.alt = Math.max(0, this.alt - dt * 5.3)
    else {
      this.landed += dt
      if (this.landed > B.rest + 1e-7)
        this.fuel = Math.min(B.flight, this.fuel + (dt * B.flight) / B.recharge)
    }
    const scale = (B.run * (this.flying ? B.flyRatio : 1)) / Math.max(1, Math.hypot(input.x, input.z))
    const c = Math.cos(input.yaw),
      s = Math.sin(input.yaw)
    const dx = (input.x * c + input.z * s) * scale,
      dz = (input.x * s - input.z * c) * scale
    const acc = 1 - Math.exp(-dt * 21)
    this.vx += (dx - this.vx) * acc
    this.vz += (dz - this.vz) * acc
    const l = Math.hypot(this.vx, this.vz),
      limit = B.run * (this.flying ? B.flyRatio : 1)
    if (l > limit) {
      this.vx *= limit / l
      this.vz *= limit / l
    }
    if (l > 0.09)
      this.heading += angle(this.heading, Math.atan2(this.vx, this.vz)) * (1 - Math.exp(-dt * 15))
    const prev = { x: this.x, z: this.z }
    const r = B.duckRadius,
      base = ground(this.x, this.z)
    // Slide down a clear face when descent would intersect a low object.
    if (w.blocked(this, r, base + this.alt)) {
      const d = dist(this, this.lastClear)
      const f = clamp((dt * 5.6) / Math.max(0.001, d))
      this.x += (this.lastClear.x - this.x) * f
      this.z += (this.lastClear.z - this.z) * f
      w.query(this.x, this.z, r, (b) => {
        if (!b.ghost && overlaps(this, b, r))
          this.alt = clamp(Math.max(this.alt, b.y + b.h - ground(this.x, this.z)), 0, B.altitude)
        return false
      })
    } else {
      w.move(this, this.vx * dt, this.vz * dt, r, this.alt > 0 ? base + this.alt : -Infinity)
    }
    if (inBarn(this, w.site) && this.alt > 2.1) {
      this.x = prev.x
      this.z = prev.z
    }
    if (!w.blocked(this, r)) this.lastClear = { x: this.x, z: this.z }
    const d = dist(this, prev)
    this.speed = d / dt
    this.meters += d
    this.phase += d * 17
    this.y = ground(this.x, this.z) + this.alt
    if (this.fuel < 1e-6) {
      this.flying = false
      this.fuel = 0
    }
  }
  hurt() {
    if (this.immune > 1e-7 || this.health <= 0) return false
    this.health--
    this.immune = B.immune
    return true
  }
}
