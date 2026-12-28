// Small pixel sprites are generated lazily for each facing and pedal pose.
const Sprites = (() => {
  const ink = '#211930',
    white = '#fff9e2',
    red = '#ed2339',
    gold = '#ffcb1f'
  const kits = [
    [red, '#971535', '#ffc186', '#452038'],
    ['#268edf', '#25458f', '#96503a', '#2f2134'],
    ['#ffba18', '#da552b', '#ffd198', '#a94925'],
    ['#9864ed', '#633499', '#b96847', '#261f34'],
    ['#17b590', '#116b71', '#ffbf80', '#522736'],
    ['#fff3bf', '#dc8949', '#ffcc89', '#c1612c'],
    ['#e64482', '#931247', '#995337', '#2f1e27'],
    ['#3253a9', '#222d5c', '#ffc48a', '#e69122'],
    ['#5b254a', '#271c39', '#ef9857', '#3d2334'],
  ]
  const frames = new Map()
  const surface = () => Object.assign(document.createElement('canvas'), { width: 64, height: 64 })
  let c
  function rect(x, y, w, h, f) {
    c.fillStyle = f
    c.fillRect(Math.round(x), Math.round(y), w, h)
  }
  function dot(x, y, r, col) {
    rect(x - r, y - r, r * 2 + 1, r * 2 + 1, col)
  }
  function bar(x, y, u, v, r, col) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x - u), Math.abs(y - v))))
    for (let i = 0; i <= n; i++) dot(x + ((u - x) * i) / n, y + ((v - y) * i) / n, r, col)
  }
  function limb(x, y, u, v, col) {
    bar(x, y, u, v, 2, ink)
    bar(x, y, u, v, 1, col)
  }
  function tire(x, y, dir, p) {
    const a = Math.abs(dir) * 6 + 1
    for (let i = 0; i < 42; i++) {
      const t = (i * Math.PI) / 21
      dot(x + Math.cos(t) * a, y + Math.sin(t) * 7, 1, ink)
    }
    for (let i = 0; i < 3; i++) {
      const t = p * 0.7 + (i * Math.PI * 2) / 3
      bar(x, y, x + Math.cos(t) * a * 0.77, y + Math.sin(t) * 5, 0, '#6d7492')
    }
    dot(x, y, 1, white)
    rect(x - 1, y - 8, 3, 1, '#5f6181')
  }
  function bike(dx, dy, p, col) {
    for (let d of [-1, 1]) tire(dx * d * 10, dy * d * 9 - 1, dx, p)
    const x = dx * 10,
      y = dy * 9 - 1
    limb(-x, -y - 2, 0, 0, col)
    limb(x, y, dx * 6, y - 10, col)
    limb(0, 0, dx * 6, y - 10, col)
    limb(-dx * 3, -8, dx * 6, y - 10, col)
    limb(-x, -y - 2, -dx * 3, -8, col)
    bar(dx * 5 - dy * 8, y - 10 - dx * 4, dx * 5 + dy * 8, y - 10 + dx * 4, 1, ink)
  }
  function head(x, y, id, dx, dy, cap, angry) {
    const [, shade, skin, hair] = kits[id]
    const d = Math.round(dx)
    rect(x - 5, y - 4, 11, 9, ink)
    rect(x - 4, y - 5, 9, 11, ink)
    rect(x - 4, y - 4, 9, 8, hair)
    rect(x - 3, y, 7, 5, shade)
    if (dy > -0.64) {
      rect(x - 3 + d, y - 1, 7, 5, skin)
      rect(x - 2 + d, y + 4, 5, 1, skin)
      if (id === 0 || angry) {
        rect(x - 4 + d, y - 1, 9, 2, ink)
        rect(x - 3 + d, y, 3, 2, ink)
        rect(x + 1 + d, y, 3, 2, ink)
        rect(x - 2 + d, y, 1, 1, angry ? red : white)
        rect(x + 3 + d, y, 1, 1, angry ? red : white)
        rect(x - 1 + d, y + 3, 3, 1, white)
      } else {
        rect(x - 2 + 2 * d, y, 1, 2, ink)
        rect(x + 2 + 2 * d, y, 1, 2, ink)
      }
    } else rect(x - 3, y + 3, 7, 2, hair)
    if (cap) {
      const hat = id === 0 ? red : angry ? '#251633' : kits[id][0]
      rect(x - 5, y - 6, 11, 5, ink)
      rect(x - 3, y - 7, 7, 1, ink)
      rect(x - 4, y - 5, 9, 3, hat)
      rect(x - 3, y - 6, 7, 2, hat)
      rect(x - 3, y - 5, 4, 1, angry ? red : white)
      rect(x - 5 - d * 3, y - 3, 11, 3, ink)
      rect(x - 4 - d * 3, y - 3, 9, 2, hat)
      if (angry) rect(x - 2, y - 5, 5, 2, red)
    } else {
      rect(x - 4, y - 5, 8, 4, hair)
      if (id % 2) rect(x - 5 - d, y - 1, 2, 7, hair)
      rect(x - 3, y - 4, 4, 1, '#ffffff50')
    }
  }
  function build(id, biking, dir, p, pose, phone) {
    const key = [id, biking, dir, p, pose, phone].join(':')
    if (frames.has(key)) return frames.get(key)
    let tile = surface()
    c = tile.getContext('2d')
    c.translate(32, 40)
    const [shirt, shade, skin] = kits[id],
      angry = id === 8
    const dx = Math.cos((dir * Math.PI) / 8),
      dy = Math.sin((dir * Math.PI) / 8)
    const stride = [-1, 0, 1, 0][p]
    const x = biking ? dx * 2 : 0,
      y = (biking ? -11 : -10) + (p % 2)
    if (biking) bike(dx, dy, p, angry ? red : shirt)
    for (let s of [-1, 1]) {
      const fx = s * (stride * dx * 3 - dy * 3),
        fy = s * (stride * dy * 2 + dx * 1.5) - (biking ? 1 : 0)
      limb(0, y + 4, fx, fy, '#354881')
      rect(fx - 2, fy, 5, 3, ink)
      rect(fx - 1, fy, 3, 2, white)
    }
    rect(x - 5, y - 5, 11, 12, ink)
    rect(x - 4, y - 4, 9, 10, shade)
    rect(x - 4, y - 4, 8, 8, shirt)
    for (let s of [-1, 1]) {
      const hx = biking ? dx * 6 - dy * s * 8 : s * 5 + (phone ? 0 : -dx * stride * s * 2)
      const hy = biking ? dy * 9 - 11 + dx * s * 4 : y + (phone ? 0 : 4 - stride * s)
      limb(x + s * 3, y - 2, hx, hy, shirt)
      dot(hx, hy, 1, skin)
      if (phone && s === 1) {
        rect(hx - 1, hy - 4, 4, 6, ink)
        rect(hx, hy - 3, 2, 3, '#61efff')
      }
    }
    if (dy < 0.55 || Math.abs(dx) > 0.5) {
      const bx = x - dx * 5,
        by = y - (biking ? 4 : 2)
      rect(bx - 4, by, 8, 10, ink)
      rect(bx - 3, by + 1, 6, 8, id === 0 ? gold : '#9b5638')
      rect(bx - 2, by + 2, 4, 2, id === 0 ? white : '#e3a052')
      rect(bx - 2, by + 6, 5, 1, ink)
    }
    head(x + dx * (biking ? 3 : 1), y - 7 + dy * 3, id, dx, dy, biking || id === 2 || id === 4, angry)
    if (id === 0) {
      const edge = surface(),
        g = edge.getContext('2d')
      for (const [i, j] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ])
        g.drawImage(tile, i, j)
      g.globalCompositeOperation = 'source-in'
      g.fillStyle = 'white'
      g.fillRect(0, 0, 64, 64)
      g.globalCompositeOperation = 'source-over'
      g.drawImage(tile, 0, 0)
      tile = edge
    }
    frames.set(key, tile)
    return tile
  }
  function draw(ctx, b, time) {
    let rider = b.id === 0
    const angle = Math.round((b.angle * 8) / Math.PI) & 15
    const s = rider ? 2.15 : b.bike ? 1.66 : 1.6
    const t = b.air || 0
    const flying = t > 0
    const frame = build(
      b.id,
      b.bike && !flying,
      angle,
      Math.floor(b.step) % 4,
      flying,
      b.phone && !flying,
    )
    ctx.save()
    ctx.translate(Math.round(b.x), Math.round(b.y))
    ctx.fillStyle = '#36193343'
    ctx.beginPath()
    ctx.ellipse(4, 3, b.bike ? 24 : 13, b.bike ? 10 : 6, 0, 0, Math.PI * 2)
    ctx.fill()
    if (flying) {
      ctx.translate(0, -18 - 70 * Math.sin(t * Math.PI))
      ctx.rotate(t * 7 * b.spin)
      ctx.translate(0, 14)
    } else if (b.dive > 0) {
      ctx.rotate(Math.sin(b.dive * 7) * 1.15 * b.spin)
    }
    ctx.drawImage(frame, -32 * s, -40 * s, 64 * s, 64 * s)
    if (rider) {
      ctx.translate(0, -70 + Math.sin(time * 8) * 2)
      for (let j = 0; j < 3; j++) {
        ctx.fillStyle = j === 0 ? ink : gold
        ctx.fillRect(-12 + j * 3, -j * 3, 24 - j * 6, 6)
      }
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = ink
        ctx.fillRect(-12 + 3 * i, i * 3, 24 - 6 * i, 4)
        ctx.fillStyle = gold
        ctx.fillRect(-9 + 3 * i, i * 3 - 2, 18 - 6 * i, 4)
      }
    }
    ctx.restore()
  }
  return { draw }
})()
