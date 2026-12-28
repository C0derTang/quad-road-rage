'use strict'

// All moving scenery shares the crowd's instance batches. Rider-local +Z points
// forward, so models follow the same heading convention as the bike.
const Props = (() => {
  const racks = Campus.props.filter((p) => p.type === 'rack')
  const ink = '#211c36',
    chrome = '#c2d0df',
    white = '#fff9e9',
    yellow = '#ffe130',
    red = '#c0112c'
  const sides = [-1, 1]

  function place({ frame, setDatum }, item, height = 0, roll = 0) {
    setDatum(Relief.height(item.x, item.y))
    frame.position.set(item.x, height, item.y)
    frame.rotation.set(0, Math.PI / 2 - item.angle, roll, 'YXZ')
    frame.updateMatrix()
  }

  function ramp({ model }) {
    const slope = -Math.atan(1.2 / 4)
    for (let i = 0; i < 8; i++) {
      const t = (i + 0.5) / 8
      model('box', i % 2 ? '#c87036' : '#de8c48', 0, 1.2 * t - 0.064, 4 * t - 2, 4, 0.13, 0.51, slope)
    }
    for (const s of sides) {
      // Raised edge strips and braces are visible even from behind the jump.
      model('box', yellow, s * 1.88, 0.61, 0, 0.18, 0.05, 4.17, slope)
      for (let i = 1; i <= 4; i++)
        model('box', '#623431', s * 1.77, 0.135 * i, i - 2.1, 0.19, 0.27 * i, 0.2)
    }
    model('box', '#843831', 0, 0.54, 1.89, 3.96, 1.08, 0.15)
    model('box', chrome, 0, 1.14, 1.93, 4.03, 0.12, 0.17, slope)
  }

  function pickup({ model, limb }, type, t) {
    if (type === 'boba') {
      model('pole', '#f8af71', 0, 0, 0, 0.89, 1.06, 0.89)
      model('pole', '#ab623b', 0, -0.41, 0, 0.9, 0.28, 0.9)
      model('ball', '#ffe2aa', 0, 0.48, 0, 0.99, 0.54, 0.99)
      model('pole', '#fff1d1', 0, 0.52, 0, 1.04, 0.1, 1.04)
      model('pole', '#ec236d', 0.16, 0.84, 0, 0.16, 0.76, 0.16, 0, 0, -0.33)
      for (let i = 0; i < 13; i++)
        model(
          'round',
          ink,
          Math.sin(i * 2.4) * 0.41,
          -0.4 + (i % 3) * 0.135,
          Math.cos(i * 2.4) * 0.41,
          0.19,
          0.19,
          0.19,
        )
    } else if (type === 'bull') {
      model('pole', '#1645d0', 0, 0, 0, 0.81, 1.4, 0.81)
      for (const s of sides) {
        model('pole', chrome, 0, s * 0.69, 0, 0.72, 0.11, 0.72)
        model('ring', white, 0, s * 0.76, 0, 0.69, 0.69, 0.5, Math.PI / 2)
        for (let i = 0; i < 5; i++) {
          const a = ((i + 0.5) * Math.PI) / 5
          model(
            'box',
            chrome,
            s * 0.39 * Math.sin(a),
            s * 0.34,
            s * 0.39 * Math.cos(a),
            0.26,
            0.68,
            0.018,
            0,
            a,
          )
        }
        model('ball', yellow, 0, 0, s * 0.4, 0.52, 0.52, 0.08)
        model('box', '#ef093a', 0, 0, s * 0.455, 0.58, 0.125, 0.045, 0, 0, 0.42)
      }
      model('ring', ink, 0, 0.76, 0.09, 0.13, 0.23, 0.44, Math.PI / 2)
    } else if (type === 'banana') {
      // Segmented crescent and a dark stem make the silhouette easy to read.
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.39
        model(
          'round',
          yellow,
          0.89 * Math.sin(a),
          0.55 - 0.89 * Math.cos(a),
          0,
          0.53,
          0.52 - 0.025 * i * i,
          0.52 - 0.028 * i * i,
          0,
          0,
          a,
        )
      }
      limb('#6b9d26', 0.84, 0.18, 0, 0.96, 0.56, 0, 0.15)
      model('round', '#5d321a', 0.96, 0.57, 0, 0.18, 0.1, 0.18)
      model('round', '#5d321a', -0.91, 0.32, 0, 0.14, 0.13, 0.14)
    } else if (type === 'dead') {
      // Two textbooks and a skull for Dead Week.
      for (let i = 0; i < 2; i++) {
        model('box', i ? '#8d1c49' : '#343895', 0, -0.56 + i * 0.3, 0, 1.26, 0.29, 0.88, 0, -i * 0.31)
        model('box', white, 0.03, -0.56 + i * 0.3, 0, 1.23, 0.18, 0.9, 0, -i * 0.31)
      }
      model('round', white, 0, 0.39, 0, 0.9, 0.91, 0.8)
      model('box', white, 0, 0.11, 0, 0.54, 0.4, 0.54)
      for (const s of sides) {
        for (const x of sides) model('ball', ink, x * 0.16, 0.35, s * 0.335, 0.22, 0.25, 0.12)
        for (let i = -1; i <= 1; i++) model('box', ink, i * 0.13, -0.02, s * 0.276, 0.038, 0.125, 0.03)
      }
    }
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + t * 2.1
      model(
        'round',
        i ? yellow : white,
        Math.sin(a),
        Math.cos(a * 2) * 0.72,
        Math.cos(a),
        0.11,
        0.22,
        0.11,
      )
    }
  }

  function peel({ model }) {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094
      model('round', yellow, 0.34 * Math.sin(a), 0.09, 0.34 * Math.cos(a), 0.29, 0.14, 0.82, -0.12, a)
    }
    model('cone', yellow, 0, 0.32, 0, 0.44, 0.64, 0.44)
    model('pole', '#654000', 0, 0.65, 0, 0.096, 0.11, 0.096)
  }

  // Dot-matrix destination board. The tiny glyphs use the bus's existing
  // instance batch so a second texture or a DOM overlay isn't necessary.
  const letters = {
    M: [17, 27, 21, 17, 17],
    A: [2, 5, 7, 5, 5],
    R: [6, 5, 6, 5, 5],
    G: [7, 4, 5, 5, 7],
    U: [5, 5, 5, 5, 7],
    E: [7, 4, 6, 4, 7],
    I: [7, 2, 2, 2, 7],
    T: [7, 2, 2, 2, 2],
  }
  const leds = []
  let start = -20
  for (const letter of 'MARGUERITE') {
    const width = letter === 'M' ? 5 : 3
    letters[letter].forEach((row, y) => {
      for (let x = 0; x < width; x++)
        if (row & (1 << (width - x - 1))) leds.push([(start + x) * 0.056, 3.14 - y * 0.066])
    })
    start += width + 1
  }

  function shuttle({ model, limb }, t) {
    const glass = '#234362'
    model('box', white, 0, 1.83, 0, 2.6, 2.84, 7.94)
    model('box', ink, 0, 2.41, 0, 2.64, 1.63, 7.97)
    model('box', red, 0, 1.1, 0, 2.66, 0.84, 7.98)
    model('box', '#ff6251', 0, 1.46, 0, 2.67, 0.07, 7.99)
    model('box', white, 0, 3.27, 0, 2.64, 0.11, 8.0)
    model('box', chrome, 0, 3.48, -0.73, 1.9, 0.33, 4.35)
    for (const z of [-1.74, 0.29]) {
      model('pole', ink, 0, 3.65, z, 1.52, 0.04, 1.52)
      for (let i = 0; i < 5; i++) model('box', chrome, 0, 3.68, z, 1.56, 0.027, 0.05, 0, i * 0.63)
    }
    for (const s of sides) {
      model('box', ink, 0, 0.52, s * 3.91, 2.71, 0.31, 0.28)
      model('box', glass, 0, 2.245, s * 3.99, 2.48, 1.21, 0.025)
      model('box', '#649cba', 0, 2.21, s * 4.01, 0.052, 1.24, 0.015)
      for (const [x, y] of leds) model('box', '#ffbf31', s * x, y, s * 4, 0.047, 0.056, 0.024)
      model('box', white, 0, 0.88, s * 4.0, 0.58, 0.24, 0.045)
      for (let i = 0; i < 6; i++) {
        const z = -3.3 + 1.32 * i
        model('box', glass, s * 1.322, 2.395, z, 0.027, 1.43, 1.18)
        model('box', '#527699', s * 1.337, 2.83, z, 0.015, 0.23, 1.18)
      }
      for (const z of [-2.54, 2.54]) {
        model('pole', ink, s * 1.16, 0.575, z, 1.15, 0.48, 1.15, 0, 0, Math.PI / 2)
        model('pole', chrome, s * 1.41, 0.575, z, 0.7, 0.05, 0.7, 0, 0, Math.PI / 2)
        model('pole', '#67798b', s * 1.44, 0.575, z, 0.35, 0.062, 0.35, 0, 0, Math.PI / 2)
      }
      model('box', ink, s * 1.34, 1.81, 0.64, 0.045, 2.74, 1.47)
      for (const door of sides)
        model('box', glass, s * 1.38, 2.05, 0.64 + door * 0.34, 0.032, 1.97, 0.57)
      model('box', white, s * 1.02, 1.04, 4.02, 0.4, 0.26, 0.07)
      model(
        'box',
        Math.sin(t * 11) * s > 0 ? '#ffe334' : '#dc501f',
        s * 1.04,
        1.29,
        4.03,
        0.36,
        0.15,
        0.08,
      )
      model('box', '#ff3814', s * 1.08, 0.91, -4.02, 0.22, 0.62, 0.079)
      limb(ink, s * 1.24, 2.66, 3.64, s * 1.61, 2.66, 4.02, 0.1)
      model('box', ink, s * 1.61, 2.47, 4.02, 0.18, 0.55, 0.19)
      // Paired windshield wipers frown at the rider.
      limb(ink, s * 1.1, 2.48, 4.05, s * 0.1, 1.94, 4.05, 0.09)
    }
    for (let i = 0; i < 5; i++) model('box', ink, 0, 0.84 + i * 0.11, -4.04, 1.42, 0.065, 0.02)
  }

  function draw(g, api) {
    const { part, box, setDatum } = api
    const near = (p, r) => (p.x - g.player.x) ** 2 + (p.y - g.player.y) ** 2 < r * r
    const t = g.elapsed
    for (const p of racks) {
      if (!near(p, 180) || g.broken?.get(p) > t) continue
      for (let i = -1; i <= 1; i++)
        part('ring', '#586778', p.x + 0.64 * i, 0.44, p.y, 1, 1, 1, 0, Math.PI / 2)
      box('#42344a', p.x, 0.1, p.y, 1.8, 0.16, 0.15)
    }
    if (g.bus) {
      place(api, g.bus)
      shuttle(api, t)
    }
    for (const r of g.ramps || [])
      if (near(r, 115)) {
        place(api, r)
        ramp(api)
      }
    for (const p of g.pickups || [])
      if (near(p, 85) && !(p.ready > t)) {
        const spin = t * 1.96 + p.x
        // Keep narrow silhouettes legible as the rider turns toward them.
        const angle = g.view + Math.PI + 0.38 * Math.sin(spin)
        place(api, { ...p, angle }, 1.35 + 0.15 * Math.sin(spin * 1.7), 0.14 * Math.sin(spin))
        pickup(api, p.type, t)
      }
    for (const p of g.peels || [])
      if (near(p, 55)) {
        place(api, { ...p, angle: p.x })
        peel(api)
      }
    setDatum(null)
  }
  return { draw }
})()
