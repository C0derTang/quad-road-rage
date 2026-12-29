'use strict'
const $ = (id) => document.getElementById(id)
const canvas = $('game'),
  ctx = canvas.getContext('2d', { alpha: true })
const keys = new Set()
const TAU = Math.PI * 2,
  CHAIN = 3
const clamp = (n, l, h) => Math.max(l, Math.min(h, n))
// Only physics and spawns consume this stream. Camera noise is independent.
function random() {
  if (!game?.initialSeed) return Math.random()
  game.seed = (Math.imul(1664525, game.seed) + 1013904223) >>> 0
  return game.seed / 4294967296
}
const rand = (a, b) => a + random() * (b - a)
const pick = (a) => a[Math.floor(random() * a.length)]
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
  headerTop,
  touchBoost = false,
  stickX = 0,
  stickY = 0
try {
  best = Number(localStorage.getItem('quad.free.best')) || 0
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
function tone(from, to, duration, vol, type = 'sine', delay = 0, pan = 0) {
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
  if (pan && audio.createStereoPanner) {
    const stereo = audio.createStereoPanner()
    stereo.pan.value = pan
    gain.connect(stereo)
    stereo.connect(master)
  } else gain.connect(master)
  osc.start(t)
  osc.stop(t + duration)
}
function bell(pan = 0, vol = 1) {
  tone(1410, 1370, 0.28, 0.15 * vol, 'sine', 0, pan)
  tone(2050, 1990, 0.18, 0.06 * vol, 'sine', 0, pan)
  tone(1610, 1550, 0.23, 0.1 * vol, 'sine', 0.1, pan)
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
  headerTop = document.querySelector('header').offsetTop
  ctx.imageSmoothingEnabled = false
  World.resize()
  if (game && state !== 'title') {
    render()
  }
}
function setTouchBoost(enabled) {
  touchBoost = enabled
  $('boostKey').setAttribute('aria-pressed', String(enabled))
}
function wantsBoost() {
  // Pulling back overrides cruise speed until the rider releases the stick.
  return keys.has('ShiftLeft') || keys.has('ShiftRight') || (touchBoost && stickY < 0.3)
}
function changeState(next) {
  state = document.body.dataset.state = next
  keys.clear()
  setTouchBoost(false)
  stickX = stickY = 0
  $('pad').firstElementChild.style.transform = ''
  if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur()
}
// The Late to Class clock starts when the rider moves.
function track(key, gold, silver, points) {
  const [[x, y], ...rest] = points
  const gates = rest.map(([x, y, radius = 8], i) => {
    const [u, v] = points[i]
    return { x, y, angle: Math.atan2(y - v, x - u), radius }
  })
  const route = { key, gold, silver, gates, x, y, angle: gates[0].angle, best: 0 }
  try {
    route.best = Number(localStorage.getItem(key)) || 0
  } catch {}
  return route
}
const late = track('quad.huang.v1', 33, 42, [
  [263, -150],
  [236, -172],
  [178, -172],
  [151, -148, 6],
  [151, -80, 5],
  [151, -15, 4],
  [125, 0, 6],
  [88, 0, 4],
  [0, 0],
  [-88, 0, 4],
  [-151, 0, 5],
  [-234, 0, 5],
  [-301, 0, 5],
  [-405, 0],
])
const raceTime = (seconds) => seconds.toFixed(2) + 's'
function checkpoint(g) {
  const gate = g.track.gates[g.gate]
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
  const gate = g.track.gates[g.gate]
  if (!gate) return
  const dx = gate.x - g.player.x,
    dy = gate.y - g.player.y
  const y = Math.max(83, H * 0.153, (headerTop + 56) / scale)
  const text =
    'GATE ' + (g.gate + 1) + '/' + g.track.gates.length + '   ' + Math.ceil(Math.hypot(dx, dy)) + ' M'
  label(text, W / 2, y, 16, gold)
  if (!g.started && !g.coach) {
    const hintY = Math.max(y + 34, H * (W < H ? 0.36 : 0.27))
    label(
      touch ? 'BOOST THROUGH THE GOLD GATES' : 'HOLD SHIFT TO RACE',
      W / 2,
      hintY,
      Math.min(18, W / 22),
      'white',
    )
    label(
      g.track.best
        ? 'BEST  ' + raceTime(g.track.best)
        : 'GOLD  ' + g.track.gold + 's    SILVER  ' + g.track.silver + 's',
      W / 2,
      hintY + 30,
      14,
      gold,
    )
  }
}
function start(mode = 'free', place = Campus.landmarks[0], replayLessons = false, invite = null) {
  unlock()
  if (!$('world').getContext('webgl2', { antialias: true })) {
    $('unsupported').hidden = false
    return
  }
  World.init()
  document.body.dataset.mode = mode
  game = {
    mode,
    invite,
    rideTime: 0,
    accumulator: 0,
    track: mode === 'late' ? late : null,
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
    elapsed: 0,
    shake: 0,
    bell: 0,
    skid: 0,
    spawn: 0,
    coach: null,
  }
  Friends.init(game)
  Mayhem.init(game)
  changeState('play')
  beginLessons(replayLessons)
  if (game.track) relocate(game.track.x, game.track.y, game.track.angle)
  else if (invite?.start) {
    relocate(...invite.start)
    const { x, y } = game.player
    if ((x === 0 && y === -21) || (x === -76 && y === 0)) openingCrowd()
  } else if (mode === 'free' && place === Campus.landmarks[0]) {
    // A long straight across the courtyard gives a first-time rider room
    // to accelerate and skid before reaching the far colonnade.
    relocate(-76, 0, 0)
    openingCrowd()
  } else {
    relocate(place.x, place.y, place.angle)
    if (place === Campus.landmarks[0]) openingCrowd()
  }
  Crowds.init(game)
  Tricks.init(game)
  Friends.tick(game)
  Replay.start(game)
  hud()
  render()
  last = performance.now()
  bell()
}
function relocate(x, y, angle) {
  const g = game
  if (g.player.bike) {
    g.power = null
  }
  g.player = {
    skin: Mayhem.equipped(),
    lift: 0,
    flip: 0,
    wheelie: 0,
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
    steer: 0,
    rollRate: 0,
    pitch: 0,
    kick: 0,
    fov: 0,
    hop: 0,
    squash: 0,
  }
  g.people = []
  g.bell = 0
  g.cue = null
  g.view = angle
  g.camDist = 0
  g.flyover = g.track || g.coach || g.daily || g.invite ? 0 : 1
  g.bearing = 0
  g.tilt = 0.79
  g.range = 78
  g.orbit = false
  g.combo = g.chain = g.shake = 0
  g.marks = []
  g.effects = []
  refreshLanes()
  for (let i = 0; i < Crowds.population.initial; i++) g.people.push(spawn(i % 4 === 0))
  Crowds.routeBikes(g, true)
  // Crossing traffic on the east approach to the Main Quad.
  if (Math.hypot(x - 200, y + 155) < 88) {
    const walkers = g.people.filter((b) => !b.bike)
    for (let i = 0; i < 6; i++) {
      const X = i % 2 ? 157 : 145,
        Y = -153 + i * 10
      if (Math.hypot(X - x, Y - y) < 9 || !Campus.valid(X, Y, 1)) continue
      Object.assign(walkers[i], {
        x: X,
        y: Y,
        angle: i % 2 ? Math.PI : 0,
        turn: 7,
        speed: 1.2 + i * 0.12,
        phone: i % 3 === 0,
      })
    }
  }
}
// Line up the first combo with the starting direction, keeping the crowd
// stationary until the player moves so there is time to read the first tip.
function openingCrowd() {
  const { player: p, people } = game
  for (let i = 0; i < 4; i++) {
    const b = people[i],
      distance = 12 + i * 9,
      offset = rand(-0.4, 0.4)
    b.x = p.x + Math.cos(p.angle) * distance - Math.sin(p.angle) * offset
    b.y = p.y + Math.sin(p.angle) * distance + Math.cos(p.angle) * offset
    b.angle = p.angle + Math.PI
    b.cool = 4
    b.speed = 1.3
    b.phone = !b.bike
    b.waitForRider = !!game.coach
  }
}
function refreshLanes() {
  const g = game
  g.originX = g.player.x
  g.originY = g.player.y
  g.lanes = Campus.localLanes(g.originX, g.originY, 115)
}
const touch = matchMedia('(pointer: coarse)').matches
// Coaching observes a live ride. It never replaces the rider, resets the
// crowd or takes ownership of the controls, even at the last step.
const lessons = [
  {
    id: 'pedal',
    title: 'Pedal',
    duration: 0.25,
    hint: touch ? 'Push the stick up to ride.' : 'Hold W or ↑ to ride.',
    test: (p) => p.pedaling && p.speed > 3,
  },
  {
    id: 'steer',
    title: 'Steer',
    duration: 0.16,
    hint: touch ? 'Slide the stick left or right.' : 'Turn with A / D or ← / →.',
    test: (p) => Math.abs(p.turn) > 0.22,
  },
  {
    id: 'boost',
    title: 'Boost',
    duration: 0.22,
    hint: touch ? 'Tap Boost to turn it on or off.' : 'Hold Shift for unlimited boost.',
    test: (p) => p.boosting,
  },
  {
    id: 'drift',
    title: 'Drift',
    duration: 0.12,
    hint: touch ? 'Hold Drift while moving.' : 'Hold Space while moving to skid.',
    test: (p) => p.braking && p.speed > 3,
  },
  {
    id: 'combo',
    title: 'Combo',
    duration: 0,
    hint: 'Hit two people within 3 seconds.',
    test: (_, g) => g.maxCombo >= 2,
  },
]
const lessonKey = 'quad.tutorial.v1'
let learned = new Set()
try {
  const saved = JSON.parse(localStorage.getItem(lessonKey))
  if (Array.isArray(saved)) learned = new Set(saved.filter((id) => lessons.some((l) => l.id === id)))
} catch {}
function saveLessons(ids) {
  learned = new Set(ids)
  try {
    localStorage.setItem(lessonKey, JSON.stringify([...learned]))
  } catch {}
}
function beginLessons(replay) {
  const done = replay ? new Set() : new Set(learned)
  $('lesson').hidden = true
  delete document.body.dataset.tip
  if (lessons.every((l) => done.has(l.id))) return
  game.coach = {
    done,
    held: lessons.map(() => 0),
    bars: lessons.map(() => document.createElement('i')),
    step: 0,
    delay: 0,
    stuck: 0,
    recovery: false,
  }
  $('steps').replaceChildren(...game.coach.bars)
  $('skip').textContent = touch ? 'Skip' : 'Skip [X]'
  $('lesson').hidden = false
  nextLesson(game.coach)
}
function nextLesson(c) {
  c.step = lessons.findIndex((l) => !c.done.has(l.id))
  c.stuck = 0
  c.recovery = false
  const current = lessons[c.step]
  document.body.dataset.tip = current?.id ?? 'done'
  $('step').textContent = current
    ? c.step + 1 + '/' + lessons.length + '   ' + current.title
    : lessons.length + '/' + lessons.length + '   All set!'
  $('task').textContent = current?.hint ?? 'Tutorial complete. Keep riding!'
  $('skip').hidden = !current
  if (!current) c.delay = 2
  for (const [i, bar] of c.bars.entries()) {
    bar.className = c.done.has(lessons[i].id) ? 'done' : i === c.step ? 'current' : ''
  }
}
function closeLessons() {
  if (!game?.coach) return
  saveLessons(lessons.map((l) => l.id))
  game.coach = null
  $('lesson').hidden = true
  delete document.body.dataset.tip
}
function coach(dt) {
  const g = game,
    c = g.coach,
    p = g.player
  if (c.step < 0) {
    c.delay -= dt
    if (c.delay <= 0) closeLessons()
    return
  }
  // Count actions in any order, including a combo earned while learning
  // to pedal. Completed segments survive pausing, travel and reloads.
  for (const [i, l] of lessons.entries()) {
    if (c.done.has(l.id) || !l.test(p, g)) continue
    c.held[i] += dt
    if (c.held[i] < l.duration) continue
    c.done.add(l.id)
    c.bars[i].className = 'done'
    if (!learned.has(l.id)) saveLessons([...learned, l.id])
  }
  if (c.delay > 0) {
    c.delay -= dt
    if (c.delay <= 0) nextLesson(c)
    return
  }
  const current = lessons[c.step]
  if (c.done.has(current.id)) {
    $('step').textContent = current.title + ' complete!'
    document.body.dataset.tip = 'success'
    c.delay = 0.55
    bell()
    return
  }
  c.stuck = (p.pedaling || p.boosting) && p.speed < 3 ? c.stuck + dt : 0
  if (!c.recovery && c.stuck > 0.65) {
    c.recovery = true
    $('task').textContent = touch
      ? 'Pull the stick down and turn.'
      : 'Release Shift. Back up with S and turn.'
  } else if (c.recovery && p.speed > 3) {
    c.recovery = false
    $('task').textContent = current.hint
  }
}
function pause() {
  if (state !== 'play') return
  Friends.finish(game)
  $('goal').textContent =
    game.daily || game.invite
      ? Friends.status(game)
      : game.track
        ? 'Ride through ' +
          game.track.gates.length +
          ' gates. Beat ' +
          game.track.gold +
          ' seconds for gold!'
        : (touch ? 'Tap Hop to jump. Hold for a wheelie.' : 'Tap J to hop. Hold for a wheelie.') +
          ' Drift hits earn 50% more!'
  $('heading').textContent = 'Paused'
  $('again').textContent = 'Resume'
  changeState('paused')
}
function resume() {
  last = performance.now()
  unlock()
  changeState('play')
}
function finishRace() {
  const g = game,
    race = g.track
  Friends.finish(g)
  const pb = !race.best || g.race < race.best
  if (pb) {
    race.best = g.race
    try {
      localStorage.setItem(race.key, race.best)
    } catch {}
  }
  $('heading').textContent =
    g.race <= race.gold ? 'Gold!' : g.race <= race.silver ? 'Silver!' : 'Bronze!'
  $('verdict').textContent = g.invite
    ? Friends.status(g)
    : pb
      ? 'New best!'
      : 'Best  ' + raceTime(race.best)
  $('total').textContent = raceTime(g.race)
  $('endHits').textContent = g.hits
  $('endCombo').textContent = g.maxCombo + '×'
  $('endNear').textContent = g.near
  $('again').textContent = 'Ride again'
  tone(830, 180, 0.5, 0.3, 'triangle')
  changeState('over')
}
function finishDaily(g) {
  Friends.finish(g)
  $('heading').textContent = 'Daily done!'
  $('verdict').textContent = Friends.status(g)
  $('total').textContent = raceTime(g.dailyDone)
  $('endHits').textContent = g.hits
  $('endCombo').textContent = g.maxCombo + '×'
  $('endNear').textContent = g.near
  $('again').textContent = 'Try again'
  bell()
  changeState('over')
}
function spawn(bike, angry = false, far = false) {
  const g = game,
    p = g.player
  let x,
    y,
    angle,
    accepted = false
  for (let i = 0; i < 40; i++) {
    const l = pick(g.lanes),
      k = random()
    if (l) {
      x = approach(l.x, l.u, k) + rand(-1.2, 1.2)
      y = approach(l.y, l.v, k) + rand(-1.2, 1.2)
      angle = l.angle + (random() < 0.5 ? Math.PI : 0)
    } else {
      x = p.x + rand(-55, 55)
      y = p.y + rand(-55, 55)
      angle = rand(0, TAU)
    }
    const dist = Math.hypot(x - p.x, y - p.y)
    if (dist < (angry ? 22 : far ? 47 : 9) || dist > (angry ? 60 : 98) || !Campus.valid(x, y, 0.6))
      continue
    if (!g.people.some((b) => (x - b.x) ** 2 + (y - b.y) ** 2 < 4)) {
      accepted = true
      break
    }
  }
  if (!accepted) {
    const a = rand(0, TAU)
    ;[x, y] = Campus.clearSpot(p.x + Math.cos(a) * 48, p.y + Math.sin(a) * 48)
  }
  const phone = !bike && random() < 0.33
  return Crowds.person({
    x,
    y,
    angle,
    waitForRider: false,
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
    signal: 0,
    wait: 0,
    intent: angle,
    turn: rand(1, 5),
  })
}
// Input, traction and the rider's response run on the same small physics steps.
// Heading can outrun momentum during a skid. Lean follows the actual side force.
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
  const brake = keys.has('Space')
  const boost = wantsBoost() && !brake && p.stun <= 0
  if (boost && !p.boosting) {
    tone(90, 540, 0.44, 0.23, 'sawtooth')
    // A brief lens impulse on acceleration, never an additive stack on key repeat.
    p.kick = Math.max(p.kick, 5.8 - 2.2 * Math.min(1, p.speed / 30))
  }
  Object.assign(p, { pedaling: pedal > 0.15, braking: brake, turn, boosting: boost })
  p.stun -= dt
  const ease = (rate) => 1 - Math.exp(-rate * dt)
  p.steer = approach(p.steer, turn, ease(turn ? 20 : 29))
  const yaw = p.steer * (brake ? 3.52 : 2.56 - 0.72 * clamp(p.speed / 30, 0, 1))
  p.angle += dt * yaw
  const u = Math.cos(p.angle),
    v = Math.sin(p.angle)
  p.grade = approach(
    p.grade || 0,
    (Relief.height(p.x + u, p.y + v) - Relief.height(p.x - u, p.y - v)) * 0.5,
    ease(9),
  )
  g.flyover = Math.max(0, g.flyover - dt * (pedal || boost ? 2.8 : 1 / 1.95))
  const target = boost ? 30 : pedal * (pedal < 0 ? 6 : brake ? 8 : 16.8)
  const grip = p.stun > 0 ? 0.9 : brake ? 1.7 : pedal || boost ? 6.35 : 2.4
  const oldX = p.x,
    oldY = p.y,
    oldSpeed = p.speed
  p.vx = approach(p.vx, target * u, ease(grip))
  p.vy = approach(p.vy, target * v, ease(grip))
  if (!boost && p.speed > 1) {
    const gravity = 9.81 * p.grade * dt
    p.vx -= gravity * u
    p.vy -= gravity * v
  }
  p.x += p.vx * dt
  p.y += p.vy * dt
  p.rim = false
  Campus.resolve(p, 0.81)
  p.speed = Math.hypot(p.vx, p.vy)
  p.step += p.speed * dt * 0.7
  const slip = p.vy * u - p.vx * v
  const desired = clamp(Math.atan((yaw * p.speed) / 43) * 0.57 - slip * 0.012, -0.66, 0.66)
  p.rollRate += (200 * (desired - p.lean) - 23 * p.rollRate) * dt
  p.lean += p.rollRate * dt
  p.pitch = approach(p.pitch, clamp(((oldSpeed - p.speed) / dt) * 0.0016, -0.095, 0.095), ease(12))
  p.fov = approach(p.fov, clamp((p.speed - 8) / 22, 0, 1) * 7.8 + p.kick, ease(boost ? 17 : 6))
  p.kick *= Math.exp(-4.6 * dt)
  g.view += diff(p.angle + yaw * 0.052, g.view) * ease(brake ? 8 : 12)

  // The front wheel lifts first. A second seam can't bounce the bike again mid-hop.
  if (p.speed > 4 && !p.lift && !p.hop && (p.rim || Campus.crossesCurb(oldX, oldY, p.x, p.y))) {
    p.hop = 0.34
    tone(154, 82, 0.1, 0.075, 'triangle')
  }
  if (p.hop > 0) {
    p.hop = Math.max(0, p.hop - dt)
    if (!p.hop) {
      p.squash = 1
      tone(92, 48, 0.13, 0.13, 'triangle')
    }
  }
  p.squash *= Math.exp(-16 * dt)
  const skid = !p.lift && !p.hop && ((brake && p.speed > 2.8) || Math.abs(slip) > 7)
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
  Tricks.tick(g, dt, skid)
  if (boost || skid)
    effect(bx, by, boost ? 'jet' : 'dust', -u * 3 + rand(-1, 1), -v * 3 + rand(-1, 1), 0.29)
}
function effect(x, y, type, vx, vy, life, text = '', color = gold) {
  // One popup per kind. Bank a burst of hits into a single rising number.
  if (['points', 'word', 'bang'].includes(type)) {
    const previous = game.effects.findIndex((e) => e.type === type)
    if (previous >= 0) {
      const [old] = game.effects.splice(previous, 1)
      if (type === 'points' && old.t > 0.44 && text.startsWith('+') && old.text.startsWith('+'))
        text = '+' + (Number(old.text) + Number(text))
    }
  }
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
  // Let the launched character carry the impact without interrupting the rider.
  g.shake = 9
  bonk()
  b.air = 1
  b.spin = pick([-1, 1])
  const a = Math.atan2(p.vy + dy * 10, p.vx + dx * 10) + rand(-0.62, 0.62)
  b.vx = Math.cos(a) * 12
  b.vy = Math.sin(a) * 12
  effect(b.x, b.y, 'bang', 0, 0, 0.2)
  const sparks = g.combo > 3 ? 7 : 13
  for (let i = 0; i < sparks; i++) {
    const theta = (i * TAU) / sparks,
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
  else if (g.combo === 1 || g.combo % 3 === 0)
    effect(b.x, b.y, 'word', 0, 0, 0.48, pick(['BONK!', 'POW!', 'WHAM!']))
  if (b.bike) g.stats.bikers++
  Replay.mark(g, g.combo + (drift ? 2 : 0))
  Crowds.hit(g, b)
}
// Predict closest approach and commit to a dodge or maintain course.
// A nearby crossing can trigger a spatial bell or shoe squeak.
function predictCrossing(b, dx, dy, d) {
  const g = game,
    p = g.player
  if (b.cool > 0 || p.speed < 5 || d > 39 || d < 2) return
  const vx = p.vx - Math.cos(b.angle) * b.speed,
    vy = p.vy - Math.sin(b.angle) * b.speed
  const eta = -(dx * vx + dy * vy) / Math.max(1, vx * vx + vy * vy)
  const miss = Math.hypot(dx + vx * eta, dy + vy * eta)
  if (eta <= 0.06 || eta > 1.06 || miss > 2.95) return
  if (Math.cos(g.view) * dx + Math.sin(g.view) * dy >= 0) return
  // Don't warn through a wall.
  for (let t = 2; t < d - 1; t += 2)
    if (Campus.blocked(b.x + (dx * t) / d, b.y + (dy * t) / d, 1.03, true)) return
  const cross = (p.vy * dx - p.vx * dy) / p.speed
  const direction = Math.sign(cross) || b.spin
  const away = Math.atan2(p.vy, p.vx) + direction * 1.36
  const canDodge =
    eta > 0.58 &&
    !b.phone &&
    Math.abs(cross) < 2.8 &&
    random() < (b.role === 'premed' ? 1 : b.bike ? 0.65 : 0.48)
  const distance = b.bike ? 4 : 2.4
  const dodge =
    canDodge &&
    [0.5, 1].every(
      (f) =>
        !Campus.blocked(b.x + Math.cos(away) * distance * f, b.y + Math.sin(away) * distance * f, 0.6),
    )
  b.intent = dodge ? away : b.angle
  b.signal = eta + 0.14
  b.wait = dodge ? clamp(eta - 0.46, 0.3, 0.55) : 0
  b.cool = 2.4
  b.turn = Math.max(b.turn, eta + 0.62)
  const urgency = eta + miss * 0.12
  if (g.bell <= 0 && (!g.cue || urgency < g.cue.urgency)) {
    const side = dx * Math.sin(g.view) - dy * Math.cos(g.view)
    g.cue = {
      urgency,
      bike: b.bike,
      pan: clamp(side / 4, -0.95, 0.95),
      vol: clamp(1.22 - d / 50, 0.48, 1),
    }
  }
}
function soundCrossing(g) {
  if (!g.cue) return
  const { bike, pan, vol } = g.cue
  if (bike) bell(pan, vol)
  else {
    // Two short rubber-sole squeaks, distinct from the bell and impact.
    tone(560, 905, 0.13, 0.15 * vol, 'triangle', 0, pan)
    tone(810, 490, 0.13, 0.12 * vol, 'triangle', 0.09, pan)
  }
  g.bell = 0.39
  g.cue = null
}
function updateNPC(b, dt) {
  const g = game,
    p = g.player
  if (b.waitForRider) {
    if (g.coach && p.speed < 1) return
    b.waitForRider = false
  }
  if (b.air > 0) {
    b.x += dt * b.vx
    b.y += dt * b.vy
    b.air -= dt * 1.15
    b.step += dt * 9
    if (b.air <= 0 || !Campus.playable(b.x, b.y)) Object.assign(b, spawn(b.bike, false, true))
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
  b.signal = Math.max(0, b.signal - dt)
  let speed = b.speed
  if (b.angry && b.role !== 'thief' && g.level === 0 && d > 17) {
    b.angry = false
    b.id = 5
    b.angle = (Math.round(b.angle / (Math.PI / 2)) * Math.PI) / 2
  }
  if (b.angry) {
    const a = Math.atan2(y + p.vy * 0.18, x + p.vx * 0.18)
    b.angle += clamp(diff(a, b.angle), -dt * 4.8, dt * 4.8)
    speed = 9 + g.level * 1.05
  } else if (b.wait > 0) {
    b.wait = Math.max(0, b.wait - dt)
    speed = b.speed * 0.38
    if (!b.wait) {
      b.route = b.angle
      b.angle = b.intent
      b.scared = Math.max(b.signal, b.bike ? 0.57 : 0.43)
      if (!b.bike) b.dive = 0.43
    }
  } else if (b.scared > 0) {
    speed = b.bike ? 8.6 : b.dive > 0 ? 5.8 : 3.5
  } else {
    if (b.route != null) {
      const delta = diff(b.route, b.angle)
      b.angle += clamp(delta, -dt * 5, dt * 5)
      if (Math.abs(delta) < 0.06) b.route = null
    }
    predictCrossing(b, x, y, d)
    if (!b.lane && b.turn <= 0 && d > 22) {
      const lane = g.lanes.find((l) => Math.abs(l.x - b.x) < 1.2 && Math.abs(l.y - b.y) < 1.2)
      if (lane) {
        b.angle = lane.angle
        b.turn = rand(2, 7)
      }
    }
  }
  speed = Crowds.move(g, b, speed, d, dt)
  Tricks.npc(g, b, d, dt)
  if (b.air > 0) return
  b.x += Math.cos(b.angle) * speed * dt
  b.y += Math.sin(b.angle) * speed * dt
  b.step += dt * speed * (b.bike ? 0.76 : 2.85)
  if (Campus.resolve(b, 0.44)) {
    b.angle += b.angry ? b.spin * 0.93 : Math.PI
    b.signal = b.wait = 0
    b.route = null
    b.turn = 1.6
  }
  if (p.lift > 2.1) return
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
      effect(b.x, b.y, 'word', 0, 0, 0.65, b.role === 'thief' ? 'YOINK!' : 'BUSTED!')
      Object.assign(b, spawn(true))
      return
    }
    b.close = false
    b.wait = b.signal = 0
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
  const moving =
    keys.has('KeyW') ||
    keys.has('ArrowUp') ||
    keys.has('KeyS') ||
    keys.has('ArrowDown') ||
    wantsBoost() ||
    keys.has('KeyJ') ||
    g.player.jump ||
    Math.abs(stickY) > 0.05 ||
    g.player.speed > 0
  if (!g.started && moving) {
    g.started = true
    // The pre-ride camera tour shouldn't consume the first event or replay.
    g.elapsed = 0
  }
  if (!g.started && (g.daily || g.invite || g.track)) return
  g.elapsed += dt
  if (g.started) g.rideTime += dt
  g.shake = Math.max(0, g.shake - dt * 35)
  g.chain = Math.max(0, g.chain - dt)
  if (!g.chain) g.combo = 0
  g.bell -= dt
  g.spawn -= dt
  drive(dt)
  if (g.track) checkpoint(g)
  if (Math.hypot(g.player.x - g.originX, g.player.y - g.originY) > 25) refreshLanes()
  if (g.started) {
    Crowds.tick(g, dt)
    Mayhem.tick(g)
  }
  let chasing = 0
  for (let b of g.people) {
    if (Math.hypot(g.player.x - b.x, g.player.y - b.y) > 117)
      Object.assign(b, spawn(b.bike, false, true))
    if (g.started) updateNPC(b, dt)
    if (b.angry && b.air <= 0) chasing++
  }
  soundCrossing(g)
  g.heat = Math.max(0, g.heat - dt * (g.chain ? 0.9 : 3.7))
  g.level = Math.min(5, Math.floor(g.heat / 19))
  if (g.coach) coach(dt)
  if (chasing < g.level && g.spawn <= 0) {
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
  if (g.started) Friends.tick(g)
}

function hud() {
  const g = game
  // Free Ride has no finish screen. Save each new personal best as it happens.
  if (g.mode === 'free' && g.score > best) {
    best = g.score
    $('record').textContent = digits(best)
    try {
      localStorage.setItem('quad.free.best', best)
    } catch {}
  }
  const eventName = g.event?.name || ''
  const showTarget = g.daily || (g.invite && !g.beaten)
  for (const [id, value] of Object.entries({
    score: digits(g.score),
    hits: String(g.hits),
    combo: Math.max(1, g.combo) + '×',
    routeLabel: eventName && !showTarget ? '' : Friends.hud(g),
    eventName,
  })) {
    if ($(id).textContent !== value) $(id).textContent = value
  }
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
  Guide.radar(g)
  for (const e of g.effects) {
    if (!['points', 'word', 'bang'].includes(e.type)) continue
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
    } else if (e.type === 'word')
      label(e.text, clamp(x + 98, 78, W - 78), y - 92 + 31 * k, 25, 'white', -0.14)
    else label(e.text, clamp(x - 86, 80, W - 80), y - 90 + 55 * k, 20 + 5 * k, e.color, -0.06)
    ctx.globalAlpha = 1
  }
  if (p.speed > 20) {
    ctx.strokeStyle = '#ffffff9e'
    ctx.lineWidth = 2
    for (let i = 0; i < 23; i++) {
      const a = i * 2.4,
        r = 0.41 + ((i * 0.37 + g.elapsed * 2.45) % 1) * 0.18
      ctx.beginPath()
      ctx.moveTo(W * (0.5 + r * Math.cos(a)), H * (0.5 + r * Math.sin(a)))
      ctx.lineTo(W * (0.5 + (r + 0.12) * Math.cos(a)), H * (0.5 + (r + 0.12) * Math.sin(a)))
      ctx.stroke()
    }
  }
  if (g.track) raceGuide(g)
  if (state === 'play' && g.started) Replay.sample(g)
}
let last = 0
function frame(now) {
  const previous = last
  const dt = clamp((now - last) * 0.001, 0, 0.08)
  last = now
  if (state === 'play') {
    const wallSeconds = Math.max(0, (now - previous) * 0.001)
    if (game.track && game.started) game.race += wallSeconds
    // Small steps keep boosted bikes from tunneling through a crowd.
    game.accumulator += dt
    while (game.accumulator >= 0.01 && !game.dailyDone) {
      update(0.01)
      game.accumulator -= 0.01
    }
    hud()
    render()
    if (game.track && game.gate === game.track.gates.length) finishRace()
    else if (game.dailyDone) finishDaily(game)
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
$('late').onclick = () => start('late')
$('learn').onclick = () => start('free', Campus.landmarks[0], true)
$('skip').onclick = closeLessons
$('explore').onclick = Guide.open
$('sound').onclick = toggleSound
$('pauseBtn').onclick = pause
$('again').onclick = () =>
  state === 'paused' ? resume() : start(game.mode, Campus.landmarks[0], false, game.invite)
$('switchView').onclick = () => {
  toggleView()
  resume()
}
$('home').onclick = () => changeState('title')
window.addEventListener('keydown', (e) => {
  if (Club.busy()) return
  if (state === 'map') {
    if (e.code === 'Escape' || (e.code === 'Tab' && e.target.tagName !== 'INPUT')) {
      e.preventDefault()
      Guide.close()
    }
    return
  }
  if (e.code === 'Tab' && state === 'play') {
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
  if (e.code === 'KeyG') {
    Club.open('bikes', state === 'play')
    return
  }
  if (e.code === 'KeyB' && ['play', 'paused', 'over'].includes(state)) {
    pause()
    Club.open('report')
    return
  }
  if (e.code === 'KeyJ' && state === 'play') game.player.jump = true
  if (e.code === 'KeyX' && state === 'play' && game.coach) {
    closeLessons()
    return
  }
  if (e.code === 'KeyC' && state === 'play') {
    toggleView()
  }
  if (e.code === 'KeyM') toggleSound()
  if (e.code === 'KeyF') fullscreen()
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (state === 'play') pause()
    else if (state === 'paused') resume()
  }
  if (e.code === 'Enter' || e.code === 'KeyR') {
    if (state === 'paused' && e.code === 'Enter') resume()
    else if ((state === 'play' || state === 'paused') && e.code === 'KeyR')
      start(game.mode, Campus.landmarks[0], false, game.invite)
    else if (state === 'over') start(game.mode, Campus.landmarks[0], false, game.invite)
    else if (state === 'title') start()
  }
  if (state === 'play') keys.add(e.code)
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('resize', resize)
// A second finger can toggle Boost while the first is steering.
$('boostKey').onpointerdown = (e) => {
  if (state === 'play' && e.button === 0) setTouchBoost(!touchBoost)
}
$('boostKey').onclick = (e) => {
  if (state === 'play' && e.detail === 0) setTouchBoost(!touchBoost)
}
for (const [id, key] of [
  ['hopKey', 'KeyJ'],
  ['driftKey', 'Space'],
]) {
  const button = $(id)
  button.onpointerdown = (e) => {
    button.setPointerCapture(e.pointerId)
    if (key === 'KeyJ') game.player.jump = true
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

function toggleView() {
  game.high = !game.orbit && !game.high
  game.orbit = false
  game.flyover = 0
  game.tilt = 0.79
  game.range = 78
  game.bearing = 0
}
// Drag around the rider or use the wheel to inspect the terrain and rooflines.
const worldCanvas = $('world')
let dragView
worldCanvas.addEventListener('pointerdown', (e) => {
  if (state !== 'play' || e.button !== 0) return
  worldCanvas.setPointerCapture(e.pointerId)
  dragView = { x: e.clientX, y: e.clientY, id: e.pointerId }
})
worldCanvas.addEventListener('pointermove', (e) => {
  if (state !== 'play' || dragView?.id !== e.pointerId) return
  if (!game.orbit && !game.high) {
    game.range = 13
    game.tilt = 0.38
  }
  game.orbit = true
  game.flyover = 0
  game.bearing -= (e.clientX - dragView.x) * 0.008
  game.tilt = clamp(game.tilt + (e.clientY - dragView.y) * 0.006, 0.23, 1.5)
  dragView.x = e.clientX
  dragView.y = e.clientY
})
worldCanvas.addEventListener('lostpointercapture', () => {
  dragView = null
})
worldCanvas.addEventListener(
  'wheel',
  (e) => {
    if (state !== 'play') return
    e.preventDefault()
    if (!game.orbit && !game.high) {
      game.range = 11
      game.tilt = 0.4
    }
    game.orbit = true
    game.flyover = 0
    game.range = clamp(game.range * Math.exp(e.deltaY * 0.0028), 7, 280)
    game.tilt = clamp(game.tilt + e.deltaY * 0.0007, 0.26, 1.46)
  },
  { passive: false },
)

$('startLabel').textContent = 'Free Ride'
$('start').disabled = false

Club.init()
