import { B, clamp, timeText } from '../game/config'
import type { Game, Stage } from '../game/game'
import { save, load, defaultSettings, type Settings, AudioWorld } from './audio'
import type { View } from '../render/view'

export const byId = (id: string) => document.getElementById(id)!
const drawings: Record<string, string> = {
  play: '<path d="m6 4 13 8-13 8z" fill="currentColor"/>',
  keys: '<rect x="1.5" y="5" width="21" height="15" rx="3"/><path d="M5 9h.2m3.3 0h.2m3.3 0h.2m3.3 0h.2m3.3 0h.2M5 12.5h.2m3.3 0h.2m3.3 0h.2m3.3 0h.2m3.3 0h.2M8 16h8"/>',
  gear: '<circle cx="12" cy="12" r="3.3"/><path d="M10 2h4l.7 2.7 2 .9 2.4-1.2 2.2 3.3-1.8 2.2.2 2.5 2 1.8-1.8 3.6-2.7-.6-2 1.3-.4 2.9h-5l-.6-2.9-2-1.3-2.7.6-1.9-3.6 2.1-1.8.2-2.5L3 7.7l2.2-3.3 2.5 1.2 1.8-.9z"/>',
  audio: '<path d="M3 9h4l5-4v14l-5-4H3zM15.7 8a6 6 0 0 1 0 8M18.7 5a10 10 0 0 1 0 14"/>',
  silent: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
  full: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  back: '<path d="M20 12H4m7 7-7-7 7-7"/>',
  again: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
  home: '<path d="m2 11 10-8 10 8M5 9v12h14V9M10 21v-7h4v7"/>',
  heart:
    '<path d="M12 21C4 15 1 12 1 7.6 1 2 8-.3 12 5c4-5.3 11-3 11 2.6C23 12 20 15 12 21Z" fill="currentColor"/>',
  next: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  eye: '<path d="M1 12q11-15 22 0-11 15-22 0Z"/><circle cx="12" cy="12" r="3"/>',
  barn: '<path d="m1 10 4-6 7-2 7 2 4 6M4 10v11h16V10M9 21v-8h6v8m-6-8 6 8m0-8-6 8M11 7h2"/>',
}
function icon(k: string) {
  return (
    '<svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
    drawings[k] +
    '</svg>'
  )
}
export const crest = `<svg class="alps" viewBox="0 0 230 55" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">
 <path d="M2 43h52m122 0h52M39 39h14m126 0h12" opacity=".67"/>
 <g stroke-width="1.9"><path d="m52 43 21-12 10-11 8 8 15-18 5 3 4-8 12 17 5-6 11 12 6-4 8 8 21 11M71 43l19-14m-3 14 25-29 3-9m-10 29 11-10 10 12 9 6m-8-20 14 16m2-10 16 15M106 10l-4 14 9-5m6-10 5 15-6-5-4 4M78 29l6-4 1 5m46-13 1 9 3-3"/>
 <path d="M65 47h101m-90 4h23m33 0h20"/><circle cx="149" cy="11.5" r="5.1" fill="currentColor" stroke="none"/></g></svg>`
function btn(id: string, label: string, symbol = '', main = false) {
  return (
    '<button data-act="' +
    id +
    '" class="' +
    (main ? 'primary' : '') +
    '">' +
    (symbol ? icon(symbol) : '') +
    label +
    '</button>'
  )
}
const keys = [
  ['W A S D', 'Двигаться относительно камеры'],
  ['Мышь', 'Вращать камеру'],
  ['Пробел', 'Удерживать для полёта'],
  ['H', 'Подсказка через 2 минуты'],
  ['Esc', 'Пауза'],
  ['M', 'Звук'],
  ['R', 'Повторить после поражения'],
]
const help = keys
  .map(([key, text]) => '<div><kbd>' + key + '</kbd><span>' + text + '</span></div>')
  .join('')
const mainMenu = btn('menu', 'Главное меню', 'home')
const settingsBtn = btn('options', 'Настройки', 'gear')
const back = btn('back', 'Назад', 'back')
const fresh = btn('new', 'Новая игра', 'play')
const full = () =>
  document.fullscreenEnabled
    ? btn('full', document.fullscreenElement ? 'Выйти из полного экрана' : 'На весь экран', 'full')
    : ''
export class Interface {
  screen = byId('screen')
  hud = byId('hud')
  options: Settings = { ...defaultSettings, ...load('settings', {}) }
  audio: AudioWorld
  overlay = ''
  best = load('best', 0)
  dirty = ''
  last = ''
  first = !load('taught', false)

  constructor(
    public g: Game,
    public v: View,
    public clear: () => void,
  ) {
    this.audio = new AudioWorld(g, this.options)
    this.screen.onclick = (e) => {
      const button = (e.target as HTMLElement).closest('button')
      if (!button) return
      if (this.g.stage !== 'paused') void this.audio.start()
      this.action(button.dataset.act!)
    }
    this.screen.oninput = (e) => {
      const elem = e.target as HTMLInputElement
      if (!elem.name) return
      Object.assign(this.options, {
        [elem.name]: elem.type === 'checkbox' ? elem.checked : Number(elem.value),
      })
      if (elem.type === 'range')
        elem.nextElementSibling!.textContent = Math.round(+elem.value * 100) + '%'
      save('settings', this.options)
      this.audio.mix()
      if (['quality', 'shadows'].includes(elem.name)) this.apply()
    }
    document.addEventListener('fullscreenchange', () => {
      if (this.overlay === 'options') this.paint()
    })
    this.apply()
    this.paint()
  }
  apply() {
    this.v.configure(this.options.quality, this.options.shadows)
  }
  panel() {
    const s = this.options
    const range = (key: 'master' | 'music' | 'ambient' | 'sensitivity', label: string) =>
      '<label>' +
      label +
      '<input type="range" name="' +
      key +
      '" min="' +
      (key === 'sensitivity' ? 0.15 : 0) +
      '" max="' +
      (key === 'sensitivity' ? 2 : 1) +
      '" step=".01" value="' +
      s[key] +
      '"><small>' +
      Math.round(s[key] * 100) +
      '%</small></label>'
    const toggle = (key: 'shadows' | 'drag' | 'mute', label: string) =>
      '<label>' +
      label +
      '<input name="' +
      key +
      '" type="checkbox" ' +
      (s[key] ? 'checked' : '') +
      '></label>'
    return (
      '<h2>Настройки</h2><div class="options">' +
      range('master', 'Общая громкость') +
      range('music', 'Музыка') +
      range('ambient', 'Звуки природы') +
      toggle('mute', 'Выключить звук') +
      range('sensitivity', 'Чувствительность') +
      toggle('drag', 'Вращение перетаскиванием') +
      '<label>Качество графики<select name="quality">' +
      ['Низкое', 'Среднее', 'Высокое']
        .map(
          (q, i) =>
            '<option value="' + i + '" ' + (i === s.quality ? 'selected' : '') + '>' + q + '</option>',
        )
        .join('') +
      '</select></label>' +
      toggle('shadows', 'Тени') +
      '</div>' +
      full() +
      back
    )
  }
  mute() {
    this.options.mute = !this.options.mute
    this.audio.mix()
    save('settings', this.options)
    if (this.g.stage !== 'playing') this.paint()
    else this.g.message(this.options.mute ? 'Звук выключен' : 'Звук включён', 1.4)
  }
  capture() {
    const canvas = this.v.renderer.domElement
    if (this.options.drag || !canvas.requestPointerLock || document.pointerLockElement) return
    try {
      const job = canvas.requestPointerLock()
      job?.catch(() => this.fallback())
    } catch {
      this.fallback()
    }
  }
  fallback() {
    if (this.g.stage === 'playing')
      this.g.message('Для поворота камеры зажми кнопку мыши и перемещай её.', 5)
  }
  show(stage: Stage) {
    this.clear()
    this.overlay = ''
    this.g.stage = stage
    if (stage !== 'playing' && document.pointerLockElement) document.exitPointerLock()
    if (stage === 'paused') void this.audio.ctx?.suspend()
    if (stage === 'playing') {
      void this.audio.start()
      this.capture()
    }
    if (stage === 'menu' && this.audio.ctx) void this.audio.ctx.resume()
    if (stage === 'win' && (!this.best || this.g.elapsed < this.best)) {
      this.best = this.g.elapsed
      save('best', this.best)
    }
    this.paint()
  }
  pause() {
    if (this.g.stage === 'playing') this.show('paused')
  }
  action(cmd: string) {
    const g = this.g
    if (cmd === 'full') {
      void (
        document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
      ).catch(() => {})
      return
    }
    if (cmd === 'sound') {
      this.mute()
      return
    }
    if (cmd === 'options' || cmd === 'help' || cmd === 'back') {
      this.overlay = cmd === 'back' ? '' : cmd
      this.paint()
      return
    }
    if (cmd === 'menu') {
      this.show('menu')
      return
    }
    if (cmd === 'play' && this.first) {
      this.show('guide')
      return
    }
    if (cmd === 'resume') {
      this.show('playing')
      return
    }
    if (cmd === 'play' || cmd === 'start' || cmd === 'retry' || cmd === 'new') {
      this.first = false
      save('taught', true)
      this.v.follow.reset()
      if (cmd === 'retry') g.reset()
      else g.newGame()
      this.show('playing')
    }
  }
  paint() {
    const g = this.g,
      mode = this.overlay || g.stage,
      s = this.screen
    this.last = g.stage
    this.dirty = ''
    this.hud.hidden = g.stage !== 'playing'
    s.className = mode
    if (mode === 'playing') {
      s.innerHTML = ''
      return
    }
    let panel = ''
    switch (mode) {
      case 'menu':
        s.innerHTML = `<section class="hero">${crest}<h1>УТКА<br><span>В АЛЬПАХ</span></h1>
    <p>Найди амбар. Избеги охотников. Спрячься.</p>
    <nav>${btn('play', 'Играть', 'play', true)}${btn('help', 'Управление', 'keys')}${settingsBtn}</nav></section>
    <aside><button title="${this.options.mute ? 'Включить звук' : 'Выключить звук'}" aria-label="Звук" data-act="sound">${icon(this.options.mute ? 'silent' : 'audio')}</button>
    ${document.fullscreenEnabled ? '<button title="На весь экран" aria-label="Полный экран" data-act="full">' + icon('full') + '</button>' : ''}</aside>`
        return
      case 'help':
        panel =
          '<h2>Управление</h2><div class="keys">' +
          help +
          '</div><p>Если курсор свободен, поворачивай камеру с зажатой кнопкой мыши.</p>' +
          back
        break
      case 'options':
        panel = this.panel()
        break
      case 'guide':
        panel =
          icon('barn') +
          '<h2>Твоё укрытие</h2><p>Найди амбар со знаком утки на двери. Обойди большой тюк сена и оставайся за ним на земле две секунды.</p><div class="keys">' +
          keys
            .slice(0, 4)
            .map(([k, v]) => '<div><kbd>' + k + '</kbd>' + v + '</div>')
            .join('') +
          '</div><p>У тебя три сердечка. Уклоняйся от пробок и прячься от охотников. Для паузы нажми Esc.</p>' +
          btn('start', 'В путь', 'next', true)
        break
      case 'paused':
        panel =
          '<h2>Пауза</h2>' +
          btn('resume', 'Продолжить', 'play', true) +
          btn('retry', 'Начать попытку заново', 'again') +
          fresh +
          settingsBtn +
          mainMenu
        break
      case 'lost':
        panel =
          '<h2>Тебя поймали!</h2><p>Время попытки — ' +
          timeText(g.elapsed) +
          '<br>При повторе амбар останется на месте.</p>' +
          btn('retry', 'Попробовать снова', 'again', true) +
          fresh +
          mainMenu
        break
      case 'win': {
        const p = g.player
        panel =
          crest +
          '<h2>Ты в безопасности!</h2><p>Амбар найден. Охотники потеряли твой след.</p><div class="stats">' +
          [
            ['Время', timeText(g.elapsed)],
            ['Попытки', g.attempts],
            ['Сердечки', p.health],
            ['Попадания', B.hearts - p.health],
            ['Полёты', p.flights],
            ['Расстояние', Math.round(p.meters) + ' м'],
            ['Подсказки', g.hints],
            ['Лучшее время', timeText(this.best)],
          ]
            .map(([k, v]) => '<div>' + k + '<b>' + v + '</b></div>')
            .join('') +
          '</div>' +
          btn('new', 'Новая игра', 'play', true) +
          mainMenu
        break
      }
    }
    s.innerHTML = '<section class="sheet">' + panel + '</section>'
  }
  update() {
    const g = this.g,
      p = g.player
    if (this.last !== g.stage) this.show(g.stage)
    if (g.stage !== 'playing') return
    const h = g.hunters.find((v) => v.mode === 'warn') || g.hunters.find((v) => v.seen)
    const danger = h ? (h.mode === 'warn' ? 'Уклоняйся!' : 'Тебя заметили') : ''
    const key = [p.health, g.discovered, g.inside, g.notice, danger].join(',')
    if (this.dirty !== key) {
      byId('hearts').innerHTML = Array.from(
        { length: B.hearts },
        (_, i) => '<i class="' + (i < p.health ? '' : 'gone') + '">' + icon('heart') + '</i>',
      ).join('')
      byId('objective').textContent = g.inside
        ? 'За тюк сена'
        : g.discovered
          ? 'Войди в амбар'
          : 'Найди амбар'
      byId('toast').textContent = g.notice
      byId('danger').textContent = danger
      this.dirty = key
    }
    byId('compass').textContent = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'][
      ((Math.round((g.input.yaw * 4) / Math.PI) % 8) + 8) % 8
    ]
    byId('damage').style.opacity = String(clamp((p.immune - B.immune + 0.55) * 1.85))
    byId('energy').style.width = (p.fuel * 100) / B.flight + '%'
    byId('energy').classList.toggle('rest', p.fuel < B.flight && !p.flying && p.landed > B.rest)
    byId('hide').hidden = !g.hidden
    byId('meter').hidden = g.hidden > 0
    byId('hide').querySelector('b')!.style.width = (100 * g.hidden) / B.hide + '%'
    const alarm = byId('alarm')
    alarm.hidden = !h
    if (h) {
      const a = Math.atan2(h.x - p.x, p.z - h.z) - g.input.yaw
      const x = Math.sin(a),
        z = -Math.cos(a),
        r = 1 / Math.max(Math.abs(x), Math.abs(z))
      alarm.style.left = 50 + 47 * r * x + '%'
      alarm.style.top = 50 + 45 * r * z + '%'
      alarm.style.transform = 'translate(-50%,-50%) rotate(' + a + 'rad)'
    }
  }
}
