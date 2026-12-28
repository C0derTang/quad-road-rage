// SurveyData stores centimetre ground heights and decimetre roof vertices.
// Everything is relative to 27.36 m, the median surveyed elevation of the Quad.
const Relief = (() => {
  const T = THREE
  const { x: x0, z: z0, step, n } = SurveyData
  function unpack(s) {
    const bytes = Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
    return new Int16Array(bytes.buffer)
  }
  const grid = unpack(SurveyData.terrain)
  function height(x, z) {
    const u = Math.max(0, Math.min(n - 1.00001, (x - x0) / step)),
      v = Math.max(0, Math.min(n - 1.00001, (z - z0) / step))
    const i = Math.floor(u),
      j = Math.floor(v),
      k = i + j * n
    const dx = u - i,
      dz = v - j
    return (
      ((grid[k] * (1 - dx) + grid[k + 1] * dx) * (1 - dz) +
        (grid[k + n] * (1 - dx) + grid[k + n + 1] * dx) * dz) *
      0.01
    )
  }
  // Match the inverse conversion in data/convert.py, then project to the
  // exact EPSG:3857 bounding box of the CDFW orthophoto.
  function uv(x, z) {
    const east = x * 0.9659 - z * 0.25878,
      south = x * 0.25878 + z * 0.9659
    const lat = ((37.4269 + (65 - south) / 111000) * Math.PI) / 180
    const y = 6378137 * Math.asinh(Math.tan(lat))
    return [(2999.768 + east * 1.25757) / 6400, (y - 4495833) / 6400]
  }
  const roofs = new Map(),
    trees = unpack(SurveyData.trees)
  let texture
  function terrainTile(mesh) {
    const pos = mesh.geometry.attributes.position
    for (let i = 0; i < pos.count; i++)
      pos.setZ(i, height(mesh.position.x + pos.getX(i), mesh.position.z - pos.getY(i)))
    mesh.geometry.computeVertexNormals()
  }
  function addLandscape(scene) {
    // A lower-resolution continuous surface under the detailed ride tiles.
    const size = (n - 1) * step
    const geo = new T.PlaneGeometry(size, size, (n - 1) / 2, (n - 1) / 2)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + x0 + size / 2,
        z = -pos.getY(i) + z0 + size / 2
      pos.setXYZ(i, x, height(x, z) - 1.1, z)
      geo.attributes.uv.setXY(i, ...uv(x, z))
    }
    geo.computeVertexNormals()
    const terrain = new T.Mesh(geo, new T.MeshLambertMaterial({ map: texture, side: T.DoubleSide }))
    terrain.receiveShadow = true
    scene.add(terrain)
  }
  const blocks = []
  function addRoofs(scene, stone, tiles) {
    const data = unpack(SurveyData.roofs)
    // Group by neighbourhood for culling. Keep the measured surfaces in GPU
    // buffers when the detailed doors, windows and street props stream out.
    const chunks = new Map()
    for (let i = 0; i < data.length;) {
      const id = data[i++],
        count = data[i++],
        faces = data[i++],
        eaves = data[i++] / 10,
        rings = data[i++]
      const ends = data.subarray(i, i + rings)
      i += rings
      const b = Campus.buildings[id]
      const key = Math.floor(data[i] / 1600) * 1000 + Math.floor(data[i + 1] / 1600)
      if (!chunks.has(key))
        chunks.set(key, { pos: [], uv: [], idx: [], wall: [], stoneUV: [], color: [] })
      const m = chunks.get(key),
        start = m.pos.length / 3
      const tint = new T.Color(b[5] ? '#e6c593' : ['#edcfab', '#e2b98e', '#f0d4ab', '#e6cca6'][id % 4])
      roofs.set(b, eaves)
      for (let j = 0; j < count; j++) {
        const x = data[i++] / 10,
          z = data[i++] / 10
        let h = data[i++] / 10
        // Join the detailed facades without lowering their arches below the roof.
        if (b[0] === 'Bing Wing' && x < 211 && Math.abs(z) < 18) h = Math.max(h, 22 + height(203, 0))
        if (b[0] === 'Stanford Bookstore' && x < 181) h = Math.max(h, 7.8 + height(177, 251))
        m.pos.push(x, h, z)
        m.uv.push(...uv(x, z))
      }
      for (let j = 0; j < faces; j++) {
        m.idx.push(start + data[i], start + data[i + 2], start + data[i + 1])
        i += 3
      }
      // Skirts follow every sample along eaves and interior courtyards.
      let first = start
      for (const length of ends) {
        let dist = 0
        for (let j = 0; j < length; j++) {
          const a = 3 * (first + j),
            c = 3 * (first + ((j + 1) % length))
          const x = m.pos[a],
            z = m.pos[a + 2],
            y = m.pos[a + 1]
          const X = m.pos[c],
            Z = m.pos[c + 2],
            Y = m.pos[c + 1]
          const dx = Math.hypot(x - X, z - Z),
            h = height(x, z) - 0.65,
            H = height(X, Z) - 0.65
          for (const vertex of [0, 1, 2, 0, 2, 3]) {
            const top = vertex >= 2,
              right = vertex === 1 || vertex === 2
            const v = right ? (top ? Y : H) : top ? y : h,
              l = top ? 1 : 0.55
            m.wall.push(right ? X : x, v, right ? Z : z)
            m.stoneUV.push((dist + (right ? dx : 0)) / 5.5, v / 4)
            m.color.push(l * tint.r, l * tint.g, l * tint.b)
          }
          dist += dx
        }
        first += length
      }
    }
    const roofMat = new T.MeshLambertMaterial({ map: texture, side: T.DoubleSide, flatShading: true })
    // Preserve the surveyed roof colours, with terracotta and aggregate
    // detail at distances closer than the aerial image's pixel size.
    roofMat.onBeforeCompile = (shader) => {
      shader.uniforms.tileMap = { value: tiles.map }
      shader.vertexShader =
        'varying vec2 roofXZ;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n roofXZ=position.xz;',
        )
      shader.fragmentShader =
        'uniform sampler2D tileMap; varying vec2 roofXZ;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        vec3 base=diffuseColor.rgb;
        vec3 clay=vec3(.53,.134,.063);
        float warm=smoothstep(-.032,.038,base.r-base.b);
        vec3 detail=texture2D(tileMap,roofXZ/6.).rgb;
        vec3 finish=mix(vec3(.34,.31,.27),clay,warm);
        diffuseColor.rgb=mix(base,finish,.69)*(.41+detail*.92);
      `,
        )
    }
    for (const m of chunks.values()) {
      for (const roof of [true, false]) {
        const geo = new T.BufferGeometry()
        geo.setAttribute('position', new T.Float32BufferAttribute(roof ? m.pos : m.wall, 3))
        geo.setAttribute('uv', new T.Float32BufferAttribute(roof ? m.uv : m.stoneUV, 2))
        if (roof) geo.setIndex(m.idx)
        else geo.setAttribute('color', new T.Float32BufferAttribute(m.color, 3))
        geo.computeVertexNormals()
        const mesh = new T.Mesh(geo, roof ? roofMat : stone)
        mesh.receiveShadow = mesh.castShadow = true
        geo.computeBoundingSphere()
        blocks.push(mesh)
        scene.add(mesh)
      }
    }
  }
  // Derive the silhouette from overlapping leaf clusters. Group the return
  // peaks spatially so that tree detail on the far side of campus is culled.
  const woods = []
  function addTrees(scene) {
    const areas = new Map()
    for (let i = 0; i < trees.length; i += 3) {
      const x = trees[i],
        z = trees[i + 1],
        h = trees[i + 2] * 0.1
      if (
        h < 5.8 ||
        (Math.abs(x) < 95 && Math.abs(z) < 40) ||
        (x > 108 && x < 180 && z > 219 && z < 287) ||
        (Math.abs(x) < 17 && z < -150) ||
        (Math.abs(x - 582) < 64 && Math.abs(z + 965) < 68)
      )
        continue
      const key = Math.floor(x / 144) * 1000 + Math.floor(z / 144)
      if (!areas.has(key)) areas.set(key, [])
      areas.get(key).push({ x, z, h })
    }
    const trunk = new T.CylinderGeometry(0.26, 0.42, 1, 6)
    const cluster = new T.DodecahedronGeometry(0.5)
    const bark = new T.MeshLambertMaterial({ color: '#654639' })
    const foliage = new T.MeshLambertMaterial({ flatShading: true })
    const stub = new T.Object3D()
    const shade = new T.Color()
    for (const list of areas.values()) {
      const branches = new T.InstancedMesh(trunk, bark, list.length)
      const leaves = new T.InstancedMesh(cluster, foliage, list.length * 6)
      for (const [i, { x, z, h }] of list.entries()) {
        const y = height(x, z),
          scale = Math.min(10, h * 0.58)
        stub.position.set(x, y + h * 0.34, z)
        stub.rotation.set(0, 0, 0)
        stub.scale.set(scale * 0.1, h * 0.68, scale * 0.1)
        stub.updateMatrix()
        branches.setMatrixAt(i, stub.matrix)
        const hue = 0.2 + 0.053 * Math.sin(x + z)
        for (let j = 0; j < 6; j++) {
          const a = j * 2.4 + x,
            r = j ? scale * 0.31 : 0
          stub.position.set(
            x + r * Math.sin(a),
            y + h - (j ? 0.39 + 0.08 * Math.sin(a) : 0.24) * scale,
            z + r * Math.cos(a),
          )
          stub.rotation.set(a * 0.83, a, 0)
          const w = scale * (j ? 0.68 : 0.89)
          stub.scale.set(w, w * 0.94, w * 1.06)
          stub.updateMatrix()
          leaves.setMatrixAt(i * 6 + j, stub.matrix)
          shade.setHSL(hue, 0.36, 0.133 + (j ? 0.01 : 0.054) + 0.05 * Math.cos(z + i + j))
          leaves.setColorAt(i * 6 + j, shade)
        }
      }
      for (const mesh of [leaves, branches]) {
        mesh.castShadow = mesh.receiveShadow = true
        scene.add(mesh)
      }
      woods.push({ leaves, branches, x: list[0].x, z: list[0].z })
    }
  }
  function visibility(x, z, r) {
    for (const mesh of blocks) {
      const { center, radius } = mesh.geometry.boundingSphere
      mesh.visible = (center.x - x) ** 2 + (center.z - z) ** 2 < (r + radius) ** 2
    }
    for (const patch of woods) {
      const near = Math.hypot(patch.x - x, patch.z - z) < r + 165
      patch.leaves.visible = patch.branches.visible = near
    }
  }
  function init(scene, stone, tiles) {
    texture = new T.CanvasTexture(campusPhoto)
    texture.colorSpace = T.SRGBColorSpace
    texture.anisotropy = 4
    campusPhoto.addEventListener(
      'load',
      () => {
        texture.needsUpdate = true
      },
      { once: true },
    )
    addLandscape(scene)
    addRoofs(scene, stone, tiles)
    addTrees(scene)
  }
  return {
    init,
    visibility,
    height,
    terrainTile,
    roofs,
    trees,
    uv,
    get photo() {
      return texture
    },
  }
})()
