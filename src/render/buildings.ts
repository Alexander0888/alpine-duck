import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { sites, random } from '../game/config'
import { landscape, World, type Box } from '../game/world'
import { bridges, ground, stream, water } from '../game/terrain'
import { assets, picture, mesh, type Tex } from './assets'
type Skin = Tex | 'plain' | 'mark' | 'clock' | 'blooms'
const library = new Map<Skin, T.MeshStandardMaterial>()
const flora = random(19)
function material(name: Skin) {
  if (library.has(name)) return library.get(name)!
  let map: T.Texture | null = null
  if (name === 'mark') {
    map = picture(256, 256, (c) => {
      c.strokeStyle = c.fillStyle = '#fff4c5'
      c.lineWidth = 5
      c.beginPath()
      c.arc(128, 128, 118, 0, 7)
      c.stroke()
      c.beginPath()
      c.moveTo(41, 135)
      c.quadraticCurveTo(78, 152, 127, 127)
      c.bezierCurveTo(162, 112, 119, 89, 153, 69)
      c.bezierCurveTo(166, 60, 191, 66, 195, 88)
      c.lineTo(221, 98)
      c.lineTo(191, 104)
      c.bezierCurveTo(173, 121, 207, 144, 179, 171)
      c.bezierCurveTo(139, 207, 60, 187, 41, 135)
      c.fill()
      c.globalCompositeOperation = 'destination-out'
      c.beginPath()
      c.arc(176, 83, 5, 0, 7)
      c.fill()
      c.lineWidth = 4
      c.beginPath()
      c.moveTo(72, 149)
      c.quadraticCurveTo(104, 176, 145, 148)
      c.stroke()
    })
  } else if (name === 'clock') {
    map = picture(256, 256, (c) => {
      c.translate(128, 128)
      c.beginPath()
      c.arc(0, 0, 126, 0, 7)
      c.fillStyle = '#fdf2d2'
      c.fill()
      c.strokeStyle = '#563416'
      c.lineWidth = 7
      c.stroke()
      c.fillStyle = '#261f15'
      for (let i = 0; i < 12; i++) {
        c.fillRect(-4, -112, 8, 20)
        c.rotate(Math.PI / 6)
      }
      c.lineWidth = 8
      c.beginPath()
      c.moveTo(-52, -38)
      c.lineTo(0, 0)
      c.lineTo(60, -64)
      c.stroke()
    })
  } else if (name === 'blooms') {
    map = picture(512, 128, (c) => {
      for (let j = 0; j < 920; j++) {
        const x = flora() * 512,
          y = flora() * 77 + 23
        c.fillStyle =
          j < 670
            ? ['#466220', '#34451c', '#6d873e'][j % 3]
            : ['#f45063', '#ce1f29', '#fff1cd', '#932140', '#dc4349'][j % 5]
        c.beginPath()
        c.ellipse(x, j < 670 ? y + 12 : y - 10, 4 + flora() * 6, 4 + flora() * 6, flora(), 0, 7)
        c.fill()
      }
    })
  } else if (name !== 'plain') map = assets.maps[name]
  const mat = new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    roughness: 0.89,
    alphaTest: ['mark', 'clock', 'blooms'].includes(name) ? 0.43 : 0,
    side: T.DoubleSide,
  })
  library.set(name, mat)
  return mat
}
const block = new T.BoxGeometry(),
  disc = new T.PlaneGeometry(),
  rock = new T.IcosahedronGeometry(1, 2)
const rp = rock.getAttribute('position')
for (let i = 0; i < rp.count; i++) {
  const x = rp.getX(i),
    y = rp.getY(i),
    z = rp.getZ(i),
    r = 0.93 + 0.125 * Math.cos(6 * x + 3 * z) * Math.sin(4 * y - z)
  rp.setXYZ(i, x * r, Math.min(0.84, y * r), z * r)
}
rock.computeVertexNormals()
const straw = new RoundedBoxGeometry(1, 1, 1, 1, 0.105)
const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 10)
const oak = 0x835b39
type Chunk = { pos: number[]; normal: number[]; uv: number[]; color: number[]; index: number[] }
// Bake static transforms into a single indexed buffer per material.
class Batch {
  chunks = new Map<Skin, Chunk>()
  pose = new T.Matrix4()
  add(
    g: T.BufferGeometry,
    map: Skin,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: number,
    rz = 0,
    ry = 0,
    rx = 0,
    repeat = 0,
  ) {
    const mat = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
    mat.scale(new T.Vector3(w, h, d))
    mat.setPosition(x, y, z)
    mat.premultiply(this.pose)
    const normal = new T.Matrix3().getNormalMatrix(mat)
    const col = new T.Color(tint),
      uv = g.getAttribute('uv'),
      p = g.getAttribute('position'),
      n = g.getAttribute('normal'),
      v = new T.Vector3()
    if (!this.chunks.has(map)) this.chunks.set(map, { pos: [], normal: [], uv: [], color: [], index: [] })
    const chunk = this.chunks.get(map)!,
      offset = chunk.pos.length / 3
    for (let i = 0; i < uv.count; i++) {
      chunk.color.push(col.r, col.g, col.b)
      v.fromBufferAttribute(p, i).applyMatrix4(mat)
      chunk.pos.push(v.x, v.y, v.z)
      v.fromBufferAttribute(n, i).applyNormalMatrix(normal)
      chunk.normal.push(v.x, v.y, v.z)
      const face = Math.floor(i / 4) % 6
      chunk.uv.push(
        uv.getX(i) * (repeat ? (face < 2 ? d : w) / repeat : 1),
        uv.getY(i) * (repeat ? (face === 2 || face === 3 ? d : h) / repeat : 1),
      )
    }
    for (let j = 0; j < (g.index?.count ?? p.count); j++)
      chunk.index.push(offset + (g.index ? g.index.getX(j) : j))
  }
  box(
    map: Skin,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint = 0xffffff,
    rz = 0,
    ry = 0,
    rx = 0,
    repeat = 0,
  ) {
    this.add(block, map, x, y, z, w, h, d, tint, rz, ry, rx, repeat)
  }
  at(x: number, y: number, z: number, a = 0) {
    this.pose.makeRotationY(a).setPosition(x, y, z)
  }
  finish(parent: T.Object3D) {
    for (const [key, b] of this.chunks) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3))
      g.setAttribute('normal', new T.Float32BufferAttribute(b.normal, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(b.color, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2))
      g.setIndex(b.index)
      const o = mesh(parent, g, material(key))
      o.castShadow = !['mark', 'clock', 'blooms'].includes(key)
    }
    this.chunks.clear()
  }
  frame(x: number, y: number, z: number, w: number, h: number) {
    this.box('plain', x, y, z, w + 0.19, h + 0.17, 0.105, 0x60472e)
    this.box('plain', x, y, z + 0.049, w, h, 0.045, 0x293d43)
    this.box('plain', x, y, z + 0.085, 0.052, h, 0.046, 0xffe8bc)
    this.box('plain', x, y + 0.14, z + 0.085, w, 0.053, 0.046, 0xffe8bc)
    this.box('wood', x, y - h * 0.5 - 0.09, z, w + 0.31, 0.125, 0.39, 0xffdeb6)
  }
  roof(
    w: number,
    d: number,
    y: number,
    rise: number,
    tint: number,
    wall: Skin = 'wood',
    gable = 0xb58256,
  ) {
    const run = w * 0.5,
      angle = Math.atan2(rise, run)
    const g = new T.CylinderGeometry(1, 1, 1, 3)
    g.rotateX(-Math.PI / 2)
    g.scale(1.155, 0.66667, 1)
    this.add(g, wall, 0, y + rise / 3, 0, w * 0.5, rise, d, gable)
    for (const k of [-1, 1]) {
      const half = run + 0.96
      this.box(
        'roof',
        k * half * 0.5,
        y + rise - half * 0.5 * Math.tan(angle) + 0.09,
        0,
        half / Math.cos(angle) + 0.1,
        0.23,
        d + 2.36,
        tint,
        -k * angle,
        0,
        0,
        3.1,
      )
      for (const sign of [-1, 1])
        this.box(
          'wood',
          k * half * 0.5,
          y + rise - half * 0.5 * Math.tan(angle) - 0.07,
          sign * (d * 0.5 + 1.17),
          half / Math.cos(angle) + 0.09,
          0.26,
          0.18,
          0x9b6940,
          -k * angle,
        )
      this.box('wood', k * (half - 0.08), y - 0.45, 0, 0.22, 0.27, d + 2.42, 0xad8662)
    }
    this.box('roof', 0, y + rise + 0.15, 0, 0.4, 0.21, d + 2.51, tint)
  }
}
function building(b: Box, base: Batch, fine: Batch) {
  const { w, d, id } = b,
    h = b.kind === 'house' ? 6.2 : b.kind === 'church' ? 7.9 : 3.64
  const col = [0xae7851, 0xd9af7e, 0x9d6f52, 0xffdcab, 0xbf8657][id % 5]
  const roof = [0xe8d6bb, 0xabacae, 0xda9575, 0x9d9186][id % 4]
  const shutter = [0x4c664b, 0x94382c, 0x485d60, 0x685434][id % 4]
  const set = (a = 0) => {
    for (const t of [base, fine]) t.at(b.x, b.y, b.z, b.a + a)
  }
  set()
  if (b.kind === 'church') {
    base.box('plain', 0, h * 0.5 - 0.43, 0, w, h + 0.86, d, 0xf7e6c7)
    base.roof(w, d, h, 3.2, 0x82939c, 'plain', 0xf7e6c7)
    base.box('stone', 0, 0.1, 0, w + 0.14, 1.44, d + 0.14, 0xe8dfd0, 0, 0, 0, 3)
    const z = d / 2 - 2
    base.box('plain', 0, 8.6, z, 4.95, 17.6, 4.6, 0xfff0cf)
    for (const y of [10.2, 13.8, 17.25]) base.box('plain', 0, y, z, 5.37, 0.34, 4.94, 0xaa8f6b)
    const spire = new T.ConeGeometry(0.715, 1, 4)
    spire.rotateY(Math.PI * 0.25)
    base.add(spire, 'roof', 0, 22.15, z, 6.4, 9.7, 6.35, 0x617c83)
    base.box('plain', 0, 27.23, z, 0.12, 2.25, 0.12, 0xb78430)
    base.box('plain', 0, 27.65, z, 1.28, 0.12, 0.13, 0xb78430)
    for (let k = 0; k < 4; k++) {
      base.at(b.x, b.y, b.z + z, (k * Math.PI) / 2)
      base.add(disc, 'clock', 0, 12.05, 2.51, 2.65, 2.65, 1, 0xffffff)
      for (const x of [-0.63, 0.63]) base.box('plain', x, 15.52, 2.38, 0.85, 2.31, 0.24, 0x3d3528)
    }
    for (const side of [-1, 1]) {
      set((side * Math.PI) / 2)
      for (let i = -6; i <= 6; i += 3) base.frame(i, 4.3, w / 2, 0.96, 3)
    }
    set()
    for (const k of [-1, 1]) {
      const x = k * 3.35
      base.frame(x, 4.65, d / 2 + 0.1, 0.92, 2.86)
      fine.box('stone', k * 4.82, 3.94, d / 2 + 0.05, 0.48, 7.83, 0.58, 0xffffff, 0, 0, 0, 2)
      base.box('stone', k * 1.46, 1.98, d / 2 + 0.49, 0.38, 3.96, 0.67, 0xe1d6bd, 0, 0, 0, 1.6)
    }
    for (let j = 0; j <= 14; j++) {
      const a = (j * Math.PI) / 14
      base.box(
        'stone',
        1.45 * Math.cos(a),
        3.92 + 1.45 * Math.sin(a),
        d / 2 + 0.43,
        0.48,
        0.34,
        0.71,
        0xd7c6a0,
        a,
      )
    }
    base.add(cylinder, 'wood', 0, 3.8, d / 2 + 0.32, 2.58, 0.3, 2.58, oak, 0, 0, Math.PI / 2)
    base.box('wood', 0, 1.92, d / 2 + 0.32, 2.58, 3.84, 0.36, oak)
    for (const sign of [-1, 1]) {
      for (const j of [0.78, 2.68])
        fine.box('plain', sign * 0.91, j, d / 2 + 0.54, 0.69, 0.092, 0.08, 0x282424)
      fine.box('plain', sign * 0.14, 1.45, d / 2 + 0.54, 0.12, 0.21, 0.08, 0xc69956)
    }
    base.box('plain', 0, 1.93, d / 2 + 0.52, 0.05, 3.87, 0.032, 0x382112)
    base.box('plain', 0, 7.37, d / 2 + 0.2, 0.24, 2.33, 0.2, 0x664225)
    base.box('plain', 0, 7.78, d / 2 + 0.2, 1.42, 0.23, 0.2, 0x664225)
    return
  }
  const house = b.kind === 'house'
  base.box('wood', 0, h / 2 - 0.25, 0, w, h + 0.5, d, col, 0, 0, 0, 3.25)
  base.roof(w, d, h, house ? 2.31 : 1.73, roof, 'wood', col)
  if (!house) {
    base.box('wood', 0, 1.55, d / 2 + 0.11, 3.1, 3.14, 0.22, 0x68432b)
    for (const k of [-1, 1]) {
      base.box('plain', k * 0.78, 1.57, d / 2 + 0.25, 0.138, 3.42, 0.08, 0x946c43, k * 0.41)
      base.box('wood', k * 1.67, 1.68, d / 2 + 0.21, 0.2, 3.6, 0.18, oak)
      base.frame(k * 2.54, 2.17, d / 2, 0.68, 0.78)
    }
    return
  }
  base.box(
    id % 3 === 2 ? 'stone' : 'plain',
    0,
    1.16,
    0,
    w + 0.036,
    3.49,
    d + 0.036,
    id % 3 === 2 ? 0xffffff : 0xf1e5ce,
    0,
    0,
    0,
    2.76,
  )
  base.box('stone', 0, 0.03, 0, w + 0.15, 1.01, d + 0.15, 0xead9c7, 0, 0, 0, 2.5)
  base.box('stone', w * 0.24, h + 1.09, -1.6, 0.93, 4.03, 1, 0xd4c6b2, 0, 0, 0, 1.8)
  base.box('plain', w * 0.24, h + 3.1, -1.6, 1.21, 0.22, 1.28, 0x564239)
  for (const floor of [3, 5.93]) base.box('wood', 0, floor, 0, w + 0.25, 0.2, d + 0.24, 0x855f41)
  for (let j = 0; j < 4; j++) {
    set((j * Math.PI) / 2)
    const front = j % 2 === 0,
      wide = front ? w : d,
      z = (front ? d : w) * 0.5 + 0.07
    for (const i of [-1, 0, 1]) {
      const x = i * wide * 0.316
      if (i || !front) base.frame(x, 1.69, z, 1.15, 1.22)
      else {
        base.box('wood', 0, 1.16, z, 1.44, 2.38, 0.14, 0x91613f)
        fine.box('plain', 0.48, 1.1, z + 0.1, 0.12, 0.12, 0.12, 0xe5be59)
        fine.box('wood', 0, 2.56, z, 2.06, 0.16, 0.82, 0xa97b51)
      }
      base.frame(x, 4.51, z, 1.31, 1.58)
      for (const k of [-1, 1]) {
        base.box('plain', x + k * 1.06, 4.51, z + 0.094, 0.56, 1.67, 0.1, shutter)
        fine.box('wood', x + k * 1.06, 4.51, z + 0.16, 0.073, 1.52, 0.055, 0xd6ae76, k * 0.27)
      }
      if (j === 0 || j === 2 || i === 1) {
        const v = z + (j === 0 ? 1.23 : 0.23),
          y = j === 0 ? 4.02 : 3.65
        base.box('wood', x, y, v, 1.84, 0.31, 0.45, 0xb17b46)
        base.add(disc, 'blooms', x, y + 0.24, v + 0.235, 2.15, 0.55, 1, 0xffffff)
      }
    }
    if (j === 0 && [1, 3, 7, 12, 15].includes(id)) {
      fine.box('plain', 1.53, 3.3, z + 1.42, 1.27, 1.22, 0.032, 0xb92b27)
      fine.box('plain', 1.53, 3.3, z + 1.44, 0.24, 0.79, 0.033, 0xfaf5ec)
      fine.box('plain', 1.53, 3.3, z + 1.44, 0.79, 0.24, 0.033, 0xfaf5ec)
    }
    if (front) {
      base.frame(0, 6.78, z, 1, 0.91)
      if (j === 0 || id % 2) {
        const l = wide + 0.31
        base.box('wood', 0, 3.21, z + 0.52, l, 0.22, 1.44, col)
        base.box('wood', 0, 4.15, z + 1.11, l, 0.16, 0.18, 0xe8b888)
        for (let x = -l / 2 + 0.1; x < l / 2; x += 0.297)
          base.box('wood', x, 3.68, z + 1.09, 0.172, 0.87, 0.119, col)
        for (const k of [-1, 1]) {
          base.box('wood', k * (wide * 0.48), 4.46, z + 0.98, 0.2, 3.1, 0.2, col)
          base.box('wood', k * (wide * 0.48), 3.67, z + 0.47, 0.14, 0.87, 1.17, col)
        }
      }
      for (let x = -wide * 0.5; x <= wide * 0.5; x += 0.91)
        fine.box('wood', x, 5.89 + 2.28 * (1 - (2 * Math.abs(x)) / wide), z + 0.41, 0.16, 0.24, 1.21, oak)
    }
  }
}
function prop(b: Box, t: Batch) {
  const { x, y, z, a, w, d, h, id } = b
  t.at(x, y, z, a)
  switch (b.kind) {
    case 'lamp':
      t.add(cylinder, 'plain', 0, h * 0.47, 0, 0.11, h, 0.11, 0x2d3632)
      t.add(cylinder, 'plain', 0, 0.21, 0, 0.34, 0.5, 0.34, 0x303633)
      t.box('plain', 0, h - 0.25, 0, 0.41, 0.52, 0.41, 0xffebc0)
      for (const k of [-1, 1]) t.box('plain', 0, h - 0.25 + k * 0.29, 0, 0.58, 0.08, 0.58, 0x303633)
      break
    case 'fountain':
      t.add(cylinder, 'stone', 0, 0.03, 0, 3.4, 0.51, 3.4, 0xd4cabc)
      for (let i = 0; i < 14; i++) {
        const u = (i * Math.PI) / 7
        t.box('stone', 1.54 * Math.sin(u), 0.44, 1.54 * Math.cos(u), 0.72, 0.58, 0.38, 0xf3ebdc, 0, u)
      }
      t.add(cylinder, 'plain', 0, 0.54, 0, 2.99, 0.05, 2.99, 0x69acac)
      t.add(cylinder, 'stone', 0, 1.02, 0, 0.47, 1.42, 0.47, 0xb1a998)
      t.add(cylinder, 'stone', 0, 1.7, 0, 1.23, 0.23, 1.23, 0xf4d4aa)
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6
        t.add(
          cylinder,
          'plain',
          0.54 * Math.sin(a),
          1.08,
          0.54 * Math.cos(a),
          0.032,
          1.1,
          0.032,
          0xc6f2f4,
        )
      }
      break
    case 'bed':
      t.box('stone', 0, 0.06, 0, w, 0.33, d)
      for (let i = -1; i <= 1; i++) {
        t.add(disc, 'blooms', 0, 0.46, i * d * 0.3, w, 0.72, 1, 0xffffff)
        t.add(disc, 'blooms', i * w * 0.3, 0.43, 0, d, 0.63, 1, 0xffffff, 0, Math.PI / 2)
      }
      break
    case 'bench':
      t.box('wood', 0, 0.51, 0, w, 0.12, 0.53, 0xe5b876)
      t.box('wood', 0, 0.86, -0.24, w, 0.34, 0.093, 0xb98457)
      for (const k of [-1, 1]) t.box('plain', 0.84 * k, 0.28, 0, 0.11, 0.65, 0.41, 0x353330)
      break
    case 'fence':
    case 'rail':
      t.box('wood', 0, h * 0.43, -d * 0.48, 0.15, h * 1.44, 0.16, 0xd7b284)
      for (const r of [0.37, 0.87]) t.box('wood', 0, r * h, 0, 0.11, 0.136, d + 0.07, 0xf1ce93)
      if (b.kind === 'fence')
        for (let j = -d * 0.5 + 0.12; j < d * 0.5; j += 0.22)
          t.box('wood', -0.11, h * 0.45, j, 0.1, h * 1.15, 0.215, 0xa3815b)
      break
    case 'log':
      t.add(cylinder, 'bark', 0, 0.25, 0, 0.55, d, 0.55, 0xffffff, 0, 0, Math.PI / 2)
      for (const k of [-1, 1])
        t.add(cylinder, 'wood', 0, 0.25, k * d * 0.5, 0.46, 0.04, 0.46, 0xffdfa6, 0, 0, Math.PI / 2)
      break
    case 'wall':
      t.box('stone', 0, h * 0.34, 0, w, h * 1.34, d + 0.03, 0xeee4d1, 0, 0, 0, 2.2)
      t.box('stone', 0, h, 0, w + 0.09, 0.15, d, 0xccc5b3)
      break
    case 'rock':
      t.add(rock, 'rock', 0, h * 0.31, 0, w * 0.6, h * 0.84, d * 0.6, 0xd1d1c8, id * 0.046)
      break
    case 'logs':
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 12 - j; i++)
          t.add(
            cylinder,
            'bark',
            0,
            0.11 + j * 0.21,
            (i - 5.5 + j * 0.5) * 0.233,
            0.239,
            0.83,
            0.239,
            0xd2ab82,
            Math.PI / 2,
          )
      break
    case 'crate':
      t.box('wood', 0, h * 0.5, 0, w, h, d, 0xe6c193)
      for (const k of [-1, 1]) {
        t.box('plain', 0, h * 0.5, k * d * 0.5, w * 1.26, 0.118, 0.07, 0x573d23, 0.75)
        t.box('wood', 0, h * 0.5 + k * (h / 2 - 0.05), 0, w + 0.035, 0.13, d + 0.07, 0xac7a55)
      }
      break
    case 'hay':
    case 'hide': {
      const rows = h > 1.48 ? 2 : 1,
        cols = w > 2 ? 2 : 1
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const x0 = ((i - (cols - 1) * 0.5) * w) / cols
          t.add(straw, 'hay', x0, (h * (j + 0.5)) / rows, 0, w / cols, h / rows, d, 0xffd476, j * 0.031)
          for (const k of [-1, 1])
            t.box(
              'plain',
              x0 + ((k * w) / cols) * 0.274,
              (h * (j + 0.5)) / rows,
              0,
              0.029,
              h / rows + 0.012,
              d + 0.013,
              0x98744c,
            )
        }
      break
    }
  }
}
function barn(t: Batch, site: number) {
  const { x, z } = sites[site],
    y = ground(x, z)
  t.at(x, y, z)
  t.roof(5, 7, 3.35, 1.47, 0x9a8980)
  t.box('wood', 0, -0.061, 0, 4.94, 0.15, 7, 0xe0bf8d, 0, 0, 0, 2)
  t.box('wood', 0, 2.99, 3.43, 2.23, 0.83, 0.16, 0xb88b62)
  for (const k of [-1, 1]) {
    t.box('wood', k * 1.09, 1.37, 3.58, 0.15, 2.86, 0.22, 0x764426)
    for (const p of [-3.28, -1.2, 1.15, 3.28]) {
      t.box('wood', k * 2.26, 1.71, p, 0.195, 3.52, 0.23, 0x835635)
      t.box('wood', k * 1.92, 2.96, p, 0.18, 1.25, 0.18, 0xae7e4e, k * 0.79)
      t.box('wood', 0, 3.44, p, 4.95, 0.26, 0.26, 0x895632)
    }
  }
  // Door slides aside along the front, leaving the opening clear.
  t.box('plain', 0, 2.72, 3.68, 4.89, 0.12, 0.13, 0x312c24)
  t.box('wood', -1.64, 1.32, 3.71, 1.45, 2.59, 0.15, 0x895538)
  for (const j of [0.24, 2.39]) t.box('wood', -1.64, j, 3.81, 1.53, 0.17, 0.11, 0xdeab71)
  t.add(disc, 'mark', -1.64, 1.32, 3.81, 1.05, 1.05, 1, 0xffda88)
  t.box('wood', 1.63, 1.55, 3.58, 1.4, 0.17, 0.15, 0xb79068, 0.73)
  for (let i = 0; i < 22; i++)
    t.box(
      'plain',
      1.35 + Math.sin(7 * i) * 0.37,
      0.047,
      4.45 + Math.cos(4 * i) * 0.43,
      0.024,
      0.025,
      0.54,
      0xe7c473,
      0,
      i,
    )
  for (let i = 0; i < 90; i++)
    t.box(
      'plain',
      Math.sin(37 * i) * 1.32,
      0.04,
      -2.4 + Math.cos(57 * i) * 0.5,
      0.008,
      0.006,
      0.29,
      0xc09049,
      0,
      7 * i,
    )
  for (let i = 0; i < 3; i++)
    t.box('wood', 1.94, 1 + i * 0.21, 2.92, 0.043, 2, 0.066, 0xb9966b, 0.15, i * 0.06)
}
export function town(scene: T.Scene) {
  const base = new Batch(),
    detail = new Batch()
  for (const b of landscape.boxes) {
    if (b.kind === 'church' || b.kind === 'house' || b.kind === 'farm') building(b, base, detail)
    else prop(b, base)
  }
  for (const x of bridges) {
    const y = water(x) + 0.528,
      z = stream(x)
    base.at(x, y, z)
    for (let i = -15; i <= 15; i++)
      base.box('wood', 0, -0.11, i * 0.31, 3.16, 0.195, 0.303, i % 2 ? 0xcdac79 : 0xd0b384)
    for (const k of [-1, 1]) base.box('wood', k * 1.26, -0.27, 0, 0.24, 0.37, 9.82, oak)
  }
  base.finish(scene)
  detail.finish(scene)
}
export class Goal {
  root = new T.Group()
  swap(w: World) {
    this.root.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose()
        if (o.material instanceof T.MeshBasicMaterial) o.material.dispose()
      }
    })
    this.root.clear()
    const t = new Batch()
    for (const b of w.boxes.slice(w.fixed)) {
      if (b.kind === 'barn') {
        t.at(b.x, b.y, b.z)
        t.box('wood', 0, 1.63, 0, b.w, 3.48, b.d, 0xc08e63, 0, 0, 0, 2.78)
        if (b.d === 7) {
          for (let z = -3.45; z < 3.51; z += 0.37)
            t.box('plain', 0, 1.65, z, b.w + 0.012, 3.33, 0.018, 0x51331e)
        }
      } else prop(b, t)
    }
    barn(t, w.site)
    t.finish(this.root)
    const s = sites[w.site]
    const light = new T.PointLight(0xffdb99, 12, 6, 1.75)
    light.position.set(s.x, ground(s.x, s.z) + 2.47, s.z - 0.27)
    this.root.add(light)
    const beams = new T.BufferGeometry(),
      points: number[] = []
    for (let i = 0; i < 12; i++) {
      const x = s.x - 2.31,
        y = ground(s.x, s.z),
        z = s.z - 2.82 + i * 0.463
      points.push(x, y + 3, z, x + 2.51, y + 0.021, z + 0.3, x + 2.3, y + 0.021, z + 0.38)
    }
    beams.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    const m = mesh(
      this.root,
      beams,
      new T.MeshBasicMaterial({
        color: 0xffdfaa,
        transparent: true,
        opacity: 0.085,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    )
    m.castShadow = false
  }
}
