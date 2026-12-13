import { B, sites, clamp, random, type Point, type Vec, type Pair } from './config'
import { bridges, buildings, ground, stream, plaza, road } from './terrain'
export type Kind =
  | 'house'
  | 'farm'
  | 'church'
  | 'tree'
  | 'fruit'
  | 'pine'
  | 'rock'
  | 'bush'
  | 'tuft'
  | 'hay'
  | 'wall'
  | 'rail'
  | 'fence'
  | 'log'
  | 'bench'
  | 'lamp'
  | 'fountain'
  | 'bed'
  | 'logs'
  | 'barn'
  | 'crate'
  | 'hide'
export type Box = Vec & {
  kind: Kind
  w: number
  d: number
  h: number
  a: number
  c: number
  s: number
  r: number
  soft: boolean
  ghost: boolean
  id: number
  mark: number
}

export const local = (p: Point, b: Box) => ({
  x: (p.x - b.x) * b.c - (p.z - b.z) * b.s,
  z: (p.z - b.z) * b.c + (p.x - b.x) * b.s,
})
export function overlaps(p: Point, b: Box, r: number) {
  const { x, z } = local(p, b)
  return Math.abs(x) < b.w / 2 + r && Math.abs(z) < b.d / 2 + r
}
export class Space {
  cells = new Map<number, Box[]>()
  boxes: Box[] = []
  stamp = 1
  add(
    kind: Kind,
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    a = 0,
    id = 0,
    y = ground(x, z),
  ) {
    const r = Math.hypot(w, d) / 2
    const b = {
      kind,
      x,
      z,
      w,
      d,
      h,
      a,
      c: Math.cos(a),
      s: Math.sin(a),
      y,
      r,
      id,
      mark: 0,
      soft: kind === 'bush' || kind === 'tuft',
      ghost: kind === 'tuft' || kind === 'bush',
    }
    this.boxes.push(b)
    for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++)
      for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) {
        const k = i * 200 + j
        if (!this.cells.has(k)) this.cells.set(k, [])
        this.cells.get(k)!.push(b)
      }
    return b
  }
  query(x: number, z: number, r: number, fn: (b: Box) => boolean) {
    const stamp = ++this.stamp
    for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++)
      for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) {
        const cell = this.cells.get(i * 200 + j)
        if (cell)
          for (const b of cell)
            if (b.mark !== stamp) {
              b.mark = stamp
              if (fn(b)) return true
            }
      }
    return false
  }
  blocked(p: Point, r: number, feet = -Infinity, vegetation = false) {
    return this.query(
      p.x,
      p.z,
      r,
      (b) => (vegetation || !b.ghost) && b.y + b.h > feet + 0.015 && overlaps(p, b, r),
    )
  }
  // Segment against oriented slabs, plus terrain. Returns the first impact fraction.
  cast(start: Vec, end: Vec, vision: boolean, r = 0) {
    const dx = end.x - start.x,
      dy = end.y - start.y,
      dz = end.z - start.z,
      len = Math.hypot(dx, dz)
    let hit = 1
    this.query(start.x + 0.5 * dx, start.z + 0.5 * dz, len * 0.5 + r, (b) => {
      if (b.soft && !vision) return false
      const p = local(start, b)
      let lo = 0,
        hi = hit
      function cut(q: number, v: number, min: number, max: number) {
        if (Math.abs(v) < 1e-9) return q >= min && q <= max
        const a = (min - q) / v,
          c = (max - q) / v
        lo = Math.max(lo, Math.min(a, c))
        hi = Math.min(hi, Math.max(a, c))
        return hi >= lo
      }
      if (
        cut(p.x, dx * b.c - dz * b.s, -b.w / 2 - r, b.w / 2 + r) &&
        cut(p.z, dz * b.c + dx * b.s, -b.d / 2 - r, b.d / 2 + r) &&
        cut(start.y, dy, b.y - 1 - r, b.y + b.h + r)
      )
        hit = lo
      return hit === 0
    })
    const n = Math.max(1, Math.ceil(len / 0.26))
    for (let i = 1; i <= n && i / n <= hit; i++) {
      const t = i / n
      if (start.y + dy * t - r < ground(start.x + t * dx, start.z + t * dz)) {
        hit = t
        break
      }
    }
    return hit
  }
  move(p: Point, dx: number, dz: number, r: number, y = -Infinity) {
    const X = clamp(p.x + dx, -B.half + r, B.half - r),
      Z = clamp(p.z + dz, -B.half + r, B.half - r)
    if (!this.blocked({ x: X, z: p.z }, r, y)) p.x = X
    if (!this.blocked({ x: p.x, z: Z }, r, y)) p.z = Z
  }
}
export function inBarn(p: Point, site: number, pad = 0) {
  const s = sites[site]
  return Math.abs(p.x - s.x) < 2.5 + pad && Math.abs(p.z - s.z) < 3.5 + pad
}
export function inHay(p: Point, site: number) {
  const s = sites[site]
  return Math.abs(p.x - s.x) < 1.38 && p.z - s.z < -1.72 && p.z - s.z > -3.32
}
const safe = (p: Point) => sites.every((q) => Math.abs(p.x - q.x) > 6 || p.z - q.z > 10 || p.z - q.z < -6)
export function countryside() {
  const w = new Space(),
    rnd = random(217)
  for (const b of buildings) {
    w.add(
      b.kind,
      b.x,
      b.z,
      b.w,
      b.d,
      b.kind === 'house' ? 8.6 : b.kind === 'church' ? 11 : 5.4,
      b.a,
      b.id,
    )
    if (b.kind === 'house') {
      function side(kind: Kind, u: number, v: number, x: number, z: number, h: number) {
        w.add(
          kind,
          b.x + u * Math.cos(b.a) + v * Math.sin(b.a),
          b.z - u * Math.sin(b.a) + v * Math.cos(b.a),
          x,
          z,
          h,
          b.a,
          b.id,
        )
      }
      side('logs', b.w / 2 + 0.43, 1, 0.84, 3, 1.12)
      side('bed', -b.w * 0.32, b.d / 2 + 0.59, 2.9, 1, 0.64)
    }
  }
  w.add('fountain', 0, -1, 3.3, 3.3, 1.65)
  for (const k of [-1, 1])
    for (const m of [-1, 1]) {
      w.add('bench', k * 7, m * 4, 2.2, 0.63, 0.95, -k * 1.57)
      w.add('lamp', k * 6, m * 7, 0.24, 0.24, 3.7)
      w.add('bed', k * 9, m * 2, 1, 2.5, 0.6)
    }
  for (const b of bridges)
    for (const k of [-1, 1])
      for (let j = -4; j <= 4; j += 2)
        w.add('rail', b + k * 1.52, stream(b) + j, 0.13, 2, 1.05, 0, 1, ground(b, stream(b)))
  function fence(x: number, z: number, len: number, vertical = false, kind: Kind = 'rail') {
    const a = vertical ? 0 : Math.PI / 2
    const steps = Math.round(len / 2.4),
      step = len / steps
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) * step,
        p = { x: x + (vertical ? 0 : t), z: z + (vertical ? t : 0) }
      if (road(p.x, p.z) < 0.25 && safe(p) && !w.blocked(p, 0.65))
        w.add(
          kind,
          p.x,
          p.z,
          kind === 'wall' ? 0.65 : 0.17,
          step + 0.035,
          kind === 'fence' ? 1.68 : kind === 'wall' ? 1.38 : 1.04,
          a,
        )
    }
  }
  for (const [x, z, d, v] of [
    [-125, 14, 50, 0],
    [-109, 15, 25, 1],
    [-98, 48, 34, 0],
    [-63, 18, 20, 1],
    [-123, -67, 69, 0],
    [-90, -63, 45, 1],
    [-60, -63, 26, 1],
    [-59, -14, 32, 1],
    [-53, 46, 27, 0],
    [16, 53, 43, 0],
    [24, 53, 13, 1],
    [-28, 88, 21, 0],
    [10, 95, 24, 0],
    [65, -5, 34, 1],
    [-101, 87, 28, 0],
  ])
    fence(x, z, d, !!v)
  for (const [x, z, len] of [
    [-62, -105, 42],
    [-12, -84, 28],
    [25, -49, 25],
    [91, -91, 22],
    [-37, 26, 16],
    [42, 59, 23],
  ])
    fence(x, z, len, false, 'wall')
  for (const [x, z, len] of [
    [-102, 24, 10],
    [35, 29, 14],
    [-38, -18, 13],
    [48, -22, 13],
    [-105, -38, 17],
  ])
    fence(x, z, len, true, 'fence')
  const row: Pair[] = [
    [-12, 57],
    [9, 62],
    [15, 87],
    [-15, 95],
    [-46, 53],
    [46, 27],
    [-37, 14],
    [-62, -10],
    [59, -16],
    [-11, -50],
    [-48, -71],
    [51, -84],
    [-19, -99],
    [-81, 32],
    [-102, 36],
    [-97, 16],
    [-82, -53],
    [-112, -54],
    [-93, -71],
    [-53, 13],
    [-53, 27],
    [-70, 55],
    [32, 67],
    [102, 48],
  ]
  row.forEach(([x, z], i) => {
    if (!w.blocked({ x, z }, 1)) w.add('hay', x, z, 2.75, 1.85, 1.78, rnd() * 3, i)
  })
  function plant(kind: Kind, x: number, z: number, d: number, h: number, r: number) {
    if (
      !safe({ x, z }) ||
      w.blocked({ x, z }, r, -Infinity, true) ||
      road(x, z) > 0.07 ||
      plaza(x, z) > 0.01 ||
      Math.abs(z - stream(x)) < 3.1 ||
      Math.hypot(x, z - 112) < 6 ||
      Math.hypot(x, z - 47) < 5
    )
      return false
    w.add(kind, x, z, d, d, h, rnd() * 6.28, Math.floor(rnd() * 10))
    return true
  }
  for (let x = -110; x <= -94; x += 6)
    for (let z = -42; z <= -17; z += 6) plant('fruit', x, z, 0.42, 5.5 + rnd(), 2)
  for (const [x, z] of [
    [-12, 43],
    [14, 48],
    [-6, 63],
    [8, 94],
    [-20, 106],
    [25, 115],
    [-17, 78],
    [69, -40],
    [76, -36],
    [87, -43],
    [91, -32],
    [128, 60],
    [111, 60],
  ])
    plant('tree', x, z, 0.55, 10 + rnd() * 5, 1.1)
  for (let i = 0; i < 355; i++) {
    const x = i < 125 ? 70 + 74 * rnd() : rnd() * 288 - 144,
      z = i < 125 ? rnd() * 177 - 128 : rnd() * 282 - 141
    if (((z > 64 || (x < -60 && z > -70)) && rnd() < 0.7) || (Math.abs(x) < 10 && z > -40 && z < 115))
      continue
    const kind = rnd() < 0.16 ? 'fruit' : rnd() < 0.25 ? 'pine' : 'tree'
    plant(kind, x, z, 0.34 + rnd() * 0.46, kind === 'fruit' ? 5 + rnd() * 4 : 8 + rnd() * 11, 1.85)
  }
  for (let i = 0; i < 390; i++) {
    let x = rnd() * 286 - 143,
      z = rnd() * 276 - 138
    if (i < 32) {
      x = 105 + 38 * rnd()
      z = -126 + rnd() * 9
    }
    if (i >= 32 && i < 53) {
      x = -119 + rnd() * 55
      z = -82 - rnd() * 6
    }
    if (Math.abs(x) < 9 && z > 34) continue
    let k: Kind = i < 125 ? 'rock' : i < 290 ? 'bush' : 'tuft'
    const d = k === 'rock' ? (i < 53 ? 3 + rnd() * 3 : 1.1 + rnd() * 2.6) : 1.35 + rnd() * 1.8
    plant(
      k,
      x,
      z,
      d,
      k === 'rock' ? d * (0.47 + 0.39 * rnd()) : k === 'bush' ? 1 + rnd() * 0.77 : 0.73,
      d * 0.64,
    )
  }
  for (let i = 0; i < 13; i++) {
    const p = { x: 73 + rnd() * 60, z: -120 + rnd() * 152 }
    if (safe(p) && !w.blocked(p, 3)) w.add('log', p.x, p.z, 0.61, 4, 0.53, rnd() * 3)
  }
  return w
}
export const landscape = countryside()
export class World extends Space {
  fixed = 0
  constructor(public site: number) {
    super()
    for (const b of landscape.boxes) this.add(b.kind, b.x, b.z, b.w, b.d, b.h, b.a, b.id, b.y)
    this.fixed = this.boxes.length
    for (const [i, s] of sites.entries()) {
      const { x, z } = s
      if (i !== site) {
        this.add(i % 2 ? 'hay' : 'bush', x, z, 2.7, 2, 1.6, i * 0.7, i)
        if (i % 3 !== 1) this.add(i % 2 ? 'crate' : 'fruit', x - 2, z - 1, 1, 1, i % 2 ? 1.1 : 6, 0, i)
        continue
      }
      for (const k of [-1, 1]) {
        this.add('barn', x + k * 2.44, z, 0.16, 7, 4.85)
        this.add('barn', x + k * 1.77, z + 3.44, 1.46, 0.17, 4.85)
      }
      this.add('barn', x, z - 3.44, 5, 0.17, 4.85)
      this.add('hide', x, z - 0.82, 2.84, 1.48, 1.53)
      this.add('crate', x - 1.77, z + 2.36, 0.89, 1.16, 1.02)
      this.add('hay', x + 1.84, z + 2.22, 0.92, 1.36, 1.27)
      this.add('crate', x + 2, z + 4.5, 0.77, 0.83, 0.75)
    }
  }
}
