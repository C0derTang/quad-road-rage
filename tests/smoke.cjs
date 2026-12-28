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
    const checkFreeRide = async () => {
      await page.waitForFunction(() => state === 'play' && game.elapsed > 0.1)
      assert.deepEqual(
        await page.evaluate(() => [game.mode, game.track, document.getElementById('timer').textContent]),
        ['free', null, 'Main Quad'],
      )
    }
    const home = async () => {
      await page.keyboard.press('Escape')
      await page.click('#home')
    }
    assert.equal(await page.textContent('#startLabel'), 'Free Ride')
    assert.deepEqual(
      await page
        .locator('nav button')
        .evaluateAll((buttons) => buttons.map((b) => b.textContent.trim())),
      ['Late to Class', 'Garage', 'Tutorial', 'Campus Map'],
    )
    const tip = (id) =>
      page.waitForFunction((id) => document.body.dataset.tip === id, id, { timeout: 6000 })
    const sameRide = () =>
      page.evaluate(() => game.player === window.originalBike && game.people === window.originalCrowd)
    const rememberRide = () =>
      page.evaluate(() => {
        window.originalBike = game.player
        window.originalCrowd = game.people
      })
    // A new browser profile gets live tips on its first normal ride.
    await page.keyboard.press('Enter')
    await checkFreeRide()
    await tip('pedal')
    await rememberRide()
    assert.ok(await page.isVisible('#lesson'))
    const coverage = await page.evaluate(async () => {
      await campusPhoto.decode()
      return {
        roofs: Relief.roofs.size,
        quad: Relief.height(0, 0),
        oval: Relief.height(0, -402),
        aerial: campusPhoto.naturalWidth,
        trees: Relief.trees.length / 3,
      }
    })
    assert.ok(coverage.roofs > 200 && coverage.trees > 1500)
    assert.equal(coverage.aerial, 2048)
    assert.ok(Math.abs(coverage.quad) < 1 && coverage.quad - coverage.oval > 3)

    await page.keyboard.down('w')
    await tip('steer')
    // Main Quad has riders in the opening straight. Bank the combo early.
    await page.waitForFunction(() => game.maxCombo >= 2, null, { timeout: 4000 })
    await page.keyboard.down('a')
    await page.waitForFunction(() => game.coach.done.has('steer'))
    await page.keyboard.up('a')
    await tip('boost')
    await page.keyboard.down('Shift')
    await tip('drift')
    await page.keyboard.down('Space')
    await page.waitForFunction(() => game.coach.done.has('drift'))
    await page.keyboard.up('Space')
    await page.keyboard.up('Shift')
    await page.keyboard.up('w')
    await tip('done')
    assert.ok(await sameRide())
    assert.ok(await page.evaluate(() => game.score > 0 && game.hits >= 2 && game.elapsed > 1))
    await page.waitForSelector('#lesson', { state: 'hidden', timeout: 4500 })
    assert.ok(await sameRide())
    assert.equal(await page.evaluate(() => state), 'play')
    await page.reload()
    await page.click('#start')
    await checkFreeRide()
    assert.ok(await page.isHidden('#lesson'))
    await home()
    // Replay and skip are in-place too, including after riding away from spawn.
    await page.click('#learn')
    await tip('pedal')
    await rememberRide()
    await page.keyboard.down('w')
    await tip('steer')
    await page.keyboard.up('w')
    await page.keyboard.press('Tab')
    assert.ok(await page.isVisible('#atlas'))
    await page.click('#closeMap')
    await tip('steer')
    await page.evaluate(() => {
      game.people.length = 0
      for (let i = 0; i < 1600; i++) update(0.01)
    })
    assert.ok(await sameRide())
    await page.click('#skip')
    assert.ok(await page.isHidden('#lesson'))
    assert.ok(await sameRide())
    assert.equal(await page.evaluate(() => game.mode), 'free')
    await home()
    await page.evaluate(() => localStorage.removeItem('quad.tutorial.v1'))
    await page.reload()
    await page.click('#start')
    await tip('pedal')
    await page.keyboard.down('w')
    await tip('steer')
    await page.keyboard.up('w')
    await page.reload()
    await page.click('#start')
    await tip('steer')
    await page.keyboard.press('x')
    assert.ok(await page.isHidden('#lesson'))
    await page.reload()
    await page.click('#start')
    await checkFreeRide()
    assert.ok(await page.isHidden('#lesson'))
    const previousBest = Number(await page.textContent('#record'))
    // Exercise the real update and drawing paths with controlled lane traffic.
    await page.evaluate(() => {
      const cyclist = game.people.find((b) => b.bike)
      const walker = game.people.find((b) => !b.bike)
      game.people = [cyclist, walker]
      for (const [i, b] of game.people.entries()) {
        const { x, y, angle } = game.player
        const distance = 9 + i * 11
        Object.assign(b, {
          x: x + Math.cos(angle) * distance,
          y: y + Math.sin(angle) * distance,
          speed: 0,
          cool: 10,
        })
      }
    })
    await page.keyboard.down('w')
    await page.waitForFunction(() => game.hits === 2, null, { timeout: 4000 })
    await page.keyboard.up('w')
    await page.keyboard.press('p')
    const stats = () => page.evaluate(() => [state, game.score, game.combo, game.elapsed])
    const snapshot = await stats()
    assert.deepEqual(snapshot.slice(0, 3), ['paused', 400, 2])
    await page.waitForTimeout(180)
    assert.deepEqual(await stats(), snapshot)
    await page.click('#again')
    await page.keyboard.down('Shift')
    await page.waitForFunction(() => game.player.boosting && game.player.speed > 16)
    await page.keyboard.up('Shift')
    await page.keyboard.down('Space')
    await page.waitForFunction(() => game.marks.length > 0)
    await page.keyboard.up('Space')
    await page.evaluate(() => {
      game.elapsed = 90
    })
    await page.waitForFunction(() => game.elapsed > 90)
    assert.equal(await page.evaluate(() => state), 'play')
    const rideBest = await page.textContent('#record')
    assert.ok(Number(rideBest) >= Math.max(previousBest, 400))
    await page.keyboard.press('r')
    assert.deepEqual((await stats()).slice(0, 3), ['play', 0, 0])
    await page.reload()
    assert.equal(await page.textContent('#record'), rideBest)
    await page.click('#explore')
    assert.deepEqual(await page.locator('#places button').allTextContents(), [
      'Main Quad',
      'The Oval',
      'Hoover Tower',
      'Engineering Quad',
    ])
    // Reject a dropped pin west of the Oval even though it's within the map rectangle.
    await page.locator('#atlas').click({ position: { x: 165, y: 178 } })
    assert.equal(await page.textContent('#destination'), 'Main Quad')
    await page.getByRole('button', { name: 'The Oval', exact: true }).click()
    await page.click('#travel')
    assert.equal(await page.evaluate(() => game.mode), 'free')
    await page.keyboard.down('w')
    await page.waitForFunction(() => game.player.y > -395)
    await page.keyboard.up('w')
    await page.keyboard.down('Shift')
    await page.waitForFunction(() => game.player.y > -313 && game.player.speed > 28)
    assert.equal(await page.evaluate(() => game.player.boosting), true)
    await page.keyboard.down('Space')
    await page.waitForFunction(() => !game.player.boosting)
    await page.keyboard.up('Space')
    await page.waitForFunction(() => game.player.boosting, null, { timeout: 500 })
    await page.keyboard.up('Shift')
    await page.keyboard.press('c')
    assert.equal(await page.evaluate(() => game.high), true)
    await page.mouse.move(520, 340)
    await page.mouse.down()
    await page.mouse.move(650, 386, { steps: 5 })
    await page.mouse.up()
    await page.mouse.wheel(0, 220)
    await page.waitForFunction(() => game.orbit && game.range > 100 && game.bearing < -0.5)
    await page.keyboard.press('c')
    assert.equal(await page.evaluate(() => game.high || game.orbit), false)
    await page.keyboard.press('Tab')
    await page.click('#zoomIn')
    for (const name of ['Engineering Quad', 'Hoover Tower', 'Main Quad']) {
      await page.getByRole('button', { name, exact: true }).click()
      await page.click('#travel')
      assert.equal(await page.evaluate(() => Campus.district(game.player.x, game.player.y)), name)
      assert.equal(await page.evaluate(() => game.mode), 'free')
      assert.ok(await page.evaluate(() => game.people.every((b) => Campus.playable(b.x, b.y))))
      await page.click('#radar')
    }
    assert.ok(
      await page.evaluate(() => {
        const excluded = [
          [0, -855],
          [148, 250],
          [582, -965],
          [-317, -235],
          [204, 0],
          [-548, 312],
        ]
        if (excluded.some(([x, y]) => Campus.valid(x, y) || Campus.playable(x, y))) return false
        if (late.gates.some((g) => !Campus.valid(g.x, g.y, 0.81))) return false
        // Ram the four outer rails at full boost.
        for (const [x, y, vx, vy] of [
          [0, -425, 0, -30],
          [-520, 0, -30, 0],
          [325, -155, 30, 0],
          [115, 80, 0, 30],
        ]) {
          const b = { id: 0, x, y, vx, vy, speed: 30 }
          let hit = false
          for (let i = 0; i < 50; i++) {
            b.x += b.vx * 0.01
            b.y += b.vy * 0.01
            if (Campus.resolve(b, 0.81)) hit = true
            if (!Campus.playable(b.x, b.y)) return false
          }
          if (!hit) return false
        }
        return true
      }),
    )
    await page.click('#closeMap')
    await page.keyboard.press('Escape')
    await page.click('#home')
    assert.equal(await page.evaluate(() => state), 'title')
    assert.equal(await page.evaluate(() => chapelImage.naturalWidth > 1000), true)
    const bestBeforeRace = await page.textContent('#record')
    await page.click('#late')
    await page.keyboard.press('Tab')
    assert.equal(await page.isDisabled('#travel'), true)
    await page.click('#closeMap')
    assert.equal(await page.evaluate(() => game.race), 0)
    // Ride the entire line with normal steering and no random traffic. No teleports.
    const steerCourse = () =>
      page.evaluate(() => {
        const g = game,
          p = g.player
        g.people = []
        keys.add('ShiftLeft')
        let hops = 0,
          lean = 0,
          peak = 0
        for (let i = 0; i < 4500 && g.gate < g.track.gates.length; i++) {
          const gate = g.track.gates[g.gate]
          stickX = clamp(diff(Math.atan2(gate.y - p.y, gate.x - p.x), p.angle) * 5, -1, 1)
          const flying = p.hop > 0
          const speed = p.speed
          update(0.01)
          if (!Campus.playable(p.x, p.y) || p.speed < speed - 1)
            throw Error('Obstruction near gate ' + g.gate)
          if (!flying && p.hop) hops++
          peak = Math.max(peak, p.fov)
          lean = Math.max(lean, Math.abs(p.lean))
        }
        g.race = g.elapsed
        return { hops, lean, peak, gate: g.gate }
      })
    const run = await steerCourse()
    assert.equal(run.gate, 13)
    assert.ok(run.hops >= 5 && run.lean > 0.4 && run.peak > 7 && run.peak < 14)
    await page.waitForSelector('#results', { state: 'visible' })
    assert.equal(await page.evaluate(() => game.mode), 'late')
    assert.ok(await page.evaluate(() => Number(localStorage.getItem('quad.huang.v1')) > 25))
    assert.equal(await page.textContent('#heading'), 'Gold!')
    assert.equal(await page.textContent('#record'), bestBeforeRace)
    assert.equal(await page.textContent('#endHits'), '0')
    await page.click('#again')
    assert.deepEqual(await page.evaluate(() => [game.mode, game.gate, game.race]), ['late', 0, 0])
    const cues = await page.evaluate(() => {
      const g = game,
        p = g.player
      g.people = []
      Object.assign(p, { x: 0, y: 0, angle: 0, vx: 25, vy: 0, speed: 25 })
      g.view = 0
      const pans = []
      const original = audio.createStereoPanner.bind(audio)
      audio.createStereoPanner = () => {
        const node = original()
        pans.push(node)
        return node
      }
      function cross(y) {
        const b = {
          ...spawn(false),
          x: 23,
          y,
          angle: y < 0 ? Math.PI / 2 : -Math.PI / 2,
          speed: 1.1,
          cool: 0,
          phone: true,
        }
        updateNPC(b, 0.01)
        return b
      }
      const first = cross(-2)
      soundCrossing(g)
      const count = pans.length
      cross(2)
      soundCrossing(g)
      const limited = pans.length === count
      g.bell = 0
      cross(2)
      soundCrossing(g)
      const second = pans.length
      toggleSound()
      g.bell = 0
      const silent = cross(2)
      soundCrossing(g)
      const mutedOK = pans.length === second && silent.signal > 0.5
      toggleSound()
      delete audio.createStereoPanner
      return [
        first.signal > 0.5 && first.intent === first.angle,
        limited,
        mutedOK,
        pans[0]?.pan.value < 0,
        pans[count]?.pan.value > 0,
      ]
    })
    assert.deepEqual(cues, [true, true, true, true, true])
    assert.deepEqual(errors, [])
    console.log(
      'Passed first-ride coaching, uninterrupted play, saved progress, skip, replay, mute, 3D ride, scoring, pause, unlimited boost, skid, results, restart, local best, free ride, 3D survey, aerial image, orbit and zoom, four-area travel and barriers, church texture, Late to Class, lean, FOV, curb hops and directional cues',
    )
  } finally {
    await browser.close()
  }
}
check().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
