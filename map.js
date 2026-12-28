const Guide = (() => {
  const get = (id) => document.getElementById(id)
  const atlas = get('atlas'),
    mini = get('mini'),
    [west, north, east, south] = Campus.bounds
  let base,
    selected,
    zoom = 1,
    center,
    scale,
    lastState,
    drag,
    labels = []
  const places = [...Campus.landmarks]
  const names = new Set(places.map((l) => l.name))
  for (const [name, , coords] of [...MapData.buildings, ...MapData.roads]) {
    if (!name || names.has(name)) continue
    const [x, y] = coords
    if (x < west || x > east || y < north || y > south) continue
    names.add(name)
    places.push({ x, y, name, angle: -Math.PI / 2 })
  }
  function init() {
    if (base) return
    base = document.createElement('canvas')
    base.width = east - west
    base.height = south - north
    const c = base.getContext('2d')
    c.translate(-west, -north)
    Campus.paint(c, 0, 0, 1900, true)
  }
  function rider(c, x, y, angle) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.beginPath()
    c.arc(0, 0, 10, 0, 2 * Math.PI)
    c.fillStyle = '#e21d3f'
    c.fill()
    c.lineWidth = 3
    c.strokeStyle = '#151932'
    c.stroke()
    c.beginPath()
    c.moveTo(2, 0)
    c.lineTo(10, 0)
    c.strokeStyle = 'white'
    c.stroke()
    c.restore()
  }
  function route(c, g, X, Y) {
    if (!g.track) return
    c.save()
    c.beginPath()
    c.moveTo(X(g.player.x), Y(g.player.y))
    for (const gate of g.track.gates.slice(g.gate)) c.lineTo(X(gate.x), Y(gate.y))
    c.strokeStyle = '#342750'
    c.lineWidth = 5
    c.stroke()
    c.strokeStyle = gold
    c.lineWidth = 2.5
    c.stroke()
    for (let i = g.gate; i < g.track.gates.length; i++) {
      const { x, y } = g.track.gates[i]
      c.fillStyle = i === g.gate ? gold : 'white'
      c.strokeStyle = ink
      c.beginPath()
      c.arc(X(x), Y(y), i === g.gate ? 7 : 4, 0, TAU)
      c.fill()
      c.stroke()
    }
    c.restore()
  }
  function radar(g) {
    init()
    const p = g.player,
      c = mini.getContext('2d')
    c.fillStyle = '#303952'
    c.fillRect(0, 0, 280, 280)
    c.save()
    c.translate(140, 158)
    c.rotate(-g.view - Math.PI / 2)
    c.scale(1.45, 1.45)
    c.drawImage(base, west - p.x, north - p.y)
    route(
      c,
      g,
      (x) => x - p.x,
      (y) => y - p.y,
    )
    for (let b of g.people) {
      if (b.air > 0) continue
      c.beginPath()
      c.arc(b.x - p.x, b.y - p.y, b.angry ? 4 : 2.1, 0, 2 * Math.PI)
      c.fillStyle = b.angry ? '#ed1725' : '#223754'
      c.fill()
    }
    c.restore()
    rider(c, 140, 158, -Math.PI / 2)
    const place = g.mode === 'free' ? 'Campus map' : Campus.district(p.x, p.y)
    if (get('place').textContent !== place) get('place').textContent = place
  }
  function draw() {
    const w = atlas.clientWidth,
      h = atlas.clientHeight
    if (!w || !h) return
    const dpr = Math.min(devicePixelRatio, 2)
    atlas.width = w * dpr
    atlas.height = h * dpr
    const c = atlas.getContext('2d')
    c.scale(dpr, dpr)
    scale = Math.min(w / base.width, h / base.height) * zoom
    const X = (x) => w / 2 + (x - center.x) * scale,
      Y = (y) => h / 2 + (y - center.y) * scale
    c.drawImage(base, X(west), Y(north), base.width * scale, base.height * scale)
    if (lastState !== 'title') route(c, game, X, Y)
    c.font = 'bold 13px system-ui'
    c.textAlign = 'center'
    labels = []
    for (const l of [selected, ...(zoom > 3.2 ? places : Campus.landmarks)]) {
      let x = X(l.x),
        y = Y(l.y)
      if (x < 0 || x > w || y < 0 || y > h || (l !== selected && l.name === selected.name)) continue
      c.fillStyle = '#121937'
      c.beginPath()
      c.arc(x, y, l === selected ? 7 : 3.5, 0, Math.PI * 2)
      c.fill()
      if (l === selected) {
        c.fillStyle = '#ffdb23'
        c.beginPath()
        c.arc(x, y, 4, 0, Math.PI * 2)
        c.fill()
      }
      const tw = Math.min(w, c.measureText(l.name).width + 14)
      x = clamp(x, tw / 2, w - tw / 2)
      y = y < 38 ? y + 42 : y - 10
      if (labels.some((b) => Math.abs(x - b.x) < (tw + b.tw) / 2 + 3 && Math.abs(y - b.y) < 24)) continue
      labels.push({ x, y, tw, l })
      c.fillStyle = l === selected ? '#ffe246' : '#161d37ee'
      c.fillRect(x - tw / 2, y - 22, tw, 22)
      c.fillStyle = l === selected ? '#11152c' : 'white'
      c.fillText(l.name, x, y - 6, tw - 10)
    }
    if (lastState !== 'title') {
      const p = game.player
      rider(c, X(p.x), Y(p.y), p.angle)
    }
  }
  function list() {
    const q = get('search').value.trim().toLowerCase()
    const results = q
      ? places.filter((l) => l.name.toLowerCase().includes(q)).slice(0, 60)
      : Campus.landmarks
    get('places').replaceChildren(
      ...results.map((l) => {
        const btn = document.createElement('button')
        btn.textContent = l.name
        btn.classList.toggle('selected', selected.name === l.name)
        btn.onclick = () => choose(l, true)
        return btn
      }),
    )
    if (!results.length) get('places').textContent = 'No matches'
  }
  function choose(l, focus) {
    selected = l
    if (focus) {
      center = { x: l.x, y: l.y }
      zoom = Math.max(zoom, 3)
    }
    get('destination').textContent = l.name
    list()
    draw()
  }
  function open() {
    if (state === 'map') {
      close()
      return
    }
    if (state === 'over' || (state !== 'title' && game.mode === 'tutorial')) return
    lastState = state
    init()
    changeState('map')
    get('search').value = ''
    zoom = 1
    center = { x: (west + east) / 2, y: (north + south) / 2 }
    choose(lastState === 'title' ? places[0] : { ...game.player, name: 'Your location' })
    const racing = lastState !== 'title' && !!game.track
    get('travel').disabled = racing
    get('travel').textContent = racing
      ? 'Racing'
      : lastState === 'title'
        ? 'Free ride here'
        : 'Ride here'
  }
  function close() {
    changeState(lastState)
    last = performance.now()
  }
  get('travel').onclick = () => {
    if (lastState !== 'title' && !!game.track) return
    const [x, y] = Campus.clearSpot(selected.x, selected.y)
    if (lastState === 'title') start('free', { x, y, angle: selected.angle })
    else {
      changeState('play')
      relocate(x, y, selected.angle)
      last = performance.now()
    }
  }
  function magnify(by) {
    zoom = clamp(zoom * by, 1, 20)
    if (zoom === 1) center = { x: (west + east) / 2, y: (north + south) / 2 }
    draw()
  }
  get('zoomIn').onclick = () => magnify(1.65)
  get('zoomOut').onclick = () => magnify(1 / 1.65)
  get('locate').onclick = () =>
    choose(lastState === 'title' ? places[0] : { ...game.player, name: 'Your location' }, true)
  get('closeMap').onclick = close
  get('search').oninput = list
  get('radar').onclick = get('pauseMap').onclick = open
  atlas.onwheel = (e) => {
    e.preventDefault()
    magnify(Math.exp(-e.deltaY * 0.002))
  }
  atlas.onpointerdown = (e) => {
    drag = { x: e.clientX, y: e.clientY, origin: { ...center } }
    atlas.setPointerCapture(e.pointerId)
  }
  atlas.onpointermove = (e) => {
    if (!drag) return
    center.x = clamp(drag.origin.x + (drag.x - e.clientX) / scale, west, east)
    center.y = clamp(drag.origin.y + (drag.y - e.clientY) / scale, north, south)
    draw()
  }
  atlas.onlostpointercapture = () => (drag = null)
  atlas.onpointerup = (e) => {
    if (!drag || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) return
    const box = atlas.getBoundingClientRect()
    const hit = labels.find(
      (b) =>
        Math.abs(e.clientX - box.left - b.x) < b.tw / 2 && Math.abs(e.clientY - box.top - b.y + 11) < 11,
    )
    if (hit) {
      choose(hit.l, true)
      return
    }
    const x = center.x + (e.clientX - box.left - box.width / 2) / scale,
      y = center.y + (e.clientY - box.top - box.height / 2) / scale
    if (x < west || x > east || y < north || y > south) return
    const l = Campus.nearest(x, y)
    choose(
      Math.hypot(x - l.x, y - l.y) * scale < 13 ? l : { x, y, name: 'Custom pin', angle: -Math.PI / 2 },
    )
  }
  window.addEventListener('resize', () => {
    if (state === 'map') draw()
  })
  return { radar, open, close }
})()
