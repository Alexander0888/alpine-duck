import { B, clamp, dist, type Point } from './config'
import { World, inBarn } from './world'
const n = B.half * 2 + 1
function coord(k: number) {
  return { x: (k % n) - B.half, z: Math.floor(k / n) - B.half }
}
function index(p: Point) {
  return Math.round(clamp(p.x + B.half, 1, n - 2)) + n * Math.round(clamp(p.z + B.half, 1, n - 2))
}
// A* with an octile neighbourhood. Diagonals cannot cut blocked corners.
export class Navigation {
  solid = new Uint8Array(n * n)
  cost = new Float32Array(n * n)
  parent = new Int32Array(n * n)
  constructor(
    public world: World,
    guard = true,
  ) {
    for (let k = 0; k < n * n; k++) {
      const p = coord(k)
      if (
        Math.max(Math.abs(p.x), Math.abs(p.z)) >= B.half - 1 ||
        (guard && inBarn(p, world.site, 1.3)) ||
        world.blocked(p, 0.62)
      )
        this.solid[k] = 1
    }
  }
  nearest(p: Point) {
    const base = index(p)
    if (!this.solid[base]) return base
    let best = Infinity,
      found = -1
    for (let i = -11; i <= 11; i++)
      for (let j = -11; j <= 11; j++) {
        const k = base + i + j * n
        if (this.solid[k] !== 0) continue
        const d = dist(coord(k), p)
        if (d < best) {
          best = d
          found = k
        }
      }
    return found
  }
  path(a: Point, b: Point) {
    const start = this.nearest(a),
      end = this.nearest(b)
    if (start < 0 || end < 0) return []
    const goal = coord(end),
      queue: { k: number; score: number }[] = []
    const add = (k: number, score: number) => {
      let i = queue.length
      while (i > 0) {
        const parent = (i - 1) >> 1
        if (queue[parent].score <= score) break
        queue[i] = queue[parent]
        i = parent
      }
      queue[i] = { k, score }
    }
    const pop = () => {
      const first = queue[0],
        tail = queue.pop()!
      if (queue.length) {
        let i = 0
        while (i * 2 + 1 < queue.length) {
          let j = i * 2 + 1
          if (j + 1 < queue.length && queue[j + 1].score < queue[j].score) j++
          if (queue[j].score >= tail.score) break
          queue[i] = queue[j]
          i = j
        }
        queue[i] = tail
      }
      return first.k
    }
    this.cost.fill(Infinity)
    this.cost[start] = 0
    add(start, 0)
    const visited = new Uint8Array(n * n)
    while (queue.length) {
      let k = pop()
      if (k === end) {
        const result: Point[] = []
        while (k !== start) {
          result.push(coord(k))
          k = this.parent[k]
        }
        if (dist(coord(k), a) > 0.48) result.push(coord(k))
        return result.reverse()
      }
      if (visited[k]) continue
      visited[k] = 1
      for (let z = -1; z <= 1; z++)
        for (let x = -1; x <= 1; x++) {
          const v = k + x + z * n
          if (visited[v] || this.solid[v] || this.solid[k + x] || this.solid[k + z * n]) continue
          const c = this.cost[k] + (x * z ? Math.SQRT2 : 1)
          if (c >= this.cost[v]) continue
          this.cost[v] = c
          this.parent[v] = k
          add(v, c + dist(coord(v), goal))
        }
    }
    return []
  }
}
