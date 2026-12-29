// Chrome touch emulation exercises simultaneous fingers and rotation on a live ride.
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
const { chromium } = require('playwright')

async function check() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const portrait = { width: 390, height: 844 }
    const landscape = { width: 844, height: 390 }
    const page = await browser.newPage({ viewport: portrait, hasTouch: true, isMobile: true })
    const cdp = await page.context().newCDPSession(page)
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    page.setDefaultTimeout(6000)
    await page.goto(process.argv[2] || pathToFileURL(resolve(__dirname, '../index.html')).href)
    await page.evaluate(() => document.fonts.ready)
    await page.tap('#start')
    await page.waitForFunction(() => document.body.dataset.tip === 'pedal')
    const point = async (selector, x = 0.5, y = 0.5) => {
      const r = await page.locator(selector).boundingBox()
      return { x: r.x + r.width * x, y: r.y + r.height * y }
    }
    const send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    const pressed = async (value) =>
      assert.equal(await page.getAttribute('#boostKey', 'aria-pressed'), String(value))
    const boosting = () => page.waitForFunction(() => game.player.boosting && !game.player.braking)
    await pressed(false)
    const stick = await point('#pad', 0.72, 0.22)
    await send('touchStart', stick)
    await page.waitForFunction(() => game.player.turn > 0.2 && game.player.pedaling)
    await send('touchStart', stick, await point('#boostKey'))
    await send('touchEnd')
    await boosting()
    await pressed(true)
    await page.waitForFunction(() => game.coach.done.has('boost'))
    await send('touchStart', await point('#driftKey'))
    await page.waitForFunction(() => game.player.braking && !game.player.boosting)
    await pressed(true)
    await send('touchEnd')
    await boosting()
    await send('touchStart', await point('#pad', 0.5, 0.9))
    await page.waitForFunction(() => !game.player.boosting)
    await send('touchEnd')
    await boosting()
    await page.setViewportSize(landscape)
    await page.waitForFunction(() => W > H)
    await pressed(true)
    await boosting()
    await page.tap('#hopKey')
    await page.waitForFunction(() => game.player.lift > 0 && game.player.boosting)
    await page.tap('#boostKey')
    await pressed(false)
    await page.waitForFunction(() => !game.player.boosting)
    await page.tap('#boostKey')
    await boosting()
    await page.tap('#pauseBtn')
    await pressed(false)
    await page.tap('#again')
    await page.waitForFunction(() => !game.player.boosting)
    await page.tap('#boostKey')
    await boosting()
    await page.tap('#radar')
    await page.tap('#closeMap')
    await pressed(false)
    await page.tap('#pauseBtn')
    await page.tap('#home')
    await page.tap('#late')
    await page.waitForFunction(() => game.track && !game.started)
    await page.tap('#boostKey')
    await page.waitForFunction(() => game.race > 0 && game.player.boosting)
    await page.tap('#pauseBtn')
    await page.tap('#home')
    await page.tap('#learn')

    // Check the largest HUD labels during the tutorial, including simulated display cutouts.
    const sizes = [
      [320, 480], [320, 568], [375, 540], [360, 640], [375, 667], [390, 844, 59, 34], [430, 932, 59, 34],
      [568, 320], [640, 360], [667, 270], [667, 289], [667, 375], [740, 360],
      [812, 375, 0, 21, 44], [844, 390, 0, 21, 47], [932, 430, 0, 21, 59],
    ]
    for (const [width, height, top = 0, bottom = 0, side = 0] of sizes) {
      await page.setViewportSize({ width, height })
      const insets = { top, bottom, left: side, right: side }
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets })
      const issues = await page.evaluate(({ top, bottom, left, right }) => {
        $('eventName').textContent = 'Fountain hopping'
        $('routeLabel').textContent = ''
        $('speed').textContent = '108 km/h'
        $('hits').textContent = '51'
        $('combo').textContent = '51×'
        const ids = ['pad', 'hopKey', 'driftKey', 'boostKey', 'boost', 'radar', 'osm', 'lesson',
          'stats', 'timer', 'chaos', 'sound', 'pauseBtn']
        const boxes = ids.map((id) => $(id).getBoundingClientRect())
        const failures = []
        boxes.forEach((a, i) => {
          if (!a.width || a.x < left || a.y < top || a.right > innerWidth - right ||
            a.bottom > innerHeight - bottom) failures.push('out of bounds: ' + ids[i])
          boxes.slice(0, i).forEach((b, j) => {
            if (a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y)
              failures.push(ids[i] + ' overlaps ' + ids[j])
          })
        })
        return failures
      }, insets)
      assert.deepEqual(issues, [], width + 'x' + height + ' ' + issues.join(', '))
    }
    assert.deepEqual(errors, [])
    console.log('Mobile controls, rotation, race start and ' + sizes.length + ' HUD layouts passed.')
  } finally {
    await browser.close()
  }
}

check().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
