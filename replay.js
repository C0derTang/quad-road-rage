'use strict'

// Retain simulation poses, never screenshots. Nothing reads pixels from the
// GPU while riding. At most two five-second windows survive a long session.
const Replay = (() => {
  const seconds = 5
  const fps = 30
  let ring, best, next, active
  const available = () => ring?.length > 1
  function start(g) {
    ring = []
    best = null
    next = g.elapsed
    sample(g)
  }
  function mark(g, priority, caption) {
    if (!best || priority >= best.priority) {
      best = { priority, caption, time: g.elapsed, frames: null }
    }
  }
  const copy = (item) => ({ ...item })
  function sample(g) {
    if (!ring || g.elapsed < next) return
    next = Math.max(next + 1 / fps, g.elapsed + 0.005)
    const p = g.player
    ring.push({
      ...g,
      player: { ...p, flight: p.flight && copy(p.flight) },
      people: g.people.filter((b) => (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 86 * 86).map(copy),
      effects: g.effects.map(copy),
      marks: g.marks.map(copy),
      ghost: g.ghost && copy(g.ghost),
      event: g.event && copy(g.event),
      pickups: g.pickups?.map(copy),
      peels: g.peels?.map(copy),
      bus: g.bus && copy(g.bus),
      broken: new Map(g.broken),
    })
    while (ring.length > 1 && ring[1].elapsed <= g.elapsed - seconds) ring.shift()
    // Give launched riders room to land. Early highlights get a longer tail.
    if (
      best &&
      !best.frames &&
      g.elapsed >= best.time + 1.25 &&
      g.elapsed - ring[0].elapsed >= seconds
    ) {
      best.frames = ring.slice()
    }
  }

  // Spend twice as much time on the impact, compressing the approach to
  // preserve the duration and avoid a hard jump at either end of the loop.
  function frameAt(frames, fraction) {
    const start = frames[0].elapsed,
      end = frames.at(-1).elapsed
    const a = best ? clamp(best.time - 0.12, start, end) : end
    const b = best ? clamp(best.time + 0.48, start, end) : end
    const t = start + fraction * (end - start + b - a)
    const now = t - clamp((t - a) * 0.5, 0, b - a)
    return frames.find((f) => f.elapsed >= now) || frames.at(-1)
  }
  function paint(session, fraction) {
    const { out, c, frames } = session
    const f = frameAt(frames, fraction)
    if (session.frame === f) return
    if (session.sound && session.frame && f.hits > session.frame.hits) {
      // Recreate the bonk on a separate audio bus. The clip never captures
      // ambient sound or any other audio playing on the device.
      const t = audio.currentTime
      const osc = audio.createOscillator()
      const gain = audio.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(360, t)
      osc.frequency.exponentialRampToValueAtTime(61, t + 0.24)
      gain.gain.setValueAtTime(0.38, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24)
      osc.connect(gain).connect(session.sound)
      osc.start(t)
      osc.stop(t + 0.25)
    }
    session.frame = f
    if (worldCanvas.width !== out.width || worldCanvas.height !== out.height)
      World.resize(out.width, out.height)
    World.render({ ...f })
    c.drawImage(worldCanvas, 0, 0, out.width, out.height)
    const shade = c.createLinearGradient(0, 0, 0, out.height)
    shade.addColorStop(0, '#0e1331eb')
    shade.addColorStop(0.21, '#0e133100')
    shade.addColorStop(0.72, '#0e133100')
    shade.addColorStop(1, '#0e1331f8')
    c.fillStyle = shade
    c.fillRect(0, 0, out.width, out.height)
    c.textAlign = 'center'
    c.font = '23px Quad, monospace'
    c.fillStyle = gold
    c.fillText('QUAD ROAD RAGE', 270, 66)
    c.font = 'bold 22px system-ui'
    c.fillStyle = 'white'
    c.fillText(Campus.district(f.player.x, f.player.y), 270, 99)
    const delta = best ? f.elapsed - best.time : -1
    const punch = delta >= -0.08 && delta < 1.08 && best.caption
    c.save()
    c.translate(270, 841)
    if (punch) {
      c.rotate(-0.055)
      const pop = 1 + Math.max(0, 1 - Math.abs(delta - 0.04) * 5) * 0.09
      c.scale(pop, pop)
    }
    c.fillStyle = punch ? gold : 'white'
    c.lineJoin = 'round'
    c.lineWidth = 9
    c.strokeStyle = ink
    c.font = punch ? '900 38px system-ui' : '26px Quad, monospace'
    const caption = punch || (f.combo > 1 ? f.combo + '× COMBO' : digits(f.score) + ' PTS')
    c.strokeText(caption, 0, 0, 458)
    c.fillText(caption, 0, 0, 458)
    c.restore()
    c.font = 'bold 16px system-ui'
    c.fillStyle = 'white'
    c.fillText('c0dertang.github.io/quad-road-rage', 270, 899)
    c.font = '14px system-ui'
    c.fillText('© OpenStreetMap contributors  ·  USGS  ·  NAIP', 270, 927)
  }

  function open(out, g) {
    close()
    if (!available()) return
    // Keep the portrait render from stretching across the paused backdrop.
    worldCanvas.style.visibility = 'hidden'
    out.width = 540
    out.height = 960
    const frames = best?.frames || ring
    const session = (active = { out, c: out.getContext('2d'), frames, g, zero: performance.now() })
    function tick() {
      if (active !== session) return
      const progress = (performance.now() - session.zero) / (1000 * seconds)
      if (progress >= 1) {
        session.zero = performance.now()
        session.finish?.()
      }
      paint(session, progress % 1)
      session.request = requestAnimationFrame(tick)
    }
    tick()
  }
  function close() {
    if (!active) return
    const session = active
    active = null
    cancelAnimationFrame(session.request)
    session.finish?.()
    worldCanvas.style.visibility = ''
    World.resize()
    if (state !== 'title') World.render({ ...session.g })
  }

  // Prefer MP4 when the browser provides an encoder. No network requests,
  // camera, microphone or screen-capture permissions are needed.
  function format(withSound = false) {
    if (!window.MediaRecorder?.isTypeSupported || !HTMLCanvasElement.prototype.captureStream) return
    return (
      withSound
        ? ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/webm;codecs=vp8,opus']
        : ['video/mp4;codecs=avc1.42E01F', 'video/webm;codecs=vp8', 'video/webm']
    ).find((type) => MediaRecorder.isTypeSupported(type))
  }
  async function download(status = () => {}) {
    const session = active
    if (!session || session.finish) return false
    const sound = !muted && audio?.state === 'running' && format(true)
    const mimeType = sound || format()
    if (!mimeType) {
      status('Clip saving is unavailable in this browser.')
      return false
    }
    let stream, silence
    try {
      stream = session.out.captureStream(fps)
      if (sound) {
        session.sound = audio.createMediaStreamDestination()
        // Keep timestamps running through gaps between bonks.
        silence = audio.createConstantSource()
        silence.offset.value = 0
        silence.connect(session.sound)
        silence.start()
        stream.addTrack(session.sound.stream.getAudioTracks()[0])
      }
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4000000 })
      const chunks = []
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      status('Saving five seconds…')
      session.zero = performance.now()
      paint(session, 0)
      await new Promise((resolve, reject) => {
        recorder.onstop = resolve
        recorder.onerror = reject
        recorder.start()
        session.finish = () => {
          if (recorder.state !== 'inactive') recorder.stop()
        }
      })
      if (active !== session) return false
      if (!chunks.length) throw Error('Empty clip')
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob(chunks, { type: mimeType }))
      link.download = 'quad-road-rage.' + (mimeType.includes('mp4') ? 'mp4' : 'webm')
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      status('Clip saved.')
      return true
    } catch {
      if (active === session) status('Could not save the clip. Try another browser.')
      return false
    } finally {
      silence?.stop()
      stream?.getTracks().forEach((track) => track.stop())
      session.finish = null
      session.sound = null
    }
  }
  return { start, sample, mark, open, close, download, available, canDownload: () => !!format() }
})()
