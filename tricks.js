'use strict'

// Everything uses the ride clock so a pause freezes the jump and its rewards.
const Tricks = (() => {
  const powers = {
    boba: 'Boba • sticky tires pull people in',
    bull: 'Red Bull • curbs are launch pads',
    banana: 'Dining hall banana • peel trail',
    dead: 'Dead Week • nobody slept',
  }
  // The approach to each high edge has a run-up and room to land.
  const ramps = [
    [-19, 0, 0],
    [49, 0, 180],
    [0, -68, -90],
    [0, -335, 90],
    [0, -225, -90],
    [151, -84, 90],
    [210, -150, 43],
    [-206, 0, 180],
    [-377, 0, 0],
  ].map(([x, y, degrees]) => ({ x, y, angle: (degrees * Math.PI) / 180 }))

  function init(g) {
    g.broken = new Map()
    g.peels = []
    g.power = null
    g.ramps = g.track ? [] : ramps
    g.pickups = []
    if (g.track) return
    const spots = {
      boba: [
        [0, 6],
        [-50, 0],
        [0, -386],
        [202, -171],
        [-355, 6],
      ],
      bull: [
        [0, -29],
        [0, -181],
        [70, 0],
        [-281, 0],
        [151, -147],
      ],
      banana: [
        [-5, 29],
        [40, 0],
        [-99, 0],
        [0, -295],
        [238, -117],
        [-414, 0],
      ],
      dead: [
        [-53, -25],
        [55, 26],
        [125, 0],
        [0, -87],
        [262, -159],
        [-155, 0],
      ],
    }
    for (const [type, sites] of Object.entries(spots)) {
      for (const [x, y] of sites) g.pickups.push({ type, x, y, ready: 0 })
    }
  }

  function burst(x, y, type, count) {
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count
      effect(x, y, type, Math.cos(a) * 6, Math.sin(a) * 6, 0.54)
    }
  }

  function launch(p, duration, height, flip, name) {
    p.flight = { duration, height, flip, name, t: 0, from: p.lift || 0 }
    p.hop = 0
    p.wheelie = 0
    p.kick = Math.max(p.kick, flip ? 4 : 1.5)
    tone(190, flip ? 920 : 475, duration * 0.42, 0.13, 'triangle')
  }

  function flight(g, p, dt) {
    const f = p.flight
    f.t += dt
    const u = Math.min(1, f.t / f.duration)
    p.hop = 0
    p.lift = (1 - u) * (f.from + 4 * f.height * u)
    // Smooth takeoff and landing so the tires touch down upright.
    p.flip = f.flip ? TAU * u * u * (3 - 2 * u) : Math.sin(TAU * u) * 0.21
    if (u < 1) return
    p.flight = null
    p.flip = 0
    p.squash = 1
    tone(105, 47, 0.14, 0.22, 'triangle')
    if (f.flip) {
      g.stats.flips++
      Mayhem.award(g, 500, f.name, 7)
      g.shake = Math.max(g.shake, 4)
      burst(p.x, p.y, 'dust', 10)
    } else if (f.name && p.speed > 4) Mayhem.award(g, 75, f.name, 1)
  }

  // Called only for overlaps reported by the campus collision grid.
  function contact(g, p, prop) {
    if (prop.type === 'rack') {
      if (g.broken.has(prop)) return true
      if (p.lift > 1) return true
      if (p.speed < 6) return false
      g.broken.set(prop, g.elapsed + 16)
      g.stats.racks++
      for (let i = -1; i <= 1; i++)
        effect(prop.x, prop.y, 'wheel', p.vx * 0.4 + i * 5, p.vy * 0.4 - i * 3, 0.84)
      burst(prop.x, prop.y, 'spark', 12)
      tone(1060, 124, 0.28, 0.13, 'square')
      g.shake = Math.max(g.shake, 5)
      Mayhem.award(g, 250, 'Free bike parking!', 5)
      return true
    }
    if (prop.type === 'bench') {
      if (p.rail || p.lift > 1.25) return true
      if (p.speed < 4 || p.flight) return !!p.flight
      p.rail = { end: g.elapsed + 0.32, y: prop.y + 0.25 }
      p.hop = 0
      Mayhem.award(g, 200, 'Bench grind!', 4)
      tone(620, 92, 0.32, 0.14, 'sawtooth')
      return true
    }
    // The Quad benches end just in front of palm planters. Kick off to
    // the nearer side of the trunk, keeping speed as the rider clears the rim.
    if (prop.type === 'garden' && p.rail) {
      const side = Math.sign(p.y - prop.y) || 1
      p.vx *= 0.8
      p.vy = side * p.speed * 0.6
      p.rail = null
      launch(p, 0.55, 0.82, false, '')
    }
    if (prop.type === 'garden' && p.lift > 0.75) {
      return Math.hypot(p.x - prop.x, p.y - prop.y) > 1.14
    }
    if (prop.type === 'fountain') {
      if (p.fountain === prop) return true
      const eruption = g.event?.type === 'fountain'
      if (!eruption && p.speed < 4 && !p.flight) return false
      p.fountain = prop
      burst(prop.x, prop.y, 'splash', 22)
      launch(
        p,
        eruption ? 1.32 : 0.88,
        eruption ? 7 : 4.2,
        true,
        eruption ? 'Fountain eruption!' : 'Fountain hopping!',
      )
      return true
    }
    return false
  }

  function ramp(g, p) {
    for (const r of g.ramps) {
      const dx = p.x - r.x,
        dy = p.y - r.y
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) continue
      const x = Math.cos(r.angle),
        y = Math.sin(r.angle)
      const along = dx * x + dy * y
      if (Math.abs(along) > 2 || Math.abs(dx * y - dy * x) > 2) continue
      const speed = p.vx * x + p.vy * y
      p.lift = 0.3 * (along + 2)
      p.flip = 0.29 * Math.cos(r.angle - p.angle)
      if (speed > 5 && along > 1.62) launch(p, 0.96, 3.55, true, 'Backflip!')
      else if (speed < -5 && along > 1.62) launch(p, 0.54, 1.12, false, 'Wrong way!')
      return
    }
  }

  function collect(g, p) {
    if (g.power && g.elapsed >= g.power.until) g.power = null
    for (const item of g.pickups) {
      if (item.ready > g.elapsed || (item.x - p.x) ** 2 + (item.y - p.y) ** 2 > 4) continue
      item.ready = g.elapsed + 18
      g.power = { type: item.type, until: g.elapsed + 10, next: g.elapsed }
      Mayhem.say(g, powers[item.type], 3)
      burst(item.x, item.y, 'spark', 10)
      tone(510, 770, 0.09, 0.14)
      tone(770, 1080, 0.14, 0.14, 'sine', 0.09)
    }
    if (g.power?.type === 'banana' && g.elapsed >= g.power.next && p.speed > 3) {
      g.peels.push({
        x: p.x - Math.cos(p.angle) * 1.6,
        y: p.y - Math.sin(p.angle) * 1.6,
        until: g.elapsed + 6,
      })
      g.power.next = g.elapsed + 0.26
    }
    while (g.peels.length && g.peels[0].until <= g.elapsed) g.peels.shift()
  }

  function tick(g, dt, skid) {
    const p = g.player
    collect(g, p)
    for (const [rack, ready] of g.broken) if (g.elapsed > ready) g.broken.delete(rack)
    if (p.fountain && Math.hypot(p.x - p.fountain.x, p.y - p.fountain.y) > 3.3) p.fountain = null
    if (!p.flight && !p.rail) {
      p.lift = p.flip = 0
      ramp(g, p)
      if (!p.flight && g.power?.type === 'bull' && p.hop > 0) launch(p, 0.95, 3.8, true, 'Curb flip!')
      if (!p.flight && p.jump) launch(p, 0.51, 1.28, false, 'Bunny hop!')
    }
    p.jump = false
    if (p.rail) {
      p.lift = 1.2
      p.flip = 0
      // Magnetize the tires toward the rail when the rider approaches along it.
      if (Math.abs(p.vx) > Math.abs(p.vy) * 2) p.vy += ((p.rail.y - p.y) * 6 - p.vy) * dt * 12
      effect(p.x, p.y, 'spark', -p.vx * 0.3, -p.vy * 0.3, 0.14)
      if (g.elapsed >= p.rail.end) {
        p.rail = null
        launch(p, 0.29, 0.22, false, '')
      }
    }
    if (p.flight) flight(g, p, dt)
    const wheeling = !p.flight && !p.rail && !skid && keys.has('KeyJ') && p.speed > 4
    p.wheelie = approach(p.wheelie || 0, wheeling ? 0.77 : 0, 1 - Math.exp(-12 * dt))
    p.balance = wheeling ? (p.balance || 0) + p.speed * dt : 0
    if (p.balance >= 18) {
      p.balance -= 18
      Mayhem.award(g, 125, 'Wheelie!', 2)
    }
    const sliding = !p.flight && !p.rail && skid && Math.abs(p.turn) > 0.24
    p.slide = sliding ? (p.slide || 0) + p.speed * dt : 0
    if (p.slide >= 7) {
      p.slide -= 7
      Mayhem.award(g, 150, 'Long drift!', 4)
    }
    if (sliding && (p.smokeAt || 0) <= g.elapsed) {
      p.smokeAt = g.elapsed + 0.045
      effect(p.x, p.y, 'smoke', -p.vx * 0.14, -p.vy * 0.14, 0.62)
    }
  }

  function npc(g, b, d, dt) {
    if (g.power?.type === 'boba' && d < 9 && d > 0.1) {
      const pull = (Math.min(10, 2 * (9 - d)) * dt) / d
      b.x += (g.player.x - b.x) * pull
      b.y += (g.player.y - b.y) * pull
    }
    if (!g.peels.length) return
    for (let i = 0; i < g.peels.length; i++) {
      const peel = g.peels[i]
      if ((peel.x - b.x) ** 2 + (peel.y - b.y) ** 2 > 1.5) continue
      g.peels.splice(i, 1)
      b.air = 1
      b.vx = Math.cos(b.angle) * 8
      b.vy = Math.sin(b.angle) * 8
      tone(420, 1620, 0.22, 0.14, 'triangle')
      Mayhem.award(g, 175, 'Slipped on meal points!', 4)
      break
    }
  }
  return { init, contact, tick, npc }
})()
