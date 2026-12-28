'use strict'

// Campus traffic belongs to the simulation. No wall timers or render-time
// randomness, so a daily ride starts with the same cast and event order.
const Crowds = (() => {
  const dialogue = {
    cs: ["I DIDN'T COMMIT!", 'That was my last late day.', 'My code worked before this.'],
    founder: ['Can I pitch you?', 'We’re pivoting to air travel.', 'That’s a $4M pre-seed idea.'],
    tour: ['Is this Harvard?', 'Is that included in tuition?', 'Do you take the Common App?'],
    premed: ['MY GPA!', 'Does this count as clinical?', 'I need those volunteering hours!'],
    freshman: ['WHERE’S 420?', 'My RA said this was a shortcut.', 'Which way is West Campus?'],
    professor: ['See me after class.', 'That WILL be on the midterm.', 'There goes the curve.'],
    duck: ['I’m doing great!', 'No stress! None! Zero!', 'Just a light 22 units.'],
    fan: ['BEAT CAL!', 'The band is on the field!', 'Protect the Axe!'],
    thief: ['Who locks a bike in motion?', 'I thought it was abandoned!'],
    rider: ['On your lefffft!', 'That’s my third bike this week.', 'I had the right of way!'],
  }
  const events = {
    class: 'Class just ended. All of CS 106A.',
    tour: 'Admit Weekend! Parents everywhere.',
    finals: 'Finals week. Everyone’s late.',
    theft: 'Bike theft! Outrun the thief.',
    fountain: 'Fountain hopping! Hit the water.',
    big: 'Big Game! Beat Cal!',
  }
  function init(g) {
    g.event = null
    g.nextEvent = rand(20, 40)
    g.crowd = { packAt: 0.6, sayAt: 0, events: [], last: null, confettiAt: 0 }
  }

  // spawn() also recycles launched actors with Object.assign. Always clear
  // group membership and role-specific state, even for ordinary cyclists.
  function person(b) {
    b.group = null
    b.role = b.bike
      ? b.angry || random() < 0.5
        ? 'rider'
        : 'freshman'
      : pick(['cs', 'founder', 'premed', 'professor', 'duck'])
    if (b.role === 'cs') b.phone = true
    if (b.role === 'premed' || b.role === 'professor') b.phone = false
    return b
  }

  function speak(g, role) {
    if (!dialogue[role] || g.elapsed < g.crowd.sayAt) return
    g.crowd.sayAt = g.elapsed + rand(2.7, 4.5)
    Mayhem.say(g, '“' + pick(dialogue[role]) + '”', 1)
  }
  function hit(g, b) {
    if (b.group && !b.group.disrupted) {
      b.group.disrupted = true
      g.stats.tours++
    }
    if (b.role === 'professor') {
      for (let i = 0; i < 10; i++) effect(b.x, b.y, 'paper', rand(-4, 4), rand(-4, 4), rand(0.8, 1.6))
    }
    speak(g, b.role)
  }

  function move(g, b, speed, d, dt) {
    const event = g.event?.type
    if (b.role === 'thief') {
      if (event === 'theft') return 22
      b.role = 'rider'
      b.angry = false
      b.id = 4
    }
    if (b.angry || b.wait > 0 || b.scared > 0 || d > 70 || b.cool > 2.5) return speed
    if (b.role === 'founder' && d < 17 && !b.signal) {
      const pitch = Math.atan2(g.player.y - b.y, g.player.x - b.x)
      b.angle += clamp(diff(pitch, b.angle), -dt * 4, dt * 4)
      speed = 4.75
      if (d < 6) speak(g, 'founder')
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
    const cols = count > 12 ? 5 : 3
    for (let i = 0; i < count; i++) {
      const ahead = distance + Math.floor(i / cols) * 2.1 + rand(-0.4, 0.4)
      const side = shift + ((i % cols) - (cols - 1) / 2) * 1.52 + rand(-0.22, 0.22)
      const x = p.x + ahead * u - side * v,
        y = p.y + ahead * v + side * u
      if (!Campus.valid(x, y, 0.62) || g.people.some((b) => (b.x - x) ** 2 + (b.y - y) ** 2 < 1.2))
        continue
      let b = candidates.pop()
      if (!b) {
        if (g.people.length >= (count > 12 ? 112 : 80)) return
        b = spawn(false)
        g.people.push(b)
      } else person(b)
      Object.assign(b, {
        x,
        y,
        angle: angle + Math.PI,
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

  function swarm(g, count = 9) {
    for (let i = 0; i < count; i++) {
      const b = g.people.find(
        (b) => b.bike && !b.angry && b.air <= 0 && Math.hypot(b.x - g.player.x, b.y - g.player.y) > 20,
      )
      if (!b) break
      Object.assign(b, spawn(true, true))
      b.angle = Math.atan2(g.player.y - b.y, g.player.x - b.x)
    }
  }
  function begin(g) {
    const c = g.crowd
    if (!c.events.length) c.events = Object.keys(events)
    const type = pick(c.events.filter((t) => t !== c.last))
    c.events.splice(c.events.indexOf(type), 1)
    c.last = type
    c.packAt = g.elapsed
    g.event = { type, until: g.elapsed + 12 }
    g.nextEvent = g.elapsed + rand(20, 40)
    Mayhem.say(g, events[type], 3)
    if (type === 'theft') {
      const b = g.people.find(
        (b) => b.bike && b.air <= 0 && Math.hypot(b.x - g.player.x, b.y - g.player.y) > 16,
      )
      const thief = spawn(true, true)
      thief.role = 'thief'
      thief.angle = Math.atan2(g.player.y - thief.y, g.player.x - thief.x)
      if (b) Object.assign(b, thief)
      else if (g.people.length < 112) g.people.push(thief)
    }
    bell()
  }

  function tick(g) {
    if (g.track) return
    const c = g.crowd
    if (c.rider !== g.player) {
      c.rider = g.player
      // The Huang lawn ends short of the usual boosted spawn distance.
      const huang = Campus.landmarks[3]
      if (Math.hypot(huang.x - g.player.x, huang.y - g.player.y) < 2) pack(g, 'tour', 6, 17)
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
    if (type === 'class' || type === 'big' || type === 'tour') {
      pack(g, type === 'big' ? 'fan' : type === 'tour' ? 'tour' : null, 20)
      c.packAt = g.elapsed + 0.9
    } else {
      // Let a crowd clear naturally without deleting anyone close enough
      // to notice or replacing the active array during the tutorial.
      for (let i = g.people.length - 1; i >= 80; i--) {
        const b = g.people[i]
        if (!b.bike && b.air <= 0 && Math.hypot(b.x - g.player.x, b.y - g.player.y) > 65)
          g.people.splice(i, 1)
      }
      pack(g, random() < 0.55 ? 'tour' : null, 6)
      c.packAt = g.elapsed + rand(1.2, 1.8)
    }
  }

  return { init, tick, person, move, hit, swarm }
})()
