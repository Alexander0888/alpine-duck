import * as T from 'three'
import { smooth, lerp, random } from '../game/config'
import { landscape, local } from '../game/world'
import { cell, span, size, height, road, plaza, water, stream } from '../game/terrain'
import { assets, mesh, picture } from './assets'

function noise(x: number, y: number) {
  const h = (a: number, b: number) => {
    const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
    return q - Math.floor(q)
  }
  const i = Math.floor(x),
    j = Math.floor(y),
    r = smooth(0, 1, x - i),
    t = smooth(0, 1, y - j)
  return lerp(lerp(h(i, j), h(i + 1, j), r), lerp(h(i, j + 1), h(i + 1, j + 1), r), t)
}
function floor(scene: T.Scene) {
  const geo = new T.PlaneGeometry(span * 2, span * 2, size - 1, size - 1)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.getAttribute('position')
  const data = new Float32Array(pos.count * 3),
    shade = new Float32Array(pos.count)
  shade.fill(1)
  for (const b of landscape.boxes) {
    const radius = b.r + (b.h > 6 ? 3 : 1.6)
    for (
      let i = Math.max(0, Math.floor((b.x + span - radius) / cell));
      i < Math.min(size, (b.x + span + radius) / cell);
      i++
    )
      for (
        let j = Math.max(0, Math.floor((b.z + span - radius) / cell));
        j < Math.min(size, (b.z + span + radius) / cell);
        j++
      ) {
        const p = local({ x: i * cell - span, z: j * cell - span }, b)
        const d = Math.hypot(
          Math.max(0, Math.abs(p.x) - b.w * 0.5),
          Math.max(0, Math.abs(p.z) - b.d * 0.5),
        )
        shade[i + j * size] = Math.min(shade[i + j * size], 0.43 + 0.57 * smooth(0, b.h > 6 ? 3 : 1.4, d))
      }
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i)
    pos.setY(i, height(x, z))
    data[i * 3] = Math.max(road(x, z), smooth(3.1, 1, Math.abs(stream(x) - z)))
    data[i * 3 + 1] = plaza(x, z)
    data[i * 3 + 2] =
      shade[i] * (0.77 + 0.34 * noise(x * 0.12, z * 0.12) + 0.15 * noise(x * 0.52, z * 0.52))
  }
  geo.setAttribute('turfMix', new T.BufferAttribute(data, 3))
  geo.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({ map: assets.maps.grass, roughness: 1 })
  mat.onBeforeCompile = (s) => {
    s.uniforms.pathMap = { value: assets.maps.path }
    s.uniforms.paveMap = { value: assets.maps.square }
    s.vertexShader =
      'attribute vec3 turfMix;varying vec3 mixGround;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nmixGround=turfMix;')
    s.fragmentShader =
      'uniform sampler2D pathMap,paveMap;varying vec3 mixGround;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
    vec2 st=vMapUv*109.;
    vec3 blades=texture2D(map,st).rgb;
    vec3 earth=texture2D(pathMap,st*1.28).rgb;
    vec3 paving=texture2D(paveMap,st*.78).rgb;
    float rough=clamp((earth.r-.23)*1.7,-.23,.23);
    float dirt=smoothstep(.08,.89,mixGround.x+rough);
    vec3 turf=blades*vec3(.98,1.42,.82)+vec3(.036,.075,.012);
    diffuseColor.rgb=mix(mix(turf,earth*vec3(1.28,1.16,1.08),dirt),paving*1.22,smoothstep(.1,.8,mixGround.y+rough))*mixGround.z;
  `,
      )
  }
  // Split the ground into independently culled patches, with shared edge normals.
  const step = 55
  for (let x = 0; x < size - 1; x += step)
    for (let z = 0; z < size - 1; z += step) {
      const g = new T.PlaneGeometry(step * cell, step * cell, step, step)
      for (const name of ['position', 'normal', 'uv', 'turfMix']) {
        const a = geo.getAttribute(name),
          n = a.itemSize,
          arr = new Float32Array((step + 1) ** 2 * n)
        for (let j = 0; j <= step; j++) {
          const i = (x + (z + j) * size) * n
          arr.set(a.array.subarray(i, i + (step + 1) * n), j * (step + 1) * n)
        }
        g.setAttribute(name, new T.BufferAttribute(arr, n))
      }
      const f = mesh(scene, g, mat)
      f.castShadow = false
    }
  geo.dispose()
}

function range(scene: T.Scene, layer: number) {
  const columns = [300, 470, 780][layer],
    rows = [20, 44, 86][layer]
  const geom = new T.PlaneGeometry(1, 1, columns, rows),
    pos = geom.getAttribute('position'),
    uv = geom.getAttribute('uv')
  const col = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const a = ((i % (columns + 1)) / columns) * Math.PI * 2,
      frac = Math.floor(i / (columns + 1)) / rows
    const dx = Math.sin(a),
      dz = -Math.cos(a)
    const X = dx * 4 + layer * 15,
      Z = dz * 4 + 13
    let ridges = 0
    for (let k = 1; k <= 64; k *= 2) ridges += Math.abs(2 * noise(X * k + 2, Z * k) - 1) / k ** 0.78
    const crest =
      [0.053, 0.118, 0.248][layer] +
      [0.023, 0.05, 0.074][layer] * Math.cos(5 * a + layer * 2.15) +
      [0.064, 0.119, 0.155][layer] * ridges
    const r = [285, 495, 960][layer],
      base = layer === 0 ? 157 / Math.max(Math.abs(dx), Math.abs(dz)) : r * 0.56
    const t = 1 - frac
    let radius = lerp(base, r, t)
    let jag = 0
    for (let k = 1; k <= 64; k *= 2)
      jag += (noise((X + 1.51 * frac) * k, (Z + 1.23 * frac) * k) - 0.5) / k ** 0.71
    radius += r * jag * 0.156 * t
    const y =
      layer === 0
        ? lerp(height(dx * base, dz * base) - 7, crest * r, t) + jag * 30 * t
        : r * (t * crest - 0.085 + (0.2 * jag + 0.01 * Math.sin(17 * a)) * Math.sin(t * 3.1))
    pos.setXYZ(i, dx * radius, y, dz * radius)
    // Wrap a whole number of rock tiles around each ridge.
    uv.setXY(i, (a / (Math.PI * 2)) * Math.round((Math.PI * 2 * r) / 37), y / 32)
  }
  geom.computeVertexNormals()
  const nor = geom.getAttribute('normal')
  // Both copies of the north meridian must share lighting and the snow mask.
  for (let row = 0; row <= rows; row++) {
    const left = row * (columns + 1)
    const right = left + columns
    const n = new T.Vector3()
      .fromBufferAttribute(nor, left)
      .add(new T.Vector3().fromBufferAttribute(nor, right))
      .normalize()
    nor.setXYZ(left, n.x, n.y, n.z)
    nor.setXYZ(right, n.x, n.y, n.z)
  }
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i),
      slope = Math.abs(nor.getY(i)),
      x = pos.getX(i),
      z = pos.getZ(i)
    const cold = y + noise(x * 0.029, z * 0.029) * 62 + 95 * slope + noise(x * 0.091, z * 0.091) * 32
    col[i * 3] = layer === 2 ? smooth(306, 402, cold) : 0
    col[i * 3 + 1] = layer === 0 ? 0.88 : layer === 1 ? smooth(116, 59, y) * 0.78 : 0
    col[i * 3 + 2] = 0.7 + noise(x * 0.049, z * 0.049) * 0.46
  }
  geom.setAttribute('band', new T.BufferAttribute(col, 3))
  const mat = new T.MeshBasicMaterial({ map: assets.maps.rock, fog: false, side: T.DoubleSide })
  mat.onBeforeCompile = (s) => {
    s.uniforms.layer = { value: layer }
    s.vertexShader =
      'attribute vec3 band; varying vec3 vBand; varying float light;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    vBand=band;
    vec3 face=normal*sign(dot(normal,vec3(-position.x,0.,-position.z)));
    light=clamp(dot(face,normalize(vec3(-.8,.64,.32))),0.,1.);
  `,
      )
    s.fragmentShader =
      'varying vec3 vBand;varying float light;uniform float layer;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
    float grain=texture2D(map,vMapUv).r*2.5+texture2D(map,vMapUv*4.).g*1.8;
    vec3 rock=vec3(.155,.175,.19)*(.39+grain);
    vec3 forests=vec3(.038,.098,.049)*vBand.z*(.49+.57*grain);
    vec3 base=mix(rock,forests,vBand.y);
    float frost=smoothstep(.3,.66,vBand.x+(grain-.78)*.92);
    base=mix(base,vec3(.91,.966,1.03)*(.91+.085*grain),frost);
    vec3 lit=base*(vec3(.36,.5,.69)+light*vec3(1.03,.885,.715));
    diffuseColor.rgb=mix(lit,vec3(.54,.717,.91),.066+layer*.085);
  `,
      )
  }
  const m = mesh(scene, geom, mat)
  m.castShadow = m.receiveShadow = false
}
export function valley(scene: T.Scene, clock: { value: number }) {
  const sky = assets.maps.alps
  sky.mapping = T.EquirectangularReflectionMapping
  scene.background = sky
  scene.backgroundRotation.y = 2.19
  scene.backgroundIntensity = 1.48
  scene.fog = new T.FogExp2(0xaac7dc, 0.00328)
  floor(scene)
  for (let i = 0; i < 3; i++) range(scene, i)
  const wave = new T.PlaneGeometry(330, 4.65, 320, 10)
  wave.rotateX(-Math.PI / 2)
  const p = wave.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    p.setXYZ(i, x, water(x), stream(x) + p.getZ(i))
  }
  wave.computeVertexNormals()
  const waterMat = new T.MeshStandardMaterial({
    color: 0x549d9b,
    transparent: true,
    opacity: 0.71,
    roughness: 0.18,
    metalness: 0.14,
  })
  waterMat.onBeforeCompile = (s) => {
    s.uniforms.time = clock
    s.vertexShader =
      'uniform float time;varying float foam;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
   #include <begin_vertex>
   float crest=sin(position.x*4.+time*2.+position.z*6.);
   transformed.y+=.024*crest;
   foam=crest*.55+sin(position.z*13.-position.x*3.-time*3.)*.45;
  `,
      )
    s.fragmentShader =
      'varying float foam;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        'diffuseColor.rgb+=.43*smoothstep(.78,1.,foam);',
      )
  }
  const brook = mesh(scene, wave, waterMat)
  brook.castShadow = false
  const rng = random(217)
  const mist = picture(512, 128, (c) => {
    for (let j = 0; j < 380; j++) {
      const x = 40 + rng() * 430,
        lobe =
          Math.exp(-((x - 178) ** 2) / 4500) +
          0.73 * Math.exp(-((x - 272) ** 2) / 1570) +
          0.31 * Math.exp(-((x - 368) ** 2) / 610)
      const y = 94 - (10 + 56 * lobe) * rng(),
        r = 5 + rng() * (7 + 24 * lobe)
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, 'rgba(255,255,255,.37)')
      g.addColorStop(0.53, 'rgba(253,253,255,.25)')
      g.addColorStop(1, 'rgba(251,252,255,0)')
      c.fillStyle = g
      c.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
  })
  const clouds = new T.Group()
  for (let i = 0; i < 17; i++) {
    const s = new T.Sprite(
      new T.SpriteMaterial({ map: mist, opacity: 0.36, depthWrite: false, fog: false }),
    )
    s.position.set(800 * Math.sin(i * 2.39), 320 + rng() * 400, 800 * Math.cos(i * 2.39))
    s.scale.set(268 + rng() * 355, 95 + rng() * 69, 1)
    clouds.add(s)
  }
  scene.add(clouds)
  return clouds
}
