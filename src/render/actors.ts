import * as T from 'three'
import { assets, mesh, type Model, picture } from './assets'
import { clamp, lerp, random } from '../game/config'
import { Duck } from '../game/player'

// Use smooth spatial weights on the original, centred GLB meshes. The shadow
// shader shares the same pose as the colour pass, even when a wing is tucked.
const poses = {
  duck: `
 float foot=1.-smoothstep(-.58,-.34,p.y);
 float stride=sin(motion.x)*sign(p.x)*motion.y;
 float walk=cos(motion.x)*sign(p.x)*motion.y;
 p.z+=foot*(.255*stride-.32*motion.z);
 p.y+=foot*(.15*max(walk,0.)+.32*motion.z);
 float neck=smoothstep(.14,.56,p.y);
 p.xz=turn(p.xz-vec2(0.,.35),neck*motion.w)+vec2(0.,.35);
 p.yz=turn(p.yz-vec2(.20,.33),neck*(motion.z*1.04+sin(motion.x*.5)*motion.y*.07))+vec2(.20,.33);
 `,
  cow: `
 float tail=(1.-smoothstep(-.9,-.76,p.z))*(1.-smoothstep(.0,.4,p.y));
 float leg=(1.-smoothstep(-.5,-.12,p.y))*(1.-tail);
 p.x+=tail*.13*sin(motion.w*2.1);
 float phase=motion.x+step(0.,p.z)*2.3;
 p.z+=leg*.206*sin(phase)*sign(p.x)*motion.y;
 p.y+=leg*.063*max(0.,cos(phase)*sign(p.x))*motion.y;
 float head=smoothstep(.27,.71,p.z)*smoothstep(-.24,.12,p.y);
 p.yz=turn(p.yz-vec2(.19,.31),head*motion.z*1.43)+vec2(.19,.31);
 p.y-=head*motion.z*.14;
 p.x+=head*.038*sin(motion.w*1.43);
 `,
  hiker: `
 float pole=smoothstep(.26,.36,p.z)*(1.-smoothstep(.2,.41,p.y));
 float arm=max(smoothstep(.19,.29,abs(p.x))*smoothstep(-.25,.02,p.y)*(1.-smoothstep(.48,.69,p.y)),pole);
 float leg=(1.-smoothstep(-.43,-.03,p.y))*(1.-arm);
 float side=sign(p.x);
 p.yz=turn(p.yz-vec2(-.05,0.),leg*sin(motion.x)*side*.58*motion.y)+vec2(-.05,0.);
 p.y+=leg*.088*max(0.,cos(motion.x)*side)*motion.y;
 p.yz=turn(p.yz-vec2(.47,.018),arm*(-.25*motion.y*side*sin(motion.x)-motion.z*1.72*step(.0,p.x)))+vec2(.47,.018);
 p.xz=turn(p.xz,smoothstep(.55,.76,p.y)*motion.w);
 `,
}
function rig(key: Model, size: [number, number, number], tint: number) {
  const kind = key === 'hiker' || key === 'duck' ? key : 'cow',
    root = new T.Group(),
    m = assets.models[key].clone()
  const box = m.geometry.boundingBox!,
    extent = box.getSize(new T.Vector3())
  m.scale.set(size[0] / extent.x, size[1] / extent.y, size[2] / extent.z)
  m.position.y = -box.min.y * m.scale.y
  m.material = m.material.clone()
  m.material.color.setHex(tint)
  m.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
  const motion = { value: new T.Vector4() }
  for (const mat of [m.material, m.customDepthMaterial]) {
    mat.customProgramCacheKey = () => kind
    mat.onBeforeCompile = (s) => {
      s.uniforms.motion = motion
      s.vertexShader =
        `uniform vec4 motion;
    vec2 turn(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
   ` +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
    vec3 p=position;
    ${poses[kind]}
    vec3 transformed=p;
   `,
        )
    }
  }
  root.add(m)
  return { root, m, motion: motion.value }
}

function duckWing(side: number) {
  const rng = random(69)
  const texture = picture(256, 256, (c) => {
    c.fillStyle = '#998e79'
    c.fillRect(0, 0, 256, 256)
    for (let j = 0; j < 1800; j++) {
      const x = rng() * 256,
        y = rng() * 256
      c.strokeStyle = 'rgba(28,21,18,' + rng() * 0.48 + ')'
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + 19, y - 7)
      c.stroke()
    }
  })
  const group = new T.Group()
  const points: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  for (let i = 0; i < 23; i++) {
    const t = i / 22,
      a = lerp(-0.59, 0.38, t),
      len = 0.23 + 0.24 * Math.sin(t * 1.9)
    const col = new T.Color(i < 4 ? 0x73624d : i < 12 ? 0x655c55 : 0x514944)
    const first = points.length / 3
    for (let j = 0; j <= 8; j++)
      for (let k = -1; k <= 1; k++) {
        const s = j / 8,
          r = s * len,
          wide = (0.022 + 0.031 * (1 - s)) * Math.sqrt(1 - s ** 8)
        points.push(
          side * r * Math.cos(a),
          0.05 * Math.sin(s * 3) - 0.003 * (k * k) - i * 0.00035,
          -0.04 + r * Math.sin(a) + k * wide,
        )
        uv.push(s, k * 0.5 + 0.5)
        const c =
          i > 2 && i < 14 && j === 6
            ? new T.Color(0x3459ab)
            : i > 2 && i < 14 && (j === 5 || j === 7)
              ? new T.Color(0.88, 0.87, 0.83)
              : col.clone().lerp(new T.Color(0.65, 0.61, 0.56), 1 - s)
        colors.push(c.r, c.g, c.b)
        if (j < 8 && k < 1) {
          let l = first + j * 3 + k + 1
          indices.push(l, l + 1, l + 3, l + 1, l + 4, l + 3)
        }
      }
  }
  const g = new T.BufferGeometry()
  for (const [name, attr, size] of [
    ['position', points, 3],
    ['uv', uv, 2],
    ['color', colors, 3],
  ] as const)
    g.setAttribute(name, new T.Float32BufferAttribute(attr, size))
  g.setIndex(indices)
  g.computeVertexNormals()
  mesh(
    group,
    g,
    new T.MeshStandardMaterial({
      map: texture,
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.82,
      color: new T.Color(2.2, 2.2, 2.3),
    }),
  )
  group.position.set(side * 0.054, 0.214, 0)
  return group
}
export class Drake {
  rig = rig('duck', [0.238, 0.419, 0.612], 0xffffff)
  root = this.rig.root
  wings = [duckWing(-1), duckWing(1)]
  spread = 0
  stride = 0
  lastHeight = 0
  landing = 0
  constructor() {
    this.root.add(...this.wings)
  }
  draw(p: Duck, t: number, dt: number, hiding: boolean, menu: boolean) {
    const { m, motion } = this.rig
    const ease = 1 - Math.exp(-dt * 15),
      grounded = p.alt <= 0.001
    this.spread = lerp(this.spread, !grounded || p.flying ? 1 : 0, ease)
    this.stride = lerp(this.stride, grounded ? clamp(p.speed / 3) : 0, ease)
    if (grounded && this.lastHeight > 0) this.landing = 1
    this.landing = Math.max(0, this.landing - dt * 3.6)
    this.lastHeight = p.alt
    const hit = clamp((p.immune - 1.58) / 0.42),
      waddle = Math.sin(p.phase),
      flap = Math.sin(t * 27)
    motion.set(
      p.phase,
      this.stride,
      this.spread,
      Math.sin(t * 1.6) * 0.165 + Math.sin(t * 0.63) * 0.25 + hit * 0.8,
    )
    m.rotation.z = 0.051 * this.stride * waddle + hit * 0.31 * Math.sin(hit * 6)
    m.rotation.x = this.stride * 0.086 + this.spread * (p.flying ? -0.065 : 0.17) - hit * 0.28
    m.position.y =
      0.209 +
      0.005 * Math.sin(3 * t) +
      0.013 * this.stride * Math.abs(waddle) -
      0.038 * this.landing -
      (hiding ? 0.078 : 0) +
      this.spread * 0.018 * flap
    for (const [i, wing] of this.wings.entries()) {
      const s = i * 2 - 1
      wing.visible = this.spread > 0.032
      wing.scale.x = this.spread
      wing.rotation.order = 'YXZ'
      wing.rotation.y = s * (1 - this.spread) * 1.45
      wing.rotation.z = s * (0.18 + flap * (p.flying ? 0.93 : 0.34))
    }
    this.root.position.set(p.x, p.y, p.z)
    this.root.rotation.y = menu ? -1.02 : p.heading
  }
}
export function bovine(i: number) {
  const key = (['cow', 'hereford-cow', 'holstein-cow', 'cow'] as const)[i % 4]
  const body = rig(key, [0.83, 1.52, 2.54], i % 4 === 3 ? 0xc79267 : 0xffffff)
  const bell = new T.Group()
  if (i % 2 === 0) {
    const collar = mesh(
      bell,
      new T.TorusGeometry(0.26, 0.032, 6, 18),
      new T.MeshStandardMaterial({ color: 0x732f16 }),
    )
    collar.scale.y = 1.2
    mesh(
      bell,
      new T.CylinderGeometry(0.048, 0.085, 0.14, 8),
      new T.MeshStandardMaterial({ color: 0xbc863f, metalness: 0.32, roughness: 0.43 }),
      0,
      -0.37,
      0,
    )
    body.root.add(bell)
  }
  bell.position.set(0, 1.07, 0.74)
  return { ...body, bell }
}
export function ranger(i: number) {
  const body = rig(
    'hiker',
    [0.68, 1.75 + (i % 3) * 0.048, 0.74],
    [0xffffff, 0xe3d4af, 0xb0c7e8, 0xecbb93, 0x9daea7, 0xe6ddd0][i % 6],
  )
  const hat = new T.Group()
  const fabric = new T.MeshStandardMaterial({ color: [0x56422a, 0x693928, 0x454734][i % 3] })
  mesh(hat, new T.CylinderGeometry(0.175, 0.19, 0.018, 24), fabric)
  mesh(hat, new T.CylinderGeometry(0.102, 0.128, 0.12, 24), fabric, 0, 0.062)
  mesh(
    hat,
    new T.CylinderGeometry(0.128, 0.13, 0.029, 24),
    new T.MeshStandardMaterial({ color: 0x352419 }),
    0,
    0.026,
  )
  hat.position.set(0, 1.69 + (i % 3) * 0.048, 0.032)
  body.root.add(hat)
  return body
}
