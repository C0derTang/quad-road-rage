'use strict'
const $ = (id) => document.getElementById(id)
const canvas = $('game'),
  ctx = canvas.getContext('2d', { alpha: false })
const keys = new Set()
const TAU = Math.PI * 2,
  ROUND = 75,
  CHAIN = 3
const clamp = (n, l, h) => Math.max(l, Math.min(h, n))
const rand = (a, b) => a + Math.random() * (b - a)
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const approach = (a, b, k) => a + (b - a) * k
const diff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
const digits = (n) => String(n).padStart(6, '0')
const ink = '#14132e',
  gold = '#ffdf31'
let state = 'title',
  audio,
  master,
  muted = false,
  best = 0,
  game
let W,
  H,
  scale,
  stickX = 0,
  stickY = 0
try {
  best = Number(localStorage.getItem('quad.best')) || 0
  muted = localStorage.getItem('quad.muted') === 'true'
} catch {}
$('record').textContent = digits(best)
$('stars').innerHTML = '<i></i>'.repeat(5)

// All effects are short pitch envelopes synthesized in the browser.
function unlock() {
  if (!window.AudioContext || muted) return
  if (!audio) {
    audio = new AudioContext()
    master = audio.createGain()
    master.gain.value = 0.55
    master.connect(audio.destination)
  }
  if (audio.state === 'suspended') audio.resume()
}
function tone(from, to, duration, vol, type = 'sine', delay = 0) {
  if (muted || !audio) return
  const t = audio.currentTime + delay,
    osc = audio.createOscillator(),
    gain = audio.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, t)
  osc.frequency.exponentialRampToValueAtTime(to, t + duration)
  gain.gain.setValueAtTime(0.001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration)
  osc.connect(gain)
  gain.connect(master)
  osc.start(t)
  osc.stop(t + duration)
}
function bell() {
  tone(1410, 1370, 0.28, 0.15)
  tone(2050, 1990, 0.18, 0.06)
  tone(1610, 1550, 0.23, 0.1, 'sine', 0.1)
}
function bonk() {
  tone(190, 46, 0.17, 0.6, 'triangle')
  tone(rand(450, 630), 100, 0.135, 0.45)
  tone(340 + Math.min(12, game.combo) * 60, 1030, 0.18, 0.16, 'square', 0.045)
}
function soundIcon() {
  $('sound')
    .querySelector('use')
    .setAttribute('href', muted ? '#silent' : '#volume')
  $('sound').title = (muted ? 'Unmute' : 'Mute') + ' (M)'
  $('sound').setAttribute('aria-label', muted ? 'Unmute' : 'Mute')
}
function toggleSound() {
  muted = !muted
  if (master) master.gain.value = muted ? 0 : 0.55
  try {
    localStorage.setItem('quad.muted', muted)
  } catch {}
  soundIcon()
  if (!muted) {
    unlock()
    bell()
  }
}
soundIcon()

function resize() {
  // Render at game resolution instead of display pixel density.
  scale = clamp(Math.min(innerWidth / 1020, innerHeight / 625), 0.65, 2.4)
  W = canvas.width = Math.round(innerWidth / scale)
  H = canvas.height = Math.round(innerHeight / scale)
  ctx.imageSmoothingEnabled = false
  if (game) {
    camera(1)
    render()
  }
}
function changeState(next) {
  state = document.body.dataset.state = next
  keys.clear()
  stickX = stickY = 0
  $('pad').firstElementChild.style.transform = ''
  if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur()
}
function start() {
  last = performance.now()
  unlock()
  Campus.init()
  const player = {
    x: 1100,
    y: 393,
    vx: 0,
    vy: 0,
    angle: 0,
    step: 0,
    id: 0,
    bike: true,
    boost: 1,
    stun: 0,
    speed: 0,
  }
  game = {
    player,
    people: [],
    effects: [],
    marks: [],
    score: 0,
    hits: 0,
    near: 0,
    combo: 0,
    maxCombo: 0,
    chain: 0,
    heat: 0,
    level: 0,
    time: ROUND,
    elapsed: 0,
    shake: 0,
    freeze: 0,
    bell: 0,
    camX: 1100,
    camY: 393,
    skid: 0,
    spawn: 0,
  }
  for (let i = 0; i < 92; i++) game.people.push(spawn(i % 4 === 0))
  // A clear first line through the plaza.
  for (let s of [-1, 1])
    for (let i = 1; i <= 3; i++) {
      let b = game.people[(s === 1 ? 0 : 3) + i]
      b.x = 1100 + s * i * 121
      b.y = 393 + rand(-9, 9)
      b.angle = s > 0 ? Math.PI : 0
      b.phone = !b.bike
      b.cool = 1
    }
  changeState('play')
  camera(1)
  hud()
  render()
  bell()
}
function pause() {
  if (state !== 'play') return
  $('heading').textContent = 'Paused'
  $('again').textContent = 'Resume'
  changeState('paused')
}
function resume() {
  unlock()
  changeState('play')
}
function finish() {
  const g = game,
    record = g.score > best
  if (record) {
    best = g.score
    try {
      localStorage.setItem('quad.best', best)
    } catch {}
  }
  $('record').textContent = digits(best)
  $('heading').textContent = "Time's up!"
  $('verdict').textContent = record ? 'New best!' : 'Score'
  $('total').textContent = digits(g.score)
  $('endHits').textContent = g.hits
  $('endCombo').textContent = g.maxCombo + '×'
  $('endNear').textContent = g.near
  $('again').textContent = 'Ride again'
  tone(830, 180, 0.5, 0.3, 'triangle')
  changeState('over')
}
function camera(k) {
  const g = game,
    p = g.player
  const target = (x, v, size, limit) =>
    size > limit ? limit / 2 : clamp(x + v * 0.24, size / 2, limit - size / 2)
  g.camX = approach(g.camX, target(p.x, p.vx, W, Campus.w), k)
  g.camY = approach(g.camY, target(p.y - 47, p.vy, H, Campus.h), k)
}
function spawn(bike, angry = false) {
  const p = game.player
  let x, y, angle
  for (let i = 0; i < 50; i++) {
    const [u, v, a, d] = pick(Campus.paths)
    angle = Math.atan2(d - v, a - u) + (Math.random() < 0.5 ? Math.PI : 0)
    x = approach(u, a, Math.random()) + rand(-39, 39)
    y = approach(v, d, Math.random()) + rand(-37, 37)
    const dist = Math.hypot(x - p.x, y - p.y)
    if (
      dist > (angry ? 300 : 110) &&
      (!angry || dist < 530) &&
      game.people.every((b) => Math.abs(x - b.x) > 43 || Math.abs(y - b.y) > 36)
    )
      break
  }
  const phone = !bike && Math.random() < 0.33
  return {
    x,
    y,
    angle,
    bike,
    angry,
    phone,
    id: angry ? 8 : 1 + Math.floor(rand(0, 7)),
    speed: bike ? rand(76, 124) : phone ? rand(15, 26) : rand(27, 46),
    step: rand(0, 4),
    cool: rand(0, 0.6),
    route: null,
    air: 0,
    spin: pick([-1, 1]),
    dive: 0,
    scared: 0,
    close: false,
    turn: rand(1, 5),
  }
}
// Resolve a moving body against scenery in ellipse-local coordinates.
function obstacles(b, r) {
  let bumped = false
  for (const o of Campus.blocks) {
    const rx = o.rx + r,
      ry = o.ry + r,
      dx = b.x - o.x,
      dy = b.y - o.y
    if (Math.abs(dx) >= rx || Math.abs(dy) >= ry) continue
    const d = Math.hypot(dx / rx, dy / ry)
    if (d >= 1) continue
    const nx = dx / (rx * rx),
      ny = dy / (ry * ry),
      len = Math.hypot(nx, ny) || 1
    b.x = o.x + (d ? dx / d : rx)
    b.y = o.y + (d ? dy / d : 0)
    if (b === game.player) {
      const v = (b.vx * nx + b.vy * ny) / len
      if (v < 0) {
        b.vx -= (1.43 * v * nx) / len
        b.vy -= (1.43 * v * ny) / len
        if (v < -190) {
          game.shake = 4
          tone(125, 45, 0.12, 0.25)
        }
      }
    }
    bumped = true
  }
  const x = clamp(b.x, r + 12, Campus.w - r - 12),
    y = clamp(b.y, Campus.top + r + 9, Campus.h - r - 15)
  if (x !== b.x || y !== b.y) {
    if (b === game.player) {
      if (x !== b.x) b.vx *= -0.52
      if (y !== b.y) b.vy *= -0.52
    }
    b.x = x
    b.y = y
    bumped = true
  }
  return bumped
}
function drive(dt) {
  const g = game,
    p = g.player
  let x =
    Number(keys.has('KeyD') || keys.has('ArrowRight')) -
    Number(keys.has('KeyA') || keys.has('ArrowLeft')) +
    stickX
  let y =
    Number(keys.has('KeyS') || keys.has('ArrowDown')) -
    Number(keys.has('KeyW') || keys.has('ArrowUp')) +
    stickY
  const moving = Math.hypot(x, y) > 0.12,
    brake = keys.has('Space')
  const boostHeld = keys.has('ShiftLeft') || keys.has('ShiftRight')
  if (!boostHeld || p.boost > 0.32) p.empty = false
  const boost = boostHeld && !p.empty && p.boost > 0 && !brake && p.stun <= 0
  if (boost && !p.boosting) tone(90, 540, 0.44, 0.23, 'sawtooth')
  p.boosting = boost
  p.boost = clamp(p.boost + dt * (boost ? -0.59 : 0.225), 0, 1)
  if (!p.boost) p.empty = true
  p.stun -= dt
  const delta = moving ? diff(Math.atan2(y, x), p.angle) : 0
  const turn = dt * (brake ? 14 : boost ? 7 : 10)
  p.angle += p.speed < 32 ? delta : clamp(delta, -turn, turn)
  const u = Math.cos(p.angle),
    v = Math.sin(p.angle)
  const target = boost ? 550 : moving ? (brake ? 125 : 305) : 0
  const grip = p.stun > 0 ? 0.8 : brake ? 1.65 : moving || boost ? 6.4 : 3.5
  const k = 1 - Math.exp(-grip * dt)
  p.vx = approach(p.vx, target * u, k)
  p.vy = approach(p.vy, target * v, k)
  p.x += p.vx * dt
  p.y += p.vy * dt
  obstacles(p, 15)
  p.speed = Math.hypot(p.vx, p.vy)
  p.step += p.speed * dt * 0.048
  const skid = (brake && p.speed > 55) || Math.abs(p.vx * v - p.vy * u) > 150
  g.skid -= dt
  const bx = p.x - u * 21,
    by = p.y - v * 19
  if (skid) {
    if (p.trail) g.marks.push({ x: p.trail.x, y: p.trail.y, bx, by, t: 3 })
    p.trail = { x: bx, y: by }
    if (g.skid <= 0) {
      tone(rand(610, 840), 260, 0.13, 0.047, 'triangle')
      g.skid = 0.09
    }
  } else p.trail = null
  if (boost || skid)
    effect(bx, by, boost ? 'jet' : 'dust', -u * 75 + rand(-45, 45), -v * 75 + rand(-45, 45), 0.29)
}
function effect(x, y, type, vx, vy, life, text = '', color = gold) {
  game.effects.push({ x, y, type, vx, vy, t: life, life, text, color, spin: rand(-9, 9) })
}
function hit(b, dx, dy) {
  const g = game,
    p = g.player
  g.hits++
  g.combo++
  g.maxCombo = Math.max(g.maxCombo, g.combo)
  g.chain = CHAIN
  const points = (b.angry ? 300 : b.bike ? 200 : 100) * g.combo
  g.score += points
  g.heat = Math.min(100, g.heat + (b.bike ? 11 : 8))
  g.shake = 9
  g.freeze = 0.052
  bonk()
  b.air = 1
  b.spin = pick([-1, 1])
  const a = Math.atan2(p.vy + dy * 10, p.vx + dx * 10) + rand(-0.62, 0.62)
  b.vx = Math.cos(a) * 265
  b.vy = Math.sin(a) * 255
  p.vx *= 0.94
  p.vy *= 0.94
  effect(b.x, b.y - 18, 'bang', 0, 0, 0.24)
  for (let i = 0; i < 15; i++) {
    const theta = (i * TAU) / 15,
      s = rand(80, 285)
    effect(
      b.x,
      b.y - 13,
      'spark',
      Math.cos(theta) * s,
      Math.sin(theta) * s,
      0.46,
      '',
      pick([gold, '#ff4c32', 'white']),
    )
  }
  effect(b.x, b.y - 19, pick(['hat', 'bag']), -b.spin * 130, -276, 0.85)
  if (b.bike) effect(b.x, b.y, 'wheel', b.spin * 160, -215, 0.73)
  effect(b.x, b.y - 61, 'points', 0, -74, 0.84, '+' + points)
  if (g.combo % 3 === 0 || g.combo === 1)
    effect(b.x, b.y - 82, 'word', -b.spin * 60, -56, 0.57, pick(['BONK!', 'POW!', 'WHAM!']))
}
function updateNPC(b, dt) {
  const g = game,
    p = g.player
  if (b.air > 0) {
    b.x += dt * b.vx
    b.y += dt * b.vy
    b.air -= dt * 1.15
    b.step += dt * 13
    if (b.air <= 0) Object.assign(b, spawn(b.bike))
    return
  }
  const x = p.x - b.x,
    y = p.y - b.y,
    d = Math.hypot(x, y),
    toward = (p.vx * x + p.vy * y) / (d || 1)
  b.cool -= dt
  b.turn -= dt
  b.scared -= dt
  b.dive -= dt
  let speed = b.speed
  if (b.angry && g.level === 0 && d > 265) {
    b.angry = false
    b.id = 5
    b.angle = (Math.round(b.angle / (Math.PI / 2)) * Math.PI) / 2
  }
  if (b.angry) {
    const a = Math.atan2(y + p.vy * 0.18, x + p.vx * 0.18)
    b.angle += clamp(diff(a, b.angle), -dt * 4.8, dt * 4.8)
    speed = 155 + g.level * 16
  } else if (b.scared > 0) {
    speed = b.bike ? 168 : b.dive > 0 ? 132 : 66
  } else {
    if (b.route != null) {
      b.angle = b.route
      b.route = null
    }
    if (b.turn <= 0) {
      // Choose a perpendicular lane only at a crossing.
      const vert = Math.abs(Math.sin(b.angle)) > 0.7
      const lanes = vert ? [370, 760, 1490] : [578, 1622]
      const lane = lanes.find((n) => Math.abs(n - (vert ? b.y : b.x)) < 18)
      if (lane) {
        b.angle = vert ? pick([0, Math.PI]) : ((b.y > 1000 ? -1 : 1) * Math.PI) / 2
        b.turn = rand(2, 7)
      }
    }
    if (b.cool <= 0 && d < (b.bike ? 154 : 102) && toward < -90) {
      b.cool = 2.6
      if (b.bike && g.bell <= 0) {
        bell()
        g.bell = 1.2
      }
      if (!b.phone && Math.random() < (b.bike ? 0.67 : 0.48)) {
        const side = Math.sign(p.vy * x - p.vx * y) || b.spin
        b.route = b.angle
        b.angle = Math.atan2(p.vy, p.vx) + side * 1.35
        b.scared = b.bike ? 0.6 : 0.43
        if (!b.bike) b.dive = 0.43
        effect(b.x, b.y - 49, 'alarm', 0, -16, 0.45, '!')
      }
    }
  }
  b.x += Math.cos(b.angle) * speed * dt
  b.y += Math.sin(b.angle) * speed * dt
  b.step += dt * speed * 0.084
  if (obstacles(b, 10)) {
    b.angle += b.angry ? b.spin * 0.93 : Math.PI
    b.turn = 1.6
  }
  const radius = b.bike ? 34 : 28
  if (d < radius) {
    if (p.speed > 72 && p.stun <= 0 && (!b.angry || toward < 0)) {
      hit(b, -x, -y)
      return
    }
    if (b.angry && p.stun <= 0 && b.cool <= 0) {
      p.vx = x * 9
      p.vy = y * 9
      p.stun = 0.34
      g.chain = 0
      g.combo = 0
      g.shake = 7
      tone(200, 61, 0.38, 0.28, 'sawtooth')
      effect(b.x, b.y - 75, 'word', 0, -54, 0.65, 'BUSTED!')
      Object.assign(b, spawn(true))
      return
    }
    b.close = false
    b.route ??= b.angle
    b.angle = Math.atan2(-y, -x)
    b.scared = 0.45
    b.cool = 1.5
  } else if (d < radius + 24 && p.speed > 192 && toward < 0 && b.cool < 2.7) {
    b.close = true
  } else if (b.close && d > radius + 26) {
    b.close = false
    if (p.speed > 148) {
      g.near++
      g.score += 25
      p.boost = Math.min(1, p.boost + 0.15)
      effect(b.x, b.y - 38, 'points', 0, -48, 0.65, 'CLOSE! +25', '#7ffffd')
      tone(420, 1060, 0.16, 0.12)
    }
  }
}
function update(dt) {
  const g = game
  g.elapsed += dt
  g.shake = Math.max(0, g.shake - dt * 35)
  g.chain = Math.max(0, g.chain - dt)
  if (!g.chain) g.combo = 0
  g.bell -= dt
  g.spawn -= dt
  drive(dt)
  let chasing = 0
  for (let b of g.people) {
    updateNPC(b, dt)
    if (b.angry && b.air <= 0) chasing++
  }
  g.heat = Math.max(0, g.heat - dt * (g.chain ? 0.9 : 3.7))
  g.level = Math.min(5, Math.floor(g.heat / 19))
  if (chasing < g.level && g.spawn <= 0) {
    const b = g.people.find(
      (b) => b.bike && !b.angry && b.air <= 0 && Math.hypot(b.x - g.player.x, b.y - g.player.y) > 550,
    )
    if (b) {
      Object.assign(b, spawn(true, true))
      b.angle = Math.atan2(g.player.y - b.y, g.player.x - b.x)
      g.spawn = 1.6
      tone(285, 410, 0.34, 0.09, 'triangle')
    }
  }
  for (const e of g.effects) {
    e.t -= dt
    e.x += dt * e.vx
    e.y += dt * e.vy
    if (['bag', 'hat', 'wheel'].includes(e.type)) e.vy += dt * 840
  }
  g.effects = g.effects.filter((e) => e.t > 0)
  g.marks = g.marks.filter((m) => (m.t -= dt) > 0)
  camera(1 - Math.exp(-7 * dt))
}

function hud() {
  const g = game,
    t = Math.ceil(Math.max(0, g.time))
  for (const [id, value] of Object.entries({
    score: digits(g.score),
    hits: String(g.hits),
    combo: Math.max(1, g.combo) + '×',
    timer: Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'),
  })) {
    if ($(id).textContent !== value) $(id).textContent = value
  }
  $('timer').style.color = t <= 10 ? '#ff6c50' : 'white'
  $('chain').style.width = (g.chain / CHAIN) * 100 + '%'
  $('boost').querySelector('i').style.width = g.player.boost * 100 + '%'
  Array.from($('stars').children).forEach((el, i) => el.classList.toggle('lit', i < g.level))
}
function label(text, x, y, size, color, angle = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.font = size + 'px Quad, monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = ink
  ctx.lineWidth = 5
  ctx.strokeText(text, 0, 2)
  ctx.strokeText(text, 0, 0)
  ctx.fillStyle = color
  ctx.fillText(text, 0, 0)
  ctx.restore()
}
function drawEffect(e) {
  const k = e.t / e.life
  ctx.save()
  ctx.translate(e.x, e.y)
  ctx.globalAlpha = Math.min(k * 4, 1)
  ctx.fillStyle = e.color
  switch (e.type) {
    case 'jet':
    case 'dust':
    case 'spark': {
      const a = (e.type === 'spark' ? 8 : 19) * k
      ctx.rotate(e.spin * k)
      if (e.type === 'dust') {
        ctx.fillStyle = '#fff3d3'
        ctx.globalAlpha *= 0.65
      }
      if (e.type === 'jet') ctx.fillStyle = k > 0.55 ? '#b5ffff' : '#3edbff'
      ctx.fillRect(-a / 2, -a / 2, a, a)
      break
    }
    case 'bang':
      ctx.beginPath()
      for (let i = 0; i < 24; i++) {
        const r = (i % 2 ? 56 : 26) * Math.sqrt(k),
          a = (i * TAU) / 24
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      }
      ctx.closePath()
      ctx.strokeStyle = '#ff6236'
      ctx.lineWidth = 7
      ctx.stroke()
      ctx.fill()
      ctx.fillStyle = 'white'
      ctx.fillRect(-13, -13, 26, 26)
      break
    case 'wheel':
      ctx.rotate(k * e.spin)
      ctx.strokeStyle = ink
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.arc(0, 0, 12, 0, TAU)
      ctx.moveTo(-12, 0)
      ctx.lineTo(12, 0)
      ctx.stroke()
      break
    case 'bag':
    case 'hat':
      ctx.rotate(k * e.spin)
      ctx.fillStyle = ink
      if (e.type === 'bag') {
        ctx.fillRect(-10, -12, 20, 24)
        ctx.fillStyle = '#bd6335'
        ctx.fillRect(-8, -10, 16, 20)
        ctx.fillStyle = gold
        ctx.fillRect(-6, -1, 12, 6)
      } else {
        ctx.fillRect(-10, -9, 19, 12)
        ctx.fillRect(-13, -2, 27, 6)
        ctx.fillStyle = '#f02738'
        ctx.fillRect(-8, -7, 15, 7)
        ctx.fillRect(-11, 0, 23, 2)
      }
      break
    case 'word':
      label(e.text, 0, 0, 25, 'white', -0.16)
      break
    default:
      label(e.text, 0, 0, 18 + 6 * k, e.color, -0.05)
  }
  ctx.restore()
}
function render() {
  const g = game,
    p = g.player
  const sx = Math.round(g.camX - W / 2 + rand(-g.shake, g.shake)),
    sy = Math.round(g.camY - H / 2 + rand(-g.shake, g.shake))
  ctx.fillStyle = ink
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  ctx.translate(-sx, -sy)
  ctx.drawImage(Campus.land, 0, 0)
  ctx.strokeStyle = '#56283b'
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  for (const m of g.marks) {
    ctx.globalAlpha = m.t * 0.17
    ctx.beginPath()
    ctx.moveTo(m.x, m.y)
    ctx.lineTo(m.bx, m.by)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  const visible = (b) => b.x > sx - 100 && b.y > sy - 80 && b.x < sx + W + 100 && b.y < sy + H + 165
  const list = [...Campus.objects, ...g.people, p].filter(visible)
  list.sort((a, b) => a.y - b.y)
  for (const b of list) {
    if (b.kind) {
      ctx.globalAlpha =
        b.y > p.y && b.y - p.y < (b.kind === 'palm' ? 157 : 68) && Math.abs(b.x - p.x) < 87 ? 0.48 : 1
      Campus.draw(ctx, b, g.elapsed)
      ctx.globalAlpha = 1
    } else {
      Sprites.draw(ctx, b, g.elapsed)
      if (b.angry && b.air <= 0) label('!', b.x, b.y - 57, 19, '#ff3b39')
    }
  }
  for (const e of g.effects) drawEffect(e)
  if (p.speed > 370) {
    ctx.strokeStyle = '#fffbdfc0'
    ctx.lineWidth = 2
    for (let i = 0; i < 20; i++) {
      let x = sx + rand(0, W),
        y = sy + rand(0, H)
      if (Math.abs(x - p.x) + Math.abs(y - p.y) < 265) continue
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x - p.vx * 0.096, y - p.vy * 0.096)
      ctx.stroke()
    }
  }
  ctx.restore()
  if (g.combo >= 2 && g.chain > 0) {
    const pop = Math.max(0, g.chain - 2.76)
    label(g.combo + '× COMBO', W / 2, H * 0.21, 24 + pop * 47, gold, -0.08)
  }
  if (g.elapsed < 1.55) {
    ctx.globalAlpha = clamp((1.55 - g.elapsed) * 3, 0, 1)
    label('CHAIN HITS FOR POINTS!', W / 2, H * (W < H ? 0.59 : 0.78), Math.min(20, W / 18), gold)
    ctx.globalAlpha = 1
  }
}
let last = 0
function frame(now) {
  const dt = clamp((now - last) * 0.001, 0, 0.08)
  last = now
  if (state === 'play') {
    game.time -= dt
    let remaining = dt
    if (game.freeze > 0) {
      const stopped = Math.min(game.freeze, dt)
      game.freeze -= stopped
      remaining -= stopped
    }
    // Small steps keep boosted bikes from tunneling through a crowd.
    while (remaining > 0 && game.freeze <= 0) {
      const step = Math.min(remaining, 1 / 100)
      update(step)
      remaining -= step
    }
    hud()
    render()
    if (game.time <= 0) finish()
  }
  requestAnimationFrame(frame)
}
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen()
  else document.documentElement.requestFullscreen?.().catch(() => {})
}
document.querySelectorAll('button').forEach((btn) => btn.addEventListener('click', () => btn.blur()))
if (!document.fullscreenEnabled) $('full').style.display = 'none'
$('full').onclick = fullscreen
$('start').onclick = start
$('sound').onclick = toggleSound
$('pauseBtn').onclick = pause
$('again').onclick = () => (state === 'paused' ? resume() : start())
$('home').onclick = () => changeState('title')
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.altKey || e.ctrlKey) return
  if (
    e.target instanceof HTMLButtonElement &&
    e.target.matches(':focus-visible') &&
    (e.code === 'Enter' || e.code === 'Space')
  )
    return
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
  if (e.repeat) return
  if (e.code === 'KeyM') toggleSound()
  if (e.code === 'KeyF') fullscreen()
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (state === 'play') pause()
    else if (state === 'paused') resume()
  }
  if (e.code === 'Enter' || e.code === 'KeyR') {
    if (state === 'paused' && e.code === 'Enter') resume()
    else if (state !== 'play' || e.code === 'KeyR') start()
  }
  if (state === 'play') keys.add(e.code)
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('resize', resize)
for (const [id, key] of [
  ['driftKey', 'Space'],
  ['boostKey', 'ShiftLeft'],
]) {
  const button = $(id)
  button.onpointerdown = (e) => {
    button.setPointerCapture(e.pointerId)
    keys.add(key)
  }
  button.onlostpointercapture = () => keys.delete(key)
}
const pad = $('pad')
function steer(e) {
  const rect = pad.getBoundingClientRect()
  const x = e.clientX - rect.left - rect.width / 2,
    y = e.clientY - rect.top - rect.height / 2
  const d = Math.max(32, Math.hypot(x, y))
  stickX = x / d
  stickY = y / d
  pad.firstElementChild.style.transform = 'translate(' + stickX * 32 + 'px,' + stickY * 32 + 'px)'
}
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId)
  steer(e)
}
pad.onpointermove = (e) => {
  if (pad.hasPointerCapture(e.pointerId)) steer(e)
}
pad.onlostpointercapture = () => {
  stickX = stickY = 0
  pad.firstElementChild.style.transform = ''
}
resize()
document.fonts.ready.then(() => Campus.init())
requestAnimationFrame(frame)
