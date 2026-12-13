import { B, sites, clamp, lerp, smooth, type Pair } from './config'
export const stream = (x: number) => 76 + Math.sin(x * 0.056) * 6 + Math.sin(x * 0.113) * 1.5
export const bridges = [-84, 0, 82]
export const onBridge = (x: number, z: number) =>
  bridges.some((b) => Math.abs(b - x) < 1.55 && Math.abs(z - stream(b)) < 4.6)
export const water = (x: number) => -0.8 + Math.sin(x * 0.02) * 0.16
export type Building = {
  x: number
  z: number
  w: number
  d: number
  a: number
  kind: 'house' | 'farm' | 'church'
  id: number
}
const residences: Pair[] = [
  [-14, 24],
  [17, 21],
  [-15, 2],
  [18, 1],
  [-20, -19],
  [25, -21],
  [-12, -37],
  [39, 12],
  [-44, 22],
  [-47, -17],
  [45, -39],
  [-62, 44],
  [48, 47],
  [-81, -24],
  [-19, -72],
  [16, -118],
  [61, -79],
  [-113, 24],
]
const sheds: Pair[] = [
  [-70, 24],
  [-116, 49],
  [-63, -49],
  [38, -8],
  [61, 34],
  [16, -96],
  [-95, -110],
  [106, -61],
]
export const buildings: Building[] = [...residences, ...sheds, [5, -19] as Pair].map(([x, z], i) => {
  const kind =
    i < residences.length ? 'house' : i === residences.length + sheds.length ? 'church' : 'farm'
  const a =
    kind === 'church'
      ? 0
      : (i % 4 === 0 ? Math.PI / 2 : i % 4 === 1 ? -Math.PI / 2 : 0) + 0.11 * Math.sin(i * 7)
  return {
    x,
    z,
    kind,
    a,
    id: i,
    w: kind === 'church' ? 10 : kind === 'farm' ? 7 : 9 + (i % 4),
    d: kind === 'church' ? 17 : kind === 'farm' ? 9 : 8 + (i % 3),
  }
})
const paths: [number, Pair[]][] = [
  [
    2.1,
    [
      [0, 156],
      [-3, 125],
      [0, 112],
      [3, 98],
      [0, 83],
      [0, 69],
      [-5, 52],
      [-2, 36],
      [1, 19],
      [0, 0],
      [-4, -14],
      [-4, -31],
      [4, -50],
      [0, -68],
      [8, -83],
      [3, -101],
      [6, -124],
    ],
  ],
  [
    1.75,
    [
      [-133, 3],
      [-102, 0],
      [-82, 11],
      [-56, 6],
      [-36, 1],
      [-17, 12],
      [0, 9],
      [21, 10],
      [33, 1],
      [57, 4],
      [81, 15],
      [109, 27],
      [121, 45],
    ],
  ],
  [
    1.3,
    [
      [-129, 48],
      [-99, 39],
      [-85, 47],
      [-84, stream(-84) - 6],
      [-84, stream(-84) + 6],
      [-63, 98],
      [-24, 105],
      [0, 112],
      [31, 107],
      [64, 91],
      [82, stream(82) + 6],
      [82, stream(82) - 6],
      [72, 49],
      [53, 38],
      [10, 36],
      [-27, 39],
      [-54, 33],
      [-85, 47],
    ],
  ],
  [
    1.5,
    [
      [-119, -21],
      [-91, -12],
      [-72, -33],
      [-56, -26],
      [-31, -31],
      [-4, -31],
      [19, -36],
      [35, -24],
      [59, -32],
      [81, -35],
      [92, -56],
      [110, -82],
      [121, -101],
    ],
  ],
  [
    1.2,
    [
      [-109, -91],
      [-86, -85],
      [-61, -87],
      [-37, -77],
      [-22, -54],
      [4, -50],
      [31, -59],
      [59, -63],
      [83, -85],
      [92, -108],
    ],
  ],
  [
    1.1,
    [
      [-119, 42],
      [-127, 20],
      [-116, -15],
      [-105, -53],
      [-86, -85],
      [-66, -116],
      [-44, -100],
      [-31, -108],
      [3, -101],
      [30, -109],
      [54, -91],
      [59, -63],
      [75, -39],
      [65, -10],
      [81, 15],
      [72, 49],
      [100, 55],
      [126, 58],
    ],
  ],
  [
    1.2,
    [
      [-85, 47],
      [-76, 18],
      [-82, 11],
      [-56, -26],
      [-52, -61],
      [-61, -87],
    ],
  ],
  [
    1.35,
    [
      [-27, 39],
      [-31, 18],
      [-36, 1],
      [-31, -31],
      [-22, -54],
    ],
  ],
  [
    1.2,
    [
      [31, 36],
      [31, 12],
      [33, 1],
      [29, -18],
      [19, -36],
      [31, -59],
    ],
  ],
]
const pads = [
  ...buildings.map((b) => ({ ...b, r: Math.hypot(b.w, b.d) / 2 })),
  ...sites.map((b) => ({ ...b, r: 5.2 })),
  { x: 0, z: 1, r: 9 },
]
function natural(x: number, z: number) {
  const h =
    2.7 +
    1.64 * Math.sin(x * 0.048 + z * 0.032) +
    1.25 * Math.cos(z * 0.078 - x * 0.019) +
    0.47 * Math.sin(0.123 * x - 0.09 * z) +
    0.23 * Math.cos(0.25 * x + 0.178 * z) +
    6 * smooth(-26, -145, z) +
    3.2 * smooth(92, 133, z)
  return lerp(h, 2.6, smooth(35, 10, Math.hypot(x, z)))
}
const flats = pads.map((p) => ({ ...p, y: natural(p.x, p.z) }))
function sculpt(x: number, z: number) {
  let h = natural(x, z)
  for (const p of flats) {
    if (Math.abs(p.x - x) > p.r + 5 || Math.abs(p.z - z) > p.r + 5) continue
    h = lerp(h, p.y, smooth(p.r + 5, p.r, Math.hypot(p.x - x, p.z - z)))
  }
  const d = Math.abs(z - stream(x)),
    w = water(x)
  h = lerp(w - 0.23 + 0.026 * d, lerp(w + 0.1, h, smooth(2.6, 15, d)), smooth(1.6, 2.8, d))
  for (const b of bridges) {
    h = lerp(
      h,
      water(b) + 0.45,
      smooth(3, 1.25, Math.abs(x - b)) * smooth(7, 4.5, Math.abs(z - stream(b))),
    )
  }
  return (
    h +
    smooth(B.half - 8, B.half + 33, Math.max(Math.abs(x), Math.abs(z))) *
      (18 + 6 * Math.cos(x * 0.11 + z * 0.1))
  )
}
// Both the renderer and collisions sample the same triangulated height field.
export const span = B.half + 15,
  cell = 0.75,
  size = Math.round((span * 2) / cell) + 1
const grid = new Float32Array(size * size),
  track = new Float32Array(size * size)
for (let i = 0; i < grid.length; i++)
  grid[i] = sculpt((i % size) * cell - span, Math.floor(i / size) * cell - span)
for (const [r, p] of paths) {
  for (let i = 1; i < p.length; i++) {
    const [x, z] = p[i - 1],
      [u, v] = p[i],
      dx = u - x,
      dz = v - z
    for (
      let a = Math.floor((Math.min(x, u) + span - r - 1) / cell);
      a <= (Math.max(x, u) + span + r + 1) / cell;
      a++
    ) {
      for (
        let b = Math.floor((Math.min(z, v) + span - r - 1) / cell);
        b <= (Math.max(z, v) + span + r + 1) / cell;
        b++
      ) {
        const X = a * cell - span - x,
          Z = b * cell - span - z,
          t = clamp((X * dx + Z * dz) / (dx * dx + dz * dz))
        const f = Math.hypot(X - dx * t, Z - dz * t) + 0.16 * Math.sin(a * 1.8 + b * 2.3)
        track[a + size * b] = Math.max(track[a + size * b], smooth(r + 0.35, r - 0.48, f))
      }
    }
  }
}
function sample(g: Float32Array, x: number, z: number) {
  const u = clamp((x + span) / cell, 0, size - 1.001),
    v = clamp((z + span) / cell, 0, size - 1.001),
    i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j,
    k = i + size * j
  return a + b < 1
    ? g[k] * (1 - a - b) + g[k + 1] * a + g[k + size] * b
    : g[k + size + 1] * (a + b - 1) + g[k + 1] * (1 - b) + g[k + size] * (1 - a)
}
export const height = (x: number, z: number) => sample(grid, x, z)
export const ground = (x: number, z: number) =>
  onBridge(x, z)
    ? Math.max(height(x, z), water(bridges.find((b) => Math.abs(x - b) < 1.55)!) + 0.53)
    : Math.max(height(x, z), Math.abs(z - stream(x)) < 2.75 ? water(x) - 0.052 : -20)
export const road = (x: number, z: number) => sample(track, x, z)
export const plaza = (x: number, z: number) => smooth(11.3, 9, Math.hypot(x, z * 0.93))
