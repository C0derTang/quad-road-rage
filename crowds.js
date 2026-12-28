'use strict'

// Campus traffic belongs to the simulation. No wall timers or render-time
// randomness, so a daily ride starts with the same cast and event order.
const Crowds = (() => {
  const population = { initial: 60, normalLimit: 68, eventLimit: 92, group: 4, eventGroup: 16 }
  const events = {
    class: 'Class just ended',
    tour: 'Admit Weekend',
    finals: 'Finals Week',
    theft: 'Bike theft',
    fountain: 'Fountain hopping',
    big: 'Big Game',
  }
  function init(g) {
    g.event = null
    g.nextEvent = rand(20, 40)
    g.crowd = { packAt: 0.6, trafficAt: 0, events: [], last: null, confettiAt: 0 }
  }

  // spawn() also recycles launched actors with Object.assign. Always clear
  // group membership and role-specific state, even for ordinary cyclists.
  function person(b) {
    b.group = null
    b.lane = null
    b.role = b.bike
      ? b.angry || random() < 0.5
        ? 'rider'
        : 'freshman'
      : pick(['cs', 'founder', 'premed', 'professor', 'duck'])
    if (b.role === 'cs') b.phone = true
    if (b.role === 'premed' || b.role === 'professor') b.phone = false
    return b
  }

  // Jane Stanford Way crosses the south end of the Oval. The narrower
  // paved path runs from Palm Drive through the Quad's north arch.
  const jane = { along: 'x', across: 'y', start: -96, end: 96, center: -173.5 }
  const arch = { along: 'y', across: 'x', start: -185, end: -30, center: 0 }
  const onApproach = (p) =>
    (Math.abs(p.x) < 30 && p.y < -12) || (Math.abs(p.x) < 112 && Math.abs(p.y - jane.center) < 21)

  // Assign existing cyclists to the roads. Only move distant or off-camera
  // riders once the ride is underway. Keep passing gaps between bikes.
  function routeBikes(g, initial = false) {
    const p = g.player
    if (g.track || Math.abs(p.x) > 130 || p.y > -10 || p.y < -250) return
    const riders = g.people.filter((b) => b.bike && b.air <= 0 && !b.angry)
    const active = riders.filter((b) => b.lane)
    const crossTraffic = Math.abs(p.y - jane.center) < 40 || Math.abs(p.x) > 40
    const primary = crossTraffic ? jane : arch
    for (const b of riders) {
      if (active.length >= 11) break
      if (b.lane || b.waitForRider || b.signal || b.cool > 2.5) continue
      const dx = b.x - p.x,
        dy = b.y - p.y
      if (!initial && Math.hypot(dx, dy) < 86 && dx * Math.cos(g.view) + dy * Math.sin(g.view) > -18)
        continue
      const mainCount = active.filter((r) => r.lane.road === primary).length
      const road = mainCount < 8 ? primary : primary === jane ? arch : jane
      const { along, start, end, center } = road
      const low = Math.max(start, p[along] - 96),
        high = Math.min(end, p[along] + 96)
      if (low >= high) continue
      const sameRoad = active.filter((r) => r.lane.road === road)
      const dir = sameRoad.reduce((sum, r) => sum + r.lane.dir, 0) > 0 ? -1 : 1
      const target = center + dir * (road === jane ? rand(2, 2.45) : -rand(0.7, 1.35))
      for (let i = 0; i < 24; i++) {
        const pos = rand(low, high)
        const x = road === jane ? pos : target,
          y = road === jane ? target : pos
        const distance = Math.hypot(x - p.x, y - p.y)
        if (distance < (initial ? 10 : 47) || distance > 100 || !Campus.valid(x, y, 0.65)) continue
        if (sameRoad.some((r) => Math.abs(r[along] - pos) < (r.lane.dir === dir ? 9 : 3))) continue
        if (g.people.some((r) => r !== b && (r.x - x) ** 2 + (r.y - y) ** 2 < 2.25)) continue
        const angle = road === jane ? (dir > 0 ? 0 : Math.PI) : (dir * Math.PI) / 2
        Object.assign(b, {
          x,
          y,
          angle,
          lane: { road, dir, target },
          route: null,
          wait: 0,
          scared: 0,
          close: false,
        })
        active.push(b)
        break
      }
    }
  }

  function hit(g, b) {
    if (b.group && !b.group.disrupted) {
      b.group.disrupted = true
      g.stats.tours++
    }
    if (b.role === 'professor') {
      for (let i = 0; i < 10; i++) effect(b.x, b.y, 'paper', rand(-4, 4), rand(-4, 4), rand(0.8, 1.6))
    }
  }

  function move(g, b, speed, d, dt) {
    const event = g.event?.type
    if (b.role === 'thief') {
      if (event === 'theft') return 22
      b.role = 'rider'
      b.angry = false
      b.id = 4
    }
    if (b.lane) {
      const { road, dir, target } = b.lane
      const pos = b[road.along]
      if (pos < road.start || pos > road.end) b.lane = null
      else {
        // Give a dodge priority, then ease back to the right side of the road.
        if (!b.signal && b.scared <= 0 && b.route == null) {
          const correction = target - b[road.across]
          const heading =
            road === jane ? Math.atan2(correction, dir * 5) : Math.atan2(dir * 5, correction)
          b.angle += clamp(diff(heading, b.angle), -dt * 4, dt * 4)
        }
        return speed
      }
    }
    if (b.angry || b.wait > 0 || b.scared > 0 || d > 70 || b.cool > 2.5) return speed
    if (b.role === 'founder' && d < 17 && !b.signal) {
      const pitch = Math.atan2(g.player.y - b.y, g.player.x - b.x)
      b.angle += clamp(diff(pitch, b.angle), -dt * 4, dt * 4)
      speed = 4.75
    }
    // Once someone has signaled, stick to that path through the crossing.
    if (!b.signal && b.role === 'freshman') b.angle += Math.sin(4.1 * g.elapsed + b.id) * 2.15 * dt
    if (g.power?.type === 'dead' && !b.signal) {
      const awake = Math.sin(g.elapsed * 4 + b.id * 3 + b.step * 0.19)
      b.angle += b.spin * dt * 3.8 * awake
      return speed * (awake > 0.15 ? 2.5 : 0.2)
    }
    if (!b.bike && event === 'finals') return Math.max(5, speed * 2.8)
    return speed
  }

  // Prefer open space in front. If the rider's pointed straight at a
  // colonnade, put the next bunch along an exit instead of inside a wall.
  function direction(p, distance) {
    for (const turn of [0, 0.32, -0.32, 0.78, -0.78, 1.47, -1.47, Math.PI]) {
      const angle = p.angle + turn,
        u = Math.cos(angle),
        v = Math.sin(angle)
      if (!Campus.valid(p.x + distance * u, p.y + distance * v, 0.9)) continue
      let clear = true
      for (let i = 2; i < distance; i += 2) {
        if (Campus.blocked(p.x + i * u, p.y + i * v, 0.4, true)) {
          clear = false
          break
        }
      }
      if (clear) return angle
    }
  }

  // Bring in waves with about 1.5 seconds of lead time at full boost.
  // Reuse distant walkers to keep the cost of a lecture dismissal bounded.
  function pack(g, role, count, distance = clamp(22 + g.player.speed * 0.76, 28, 45)) {
    const p = g.player
    const angle = direction(p, distance)
    if (angle === undefined) return
    const u = Math.cos(angle),
      v = Math.sin(angle)
    const group = role === 'tour' ? { disrupted: false } : null
    const shift = rand(-1.35, 1.35)
    const candidates = g.people.filter((b) => {
      if (b.bike || b.air > 0 || b.waitForRider || b.cool > 2.5) return false
      const x = b.x - p.x,
        y = b.y - p.y
      return x * x + y * y > 60 * 60 || x * u + y * v < -16
    })
    const scattered = !role && count === population.group
    const cols = count === population.eventGroup ? 4 : 3
    for (let i = 0; i < count; i++) {
      const ahead = distance + (scattered ? i * 2.6 : Math.floor(i / cols) * 2.1) + rand(-0.4, 0.4)
      const side = scattered
        ? rand(-3.5, 3.5)
        : shift + ((i % cols) - (cols - 1) / 2) * 1.52 + rand(-0.22, 0.22)
      const x = p.x + ahead * u - side * v,
        y = p.y + ahead * v + side * u
      if (!Campus.valid(x, y, 0.62) || g.people.some((b) => (b.x - x) ** 2 + (b.y - y) ** 2 < 1.2))
        continue
      let b = candidates.pop()
      if (!b) {
        if (
          g.people.length >=
          (count === population.eventGroup ? population.eventLimit : population.normalLimit)
        )
          return
        b = spawn(false)
        g.people.push(b)
      } else person(b)
      Object.assign(b, {
        x,
        y,
        angle: angle + Math.PI + (scattered ? rand(-0.45, 0.45) : 0),
        step: rand(0, 5),
        role: role || b.role,
        group,
        phone: !!group || (!role && b.role === 'cs'),
        speed: group ? 1.1 : rand(1.5, 2.75),
        cool: 0,
        turn: 6,
        signal: 0,
        scared: 0,
        wait: 0,
        dive: 0,
        close: false,
        route: null,
      })
    }
  }

  function begin(g) {
    const c = g.crowd
    if (!c.events.length) c.events = Object.keys(events)
    const type = pick(c.events.filter((t) => t !== c.last))
    c.events.splice(c.events.indexOf(type), 1)
    c.last = type
    c.packAt = g.elapsed
    g.event = { type, name: events[type], until: g.elapsed + 12 }
    g.nextEvent = g.elapsed + rand(20, 40)
    if (type === 'theft') {
      const b = g.people.find(
        (b) => b.bike && b.air <= 0 && Math.hypot(b.x - g.player.x, b.y - g.player.y) > 16,
      )
      const thief = spawn(true, true)
      thief.role = 'thief'
      thief.angle = Math.atan2(g.player.y - thief.y, g.player.x - thief.x)
      if (b) Object.assign(b, thief)
      else if (g.people.length < population.eventLimit) g.people.push(thief)
    }
  }

  function tick(g) {
    if (g.track) return
    const c = g.crowd
    if (g.elapsed >= c.trafficAt) {
      routeBikes(g)
      c.trafficAt = g.elapsed + 0.4
    }
    if (c.rider !== g.player) {
      c.rider = g.player
      // The Huang lawn ends short of the usual boosted spawn distance.
      const huang = Campus.landmarks[3]
      if (Math.hypot(huang.x - g.player.x, huang.y - g.player.y) < 2) pack(g, null, population.group, 17)
    }
    if (g.event && g.elapsed >= g.event.until) g.event = null
    if (g.elapsed >= g.nextEvent) begin(g)
    const type = g.event?.type
    if (type === 'big' && g.elapsed >= c.confettiAt) {
      c.confettiAt = g.elapsed + 0.15
      const p = g.player
      for (let i = 0; i < 4; i++)
        effect(
          p.x + Math.cos(p.angle) * 8 + rand(-5, 5),
          p.y + Math.sin(p.angle) * 8 + rand(-5, 5),
          'spark',
          rand(-3, 3),
          rand(-3, 3),
          0.85,
          '',
          i % 2 ? '#fb173e' : 'white',
        )
    }
    if (g.elapsed < c.packAt || (!type && g.player.speed < 4)) return
    const road = onApproach(g.player)
    if (type === 'tour') {
      pack(g, 'tour', road ? 3 : 7)
      c.packAt = g.elapsed + (road ? 6 : 2.8)
    } else if (type === 'class' || type === 'big') {
      pack(g, type === 'big' ? 'fan' : null, road ? 5 : population.eventGroup)
      c.packAt = g.elapsed + 0.9
    } else {
      // Let a crowd clear naturally without deleting anyone close enough
      // to notice or replacing the active array during the tutorial.
      for (let i = g.people.length - 1; i >= population.normalLimit; i--) {
        const b = g.people[i]
        if (!b.bike && b.air <= 0 && Math.hypot(b.x - g.player.x, b.y - g.player.y) > 65)
          g.people.splice(i, 1)
      }
      if (!road) {
        const tour =
          random() < 0.25 &&
          !g.people.some(
            (b) => b.group && b.air <= 0 && Math.hypot(b.x - g.player.x, b.y - g.player.y) < 50,
          )
        pack(g, tour ? 'tour' : null, population.group)
      }
      c.packAt = g.elapsed + rand(1.2, 1.8)
    }
  }

  return { population, init, tick, routeBikes, person, move, hit }
})()
