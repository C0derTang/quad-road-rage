// Three.js rendering. The simulation uses metres on the XZ plane.
const World = (() => {
  const T = THREE
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(58, 1, 0.08, 2650)
  const sun = new T.DirectionalLight(0xffedcf, 2.37)
  const light = new T.HemisphereLight(0xe5efff, 0xf8dac2, 1.68)
  const dummy = new T.Object3D(),
    V = new T.Vector3(),
    up = new T.Vector3(0, 1, 0)
  const material = new T.MeshLambertMaterial({ flatShading: true })
  let landmarks, masonry, detail
  let datum = null
  const shape = {
    frond: frond(),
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
    constructor(moving, shader = material) {
      this.shader = shader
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
        const next = new T.InstancedMesh(shape[type], this.shader, size)
        next.castShadow = next.receiveShadow = this !== ghosts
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
      obj.matrix.elements[13] += datum ?? Relief.height(obj.position.x, obj.position.z)
      m.setColorAt(m.count, color(this === ghosts ? (col === ink ? '#1179aa' : '#4bfff9') : col))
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
  // A ghost can occupy the same lane without hiding the real rider or throwing a shadow.
  const ghosts = new Batch(
    true,
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  )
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
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h, rx ? 36 : 1, rx ? 36 : 1), mat)
    mesh.rotation.set(rx, ry, 0)
    mesh.position.set(x, y + (rx ? 0 : Relief.height(x, z)), z)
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
    scene.fog = new T.Fog('#e4e9e8', 100, 500)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -56, right: 56, bottom: -56, top: 56, near: 1, far: 218 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.bias = -0.00032
    sun.shadow.normalBias = 0.024
    scene.add(sun, sun.target, light)
    staticSet = new Batch(false)
    dynamic = new Batch(true)
    const gradient = canvasTex(2048, 1024, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 1024)
      g.addColorStop(0, '#2865af')
      g.addColorStop(0.45, '#8abfe6')
      g.addColorStop(0.55, '#e4e9e8')
      g.addColorStop(1, '#e4e9e8')
      c.fillStyle = g
      c.fillRect(0, 0, 2048, 1024)
      for (let i = 0; i < 56; i++) {
        const x = Math.random() * 2048,
          y = 250 + Math.random() * 240
        for (let j = 0; j < 25; j++) {
          const u = x + Math.random() * 164,
            v = y + Math.random() * 32
          c.save()
          c.translate(u, v)
          c.scale(3, 1)
          const cloud = c.createRadialGradient(0, 0, 0, 0, 0, 4 + Math.random() * 14)
          cloud.addColorStop(0, '#fffaf141')
          cloud.addColorStop(1, '#ffffff00')
          c.fillStyle = cloud
          c.fillRect(-26, -26, 52, 52)
          c.restore()
        }
      }
      for (let j = 0; j < 2; j++) {
        c.fillStyle = j ? '#92aa9e' : '#9db3c2'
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
    sky.renderOrder = -1
    sky.material.depthWrite = false
    scene.add(sky)
    masonry = [makeSurface('stone'), makeSurface('tile')]
    Relief.init(scene, masonry[0], masonry[1])
    detail = groundDetail()
    // Keep the tower in world space, with regular depth testing behind roofs.
    // The short-range fog and streamed mesh radius still apply to the city blocks.
    const skyline = new T.MeshLambertMaterial({ flatShading: true })
    skyline.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <fog_fragment>',
        'gl_FragColor.rgb=mix(gl_FragColor.rgb, fogColor, smoothstep(90.,1350.,vFogDepth)*.91);',
      )
    }
    batch = new Batch(false, skyline)
    datum = Relief.height(275, -89)
    landmarks = createLandmarks({ scene, box, pole, part, beam, canvasTex, plane })
    batch.end()
    datum = null
    resize()
  }
  function resize(width, height) {
    if (!renderer) return
    if (!width || !height) {
      const factor = Math.min(devicePixelRatio, 1.6, Math.sqrt(2100000 / (innerWidth * innerHeight)))
      width = Math.round(innerWidth * factor)
      height = Math.round(innerHeight * factor)
    }
    renderer.setSize(width, height, false)
    cam.aspect = width / height
    cam.updateProjectionMatrix()
  }
  function groundDetail() {
    const tex = canvasTex(512, 512, (c, w, h) => {
      const pixels = c.createImageData(w, h)
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const n = (i + j * w) * 4
          const shade = (Math.random() + Math.random() - 1) * 65
          const edge = Math.min(i % 128, j % 128)
          pixels.data[n] = 128 + shade
          pixels.data[n + 1] =
            128 +
            shade +
            (edge <= 1 ? -80 : edge === 2 ? 28 : 0) +
            6 * Math.sin(2 * Math.floor(i / 128) + Math.floor(j / 128))
          pixels.data[n + 2] = 128 + shade
          pixels.data[n + 3] = 255
        }
      c.putImageData(pixels, 0, 0)
    })
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    return (shader) => {
      shader.uniforms.detailMap = { value: tex }
      shader.uniforms.aerial = { value: Relief.photo }
      shader.vertexShader =
        'varying vec2 campusUV;\n' +
        shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          `
        #include <worldpos_vertex>
        vec3 site=(modelMatrix*vec4(transformed,1.)).xyz;
        campusUV=(vec2(1535.768,1364.457)+vec2(.9659*site.x-.25878*site.z,-.25878*site.x-.9659*site.z)*vec2(1.25757,1.262))/2816.;
      `,
        )
      shader.fragmentShader =
        'uniform sampler2D detailMap;uniform sampler2D aerial;varying vec2 campusUV;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        vec3 photo=texture2D(aerial,campusUV).rgb;
        float lawn=smoothstep(.02,.085,diffuseColor.g-diffuseColor.r);
        float farView=smoothstep(72.,198.,vFogDepth);
        diffuseColor.rgb=mix(diffuseColor.rgb,photo*1.15,mix(.07+.18*lawn,.7,farView));
        vec2 detail = texture2D(detailMap, vMapUv * 18.).rg;
        float paving = smoothstep(0.05,0.2,diffuseColor.r-diffuseColor.b);
        diffuseColor.rgb *= 0.76 + 1.10 * mix(detail.r,detail.g,paving);
      `,
        )
    }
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
          for (const p of Campus.props) {
            if (Math.abs(p.x - X) > 80 || Math.abs(p.y - Z) > 80) continue
            const r = p.type === 'garden' ? 5.2 : p.type === 'oak' ? 4 : 2
            const shadow = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
            shadow.addColorStop(0, '#291b0c94')
            shadow.addColorStop(1, '#291b0c00')
            c.fillStyle = shadow
            c.fillRect(p.x - r, p.y - r, r * 2, r * 2)
          }
          for (let k = 0; k < 3800; k++) {
            c.fillStyle = k % 2 ? '#fff7c016' : '#6339270d'
            c.fillRect(
              a * size + Math.random() * size,
              b * size + Math.random() * size,
              0.1 + Math.random() * 0.36,
              0.1 + Math.random() * 0.22,
            )
          }
          // The paint and physical edge use the same perimeter.
          c.strokeStyle = '#a5362c'
          c.lineWidth = 0.58
          c.beginPath()
          Campus.ring(Campus.boundary, (x, y, u, v) => {
            c.moveTo(x, y)
            c.lineTo(u, v)
          })
          c.stroke()
        })
        const mesh = plane(tex, size, size, X, 0, Z, -Math.PI / 2)
        Relief.terrainTile(mesh)
        mesh.material.onBeforeCompile = detail
        mesh.i = a
        mesh.j = b
        tiles.set(id, mesh)
      }
  }
  // Repeating surface detail, independent of the streamed campus tile resolution.
  function makeSurface(kind) {
    const map = canvasTex(512, 512, (c, w, h) => {
      const roof = kind === 'tile'
      c.fillStyle = roof ? '#a18475' : '#a79681'
      c.fillRect(0, 0, w, h)
      const dx = roof ? 16 : 128,
        dy = roof ? 32 : 64
      for (let y = 0; y < h; y += dy)
        for (let x = roof ? 0 : -((y / dy) % 2) * 64; x < w; x += dx) {
          const v = 228 + Math.random() * 26
          if (roof) {
            const g = c.createLinearGradient(x, 0, x + dx, 0)
            g.addColorStop(0, '#b69489')
            g.addColorStop(0.5, '#fffafa')
            g.addColorStop(1, '#ad9892')
            c.fillStyle = g
          } else c.fillStyle = 'rgb(' + v + ',' + (v - 2) + ',' + (v - 5) + ')'
          c.fillRect(x + 1, y + 1, dx - 1, dy - 1)
          c.fillStyle = '#48392a33'
          c.fillRect(x, y, dx, 2)
        }
      const pixels = c.getImageData(0, 0, w, h)
      for (let i = 0; i < pixels.data.length; i += 4) {
        const r = (Math.random() + Math.random() - 1) * 39
        for (let k = 0; k < 3; k++) pixels.data[i + k] += r
      }
      c.putImageData(pixels, 0, 0)
    })
    map.wrapS = map.wrapT = T.RepeatWrapping
    return new T.MeshLambertMaterial({ map, side: T.DoubleSide, vertexColors: true })
  }
  // Long, arched leaves with individual hanging leaflets on a continuous midrib.
  function frond() {
    const geo = new T.BufferGeometry(),
      vertices = []
    const y = (t) => 4 * t * (1 - t) - t
    for (let i = 0; i < 21; i++) {
      const t = i / 21,
        n = t + 1 / 21,
        w = 0.08 + 0.42 * Math.sin(Math.PI * t) ** 0.64
      for (const s of [-1, 1]) {
        const a = [0, y(t), t],
          b = [s * w, y(t) - w * 0.53, t + 0.085],
          d = [0, y(n), n]
        vertices.push(...a, ...b, ...d, ...d, ...b, ...a)
        const e = [s * w * 0.87, y(n) - w * 0.39, n + 0.048]
        vertices.push(...b, ...e, ...d, ...d, ...e, ...b)
      }
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geo.computeVertexNormals()
    return geo
  }
  function buildings(x, z) {
    if (architecture) {
      scene.remove(architecture)
      architecture.geometry.dispose()
    }
    const positions = [],
      paints = [],
      uvs = [],
      roofFaces = []
    function tri(a, b, c, col, roof = false) {
      if (roof) {
        roofFaces.push([a, b, c, col])
        return
      }
      for (const [x, y, z] of [a, b, c]) positions.push(x, y + Relief.height(x, z), z)
      const t = color(col)
      const alongX =
        Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]) || Math.abs(c[0] - a[0]) > Math.abs(c[2] - a[2])
      for (const [x, y, z] of [a, b, c]) {
        const f = y < 0.2 ? 0.68 : 1
        paints.push(t.r * f, t.g * f, t.b * f)
        if (drawingRoofs) uvs.push(x / 6, z / 6)
        else uvs.push((alongX ? x : z) / 5.5, y / 4)
      }
    }
    let drawingRoofs = false
    function wall(a, b, c, d, col) {
      tri(a, b, c, col)
      tri(a, c, d, col)
    }
    const sand = ['#dfba8c', '#e6d3b1', '#edd0a2', '#dfaf8b', '#fae6ce']
    for (const building of Campus.buildings) {
      const [name, ht, outline, holes, ext, type] = building
      const measured = Relief.roofs.get(building)
      if (type === 'tower' || !Campus.near(ext, x, z, 230)) continue
      const n = Math.floor(Math.abs(outline[0] * 721))
      const h =
        measured ??
        (name === 'Bing Wing' ? 22 : Math.min(ht || (name ? 9 + (n % 4) * 3 : 6 + (n % 3) * 2), 34))
      const fill = type ? '#e2bd89' : sand[n % 5]
      const roof = ['#b85e42', '#b25239', '#c86a44'][n % 3]
      const loops = [outline, ...holes],
        points = []
      const vec = (a) => {
        const result = []
        for (let i = 0; i < a.length; i += 2) result.push(new T.Vector2(a[i], a[i + 1]))
        return result
      }
      if (!measured) {
        const outer = vec(outline),
          inner = holes.map(vec)
        const triangles = T.ShapeUtils.triangulateShape(outer, inner)
        for (const q of [outer, ...inner]) for (const v of q) points.push([v.x, h, v.y])
        if (type === 'arcade' || type === 'church') {
          const [X, Z, U, V] = ext,
            W = U - X,
            D = V - Z
          const church = type === 'church'
          const lift = church ? 11.2 : Math.min(4.2, Math.min(W, D) * 0.18)
          const a = [X, h, Z],
            b = [U, h, Z],
            c = [U, h, V],
            d = [X, h, V]
          const inset = church ? 0 : Math.min(W, D) * 0.5
          const l = [W > D ? X + inset : X + W / 2, h + lift, W > D ? Z + D / 2 : Z + inset]
          const r = [W > D ? U - inset : X + W / 2, h + lift, W > D ? Z + D / 2 : V - inset]
          tri(a, b, W > D ? r : l, church ? fill : roof, !church)
          tri(b, c, W > D ? r : l, roof, true)
          tri(c, d, W > D ? l : r, church ? fill : roof, !church)
          tri(d, a, W > D ? l : r, roof, true)
          tri(a, l, r, roof, true)
          tri(c, l, r, roof, true)
        } else for (const [a, b, c] of triangles) tri(points[a], points[c], points[b], roof, true)
      }
      for (const loop of loops)
        Campus.ring(loop, (u, v, s, t) => {
          const length = Math.hypot(u - s, v - t)
          if (!length) return
          const angle = -Math.atan2(t - v, s - u),
            mx = (u + s) / 2,
            mz = (v + t) / 2
          if (!measured) wall([u, 0, v], [s, 0, t], [s, h, t], [u, h, v], fill)
          if (length < 2 || Math.hypot(mx - x, mz - z) > 155) return
          if (
            (type === 'church' && v === 37 && t === 37) ||
            (name === 'Huang Engineering Center' && mz < 35) ||
            (name === 'Bing Wing' && mx < 204)
          )
            return
          if (!measured) box(roof, mx, h, mz, length + 0.35, 0.54, 0.7, 0, angle)
          if (!measured) box('#ffe8af', mx, h - 0.53, mz, length, 0.3, 0.38, 0, angle)
          if (type === 'arcade' || type === 'church') return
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
              if (Math.hypot(px - x, pz - z) < 94) {
                box('#382f2c', px, y + 0.08, pz, 0.075, 2.11, 0.24, 0, angle)
                box('#382f2c', px, y + 0.42, pz, 1.55, 0.079, 0.24, 0, angle)
              }
              box('#fff1c5', px, y - 1.16, pz, 2.15, 0.22, 0.46, 0, angle)
            }
          }
        })
    }
    const geo = new T.BufferGeometry()
    const wallCount = positions.length / 3
    drawingRoofs = true
    for (const [a, b, c, col] of roofFaces) tri(a, b, c, col)
    geo.addGroup(0, wallCount, 0)
    geo.addGroup(wallCount, positions.length / 3 - wallCount, 1)
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(paints, 3))
    geo.computeVertexNormals()
    architecture = new T.Mesh(geo, masonry)
    architecture.receiveShadow = architecture.castShadow = true
    scene.add(architecture)
  }
  function scenery(x, z) {
    batch = staticSet
    batch.begin()
    buildings(x, z)
    const cream = '#ffe7b1',
      wood = '#ac6235',
      dark = '#42344a'
    landmarks(x, z)
    for (const [a, b, c, d] of Campus.curbs) {
      if (Math.hypot(a - x, b - z) > 180) continue
      box('#ba9471', (a + c) / 2, 0.046, (b + d) / 2, c - a + 0.28, 0.092, d - b + 0.28)
      box('#f7e3bd', (a + c) / 2, 0.099, (b + d) / 2, c - a + 0.19, 0.021, d - b + 0.19)
    }
    // Low cardinal rails keep the skyline visible and show where to turn.
    Campus.ring(Campus.boundary, (a, b, c, d) => {
      const count = Math.ceil(Math.hypot(c - a, d - b) / 3.8)
      const u = (c - a) / count,
        v = (d - b) / count
      const yaw = -Math.atan2(v, u)
      for (let i = 0; i < count; i++) {
        const X = a + u * i,
          Z = b + v * i
        if (Math.hypot(X - x, Z - z) > 190) continue
        pole('#84302a', X, 0.48, Z, 0.115, 0.96)
        pole(cream, X, 0.95, Z, 0.13, 0.13)
        box('#ae3129', X + u / 2, 0.67, Z + v / 2, Math.hypot(u, v) + 0.03, 0.18, 0.15, 0, yaw)
        box(cream, X + u / 2, 0.77, Z + v / 2, Math.hypot(u, v) + 0.03, 0.045, 0.16, 0, yaw)
      }
    })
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
        ball('#416532', u, 5.1, v, 6, 4.3, 5.6)
        if (d < 100)
          for (let j = 0; j < 8; j++) {
            const a = j * 2.4 + f,
              dx = Math.sin(a) * 2,
              dz = Math.cos(a) * 2
            beam('#735137', u, 2.2, v, u + dx, 5.3 + f, v + dz, 0.23)
            ball(
              ['#607b37', '#4e7138', '#778e3d'][j % 3],
              u + dx,
              5.8 + Math.sin(3 * a),
              v + dz,
              3.6,
              3.9,
              3.8,
            )
          }
        ball(f > 0 ? '#739241' : '#628338', u + 0.6, 6.5 + f, v - 0.32, 5.2, 4.5, 5.2)
        if (d < 85) ball('#8fa449', u - 1.7, 5.6, v + 0.9, 3.2, 3.6, 3.4)
      } else if (type === 'garden' || type === 'palm') {
        const h = type === 'garden' ? 7 + f * 1.45 : 11 + f * 2
        pole('#79513a', u, h / 2, v, 0.31, h)
        if (d < 85) for (let j = 0.28; j < h; j += 0.43) pole('#92735a', u, j, v, 0.325, 0.24)
        ball('#61442d', u, h - 0.18, v, 1.42, 2.05, 1.34)
        for (let i = 0; i < (d < 90 ? 23 : 12); i++) {
          const a = i * 2.4 + f
          const col = ['#47632a', '#638436', '#82983e', '#587835', '#426232'][i % 5]
          part('frond', col, u, h, v, 1.24, 1.91, 3.72, (i % 6) * 0.265 - 0.96, a)
          if (i < 8 && d < 90) part('frond', '#796035', u, h - 0.14, v, 0.82, 0.98, 2.46, 0.78, a)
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
        // Breakable racks are part of the dynamic batch.
        continue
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
  function wheel(z, phase, detail, size, road, flame) {
    const rim = flame ? '#ff7812' : road ? '#fbbc28' : '#c4d0df'
    model('ring', ink, 0, 0.465, z, 0.94 * size, 0.94 * size, road ? 0.86 : 1.35 * size, 0, Math.PI / 2)
    if (!detail) return
    model(
      'ring',
      rim,
      0,
      0.465,
      z,
      0.805 * size,
      0.805 * size,
      (road || flame ? 1.18 : 0.42) * size,
      0,
      Math.PI / 2,
    )
    for (let j = 0; j < 5; j++) {
      const rot = (phase * 1.7) / size + (j * Math.PI) / 5
      model('box', road ? ink : '#b6bdc9', 0, 0.465, z, road ? 0.052 : 0.023, 0.77 * size, 0.018, rot)
    }
    limb('#5f7288', -0.108, 0.465, z, 0.108, 0.465, z, 0.086)
    if (flame) {
      for (let i = 0; i < 8; i++) {
        const t = (phase * 1.7) / size + (i * Math.PI) / 4
        const r = 0.49 * size
        model(
          'cone',
          i % 2 ? '#ff5d0c' : '#ffbf18',
          0,
          0.465 + r * Math.cos(t),
          z + r * Math.sin(t),
          0.16,
          0.31 * size,
          0.22,
          t - 0.52,
        )
      }
    }
  }
  function passenger(phase) {
    // The tandem's second rider is a conspicuously unhelpful rubber duck.
    const gold = '#ffcb18'
    model('ball', gold, 0, 1.52, -1.26, 0.94, 0.88, 1.02)
    model('ball', gold, 0, 2.03, -1.28, 0.91, 0.87, 0.91)
    model('round', '#ff711c', 0, 1.96, -1.68, 0.68, 0.23, 0.39)
    model('ball', red, 0, 2.34, -1.28, 0.92, 0.44, 0.9)
    model('box', red, 0, 2.34, -1.74, 0.64, 0.06, 0.36)
    for (const side of [-1, 1]) {
      model('ball', ink, side * 0.185, 2.1, -1.68, 0.1, 0.125, 0.108)
      model(
        'round',
        '#f79c14',
        side * 0.48,
        1.55,
        -1.25,
        0.53,
        0.18,
        0.65,
        0,
        0,
        side * Math.sin(phase) * 0.58,
      )
    }
  }
  function bicycle(skin, phase, jersey, detail, size, flame) {
    const tandem = skin === 2,
      road = skin === 1,
      rusty = skin === 0
    const paint = road ? '#16f0da' : tandem ? '#ffbe1d' : rusty ? '#a7491c' : jersey
    const rear = -0.68 * size - (tandem ? 1.15 : 0)
    const seat = tandem ? -1.26 : -0.21
    const fork = skin === 3 ? 0 : 0.68 * size
    wheel(fork, phase, detail, size, road, flame)
    if (skin === 3) {
      for (const s of [-1, 1]) limb('#b15aff', s * 0.12, 0.465, 0, s * 0.055, 1.08, -0.12, 0.075)
      model('box', ink, 0, 1.08, -0.12, 0.28, 0.1, 0.37)
      return
    }
    wheel(rear, phase, detail, size, road, flame)
    for (const s of [-1, 1]) {
      limb(paint, s * 0.095, 0.46, rear, s * 0.06, 1.08, seat, 0.064)
      limb(paint, s * 0.095, 0.46, rear, s * 0.06, 0.45, 0, 0.06)
      limb(road ? ink : '#bcc1d1', s * 0.089, 0.46, fork, s * 0.06, 1.23, 0.45, 0.076)
      if (road) {
        limb('#ffbe1d', s * 0.4, 1.23, 0.46, s * 0.4, 1.03, 0.55, 0.07)
        limb(ink, s * 0.4, 1.03, 0.55, s * 0.4, 1.03, 0.33, 0.07)
      }
    }
    limb(paint, 0, 1, seat, 0, 1.01, 0.49, 0.105)
    limb(paint, 0, 0.45, 0, 0, 1, 0.49, 0.115)
    limb(ink, 0, 0.45, 0, 0, 1.1, -0.21, 0.084)
    limb(ink, -0.46, 1.23, 0.46, 0.46, 1.23, 0.46, 0.08)
    model('box', ink, 0, 1.08, -0.21, 0.28, 0.1, 0.37)
    model('box', '#ff3534', 0, 1.06, seat - 0.22, 0.16, 0.09, 0.06)
    if (tandem) {
      limb(ink, 0, 0.45, -1, 0, 1.11, seat, 0.084)
      limb(paint, 0, 1.02, -0.19, 0, 0.45, -1, 0.085)
      model('box', ink, 0, 1.08, seat, 0.3, 0.1, 0.38)
      passenger(phase)
    }
    if (rusty) {
      // Chipped fender, mismatched bolt and a milk crate.
      model('box', '#83341a', 0, 1, rear, 0.2, 0.08, 0.6, 0.08)
      model('box', '#da712e', 0, 1.035, rear - 0.21, 0.22, 0.056, 0.19, 0.08)
      model('box', '#8c381b', 0, 1.16, 0.83, 0.68, 0.26, 0.43)
      for (let i = 0; i < 3; i++) model('box', '#d68c53', 0, 1.09 + i * 0.1, 0.83, 0.7, 0.05, 0.45)
    }
  }

  const costumes = { professor: '#5e4841', premed: white, founder: '#173155', thief: ink }
  function actor(b, detail, flame = false) {
    const { id, x, y, angle, step, air, role } = b
    datum = Relief.height(x, y)
    const skin = skins[id],
      shirt = role === 'fan' ? (id % 2 ? red : white) : costumes[role] || shirts[id],
      hair = role === 'professor' ? '#e4e4e0' : id % 3 === 2 ? '#9d502b' : '#382539'
    const ride = b.bike && air <= 0,
      phase = step * 1.4
    const fall = air > 0 ? Math.sin(Math.PI * air) * 4 : 0
    const h = ride ? 1.23 : 1.04 + Math.abs(Math.sin(phase)) * 0.05
    const lean = air > 0 ? air * 7 * b.spin : b.dive > 0 ? Math.sin(b.dive * 7) * b.spin : b.lean || 0
    const hop = b.hop ? 1 - b.hop / 0.34 : 0
    const lift = 0.38 * Math.sin(hop * Math.PI) + (b.lift || 0)
    const pitch =
      air > 0
        ? air * 5
        : (b.pitch || 0) - (b.grade || 0) - (b.wheelie || 0) - 0.18 * Math.sin(hop * 2 * Math.PI)
    const size = b.giant ? 1.76 : 1
    frame.rotation.set(pitch - (b.flip || 0), Math.PI / 2 - angle, lean, 'YXZ')
    if (ride) {
      // Wheelies pivot at the rear axle. Flips pivot at the rider's center of mass.
      const axle = b.skin === 2 ? 1.15 + 0.68 * size : b.skin === 3 ? 0 : 0.68 * size
      frame.position.set(x, lift + Math.abs(Math.sin(pitch)) * axle + (size - 1) * 0.47, y)
      if (b.flip) {
        frame.position.y += 1.16
        frame.position.add(V.set(0, -1.16, 0).applyQuaternion(frame.quaternion))
      }
    } else {
      frame.position.set(x, fall + 1, y)
      frame.position.add(V.set(0, -1, 0).applyQuaternion(frame.quaternion))
    }
    frame.updateMatrix()
    const a = ride ? 0.2 + (b.boosting ? 0.11 : 0) + (b.squash || 0) * 0.15 : 0
    if (ride) bicycle(b.skin, phase, shirt, detail, size, flame)
    model('round', shirt, 0, h + 0.17, 0, 0.78, 0.95, 0.55, a)
    model('ball', skin, 0, h + 0.89, a, 0.69, 0.69, 0.68)
    model('round', hair, 0, h + 1.01, a - 0.055, 0.75, 0.62, 0.72)
    if (ride || role === 'tour' || role === 'duck' || role === 'fan') {
      const cap =
        b.angry || role === 'fan'
          ? red
          : role === 'duck'
            ? '#ffe200'
            : role === 'tour'
              ? '#48ece8'
              : shirt
      model('ball', cap, 0, h + 1.15, a, 0.81, 0.52, 0.82)
      model('box', cap, 0, h + 1.04, a + (id ? 1 : -1) * 0.34, 0.67, 0.071, 0.44)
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
    const typing = role === 'cs' && !air && !ride && !b.wait
    if (detail && air <= 0) {
      if (typing) {
        model('box', '#c8d1dd', 0, 1.29, 0.51, 0.86, 0.043, 0.44)
        model('box', ink, 0, 1.47, 0.77, 0.86, 0.44, 0.046, 0.3)
        model('box', '#b5c5dc', 0, 1.47, 0.79, 0.87, 0.45, 0.04, 0.3)
        model('box', red, 0, 1.47, 0.82, 0.12, 0.14, 0.036, 0.3)
      } else if (role === 'professor') {
        for (const s of [-1, 1]) model('ring', ink, s * 0.157, h + 0.89, 0.388, 0.3, 0.3, 0.36)
        model('box', red, 0, h + 0.43, 0.214, 0.12, 0.12, 0.055)
        for (let i = 0; i < 4; i++)
          model(
            'box',
            i % 2 ? white : '#bac6dd',
            -0.31,
            h + 0.03 + i * 0.037,
            0.235,
            0.39,
            0.044,
            0.5,
            0,
            0.08 * i,
          )
      } else if (role === 'premed') {
        model('box', red, -0.19, h + 0.31, 0.23, 0.055, 0.16, 0.08)
        model('box', red, -0.19, h + 0.31, 0.23, 0.16, 0.055, 0.08)
        model('ring', ink, 0, h + 0.39, 0.275, 0.24, 0.43, 0.55)
      } else if (role === 'tour') {
        for (const s of [-1, 1]) limb(ink, s * 0.21, h + 0.53, 0.1, s * 0.105, h + 0.16, 0.33, 0.03)
        model('box', ink, 0, h + 0.13, 0.34, 0.4, 0.25, 0.16)
        model('ring', '#b3cde2', 0, h + 0.13, 0.425, 0.16, 0.16, 0.44)
      } else if (role === 'founder') {
        model('box', white, 0, h + 0.27, 0.27, 0.043, 0.6, 0.042)
        model('box', '#c7effe', 0.16, h + 0.31, 0.24, 0.16, 0.088, 0.06)
      } else if (role === 'thief') {
        model('ball', ink, 0, h + 0.735, a + 0.025, 0.74, 0.38, 0.75)
      } else if (role === 'duck') {
        model('box', '#ff7a00', 0, h + 1.04, 0.39, 0.5, 0.08, 0.25)
        for (const s of [-1, 1]) model('ball', ink, s * 0.14, h + 1.22, 0.34, 0.066, 0.086, 0.068)
      }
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
      const balancing = b.skin === 3
      const handX = balancing ? s * 0.96 : s * 0.36
      const hand = balancing ? 0 : typing ? 0.5 : ride ? 0.46 : b.phone ? 0.37 : -dz * 0.34
      const handY = balancing
        ? h + 0.27 + s * Math.sin(phase) * 0.19
        : typing
          ? 1.36 + 0.04 * Math.sin(phase * 5) * s
          : ride
            ? 1.23
            : b.wait > 0 && s === 1
              ? 1.97
              : b.phone
                ? 1.39
                : 0.88
      limb(
        shirt,
        s * 0.26,
        h + 0.42,
        0.05,
        s * (balancing ? 0.67 : 0.43),
        h + (balancing ? 0.33 : 0.14),
        0.1,
        0.246,
      )
      limb(
        shirt,
        s * (balancing ? 0.67 : 0.43),
        h + (balancing ? 0.33 : 0.14),
        0.1,
        handX,
        handY,
        hand,
        0.184,
      )
      model('round', skin, handX, handY, hand, 0.19, 0.19, 0.2)
      if (!ride && !typing && b.phone && s === 1)
        model('box', ink, 0.33, 1.49, 0.4, 0.19, 0.32, 0.056, 0.35)
    }
    datum = null
  }
  // Lift the orbit over any intervening roofs, keeping the requested range.
  function clearView(x, z, base) {
    const dx = cam.position.x - x,
      dz = cam.position.z - z
    const horizontal = Math.hypot(dx, dz)
    if (horizontal < 0.01) return
    const u = dx / horizontal,
      v = dz / horizontal
    const y = cam.position.y - base
    const range = Math.hypot(horizontal, y)
    const angle = Math.atan2(y, horizontal)
    let pitch = angle
    Campus.sightline(x, z, u, v, horizontal, (b, d) => {
      const eaves = Relief.roofs.get(b) ?? (b[1] || 14)
      const top = Relief.height(x + u * d, z + v * d) - base + eaves + 3
      const over = Math.atan2(top, Math.max(0.1, d - 0.8))
      const before = Math.acos(Math.max(0, d - 0.8) / range)
      pitch = Math.max(pitch, Math.min(over, before))
    })
    if (pitch > angle) {
      const arm = range * Math.cos(pitch)
      cam.position.set(x + arm * u, base + range * Math.sin(pitch), z + arm * v)
    }
  }
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  function render(g) {
    const p = g.player,
      x = p.x,
      z = p.y,
      // Reveal the wheels side-on at the apex. Return to the steering
      // heading before touchdown, without changing player input or aim.
      arc =
        p.flight?.flip && !g.high && !g.orbit && !reducedMotion.matches
          ? 0.42 * Math.sin((Math.PI * p.flight.t) / p.flight.duration) ** 2
          : 0,
      cos = Math.cos(g.view + arc),
      sin = Math.sin(g.view + arc)
    if (Math.hypot(x - bx, z - bz) > 36) {
      bx = x
      bz = z
      scenery(x, z)
    }
    ground(x, z)
    const base = Relief.height(x, z)
    let dist = cam.aspect < 0.95 ? 8.9 : 7.55
    if (p.skin === 2) dist += 1
    for (let d = 0.5; d <= dist; d += 0.33) {
      if (Campus.blocked(x - cos * d, z - sin * d, 0.32, true)) {
        dist = Math.max(0.4, d - 0.42)
        break
      }
    }
    g.camDist = Math.min(dist, (g.camDist || dist) + 0.13)
    // Keep camera shake independent from the seeded simulation.
    const shake = () => (Math.random() * 2 - 1) * g.shake * 0.013
    const slam = g.high || g.orbit ? 0 : Math.sin((g.slam || 0) * Math.PI)
    const rise = (p.lift || 0) * 0.58 + (p.giant ? 0.34 : 0)
    // Boom up over the shuttle roof as it closes from behind. Weight this by
    // lateral clearance so a bus passing to one side doesn't kick the camera.
    let roof = 0
    if (g.bus) {
      const dx = x - g.bus.x,
        dz = z - g.bus.y
      const behind = dx * cos + dz * sin
      const across = Math.abs(dx * sin - dz * cos)
      roof =
        clamp((6 - across) / 3, 0, 1) * clamp((16 - behind) / 7, 0, 1) * clamp((behind + 1) / 5, 0, 1)
    }

    cam.position.set(
      x - cos * g.camDist + shake(),
      base +
        3.65 +
        roof * 5 +
        rise -
        slam * 1.05 +
        0.022 * p.speed -
        0.13 * p.squash +
        Math.max(0, 3.8 - g.camDist) * 0.72 +
        shake(),
      z - sin * g.camDist + shake(),
    )
    cam.fov = (cam.aspect < 0.95 ? 72 : 64) + p.fov * (g.high ? 0.45 : 1)
    cam.fov -= slam * 8
    cam.updateProjectionMatrix()
    // Raise the sightline for distant landmarks without hiding the road at speed.
    const distance = Math.hypot(275 - x, -89 - z)
    const facing = ((275 - x) * cos + (-89 - z) * sin) / Math.max(1, distance)
    const lift =
      Math.max(0, (facing - 0.85) / 0.15) *
      clamp((155 - distance) / 30, 0, 1) *
      clamp((distance - 54) / 35, 0, 1)
    cam.lookAt(
      x + cos * (g.camDist * 0.62),
      base +
        rise -
        2.55 * roof +
        slam * 0.88 +
        Math.min(2.74 + lift * 3.1 * clamp(1 - p.speed / 18, 0, 1), g.camDist * 0.64),
      z + sin * (g.camDist * 0.62),
    )
    const intro = g.high ? 0 : g.flyover
    const pull = intro * intro * (3 - 2 * intro)
    if (g.high || g.orbit || pull > 0) {
      const yaw = g.view + g.bearing + pull * 0.78
      const pitch = g.tilt
      const radius = g.range
      const r = radius * Math.cos(pitch)
      const mix = g.high || g.orbit ? 1 : pull
      cam.position.lerp(
        V.set(x - r * Math.cos(yaw), base + radius * Math.sin(pitch), z - r * Math.sin(yaw)),
        mix,
      )
      clearView(x, z, base)
      cam.lookAt(x + cos * 5 * (1 - mix), base + 2.74 - mix * 1.84, z + sin * 5 * (1 - mix))
    }
    cam.rotateZ(g.high || g.orbit ? 0 : -p.lean * 0.07 + slam * 0.105)
    scene.fog.far = g.high || g.orbit ? Math.max(590, g.range * 3.5) : 510
    Relief.visibility(cam.position.x, cam.position.z, scene.fog.far)
    sky.position.copy(cam.position)
    sun.target.position.set(x + cos * 10, base, z + sin * 10)
    // Widen the directional shadow volume for aerial views without losing
    // contact detail at the wheels when the chase camera returns.
    const span = Math.max(56, Math.ceil(((cam.position.y - base) * 1.75) / 28) * 28)
    const shadow = sun.shadow.camera
    if (span !== shadow.right) {
      Object.assign(shadow, { left: -span, right: span, top: span, bottom: -span, far: span * 4 })
      shadow.updateProjectionMatrix()
    }
    sun.position.copy(sun.target.position).add(V.set(-49, 62, -36).multiplyScalar(span / 56))
    batch = dynamic
    batch.begin()
    if (g.track) {
      for (let i = g.gate; i < Math.min(g.gate + 2, g.track.gates.length); i++) {
        const { x, y, angle, radius } = g.track.gates[i],
          c = Math.sin(angle),
          s = -Math.cos(angle)
        const col = i === g.gate ? '#ffdd12' : '#f8f4da'
        for (const sign of [-1, 1]) {
          const X = x + radius * c * sign,
            Z = y + radius * s * sign
          pole(col, X, 3, Z, 0.235, 6)
          for (let j = 0; j < 4; j++) pole('#382839', X, 0.75 + j * 1.26, Z, 0.245, 0.48)
        }
        beam(
          col,
          x - radius * c,
          0.06,
          y - radius * s,
          x + radius * c,
          0.06,
          y + radius * s,
          0.21,
          'box',
        )
        for (let j = -8; j < 8; j++) {
          const r = (radius * (j + 0.5)) / 8
          box(
            j % 2 ? '#211a35' : col,
            x + r * c,
            6,
            y + r * s,
            radius / 8,
            0.82,
            0.31,
            0,
            Math.PI / 2 - angle,
          )
        }
      }
    }
    Props.draw(g, { box, ball, part, pole, beam, frame, model, limb, setDatum: (v) => (datum = v) })
    datum = null
    actor(p, true, g.combo >= 5)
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
      } else if (e.type === 'paper') {
        const f = 1 - k
        const h = 1.35 * k + (3.1 + e.spin * 0.14) * Math.sin(f * Math.PI)
        box(white, e.x, h, e.y, 0.27, 0.014, 0.36, e.spin * t, 4 * t, Math.sin(f * 16))
      } else if (e.type === 'smoke') {
        const size = 0.2 + 1.36 * Math.sin(Math.PI * k)
        ball('#e0dfd7', e.x, 0.16 + t * 1.27, e.y, size, size * 0.82, size)
      } else if (e.type === 'fire') {
        part(
          'cone',
          k > 0.58 ? '#ffb622' : '#f7370f',
          e.x,
          0.14 + 0.55 * k,
          e.y,
          0.42 * k,
          1.3 * k,
          0.42 * k,
          e.spin * 0.04,
          0,
          0.28,
        )
      } else if (e.type === 'splash') {
        const h = 0.74 + Math.sin(k * Math.PI) * (1.64 + e.spin * 0.16)
        ball('#76eeff', e.x, h, e.y, 0.28 * k, 0.58 * k, 0.28 * k)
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
      const erupt = g.event?.type === 'fountain'
      for (let i = 0; i < (erupt ? 58 : 18); i++) {
        const f = (i * 0.14 + g.elapsed * 1.62) % 1
        ball(
          '#a6faff',
          prop.x + Math.sin(i) * f,
          3.42 + (erupt ? 6.2 : 1) * (f * 3 - 3.8 * f * f),
          prop.y + Math.cos(i) * f,
          erupt ? 0.35 : 0.11,
          erupt ? 0.86 : 0.22,
          erupt ? 0.35 : 0.11,
        )
      }
    }
    batch.end()
    batch = ghosts
    batch.begin()
    if (g.ghost) actor(g.ghost, true)
    batch.end()
    renderer.render(scene, cam)
  }
  function project(x, h, z) {
    V.set(x, h + Relief.height(x, z), z).project(cam)
    if (V.z > 1 || V.z < -1) return null
    return [((V.x + 1) * W) / 2, ((1 - V.y) * H) / 2]
  }
  return { render, init, resize, project }
})()
