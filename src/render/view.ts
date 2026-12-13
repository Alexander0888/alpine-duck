import * as T from 'three'
import { B, clamp, dist, lerp, random, sites } from '../game/config'
import { Game } from '../game/game'
import { ground } from '../game/terrain'
import { Duck } from '../game/player'
import { picture, mesh, sightTarget } from './assets'
import { bovine, Drake, ranger } from './actors'
import { Goal, town } from './buildings'
import { valley } from './valley'
import { forest, Meadow, wildlife } from './nature'
import { Follow } from './camera'
const rise = new T.Vector3(0, 1, 0)
function projectiles(scene: T.Scene, n: number) {
  const rng = random(45)
  const cork = picture(128, 128, (c) => {
    c.fillStyle = '#ffbf61'
    c.fillRect(0, 0, 128, 128)
    for (let k = 0; k < 2100; k++) {
      c.fillStyle = k % 2 ? '#995724' : '#ffd793'
      c.fillRect(rng() * 128, rng() * 128, rng() * 4, 0.99)
    }
  })
  const mat = new T.MeshStandardMaterial({ map: cork, emissive: 0x7b3f0a })
  const head = new T.LatheGeometry(
    [
      [0, -0.21],
      [0.094, -0.21],
      [0.096, 0.01],
      [0.153, 0.05],
      [0.156, 0.175],
      [0.135, 0.21],
      [0, 0.21],
    ].map(([x, y]) => new T.Vector2(x, y)),
    14,
  )
  const trail = new T.ConeGeometry(0.088, 1.6, 8)
  const shine = new T.MeshBasicMaterial({
    color: 0xffe3aa,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  })
  const frag = new T.TetrahedronGeometry(0.036)
  return Array.from({ length: n }, () => {
    const root = new T.Group()
    const stopper = mesh(root, head, mat)
    const line = mesh(root, trail, shine, 0, -0.93, 0)
    line.rotation.z = Math.PI
    line.castShadow = false
    const crumbs = Array.from({ length: 7 }, () => mesh(root, frag, mat))
    scene.add(root)
    root.visible = false
    return { root, stopper, line, crumbs }
  })
}
export class View {
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  follow = new Follow()
  time = { value: 0 }
  clouds: T.Group
  grass: Meadow
  trees: ReturnType<typeof forest>
  birds: ReturnType<typeof wildlife>
  hero = new Drake()
  demo = new Duck()
  sun = new T.DirectionalLight(0xffecd0, 2.12)
  goal = new Goal()
  cows: ReturnType<typeof bovine>[] = []
  guards = Array.from({ length: B.count }, (_, i) => ranger(i))
  shots: ReturnType<typeof projectiles>
  quality = 1
  lastSite = -1
  lod = ''
  shadow: T.Mesh
  constructor(canvas: HTMLCanvasElement, g: Game) {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    if (!gl) throw Error('Нужен браузер с WebGL 2 и включённым аппаратным ускорением.')
    this.renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true })
    const { scene, renderer, sun } = this
    renderer.shadowMap.type = T.PCFShadowMap
    scene.add(new T.HemisphereLight(0xd8ebff, 0xc2b58c, 1.67))
    sun.castShadow = true
    Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 23, bottom: -23, near: 0.5, far: 114 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = 0.031
    sun.shadow.bias = -0.00024
    sun.shadow.radius = 2.1
    scene.add(sun, sun.target)
    this.clouds = valley(scene, this.time)
    town(scene)
    scene.add(this.goal.root)
    this.trees = forest(scene, this.time)
    this.grass = new Meadow(scene, this.time)
    this.birds = wildlife(scene)
    this.demo.x = 1
    this.demo.z = 48
    this.demo.y = ground(1, 48)
    scene.add(this.hero.root)
    this.shadow = mesh(
      scene,
      new T.PlaneGeometry(0.56, 0.82),
      new T.MeshBasicMaterial({
        map: picture(96, 96, (c) => {
          const v = c.createRadialGradient(48, 48, 0, 48, 48, 48)
          v.addColorStop(0, '#110d03dd')
          v.addColorStop(1, '#150c0200')
          c.fillStyle = v
          c.fillRect(0, 0, 96, 96)
        }),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    )
    this.shadow.castShadow = false
    this.cows = g.cows.map((_, i) => bovine(i))
    for (const actor of [...this.cows, ...this.guards]) scene.add(actor.root)
    this.shots = projectiles(scene, g.pool.items.length)
  }
  configure(quality: number, shadows: boolean) {
    const { renderer, sun } = this
    this.quality = quality
    renderer.shadowMap.enabled = shadows
    const res = [768, 1536, 2048][quality]
    if (sun.shadow.mapSize.width !== res) {
      sun.shadow.mapSize.set(res, res)
      sun.shadow.map?.dispose()
      sun.shadow.map = null
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, [0.8, 1.12, 1.6][quality]))
    this.resize()
  }
  resize() {
    this.renderer.setSize(innerWidth, innerHeight, false)
    this.follow.cam.aspect = innerWidth / innerHeight
    this.follow.cam.updateProjectionMatrix()
  }
  draw(g: Game, dt: number) {
    const menu = g.stage === 'menu' || g.stage === 'guide'
    const p = menu ? this.demo : g.player
    const t = (this.time.value += dt)
    if (this.lastSite !== g.site) {
      this.goal.swap(g.world)
      this.lastSite = g.site
    }
    const { sun } = this
    sun.target.position.set(Math.round(p.x * 2) / 2, Math.round(p.y * 2) / 2, Math.round(p.z * 2) / 2)
    sun.position.copy(sun.target.position).add(new T.Vector3(-31, 43, 19))
    this.clouds.rotation.y = 0.002 * t
    this.birds(t)
    const key = [Math.round(p.x * 0.25), Math.round(p.z * 0.25), this.quality, g.site].join(':')
    if (key !== this.lod) {
      this.trees(p, this.quality, g.world)
      this.lod = key
    }
    this.grass.update(p, g.world, this.quality)
    this.hero.draw(p, t, dt, !menu && g.hidden > 0, menu)
    if (g.stage === 'win') {
      const turn = sites[g.site].x > p.x ? 0.53 : -0.53
      this.hero.root.rotation.y = turn
    }
    const { shadow } = this
    shadow.rotation.order = 'YXZ'
    shadow.rotation.set(-Math.PI * 0.5, p.heading, 0)
    shadow.position.set(p.x, ground(p.x, p.z) + 0.026, p.z)
    ;(shadow.material as T.MeshBasicMaterial).opacity = 0.72 / (1 + p.alt)
    g.hunters.forEach((h, i) => {
      const { root, motion } = this.guards[i]
      root.visible = !menu && dist(h, p) < 150
      if (!root.visible) return
      root.position.set(h.x, h.y, h.z)
      root.rotation.y = h.heading
      const signal = h.mode === 'warn' ? clamp(1 - h.timer / B.warning) : 0
      motion.set(
        h.phase,
        lerp(motion.y, h.speed / B.chase, dt * 12),
        lerp(motion.z, signal, clamp(dt * 24)),
        0.16 * Math.sin(t * 2 + i),
      )
    })
    g.cows.forEach((c, i) => {
      const { root, motion, bell } = this.cows[i]
      root.visible = dist(c, p) < 155
      if (!root.visible) return
      root.position.set(c.x, ground(c.x, c.z), c.z)
      root.rotation.y = c.heading
      const f = menu ? 0.44 + 0.41 * Math.sin(t + i) : c.grazing
      motion.set(c.phase, c.pace, f * (0.93 + 0.066 * Math.sin(t * 2 + i)), t + i)
      bell.position.y = 1.12 - f * 0.52
      bell.rotation.x = 0.12 - f * 0.97
    })
    g.pool.items.forEach((c, i) => {
      const { root, stopper, line, crumbs } = this.shots[i]
      root.visible = !menu && (c.live || c.burst > 0)
      if (!root.visible) return
      root.position.set(c.x, c.y, c.z)
      root.quaternion.setFromUnitVectors(rise, new T.Vector3(c.vx, c.vy, c.vz).normalize())
      stopper.visible = line.visible = c.live
      stopper.rotation.set(c.age * 7, c.age * 10, 0.39)
      crumbs.forEach((o, j) => {
        o.visible = !c.live
        if (!c.live) {
          const r = 1 - c.burst / 0.19
          o.position.set(Math.sin(j * 4) * r * 0.38, -r * 0.43, Math.cos(j * 4) * r * 0.38)
          o.scale.setScalar(1 - r)
        }
      })
    })
    if (menu && this.follow.cam.view?.enabled) this.follow.cam.clearViewOffset()
    this.follow.update(g, dt, t, menu ? p : null)
    sightTarget.set(p.x, p.y + 0.24, p.z)
    this.renderer.render(this.scene, this.follow.cam)
  }
}
