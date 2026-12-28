// World X/Z coordinates in metres. In the simulation Z is called y.
const Campus = (() => {
  const water = MapData.fields.filter(([k]) => k === 'water' || k === 'swimming_pool')
  const bounds = [-1520, -1700, 1680, 1340]
  const { buildings, roads, fields, trees, fountains } = MapData
  const props = [],
    edges = [],
    lanes = [],
    grid = new Map()
  const key = (x, y) => Math.floor(x / 32) * 1000 + Math.floor(y / 32)
  function index(obj, x1, y1, x2, y2) {
    for (let i = Math.floor(x1 / 32); i <= Math.floor(x2 / 32); i++)
      for (let j = Math.floor(y1 / 32); j <= Math.floor(y2 / 32); j++) {
        const k = i * 1000 + j
        if (!grid.has(k)) grid.set(k, [])
        grid.get(k).push(obj)
      }
  }
  function edge(x, y, u, v, r = 0, lowRim = false) {
    const dx = u - x,
      dy = v - y,
      d = dx * dx + dy * dy
    const e = { x, y, dx, dy, d, r, lowRim }
    index(
      e,
      Math.min(x, u) - r - 3,
      Math.min(y, v) - r - 3,
      Math.max(x, u) + r + 3,
      Math.max(y, v) + r + 3,
    )
    edges.push(e)
    return e
  }
  function distance(e, x, y) {
    const t = e.d ? Math.max(0, Math.min(1, ((x - e.x) * e.dx + (y - e.y) * e.dy) / e.d)) : 0
    return [x - e.x - t * e.dx, y - e.y - t * e.dy]
  }
  function blocked(x, y, r, wallsOnly = false) {
    for (const e of grid.get(key(x, y)) || []) {
      if (wallsOnly && e.r > 0) continue
      const [dx, dy] = distance(e, x, y)
      if (dx * dx + dy * dy < (r + e.r) ** 2) return true
    }
    return false
  }
  // Visit crossing walls along a horizontal ray. The collision grid indexes
  // each edge with a three-metre margin, so only a few cells need testing.
  function sightline(x, y, u, v, reach, visit) {
    let previous
    for (let i = 0; i <= reach + 2; i += 3) {
      const cell = grid.get(key(x + i * u, y + i * v))
      if (cell === previous) continue
      previous = cell
      for (const e of cell || []) {
        if (!e.building) continue
        const cross = u * e.dy - v * e.dx
        if (Math.abs(cross) < 1e-6) continue
        const dx = e.x - x,
          dy = e.y - y
        const t = (dx * v - dy * u) / cross
        const d = (dx * e.dy - dy * e.dx) / cross
        if (t >= 0 && t <= 1 && d > 0 && d < reach) visit(e.building, d)
      }
    }
  }
  function resolve(b, r) {
    let bumped = false
    for (const e of grid.get(key(b.x, b.y)) || []) {
      const [dx, dy] = distance(e, b.x, b.y)
      const d2 = dx * dx + dy * dy
      if (d2 >= (r + e.r) ** 2) continue
      const d = Math.sqrt(d2),
        nx = d ? dx / d : 1,
        ny = d ? dy / d : 0
      // Let a tire skim the outer planter lip. Keep the planted center solid.
      if (
        e.lowRim &&
        b.id === 0 &&
        b.speed > 5 &&
        d > e.r + 0.12 &&
        Math.abs(b.vx * nx + b.vy * ny) < 0.6 * b.speed
      ) {
        b.rim = true
        continue
      }
      b.x += nx * (r + e.r - d)
      b.y += ny * (r + e.r - d)
      if (b.id === 0) {
        const speed = b.vx * nx + b.vy * ny
        if (speed < 0) {
          b.vx -= nx * speed * 1.28
          b.vy -= ny * speed * 1.28
          if (speed < -9) {
            game.shake = 4
            tone(115, 46, 0.16, 0.31)
          }
        }
      }
      bumped = true
    }
    const x = clamp(b.x, bounds[0], bounds[2]),
      y = clamp(b.y, bounds[1], bounds[3])
    if (x !== b.x || y !== b.y) {
      if (b.id === 0) {
        if (b.x !== x) b.vx *= -0.4
        if (b.y !== y) b.vy *= -0.4
      }
      b.x = x
      b.y = y
      bumped = true
    }
    return bumped
  }
  function ring(a, fn) {
    for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) fn(a[j], a[j + 1], a[i], a[i + 1])
  }
  function inside(a, x, y) {
    let inPoly = false
    ring(a, (u, v, s, t) => {
      if (v > y !== t > y && x < ((s - u) * (y - v)) / (t - v) + u) inPoly = !inPoly
    })
    return inPoly
  }
  function extents(a) {
    let x = Infinity,
      y = Infinity,
      u = -Infinity,
      v = -Infinity
    for (let i = 0; i < a.length; i += 2) {
      x = Math.min(x, a[i])
      y = Math.min(y, a[i + 1])
      u = Math.max(u, a[i])
      v = Math.max(v, a[i + 1])
    }
    return [x, y, u, v]
  }
  function near(box, x, y, r) {
    return box[0] < x + r && box[1] < y + r && box[2] > x - r && box[3] > y - r
  }
  function valid(x, y, r = 1) {
    if (
      x < bounds[0] + 3 ||
      x > bounds[2] - 3 ||
      y < bounds[1] + 3 ||
      y > bounds[3] - 3 ||
      blocked(x, y, r)
    )
      return false
    if (water.some(([, a, box]) => near(box, x, y, r) && inside(a, x, y))) return false
    return !buildings.some(
      ([, h, a, holes, box]) =>
        near(box, x, y, 1) && inside(a, x, y) && !holes.some((h) => inside(h, x, y)),
    )
  }
  function clearSpot(x, y) {
    if (valid(x, y, 1.6)) return [x, y]
    for (let r = 2; r < 260; r += 2) {
      for (let i = 0; i < 20; i++) {
        const u = x + r * Math.cos(i * 2.4),
          v = y + r * Math.sin(i * 2.4)
        if (valid(u, v, 1.6)) return [u, v]
      }
    }
    return [0, -18]
  }
  const rectangle = (x, y, w, d) => [x, y, x + w, y, x + w, y + d, x, y + d]
  const addBlock = (x, y, w, d, h = 8, type = 'arcade') =>
    buildings.push(['', h, rectangle(x, y, w, d), [], null, type])
  // Breaks between the colonnades leave the pedestrian gateways rideable.
  for (const s of [-1, 1]) {
    for (const [a, b] of [
      [6, 84],
      [96, 146],
    ]) {
      addBlock(s > 0 ? a : -b, -58, b - a, 20)
      addBlock(s > 0 ? a : -b, 38, b - a, 20)
    }
    for (const y of [-36, 5]) addBlock(s > 0 ? 89 : -110, y, 21, 31)
    for (const y of [-122, -72]) addBlock(s > 0 ? 115 : -146, y, 31, 42, 12)
    for (const x of [13, 79]) addBlock(s > 0 ? x : -x - 57, -123, 57, 21, 12)
    addBlock(s > 0 ? 49 : -73, -99, 24, 34, 11)
    addBlock(s > 0 ? 115 : -147, 7, 32, 48, 11)
    addBlock(s > 0 ? 122 : -147, -31, 25, 25, 11)
  }
  addBlock(-17, 37, 34, 47, 17, 'church')
  addBlock(265, -99, 20, 20, 77, 'tower')
  for (let j = 0; j < 32; j++) {
    if (j % 8 === 0) continue
    const pts = []
    for (const [i, r] of [
      [j, 1],
      [j + 1, 1],
      [j + 1, 0.66],
      [j, 0.66],
    ]) {
      const a = (i * Math.PI) / 16
      pts.push(582 + 99 * r * Math.cos(a), -965 + 109 * r * Math.sin(a))
    }
    buildings.push(['', 18, pts, [], null, 'stadium'])
  }
  for (const b of buildings) {
    b[4] = extents(b[2])
    for (const a of [b[2], ...b[3]])
      ring(a, (x, y, u, v) => {
        edge(x, y, u, v).building = b
      })
  }
  for (const f of fields) {
    f[2] = extents(f[1])
    if (f[0] === 'water' || f[0] === 'swimming_pool') {
      ring(f[1], edge)
    }
  }
  roads.push(
    ['Lasuen Mall', 7, [128.7, 296.3, 128, 331]],
    ['White Plaza', 5, [129, 232, 149, 191]],
    ['Main Quad', 7, [-170, 0, 170, 0]],
    ['Main Quad', 7, [0, -39, 0, 32]],
  )
  for (const road of roads) {
    const [name, w, a] = road
    road.push(extents(a))
    for (let i = 2; i < a.length; i += 2) {
      const x = a[i - 2],
        y = a[i - 1],
        u = a[i],
        v = a[i + 1]
      const len = Math.hypot(u - x, v - y)
      if (len < 1) continue
      lanes.push({ x, y, u, v, len, w, name, angle: Math.atan2(v - y, u - x) })
    }
  }
  function prop(type, x, y, r) {
    // Keep the approaches to the three entrance plazas clear.
    if (
      (type === 'oak' || type === 'rack' || type === 'bench') &&
      ((x > 152 && x < 204 && Math.abs(y) < 8.5) ||
        (x > -179 && x < -134 && Math.abs(y + 582) < 7) ||
        (y < -501 && y > -547 && Math.abs(x - 198) < 11))
    )
      return
    if (type === 'cypress' && x > 130 && x < 138 && y > 207 && y < 220) return
    if (type === 'oak' && x > 140 && x < 152 && y > 174 && y < 207) return
    props.push({ x, y, type })
    if (r) edge(x, y, x, y, r, type === 'garden')
  }
  for (const [x, y] of [
    [137, 269],
    [153, 269],
    [151, 232],
    [171, 233],
    [172, 270],
  ])
    edge(x, y, x, y, 0.44)
  edge(135.5, 229, 135.5, 240, 0.54)
  prop('fountain', 184, 0, 2.2)
  for (const [x, y] of fountains) prop('fountain', x, y, 2.2)
  for (const [x, y] of trees) {
    if ((Math.abs(x) < 97 && Math.abs(y) < 52) || (Math.abs(x) < 19 && y < -145)) continue
    if (x > 553 && x < 614 && y < -905 && y > -1024) continue
    prop('oak', x, y, 0.29)
  }
  for (let i = 0; i < 87; i++) {
    let y = -1595 + i * 18
    for (let s of [-1, 1]) {
      let x = s * (y > -414 ? 76 : 12)
      prop('palm', x, y, 0.33)
    }
  }
  for (const s of [-1, 1]) {
    for (const x of [-72, -34, -14, 14, 34, 72]) {
      prop('garden', x, 15 * s, 3.1)
      prop('bench', x + 5 * s, 15 * s, 0.9)
    }
    for (const x of [-80, -54, -26, 26, 54, 80]) prop('palm', x, 30 * s, 0.33)
    for (const x of [-62, -24, 24, 62]) prop('rack', x, 34 * s, 1.1)
    for (const x of [-53, 53]) prop('fountain', x, 14 * s, 2.2)
    for (let y = -150; y > -410; y -= 16) prop('palm', s * 70, y, 0.3)
  }
  for (let i = 0; i < lanes.length; i += 7) {
    const { x, y, w, angle } = lanes[i]
    if (
      (Math.abs(x) < 155 && Math.abs(y) < 130) ||
      (Math.abs(x) < 58 && y < -190) ||
      Math.hypot(x - 582, y + 965) < 78
    )
      continue
    const u = x - Math.sin(angle) * (w * 0.5 + 2.1),
      v = y + Math.cos(angle) * (w * 0.5 + 2.1)
    if (!blocked(u, v, 2)) prop(i % 5 === 0 ? 'bench' : i % 5 === 2 ? 'rack' : 'oak', u, v, 0.34)
  }
  // Extend landscaping along mapped streets beyond the academic core.
  for (let i = 0; i < lanes.length; i += 3) {
    const { x, y, w, angle, len } = lanes[i]
    if (
      len < 7 ||
      Math.hypot(x - 582, y + 965) < 78 ||
      (Math.abs(x) < 155 && Math.abs(y) < 144) ||
      (Math.abs(x) < 62 && y < 0)
    )
      continue
    const side = i % 2 ? 1 : -1
    const u = x - Math.sin(angle) * (w * 0.5 + 2.5) * side,
      v = y + Math.cos(angle) * (w * 0.5 + 2.5) * side
    if (!blocked(u, v, 2.7)) prop(i % 5 === 0 ? 'lamp' : i % 4 === 0 ? 'cypress' : 'oak', u, v, 0.28)
  }
  // Low stone thresholds. Collision and rendering consume exactly the same lines.
  // Keep them separate from walls, water and other solid obstacles.
  const curbs = [
    [-6, -38, 6, -38],
    [-13, -123, 13, -123],
    [-89, -5, -89, 5],
    [89, -5, 89, 5],
    [84, 38, 96, 38],
    [-96, 38, -84, 38],
    [84, 58, 96, 58],
    [-96, 58, -84, 58],
    [116, 275, 177, 275],
    [116, 228, 177, 228],
    [132, 190, 156, 190],
    [140, 139, 155, 139],
    [80, 127, 80, 141],
    [110, 113, 110, 126],
    [152, -5, 152, 5],
    [123, 236, 123, 263],
    [158, 236, 158, 263],
    [-12, -418, 12, -418],
    [-12, -158, 12, -158],
  ]
  function crossesCurb(x, y, u, v) {
    for (const [a, b, c, d] of curbs) {
      const vertical = a === c
      const start = vertical ? x - a : y - b,
        end = vertical ? u - a : v - b
      if (start < 0 === end < 0) continue
      const t = start / (start - end)
      const along = vertical ? y + (v - y) * t : x + (u - x) * t
      if (along >= (vertical ? b : a) - 0.35 && along <= (vertical ? d : c) + 0.35) return true
    }
    return false
  }
  function localLanes(x, y, r) {
    return lanes.filter(
      (l) =>
        Math.min(l.x, l.u) < x + r &&
        Math.max(l.x, l.u) > x - r &&
        Math.min(l.y, l.v) < y + r &&
        Math.max(l.y, l.v) > y - r,
    )
  }
  function district(x, y) {
    if (Math.hypot(x - 275, y + 89) < 74) return 'Hoover Tower'
    if (Math.abs(x) < 21 && y >= -11 && y < 38) return 'Memorial Church'
    if (x > 113 && x < 165 && y > 202 && y < 293) return 'White Plaza'
    if (x > 138 && x < 162 && y > 30 && y <= 202) return 'Lasuen Mall'
    if (x > 78 && x < 139 && y > 112 && y < 132) return 'Escondido Mall'
    if (x > 79 && x < 98 && y > 36 && y < 112) return 'Main Quad'
    if (x > 168 && x < 188 && y > 235 && y < 269) return 'Bookstore'
    if (y < -414 && Math.abs(x) < 26) return 'Palm Drive'
    if (y < -132 && y >= -414 && Math.abs(x) < 79) return 'The Oval'
    return nearest(x, y).name
  }
  const landmarks = [
    ['Main Quad', 0, -21, 90],
    ['Memorial Church', -8, -9, 80],
    ['The Oval', 0, -267, -90],
    ['Palm Drive', 0, -855, 90],
    ['Hoover Tower', 217, -189, 49],
    ['Green Library', 163, -4, 6],
    ['White Plaza', 118, 264, -32],
    ['Tresidder Union', 87, 330, 180],
    ['Meyer Green', 296, 131, 180],
    ['Engineering Quad', -316, -17, 90],
    ['West Campus', -548, 312, -90],
    ['Lake Lagunita', -334, 501, 90],
    ['Red Barn', -1091, 630, 90],
    ['Cantor Arts Center', -146, -582, 180],
    ['Bing Concert Hall', 197, -511, -90],
    ['Medical Center', -704, -543, -90],
    ['Stanford Stadium', 582, -965, -90],
    ['Maples Pavilion', 769, -388, -90],
    ['Sunken Diamond', 912, -744, 180],
    ['Business School', 684, -178, 0],
    ['East Campus', 586, 201, 180],
    ['Escondido Village', 1324, -132, -90],
    ['Rains Houses', 1150, 369, -90],
    ['Faculty Housing', 623, 788, 0],
    ['Stanford West', -1140, -961, -90],
  ].map(([name, x, y, angle]) => {
    const [u, v] = clearSpot(x, y)
    return { name, x: u, y: v, angle: (angle * Math.PI) / 180 }
  })
  function nearest(x, y) {
    if (Math.abs(x) < 20 && y < -420) return landmarks[3]
    if (Math.abs(x) < 85 && Math.abs(y) < 38) return landmarks[0]
    if (x >= 109 && x <= 179 && y >= 210 && y <= 295) return landmarks[6]
    let result = null,
      d = Infinity
    for (let l of landmarks) {
      const t = (l.x - x) ** 2 + (l.y - y) ** 2
      if (t < d) {
        d = t
        result = l
      }
    }
    return result
  }
  const colors = {
    park: '#93b354',
    grass: '#91b157',
    pitch: '#6ebb68',
    water: '#60cce0',
    swimming_pool: '#57cbe5',
    wood: '#73ae53',
    scrub: '#8cc457',
    garden: '#79ba49',
    parking: '#aaa7a0',
    golf_course: '#92cc62',
    track: '#ce7d56',
    plaza: '#f3ce9b',
  }
  function path(c, a) {
    c.beginPath()
    c.moveTo(a[0], a[1])
    for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1])
  }
  function paint(c, x, y, r, atlas = false) {
    c.fillStyle = '#9cb65e'
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
    for (const [kind, a, box] of fields) {
      if (!near(box, x, y, r + 2)) continue
      path(c, a)
      c.fillStyle = colors[kind]
      c.fill()
      if (kind === 'pitch') {
        c.strokeStyle = '#f3f2c1'
        c.lineWidth = 0.3
        c.closePath()
        c.stroke()
      }
    }
    c.lineJoin = c.lineCap = 'round'
    const nearby = atlas ? roads : roads.filter((b) => near(b[3], x, y, r + 10))
    for (const pass of [0, 1, 2]) {
      for (const [name, w, a] of nearby) {
        if (pass === 2 && w < 9) continue
        path(c, a)
        c.lineWidth = pass === 2 ? 0.17 : w + (pass ? 0 : 0.65)
        c.strokeStyle =
          pass === 2
            ? '#ffdf8a'
            : !pass
              ? '#cfb480'
              : w >= 8
                ? '#888995'
                : w === 6
                  ? '#ccb8a3'
                  : '#e0caae'
        if (pass === 2) c.setLineDash([3, 3])
        c.stroke()
      }
    }
    c.setLineDash([])
    // Paving, brick borders and inset lawns around the Claw and Lasuen Mall.
    c.fillStyle = '#b7654e'
    c.fillRect(115, 226, 63, 51)
    c.fillStyle = '#dec8ad'
    c.fillRect(116, 227, 61, 49)
    for (const y of [227, 263]) {
      c.fillStyle = '#ac5a44'
      c.fillRect(132, y, 24, 13)
      c.fillStyle = '#84aa5a'
      c.fillRect(132.45, y + 0.45, 23.1, 12.1)
    }
    c.fillStyle = '#a3523a'
    for (const i of [122, 135, 158, 166]) c.fillRect(i, 227, 0.24, 48)
    c.fillStyle = '#4babb4'
    c.beginPath()
    c.arc(148, 250.25, 6.5, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#d5b899'
    c.fillRect(-98, -40, 196, 80)
    c.fillStyle = '#e3c9a8'
    c.fillRect(-6, -41, 12, 80)
    c.fillRect(-96, -4, 192, 8)
    c.fillStyle = '#739743'
    c.beginPath()
    c.ellipse(-3, -294, 42, 87, 0, 0, Math.PI * 2)
    c.fill()
    c.save()
    c.font = 'bold 60px Georgia'
    c.textAlign = 'center'
    c.strokeStyle = '#fff6df'
    c.lineWidth = 3
    c.strokeText('S', -3, -270)
    c.fillStyle = '#b42832'
    c.fillText('S', -3, -270)
    c.restore()
    c.fillStyle = '#55af64'
    c.fillRect(552, -1016, 60, 102)
    c.fillStyle = '#ffffffaa'
    for (let i = 0; i <= 10; i++) c.fillRect(552, -1016 + 10 * i, 60, 0.26)
    if (atlas) {
      for (const [, h, a, holes] of buildings) {
        path(c, a)
        c.fillStyle = '#cd7452'
        c.strokeStyle = '#a25d47'
        c.lineWidth = 1
        c.closePath()
        c.stroke()
        c.fill()
        for (const hole of holes) {
          path(c, hole)
          c.fillStyle = '#f4ca96'
          c.fill()
        }
      }
    }
  }
  return {
    bounds,
    props,
    buildings,
    fields,
    edges,
    landmarks,
    nearest,
    district,
    clearSpot,
    blocked,
    sightline,
    resolve,
    localLanes,
    curbs,
    crossesCurb,
    paint,
    near,
    ring,
    valid,
  }
})()
