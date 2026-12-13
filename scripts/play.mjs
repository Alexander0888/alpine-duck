import { chromium, webkit, firefox } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const url = process.argv[2] || 'http://127.0.0.1:4173/alpine-duck/'
const browserName = process.env.BROWSER || 'chrome'
const kind = browserName === 'webkit' ? webkit : browserName === 'firefox' ? firefox : chromium
const opts = { headless: true, ...(browserName === 'chrome' ? { channel: 'chrome' } : {}) }
const profile = process.env.TEST_FIREFOX_PROFILE
const firefoxContext =
  browserName === 'firefox' && profile
    ? await kind.launchPersistentContext(profile, { ...opts, viewport: { width: 1366, height: 768 } })
    : null
const browser = firefoxContext?.browser() ?? (await kind.launch(opts))
const folder = 'test-results/' + browserName + '/'
await mkdir(folder, { recursive: true })
const errors = []
try {
  const page =
    firefoxContext?.pages()[0] ?? (await browser.newPage({ viewport: { width: 1366, height: 768 } }))
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 640))
  })
  const loaded = new Set()
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
    if (r.ok() && /\.(webp|glb|mp3)$/.test(r.url())) loaded.add(r.url())
  })
  const shot = async (name) => page.screenshot({ path: folder + name + '.jpg', quality: 93 })
  const click = async (name) => page.getByRole('button', { name, exact: true }).click({ timeout: 15000 })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.locator('.hero').waitFor({ timeout: 48000 })
  await page.waitForTimeout(970)
  await shot('menu')
  assert.equal(loaded.size, 18)
  await click('Управление')
  await click('Назад')
  await click('Настройки')
  await page.locator('[name=quality]').selectOption('0')
  await page.locator('[name=shadows]').uncheck()
  await page.locator('[name=drag]').check()
  await click('Назад')
  await page.reload()
  await click('Настройки')
  assert.equal(await page.locator('[name=quality]').inputValue(), '0')
  assert(!(await page.locator('[name=shadows]').isChecked()))
  await page.locator('[name=quality]').selectOption('1')
  await page.locator('[name=shadows]').check()
  await click('Назад')
  await click('Играть')
  await click('В путь')
  await page.waitForTimeout(490)
  await shot('start')
  await page.keyboard.press('m')
  await page.getByText('Звук выключен', { exact: true }).waitFor({ timeout: 3000 })
  await page.keyboard.press('m')
  await page.mouse.move(806, 444)
  await page.mouse.down()
  await page.mouse.move(920, 448, { steps: 4 })
  await page.mouse.up()
  await page.keyboard.down('w')
  await page.keyboard.down('Space')
  await page.waitForTimeout(1360)
  await shot('flight')
  await page.keyboard.press('Escape')
  await page.locator('.paused').waitFor()
  const energy = () => page.locator('#energy').getAttribute('style')
  const value = await energy()
  await page.waitForTimeout(400)
  assert.equal(await energy(), value)
  await page.keyboard.up('Space')
  await page.keyboard.up('w')
  await click('Продолжить')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await click('Начать попытку заново')
  await page.keyboard.press('Escape')
  await click('Главное меню')
  await page.setViewportSize({ width: 1024, height: 640 })
  await page.waitForTimeout(600)
  await shot('small')
  await page.setViewportSize({ width: 1366, height: 768 })
  await click('Играть')
  // Read FPS from the browser clock in normal time, before the controlled replay.
  for (const quality of ['1', '0', '2']) {
    await page.keyboard.press('Escape')
    await click('Настройки')
    await page.locator('[name=quality]').selectOption(quality)
    await click('Назад')
    await click('Продолжить')
    await page.waitForTimeout(550)
    const fps = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const start = performance.now()
          let k = 0
          function measure(now) {
            if (now - start > 2250) resolve(Math.round((1000 * k) / (now - start)))
            else {
              k++
              requestAnimationFrame(measure)
            }
          }
          requestAnimationFrame(measure)
        }),
    )
    console.log('FPS at 1366×768, quality', quality, fps)
  }
  // Restrict the random draw to the slot for the stream-side barn. Replay
  // physical keyboard events on a controlled frame clock, without private hooks.
  await page.addInitScript(() => {
    const rng = Math.random,
      raf = requestAnimationFrame.bind(window)
    Math.random = () => 0.265 + 0.012 * rng()
    const script = [
      ['KeyD', 1512],
      ['', 24],
      ['KeyW Space', 300],
      ['KeyW', 372],
      ['', 24],
      ['KeyD', 22],
      ['', 24],
      ['KeyW', 34],
      ['', 24],
      ['KeyA', 22],
      ['', 185],
    ]
    let tm = 0,
      current = '',
      advance = false
    function send(key, pressed) {
      if (key)
        window.dispatchEvent(
          new KeyboardEvent(pressed ? 'keydown' : 'keyup', {
            code: key,
            key: { KeyW: 'ц', KeyD: 'в', KeyA: 'ф', Space: ' ' }[key],
            bubbles: true,
          }),
        )
    }
    window.requestAnimationFrame = (callback) =>
      raf((now) => {
        if (!window.replay || !document.querySelector('#screen.playing') || !script.length)
          return callback(now)
        if (!advance) {
          Math.random = rng
          advance = true
          tm = now - 500
          return callback(tm)
        }
        const keys = script[0][0],
          ticks = Math.min(script[0][1], 8)
        if (keys !== current) {
          current.split(' ').forEach((k) => send(k, false))
          current = keys
          keys.split(' ').forEach((k) => send(k, true))
        }
        tm += (ticks * 1000) / 60
        script[0][1] -= ticks
        if (!script[0][1]) script.shift()
        callback(tm)
      })
  })
  await page.reload()
  await click('Играть')
  await page.evaluate(() => (window.replay = true))
  await page.locator('.win').waitFor({ timeout: 55000 })
  await page.waitForTimeout(850)
  await shot('win')
  console.log(await page.locator('.stats').innerText())
  await click('Новая игра')
  await page.keyboard.press('Escape')
  await click('Главное меню')
  assert.deepEqual(errors, [])
  console.log('PASS', url, 'resources', loaded.size, 'console and HTTP errors', errors.length)
} catch (e) {
  console.error(errors.slice(0, 5))
  for (const ctx of browser.contexts())
    for (const p of ctx.pages()) {
      await p.screenshot({ path: folder + 'failed.jpg' }).catch(() => {})
      console.log((await p.locator('body').innerText()).slice(-500))
    }
  throw e
} finally {
  await firefoxContext?.close()
  await browser.close()
}
