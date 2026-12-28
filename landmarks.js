// Dimensions in metres. Each facade has its own horizontal and outward axes.
function createLandmarks({ scene, box, pole, part, canvasTex, plane }) {
  const T = THREE,
    pi = Math.PI,
    stone = '#d5b789',
    trim = '#edcf9e',
    dark = '#312520',
    clay = '#a34329'
  const sides = [-1, 1]
  function facade(x, z, a) {
    const c = Math.cos(a),
      s = Math.sin(a)
    const pos = (u, d) => [x + c * u + s * d, z - s * u + c * d]
    function block(col, u, h, d, w, H, D, roll = 0) {
      const [X, Z] = pos(u, d)
      box(col, X, h, Z, w, H, D, 0, a, roll)
    }
    function column(col, u, h, d, r, H) {
      const [X, Z] = pos(u, d)
      pole(col, X, h, Z, r, H)
    }
    function arch(u, y, d, r, width, depth, col) {
      const count = 17
      for (let i = 0; i < count; i++) {
        const t = ((i + 0.5) * pi) / count,
          R = r + width * 0.5
        block(
          i === 8 ? trim : col,
          u + R * Math.cos(t),
          y + R * Math.sin(t),
          d,
          width,
          2 * R * Math.tan(pi / (count * 2)),
          depth,
          t,
        )
      }
    }
    return { block, column, arch }
  }
  // UV control points on Highsmith's north elevation, in a 960 x 884 reference frame.
  // Project each storey separately to correct the camera perspective.
  function memorial() {
    const positions = [],
      uv = []
    const row = (h, x1, x2, y) => [
      [17, h, 36.97, x1, y],
      [-17, h, 36.97, x2, y],
    ]
    const base = row(0, 88, 889, 879),
      ledge = row(9, 91, 883, 629),
      eaves = row(17, 101, 870, 393)
    function triangle(...points) {
      for (const [x, y, z, u, v] of points) {
        positions.push(x, y, z)
        uv.push(u / 960, 1 - v / 884)
      }
    }
    for (const [bottom, top] of [
      [base, ledge],
      [ledge, eaves],
    ]) {
      triangle(bottom[0], bottom[1], top[0])
      triangle(top[0], bottom[1], top[1])
    }
    triangle(eaves[0], eaves[1], [0, 28.2, 36.97, 492, 134])
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.computeVertexNormals()
    const tex = new T.CanvasTexture(chapelImage)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 8
    const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ map: tex, color: 0xfffcf6 }))
    mesh.position.y = Relief.height(0, 37)
    mesh.receiveShadow = true
    function ready() {
      tex.needsUpdate = true
      scene.add(mesh)
    }
    if (chapelImage.naturalWidth) ready()
    else chapelImage.addEventListener('load', ready, { once: true })
  }

  // A recessed bay: shadowed soffit, rusticated sandstone, carved voussoirs.
  const bay = canvasTex(512, 600, (c, w, h) => {
    c.fillStyle = '#947555'
    c.fillRect(0, 0, w, h)
    for (let j = 0; j < 16; j++)
      for (let i = -1; i < 5; i++) {
        c.fillStyle = ['#d2ad79', '#d0af84', '#dbbb90', '#c9a679'][(i + 5 + j * j) % 4]
        c.fillRect(i * 128 + (j % 2) * 64, j * 38, 127, 37)
      }
    const shade = c.createLinearGradient(0, 0, 0, 98)
    shade.addColorStop(0, '#321507de')
    shade.addColorStop(1, '#52251100')
    c.fillStyle = shade
    c.fillRect(0, 0, w, 98)
    for (let i = 0; i < 19; i++) {
      c.beginPath()
      c.arc(256, 340, 270, pi + (i * pi) / 19, pi + ((i + 1) * pi) / 19)
      c.arc(256, 340, 217, pi + ((i + 1) * pi) / 19, pi + (i * pi) / 19, true)
      c.closePath()
      c.fillStyle = i % 3 ? '#dcc093' : '#d2b287'
      c.fill()
      c.strokeStyle = '#947456'
      c.stroke()
    }
    function opening(y, r, col) {
      c.beginPath()
      c.arc(256, y, r, pi, 2 * pi)
      c.lineTo(256 + r, h)
      c.lineTo(256 - r, h)
      c.fillStyle = col
      c.fill()
    }
    opening(340, 216, '#785738')
    opening(366, 200, '#59412d')
    const recess = c.createLinearGradient(0, 170, 0, h)
    recess.addColorStop(0, '#201813')
    recess.addColorStop(0.8, '#644732')
    recess.addColorStop(1, '#b88d64')
    opening(397, 184, recess)
    opening(459, 64, '#251d1c')
    for (let i = 0; i < 30000; i++) {
      c.fillStyle = i % 2 ? '#3617041e' : '#fff2bc1e'
      c.fillRect(Math.random() * w, Math.random() * h, 2, 2)
    }
  })
  // The arcade has a perforated masonry face, deep soffits, a separate
  // shadowed back wall and round columns. Each bay shares the same textures.
  const screen = canvasTex(512, 600, (c, w, h) => {
    c.drawImage(bay.image, 0, 0)
    c.globalCompositeOperation = 'destination-out'
    c.beginPath()
    c.arc(256, 340, 216, pi, 2 * pi)
    c.lineTo(472, h)
    c.lineTo(40, h)
    c.fill()
  })
  const soffit = new T.MeshLambertMaterial({ color: 0x926d4d, side: T.DoubleSide })
  function row(x, z, a, count, width, height = 8) {
    const depth = 1.04
    for (const [tex, d] of [
      [bay, 0],
      [screen, depth],
    ]) {
      const m = plane(
        tex,
        width * count,
        height,
        x + Math.sin(a) * d,
        height / 2,
        z + Math.cos(a) * d,
        0,
        a,
      )
      const uv = m.geometry.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * count)
      tex.wrapS = T.RepeatWrapping
    }
    const vertices = [],
      indices = []
    for (let i = 0; i < count; i++) {
      const center = (i + 0.5 - count / 2) * width
      for (let j = 0; j <= 24; j++) {
        const angle = (j * pi) / 24
        const u = center + width * (216 / 512) * Math.cos(angle)
        const v = (height * (260 + 216 * Math.sin(angle))) / 600
        const k = vertices.length / 3
        vertices.push(u, v, 0, u, v, depth)
        if (j) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const curve = new T.Mesh(geo, soffit)
    curve.rotation.y = a
    curve.position.set(x, Relief.height(x, z), z)
    curve.receiveShadow = true
    scene.add(curve)
    return () => {
      const { column, block } = facade(x, z, a)
      for (let i = 0; i <= count; i++) {
        const u = (i - count / 2) * width
        column('#bd966b', u, 1.87, 0.92, 0.47, 3.74)
        column(trim, u, 0.29, 0.92, 0.62, 0.58)
        for (let y of [0.62, 3.1, 3.56]) block(stone, u, y, 0.92, 1.15, 0.19, 1.16)
        block(trim, u, 3.32, 0.92, 1, 0.32, 1.03)
      }
      block('#603921', 0, height - 0.12, 0.61, count * width, 0.26, 1.51)
      block(clay, 0, height + 0.09, 0.67, count * width + 0.4, 0.23, 1.76)
    }
  }
  const rows = []
  for (const s of sides) {
    rows.push(
      row(s * 50.5, 37.95, pi, 10, 6.7),
      row(s * 45, -37.95, 0, 12, 6.5),
      row(s * 45, -58.05, pi, 12, 6.5),
      row(s * 41.5, -123.05, pi, 9, 57 / 9),
    )
    for (const t of sides) rows.push(row(88.95 * s, t * 20.5, (-pi / 2) * s, 5, 6.2))
  }
  memorial()
  function quad() {
    for (const draw of rows) draw()
    for (const s of sides) {
      box('#64412a', s * 8.55, 22.61, 36.87, 20.8, 0.28, 0.51, 0, 0, -s * 0.582)
      box(stone, s * 8.55, 22.38, 36.81, 20.7, 0.18, 0.44, 0, 0, -s * 0.582)
      pole('#c4ac8a', 16.98 * s, 8.5, 36.94, 0.22, 17)
      for (let j = 0; j < 4; j++) {
        const u = s * (3.05 + 0.38 * j)
        pole('#bea98d', u, 1.6, 36.8, 0.17, 3.2)
        pole('#b39972', s * (6.79 + 0.29 * j), 1.6, 36.81, 0.13, 3.2)
      }
      // Upper-storey arcades facing the Oval.
      for (let i = 0; i < 36; i++) {
        const x = s * (14 + (i + Math.floor(i / 4) * 0.68) * 1.34)
        box('#3b332e', x, 9.8, -123.12, 0.91, 2.7, 0.22)
        box(trim, x, 9.49, -123.23, 0.99, 0.1, 0.22)
      }
      box('#684329', s * 41.5, 11.86, -123.4, 57, 0.3, 1.3)
    }
    box('#997b5d', 0, 9, 36.76, 34.7, 0.24, 0.65)
    for (let j = 0; j < 46; j++) box('#bca789', j * 0.74 - 16.65, 8.8, 36.77, 0.31, 0.34, 0.37)
    part('ring', stone, 0, 28.25, 37, 1.83, 1.83, 2)
    box('#594332', 0, 30, 37, 0.33, 2.65, 0.41)
    box('#594332', 0, 30.47, 37, 2.22, 0.33, 0.41)
    for (let j = 0; j < 5; j++)
      box(j % 2 ? '#b39b82' : '#c3ae94', 0, 0.08 * j, 33 + j * 0.78, 32, 0.14, 0.83)
    // A broad arch over the north entrance leaves the central ride line open.
    // Connect both faces with a barrel vault and cap the gateway with tiles.
    box(stone, 0, 10.14, -48, 14, 1.16, 20)
    for (const s of sides) {
      box(clay, 0, 11.47, -48 + s * 5.2, 14.7, 0.36, 10.8, s * 0.195)
      box('#663d2e', 0, 10.48, -48 + s * 10.27, 14.6, 0.22, 0.62)
      for (let j = 0; j < 14; j++) {
        const u = ((j + 0.5) * 6) / 14
        const y = 3.6 + Math.sqrt(36 - u * u)
        box('#997453', s * u, (y + 10.1) / 2, -48, 6 / 14, 10.1 - y, 19.9)
      }
    }
    for (const z of [-58, -38]) {
      const { arch, block } = facade(0, z, 0)
      arch(0, 3.6, 0, 5.97, 0.95, 1.35, stone)
      for (const s of sides) block(stone, 6.45 * s, 4.35, 0, 1.1, 8.7, 1.35)
    }
  }
  function hoover() {
    const ivory = '#eedcba'
    box('#eed9b4', 275, 28, -89, 20, 56, 20)
    for (let i = 0; i < 4; i++) {
      const { block, arch } = facade(275, -89, (i * pi) / 2)
      for (const s of sides) {
        for (let k = 0; k < 3; k++)
          block(ivory, s * (9.6 - k * 1.1), 27, 10.12, 0.92, 54, 0.75 - 0.15 * k)
        for (const u of [3.6, 5.3]) {
          block(dark, s * u, 51, 10.07, 1.35, 4, 0.24)
          arch(s * u, 52.4, 10.25, 0.69, 0.28, 0.35, ivory)
        }
        for (let j = 0; j < 3; j++) block(dark, s * 0.86, 46 + j * 5, 10.07, 0.87, 2, 0.2)
      }
      for (let j = -1; j <= 1; j++) block('#493729', j * 3, 3, 10.08, 2.15, 6, 0.28)
    }
    for (let y of [1, 9, 48, 54, 56]) box(ivory, 275, y, -89, 20.88, 0.43, 20.88)
    pole(ivory, 275, 62, -89, 10, 13)
    for (let i = 0; i < 8; i++) {
      const { block, arch } = facade(275, -89, (i * pi) / 4)
      block('#261d1a', 0, 62, 9.75, 3.1, 7, 0.53)
      arch(0, 65.3, 10.1, 1.55, 0.57, 0.8, ivory)
      for (let s of sides) block(ivory, s * 2.06, 62, 10.05, 0.93, 8, 1.13)
    }
    pole(ivory, 275, 68.6, -89, 10.4, 1.13)
    part('ball', '#a04730', 275, 68.7, -89, 19.4, 17, 19.4)
    pole(ivory, 275, 78.3, -89, 1.8, 4)
    part('cone', ivory, 275, 81, -89, 3.7, 2.6, 3.7)
  }
  function library() {
    const { block, arch } = facade(203.25, 0.35, -pi / 2)
    for (let i = -1; i <= 1; i++) {
      const x = i * 10.66
      block('#76553a', x, 8.6, 0, 8.3, 11.3, 1)
      block('#344759', x, 10, 0.54, 7.25, 8, 0.51)
      arch(x, 13.85, 1, 3.65, 1.09, 1.2, trim)
      for (let j = -10; j <= 10; j++) {
        const h = Math.sqrt(3.63 ** 2 - (j * 0.35) ** 2)
        block('#364b5c', x + j * 0.35, 13.8 + h / 2, 0.57, 0.35, h + 0.15, 0.46)
        block(dark, x + j * 0.35, 10 + h / 2, 0.86, 0.05, 8 + h, 0.07)
      }
      for (let j = 0; j <= 16; j++) {
        const w = Math.sqrt(3.64 ** 2 - Math.max(0, j * 0.68 - 7.9) ** 2)
        block(dark, x, 6.1 + j * 0.68, 0.87, w * 2, 0.072, 0.09)
      }
      for (const s of sides) {
        block(dark, x + s * 1.59, 2.22, 0.73, 2.92, 4.44, 0.15)
        block(stone, x + s * 5.32, 9.22, 1, 2.12, 18.44, 2.1)
        block(trim, x + s * 5.32, 2.85, 1, 2.59, 0.5, 2.4)
      }
      for (let j = -2; j <= 2; j++) block(dark, x + j * 1.62, 20, 0.16, 1.07, 2.46, 0.47)
    }
    block('#623f25', 0, 21.88, 0.25, 36, 0.48, 3.9)
    block(clay, 0, 22.25, 0.28, 36, 0.4, 4.15)
  }
  const sign = canvasTex(1024, 128, (c, w, h) => {
    c.fillStyle = '#d1c9b9'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#372d27'
    c.textAlign = 'center'
    c.font = 'bold 64px sans-serif'
    c.fillText('B I N G   C O N C E R T   H A L L', w / 2, 90, w - 75)
  })
  plane(sign, 12, 1.5, 196, 6.57, -542.21)
  function concert() {
    // Overlapping shells above the glass lobby.
    for (let j = 0; j < 3; j++) {
      const radius = 25 + j * 0.36,
        h = [23, 25, 21.5][j]
      for (let i = -15; i <= 15; i++) {
        const theta = (i * pi) / 32
        const { block } = facade(217, -581, theta)
        if ((i < -4 ? 0 : i > 4 ? 1 : 2) !== j) continue
        block(i % 2 ? '#eee4d4' : '#e9dfcf', 0, (h + 6) / 2, radius, 2.51, h - 6, 0.5)
      }
    }
    pole('#ede4d9', 217, 13.7, -581, 24.65, 15.3)
    const { block, column } = facade(196, -546.79, 0)
    block('#28404e', 0, 3.35, 0, 32, 6.7, 0.32)
    for (let i = -10; i <= 10; i++) {
      block('#15252b', i * 1.6, 3.42, 0.22, 0.1, 6.84, 0.21)
      if (i % 3 === 0) column('#cdc8c2', i * 1.6, 3.3, 3.2, 0.1, 6.6)
    }
    block('#d1c9b9', 0, 6.57, 4.31, 12, 1.5, 0.48)
    block('#d9d6d4', 0, 6.8, 1.6, 35, 0.49, 5.75)
    block('#303940', 0, 3, 0.2, 32, 0.19, 0.2)
  }
  function cantor() {
    const { column, block } = facade(-179, -582.2, pi / 2)
    for (let j = 0; j < 6; j++) {
      const x = (j - 2.5) * 4.34
      column(trim, x, 5.5, 2.75, 0.61, 11)
      column(stone, x, 1, 2.75, 0.88, 2)
      block(trim, x, 10.6, 2.75, 1.55, 0.81, 1.61)
    }
    for (let i = 0; i < 7; i++) block(trim, 0, i * 0.15, 2, 25, 0.28, 7 - i * 0.5)
    for (let i = -1; i <= 1; i++) {
      block('#50372b', i * 4.34, 4, 0.32, 3.76, 6.4, 1)
      block('#242628', i * 4.34, 3.8, 0.84, 3.25, 6, 0.1)
      block(stone, i * 4.34, 3.8, 0.95, 0.13, 6, 0.14)
      block(stone, i * 4.34, 5, 0.95, 3.3, 0.13, 0.14)
    }
    block(stone, 0, 11.8, 1.5, 25, 1.8, 4.8)
    for (let j = -24; j <= 24; j++)
      block(
        stone,
        j * 0.5,
        12.59 + (24 - Math.abs(j)) * 0.07,
        1.7,
        0.52,
        0.25 + (24 - Math.abs(j)) * 0.14,
        4,
      )
    for (const s of sides) block(trim, s * 6.35, 14.36, 1.8, 13.48, 0.61, 5.2, -s * 0.275)
  }
  // The Claw. Curving bronze fins share an irregular central spine. Each fin
  // tapers toward its tip and has a folded ridge that catches the sunlight.
  function sculpture() {
    const vertices = []
    function fin(a, base, profile) {
      const point = (r, h, w) => [
        148 + Math.cos(a) * r - Math.sin(a) * w,
        base + h,
        250.25 + Math.sin(a) * r + Math.cos(a) * w,
      ]
      let prev
      for (const [r, h, w] of profile) {
        const next = [point(r, h, -w), point(r + w * 0.56, h, 0), point(r, h, w)]
        if (prev)
          for (let i = 0; i < 2; i++) {
            vertices.push(
              ...prev[i],
              ...next[i],
              ...next[i + 1],
              ...prev[i],
              ...next[i + 1],
              ...prev[i + 1],
            )
          }
        prev = next
      }
    }
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        h = i % 2 ? 0.32 : 1
      fin(a, 0.37, [
        [0.1, 0, 0.3],
        [1, 0.55, 0.88],
        [2, 1.2, 0.63],
        [2.6, 1.93, 0.32],
        [2.84, 2.48, 0.12],
        [3, 3, 0.01],
      ])
      fin(a + 0.4, 0.56 + h, [
        [0.14, 0, 0.29],
        [0.6, 0.45, 0.65],
        [1.47, 1.25, 0.54],
        [1.85, 2, 0.3],
        [1.65, 2.82, 0.16],
        [1.25, 3.4, 0.01],
      ])
    }
    for (let i = 0; i < 4; i++)
      fin(i * 1.57 + 0.41, 1.38, [
        [0.1, 0, 0.5],
        [0.34, 1.52, 0.63],
        [0.79, 2.4, 0.41],
        [1.18, 3.5, 0.24],
        [1.05, 4.2, 0.12],
        [0.66, 5.1, 0.01],
      ])
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geo.computeVertexNormals()
    const bronze = new T.Mesh(geo, new T.MeshLambertMaterial({ color: 0x38776a, side: T.DoubleSide }))
    bronze.position.y = Relief.height(148, 250)
    bronze.castShadow = bronze.receiveShadow = true
    scene.add(bronze)
  }
  function lettering(text, x, h, z, length, height, yaw, bg = '#8c1515', fg = '#fff4df') {
    const label = canvasTex(1024, 160, (c, w, H) => {
      c.fillStyle = bg
      c.fillRect(0, 0, w, H)
      c.fillStyle = fg
      c.font = 'bold 109px Georgia,serif'
      c.textAlign = 'center'
      c.fillText(text, w / 2, 116, w - 64)
      for (const y of [7, H - 10]) c.fillRect(7, y, w - 14, 3)
    })
    plane(label, length, height, x, h, z, 0, yaw)
  }
  sculpture()
  lettering('Stanford Bookstore', 174.87, 6.5, 252, 23, 2.54, -pi / 2, '#f3e5cd', '#861529')
  lettering('Old Union', 72.2, 6.6, 251, 14, 2.1, pi / 2)
  lettering('Tresidder Union', 51.46, 5.18, 329, 18, 2.25, pi / 2)
  lettering('Green Library', 201, 18.52, 0.35, 16, 1.6, -pi / 2, '#dab787', '#503525')
  const clubs = ['Bike Club', 'Free Boba', 'Club Fair']
  clubs.forEach((text, i) =>
    lettering(text, 134.73, 2.49, 230.5 + i * 4.1, 3.9, 0.76, -pi / 2, i === 1 ? '#2b745e' : '#8c1515'),
  )
  function plaza() {
    // Pale coping, brick course, pool and spray at the mapped water boundary.
    for (let i = 0; i < 32; i++) {
      const a = (i * pi) / 16,
        dx = Math.cos(a),
        dz = Math.sin(a)
      for (const [r, h, w, col] of [
        [6.39, 0.24, 0.56, '#a86045'],
        [6.44, 0.47, 0.62, '#ecd9b7'],
      ]) {
        box(col, 148 + dx * r, h, 250.25 + dz * r, w, 0.23, 1.31, 0, -a)
      }
    }
    pole('#458d97', 148, 0.18, 250.25, 6.38, 0.36)
    pole('#2e5045', 148, 1.46, 250.25, 0.49, 2.5)
    box('#594032', 51, 5.18, 329, 0.89, 2.36, 18.12)
    box('#594032', 71.8, 6.6, 251, 0.77, 2.2, 14.12)
    const { block, column } = facade(177.5, 251.3, -pi / 2)
    block('#324043', 0, 2.61, 0.28, 30.8, 5.22, 0.62)
    for (let i = -6; i <= 6; i++) {
      block('#191e25', i * 2.5, 2.61, 0.65, 0.14, 5.22, 0.27)
      if (i % 2 === 0) column('#e5c7a0', i * 2.5, 2.56, 2, 0.3, 5.12)
    }
    block('#e3c393', 0, 6.25, 1.25, 31, 3.2, 2.66)
    block('#ac4b2e', 0, 7.89, 1.11, 33, 0.41, 4.8)
    for (let k = 0; k < 3; k++) block('#d0b799', 0, k * 0.15, 2.61, 30, 0.16, 4.8 - k * 0.84)
    // Student tables on the lawn off the main bike line.
    for (let j = 0; j < 3; j++) {
      const z = 230.5 + j * 4.1,
        cloth = j === 1 ? '#2b745e' : '#8c1515'
      box(cloth, 136.3, 2.61, z, 3.1, 0.35, 3.91)
      box(cloth, 135.5, 0.54, z, 1.05, 1.06, 3.29)
      box('#f6eee3', 135.5, 1.09, z, 1.12, 0.09, 3.39)
      for (const side of sides) {
        pole('#d5d4cd', 135, 1.22, z + side * 1.81, 0.055, 2.45)
        box('#ffcf5a', 135.46, 1.2, z + side, 0.48, 0.14, 0.45)
      }
    }
    for (const [x, z] of [
      [137, 269],
      [153, 269],
      [151, 232],
      [171, 233],
      [172, 270],
    ]) {
      pole('#725239', x, 3, z, 0.44, 6)
      for (let i = 0; i < 9; i++) {
        const a = 2.4 * i
        part(
          'round',
          i % 2 ? '#557732' : '#789446',
          x + Math.cos(a) * 2,
          6.95 + Math.sin(i * 4),
          z + Math.sin(a) * 2,
          5.8,
          5.24,
          5.36,
        )
      }
    }
  }
  hoover()
  const models = [
    [0, 0, quad],
    [148, 250, plaza],

    [203, 0, library],
    [217, -581, concert],
    [-179, -582, cantor],
  ]
  return (x, z) => {
    for (const [u, v, draw] of models) if (Math.hypot(x - u, z - v) < 239) draw()
  }
}
