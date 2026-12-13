import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const textures = [
  'grass',
  'rock',
  'stone',
  'wood',
  'roof',
  'path',
  'bark',
  'square',
  'hay',
  'alps',
] as const
const models = ['duck', 'cow', 'hereford-cow', 'holstein-cow', 'hiker'] as const
export type Model = (typeof models)[number]
export type Tex = (typeof textures)[number]
export const assets = {
  maps: {} as Record<Tex, T.Texture>,
  models: {} as Record<Model, T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>>,
  sounds: new Map<string, ArrayBuffer>(),
}
const url = (file: string) => import.meta.env.BASE_URL + 'assets/' + file
async function read(file: string) {
  const res = await fetch(url(file), { signal: AbortSignal.timeout(30000) })
  if (!res.ok) throw Error(file + ' — HTTP ' + res.status)
  return res
}
export async function preload(progress: (value: number) => void) {
  const loader = new GLTFLoader()
  let done = 0
  const tasks = [
    ...textures.map(async (key) => {
      const blob = await (await read('textures/' + key + '.webp')).blob()
      const img = new Image()
      img.src = URL.createObjectURL(blob)
      try {
        await img.decode()
      } finally {
        URL.revokeObjectURL(img.src)
      }
      const t = new T.Texture(img)
      t.colorSpace = T.SRGBColorSpace
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 4
      t.needsUpdate = true
      assets.maps[key] = t
    }),
    ...models.map(async (key) => {
      const glb = await loader.parseAsync(await (await read('models/' + key + '.glb')).arrayBuffer(), '')
      const m = glb.scene.getObjectByProperty('isMesh', true) as typeof assets.models.duck
      if (!m?.material.map) throw Error('Повреждена модель ' + key)
      m.geometry.computeBoundingBox()
      m.castShadow = m.receiveShadow = true
      assets.models[key] = m
    }),
    ...['birds', 'river', 'wind'].map(async (k) => {
      try {
        assets.sounds.set(k, await (await read('sounds/' + k + '.mp3')).arrayBuffer())
      } catch (e) {
        console.warn('Резервный синтез звука', k, e)
      }
    }),
  ]
  await Promise.all(tasks.map((t) => t.then(() => progress(++done / tasks.length))))
}
export function picture(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d')!)
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
export function mesh<G extends T.BufferGeometry, M extends T.Material>(
  parent: T.Object3D,
  g: G,
  m: M,
  x = 0,
  y = 0,
  z = 0,
) {
  const obj = new T.Mesh(g, m)
  obj.castShadow = obj.receiveShadow = true
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
export const sightTarget = new T.Vector3()
export function wind(mat: T.Material, t: { value: number }, force: number, fade?: { value: number }) {
  mat.customProgramCacheKey = () => String(force) + '-' + Boolean(fade)
  mat.onBeforeCompile = (s) => {
    s.uniforms.windTime = t
    s.uniforms.meadowRadius = fade ?? { value: 0 }
    s.uniforms.sightTarget = { value: sightTarget }
    s.fragmentShader =
      'varying float clearView;\n' +
      s.fragmentShader.replace(
        '#include <alphatest_fragment>',
        `
   // Cut back only leaves that would hide the duck from the follow camera.
   diffuseColor.a*=smoothstep(.14,.42,clearView);
   #include <alphatest_fragment>
  `,
      )
    s.vertexShader =
      'uniform float windTime;uniform float meadowRadius;uniform vec3 sightTarget;varying float clearView;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    vec4 vWind=vec4(position,1.0);
    #ifdef USE_INSTANCING
    vWind=instanceMatrix*vWind;
    #endif
    vec3 worldWind=(modelMatrix*vWind).xyz;
    vec3 axis=sightTarget-cameraPosition;
    float f=clamp(dot(axis,worldWind-cameraPosition)/max(dot(axis,axis),.01),0.,1.);
    clearView=length(worldWind-cameraPosition-axis*f);
    if(f>=.999) clearView+=.34;
    if(meadowRadius>0.){
      float distanceFade=smoothstep(.4*meadowRadius,meadowRadius,distance(worldWind.xz,sightTarget.xz));
      transformed.y*=1.-distanceFade;
      transformed.xz*=1.-distanceFade*.98;
    }
    transformed.x+=sin(windTime*1.62+worldWind.x*.79+worldWind.z*.94)*${force.toFixed(4)}*uv.y;
  `,
      )
  }
}
