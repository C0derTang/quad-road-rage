'use strict'

// Ride-wide rewards. All frames use the same handling, including the unicycle.
const Mayhem = (() => {
  let chosen = 0,
    earned = 1
  try {
    chosen = Number(localStorage.getItem('quad.bike')) || 0
    earned |= Number(localStorage.getItem('quad.garage'))
  } catch {}
  function bikes() {
    return [
      ['Rusty frosh bike', ''],
      ['$14,000 road bike', 'Score 3,000 in one ride'],
      ['Group project', 'Land a 10× combo'],
      ['Unicycle', 'Land 3 flips in one ride'],
    ].map(([name, description], i) => ({ name, description, unlocked: !!(earned & (1 << i)) }))
  }
  function equipped() {
    return bikes()[chosen]?.unlocked ? chosen : 0
  }
  function equip(index) {
    if (!bikes()[index]?.unlocked) return
    chosen = index
    if (game) game.player.skin = index
    try {
      localStorage.setItem('quad.bike', index)
    } catch {}
  }
  function init(g) {
    g.stats = { bikers: 0, tours: 0, racks: 0, tricks: 0, flips: 0 }
  }
  function award(g, points, priority) {
    g.stats.tricks++
    g.score += points
    if (g.chain > 0) g.chain = Math.min(CHAIN, g.chain + 0.65)
    Replay.mark(g, priority)
    tone(580, 920, 0.14, 0.1, 'triangle')
  }
  function tick(g) {
    if (g.score >= 3000) unlockBike(1)
    if (g.maxCombo >= 10) unlockBike(2)
    if (g.stats.flips >= 3) unlockBike(3)
  }
  function unlockBike(i) {
    if (earned & (1 << i)) return
    earned |= 1 << i
    try {
      localStorage.setItem('quad.garage', earned)
    } catch {}
  }
  return { bikes, equipped, equip, init, award, tick }
})()
