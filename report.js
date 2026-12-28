'use strict'

// The "office" that issues these tickets has no connection to the university.
const Report = (() => {
  const ink = '#131936',
    paper = '#fff7dd',
    red = '#b72137',
    gold = '#ffdc32'
  const count = (n) => n.toLocaleString('en-US')

  function finding(g) {
    const { bikers, tours, buses, racks, flips, tricks } = g.stats
    if (g.maxCombo >= 50) return 'The Farm has entered the transfer portal.'
    if (buses) return 'The Marguerite now stops when YOU wave.'
    if (g.maxCombo >= 20) return 'Bike safety is now a four-unit class.'
    if (tours >= 2) return 'Admissions has moved all tours to Zoom.'
    if (flips) return 'Great rotation. Wrong kind of spin class.'
    if (racks) return 'The bike rack has requested a room change.'
    if (tours) return 'One parent just put down a deposit at Cal.'
    if (bikers >= 3) return 'Your bike lane is now a flight path.'
    if (g.maxCombo >= 5) return 'Congrats. You just founded a carpool.'
    if (g.near >= 3) return 'Your brake pads are on a gap year.'
    if (g.mode === 'late' && g.gate === g.track.gates.length) return 'You made it. Lecture was on Zoom.'
    if (bikers) return 'One bike is now studying abroad.'
    if (g.hits) return 'Your last bonk added you on LinkedIn.'
    if (tricks) return 'You can list that under extracurriculars.'
    return 'No witnesses. Suspiciously good behavior.'
  }

  // A miniature of the arcade and Hoover Tower on a six-pixel grid.
  function skyline(c) {
    c.save()
    c.scale(6, 6)
    const rect = (fill, ...bounds) => {
      c.fillStyle = fill
      c.fillRect(...bounds)
    }
    const terracotta = '#c53635',
      sandstone = '#ffd092'
    const sky = c.createLinearGradient(0, 0, 0, 46)
    sky.addColorStop(0, '#4281db')
    sky.addColorStop(0.52, '#ff9d86')
    sky.addColorStop(1, '#ffe889')
    rect(sky, 0, 0, 180, 46)
    for (let y = -13; y <= 13; y++) {
      const r = Math.round(Math.sqrt(176 - y * y))
      rect('#ffeb8a', 143 - r, 21 + y, 2 * r, 1)
    }
    for (const [x, y] of [
      [2, 7],
      [79, 11],
      [105, 5],
      [119, 22],
      [151, 15],
      [47, 28],
    ]) {
      rect('#ffe4ca', x, y, 29, 1)
      rect('#ffe4ca', x + 5, y - 1, 14, 1)
      rect('#ffe4ca', x + 8, y - 2, 5, 1)
    }
    for (let i = 0; i < 60; i++) {
      const h = Math.round(16 + 3 * Math.sin(i / 5) + Math.sin(i * 2.3))
      rect('#b56b83', i * 3, 46 - h, 3, h)
    }
    rect('#d47d59', 137, 11, 12, 32)
    rect(sandstone, 137, 11, 9, 32)
    for (let i = 0; i < 5; i++) rect('#974852', 141, 17 + 3 * i, 1, 1)
    rect(terracotta, 135, 13, 16, 1)
    rect(terracotta, 135, 8, 16, 1)
    rect(sandstone, 136, 9, 14, 4)
    for (let i = 0; i < 4; i++) rect(ink, 137 + 3 * i, 10, 2, 3)
    for (let i = 0; i < 5; i++) rect(terracotta, 141 - i, 3 + i, 4 + 2 * i, 1)
    rect(ink, 142, 1, 1, 2)
    rect(sandstone, 0, 36, 180, 10)
    for (let i = 0; i < 4; i++) rect(i === 3 ? '#9d2639' : terracotta, 3 - i, 33 + i, 174 + i * 2, 1)
    for (let i = 0; i < 18; i++) {
      rect('#81374b', 2 + i * 10, 38, 6, 8)
      rect('#81374b', 1 + i * 10, 40, 8, 6)
      rect(ink, 3 + i * 10, 39, 5, 7)
      rect(ink, 2 + i * 10, 41, 7, 5)
    }
    for (const [x, y] of [
      [121, 24],
      [161, 19],
      [174, 26],
    ]) {
      rect(ink, x - 1, y, 2, 46 - y)
      for (const d of [-1, 1]) {
        for (let i = 0; i < 8; i++) {
          const u = x + d * i
          rect(ink, u, y - 1 + Math.round(i * (i - 6) * 0.19), 2, 2)
          if (i < 6) rect(ink, u, y + 1 + Math.round(i * i * 0.19), 2, 2)
          if (i < 5) rect(ink, u, y - 3 - i, 2, 3)
        }
      }
    }
    c.restore()
  }

  function draw(canvas, g, nickname, dorm) {
    canvas.width = 1080
    canvas.height = 1350
    const c = canvas.getContext('2d')
    const rect = (color, ...bounds) => {
      c.fillStyle = color
      c.fillRect(...bounds)
    }
    const text = (str, x, y, size, width, color = ink, align = 'left', font = 'Quad, monospace') => {
      c.font = size + 'px ' + font
      c.fillStyle = color
      c.textAlign = align
      c.textBaseline = 'middle'
      c.fillText(str, x, y, width)
    }
    const dash = (y) => {
      for (let x = 64; x < 1016; x += 26) rect('#938870', x, y, 14, 4)
      for (const x of [0, 1080]) {
        c.fillStyle = ink
        c.beginPath()
        c.arc(x, y, 20, 0, 2 * Math.PI)
        c.fill()
      }
    }
    const { bikers, tours, buses, racks } = g.stats
    const students = Math.max(0, g.hits - bikers)
    const damages = students * 85 + bikers * 429 + tours * 1200 + buses * 7800 + racks * 650
    const hearings = Math.ceil((g.hits + tours * 3 + buses * 7 + racks * 2) / 8)
    const district = Campus.district(g.player.x, g.player.y)
    const mode = { free: 'Free Ride', daily: 'Daily', late: 'Late to Class' }[g.mode]
    const seconds = g.mode === 'late' ? g.race : g.dailyDone ?? g.rideTime ?? g.elapsed
    const rider = [nickname || 'Mystery rider', dorm].filter(Boolean).join(' / ')
    const verdict = finding(g)
    rect(paper, 0, 0, 1080, 1350)
    skyline(c)
    rect(ink, 0, 276, 1080, 12)
    rect(ink, 52, 36, 308, 52)
    text('QUAD ROAD RAGE', 69, 65, 31, 437, gold)
    for (const [y, fill] of [
      [155, ink],
      [149, red],
      [143, paper],
    ]) {
      if (fill === ink) {
        c.font = '60px Quad, monospace'
        c.strokeStyle = ink
        c.lineWidth = 9
        for (const sy of [143, 155]) c.strokeText('INCIDENT REPORT', 50, sy, 630)
      }
      text('INCIDENT REPORT', 50, y, 60, 630, fill)
    }
    text(rider.toUpperCase(), 64, 352, 39, 600)
    text(mode.toUpperCase(), 1016, 352, 31, 330, red, 'right')
    text(district.toUpperCase(), 64, 406, 30, 600)
    text(seconds.toFixed(2) + 's', 1016, 406, 30, 330, ink, 'right')
    dash(454)
    text('SCORE', 64, 520, 32, 450)
    text('BEST COMBO', 1016, 520, 32, 420, ink, 'right')
    text(count(g.score), 58, 613, 104, 613, red)
    text(g.maxCombo + '×', 1016, 613, 88, 320, red, 'right')
    dash(701)
    const rows = [
      ['Students bonked', count(students)],
      ['Bikers launched', count(bikers)],
      ['Tour groups disrupted', count(tours)],
      ['Marguerites evaded', count(buses)],
      ['Estimated damages', '$' + count(damages)],
      ['Hearings pending', count(hearings)],
    ]
    for (const [i, [label, value]] of rows.entries()) {
      const y = 760 + 58 * i
      text(label.toUpperCase(), 64, y, 32, 648)
      text(value, 1016, y, 36, 279, i > 3 ? red : ink, 'right')
    }
    rect(ink, 0, 1103, 1080, 247)
    rect(gold, 0, 1111, 1080, 151)
    text('VERDICT', 540, 1153, 29, 820, red, 'center')
    text(verdict, 540, 1211, 46, 989, ink, 'center', 'Arial Black, sans-serif')
    text('c0dertang.github.io/quad-road-rage/', 540, 1308, 38, 969, paper, 'center', 'monospace')
    canvas.setAttribute(
      'aria-label',
      rider +
        ' · ' +
        count(g.score) +
        ' points · ' +
        g.maxCombo +
        '× combo. ' +
        rows.map(([k, v]) => k + ' ' + v).join(', ') +
        '. ' +
        verdict,
    )
    return verdict
  }
  return { draw }
})()
