import { Game } from './game/game'
import { B, clamp } from './game/config'
import { View } from './render/view'
import { preload } from './render/assets'
import { Interface, byId, crest } from './ui/interface'
const canvas = document.querySelector('canvas')!
const screen = byId('screen')
document.querySelector('.crest')!.innerHTML = crest
let stopped = false
function fail(reason: unknown) {
  stopped = true
  console.error(reason)
  if (document.pointerLockElement) document.exitPointerLock()
  screen.className = 'loading'
  byId('hud').hidden = true
  screen.innerHTML =
    '<section class="load">' +
    crest +
    '<h2>Утка в Альпах</h2><p></p><button>Загрузить снова</button></section>'
  screen.querySelector('p')!.textContent = String(reason).includes('WebGL')
    ? 'Проверь, что браузер поддерживает WebGL 2 и включено аппаратное ускорение.'
    : 'Не удалось загрузить долину. Проверь подключение и повтори попытку.'
  screen.querySelector('button')!.onclick = () => location.reload()
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  fail('WebGL 2')
})
async function main() {
  const progress = byId('progress'),
    label = byId('status')
  const watchdog = setTimeout(() => fail('Истекло время загрузки'), 48000)
  if (!window.WebGL2RenderingContext) throw Error('WebGL 2')
  await preload((v) => {
    const n = Math.round(v * 88)
    label.textContent = 'Загружаем долину… ' + n + '%'
    progress.style.width = n + '%'
  })
  if (stopped) return
  const g = new Game()
  label.textContent = 'Готовим деревню…'
  progress.style.width = '91%'
  await new Promise((resolve) => setTimeout(resolve, 38))
  const v = new View(canvas, g)
  const keys = new Set<string>()
  let down = false,
    previous = performance.now(),
    acc = 0
  const clear = () => {
    keys.clear()
    down = false
    g.input.x = g.input.z = 0
    g.input.space = false
    previous = performance.now()
    acc = 0
  }
  const ui = new Interface(g, v, clear)
  const pause = () => ui.pause()
  window.addEventListener('blur', pause)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  window.addEventListener('resize', () => v.resize())
  document.addEventListener('pointerlockerror', () => ui.fallback())
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && g.stage === 'playing') pause()
  })
  canvas.addEventListener('pointerdown', (e) => {
    if (g.stage !== 'playing' || document.pointerLockElement === canvas) return
    down = true
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('dblclick', () => {
    if (g.stage === 'playing' && !document.pointerLockElement) ui.capture()
  })
  window.addEventListener('pointerup', () => (down = false))
  window.addEventListener('mousemove', (e) => {
    if (g.stage !== 'playing' || (!down && document.pointerLockElement !== canvas)) return
    const rate = 0.0032 * ui.options.sensitivity
    g.input.yaw += clamp(e.movementX, -350, 350) * rate
    v.follow.pitch = clamp(v.follow.pitch + clamp(e.movementY, -240, 240) * rate, -0.24, 0.76)
  })
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (e.code === 'Space' && g.stage === 'playing') e.preventDefault()
    if (e.repeat) return
    if (e.code === 'Escape') {
      if (ui.overlay) ui.action('back')
      else if (g.stage === 'playing') pause()
      else if (g.stage === 'guide') ui.show('menu')
      return
    }
    if (e.code === 'KeyM') {
      ui.mute()
      return
    }
    if (e.code === 'KeyR' && g.stage === 'lost') {
      ui.action('retry')
      return
    }
    if (g.stage !== 'playing') return
    if (e.code === 'KeyH') g.hint()
    keys.add(e.code)
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  const frame = (now: number) => {
    if (stopped) return
    const dt = clamp((now - previous) * 0.001, 0, 0.15)
    previous = now
    if (g.stage === 'playing') {
      g.input.x = Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
      g.input.z = Number(keys.has('KeyW')) - Number(keys.has('KeyS'))
      g.input.space = keys.has('Space')
      acc += dt
      while (acc >= B.step) {
        g.tick()
        acc -= B.step
      }
    }
    ui.update()
    ui.audio.update()
    v.draw(
      g,
      g.stage === 'playing' || g.stage === 'menu' || g.stage === 'guide' || g.stage === 'win' ? dt : 0,
    )
    requestAnimationFrame(frame)
  }
  if (import.meta.env.DEV) Object.assign(window, { g, v, ui })
  clearTimeout(watchdog)
  frame(performance.now())
}
main().catch(fail)
