export type Point = { x: number; z: number }
export type Vec = Point & { y: number }
export type Pair = [number, number]
export const B = {
  half: 150,
  run: 5,
  flyRatio: 1.5,
  altitude: 3.5,
  flight: 5,
  rest: 2,
  recharge: 10,
  hearts: 3,
  immune: 2,
  duckRadius: 0.21,
  count: 6,
  patrol: 1.4,
  chase: 3.3,
  sight: 30,
  fov: 110,
  search: 7,
  cork: 10,
  interval: 3,
  warning: 0.8,
  range: 35,
  hint: 120,
  secondHint: 90,
  hide: 2,
  step: 1 / 60,
}
export const start = { x: 0, z: 112 }
// Entrances face south, towards positive Z. Each pad has clear ground on all sides.
export const sites = [
  {
    x: -122,
    z: -32,
    hint: 'Поищи в старом саду на западе.',
    clue: 'Зайди за последний ряд яблонь с западной стороны.',
  },
  {
    x: 78,
    z: -48,
    hint: 'Проверь опушку восточного леса.',
    clue: 'Сверни за ели к северу от тропы из деревни.',
  },
  {
    x: -112,
    z: -99,
    hint: 'За западными пастбищами есть высокий луг.',
    clue: 'Пройди за холм к северо-западу от коров.',
  },
  {
    x: 34,
    z: -127,
    hint: 'Осмотрись у дальней фермы в горах.',
    clue: 'Обойди самый северный жилой дом с востока.',
  },
  {
    x: 126,
    z: 50,
    hint: 'Поищи выше по ручью, на востоке.',
    clue: 'От восточного моста иди вдоль северного берега до рощи.',
  },
  {
    x: -39,
    z: -119,
    hint: 'К северу от церкви есть каменная ограда.',
    clue: 'Иди за длинную стену в предгорье с западной стороны тропы.',
  },
  {
    x: -133,
    z: 38,
    hint: 'Проверь дальний двор на западе деревни.',
    clue: 'За западным сараем, к северу от ручья, есть тропа к склону.',
  },
  {
    x: 121,
    z: -111,
    hint: 'Поищи на северо-востоке, среди скал.',
    clue: 'Пройди через ельник к скалам в дальнем северо-восточном углу.',
  },
]
export const routes: Pair[][] = [
  [
    [5, 47],
    [0, 13],
    [-29, 10],
    [-31, 42],
    [14, 38],
  ],
  [
    [-50, 3],
    [-82, 12],
    [-112, -10],
    [-85, -46],
    [-62, -29],
  ],
  [
    [22, -36],
    [3, -38],
    [-5, -67],
    [23, -88],
    [51, -66],
  ],
  [
    [41, 22],
    [69, 9],
    [106, 34],
    [92, -9],
    [48, -24],
  ],
  [
    [-46, -78],
    [-86, -87],
    [-63, -120],
    [-25, -89],
    [-17, -62],
  ],
  [
    [74, -71],
    [109, -87],
    [90, -113],
    [65, -95],
    [53, -54],
  ],
]
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, t: number) => {
  const f = clamp((t - a) / (b - a))
  return f * f * (3 - 2 * f)
}
export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const angle = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
export const from = ([x, z]: Pair) => ({ x, z })
export const timeText = (s: number) =>
  [Math.floor(s / 60), Math.floor(s % 60)].map((n) => String(n).padStart(2, '0')).join(':')
