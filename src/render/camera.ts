import * as T from 'three'
import { clamp, lerp, sites } from '../game/config'
import { ground } from '../game/terrain'
import { Game } from '../game/game'
import { Duck } from '../game/player'

export class Follow {
  cam = new T.PerspectiveCamera(64, 1, 0.028, 2200)
  pitch = 0.11
  length = 3
  indoor = 0
  flight = 0
  focus = new T.Vector3()
  end = new T.Vector3()
  reset() {
    this.pitch = 0.11
    this.length = 3
    this.indoor = this.flight = 0
  }
  update(g: Game, dt: number, t: number, menu: Duck | null) {
    const { cam, focus, end } = this
    if (menu) {
      const sway = Math.sin(t * 0.113)
      const d = 1.16 + 0.053 * sway
      cam.fov = 58
      cam.position.set(
        menu.x - 0.09 + 0.047 * sway,
        menu.y + 0.42 + 0.012 * Math.cos(t * 0.2),
        menu.z + d,
      )
      cam.lookAt(menu.x - 0.47 * cam.aspect * d * 0.57, menu.y + 0.447, menu.z)
      cam.updateProjectionMatrix()
      return
    }
    const p = g.player,
      yaw = g.input.yaw
    const won = g.stage === 'win',
      ease = 1 - Math.exp(-dt * 8.9)
    this.indoor = lerp(this.indoor, g.inside ? 1 : 0, ease)
    this.flight = lerp(this.flight, p.alt > 0 ? 1 : 0, ease)
    const pitch = clamp(this.pitch + this.indoor * 0.22 + this.flight * 0.089, -0.245, 1.08)
    const a = pitch + 0.32,
      dist = lerp(3.29 + this.flight * 0.49, 1.81, this.indoor)
    focus.set(p.x, p.y + 0.25, p.z)
    const x = -Math.sin(yaw) * Math.cos(a),
      z = Math.cos(yaw) * Math.cos(a)
    end.set(x, Math.sin(a), z).multiplyScalar(dist).add(focus)
    const limit = Math.max(0.13, g.world.cast(focus, end, false, 0.094) * dist - 0.065)
    this.length = Math.min(limit, lerp(this.length, limit, ease))
    const k = clamp((1.61 - this.length) / 1.18)
    cam.position.copy(focus).addScaledVector(end.sub(focus), this.length / dist)
    cam.position.y = Math.max(cam.position.y, ground(cam.position.x, cam.position.z) + 0.135)
    if (k > 0) {
      const above = new T.Vector3(cam.position.x, cam.position.y + k * 1.12, cam.position.z)
      cam.position.y = lerp(cam.position.y, above.y, g.world.cast(cam.position, above, false, 0.05))
    }
    cam.fov = 64 + this.flight * 4 + this.indoor * 5 + k * 12
    cam.rotation.order = 'YXZ'
    cam.rotation.y = -yaw
    const elevation = Math.atan2(cam.position.y - focus.y, Math.max(0.01, this.length * Math.cos(a)))
    cam.rotation.x = -elevation + 0.28 * (1 - k) * (1 - this.indoor * 0.42)
    cam.rotation.z = 0
    if (won) {
      const s = sites[g.site]
      const side = p.x > s.x ? 1 : -1
      cam.position.set(p.x - side * 0.97, p.y + 0.53, p.z + (p.z > s.z - 2.48 ? -0.3 : 0.32))
      cam.lookAt(p.x, p.y + 0.21, p.z)
      cam.fov = 43
      cam.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.193, 0, innerWidth, innerHeight)
    } else if (cam.view?.enabled) cam.clearViewOffset()
    cam.updateProjectionMatrix()
  }
}
