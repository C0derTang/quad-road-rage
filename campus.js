// World X/Z coordinates in metres. In the simulation Z is called y.
const Campus = (() => {
  const water = MapData.fields.filter(([k]) => k === 'water' || k === 'swimming_pool')
  // One continuous perimeter. The narrow western link follows the mall
  // between Main Quad and the lawn in front of Huang Engineering Center.
  const boundary = [
    -22, -432, 22, -432, 72, -380, 91, -300, 85, -224, 108, -188, 312, -188, 334, -164, 334, -39, 306,
    -26, 167, -26, 167, 68, 145, 87, -145, 87, -166, 68, -166, 12, -276, 12, -289, 34, -289, 68, -316,
    82, -501, 82, -527, 56, -527, -62, -505, -84, -296, -84, -288, -16, -270, -10, -166, -10, -166, -147,
    -134, -165, -96, -187, -85, -224, -91, -300, -72, -380,
  ]
  const bounds = extents(boundary)
  const playable = (x, y) => inside(boundary, x, y)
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
      if (e.prop?.type === 'rack' && game?.broken?.has(e.prop)) continue
      if (b.id === 0 && e.prop && Tricks.contact(game, b, e.prop)) continue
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
    // Backstop for very large displacements or a squeeze between a wall
    // and the boundary. Ordinary impacts slide along the indexed rail.
    if (!playable(b.x, b.y)) {
      const [x, y] = clearSpot(b.x, b.y)
      b.x = x
      b.y = y
      b.vx = b.vy = 0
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
    if (!playable(x, y) || blocked(x, y, r)) return false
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
  ring(boundary, (x, y, u, v) => edge(x, y, u, v, 0.24))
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
  roads.push(['Main Quad', 7, [-170, 0, 170, 0]], ['Main Quad', 7, [0, -39, 0, 32]])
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
    // Keep the mall approach to the Engineering Quad and the east gate clear.
    if (
      ['oak', 'rack', 'bench', 'cypress', 'lamp'].includes(type) &&
      ((x > -365 && x < -348 && y >= 0 && y < 10) ||
        Math.hypot(x - 183, y + 175) < 9 ||
        (x > -470 && x < 203 && Math.abs(y) < 4.5) ||
        (Math.abs(x - 151) < 4.5 && y > -176 && y < 0) ||
        (Math.abs(y + 172) < 4.5 && x > 145 && x < 245))
    )
      return
    props.push({ x, y, type })
    if (r) edge(x, y, x, y, r, type === 'garden').prop = props[props.length - 1]
  }
  prop('fountain', 184, 0, 2.2)
  for (const [x, y] of fountains) prop('fountain', x, y, 2.2)
  for (const [x, y] of trees) {
    if ((Math.abs(x) < 97 && Math.abs(y) < 52) || (Math.abs(x) < 19 && y < -145)) continue
    prop('oak', x, y, 0.29)
  }
  for (let y = -641; y <= -47; y += 18) {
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
    if ((Math.abs(x) < 155 && Math.abs(y) < 130) || (Math.abs(x) < 58 && y < -190)) continue
    const u = x - Math.sin(angle) * (w * 0.5 + 2.1),
      v = y + Math.cos(angle) * (w * 0.5 + 2.1)
    if (!blocked(u, v, 2)) prop(i % 5 === 0 ? 'bench' : i % 5 === 2 ? 'rack' : 'oak', u, v, 0.34)
  }
  // Extend landscaping along mapped streets beyond the academic core.
  for (let i = 0; i < lanes.length; i += 3) {
    const { x, y, w, angle, len } = lanes[i]
    if (len < 7 || (Math.abs(x) < 155 && Math.abs(y) < 144) || (Math.abs(x) < 62 && y < 0)) continue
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
    [145, -122, 157, -122],
    [145, -42, 157, -42],
    [-155, -5, -155, 5],
    [-300, -5, -300, 5],
    [-403, -5, -403, 5],
    [152, -5, 152, 5],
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
  const landmarks = [
    ['Main Quad', 0, -21, 90],
    ['The Oval', 0, -402, 90],
    ['Hoover Tower', 183, -175, 43],
    ['Engineering Quad', -363, -23, 76],
  ].map(([name, x, y, angle]) => {
    const [u, v] = clearSpot(x, y)
    return { name, x: u, y: v, angle: (angle * Math.PI) / 180 }
  })
  function nearest(x, y) {
    if (x < -217) return landmarks[3]
    if (x > 166 || (x > 137 && y < -128)) return landmarks[2]
    if (y < -139 && Math.abs(x) < 120) return landmarks[1]
    return landmarks[0]
  }
  function district(x, y) {
    return nearest(x, y).name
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
    boundary,
    playable,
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
