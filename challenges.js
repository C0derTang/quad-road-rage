'use strict'

// A challenge travels in a URL fragment. The server never needs a profile,
// a leaderboard, or even a copy of the ghost path.
const Friends = (() => {
  const dorms = ['Wilbur', 'Stern', 'FloMo', 'Roble']
  const safeName = (name) =>
    typeof name === 'string'
      ? name
          .slice(0, 14)
          .replace(/[^\p{L}\p{N} ._'-]/gu, '')
          .trim()
      : ''
  const scoreOK = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 999999999999
  function read(key) {
    try {
      return JSON.parse(localStorage.getItem('quad.' + key))
    } catch {
      return null
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem('quad.' + key, JSON.stringify(value))
    } catch {}
  }
  const saved = read('profile')
  const rider = { name: safeName(saved?.name), dorm: dorms.includes(saved?.dorm) ? saved.dorm : '' }
  const profile = () => ({ ...rider })
  const name = () => rider.name || 'Anon'
  const scores = dorms.map(() => [0, ''])
  function merge(rows) {
    if (!Array.isArray(rows)) return
    for (let i = 0; i < dorms.length; i++) {
      const row = rows[i]
      if (Array.isArray(row) && scoreOK(row[0]) && row[0] > scores[i][0])
        scores[i] = [row[0], safeName(row[1]) || 'Anon']
    }
  }
  merge(read('dorms.v1'))
  function board() {
    return scores
      .map(([score, name], i) => ({ dorm: dorms[i], name, score }))
      .sort((a, b) => b.score - a.score)
  }

  function save(nickname, dorm, g) {
    rider.name = safeName(nickname)
    rider.dorm = dorms.includes(dorm) ? dorm : ''
    write('profile', rider)
    if (g) record(g)
  }
  function record(g) {
    if (g.mode !== 'free' || !scoreOK(g.score) || !g.score) return
    const i = dorms.indexOf(rider.dorm)
    // Let riders correct a dorm or nickname on the report without crediting
    // one ride to multiple dorms or changing someone else's tied record.
    const claim = g.claim
    if (claim && claim.index !== i) {
      if (scores[claim.index] === claim.row) {
        scores[claim.index] = claim.previous
        write('dorms.v1', scores)
      }
      g.claim = null
    }
    if (i < 0) return
    const row = scores[i]
    if (row[0] < g.score || (g.claim?.row === row && row[0] === g.score && row[1] !== name())) {
      const previous = g.claim?.row === row ? g.claim.previous : row
      scores[i] = [g.score, name()]
      g.claim = { index: i, previous, row: scores[i] }
      write('dorms.v1', scores)
    }
  }

  // The campus day changes at midnight in California for every rider.
  const calendar = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  function today() {
    const [m, d, y] = calendar.format(new Date()).split('/')
    return Number(y + m + d)
  }
  const assignments = [
    ['Office Hours', 'hits', 26, 'bonks'],
    ['Grade Inflation', 'score', 18000, 'points'],
    ['Group Project', 'maxCombo', 14, 'combo'],
    ['Fountain Hopping', 'flips', 3, 'flips'],
    ['Tuition Hike', 'score', 30000, 'points'],
    ['Bike Parking', 'racks', 2, 'racks'],
    ['Waitlist', 'hits', 35, 'bonks'],
  ]
  function daily(day = today()) {
    const [title, stat, target, unit] = assignments[day % assignments.length]
    const last = read('daily.v1')
    const best = last?.day === day && Number.isFinite(last.time) && last.time > 0 ? last.time : 0
    return {
      day,
      title,
      stat,
      target,
      unit,
      goal:
        stat === 'flips'
          ? 'Land three flips off ramps or fountains.'
          : stat === 'racks'
            ? 'Smash two bike racks at speed.'
            : 'Race to ' + target + (stat === 'maxCombo' ? '× combo' : ' ' + unit),
      best,
    }
  }

  // Four bytes per sample. Two 12-bit quarter-metre coordinates cover
  // campus, leaving eight bits for heading. Thin long rides by powers of
  // two to keep both the link and the in-memory path bounded.
  const maxSamples = 228
  const revolution = Math.PI * 2
  function point(p) {
    return { x: p.x, y: p.y, angle: p.angle }
  }
  function pack(path) {
    let bytes = ''
    for (const { x, y, angle } of path) {
      const a = Math.round((x + 550) * 4),
        b = Math.round((y + 450) * 4)
      bytes += String.fromCharCode(
        a >> 4,
        ((a & 15) << 4) | (b >> 8),
        b & 255,
        Math.round((angle * 256) / revolution) & 255,
      )
    }
    return bytes
  }
  function unpack(bytes) {
    if (bytes.length % 4 || bytes.length > maxSamples * 4) return null
    const path = []
    for (let i = 0; i < bytes.length; i += 4) {
      const mid = bytes.charCodeAt(i + 1)
      const x = ((bytes.charCodeAt(i) << 4) | (mid >> 4)) / 4 - 550
      const y = (((mid & 15) << 8) | bytes.charCodeAt(i + 2)) / 4 - 450
      const angle = (bytes.charCodeAt(i + 3) * revolution) / 256
      if (x < -530 || x > 340 || y < -435 || y > 90) return null
      path.push({ x, y, angle })
    }
    return path
  }
  function sample(run, p, t) {
    // Late to Class uses a wall clock, which can skip a few samples during
    // a hit stop. Fill those gaps without shifting the rest of the replay.
    while (t + 1e-6 >= run.path.length * run.stride) {
      if (run.path.length === maxSamples) {
        run.path = run.path.filter((_, i) => !(i % 2))
        run.stride *= 2
      }
      run.path.push(point(p))
    }
  }
  function ghost(invite, t) {
    if (!invite || t > invite.time) return null
    const index = t / invite.stride,
      i = Math.floor(index)
    const a = invite.path[i],
      b = invite.path[i + 1] || a
    if (!a || Math.hypot(b.x - a.x, b.y - a.y) > invite.stride * 42 + 1) return null
    return {
      x: approach(a.x, b.x, index - i),
      y: approach(a.y, b.y, index - i),
      angle: a.angle + diff(b.angle, a.angle) * (index - i),
      step: t * 12,
      id: 0,
      air: 0,
      bike: true,
    }
  }
  const b64 = (bytes) => btoa(bytes).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
  const binary = (str) => atob(str.replaceAll('-', '+').replaceAll('_', '/'))
  const seconds = (t) => t.toFixed(2) + 's'
  const points = (n) => n.toLocaleString('en-US')
  function describe(challenge) {
    const { mode, time, score, name, seed } = challenge
    if (mode === 'free') return name + ' scored ' + points(score) + '. Beat that.'
    const title = mode === 'daily' ? daily(seed).title : 'Late to Class'
    return name + ' clocked ' + seconds(time) + ' in ' + title + '.'
  }

  function decode() {
    const hash = location.hash
    if (!hash.startsWith('#ride=') || hash.length > 2200) return null
    try {
      const [payload, route] = hash.slice(6).split('.')
      const data = JSON.parse(
        new TextDecoder().decode(Uint8Array.from(binary(payload), (c) => c.charCodeAt(0))),
      )
      const { mode, score, time, seed, stride, board } = data
      if (
        !Array.isArray(board) ||
        board.length !== dorms.length ||
        board.some((row) => !Array.isArray(row) || !scoreOK(row[0]) || typeof row[1] !== 'string')
      )
        return null
      if (mode === 'board') {
        isBoard = true
        merge(board)
        write('dorms.v1', scores)
        return null
      }
      if (
        !['free', 'late', 'daily'].includes(mode) ||
        !scoreOK(score) ||
        !Number.isFinite(time) ||
        time < 0 ||
        time > 1e6 ||
        !Number.isInteger(seed) ||
        seed < 1 ||
        seed > 0xffffffff ||
        !Number.isFinite(stride) ||
        stride < 0.1 ||
        stride > 1e5
      )
        return null
      if (mode === 'daily' && (seed < 20260101 || seed > 99991231)) return null
      const path = unpack(binary(route))
      const p = path?.[0]
      if (!p || !Campus.valid(p.x, p.y, 0.6)) return null
      const invitation = {
        mode,
        score,
        time,
        seed,
        stride,
        path,
        name: safeName(data.name) || 'Anon',
        start: [p.x, p.y, p.angle],
      }
      invitation.title = describe(invitation)
      invitation.detail =
        mode === 'daily'
          ? daily(seed).goal
          : mode === 'late'
            ? 'Race their ghost through 13 gates.'
            : 'Follow their ghost or find your own line.'
      merge(board)
      write('dorms.v1', scores)
      return invitation
    } catch {
      return null
    }
  }
  let previousHash, invitation, isBoard
  function invite() {
    if (location.hash !== previousHash) {
      previousHash = location.hash
      isBoard = false
      invitation = decode()
    }
    return invitation
  }
  function accept() {
    const replay = invite()
    if (replay) start(replay.mode, Campus.landmarks[0], false, replay)
  }

  function init(g) {
    g.challenge = g.invite || null
    g.daily = g.mode === 'daily' ? daily(g.invite?.seed) : null
    g.initialSeed = g.seed = g.invite?.seed || g.daily?.day || 1 + Math.floor(Math.random() * 0xffffffff)
    g.run = { path: [], stride: 0.2 }
    g.ghost = ghost(g.invite, 0)
  }
  function clock(g) {
    return g.track ? g.race : g.rideTime
  }
  function progress(g) {
    return g.stats[g.daily.stat] ?? g[g.daily.stat]
  }
  function tick(g) {
    const t = clock(g)
    if (g.mode === 'free' && rider.dorm && g.score > scores[dorms.indexOf(rider.dorm)][0]) record(g)
    sample(g.run, g.player, t)
    g.ghost = ghost(g.invite, t)
    if (g.mode === 'free' && g.invite && !g.beaten && g.score > g.invite.score) {
      g.beaten = true
      Mayhem.say(g, 'You beat ' + g.invite.name + '!', 6)
    }
    if (g.daily && !g.dailyDone && progress(g) >= g.daily.target) g.dailyDone = Math.max(0.01, t)
    return !!g.dailyDone
  }
  function finish(g) {
    record(g)
    if (g.dailyDone && (!g.daily.best || g.dailyDone < g.daily.best)) {
      g.daily.best = g.dailyDone
      g.daily.pb = true
      if (g.daily.day === today()) write('daily.v1', { day: g.daily.day, time: g.dailyDone })
    }
  }
  function status(g) {
    if (g.invite && (g.dailyDone || (g.track && g.gate === g.track.gates.length))) {
      const delta = Math.round(((g.dailyDone || g.race) - g.invite.time) * 100)
      if (delta === 0) return 'Tied ' + g.invite.name + '!'
      return (delta < 0 ? 'Beat ' : 'Behind ') + g.invite.name + ' by ' + seconds(Math.abs(delta) / 100)
    }
    if (g.dailyDone) {
      return g.daily.pb ? 'New daily best!' : 'Best ' + seconds(g.daily.best)
    }
    if (g.daily) return g.daily.goal + (g.invite ? ' · Beat ' + seconds(g.invite.time) : '')
    if (g.beaten) return 'Beat ' + g.invite.name + ' by ' + points(g.score - g.invite.score) + ' points!'
    return g.invite?.title || ''
  }
  function hud(g) {
    if (g.daily) {
      const { stat, unit, target } = g.daily
      const goal = stat === 'score' ? target + ' pts' : progress(g) + '/' + target + ' ' + unit
      return g.started ? goal + ' · ' + g.rideTime.toFixed(1) + 's' : goal
    }
    if (g.track) return seconds(g.race)
    if (g.invite && !g.beaten) return 'Beat ' + points(g.invite.score)
    return Campus.district(g.player.x, g.player.y)
  }
  function challenge(g) {
    if (!g?.run || (g.mode === 'daily' && !g.dailyDone) || (g.track && g.gate < g.track.gates.length))
      return { mode: 'board' }
    return {
      mode: g.mode,
      name: name(),
      score: g.score,
      time: Math.round((g.dailyDone || clock(g)) * 1000) / 1000,
      seed: g.initialSeed,
      stride: g.run.stride,
    }
  }
  function link(g) {
    if (g) record(g)
    const data = challenge(g)
    data.board = scores
    const payload = b64(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data))))
    const path = data.mode === 'board' ? '' : b64(pack(g.run.path.length ? g.run.path : [g.player]))
    const home =
      location.protocol === 'file:'
        ? 'https://c0dertang.github.io/quad-road-rage/'
        : location.origin + location.pathname
    return home + '#ride=' + payload + (path ? '.' + path : '')
  }
  function message(g) {
    const data = challenge(g)
    return data.mode === 'board'
      ? 'Quad Road Rage · Can your dorm top the board?'
      : describe(data) + ' Quad Road Rage'
  }
  return {
    init,
    tick,
    finish,
    hud,
    status,
    daily,
    dorms,
    save,
    profile,
    board,
    link,
    message,
    invite,
    accept,
    canChallenge: (g) => challenge(g).mode !== 'board',
    boardLink: () => {
      invite()
      return isBoard
    },
  }
})()
