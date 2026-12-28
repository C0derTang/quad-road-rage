// Static terrain is painted once. Scenery is cached separately so riders can
// pass behind palm fronds, signs, benches and fountain spray.
const Campus = (() => {
  const w = 2200,
    h = 1600,
    top = 262
  const objects = [],
    blocks = [],
    paths = [],
    cache = {}
  let seed = 2983
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const pick = (a) => a[Math.floor(rand() * a.length)]
  const make = (x, y) => Object.assign(document.createElement('canvas'), { width: x, height: y })
  const land = make(w, h)
  let c = land.getContext('2d')
  const box = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), w, h)
  }
  function oval(x, y, rx, ry, col) {
    for (let i = -ry; i <= ry; i++) {
      const k = Math.round(rx * Math.sqrt(1 - (i * i) / (ry + 0.5) ** 2))
      box(x - k, y + i, 2 * k + 1, 1, col)
    }
  }
  function line(x, y, x2, y2, r, col) {
    let n = Math.max(1, Math.abs(x2 - x), Math.abs(y2 - y))
    for (let i = 0; i <= n; i++) box(x + ((x2 - x) * i) / n, y + ((y2 - y) * i) / n, r, r, col)
  }
  const dark = '#412940',
    cream = '#fff1bc',
    stone = '#efb673',
    shadow = '#6e3b47'
  function lawn(x, y, a, b, round = false) {
    const shape = (inset, col) => {
      if (round) oval(x, y, a - inset, b - inset, col)
      else {
        const l = x + inset,
          t = y + inset,
          r = a - inset * 2,
          s = b - inset * 2
        box(l + 16, t, r - 32, s, col)
        box(l, t + 16, r, s - 32, col)
        box(l + 6, t + 6, r - 12, s - 12, col)
      }
    }
    shape(-9, '#c58962')
    shape(-7, '#ffedb4')
    shape(-2, '#9e7851')
    shape(0, '#468945')
    shape(5, '#88c443')
    shape(10, '#a5d747')
    for (let i = 0; i < (a * b * (round ? 3 : 1)) / 88; i++) {
      const u = rand(),
        v = rand()
      if (round && (2 * u - 1) ** 2 + (2 * v - 1) ** 2 > 0.89) continue
      let X = round ? x + (2 * u - 1) * a : x + 20 + u * (a - 40),
        Y = round ? y + (2 * v - 1) * b : y + 20 + v * (b - 40)
      box(X, Y, 3 + Math.floor(rand() * 7), 2, pick(['#bddf4d', '#95cc40', '#92ca44', '#abd943']))
      if (rand() < 0.16) {
        box(X + 2, Y - 2, 2, 4, '#76b740')
        box(X + 5, Y - 3, 2, 3, '#76b740')
        if (rand() < 0.22) box(X + 3, Y - 5, 4, 3, cream)
      }
    }
  }
  function bush(x, y, r, flowers) {
    oval(x, y, r, Math.ceil(r * 0.6), '#1c6244')
    for (let i = 0; i < r * 3; i++) {
      let u = (rand() * 2 - 1) * r,
        v = rand() * Math.sqrt(r * r - u * u) * 0.9
      box(
        x + u,
        y - v,
        4 + Math.floor(rand() * 5),
        5,
        pick(v > r * 0.42 ? ['#85bb34', '#accd34', '#e2df44'] : ['#438e38', '#29733d', '#63a131']),
      )
      if (flowers && rand() < 0.23) {
        box(x + u, y - v, 5, 5, '#cb2440')
        box(x + u - 1, y - v - 2, 4, 4, pick(['#ff6061', '#ff3e38', cream]))
      }
    }
  }
  function arch(x, y, r, height) {
    oval(x, y, r + 6, r + 6, shadow)
    oval(x, y, r + 4, r + 4, cream)
    oval(x, y, r, r, dark)
    box(x - r, y, r * 2 + 1, height, dark)
    box(x - r + 7, y, r * 2 - 14, height, '#663949')
    box(x - r + 14, y + 7, r * 2 - 28, height - 7, '#302940')
    for (let j = 0; j < 7; j++) {
      let a = (j * Math.PI) / 6
      box(x + Math.cos(a) * (r + 4) - 2, y - Math.sin(a) * (r + 4) - 2, 5, 5, stone)
    }
    box(x - 5, y - r - 7, 10, 11, cream)
    for (let s of [-1, 1]) {
      let t = x + s * (r + 7)
      box(t - 6, y, 12, height, '#b97654')
      box(t - 6, y, 8, height, stone)
      box(t - 5, y, 3, height, cream)
      for (let d of [0, height - 9]) {
        box(t - 9, y + d, 18, 9, '#ae6650')
        box(t - 9, y + d, 18, 3, cream)
        box(t - 7, y + d + 3, 14, 3, stone)
      }
    }
  }
  function architecture() {
    box(0, 0, w, top, '#77b5d9')
    for (let i = 0; i < 145; i++) bush(rand() * w, 105 + rand() * 50, 30 + Math.floor(rand() * 65))
    box(0, 120, w, 144, stone)
    for (let y = 118; y < 184; y += 9) {
      box(0, y, w, 12, '#983e3a')
      for (let i = 0; i < w; i += 10) {
        box(i, y, 8, 8, pick(['#e4603d', '#bf4333', '#fa8044']))
        box(i, y, 3, 7, '#ff9852')
      }
    }
    box(0, 190, w, 7, shadow)
    box(0, 184, w, 5, cream)
    for (let x = 40; x < w; x += 80) arch(x, 229, 32, 33)
    box(0, 262, w, 6, '#ad6e53')
    box(0, 268, w, 4, '#ffdd97')
    c.save()
    c.translate(1100, 0)
    box(-145, 86, 290, 178, shadow)
    box(-141, 87, 282, 175, stone)
    box(-4, 5, 8, 34, dark)
    box(-14, 14, 28, 7, dark)
    box(-3, 4, 6, 31, '#ffac28')
    box(-13, 14, 26, 4, cream)
    for (let i = -148; i < 150; i += 2) {
      const y = 31 + Math.floor(Math.abs(i) * 0.47)
      box(i, y, 2, 106, '#ffcd80')
      box(i, y, 2, 16, shadow)
      box(i, y, 2, 8, '#dd4430')
      box(i, y + 1, 2, 3, '#ff9142')
      box(i, y + 11, 2, 4, cream)
      if (i % 8 === 0) box(i, y + 18, 4, 7, '#ad6251')
    }
    for (let i = 0; i < 550; i++)
      box(rand() * 276 - 138, 111 + rand() * 142, 8, 3, pick(['#ffda92', '#e5a569']))
    // Gabled mosaic, stained glass and carved sandstone portals.
    for (let i = -97; i <= 97; i++) {
      const y = 68 + Math.floor(Math.abs(i) * 0.47)
      box(i, y, 1, 102 - y + 65, '#87484a')
      box(i, y + 5, 1, 160 - y, '#538aaa')
      box(i, y + 6, 1, 6, '#ffd77d')
    }
    for (let i = 0; i < 64; i++) box(rand() * 170 - 85, 119 + rand() * 30, 3, 4, '#99cbda')
    for (let j = -5; j <= 5; j++) {
      let x = j * 16,
        y = 126 + (j % 2) * 5
      if (!j) continue
      oval(x, y, 6, 6, '#ffbc46')
      box(x - 4, y - 2, 8, 10, '#a95645')
      box(x - 5, y + 6, 11, 25, pick(['#cc4441', '#346289', cream]))
      box(x - 2, y + 8, 5, 22, '#e5aa68')
    }
    oval(0, 99, 20, 20, '#ffe593')
    oval(0, 99, 16, 16, '#f59f37')
    box(-7, 91, 15, 20, shadow)
    box(-4, 96, 9, 11, stone)
    line(-29, 112, 0, 124, 7, cream)
    line(0, 124, 28, 112, 7, cream)
    box(-10, 111, 21, 47, cream)
    box(-7, 113, 7, 44, '#d84936')
    for (let x of [-119, 119]) {
      box(x - 10, 116, 20, 140, '#c07851')
      box(x - 8, 116, 13, 140, cream)
      box(x - 5, 116, 6, 140, stone)
    }
    box(-142, 164, 284, 10, shadow)
    box(-143, 163, 286, 6, cream)
    for (let x of [-72, 0, 72]) {
      arch(x, 213, 28, 49)
      for (let dx = -1; dx <= 1; dx++) {
        box(x + dx * 11 - 4, 199, 8, 18, '#42668a')
        box(x + dx * 11 - 4, 200, 4, 8, '#91cada')
        box(x + dx * 11 - 4, 223, 8, 35, '#7e4040')
      }
    }
    for (let i = 0; i < 5; i++) {
      box(-142 - i * 5, 262 + i * 7, 284 + i * 10, 7, '#bb7450')
      box(-142 - i * 5, 262 + i * 7, 284 + i * 10, 4, '#ffdd9e')
    }
    c.restore()
    for (let x = 0; x < w; x += 28) if (Math.abs(x - 1100) > 184 && x % 400 < 192) bush(x, 277, 18, true)
    blocks.push({ x: 1100, y: 268, rx: 159, ry: 23 })
  }
  function palm() {
    for (let i = 0; i < 51; i += 3) {
      let x = Math.floor((i * i) / 480)
      box(x - 4, -i, 8, 4, dark)
      box(x - 3, -i, 6, 3, '#af5b34')
      box(x - 3, -i, 3, 2, '#ffb354')
    }
    for (let j = 0; j < 12; j++) {
      const a = j * 2.4,
        dx = Math.cos(a),
        dy = Math.sin(a)
      const len = 24 + rand() * 13
      const at = (t) => [5 + dx * t * len, -50 + dy * t * len * 0.56 - 14 * Math.sin(t * 3.6)]
      const fronds = []
      for (let i = 0; i < len; i += 2.5) {
        const t = i / len,
          [x, y] = at(t)
        const l = Math.sin(t * 3.14) * 7 + 2
        for (let side of [-1, 1]) {
          fronds.push([x, y, x + (dx * 0.57 - dy * side) * l, y + (1 + dx * side * 0.68) * l])
        }
      }
      for (const f of fronds) line(...f, 3, '#115337')
      for (const f of fronds) line(...f, 2, j > 6 ? '#328c37' : '#25743b')
      for (let i = 0; i < fronds.length; i += 2) {
        const [x, y, u, v] = fronds[i]
        line(x, y, (x + u) / 2, (y + v) / 2, 2, j > 6 ? '#8fbf2d' : '#5aab32')
      }
      for (let i = 0; i < len; i++) {
        const [x, y] = at(i / len)
        box(x, y, 2, 1, j > 6 ? '#d3dc38' : '#9cbf2e')
      }
    }
    for (let i = 0; i < 4; i++) oval(i * 3, -45 + (i % 2) * 2, 2, 2, '#803f32')
  }
  function bench() {
    for (let x of [-15, 13]) box(x, -11, 3, 13, dark)
    for (let i = 0; i < 4; i++) {
      let y = -15 + i * 3
      box(-18, y, 36, 3, dark)
      box(-17, y, 34, 2, '#b15934')
      box(-17, y, 34, 1, '#ffb552')
    }
    for (let x of [-16, 14]) box(x, -10, 2, 6, dark)
  }
  function rack() {
    for (let i = -21; i < 20; i += 7) {
      box(i, -9, 5, 10, dark)
      box(i + 1, -8, 3, 8, '#ffc88c')
      box(i, -10, 5, 2, '#b2d7e2')
    }
    box(-23, -2, 46, 2, '#4d4456')
    for (let i of [-14, 7]) {
      for (let x of [i - 6, i + 5]) {
        oval(x, 0, 5, 5, dark)
        oval(x, 0, 3, 3, '#adb9be')
        line(x, 0, i, -7, 2, i < 0 ? '#f53537' : '#347ac8')
      }
      box(i - 5, -8, 12, 2, dark)
      box(i - 6, -10, 5, 2, dark)
    }
  }
  function fountain() {
    for (let [y, r, color] of [
      [-2, 34, shadow],
      [-5, 34, stone],
      [-8, 34, cream],
      [-8, 30, '#ac7057'],
      [-6, 29, '#1964a0'],
      [-5, 28, '#24bad4'],
      [-6, 24, '#5ee6eb'],
    ]) {
      oval(0, y, r, Math.round(r * 0.61), color)
    }
    for (let i = 0; i < 40; i++) box(rand() * 38 - 19, rand() * 16 - 15, 3, 1, '#c4ffff')
    for (let y of [-12, -24]) {
      box(-4, y - 2, 8, 10, shadow)
      box(-4, y - 2, 5, 9, stone)
      const r = y === -12 ? 17 : 10
      oval(0, y - 2, r, 6, '#ba7052')
      oval(0, y - 5, r, 5, cream)
      oval(0, y - 5, r - 2, 3, '#21c7df')
      for (let x = -r + 3; x < r; x += 5) box(x, y - 2, 2, 9, '#9fffff')
    }
    oval(0, -31, 3, 4, cream)
  }
  function add(kind, x, y, rx, ry, draw) {
    if (!cache[kind]) {
      const tmp = make(110, 110)
      c = tmp.getContext('2d')
      c.translate(55, 80)
      draw()
      cache[kind] = tmp
      c = land.getContext('2d')
    }
    const o = { x, y, rx, ry, kind, img: cache[kind] }
    objects.push(o)
    blocks.push(o)
    c.save()
    c.globalAlpha = 0.17
    oval(x + 7, y + 4, rx + 8, ry + 4, '#371941')
    if (kind === 'palm') {
      c.globalAlpha = 0.1
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4
        c.beginPath()
        c.moveTo(x + 29, y + 7)
        c.lineTo(x + 35 + Math.cos(a) * 50, y + 12 + Math.sin(a) * 24)
        c.lineTo(x + 41 + Math.sin(a) * 11, y + 18 - Math.cos(a) * 11)
        c.fillStyle = '#214b31'
        c.fill()
      }
    }
    c.restore()
  }
  function sign(name, x, y) {
    add(name, x, y, 32, 8, () => {
      for (let i of [-15, 13]) box(i, -15, 3, 17, dark)
      box(-25, -25, 50, 17, dark)
      box(-24, -24, 48, 14, cream)
      box(-23, -23, 46, 12, '#a42234')
      c.textAlign = 'center'
      c.font = '7px Quad,monospace'
      c.fillStyle = 'white'
      c.fillText(name, 0, -14)
    })
  }
  function init() {
    if (objects.length) return
    box(0, 0, w, h, '#f7cf96')
    for (let y = 0; y < h; y += 26) {
      for (let x = -(y % 52 ? 26 : 0); x < w; x += 52) {
        box(x, y, 51, 25, pick(['#f6ce93', '#fad39b', '#f6ca90', '#f9d096']))
        box(x, y, 51, 2, '#ffdb9e')
        box(x, y + 25, 52, 1, '#edbb86')
        box(x + 51, y, 1, 25, '#eebe85')
        box(x + rand() * 39, y + rand() * 20, 6, 2, '#efc18c')
      }
    }
    architecture()
    for (let x of [0, 1750]) {
      lawn(x, 460, 450, 205)
      lawn(x, 850, 450, 216)
      lawn(x, 1240, 450, 160)
    }
    lawn(704, 460, 292, 205)
    lawn(1204, 460, 292, 205)
    lawn(1100, 1125, 393, 266, true)
    // A floral block S in the Oval.
    const emblem = [
      '0111110',
      '1100011',
      '1100000',
      '1111110',
      '0111111',
      '0000011',
      '1100011',
      '0111110',
    ]
    emblem.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (ch === '0') return
        const x = 1100 + (i - 3) * 26,
          y = 1125 + (j - 3.5) * 26
        box(x - 15, y - 15, 30, 30, '#ffefac')
        box(x - 12, y - 12, 25, 25, '#bf2331')
        for (let k = 0; k < 24; k++)
          box(x + rand() * 20 - 11, y + rand() * 20 - 11, 5, 4, pick(['#f33634', '#a01f39', '#e94a38']))
      }),
    )
    for (let x of [742, 974, 1226, 1458]) {
      for (let y of [496, 642]) for (let dx of [-12, 10]) bush(x + dx, y, 18, true)
    }
    for (let x of [80, 310, 1830, 2060]) {
      for (let y of [566, 941, 1310]) for (let dx = 0; dx <= 46; dx += 22) bush(x + dx, y, 17, true)
    }
    for (let x of [850, 1350]) add('water', x, 572, 67, 41, fountain)
    for (let x of [403, 735, 967, 1233, 1465, 1797]) {
      for (let y of [526, 656]) add('palm', x, y, 12, 9, palm)
    }
    for (let x of [418, 1782, 754, 1446]) {
      for (let y of [906, 1020, 1270, 1365]) add('palm', x, y, 12, 9, palm)
    }
    for (let x of [64, 253, 1947, 2136]) {
      for (let y of [495, 620, 890, 1030, 1275, 1370])
        add('tree', x, y, 20, 15, () => {
          box(-6, -40, 12, 40, dark)
          box(-4, -40, 6, 40, '#945034')
          bush(0, -30, 34)
          bush(-13, -40, 22)
          bush(13, -42, 20)
          bush(0, -53, 19)
        })
    }
    for (let x of [315, 855, 1345, 1885]) {
      for (let y of [458, 674, 846, 1400]) add('bench', x, y, 37, 10, bench)
    }
    for (let x of [508, 1692, 120, 2080]) for (let y of [297, 814, 1460]) add('rack', x, y, 45, 11, rack)
    sign('MAIN QUAD', 918, 305)
    sign('THE OVAL', 1100, 873)
    for (let y of [370, 760, 1490]) {
      for (let x = 85; x < 2090; x += 180) paths.push([x, y, x + 180, y])
    }
    for (let x of [578, 1622]) {
      for (let y = 370; y < 1450; y += 160) paths.push([x, y, x, y + 160])
    }
    for (let y of [1153]) for (let x of [95, 1640]) paths.push([x, y, x + 460, y])
    paths.push([1100, 370, 1100, 760])
  }
  function draw(ctx, o, time) {
    ctx.drawImage(o.img, o.x - 110, o.y - 160, 220, 220)
    if (o.kind !== 'water') return
    for (let j = 0; j < 28; j++) {
      const t = (time * 1.55 + j * 0.172) % 1
      ctx.fillStyle = j % 3 ? '#eeffff' : '#71efff'
      ctx.fillRect(
        o.x + (j % 2 ? 1 : -1) * t * (16 + (j % 7) * 4),
        o.y - 64 - 75 * t + 130 * t * t,
        4,
        5,
      )
    }
  }
  return { init, draw, land, objects, blocks, paths, w, h, top }
})()
