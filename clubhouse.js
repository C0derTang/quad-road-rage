'use strict'

const Club = (() => {
  let page,
    returnToRide = false
  const status = (message) => {
    $('clubStatus').textContent = message
  }

  // Draw each bike on the same little pixel-art grid.
  function icon(i) {
    const canvas = document.createElement('canvas')
    canvas.width = 90
    canvas.height = 54
    const c = canvas.getContext('2d')
    c.scale(2, 2)
    const paint = ['#ef8144', '#54f4e8', '#ff434a', '#ffce32'][i]
    function line(col, x, y, u, v) {
      const n = Math.max(Math.abs(x - u), Math.abs(y - v))
      c.fillStyle = col
      for (let j = 0; j <= n; j++)
        c.fillRect(Math.round(x + ((u - x) * j) / n), Math.round(y + ((v - y) * j) / n), 2, 2)
    }
    const left = i === 2 ? 7 : 11
    const right = i === 2 ? 36 : 32
    const rim = i === 1 ? paint : '#b9cbe8'
    for (const x of i === 3 ? [22] : [left, right]) {
      for (let u = -7; u <= 7; u++)
        for (let v = -7; v <= 7; v++) {
          const r = Math.hypot(u, v)
          if (r > 7.5 || r < 4.8) continue
          c.fillStyle = r < 6 ? rim : '#080e23'
          c.fillRect(x + u, 18 + v, 1, 1)
        }
      line('#c3ceee', x - 1, 18, x, 18)
    }
    if (i === 3) {
      line(paint, 22, 18, 22, 4)
      line('#ebf1fb', 19, 4, 24, 4)
      line('#b5a0a7', 22, 18, 19, 21)
      line('#e96045', 17, 21, 20, 21)
    } else {
      const seat = (x) => {
        line(paint, x + 3, 17, x, 6)
        line('#fff1c8', x - 2, 5, x + 2, 5)
      }
      seat(left + 4)
      if (i === 2) seat(left + 13)
      line(paint, left, 17, left + 5, 9)
      line(paint, left + 5, 9, right - 4, 9)
      line(paint, right - 4, 9, right - 11, 17)
      line(paint, left, 17, right - 11, 17)
      line('#efedf7', right - 4, 5, right, 17)
      line('#e52d43', right - 4, 5, right + 1, 5)
      if (i === 1) line('#e52d43', right + 1, 5, right + 1, 8)
      line('#c9cddf', right - 11, 17, right - 10, 21)
      line('#e9eafa', right - 11, 21, right - 9, 21)
    }
    return canvas
  }
  function bikes() {
    $('bikeList').replaceChildren(
      ...Mayhem.bikes().map(({ name, description, unlocked }, i) => {
        const btn = document.createElement('button'),
          selected = Mayhem.equipped() === i
        btn.disabled = !unlocked
        btn.setAttribute('aria-pressed', String(selected))
        const desc = document.createElement('small')
        desc.textContent = selected ? 'Equipped' : unlocked ? 'Equip' : description
        btn.append(icon(i), name, desc)
        btn.onclick = () => {
          Mayhem.equip(i)
          bikes()
          $('bikeList').children[i].focus()
        }
        return btn
      }),
    )
    $('trickTip').textContent =
      (touch ? 'Tap Hop' : 'Tap J') + ' to jump. Hold for a wheelie. Try a ramp, a bench or a fountain.'
  }
  function board() {
    $('dormBoard').replaceChildren(
      ...Friends.board().map(({ dorm, name, score }) => {
        const row = document.createElement('div'),
          rider = document.createElement('small'),
          record = document.createElement('b')
        rider.textContent = score ? name : 'Open spot'
        record.textContent = score.toLocaleString('en-US')
        row.append(dorm, rider, record)
        return row
      }),
    )
  }
  function report() {
    const { name, dorm } = Friends.profile()
    Report.draw($('reportCard'), game, name, dorm)
    $('shareReport').hidden = !navigator.share
    const challenge = Friends.canChallenge(game)
    $('copyChallenge').textContent = challenge ? 'Copy challenge' : 'Copy standings link'
    $('linkNote').textContent = challenge
      ? 'Links include your nickname, ride path and dorm standings.'
      : 'Finish the ride to challenge a friend with your ghost.'
  }
  function daily() {
    const invite = Friends.invite()
    $('invitation').hidden = !invite
    if (invite) $('inviteTitle').textContent = [invite.title, invite.detail].filter(Boolean).join(' ')
    const today = Friends.daily()
    $('dailyTitle').textContent = today.title
    $('dailyGoal').textContent = today.goal
    $('dailyRecord').textContent = today.best
      ? 'Your best today • ' + raceTime(today.best)
      : 'Same starting crowd for everyone today.'
    $('newRide').textContent =
      state === 'paused' ? 'Starting a challenge replaces your paused ride.' : ''
  }
  function show(tab) {
    if (page === 'replay') Replay.close()
    page = tab
    status('')
    $('manualLink').hidden = true
    for (const btn of document.querySelectorAll('#club [data-tab]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.tab === tab))
      btn.disabled =
        (btn.dataset.tab === 'report' && !game) || (btn.dataset.tab === 'replay' && !Replay.available())
    }
    for (const section of document.querySelectorAll('#club [data-page]'))
      section.hidden = section.dataset.page !== tab
    if (tab === 'dorms' || tab === 'report') {
      const dest = tab === 'dorms' ? $('dormBoard').parentElement : $('reportActions')
      dest.prepend($('profile'))
      const { name, dorm } = Friends.profile()
      $('nickname').value = name
      $('dorm').value = dorm
    }
    if (tab === 'dorms') board()
    if (tab === 'report') report()
    if (tab === 'bikes') bikes()
    if (tab === 'daily') daily()
    if (tab === 'replay') {
      Replay.open($('clip'), game)
      $('downloadClip').disabled = !Replay.canDownload()
      $('clipNote').textContent = Replay.canDownload()
        ? 'Your best moment so far.'
        : 'This browser supports playback only.'
    }
    $('clubContent').scrollTop = 0
  }
  function open(tab = 'bikes', quick = false) {
    returnToRide = quick && state === 'play'
    if (state === 'play') pause()
    $('garageBest').textContent = digits(best)
    if (!$('club').open) $('club').showModal()
    show(tab)
  }
  function close(restore = true) {
    if (page === 'replay') Replay.close()
    page = null
    $('club').close()
    if (restore && returnToRide && state === 'paused') resume()
    returnToRide = false
  }
  async function copy(url) {
    try {
      await navigator.clipboard.writeText(url)
      status('Link copied!')
      $('clubStatus').scrollIntoView({ block: 'nearest' })
    } catch {
      $('manualLink').value = url
      $('manualLink').hidden = false
      $('manualLink').select()
      status('Copy the selected link below.')
      $('manualLink').scrollIntoView({ block: 'nearest' })
    }
  }
  function saveImage() {
    $('reportCard').toBlob((blob) => {
      if (!blob) return status('Could not save this image.')
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'quad-incident.png'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 30000)
    })
  }
  async function share() {
    const data = { title: 'Quad Road Rage', text: Friends.message(game), url: Friends.link(game) }
    try {
      const blob = await new Promise((resolve) => $('reportCard').toBlob(resolve))
      const files = [new File([blob], 'quad-incident.png', { type: 'image/png' })]
      if (navigator.canShare?.({ ...data, files })) data.files = files
      await navigator.share(data)
    } catch (e) {
      if (e.name !== 'AbortError') await copy(data.url)
    }
  }
  function init() {
    $('best').onclick = $('garage').onclick = $('pauseGarage').onclick = () => open()
    $('rideReport').onclick = () => open('report')
    $('closeClub').onclick = () => close()
    $('club').oncancel = (e) => {
      e.preventDefault()
      close()
    }
    for (const btn of document.querySelectorAll('#club [data-tab]'))
      btn.onclick = () => show(btn.dataset.tab)
    for (const dorm of Friends.dorms) $('dorm').add(new Option(dorm, dorm))
    $('nickname').oninput = $('dorm').onchange = () => {
      Friends.save($('nickname').value, $('dorm').value, game)
      if (page === 'report') report()
      else board()
    }
    $('rideDaily').onclick = () => {
      close(false)
      start('daily')
    }
    $('acceptRide').onclick = () => {
      close(false)
      Friends.accept()
    }
    $('copyChallenge').onclick = () => copy(Friends.link(game))
    $('copyBoard').onclick = () => copy(Friends.link())
    $('saveReport').onclick = saveImage
    $('shareReport').onclick = share
    $('downloadClip').onclick = async () => {
      $('downloadClip').disabled = true
      try {
        await Replay.download((message) => {
          if (page === 'replay') $('clipNote').textContent = message
        })
      } finally {
        $('downloadClip').disabled = false
      }
    }
    function receive() {
      if (Friends.invite()) open('daily')
      else if (Friends.boardLink()) open('dorms')
    }
    window.addEventListener('hashchange', receive)
    receive()
  }
  return { init, open, busy: () => $('club').open }
})()
