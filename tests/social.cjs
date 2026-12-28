// Exercise two independent profiles. All shares stay inside the test browser.
const assert = require('node:assert/strict')
const { readFile } = require('node:fs/promises')
const { resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright')
const url = process.argv[2] || pathToFileURL(resolve(__dirname, '../index.html')).href

async function save(page, button, pattern) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.click(button)])
  assert.match(download.suggestedFilename(), pattern)
  return readFile(await download.path())
}

// Decode the result in Chrome. Some WebM encoders omit duration metadata.
async function playClip(page, bytes) {
  const result = await page.evaluate(async (encoded) => {
    const data = Uint8Array.from(atob(encoded), (ch) => ch.charCodeAt(0))
    const video = document.createElement('video')
    video.muted = true
    video.src = URL.createObjectURL(new Blob([data]))
    try {
      await video.play()
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(Error('Stalled video')), 10000)
        video.ontimeupdate = () => {
          if (video.currentTime > 0.3) {
            clearTimeout(timeout)
            resolve()
          }
        }
      })
      return [
        video.videoWidth,
        video.videoHeight,
        Number.isFinite(video.duration) ? video.duration : null,
      ]
    } finally {
      video.pause()
      URL.revokeObjectURL(video.src)
    }
  }, bytes.toString('base64'))
  assert.deepEqual(result.slice(0, 2), [540, 960])
  if (result[2] !== null)
    assert.ok(result[2] > 4 && result[2] < 6, 'Unexpected clip length ' + result[2])
}

async function check() {
  const browser = await chromium.launch({ channel: 'chrome' })
  const errors = []
  async function profile(hash = '') {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      reducedMotion: 'reduce',
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    await page.addInitScript(() => {
      Object.defineProperties(navigator, {
        clipboard: {
          value: {
            writeText: async (text) => {
              window.copied = text
            },
          },
        },
        canShare: { value: () => true },
        share: {
          value: async (data) => {
            window.shared = data
          },
        },
      })
    })
    await page.goto(url + hash)
    await page.evaluate(() => document.fonts.ready)
    return page
  }
  async function daily(page) {
    await page.click('#garage')
    await page.click('[data-tab="daily"]')
    const title = await page.textContent('#dailyTitle')
    await page.click('#rideDaily')
    await page.waitForFunction(() => state === 'play' && game.mode === 'daily')
    const layout = await page.evaluate(() => ({
      title: game.daily.title,
      seed: game.initialSeed,
      crowd: game.people.map((b) => [b.x, b.y, b.role]),
    }))
    assert.equal(layout.title, title)
    return layout
  }
  try {
    const rider = await profile()
    await rider.click('#garage')
    assert.equal(await rider.locator('#bikeList button').count(), 4)
    assert.equal(await rider.locator('#bikeList button[aria-pressed=true]').count(), 1)
    await rider.click('[data-tab=dorms]')
    await rider.fill('#nickname', 'Bike Test')
    await rider.selectOption('#dorm', { label: 'Wilbur' })
    await rider.keyboard.press('Escape')
    await rider.waitForSelector('#club', { state: 'hidden' })
    assert.deepEqual(await rider.evaluate(() => Friends.profile()), {
      name: 'Bike Test',
      dorm: 'Wilbur',
    })
    await rider.click('#start')
    await rider.click('#skip')
    await rider.keyboard.down('w')
    await rider.waitForFunction(() => game.hits >= 2 && game.elapsed > 5.3)
    await rider.keyboard.up('w')
    await rider.keyboard.press('g')
    assert.equal(await rider.isVisible('#bikeList'), true)
    assert.equal(await rider.evaluate(() => state), 'paused')
    await rider.keyboard.press('Escape')
    assert.equal(await rider.evaluate(() => state), 'play')
    await rider.keyboard.press('p')
    await rider.click('#pauseGarage')
    assert.equal(await rider.isVisible('#bikeList'), true)
    await rider.click('#closeClub')
    assert.equal(await rider.evaluate(() => state), 'paused')
    await rider.click('#rideReport')
    const paused = () =>
      rider.evaluate(() => [state, game.score, game.elapsed, game.player.x, game.player.y])
    const saved = await paused()
    assert.equal(saved[0], 'paused')
    await rider.click('#copyChallenge')
    const link = new URL(await rider.evaluate(() => window.copied))
    assert.match(link.hash, /^#ride=/)
    assert.ok(link.href.length < 2200)
    await rider.click('#shareReport')
    await rider.waitForFunction(() => window.shared)
    assert.equal(await rider.evaluate(() => window.shared.files[0].type), 'image/png')
    const image = await save(rider, '#saveReport', /\.png$/)
    assert.equal(image.toString('ascii', 1, 4), 'PNG')
    assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [1080, 1350])
    // The link must still be accessible if the browser blocks clipboard writes.
    await rider.evaluate(() => {
      navigator.clipboard.writeText = async () => {
        throw new Error('Blocked by test')
      }
    })
    await rider.click('#copyChallenge')
    await rider.waitForSelector('#manualLink')
    assert.equal(await rider.inputValue('#manualLink'), link.href)
    await rider.click('[data-tab=replay]')
    const clip = await save(rider, '#downloadClip', /\.(mp4|webm)$/)
    await rider.click('#closeClub')
    assert.deepEqual(await paused(), saved)
    await playClip(rider, clip)
    await rider.click('#again')
    await rider.waitForFunction((t) => game.elapsed > t, saved[2])
    await rider.keyboard.press('p')
    await rider.click('#home')
    const firstDay = await daily(rider)
    // Cross today's target on the next physics tick regardless of which
    // objective the calendar selected. Check the real finish and retry UI.
    await rider.evaluate(() => {
      const target = game.daily.stat in game.stats ? game.stats : game
      target[game.daily.stat] = game.daily.target
    })
    await rider.keyboard.down('w')
    await rider.waitForFunction(() => state === 'over' && game.dailyDone > 0)
    await rider.keyboard.up('w')
    const time = await rider.evaluate(() => game.dailyDone)
    await rider.click('#again')
    assert.equal(await rider.evaluate(() => game.daily.best), time)
    assert.equal(await rider.evaluate(() => game.started), false)
    await rider.close()

    // Use the fragment from the actual share against this same build, even offline.
    const friend = await profile(link.hash)
    await friend.waitForSelector('#acceptRide')
    assert.match(await friend.textContent('#inviteTitle'), /Bike Test/)
    assert.deepEqual(await friend.evaluate(() => Friends.board()[0]), {
      name: 'Bike Test',
      score: saved[1],
      dorm: 'Wilbur',
    })
    await friend.click('#acceptRide')
    assert.equal(await friend.evaluate(() => game.invite.score), saved[1])
    await friend.keyboard.down('w')
    await friend.waitForFunction(
      () => {
        const g = game.ghost
        const [x, y] = game.invite.start
        return g && Math.hypot(g.x - x, g.y - y) > 5
      },
      null,
      { timeout: 6000 },
    )
    await friend.keyboard.up('w')
    await friend.keyboard.press('p')
    await friend.click('#home')
    assert.deepEqual(await daily(friend), firstDay)
    await friend.close()

    const malformed = await profile('#ride=garbage')
    assert.equal(await malformed.evaluate(() => Friends.invite()), null)
    assert.equal(await malformed.isVisible('#club'), false)
    assert.deepEqual(errors, [])
    console.log(
      'Passed garage, profile, PNG, native share stub, video export and playback, challenge ghost, dorm standings, seeded daily and malformed link',
    )
  } finally {
    await browser.close()
  }
}
check().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
