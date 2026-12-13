import * as T from 'three'
import { random, type Point } from '../game/config'
import { landscape, World, inBarn } from '../game/world'
import { height, plaza, road, stream } from '../game/terrain'
import { wind, picture, assets } from './assets'

const rand = random(411)
class Cards {
  pos: number[] = []
  uv: number[] = []
  col: number[] = []
  ix: number[] = []
  quad(x: number, y: number, z: number, w: number, h: number, a: number, t: number, c: T.Color) {
    const dx = w * 0.5 * Math.cos(a),
      dz = w * 0.5 * Math.sin(a),
      i = this.pos.length / 3
    const ux = h * Math.sin(t) * Math.sin(a),
      uz = -h * Math.sin(t) * Math.cos(a),
      uy = h * Math.cos(t)
    this.pos.push(
      x - dx,
      y,
      z - dz,
      x + dx,
      y,
      z + dz,
      x - dx + ux,
      y + uy,
      z - dz + uz,
      x + dx + ux,
      y + uy,
      z + dz + uz,
    )
    this.uv.push(0, 0, 1, 0, 0, 1, 1, 1)
    for (let k = 0; k < 4; k++) {
      const v = k < 2 ? 0.63 : 1
      this.col.push(c.r * v, c.g * v, c.b * v)
    }
    this.ix.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3))
    g.setIndex(this.ix)
    const normal = new Float32Array(this.pos.length)
    for (let i = 1; i < normal.length; i += 3) normal[i] = 1
    g.setAttribute('normal', new T.BufferAttribute(normal, 3))
    return g
  }
}
function foliage(type: string) {
  return picture(384, 384, (c) => {
    const line = (x: number, y: number, u: number, v: number, d: number, col: string) => {
      c.beginPath()
      c.strokeStyle = col
      c.lineWidth = d
      c.moveTo(x, y)
      c.lineTo(u, v)
      c.stroke()
    }
    if (type === 'spruce' || type === 'fern') {
      const long = type === 'spruce'
      line(192, 384, 192, 10, 5, '#655638')
      for (let i = 0; i < 95; i++) {
        const y = 10 + 360 * rand(),
          sign = i % 2 ? 1 : -1,
          x = 192 + sign * (142 * Math.sin(y * 0.006) + 35) * (0.55 + 0.43 * rand()),
          z = y * 0.72 - 22 * rand()
        line(192, y, x, z, 3, long ? '#203520' : '#798926')
        for (let j = 0; j < 70; j++) {
          const f = j / 70,
            r = long ? 25 * rand() + 6 : 13 * rand() + 5,
            a = 192 + (x - 192) * f,
            b = y + (z - y) * f
          line(
            a,
            b,
            a + sign * r * 0.41,
            b + (j % 2 ? 1 : -1) * r * (1 - f * 0.61),
            long ? 2.7 : 2,
            long ? ['#344e32', '#47603b', '#829461', '#233d2b', '#66805c'][j % 5] : '#8ba432',
          )
        }
      }
    } else if (type === 'leaves') {
      for (let i = 0; i < 125; i++) {
        const a = i * 2.4,
          r = rand() ** 0.55,
          x = 192 + Math.cos(a) * 156 * r,
          y = 192 + Math.sin(a) * 159 * r
        line(192, 286, x, y, 2, '#584829')
        for (let k = 0; k < 42; k++) {
          c.fillStyle = ['#31411b', '#5c772a', '#8ba542', '#698929', '#b2bf52', '#546822'][
            Math.floor(rand() * 6)
          ]
          c.beginPath()
          c.ellipse(
            x + rand() * 63 - 31,
            y + rand() * 56 - 21,
            3 + rand() * 6,
            4 + rand() * 11,
            rand() * 6,
            0,
            7,
          )
          c.fill()
        }
      }
    } else {
      for (let i = 0; i < 170; i++) {
        const x = rand() * 348 + 15,
          h = rand() * 300 + 51,
          lean = rand() * 85 - 37
        const g = c.createLinearGradient(0, 380, 0, 380 - h)
        g.addColorStop(0, '#253517')
        g.addColorStop(1, ['#a9ba45', '#86a737', '#658438', '#cad661'][i % 4])
        c.fillStyle = g
        c.beginPath()
        c.moveTo(x, 384)
        c.quadraticCurveTo(x + lean * 0.23, 384 - h * 0.6, x + lean, 384 - h)
        c.quadraticCurveTo(x + lean * 0.08, 384 - h * 0.65, x + 5, 384)
        c.fill()
      }
    }
  })
}
function canopy(pine: boolean) {
  const c = new Cards()
  for (let j = 0; j < 14; j++) {
    const f = j / 14,
      r = (pine ? 0.145 : 0.223) * (1 - f) ** 0.67
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + j * 2.37 + rand() * 0.27
      const y = (pine ? 0.48 : 0.17) + f * (pine ? 0.49 : 0.8)
      c.quad(
        0,
        y + 0.018 * rand(),
        0,
        r * (0.99 + 0.59 * rand()),
        r * (0.83 + 0.46 * rand()),
        a,
        1.68 + rand() * 0.62 - 0.75 * f,
        new T.Color().setScalar(0.67 + rand() * 0.44 + f * 0.31),
      )
      if (i % 2 === 0)
        c.quad(
          0.3 * r * Math.sin(a),
          y - 0.032,
          -0.3 * r * Math.cos(a),
          r * 1.25,
          r * 0.7,
          a,
          0.75,
          new T.Color(0.63, 0.71, 0.66),
        )
    }
  }
  for (let i = 0; i < 3; i++) c.quad(0, 0.878, 0, 0.09, 0.138, i * 1.05, 0.06, new T.Color(0.93, 1, 0.87))
  return c.geometry()
}
function shrub(grass = false) {
  const c = new Cards()
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4,
      r = rand() * 0.38
    c.quad(
      r * Math.cos(a),
      grass ? 0 : rand() * 0.32 - 0.14,
      r * Math.sin(a),
      0.64 + rand() * 0.51,
      grass ? 1.17 : 1.01,
      a + 0.63,
      rand() * 0.86 - 0.34,
      new T.Color().setScalar(0.75 + rand() * 0.57),
    )
  }
  return c.geometry()
}
function instance(
  scene: T.Object3D,
  geo: T.BufferGeometry,
  mat: T.Material,
  transforms: T.Matrix4[],
  shadows = true,
) {
  const m = new T.InstancedMesh(geo, mat, transforms.length)
  transforms.forEach((p, i) => m.setMatrixAt(i, p))
  m.castShadow = shadows
  m.receiveShadow = true
  scene.add(m)
  return m
}
function transform(x: number, y: number, z: number, w: number, h: number, d: number, a = 0) {
  return new T.Matrix4()
    .makeRotationY(a)
    .scale(new T.Vector3(w, h, d))
    .setPosition(x, y, z)
}
function sprig(map: T.Texture, t: { value: number }, s: number, fade?: { value: number }) {
  const m = new T.MeshLambertMaterial({ map, alphaTest: 0.42, side: T.DoubleSide, vertexColors: true })
  wind(m, t, s, fade)
  return m
}
export function forest(scene: T.Scene, time: { value: number }) {
  const bark = new T.MeshStandardMaterial({ map: assets.maps.bark, color: 0xac907f })
  const trunk = new T.CylinderGeometry(0.23, 0.56, 1, 9)
  trunk.translate(0, 0.5, 0)
  const mats = {
    tree: sprig(foliage('spruce'), time, 0.0015),
    leaf: sprig(foliage('leaves'), time, 0.007),
    grass: sprig(foliage('grass'), time, 0.035),
    fern: sprig(foliage('fern'), time, 0.027),
  }
  const trees: T.Matrix4[] = [],
    pines: T.Matrix4[] = [],
    trunks: T.Matrix4[] = [],
    leaves: T.Matrix4[] = [],
    bush: T.Matrix4[] = [],
    tufts: T.Matrix4[] = [],
    ferns: T.Matrix4[] = []
  function tree(x: number, y: number, z: number, w: number, h: number, a: number, k: string) {
    trunks.push(transform(x, y - 0.32, z, w * 1.19, k === 'fruit' ? h * 0.63 : h, w * 1.19, a))
    if (k === 'fruit') {
      for (let i = 0; i < 7; i++)
        leaves.push(
          transform(
            x + Math.sin(i * 2.4) * h * 0.21,
            y + h * (0.26 + 0.24 * rand()),
            z + Math.cos(i * 2.4) * h * 0.21,
            h * 0.51,
            h * 0.61,
            h * 0.51,
            a + i,
          ),
        )
    } else (k === 'pine' ? pines : trees).push(transform(x, y, z, h, h, h, a))
  }
  for (const b of landscape.boxes) {
    const { x, y, z, w, h, a, kind } = b
    if (['fruit', 'pine', 'tree'].includes(kind)) tree(x, y, z, w, h, a, kind)
    if (kind === 'bush' || kind === 'tuft')
      (kind === 'bush' ? bush : tufts).push(transform(x, y - 0.13, z, w, h, w, a))
    if (x > 50 && kind === 'tree')
      for (let i = 0; i < 6; i++) {
        const u = x + rand() * 4 - 2,
          v = z + rand() * 4 - 2
        ferns.push(transform(u, height(u, v), v, 0.88, 0.74, 0.88, rand() * 6))
      }
  }
  // Tree line beyond the playable terrain.
  const far = new Cards()
  for (let i = 0; i < 4; i++)
    far.quad(0, 0, 0, 0.49, 1, (i * Math.PI) / 4, 0, new T.Color(0.78, 0.82, 0.76))
  const imprint = picture(256, 512, (c) => {
    c.fillStyle = '#3c3321'
    c.fillRect(124, 75, 8, 445)
    for (let k = 0; k < 5400; k++) {
      const y = rand() * 455 + 5,
        x = (rand() - 0.5) * 0.51 * y * (0.76 + 0.24 * Math.sin(y * 0.16))
      c.fillStyle = ['#344831', '#2b4231', '#243729', '#566c42', '#476338'][k % 5]
      c.beginPath()
      c.ellipse(
        128 + x,
        y + Math.abs(x) * 0.23,
        2 + rand() * 5,
        3 + rand() * 13,
        x > 0 ? -1.1 : 1.1,
        0,
        7,
      )
      c.fill()
    }
  })
  const line: T.Matrix4[] = []
  for (let i = 0; i < 1650; i++) {
    const a = rand() * 6.283,
      s = Math.sin(a),
      c = Math.cos(a),
      d = 151 / Math.max(Math.abs(s), Math.abs(c)) + rand() * 73,
      x = d * s,
      z = d * c,
      h = 7 + rand() * 19
    line.push(
      transform(
        x,
        height(x, z) - 1 + Math.max(0, Math.max(Math.abs(x), Math.abs(z)) - 165) * 0.29,
        z,
        h,
        h,
        h,
        a,
      ),
    )
  }
  instance(scene, far.geometry(), sprig(imprint, time, 0), line, false)
  instance(scene, trunk, bark, trunks)
  const spruce = canopy(false),
    pine = canopy(true)
  const high = [instance(scene, spruce, mats.tree, trees), instance(scene, pine, mats.tree, pines)]
  const low = [
    instance(scene, far.geometry(), sprig(imprint, time, 0), trees, false),
    instance(scene, far.geometry(), sprig(imprint, time, 0), pines, false),
  ]
  const foliageGeo = shrub()
  instance(scene, foliageGeo, mats.leaf, leaves)
  instance(scene, foliageGeo, mats.leaf, bush)
  instance(scene, shrub(true), mats.grass, tufts)
  const fern = new Cards()
  for (let i = 0; i < 9; i++) fern.quad(0, 0, 0, 0.44, 0.66, i * 2.39, i * 0.12, new T.Color(1, 1, 1))
  instance(scene, fern.geometry(), mats.fern, ferns, false)
  const extras = instance(
    scene,
    foliageGeo,
    mats.leaf,
    Array.from({ length: 16 }, () => new T.Matrix4()),
  )
  return (p: Point, quality: number, w: World) => {
    for (const [i, list] of [trees, pines].entries()) {
      const near = high[i],
        far = low[i]
      near.count = far.count = 0
      for (const m of list) {
        const l = m.elements
        const dst = (l[12] - p.x) ** 2 + (l[14] - p.z) ** 2 < [34, 59, 84][quality] ** 2 ? near : far
        dst.setMatrixAt(dst.count++, m)
      }
      for (const m of [near, far]) {
        m.instanceMatrix.needsUpdate = true
        m.frustumCulled = false
      }
    }
    extras.count = 0
    for (const b of w.boxes.slice(w.fixed))
      if (b.kind === 'bush' || b.kind === 'fruit') {
        extras.setMatrixAt(extras.count++, transform(b.x, b.y, b.z, b.w * 1.3, b.h, b.w * 1.3, b.a))
      }
    extras.instanceMatrix.needsUpdate = true
    extras.frustumCulled = false
  }
}

function flowers() {
  return picture(384, 384, (c) => {
    for (let i = 0; i < 19; i++) {
      const x = 22 + rand() * 340,
        y = 47 + rand() * 175,
        a = rand() * 28 + 9
      c.strokeStyle = '#657b25'
      c.lineWidth = 3.2
      c.beginPath()
      c.moveTo(x + 4, 384)
      c.quadraticCurveTo(x - 19, 290, x, y)
      c.stroke()
      const hue = ['#fff9df', '#f7d549', '#fffbee', '#fffce0', '#8768cc', '#ffe46c'][i % 6]
      for (let j = 0; j < 9; j++) {
        let theta = j * 0.699
        c.fillStyle = hue
        c.beginPath()
        c.ellipse(
          x + Math.sin(theta) * a * 0.52,
          y + Math.cos(theta) * a * 0.38,
          a * 0.23,
          a * 0.53,
          -theta,
          0,
          7,
        )
        c.fill()
      }
      c.fillStyle = '#e59213'
      c.beginPath()
      c.ellipse(x, y, a * 0.33, a * 0.23, 0, 0, 7)
      c.fill()
    }
  })
}
// Recycle meadow cells around the camera. Only the entering strip is rebuilt.
export class Meadow {
  patches: { x: number; z: number; m: T.InstancedMesh; f: T.InstancedMesh }[] = []
  grass: T.Material
  blossom: T.Material
  prev = ''
  radius = { value: 20 }
  constructor(scene: T.Scene, time: { value: number }) {
    this.grass = sprig(foliage('grass'), time, 0.032, this.radius)
    this.blossom = sprig(flowers(), time, 0.029, this.radius)
    const cards = new Cards(),
      fl = new Cards()
    for (let i = 0; i < 3; i++)
      cards.quad(0, 0, 0, 0.54, 0.195, i * 1.047, 0.24, new T.Color(1.19, 1.13, 1.09))
    for (let i = 0; i < 2; i++) fl.quad(0, 0, 0, 0.38, 0.27, i * 1.57, 0, new T.Color(1.44, 1.44, 1.44))
    const g = cards.geometry(),
      f = fl.geometry()
    for (let i = 0; i < 49; i++) {
      const a = new T.InstancedMesh(g, this.grass, 615),
        b = new T.InstancedMesh(f, this.blossom, 56)
      a.receiveShadow = b.receiveShadow = true
      scene.add(a, b)
      this.patches.push({ x: 999, z: 999, m: a, f: b })
    }
  }
  update(p: Point, w: World, quality: number) {
    const s = 7,
      cx = Math.floor(p.x / s),
      cz = Math.floor(p.z / s),
      r = quality === 0 ? 2 : 3,
      key = [cx, cz, quality, w.site].join(':')
    if (key === this.prev) return
    this.prev = key
    this.radius.value = r * s - 0.5
    const available = this.patches.filter(
      (v) =>
        Math.abs(v.x - cx) > r || Math.abs(v.z - cz) > r || v.m.userData.key !== quality + 10 * w.site,
    )
    for (const a of available) a.m.visible = a.f.visible = false
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) {
        const u = cx + i,
          v = cz + j
        if (this.patches.some((a) => a.x === u && a.z === v && a.m.visible)) continue
        const a = available.pop()!,
          { m, f } = a
        a.x = u
        a.z = v
        m.visible = f.visible = true
        m.userData.key = quality + 10 * w.site
        m.count = f.count = 0
        const rnd = random(101 + u * 17891 + v * 431)
        for (let k = 0; k < [210, 395, 610][quality]; k++) {
          const x = (u + rnd()) * s,
            z = (v + rnd()) * s
          if (
            road(x, z) > 0.24 ||
            plaza(x, z) > 0.1 ||
            Math.abs(z - stream(x)) < 2.7 ||
            inBarn({ x, z }, w.site, 0.15) ||
            w.blocked({ x, z }, 0.12)
          )
            continue
          const y = height(x, z) - 0.022,
            mag = 0.35 + rnd() * 0.72 + 0.18 * Math.sin(x * 2.3 + z * 0.8)
          m.setMatrixAt(m.count++, transform(x, y, z, 1.08, mag, 1, rnd() * 6.28))
          if (f.count < 55 && rnd() < 0.065 + 0.08 * Math.sin(x + z * 0.74))
            f.setMatrixAt(f.count++, transform(x, y + 0.02, z, 1.2, mag * 1.35, 1.24, rnd() * 6.28))
        }
        for (const v of [m, f]) {
          v.instanceMatrix.needsUpdate = true
          v.computeBoundingSphere()
        }
      }
  }
}
export function wildlife(scene: T.Scene) {
  const flyers: T.Group[] = []
  const wing = new T.BufferGeometry()
  wing.setAttribute(
    'position',
    new T.Float32BufferAttribute([0, 0, 0, 0.29, 0.03, 0.12, 0.56, 0.09, -0.03, 0.35, 0.045, -0.1], 3),
  )
  wing.setIndex([0, 1, 2, 0, 2, 3])
  for (let i = 0; i < 28; i++) {
    const group = new T.Group(),
      bird = i < 9
    const mat = new T.MeshBasicMaterial({
      color: bird ? 0x2f3939 : i % 2 ? 0xf6ba35 : 0xfff1b0,
      side: T.DoubleSide,
    })
    for (let side of [-1, 1]) {
      const obj = new T.Mesh(wing, mat)
      obj.scale.x = side
      group.add(obj)
    }
    if (!bird) group.scale.set(0.13, 0.11, 0.27)
    flyers.push(group)
    scene.add(group)
  }
  return (t: number) => {
    for (const [i, g] of flyers.entries()) {
      const bird = i < 9,
        x = bird ? Math.sin(t * 0.07 + i * 0.14) * 86 : Math.sin(i * 48) * 28 + Math.sin(t * 0.8 + i) * 2,
        z = bird
          ? -22 + Math.cos(t * 0.07 + i * 0.13) * 58
          : 72 + Math.cos(i * 17) * 42 + Math.sin(t + i) * 1.4
      g.position.set(
        x,
        bird ? 27 + 5 * Math.sin(i * 5 + t * 0.14) : height(x, z) + 0.65 + 0.21 * Math.cos(t * 2.2 + i),
        z,
      )
      g.rotation.y = i * 0.13 + t * (bird ? -0.07 : 1)
      g.children.forEach(
        (q, j) =>
          (q.rotation.z =
            (j * 2 - 1) * (0.23 + Math.sin(i + t * (bird ? 4 : 22)) * (bird ? 0.32 : 1.14))),
      )
    }
  }
}
