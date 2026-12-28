'use strict'
const $ = (id) => document.getElementById(id)
const canvas = $('game'),
  ctx = canvas.getContext('2d', { alpha: true })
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
  fastest = 0,
  game
let W,
  H,
  scale,
  stickX = 0,
  stickY = 0
try {
  best = Number(localStorage.getItem('quad.best')) || 0
  fastest = Number(localStorage.getItem('quad.rush')) || 0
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
  World.resize()
  if (game && state !== 'title') {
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
// The clock starts on movement. Gates are ordered and the timer stops at the last one.
const startLine = { x: 0, y: -625, angle: Math.PI / 2 }
const course = [
  [0, -545],
  [0, -433],
  [43, -367],
  [53, -292],
  [37, -232],
  [2, -173],
  [0, -113],
  [0, -49],
  [0, 16],
].map(([x, y], i, points) => {
  const [u, v] = points[i - 1] || [startLine.x, startLine.y]
  return { x, y, angle: Math.atan2(y - v, x - u), radius: i === 7 ? 5 : 8 }
})
const raceTime = (seconds) => seconds.toFixed(2) + 's'
function checkpoint(g) {
  const gate = course[g.gate]
  if (!gate || Math.hypot(gate.x - g.player.x, gate.y - g.player.y) > gate.radius) return
  g.gate++
  const pitch = 410 + g.gate * 54
  tone(pitch, pitch * 1.5, 0.28, 0.21, 'triangle')
  for (let i = 0; i < 26; i++) {
    const a = (i * TAU) / 26
    effect(
      g.player.x,
      g.player.y,
      'spark',
      Math.cos(a) * 10,
      Math.sin(a) * 10,
      0.55,
      '',
      i % 2 ? '#fffdf1' : gold,
    )
  }
}
function raceGuide(g) {
  const gate = course[g.gate]
  if (!gate) return
  const dx = gate.x - g.player.x,
    dy = gate.y - g.player.y
  const angle = diff(Math.atan2(dy, dx), g.view)
  const y = Math.max(83, H * 0.153)
  const text =
    'GATE ' + (g.gate + 1) + '/' + course.length + '   ' + Math.ceil(Math.hypot(dx, dy)) + ' M'
  label(text, W / 2 + 12, y, 16, gold)
  ctx.save()
  ctx.translate(W / 2 - 86, y)
  ctx.rotate(angle)
  ctx.beginPath()
  ctx.moveTo(0, -13)
  ctx.lineTo(10, 10)
  ctx.lineTo(0, 5)
  ctx.lineTo(-10, 10)
  ctx.closePath()
  ctx.lineJoin = 'round'
  ctx.strokeStyle = ink
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.fillStyle = gold
  ctx.fill()
  ctx.restore()
  if (!g.started) {
    const hintY = W < H ? H * 0.36 : H * 0.27
    label(
      touch ? 'BOOST THROUGH THE GOLD GATES' : 'HOLD SHIFT TO RACE',
      W / 2,
      hintY,
      Math.min(18, W / 22),
      'white',
    )
    label(
      fastest ? 'BEST  ' + raceTime(fastest) : 'GOLD  26s    SILVER  34s',
      W / 2,
      hintY + 30,
      14,
      gold,
    )
  }
}
function start(mode = 'round', place = Campus.landmarks[0]) {
  unlock()
  if (!$('world').getContext('webgl2', { antialias: true })) {
    $('unsupported').hidden = false
    return
  }
  World.init()
  document.body.dataset.mode = mode
  game = {
    mode,
    gate: 0,
    started: false,
    race: 0,
    player: {},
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
    skid: 0,
    spawn: 0,
    lesson: 0,
    lessonTime: 0,
  }
  changeState('play')
  if (mode === 'tutorial') lesson(0)
  else if (mode === 'rush') relocate(startLine.x, startLine.y, startLine.angle)
  else relocate(place.x, place.y, place.angle)
  hud()
  render()
  last = performance.now()
  bell()
}
function relocate(x, y, angle) {
  const g = game
  g.player = {
    x,
    y,
    vx: 0,
    vy: 0,
    angle,
    step: 0,
    id: 0,
    bike: true,
    stun: 0,
    speed: 0,
    air: 0,
    lean: 0,
  }
  g.people = []
  g.view = angle
  g.camDist = 0
  g.combo = g.chain = g.freeze = g.shake = 0
  g.marks = []
  g.effects = []
  refreshLanes()
  if (g.mode === 'tutorial') return
  for (let i = 0; i < 72; i++) g.people.push(spawn(i % 4 === 0))
  if (Math.abs(x) < 2 && y === -21) {
    for (let i = 0; i < 4; i++) {
      const b = g.people[i]
      b.x = rand(-0.4, 0.4)
      b.y = y + 12 + i * 9
      b.angle = -Math.PI / 2
      b.cool = 4
      b.speed = 1.3
      b.phone = !b.bike
    }
  }
}
function refreshLanes() {
  const g = game
  g.originX = g.player.x
  g.originY = g.player.y
  g.lanes = Campus.localLanes(g.originX, g.originY, 115)
}
const touch = matchMedia('(pointer: coarse)').matches
const lessons = [
  ['Pedal', touch ? 'Push the stick up to ride forward.' : 'Hold W or ↑ to pedal forward.'],
  ['Steer', touch ? 'Drag the stick left or right while riding.' : 'Hold W and steer with A or D.'],
  ['Boost', touch ? 'Hold Boost as long as you like.' : 'Hold Shift for unlimited boost.'],
  [
    'Drift',
    touch
      ? 'Pedal, then hold Drift while moving.'
      : 'Get moving, then hold Space to skid through a turn.',
  ],
  [
    'Combo',
    touch
      ? 'Ride straight through two targets in 3 seconds.'
      : 'Hold W. Hit two targets within 3 seconds.',
  ],
  ['Ready!', 'More chaos brings angry riders. Avoid being caught from behind.'],
]
function lesson(n) {
  const g = game
  g.lesson = n
  g.lessonTime = 0
  g.progress = 0
  g.combo = 0
  g.chain = 0
  const [title, text] = lessons[n]
  $('step').textContent = n === 5 ? title : n + 1 + '/5  ' + title
  $('task').textContent = text
  $('skip').textContent = n === 5 ? 'Start' : 'Skip'
  if (n === 5) {
    g.player.vx = g.player.vy = g.player.speed = 0
    return
  }
  relocate(0, -22, Math.PI / 2)
  if (n === 4) {
    for (let i = 0; i < 3; i++) {
      g.people.push({
        ...spawn(false),
        x: 0,
        y: -11 + i * 10,
        angle: Math.PI / 2,
        speed: 0,
        phone: true,
        cool: 999,
      })
    }
  }
}
function coach(dt) {
  const g = game,
    p = g.player
  g.lessonTime += dt
  if (g.lesson === 5) return
  if (g.advance) {
    g.advance -= dt
    if (g.advance <= 0) {
      g.advance = 0
      lesson(g.lesson + 1)
    }
    return
  }
  const success = [
    p.speed > 6 && p.pedaling,
    p.speed > 4 && Math.abs(p.turn) > 0.22,
    p.boosting,
    p.braking && p.speed > 3,
    g.combo >= 2,
  ][g.lesson]
  if (success) g.progress += dt
  if (g.progress >= [0.36, 0.22, 0.33, 0.16, 0.005][g.lesson]) {
    $('step').textContent = 'Nice!'
    $('task').textContent = lessons[g.lesson][0] + ' complete'
    g.advance = 0.58
    bell()
  } else if (Math.abs(p.x) > 32 || p.y > 26 || p.y < -32 || g.lessonTime > 14) {
    lesson(g.lesson)
  }
}
function pause() {
  if (state !== 'play') return
  $('goal').textContent =
    game.mode === 'rush'
      ? 'Ride through all nine gold gates. Beat 26 seconds for gold!'
      : 'Chain hits within 3 seconds. Drift hits earn 50% more!'
  $('heading').textContent = 'Paused'
  $('again').textContent = 'Resume'
  changeState('paused')
}
function resume() {
  last = performance.now()
  unlock()
  changeState('play')
}
function finish() {
  const g = game,
    rush = g.mode === 'rush',
    record = !rush && g.score > best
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
  if (rush) {
    const pb = !fastest || g.race < fastest
    if (pb) {
      fastest = g.race
      try {
        localStorage.setItem('quad.rush', fastest)
      } catch {}
    }
    $('heading').textContent = g.race <= 26 ? 'Gold!' : g.race <= 34 ? 'Silver!' : 'Bronze!'
    $('verdict').textContent = pb ? 'New best!' : 'Best  ' + raceTime(fastest)
    $('total').textContent = raceTime(g.race)
  }
  $('endHits').textContent = g.hits
  $('endCombo').textContent = g.maxCombo + '×'
  $('endNear').textContent = g.near
  $('again').textContent = 'Ride again'
  tone(830, 180, 0.5, 0.3, 'triangle')
  changeState('over')
}
function spawn(bike, angry = false, far = false) {
  const g = game,
    p = g.player
  let x, y, angle
  for (let i = 0; i < 40; i++) {
    const l = pick(g.lanes),
      k = Math.random()
    if (l) {
      x = approach(l.x, l.u, k) + rand(-1.2, 1.2)
      y = approach(l.y, l.v, k) + rand(-1.2, 1.2)
      angle = l.angle + (Math.random() < 0.5 ? Math.PI : 0)
    } else {
      x = p.x + rand(-55, 55)
      y = p.y + rand(-55, 55)
      angle = rand(0, TAU)
    }
    const dist = Math.hypot(x - p.x, y - p.y)
    if (dist < (angry ? 22 : far ? 47 : 9) || dist > (angry ? 60 : 98) || !Campus.valid(x, y, 0.6))
      continue
    if (!g.people.some((b) => (x - b.x) ** 2 + (y - b.y) ** 2 < 4)) break
  }
  if (!Campus.valid(x, y, 0.5) || Math.hypot(x - p.x, y - p.y) > 125) {
    const a = rand(0, TAU)
    ;[x, y] = Campus.clearSpot(p.x + Math.cos(a) * 48, p.y + Math.sin(a) * 48)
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
    speed: bike ? rand(4, 7) : phone ? rand(0.85, 1.3) : rand(1.3, 2.2),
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
// The chase camera follows heading with a small lag. On a drift, heading
// changes more quickly than momentum, letting the back wheel slide out.
function drive(dt) {
  const g = game,
    p = g.player
  const turn = clamp(
    +(keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft')) + stickX,
    -1,
    1,
  )
  const pedal = clamp(
    +(keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown')) - stickY,
    -1,
    1,
  )
  const brake = keys.has('Space'),
    held = keys.has('ShiftLeft') || keys.has('ShiftRight')
  const boost = held && !brake && p.stun <= 0
  if (boost && !p.boosting) tone(90, 540, 0.44, 0.23, 'sawtooth')
  Object.assign(p, { pedaling: pedal > 0.15, braking: brake, turn, boosting: boost })
  p.stun -= dt
  p.angle += turn * dt * (brake ? 3.45 : boost ? 1.64 : 2.26)
  p.lean = approach(
    p.lean,
    turn * Math.min(1, p.speed / 8) * (brake ? 0.5 : 0.31),
    1 - Math.exp(-11 * dt),
  )
  g.view += diff(p.angle, g.view) * (1 - Math.exp(-10 * dt))
  const u = Math.cos(p.angle),
    v = Math.sin(p.angle)
  const target = boost ? 30 : pedal * (pedal < 0 ? 6 : brake ? 5 : 16.8)
  const grip = p.stun > 0 ? 0.9 : brake ? 1.68 : pedal || boost ? 5 : 2.4
  const k = 1 - Math.exp(-grip * dt)
  p.vx = approach(p.vx, target * u, k)
  p.vy = approach(p.vy, target * v, k)
  p.x += p.vx * dt
  p.y += p.vy * dt
  Campus.resolve(p, 0.81)
  p.speed = Math.hypot(p.vx, p.vy)
  p.step += p.speed * dt * 0.7
  const skid = (brake && p.speed > 2.8) || Math.abs(p.vx * v - p.vy * u) > 7
  g.skid -= dt
  const bx = p.x - u * 0.68,
    by = p.y - v * 0.68
  if (skid) {
    if (p.trail) g.marks.push({ x: p.trail.x, y: p.trail.y, bx, by, t: 3 })
    p.trail = { x: bx, y: by }
    if (g.skid <= 0) {
      tone(rand(610, 840), 260, 0.13, 0.047, 'triangle')
      g.skid = 0.09
    }
  } else p.trail = null
  if (boost || skid)
    effect(bx, by, boost ? 'jet' : 'dust', -u * 3 + rand(-1, 1), -v * 3 + rand(-1, 1), 0.29)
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
  const drift = p.braking && Math.abs(p.turn) > 0.3 && p.speed > 6
  const points = (b.angry ? 300 : b.bike ? 200 : 100) * g.combo * (drift ? 1.5 : 1)
  g.score += points
  g.heat = Math.min(100, g.heat + (b.bike ? 11 : 8))
  g.shake = 9
  g.freeze = 0.052
  bonk()
  b.air = 1
  b.spin = pick([-1, 1])
  const a = Math.atan2(p.vy + dy * 10, p.vx + dx * 10) + rand(-0.62, 0.62)
  b.vx = Math.cos(a) * 12
  b.vy = Math.sin(a) * 12
  p.vx *= 0.94
  p.vy *= 0.94
  effect(b.x, b.y, 'bang', 0, 0, 0.2)
  for (let i = 0; i < 15; i++) {
    const theta = (i * TAU) / 15,
      s = rand(4, 12)
    effect(
      b.x,
      b.y,
      'spark',
      Math.cos(theta) * s,
      Math.sin(theta) * s,
      0.46,
      '',
      pick([gold, '#ff4433', 'white']),
    )
  }
  effect(b.x, b.y, pick(['hat', 'bag']), -b.spin * 4, 3, 0.85)
  if (b.bike) effect(b.x, b.y, 'wheel', b.spin * 5, 3, 0.73)
  effect(b.x, b.y, 'points', 0, 0, 0.77, '+' + points)
  if (drift) effect(b.x, b.y, 'word', 0, 0, 0.62, 'DRIFT!')
  else if (g.combo % 3 === 0 || g.combo === 1)
    effect(b.x, b.y, 'word', 0, 0, 0.48, pick(['BONK!', 'POW!', 'WHAM!']))
}
function updateNPC(b, dt) {
  const g = game,
    p = g.player
  if (b.air > 0) {
    b.x += dt * b.vx
    b.y += dt * b.vy
    b.air -= dt * 1.15
    b.step += dt * 9
    if (b.air <= 0) Object.assign(b, spawn(b.bike, false, true))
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
  if (b.angry && g.level === 0 && d > 17) {
    b.angry = false
    b.id = 5
    b.angle = (Math.round(b.angle / (Math.PI / 2)) * Math.PI) / 2
  }
  if (b.angry) {
    const a = Math.atan2(y + p.vy * 0.18, x + p.vx * 0.18)
    b.angle += clamp(diff(a, b.angle), -dt * 4.8, dt * 4.8)
    speed = 9 + g.level * 1.05
  } else if (b.scared > 0) {
    speed = b.bike ? 8.6 : b.dive > 0 ? 5.8 : 3.5
  } else {
    if (b.route != null) {
      b.angle = b.route
      b.route = null
    }
    if (b.turn <= 0) {
      const lane = g.lanes.find((l) => Math.abs(l.x - b.x) < 1.2 && Math.abs(l.y - b.y) < 1.2)
      if (lane) {
        b.angle = lane.angle
        b.turn = rand(2, 7)
      }
    }
    if (b.cool <= 0 && d < (b.bike ? 8 : 5.2) && toward < -4) {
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
        effect(b.x, b.y, 'alarm', 0, 0, 0.45, '!')
      }
    }
  }
  b.x += Math.cos(b.angle) * speed * dt
  b.y += Math.sin(b.angle) * speed * dt
  b.step += dt * speed * (b.bike ? 0.76 : 2.85)
  if (Campus.resolve(b, 0.44)) {
    b.angle += b.angry ? b.spin * 0.93 : Math.PI
    b.turn = 1.6
  }
  const radius = b.bike ? 1.52 : 1.28
  if (d < radius) {
    if (p.speed > 3.6 && p.stun <= 0 && (!b.angry || toward < 0)) {
      hit(b, -x, -y)
      return
    }
    if (b.angry && p.stun <= 0 && b.cool <= 0) {
      p.vx = x * 8
      p.vy = y * 8
      p.stun = 0.34
      g.chain = 0
      g.combo = 0
      g.shake = 7
      tone(200, 61, 0.38, 0.28, 'sawtooth')
      effect(b.x, b.y, 'word', 0, 0, 0.65, 'BUSTED!')
      Object.assign(b, spawn(true))
      return
    }
    b.close = false
    b.route ??= b.angle
    b.angle = Math.atan2(-y, -x)
    b.scared = 0.45
    b.cool = 1.5
  } else if (d < radius + 1.18 && p.speed > 9 && toward < 0 && b.cool < 2.7) {
    b.close = true
  } else if (b.close && d > radius + 1.29) {
    b.close = false
    if (p.speed > 7) {
      g.near++
      if (g.chain > 0) g.chain = Math.min(CHAIN, g.chain + 0.5)
      g.score += 25
      effect(b.x, b.y, 'points', 0, 0, 0.65, 'CLOSE! +25', '#7ffffd')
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
  if (g.mode === 'tutorial' && g.lesson === 5) {
    g.effects = []
    g.people = []
    return
  }
  drive(dt)
  if (g.mode === 'rush') {
    if (g.player.speed > 0) g.started = true
    checkpoint(g)
  }
  if (Math.hypot(g.player.x - g.originX, g.player.y - g.originY) > 25) refreshLanes()
  let chasing = 0
  for (let b of g.people) {
    if (g.mode !== 'tutorial' && Math.hypot(g.player.x - b.x, g.player.y - b.y) > 117)
      Object.assign(b, spawn(b.bike, false, true))
    updateNPC(b, dt)
    if (b.angry && b.air <= 0) chasing++
  }
  g.heat = Math.max(0, g.heat - dt * (g.chain ? 0.9 : 3.7))
  g.level = Math.min(5, Math.floor(g.heat / 19))
  if (g.mode === 'tutorial') coach(dt)
  if (g.mode !== 'tutorial' && chasing < g.level && g.spawn <= 0) {
    const b = g.people.find(
      (b) => b.bike && !b.angry && b.air <= 0 && Math.hypot(b.x - g.player.x, b.y - g.player.y) > 35,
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
  }
  g.effects = g.effects.filter((e) => e.t > 0)
  g.marks = g.marks.filter((m) => (m.t -= dt) > 0)
}

function hud() {
  const g = game,
    t = Math.ceil(Math.max(0, g.time))
  for (const [id, value] of Object.entries({
    score: digits(g.score),
    hits: String(g.hits),
    combo: Math.max(1, g.combo) + '×',
    timer:
      g.mode === 'rush'
        ? raceTime(g.race)
        : g.mode === 'tutorial'
          ? 'Practice'
          : g.mode === 'free'
            ? 'Free ride'
            : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'),
  })) {
    if ($(id).textContent !== value) $(id).textContent = value
  }
  $('timer').style.color = t <= 10 ? '#ff6c50' : 'white'
  $('chain').style.width = (g.chain / CHAIN) * 100 + '%'
  const speed = Math.round(g.player.speed * 3.6)
  $('speed').textContent = speed + ' km/h'
  $('boost').classList.toggle('active', g.player.boosting)
  $('boost').querySelector('i').style.width = Math.min(100, speed / 1.08) + '%'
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
function render() {
  const g = game,
    p = g.player
  World.render(g)
  ctx.clearRect(0, 0, W, H)
  if (g.mode !== 'tutorial') Guide.radar(g)
  for (let b of g.people) {
    if (!b.angry || b.air > 0) continue
    const point = World.project(b.x, 3, b.y)
    if (point) label('!', ...point, 22, '#ff3b39')
  }
  for (const e of g.effects) {
    if (!['points', 'word', 'alarm', 'bang'].includes(e.type)) continue
    if (!e.screen) e.screen = World.project(e.x, 1.8, e.y)
    if (!e.screen) continue
    const [x, y] = e.screen,
      k = e.t / e.life
    ctx.globalAlpha = Math.min(1, k * 4)
    if (e.type === 'bang') {
      ctx.beginPath()
      for (let i = 0; i < 24; i++) {
        const r = (i % 2 ? 55 : 24) * Math.sqrt(k),
          a = (i * TAU) / 24
        ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
      }
      ctx.closePath()
      ctx.fillStyle = gold
      ctx.fill()
      ctx.strokeStyle = '#fa5624'
      ctx.lineWidth = 6
      ctx.stroke()
    } else if (e.type === 'word') label(e.text, x + 45, y - 92 + 31 * k, 29, 'white', -0.14)
    else label(e.text, x - 34, y - 85 + 68 * k, 22 + 6 * k, e.color, -0.06)
    ctx.globalAlpha = 1
  }
  if (p.speed > 20) {
    ctx.strokeStyle = '#fffc'
    ctx.lineWidth = 2
    for (let i = 0; i < 23; i++) {
      const a = rand(0, TAU),
        r = rand(0.39, 0.61)
      ctx.beginPath()
      ctx.moveTo(W * (0.5 + r * Math.cos(a)), H * (0.5 + r * Math.sin(a)))
      ctx.lineTo(W * (0.5 + (r + 0.12) * Math.cos(a)), H * (0.5 + (r + 0.12) * Math.sin(a)))
      ctx.stroke()
    }
  }
  if (g.combo >= 2 && g.chain > 0 && g.mode !== 'tutorial') {
    label(g.combo + '× COMBO', W / 2, H * 0.21, 24 + Math.max(0, g.chain - 2.76) * 47, gold, -0.08)
  }
  if (g.mode === 'rush') raceGuide(g)
  else if (g.elapsed < 2 && g.mode !== 'tutorial') {
    ctx.globalAlpha = clamp((2 - g.elapsed) * 3, 0, 1)
    label(
      touch ? 'PUSH UP TO RIDE' : 'W TO PEDAL   A / D TO STEER',
      W / 2,
      H * (touch && W < H ? 0.36 : 0.27),
      Math.min(18, W / 21),
      gold,
    )
    ctx.globalAlpha = 1
  }
}
let last = 0
function frame(now) {
  const previous = last
  const dt = clamp((now - last) * 0.001, 0, 0.08)
  last = now
  if (state === 'play') {
    const wallSeconds = Math.max(0, (now - previous) * 0.001)
    if (game.mode === 'round') game.time -= wallSeconds
    if (game.mode === 'rush' && game.started) game.race += wallSeconds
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
    if (game.time <= 0 || (game.mode === 'rush' && game.gate === course.length)) finish()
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
$('start').onclick = () => start()
$('rush').onclick = () => start('rush')
$('learn').onclick = () => start('tutorial')
$('skip').onclick = () => start()
$('explore').onclick = Guide.open
$('sound').onclick = toggleSound
$('pauseBtn').onclick = pause
$('again').onclick = () => (state === 'paused' ? resume() : start(game.mode))
$('switchView').onclick = () => {
  game.high = !game.high
  resume()
}
$('home').onclick = () => changeState('title')
window.addEventListener('keydown', (e) => {
  if (state === 'map') {
    if (e.code === 'Escape' || (e.code === 'Tab' && e.target.tagName !== 'INPUT')) {
      e.preventDefault()
      Guide.close()
    }
    return
  }
  if (e.code === 'Tab' && state === 'play' && game.mode !== 'tutorial') {
    e.preventDefault()
    if (!e.repeat) Guide.open()
    return
  }
  if (e.metaKey || e.altKey || e.ctrlKey) return
  if (
    e.target instanceof HTMLButtonElement &&
    e.target.matches(':focus-visible') &&
    (e.code === 'Enter' || e.code === 'Space')
  )
    return
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
  if (e.repeat) return
  if (e.code === 'KeyC' && state === 'play') {
    game.high = !game.high
  }
  if (e.code === 'KeyM') toggleSound()
  if (e.code === 'KeyF') fullscreen()
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (state === 'play') pause()
    else if (state === 'paused') resume()
  }
  if (e.code === 'Enter' || e.code === 'KeyR') {
    if (state === 'paused' && e.code === 'Enter') resume()
    else if ((state === 'play' || state === 'paused') && e.code === 'KeyR') start(game.mode)
    else if (state === 'over') start(game.mode)
    else if (state !== 'play' || (game.mode === 'tutorial' && game.lesson === 5)) start()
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

requestAnimationFrame(frame)
