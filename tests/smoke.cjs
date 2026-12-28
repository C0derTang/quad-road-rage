// Development-only integration checks. No dependency is needed to play.
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
const { chromium } = require('playwright')

async function check() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await page.goto(process.argv[2] || pathToFileURL(resolve(__dirname, '../index.html')).href)
    await page.evaluate(() => document.fonts.ready)
    await page.click('#sound')
    assert.equal(await page.getAttribute('#sound', 'aria-label'), 'Unmute')
    await page.keyboard.press('m')
    await page.keyboard.press('Enter')
    // Exercise the real update and drawing paths with controlled lane traffic.
    await page.evaluate(() => {
      const cyclist = game.people.find((b) => b.bike)
      const walker = game.people.find((b) => !b.bike)
      game.people = [cyclist, walker]
      for (const [i, b] of game.people.entries()) {
        Object.assign(b, { x: 1200 + i * 123, y: 393, speed: 0, cool: 10 })
      }
    })
    await page.keyboard.down('d')
    await page.waitForFunction(() => game.hits === 2, null, { timeout: 4000 })
    await page.keyboard.up('d')
    await page.keyboard.press('p')
    const stats = () => page.evaluate(() => [state, game.score, game.combo, game.time])
    const snapshot = await stats()
    assert.deepEqual(snapshot.slice(0, 3), ['paused', 400, 2])
    await page.waitForTimeout(180)
    assert.deepEqual(await stats(), snapshot)
    await page.click('#again')
    await page.keyboard.down('Shift')
    await page.waitForFunction(() => game.player.boost < 0.94)
    await page.keyboard.up('Shift')
    await page.keyboard.down('Space')
    await page.waitForFunction(() => game.marks.length > 0)
    await page.keyboard.up('Space')
    await page.evaluate(() => {
      game.time = 0.05
    })
    await page.waitForSelector('#results', { state: 'visible' })
    assert.equal(await page.textContent('#endHits'), '2')
    assert.equal(await page.textContent('#endCombo'), '2×')
    await page.click('#again')
    assert.deepEqual((await stats()).slice(0, 3), ['play', 0, 0])
    await page.reload()
    assert.equal(await page.textContent('#record'), '000400')
    assert.deepEqual(errors, [])
    console.log(
      'Passed title, mute, ride, hits, combo, pause, boost, skid, results, restart and local best',
    )
  } finally {
    await browser.close()
  }
}
check().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
