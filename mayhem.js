'use strict'

// Ride-wide rewards. All frames use the same handling, including the unicycle.
const Mayhem = (() => {
  let chosen = 0,
    earned = 1
  try {
    chosen = Number(localStorage.getItem('quad.bike')) || 0
    earned |= Number(localStorage.getItem('quad.garage'))
  } catch {}
  function bikes() {
    return [
      ['Rusty frosh bike', ''],
      ['$14,000 road bike', 'Score 3,000 in one ride'],
      ['Group project', 'Land a 10× combo'],
      ['Unicycle', 'Land 3 flips in one ride'],
    ].map(([name, description], i) => ({ name, description, unlocked: !!(earned & (1 << i)) }))
  }
  function equipped() {
    return bikes()[chosen]?.unlocked ? chosen : 0
  }
  function equip(index) {
    if (!bikes()[index]?.unlocked) return
    chosen = index
    if (game) game.player.skin = index
    try {
      localStorage.setItem('quad.bike', index)
    } catch {}
  }
  function init(g) {
    g.stats = { bikers: 0, tours: 0, buses: 0, racks: 0, tricks: 0, flips: 0 }
    g.bus = null
    g.slam = g.slow = g.nextFire = g.meltdown = 0
  }
  function say(g, text, priority = 1) {
    if (g.notice?.until > g.elapsed && g.notice.priority > priority) return
    g.notice = { text, priority, until: g.elapsed + (priority > 2 ? 2.35 : 1.8) }
  }
  function award(g, points, text, priority = 3) {
    g.stats.tricks++
    g.score += points
    if (g.chain > 0) g.chain = Math.min(CHAIN, g.chain + 0.65)
    say(g, text + '  +' + points, 2)
    Replay.mark(g, priority, text)
    tone(580, 920, 0.14, 0.1, 'triangle')
  }
  const rewards = {
    5: 'Hot tires. RIP, bike lane.',
    10: 'Monster wheels. Mind the frosh.',
    15: 'Slow motion. For the honor board.',
    20: 'The cycling team wants a word.',
    30: 'Marguerite • Next stop, you.',
    50: 'CAMPUS MELTDOWN • Classes canceled!',
  }
  function hit(g, b, drift) {
    if (b.bike) g.stats.bikers++
    const n = g.combo
    const caption = rewards[n] || (drift ? 'Drift hit!' : n + '× combo')
    Replay.mark(g, n + (drift ? 2 : 0) + (rewards[n] ? 4 : 0), caption)
    if (!g.track && n >= 15 && g.slam <= 0 && (n % 5 === 0 || b.bike)) {
      g.slam = 1
      g.slow = 0.21
      tone(175, 39, 0.38, 0.22, 'triangle')
    }
    g.player.giant = n >= 10
    if (!rewards[n] || g.track) return
    say(g, caption, 4)
    tone(390, 740, 0.15, 0.14, 'triangle', 0.08)
    tone(620, 1040, 0.21, 0.17, 'triangle', 0.18)
    if (n === 20 || n === 50) Crowds.swarm(g)
    if (n === 30) shuttle(g)
    if (n === 50) {
      g.meltdown = g.elapsed + 10
      g.heat = 100
      if (!g.bus) shuttle(g)
    }
  }
  // Enter head-on through a clear lane. A swerve buys enough time for
  // the shuttle to turn around and give chase. Stop at walls.
  function shuttle(g) {
    const p = g.player
    for (const a of [0, 0.45, -0.45, 1.5, -1.5, Math.PI]) {
      const angle = p.angle + a,
        u = Math.cos(angle),
        v = Math.sin(angle)
      let d = 2
      while (d < 39 && Campus.valid(p.x + d * u, p.y + d * v, 1.4)) d += 2
      if (d < 17) continue
      g.bus = {
        x: p.x + u * (d - 5),
        y: p.y + v * (d - 5),
        angle: angle + Math.PI,
        until: g.elapsed + 10,
        grace: g.elapsed + 0.9,
      }
      break
    }
    if (!g.bus) {
      const [x, y] = Campus.clearSpot(p.x - 16 * Math.cos(p.angle), p.y - 16 * Math.sin(p.angle))
      g.bus = { x, y, angle: p.angle, until: g.elapsed + 10, grace: g.elapsed + 1.5 }
    }
    for (const f of [121, 161]) tone(f, f * 0.94, 0.5, 0.1, 'sawtooth')
  }
  function chase(g, dt) {
    const bus = g.bus,
      p = g.player
    const dx = p.x - bus.x,
      dy = p.y - bus.y,
      d = Math.hypot(dx, dy)
    const turn = diff(Math.atan2(dy, dx), bus.angle)
    bus.angle += clamp(turn, -dt * 2.9, dt * 2.9)
    const u = Math.cos(bus.angle),
      v = Math.sin(bus.angle)
    const speed = Math.abs(turn) > 1 ? 6 : Math.min(25, 12 + d * 0.6)
    const x = bus.x + u * speed * dt,
      y = bus.y + v * speed * dt
    if (Campus.valid(x, y, 1.15)) {
      bus.x = x
      bus.y = y
    } else bus.angle += dt * 5
    if (g.elapsed >= bus.until || d > 85) {
      g.bus = null
      g.stats.buses++
      g.score += 3000
      say(g, 'Missed the Marguerite!  +3000', 4)
      Replay.mark(g, 36, 'Missed the Marguerite!')
      bell()
    } else if (
      g.elapsed > bus.grace &&
      Math.abs(dx * u + dy * v) < 4.4 &&
      Math.abs(dx * v - dy * u) < 1.65 &&
      p.lift < 2.8
    ) {
      g.bus = null
      p.vx = u * 19
      p.vy = v * 19
      p.stun = 0.33
      g.slam = 1
      g.shake = 10
      g.chain = g.combo = 0
      say(g, 'You are now public transit.', 4)
      Replay.mark(g, 37, 'You are now public transit.')
      bonk()
    }
  }
  function tick(g, dt) {
    const p = g.player
    g.slam = Math.max(0, g.slam - dt * 3.3)
    g.slow = Math.max(0, g.slow - dt)
    p.giant = g.combo >= 10
    if (g.bus) chase(g, dt)
    if (g.combo >= 5 && !p.lift && g.nextFire <= g.elapsed) {
      g.nextFire = g.elapsed + 0.034
      const x = p.x - Math.cos(p.angle) * 0.8,
        y = p.y - Math.sin(p.angle) * 0.8
      effect(x, y, 'fire', -p.vx * 0.16, -p.vy * 0.16, 0.31)
    }
    if (g.meltdown > g.elapsed) {
      // A rolling blast wave sends loose papers and the crowd flying.
      const r = 4 + Math.sin(g.elapsed * 6) * 1.5
      for (const b of g.people) {
        const d = Math.hypot(b.x - p.x, b.y - p.y)
        if (b.air > 0 || d > r || d < 0.1 || p.speed < 3.6) continue
        hitWave(g, b, d)
      }
      if (Math.floor(100 * g.elapsed) % 6 === 0) effect(p.x, p.y, 'paper', rand(-8, 8), rand(-8, 8), 1.3)
    }
    if (g.score >= 3000) unlockBike(g, 1)
    if (g.maxCombo >= 10) unlockBike(g, 2)
    if (g.stats.flips >= 3) unlockBike(g, 3)
    if (g.reward && !g.coach && (!g.notice || g.notice.until <= g.elapsed)) {
      say(g, g.reward, 3)
      g.reward = ''
    }
  }
  function hitWave(g, b, d) {
    const p = g.player
    b.air = 1
    b.vx = ((b.x - p.x) * 16) / d
    b.vy = ((b.y - p.y) * 16) / d
    g.score += 500
    g.hits++
    if (b.bike) g.stats.bikers++
    g.chain = CHAIN
    g.maxCombo = Math.max(g.maxCombo, ++g.combo)
    Crowds.hit(g, b)
    effect(b.x, b.y, 'spark', 0, 1, 0.35, '', '#ff3227')
    tone(250, 65, 0.13, 0.1, 'triangle')
  }
  function unlockBike(g, i) {
    if (earned & (1 << i)) return
    earned |= 1 << i
    g.reward = 'Unlocked • ' + bikes()[i].name
    try {
      localStorage.setItem('quad.garage', earned)
    } catch {}
  }
  // A single short caption replaces stacked event banners, NPC bubbles and timers.
  function overlay(g) {
    const n = g.notice
    if (!n || n.until <= g.elapsed || g.coach) return
    ctx.save()
    const k = Math.min(1, (n.until - g.elapsed) * 4)
    const size = clamp(W * 0.022, 16, 23)
    ctx.font = 'bold ' + size + 'px system-ui'
    const width = Math.min(ctx.measureText(n.text).width + 32, W * (touch && W > H ? 0.39 : 0.83))
    const h = size + 18
    ctx.globalAlpha = k
    ctx.translate(W / 2, H * (touch ? (W > H ? 0.905 : 0.355) : 0.918) + 10 * (1 - k))
    ctx.fillStyle = '#11132eec'
    ctx.beginPath()
    ctx.roundRect(-width / 2, -h / 2, width, h, 10)
    ctx.fill()
    ctx.fillStyle = n.priority >= 3 ? gold : '#fff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(n.text, 0, -1, width - 24)
    ctx.restore()
  }
  return { bikes, equipped, equip, init, say, award, hit, tick, overlay }
})()
