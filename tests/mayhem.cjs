// Drive the real simulation in Chrome. Fixed steps let us check a whole event
// cycle without waiting for minutes or depending on the machine's frame rate.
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
    assert.deepEqual(errors, [])
    await page.click('#sound')
    await page.click('#start')
    await page.click('#skip')

    // Route real keyboard events through the live game before accelerating.
    await page.evaluate(() => {
      game.people.length = 0
    })
    await page.keyboard.down('w')
    await page.waitForFunction(() => game.player.speed > 9)
    await page.keyboard.down('j')
    await page.waitForFunction(() => game.player.lift > 0.3)
    await page.waitForFunction(() => game.player.wheelie > 0.2)
    await page.keyboard.up('j')
    await page.keyboard.up('w')
    await page.waitForFunction(() => game.player.wheelie < 0.05)

    // Exercise the real frame loop. A direct update() call would miss a
    // pause introduced between physics steps by the animation scheduler.
    const impacts = await page.evaluate(async () => {
      start('free', { x: 0, y: 0, angle: 0 })
      const g = game,
        p = g.player
      Object.assign(p, { speed: 30, vx: 30 })
      g.people = g.people.slice(0, 8)
      g.people.forEach((b, i) =>
        Object.assign(b, {
          x: 2 + 2 * i,
          y: 0,
          speed: 0,
          cool: 5,
        }),
      )
      g.crowd.packAt = 2
      keys.add('ShiftLeft')
      let previous = last,
        seconds = 0
      while (seconds < 0.6) {
        const now = await new Promise(requestAnimationFrame)
        seconds += clamp((now - previous) / 1000, 0, 0.08)
        previous = now
        if (g.hits) stickX = 0.04
      }
      return { hits: g.hits, distance: p.x, angle: p.angle, seconds, simulated: g.rideTime }
    })
    assert.ok(Math.abs(impacts.seconds - impacts.simulated) < 0.011, JSON.stringify(impacts))
    assert.equal(impacts.hits, 8)
    assert.ok(impacts.angle > 0.02, 'Steering failed during impacts')
    assert.ok(impacts.distance >= 29.9 * impacts.simulated, 'Repeated hits slowed the bike')

    await page.evaluate(() => {
      const check = (condition, message) => {
        if (!condition) throw Error(message)
      }
      const advance = (steps, inspect) => {
        for (let i = 0; i < steps; i++) {
          update(0.01)
          inspect?.(game)
        }
      }
      const runUp = (x, y, angle = 0) => {
        start('free', { x, y, angle })
        game.people.length = 0
        keys.add('ShiftLeft')
        return game
      }

      // Travel over the real obstacle colliders, including their approach and
      // exit. Moving the player through them directly would miss regressions.
      const rack = runUp(-31, 34)
      advance(55)
      check(rack.stats.racks === 1 && rack.broken.size === 1, 'Rack did not break exactly once')
      check(rack.player.x > -22 && rack.player.boosting, 'Rack blocked the bike')
      render()

      const bench = runUp(-22, 15, Math.PI)
      advance(45)
      check(bench.stats.tricks > 0 && bench.score > 0, 'Bench grind did not score')

      const fountain = runUp(44, 14)
      let peak = 0
      advance(130, (g) => {
        peak = Math.max(peak, g.player.lift || 0)
      })
      check(peak > 3 && fountain.stats.flips === 1, 'Fountain hop failed')
      const ramp = runUp(-26, 0)
      let rotation = 0
      advance(150, (g) => {
        rotation = Math.max(rotation, g.player.flip)
      })
      check(rotation > 6 && ramp.stats.flips === 1, 'Ramp failed to launch a complete backflip')
      check(!ramp.player.flight && !ramp.player.lift && !ramp.player.flip, 'Bad landing pose')
      for (let i = 0; i < 2; i++) {
        relocate(-26, 0, 0)
        ramp.people.length = 0
        advance(150)
      }
      check(ramp.stats.flips === 3 && Mayhem.bikes()[3].unlocked, 'Unicycle unlock missing')

      const drift = runUp(8, 0)
      advance(30)
      keys.add('Space')
      keys.add('KeyA')
      advance(60)
      check(drift.effects.some((e) => e.type === 'smoke') && drift.stats.tricks > 0, 'No long drift')
      render()

      // Ride through each pickup and check its effect, not just the label.
      const sticky = runUp(0, 6)
      advance(1)
      const walker = { ...spawn(false), x: 5, y: 6, speed: 0, cool: 10 }
      updateNPC(walker, 0.01)
      check(sticky.power?.type === 'boba' && walker.x < 5, 'Boba did not pull in a pedestrian')
      const bull = runUp(0, -25, -Math.PI / 2)
      advance(160)
      check(bull.power?.type === 'bull' && bull.stats.flips === 1, 'Curb flip failed')
      const dining = runUp(40, 0)
      advance(26)
      check(dining.power?.type === 'banana' && dining.peels.length, 'No peel trail')
      const victim = { ...spawn(true), x: dining.peels[0].x, y: dining.peels[0].y }
      updateNPC(victim, 0.01)
      check(victim.air > 0 && !dining.peels.length, 'Peel did not trip a cyclist')
      const dead = runUp(0, -87)
      advance(1)
      const exhausted = { ...spawn(false), role: 'cs', x: 5, y: -87, speed: 1 }
      check(
        dead.power?.type === 'dead' && Crowds.move(dead, exhausted, 1, 5, 0.01) !== 1,
        'Dead Week failed',
      )
      keys.clear()
      advance(1010)
      check(!dead.power, 'Pickup failed to expire')

      // Skip the quiet gaps, letting the event scheduler choose the order.
      const events = new Set()
      start()
      for (let i = 0; i < 6; i++) {
        const delay = game.nextEvent - game.elapsed
        check(delay >= 20 && delay <= 40, 'Event spacing out of range')
        game.elapsed = game.nextEvent
        Crowds.tick(game, 0.01)
        events.add(game.event.type)
        hud()
        check(
          game.event.name && $('eventName').textContent === game.event.name,
          'Event missing from HUD',
        )
        check(!game.notice, 'Unexpected bottom banner')
        if (game.event.type === 'theft') {
          check(
            game.people.some((b) => b.role === 'thief' && b.angry),
            'No thief appeared',
          )
        }
        render()
      }
      check(
        [...events].sort().join() === 'big,class,finals,fountain,theft,tour',
        'Incomplete event cycle',
      )
      game.elapsed = game.event.until
      Crowds.tick(game)
      hud()
      check(
        !$('eventName').textContent && $('routeLabel').textContent === 'Main Quad',
        'Event did not clear',
      )
      start('late')
      game.elapsed = 60
      Crowds.tick(game, 0.01)
      check(!game.event && !game.ramps.length && !game.pickups.length, 'Free Ride extras in race')

      // Test both roads and directions, including a continuous ride off the Oval.
      for (const [x, y, angle, steps] of [
        [0, -402, Math.PI / 2, 2100],
        [0, -35, -Math.PI / 2, 720],
        [-85, -173, 0, 800],
        [85, -173, Math.PI, 800],
      ]) {
        start('free', { x, y, angle })
        game.nextEvent = Infinity // Keep Admit Weekend separate from regular traffic.
        keys.add('KeyW')
        let riders = 0,
          bikes = 0
        const directions = new Set()
        advance(steps, (g) => {
          if (g.player.y < -185 || g.elapsed < 1.5) return
          for (const b of g.people) {
            if (!b.bike || b.air > 0) continue
            bikes++
            if ((Math.abs(b.x) < 5 && b.y < -26 && b.y > -190) || Math.abs(b.y + 173.5) < 4) riders++
            if (b.lane) directions.add(b.lane.dir)
          }
        })
        check(riders > bikes / 2 && directions.size === 2, 'Missing two-way traffic at ' + [x, y])
        check(!game.people.some((b) => b.group), 'Tour spawned on the bike route')
      }

      // Long chains affect score without triggering special effects or banners.
      const chain = runUp(0, 0)
      const group = { disrupted: false }
      for (let i = 0; i < 15; i++) {
        chain.people.push({ ...spawn(true), x: 58 + i, y: 0 })
      }
      advance(10)
      for (let n = 1; n <= 50; n++) {
        const b = {
          ...spawn(n === 1),
          x: chain.player.x + 0.6,
          y: chain.player.y,
          role: n === 1 ? 'rider' : n === 2 ? 'professor' : 'tour',
          group: n < 3 ? null : group,
        }
        updateNPC(b, 0.01)
        check(b.air > 0, 'Collision missed at ' + n)
        check(chain.shake === 9, 'Hit failed to restore full camera shake')
        advance(1)
        if (n === 2)
          check(
            chain.effects.some((e) => e.type === 'paper'),
            'No flying papers',
          )
        const words = chain.effects.filter((e) => e.type === 'word')
        check(
          words.length === 1 && ['BONK!', 'POW!', 'WHAM!'].includes(words[0].text),
          'Missing or stacked impact words',
        )
        check(!chain.effects.some((e) => e.type === 'fire'), 'Unexpected tire flames')
        check(
          !chain.notice && !chain.bus && !chain.meltdown && !chain.slow && !chain.player.giant,
          'Unexpected combo reward',
        )
        check(chain.people.filter((b) => b.angry).length <= 5, 'Unexpected cyclist swarm')
        if (n % 5 === 0) render()
      }
      check(chain.maxCombo === 50 && chain.score >= 127500, 'Score multiplier lost')
      check(chain.stats.bikers === 1 && chain.stats.tours === 1, 'Report double counted a group')
      check(Mayhem.bikes()[1].unlocked && Mayhem.bikes()[2].unlocked, 'Garage unlocks missing')
      for (let i = 0; i < 4; i++) {
        Mayhem.equip(i)
        check(chain.player.skin === i, 'Could not equip bike ' + i)
        render()
      }
      // Same controls, same challenge, two different render cadences. Camera
      // shake and other visual randomness must not disturb the crowd seed.
      const daily = (redraw) => {
        start('daily')
        const snapshot = () =>
          JSON.stringify({
            seed: game.initialSeed,
            goal: game.daily.goal,
            crowd: game.people.map((b) => [b.role, b.x, b.y, b.angle, b.speed]),
            pickups: game.pickups,
            score: game.score,
          })
        const initial = snapshot()
        keys.add('KeyW')
        for (let i = 0; i < 10; i++) {
          advance(10)
          if (redraw) render()
        }
        return [initial, snapshot()]
      }
      const first = daily(true)
      const second = daily(false)
      check(first[0] === second[0], 'Daily starting crowd or objective changed on retry')
      check(first[1] === second[1], 'Rendering changed a seeded daily run')
      pause()
    })

    assert.deepEqual(errors, [])
    console.log(
      'Passed stunts, obstacles, pickups, campus events, Oval traffic, impact words, 50-hit combo, unlocks and seeded daily runs',
    )
  } finally {
    await browser.close()
  }
}

check().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
