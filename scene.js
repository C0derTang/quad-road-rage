// Three.js rendering. The simulation uses metres on the XZ plane.
const World = (() => {
  const T = THREE
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(58, 1, 0.08, 430)
  const sun = new T.DirectionalLight(0xffeed9, 2.12)
  const light = new T.HemisphereLight(0xfff9ed, 0xffe2cf, 1.74)
  const dummy = new T.Object3D(),
    V = new T.Vector3(),
    up = new T.Vector3(0, 1, 0)
  const material = new T.MeshLambertMaterial({ flatShading: true })
  const shape = {
    box: new T.BoxGeometry(),
    round: new T.DodecahedronGeometry(0.5),
    pole: new T.CylinderGeometry(0.5, 0.5, 1, 10),
    ball: new T.SphereGeometry(0.5, 12, 8),
    ring: new T.TorusGeometry(0.45, 0.055, 6, 22),
    cone: new T.CylinderGeometry(0.09, 0.5, 1, 8),
  }
  const colors = new Map(),
    tiles = new Map()
  let renderer,
    staticSet,
    dynamic,
    sky,
    architecture,
    bx = 1e6,
    bz = 1e6
  function color(c) {
    if (!colors.has(c)) colors.set(c, new T.Color(c))
    return colors.get(c)
  }
  // A single draw per primitive type for the whole crowd.
  class Batch {
    constructor(moving) {
      this.moving = moving
      this.pools = {}
    }
    begin() {
      for (const m of Object.values(this.pools)) m.count = 0
    }
    put(type, col, obj) {
      let m = this.pools[type]
      if (!m || m.count >= m.instanceMatrix.count) {
        const size = m ? m.count * 2 : 256
        const next = new T.InstancedMesh(shape[type], material, size)
        next.castShadow = next.receiveShadow = true
        next.frustumCulled = false
        next.count = 0
        next.setColorAt(0, color(col))
        if (this.moving) {
          next.instanceMatrix.setUsage(T.DynamicDrawUsage)
          next.instanceColor.setUsage(T.DynamicDrawUsage)
        }
        if (m) {
          next.instanceColor.array.set(m.instanceColor.array)
          next.instanceMatrix.array.set(m.instanceMatrix.array)
          next.count = m.count
          scene.remove(m)
          m.dispose()
        }
        scene.add(next)
        this.pools[type] = m = next
      }
      obj.updateMatrix()
      m.setColorAt(m.count, color(col))
      m.setMatrixAt(m.count++, obj.matrix)
    }
    end() {
      for (const m of Object.values(this.pools)) {
        m.instanceMatrix.needsUpdate = true
        m.instanceColor.needsUpdate = true
      }
    }
  }
  let batch
  function part(type, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(rx, ry, rz, 'YXZ')
    batch.put(type, c, dummy)
  }
  function box(c, ...a) {
    part('box', c, ...a)
  }
  function ball(c, ...a) {
    part('round', c, ...a)
  }
  function pole(c, x, y, z, r, h) {
    part('pole', c, x, y, z, 2 * r, h, 2 * r)
  }
  function beam(c, x, y, z, u, v, w, r, type = 'pole') {
    V.set(u - x, v - y, w - z)
    dummy.position.set((u + x) / 2, (v + y) / 2, (w + z) / 2)
    dummy.scale.set(r, V.length(), r)
    dummy.quaternion.setFromUnitVectors(up, V.normalize())
    batch.put(type, c, dummy)
  }
  function canvasTex(w, h, fn) {
    const el = document.createElement('canvas')
    el.width = w
    el.height = h
    fn(el.getContext('2d'), w, h)
    const tex = new T.CanvasTexture(el)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }
  function plane(tex, w, h, x, y, z, rx = 0, ry = 0, unlit = false) {
    const mat = unlit
      ? new T.MeshBasicMaterial({ map: tex, fog: false, side: T.DoubleSide })
      : new T.MeshLambertMaterial({ map: tex, alphaTest: 0.5 })
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), mat)
    mesh.rotation.set(rx, ry, 0)
    mesh.position.set(x, y, z)
    mesh.receiveShadow = !unlit
    scene.add(mesh)
    return mesh
  }
  function init() {
    if (renderer) return
    const surface = document.getElementById('world')
    renderer = new T.WebGLRenderer({ canvas: surface, antialias: true, alpha: false })
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    scene.background = new T.Color('#91d8ff')
    scene.fog = new T.Fog('#caeaff', 72, 210)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -27, right: 27, bottom: -27, top: 27, near: 1, far: 175 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.bias = -0.00032
    sun.shadow.normalBias = 0.024
    scene.add(sun, sun.target, light)
    staticSet = new Batch(false)
    dynamic = new Batch(true)
    const gradient = canvasTex(2048, 1024, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 1024)
      g.addColorStop(0, '#178cec')
      g.addColorStop(0.45, '#61c9ff')
      g.addColorStop(0.55, '#caeaff')
      g.addColorStop(1, '#caeaff')
      c.fillStyle = g
      c.fillRect(0, 0, 2048, 1024)
      for (let i = 0; i < 41; i++) {
        const x = Math.random() * 2048,
          y = 371 + Math.random() * 108
        for (let j = -3; j <= 3; j++) {
          c.fillStyle = '#ffffffbf'
          c.beginPath()
          c.ellipse(x + 13 * j, y, 24, 8 + Math.random() * (24 - Math.abs(j) * 7), 0, 0, Math.PI * 2)
          c.fill()
        }
      }
      for (let j = 0; j < 2; j++) {
        c.fillStyle = j ? '#84b9ad' : '#8abfcd'
        c.beginPath()
        c.moveTo(0, 575)
        for (let x = 0; x <= 2050; x += 12)
          c.lineTo(
            x,
            491 + j * 13 + 8 * Math.sin(x * 0.013) + Math.sin(x * 0.049) * 5 + Math.random() * 5,
          )
        c.lineTo(2048, 575)
        c.fill()
      }
    })
    sky = new T.Mesh(
      new T.SphereGeometry(330, 32, 24),
      new T.MeshBasicMaterial({ map: gradient, side: T.DoubleSide, fog: false }),
    )
    scene.add(sky)
    church()
    resize()
  }
  function resize() {
    if (!renderer) return
    const factor = Math.min(devicePixelRatio, 1.6, Math.sqrt(2100000 / (innerWidth * innerHeight)))
    renderer.setSize(Math.round(innerWidth * factor), Math.round(innerHeight * factor), false)
    cam.aspect = innerWidth / innerHeight
    cam.updateProjectionMatrix()
  }
  function ground(x, z) {
    const size = 144,
      i = Math.floor(x / size),
      j = Math.floor(z / size)
    for (const [id, tile] of tiles) {
      if (Math.abs(tile.i - i) <= 2 && Math.abs(tile.j - j) <= 2) continue
      scene.remove(tile)
      tile.geometry.dispose()
      tile.material.map.dispose()
      tile.material.dispose()
      tiles.delete(id)
    }
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++) {
        const id = a * 1000 + b
        if (tiles.has(id)) continue
        let X = a * size + 72,
          Z = b * size + 72
        const tex = canvasTex(768, 768, (c, w) => {
          c.scale(w / size, w / size)
          c.translate(-a * size, -b * size)
          Campus.paint(c, X, Z, 72)
          for (let k = 0; k < 3800; k++) {
            c.fillStyle = k % 2 ? '#fff7c016' : '#6339270d'
            c.fillRect(
              a * size + Math.random() * size,
              b * size + Math.random() * size,
              0.1 + Math.random() * 0.36,
              0.1 + Math.random() * 0.22,
            )
          }
          c.strokeStyle = '#db4135'
          c.lineWidth = 1
          c.setLineDash([2, 2])
          c.strokeRect(-1520, -1700, 3200, 3040)
        })
        const mesh = plane(tex, size, size, X, 0, Z, -Math.PI / 2)
        mesh.i = a
        mesh.j = b
        tiles.set(id, mesh)
      }
  }
  function church() {
    // North-facing carved portals, mosaic, rose window and sandstone gable.
    const mural = canvasTex(1024, 1024, (c) => {
      function rect(x, y, w, h, col) {
        c.fillStyle = col
        c.fillRect(x, y, w, h)
      }
      function disc(x, y, r, col) {
        c.fillStyle = col
        c.beginPath()
        c.arc(x, y, r, 0, Math.PI * 2)
        c.fill()
      }
      function arch(x, y, r, h, col) {
        disc(x, y, r, col)
        rect(x - r, y, 2 * r, h, col)
      }
      c.beginPath()
      c.moveTo(0, 350)
      c.lineTo(512, 56)
      c.lineTo(1024, 350)
      c.lineTo(1024, 1024)
      c.lineTo(0, 1024)
      c.clip()
      rect(0, 0, 1024, 1024, '#f6cd8a')
      for (let i = 0; i < 40; i++)
        for (let j = 0; j < 16; j++) {
          rect(70 * j - 35 * (i % 2), i * 26, 68, 25, i % 4 ? '#f3c382' : '#efb66f')
        }
      for (let x = 0; x < 1024; x++) {
        const y = 56 + Math.abs(x - 512) * 0.575
        rect(x, y, 1, 26, '#bb4f31')
        rect(x, y + 28, 1, 11, '#fff0b7')
        rect(x, y + 42, 1, 12, '#af6f49')
        if (x > 112 && x < 912) rect(x, y + 90, 1, 496 - y, '#467ba0')
      }
      for (let i = 0; i < 500; i++) {
        const x = 118 + Math.random() * 786,
          y = 155 + Math.random() * 420
        if (y > 160 + Math.abs(x - 512) * 0.575) disc(x, y, 2, '#edc57e')
      }
      disc(512, 286, 90, '#eaa646')
      disc(512, 286, 76, '#ffe790')
      for (let i = -6; i <= 6; i++) {
        const x = 512 + i * 60,
          y = i ? 451 + Math.cos(i) * 25 : 286
        const s = i ? 1 : 1.8
        disc(x, y, 26 * s, '#ffc144')
        disc(x, y + 3, 17 * s, '#743c32')
        disc(x, y + 6, 12 * s, '#e7aa6a')
        rect(
          x - 23 * s,
          y + 24 * s,
          46 * s,
          560 - y,
          i % 3 === 0 ? '#f6edc9' : i % 3 === 1 ? '#ac4636' : '#22496d',
        )
        rect(x - 18 * s, y + 33 * s, 13 * s, 550 - y, '#ffc977')
      }
      for (let i of [-1, 1]) {
        c.beginPath()
        c.moveTo(512, 365)
        c.lineTo(512 + i * 106, 324)
        c.lineWidth = 28
        c.strokeStyle = '#fff4ce'
        c.stroke()
      }
      rect(0, 594, 1024, 26, '#9d5f43')
      rect(0, 587, 1024, 16, '#fff5cd')
      for (let x of [204, 512, 820]) {
        for (let [r, col] of [
          [156, '#ab6444'],
          [149, '#ffdc9d'],
          [138, '#da945b'],
          [129, '#ffe8b2'],
          [120, '#74392e'],
          [110, '#39263b'],
        ])
          arch(x, 826, r, 200, col)
        for (let j = -1; j <= 1; j++) {
          arch(x + j * 60, 794, 23, 60, '#477194')
          rect(x + j * 60 - 17, 864, 36, 160, '#824231')
        }
        for (let i = 0; i < 23; i++)
          disc(
            x + 143 * Math.cos((i * Math.PI) / 22),
            826 - 143 * Math.sin((i * Math.PI) / 22),
            6,
            '#fef6bc',
          )
      }
    })
    plane(mural, 34, 28, 0, 14, 36.96, 0, Math.PI)
    const arch = canvasTex(256, 384, (c) => {
      c.fillStyle = '#f7d18e'
      c.fillRect(0, 0, 256, 384)
      for (const [r, col] of [
        [124, '#b87a52'],
        [120, '#fff2bd'],
        [109, '#ce8657'],
        [104, '#543743'],
        [98, '#392c39'],
      ]) {
        c.fillStyle = col
        c.beginPath()
        c.arc(128, 187, r, 0, Math.PI * 2)
        c.fill()
        c.fillRect(128 - r, 187, 2 * r, 200)
      }
      c.fillStyle = '#765049'
      c.fillRect(58, 200, 140, 184)
      c.fillStyle = '#4b3945'
      c.fillRect(80, 205, 96, 179)
      c.fillStyle = '#ffe6aa'
      c.fillRect(113, 57, 30, 32)
    })
    for (const [x, z, w, rot] of [
      [0, -37.94, 0, 0],
      [-88.95, 0, 0, Math.PI / 2],
      [88.95, 0, 0, -Math.PI / 2],
    ]) {
      const n = x ? 5 : 12
      for (const s of [-1, 1])
        for (let k = 0; k < n; k++) {
          const d = s * (x ? 5 + (k + 0.5) * 6.2 : 6 + (k + 0.5) * 6.5)
          if (!x && Math.abs(d) < 17) continue
          plane(arch, x ? 6.22 : 6.52, 7.6, x ? x : d, 3.8, x ? d : z, 0, rot)
        }
    }
    for (let s of [-1, 1])
      for (let i = 0; i < 10; i++)
        plane(arch, 6.72, 7.6, s * (17 + (i + 0.5) * 6.7), 3.8, 37.94, 0, Math.PI)
  }
  function buildings(x, z) {
    if (architecture) {
      scene.remove(architecture)
      architecture.geometry.dispose()
      architecture.material.dispose()
    }
    const positions = [],
      paints = []
    function tri(a, b, c, col) {
      positions.push(...a, ...b, ...c)
      let t = color(col)
      for (let i = 0; i < 3; i++) paints.push(t.r, t.g, t.b)
    }
    function wall(a, b, c, d, col) {
      tri(a, b, c, col)
      tri(a, c, d, col)
    }
    const sand = ['#eebd82', '#f6dba2', '#f7c885', '#f1ad76', '#f8ddbc']
    for (const [name, ht, outline, holes, ext, type] of Campus.buildings) {
      if (!Campus.near(ext, x, z, 230)) continue
      const n = Math.floor(Math.abs(outline[0] * 721))
      const h = type === 'tower' ? 65 : Math.min(ht || (name ? 9 + (n % 4) * 3 : 6 + (n % 3) * 2), 34)
      const fill = type === 'stadium' ? '#cc5342' : type ? '#f6c984' : sand[n % 5]
      const roof = type === 'stadium' ? '#f2e8d2' : ['#cd4b2b', '#c44630', '#d66332'][n % 3]
      const loops = [outline, ...holes],
        points = []
      const vec = (a) => {
        const result = []
        for (let i = 0; i < a.length; i += 2) result.push(new T.Vector2(a[i], a[i + 1]))
        return result
      }
      const outer = vec(outline),
        inner = holes.map(vec)
      const triangles = T.ShapeUtils.triangulateShape(outer, inner)
      for (const q of [outer, ...inner]) for (const v of q) points.push([v.x, h, v.y])
      for (const [a, b, c] of triangles) tri(points[a], points[c], points[b], roof)
      for (const loop of loops)
        Campus.ring(loop, (u, v, s, t) => {
          const length = Math.hypot(u - s, v - t)
          if (!length) return
          const angle = -Math.atan2(t - v, s - u),
            mx = (u + s) / 2,
            mz = (v + t) / 2
          wall([u, 0, v], [s, 0, t], [s, h, t], [u, h, v], fill)
          if (length < 2 || Math.hypot(mx - x, mz - z) > 155) return
          box(roof, mx, h, mz, length + 0.35, 0.54, 0.7, 0, angle)
          box('#ffe8af', mx, h - 0.53, mz, length, 0.3, 0.38, 0, angle)
          if (type === 'arcade' || type === 'church' || type === 'tower' || type === 'stadium') return
          if (length > 12 && Math.hypot(mx - x, mz - z) < 115) {
            box('#85492e', mx, 1.55, mz, 3.42, 3.14, 0.32, 0, angle)
            box('#334054', mx, 1.44, mz, 2.94, 2.88, 0.36, 0, angle)
            box('#e9ba86', mx, 1.5, mz, 0.12, 3, 0.39, 0, angle)
            box('#ad4731', mx, 3.28, mz, 4.7, 0.35, 2.8, 0, angle)
            for (let d of [-1, 1]) {
              let a = mx + 1.94 * Math.cos(angle) * d,
                b = mz - 1.94 * Math.sin(angle) * d
              for (let side of [-1, 1])
                pole('#f6d59b', a + Math.sin(angle) * side, 1.65, b + Math.cos(angle) * side, 0.16, 3.3)
            }
          }
          const count = Math.floor(length / 4)
          for (let i = 0; i < count; i++) {
            const frac = (i + 0.5) / count,
              px = u + (s - u) * frac,
              pz = v + (t - v) * frac
            for (let y = 2; y < h - 1; y += 3.8) {
              if (y === 2 && length > 12 && Math.abs(frac - 0.5) * length < 2.2) continue
              box('#975e46', px, y, pz, 1.92, 2.55, 0.15, 0, angle)
              box('#3f5b72', px, y + 0.08, pz, 1.55, 2.14, 0.2, 0, angle)
              box('#fff1c5', px, y - 1.16, pz, 2.15, 0.22, 0.46, 0, angle)
            }
          }
        })
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(paints, 3))
    geo.computeVertexNormals()
    architecture = new T.Mesh(geo, new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }))
    architecture.receiveShadow = architecture.castShadow = true
    scene.add(architecture)
  }
  function scenery(x, z) {
    batch = staticSet
    batch.begin()
    buildings(x, z)
    const cream = '#ffe7b1',
      wood = '#ac6235',
      dark = '#42344a',
      tile = '#d44a2c'
    if (Math.hypot(x, z) < 245) {
      for (let i of [-1, 1]) {
        box(tile, i * 8.45, 22.23, 46, 20, 0.72, 19, 0, 0, -i * 0.515)
        for (let j = 0; j < 5; j++)
          box(cream, i * 15.75, 7.6, 36.78 - j * 0.11, 1.4 - j * 0.2, 15.4, 0.36)
        for (let k = 0; k < 11; k++) {
          let X = i * (17 + k * 6.7)
          for (let Z of [37.7, -37.7]) {
            box('#e6ac69', X, 3.7, Z, 0.9, 7.4, 0.96)
            box(cream, X, 3.6, Z, 0.58, 7.1, 1.15)
            for (let y of [0.5, 4.2, 7.4]) box(cream, X, y, Z, 1.24, 0.66, 1.52)
          }
        }
        for (let a of [6, 17, 84]) for (let Z of [38, -38]) pole(cream, i * a, 4, Z, 0.68, 8)
        for (let k = 0; k < 10; k++) {
          const X = i * (18 + 6.7 * k)
          box(tile, X, 8.7, 39, 6.8, 0.42, 6, 0.31)
          box(tile, X, 8.7, -39, 6.8, 0.42, 6, -0.31)
        }
      }
      box('#ffc238', 0, 27.6, 37.2, 0.5, 4, 0.6)
      box('#ffc238', 0, 28.4, 37.2, 2.7, 0.48, 0.6)
      for (let i = 0; i < 5; i++)
        box(i % 2 ? '#edbf90' : cream, 0, 0.08 * i, 33 + i * 0.78, 32, 0.14, 0.82)
      for (let s of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const X = 19 * s
          box(dark, X, 4, 32 - i * 20, 0.11, 8, 0.11)
          box('#b81838', X, 6.4, 32 - i * 20, 1.48, 3, 0.09)
          box('#fff3dc', X, 6.4, 32 - i * 20, 0.31, 1.84, 0.12)
          box('#fff3dc', X, 6.7, 32 - i * 20, 0.87, 0.26, 0.12)
        }
      }
    }
    if (Math.hypot(x - 275, z + 89) < 240) {
      for (let s of [-1, 1]) {
        for (let y of [1.4, 11.7, 27, 43]) {
          box(cream, 275, y, -89, 20.8, 0.72, 20.8)
        }
        for (let i of [-1, 0, 1])
          for (let j = 0; j < 8; j++) {
            let y = 5 + j * 5.9
            box('#684646', 275 + i * 4.4, y, -89 + s * 10, 1.04, 2.76, 0.34)
            box('#684646', 275 + s * 10, y, -89 + i * 4.4, 0.34, 2.76, 1.04)
          }
      }
      for (const y of [58, 61, 66]) box(cream, 275, y, -89, 21.2, 1.4, 21.2)
      for (let s of [-1, 1])
        for (let i = -2; i <= 2; i++) {
          box('#583944', 275 + 3 * i, 55, -89 + 10 * s, 1.84, 6, 0.24)
          box('#583944', 275 + 10 * s, 55, -89 + 3 * i, 0.24, 6, 1.84)
          pole(cream, 275 + 4 * i, 70, -89 + 8 * s, 0.8, 8)
          pole(cream, 275 + 8 * s, 70, -89 + 4 * i, 0.8, 8)
        }
      part('ball', tile, 275, 74, -89, 21, 16, 21)
      pole(cream, 275, 82, -89, 0.6, 5)
    }
    if (Math.hypot(x - 582, z + 965) < 230) {
      for (let j = 0; j < 64; j++) {
        if (j % 16 < 2) continue
        const a = ((j + 0.5) * Math.PI) / 32
        for (let i = 0; i < 12; i++) {
          const r = 0.564 + 0.009 * i
          box(
            i === 5 || i === 11 ? '#fdf2cd' : i % 2 ? '#ba192c' : '#f34e45',
            582 + Math.cos(a) * 99 * r,
            i * 1.34 + 0.85,
            -965 + Math.sin(a) * 109 * r,
            7.3,
            1.72,
            1.3,
            0,
            -a - Math.PI / 2,
          )
        }
        if (j % 8 === 3) {
          let u = 582 + Math.cos(a) * 69,
            v = -965 + Math.sin(a) * 76
          pole('#61535c', u, 13, v, 0.28, 26)
          box('#fff9d4', u, 26, v, 6, 2.5, 1, 0, -a - Math.PI / 2)
        }
      }
      for (const s of [-1, 1]) {
        const v = -965 + 50 * s
        pole('#ffcd35', 582, 1.76, v, 0.21, 3.52)
        box('#ffcd35', 582, 3.5, v, 6.4, 0.18, 0.17)
        for (const i of [-3, 3]) pole('#ffcd35', 582 + i, 6.5, v, 0.12, 6.1)
      }
    }
    for (const p of Campus.props) {
      const { x: u, y: v, type } = p
      const d = Math.hypot(u - x, v - z)
      if (d > 175) continue
      const f = Math.sin(u * 4 + v)
      if (type === 'lamp') {
        pole('#283b46', u, 2.2, v, 0.103, 4.4)
        pole('#273638', u, 0.32, v, 0.22, 0.64)
        box('#fff9cf', u, 4.58, v, 0.53, 0.66, 0.53)
        part('cone', '#253443', u, 5.04, v, 0.88, 0.44, 0.88)
      } else if (type === 'cypress') {
        pole('#7e4434', u, 1.32, v, 0.22, 2.64)
        ball('#33783a', u, 3.86, v, 2.72, 6.14, 2.72)
        ball('#4a9732', u, 6.1, v, 2.13, 4.92, 2.13)
      } else if (type === 'oak') {
        pole('#835032', u, 2.2, v, 0.32, 4.4)
        ball('#3d913e', u, 4.9, v, 6, 4.3, 5.6)
        ball(f > 0 ? '#83ba38' : '#61aa31', u + 0.6, 6.5 + f, v - 0.32, 5.2, 4.5, 5.2)
        if (d < 85) ball('#8ec633', u - 1.7, 5.6, v + 0.9, 3.2, 3.6, 3.4)
      } else if (type === 'garden' || type === 'palm') {
        const h = type === 'garden' ? 7 + f * 1.45 : 11 + f * 2
        pole('#995633', u, h / 2, v, 0.32, h)
        if (d < 92) for (let i = 0.4; i < h - 0.25; i += 0.72) pole('#b87443', u, i, v, 0.35, 0.21)
        for (let i = 0; i < 10; i++) {
          const a = i * 2.4 + f,
            dx = Math.cos(a),
            dy = Math.sin(a),
            s = i % 2 ? 1.4 : 0.35
          const c = ['#49952b', '#97c52c', '#5bab2a', '#489633'][i % 4]
          beam(c, u, h, v, u + dx * 2, h + s, v + dy * 2, 0.83, 'cone')
          beam(
            c,
            u + dx * 1.55,
            h + s,
            v + dy * 1.55,
            u + dx * 3.28,
            h + s - 1.75,
            v + dy * 3.28,
            0.98,
            'cone',
          )
        }
        if (type === 'garden') {
          pole('#d58959', u, 0.24, v, 3.2, 0.48)
          pole(cream, u, 0.47, v, 3.25, 0.13)
          pole('#72af33', u, 0.55, v, 3.02, 0.16)
          for (let i = 0; i < 32; i++) {
            const a = (i * Math.PI) / 16,
              X = u + Math.cos(a) * 2.45,
              Z = v + Math.sin(a) * 2.45
            ball(i % 3 ? '#308237' : '#75ad2a', X, 0.76, Z, 1.22, 1, 1.15)
            ball(i % 4 ? '#f12f3b' : '#ffb726', X, 1.22, Z, 0.42, 0.38, 0.43)
          }
        }
      } else if (type === 'bench') {
        for (let i of [-1, 1]) box(dark, u + i * 0.87, 0.31, v, 0.11, 0.64, 0.6)
        for (let i = 0; i < 3; i++) box(wood, u, 0.63, v - 0.24 + i * 0.24, 2.26, 0.1, 0.21)
        for (let i of [0.8, 1.1]) box(wood, u, i, v + 0.31, 2.3, 0.26, 0.12)
      } else if (type === 'rack') {
        for (let i = -1; i <= 1; i++)
          part('ring', '#586778', u + 0.64 * i, 0.44, v, 1, 1, 1, 0, Math.PI / 2)
        box(dark, u, 0.1, v, 1.8, 0.16, 0.15)
      } else {
        for (const [r, h, y] of [
          [2.35, 0.64, 0.32],
          [2.5, 0.18, 0.64],
          [0.3, 2.8, 1.9],
          [1.27, 0.23, 1.89],
          [0.8, 0.24, 2.85],
        ])
          pole(cream, u, y, v, r, h)
        for (const [r, y] of [
          [2.29, 0.74],
          [1.19, 2.04],
          [0.67, 3],
        ])
          pole('#3bdde8', u, y, v, r, 0.08)
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6
          beam('#7ff4ff', u, 2.04, v, u + 2 * Math.sin(a), 0.72, v + 2 * Math.cos(a), 0.13)
        }
      }
    }
    batch.end()
  }
  const ink = '#18182d',
    white = '#fff6df',
    red = '#e72337'
  const shirts = [
    red,
    '#3089de',
    '#ffb22a',
    '#7641bb',
    '#00ab91',
    '#f6ebdb',
    '#ec5081',
    '#285189',
    '#442148',
  ]
  const skins = [
    '#ffb974',
    '#a65639',
    '#ffc78a',
    '#a96340',
    '#ffd198',
    '#ee9c66',
    '#874732',
    '#f5b277',
    '#f1a96b',
  ]
  // Rider-local coordinates. +Z points toward the front wheel.
  const frame = new T.Object3D(),
    pointA = new T.Vector3(),
    pointB = new T.Vector3()
  function model(type, col, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    dummy.position.set(x, y, z).applyMatrix4(frame.matrix)
    dummy.rotation.set(rx, ry, rz, 'YXZ')
    dummy.quaternion.premultiply(frame.quaternion)
    dummy.scale.set(w, h, d)
    batch.put(type, col, dummy)
  }
  function limb(c, x, y, z, u, v, w, r) {
    pointA.set(x, y, z).applyMatrix4(frame.matrix)
    pointB.set(u, v, w).applyMatrix4(frame.matrix)
    beam(c, pointA.x, pointA.y, pointA.z, pointB.x, pointB.y, pointB.z, r)
  }
  function actor(b, detail) {
    const { id, x, y, angle, step, air } = b
    const skin = skins[id],
      shirt = shirts[id],
      hair = id % 3 === 2 ? '#9d502b' : '#382539'
    const ride = b.bike && air <= 0,
      phase = step * 1.4
    const fall = air > 0 ? Math.sin(Math.PI * air) * 4 : 0
    const h = ride ? 1.23 : 1.04 + Math.abs(Math.sin(phase)) * 0.05
    const lean = air > 0 ? air * 7 * b.spin : b.dive > 0 ? Math.sin(b.dive * 7) * b.spin : -(b.lean || 0)
    frame.position.set(x, fall + 1, y)
    frame.rotation.set(air > 0 ? air * 5 : 0, Math.PI / 2 - angle, lean, 'YXZ')
    frame.updateMatrix()
    frame.position.add(V.set(0, -1, 0).applyQuaternion(frame.quaternion))
    frame.updateMatrix()
    const a = ride ? 0.2 : 0
    if (ride) {
      for (const s of [-1, 1]) {
        const z = s * 0.68
        model('ring', ink, 0, 0.465, z, 0.94, 0.94, 1.35, 0, Math.PI / 2)
        if (detail) {
          model('ring', '#c4d0df', 0, 0.465, z, 0.805, 0.805, 0.42, 0, Math.PI / 2)
          for (let j = 0; j < 5; j++) {
            const rot = phase * 1.7 + (j * Math.PI) / 5
            model('box', '#b6bdc9', 0, 0.465, z, 0.023, 0.77, 0.018, rot)
          }
          limb('#5f7288', -0.108, 0.465, z, 0.108, 0.465, z, 0.086)
        }
        limb(shirt, s * 0.095, 0.46, -0.68, s * 0.06, 1.08, -0.19, 0.064)
        limb(red, s * 0.095, 0.46, -0.68, s * 0.06, 0.45, 0, 0.06)
        limb('#bcc1d1', s * 0.089, 0.46, 0.68, s * 0.06, 1.23, 0.45, 0.076)
      }
      limb(shirt, 0, 1, -0.22, 0, 1.01, 0.49, 0.105)
      limb(shirt, 0, 0.45, 0, 0, 1, 0.49, 0.115)
      limb(ink, 0, 0.45, 0, 0, 1.1, -0.21, 0.084)
      limb(ink, -0.46, 1.23, 0.46, 0.46, 1.23, 0.46, 0.08)
      model('box', ink, 0, 1.08, -0.21, 0.28, 0.1, 0.37)
      model('box', '#ff3534', 0, 1.06, -0.435, 0.16, 0.09, 0.06)
    }
    model('round', shirt, 0, h + 0.17, 0, 0.78, 0.95, 0.55, a)
    model('ball', skin, 0, h + 0.89, a, 0.69, 0.69, 0.68)
    model('round', hair, 0, h + 1.01, a - 0.055, 0.75, 0.62, 0.72)
    if (ride || id === 2) {
      model('ball', shirt, 0, h + 1.15, a, 0.81, 0.52, 0.82)
      model('box', shirt, 0, h + 1.04, a + (id ? 1 : -1) * 0.34, 0.67, 0.071, 0.44)
      if (!id) {
        model('box', '#941531', 0, h + 1.085, a - 0.38, 0.32, 0.09, 0.04)
        model('box', white, 0, h + 1.1, a - 0.41, 0.26, 0.035, 0.03)
        model('ball', red, 0, h + 1.42, a, 0.1, 0.07, 0.1)
      }
    }
    if (detail) {
      model('ball', skin, 0, h + 0.825, a + 0.085, 0.64, 0.55, 0.61)
      for (let s of [-1, 1]) {
        model(
          'box',
          ink,
          s * 0.156,
          h + 0.89,
          a + 0.36,
          ride ? 0.285 : 0.065,
          ride ? 0.145 : 0.105,
          0.063,
        )
        model('ball', skin, s * 0.34, h + 0.84, a, 0.11, 0.17, 0.11)
      }
      model('box', white, 0, h + 0.74, a + 0.39, 0.2, 0.06, 0.03)
    }
    const pack = id ? '#814b35' : '#ffbd15'
    model('box', id ? '#412b34' : '#b75916', 0, h + 0.21, -0.284, 0.55, 0.7, 0.27, a)
    model('box', pack, 0, h + 0.23, -0.326, 0.51, 0.67, 0.28, a)
    model('box', pack, 0, h + 0.12, -0.478, 0.44, 0.3, 0.105, a)
    model('box', ink, 0, h + 0.22, -0.54, 0.39, 0.036, 0.02, a)
    if (!id) {
      model('box', white, 0, h + 0.365, -0.455, 0.2, 0.105, 0.045, a)
      model('box', '#ffeb75', 0, h + 0.07, -0.54, 0.32, 0.042, 0.016, a)
      for (let s of [-1, 1]) {
        model('box', '#cf6b13', s * 0.206, h + 0.21, -0.487, 0.033, 0.5, 0.05, a)
        model('box', '#e78726', s * 0.25, h + 0.2, -0.23, 0.075, 0.66, 0.15, a)
      }
    }
    for (let s of [-1, 1]) {
      const dy = Math.sin(phase) * s,
        dz = Math.cos(phase) * s
      const footY = ride ? 0.46 + 0.205 * dy : 0.106 + Math.max(0, dy) * 0.21
      const footZ = ride ? 0.22 * dz : 0.35 * dz
      const knee = ride ? 0.34 + dz * 0.11 : footZ * 0.5
      limb('#294273', s * 0.15, h - 0.09, -0.13, s * 0.226, h - 0.34 + dy * 0.1, knee, 0.23)
      limb('#243561', s * 0.226, h - 0.34 + dy * 0.1, knee, s * 0.206, footY, footZ, 0.185)
      model('box', white, s * 0.21, footY, footZ + 0.057, 0.21, 0.185, 0.36)
      model('box', ink, s * 0.21, footY - 0.088, footZ + 0.05, 0.22, 0.044, 0.38)
      const hand = ride ? 0.46 : b.phone ? 0.37 : -dz * 0.34
      const handY = ride ? 1.23 : b.phone ? 1.39 : 0.88
      limb(shirt, s * 0.26, h + 0.42, 0.05, s * 0.43, h + 0.14, 0.1, 0.246)
      limb(shirt, s * 0.43, h + 0.14, 0.1, s * 0.36, handY, hand, 0.184)
      model('round', skin, s * 0.36, handY, hand, 0.19, 0.19, 0.2)
      if (!ride && b.phone && s === 1) model('box', ink, 0.33, 1.49, 0.4, 0.19, 0.32, 0.056, 0.35)
    }
  }
  function render(g) {
    const p = g.player,
      x = p.x,
      z = p.y,
      cos = Math.cos(g.view),
      sin = Math.sin(g.view)
    if (Math.hypot(x - bx, z - bz) > 36) {
      bx = x
      bz = z
      scenery(x, z)
    }
    ground(x, z)
    let dist = cam.aspect < 0.95 ? 8.9 : 7.55
    for (let d = 0.5; d <= dist; d += 0.33) {
      if (Campus.blocked(x - cos * d, z - sin * d, 0.32, true)) {
        dist = Math.max(0.4, d - 0.42)
        break
      }
    }
    g.camDist = Math.min(dist, (g.camDist || dist) + 0.13)
    const shake = g.shake * 0.013
    cam.position.set(
      x - cos * g.camDist + rand(-shake, shake),
      3.95 + Math.max(0, 3.8 - g.camDist) * 0.72 + rand(-shake, shake),
      z - sin * g.camDist + rand(-shake, shake),
    )
    cam.fov = (cam.aspect < 0.95 ? 72 : 64) + Math.max(0, p.speed - 17) * 0.48
    cam.updateProjectionMatrix()
    cam.lookAt(
      x + cos * (g.camDist * 0.62),
      Math.min(1.78, g.camDist * 0.36),
      z + sin * (g.camDist * 0.62),
    )
    if (g.high) {
      cam.position.set(x - cos * g.camDist, 20, z - sin * g.camDist)
      cam.lookAt(x + cos * 3, 0, z + sin * 3)
    }
    cam.rotateZ((p.lean || 0) * 0.055)
    sky.position.copy(cam.position)
    sun.target.position.set(x + cos * 10, 0, z + sin * 10)
    sun.position.copy(sun.target.position).add(V.set(-34, 77, -43))
    batch = dynamic
    batch.begin()
    actor(p, true)
    for (const b of g.people) {
      const dx = b.x - x,
        dz = b.y - z,
        d2 = dx * dx + dz * dz
      if (d2 > 86 * 86 || dx * cos + dz * sin < -8) continue
      actor(b, d2 < 28 * 28)
    }
    for (const m of g.marks) {
      const l = Math.hypot(m.x - m.bx, m.y - m.by)
      if (l > 0) beam('#704637', m.x, 0.024, m.y, m.bx, 0.024, m.by, 0.104, 'box')
    }
    for (const e of g.effects) {
      const k = e.t / e.life,
        t = e.life - e.t
      if (e.type === 'bag' || e.type === 'hat' || e.type === 'wheel') {
        const h = 1.6 + 7 * t - 10 * t * t
        if (e.type === 'wheel') part('ring', ink, e.x, h, e.y, 0.9, 0.9, 0.9, t * 8, t * 4)
        else {
          box(e.type === 'bag' ? '#c37721' : red, e.x, h, e.y, 0.5, 0.33, 0.49, e.spin * t, 5 * t)
          if (e.type === 'hat') box(red, e.x, h - 0.09, e.y, 0.7, 0.07, 0.59, e.spin * t, 5 * t)
        }
      } else if (['spark', 'jet', 'dust'].includes(e.type)) {
        const size = (e.type === 'spark' ? 0.29 : 0.4) * k
        const h = e.type === 'spark' ? 1 + t * e.spin * 0.66 : 0.3 + t
        ball(
          e.type === 'spark' ? e.color : e.type === 'jet' ? '#35edff' : '#fff7d4',
          e.x,
          h,
          e.y,
          size,
          size,
          size,
        )
      }
    }
    for (const prop of Campus.props) {
      if (prop.type !== 'fountain' || Math.hypot(prop.x - x, prop.y - z) > 65) continue
      for (let i = 0; i < 18; i++) {
        const f = (i * 0.14 + g.elapsed * 1.62) % 1
        ball(
          '#a6faff',
          prop.x + Math.sin(i) * f,
          3.42 + f * 3 - 3.8 * f * f,
          prop.y + Math.cos(i) * f,
          0.11,
          0.22,
          0.11,
        )
      }
    }
    batch.end()
    renderer.render(scene, cam)
  }
  function project(x, h, z) {
    V.set(x, h, z).project(cam)
    if (V.z > 1 || V.z < -1) return null
    return [((V.x + 1) * W) / 2, ((1 - V.y) * H) / 2]
  }
  return { render, init, resize, project }
})()
