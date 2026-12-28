// Hand-lettered arcade wordmark. Each glyph occupies a 20 × 20 grid.
;(() => {
  const round = 'M3 0H17V1H19V3H20V17H19V19H17V20H3V19H1V17H0V3H1V1H3Z'
  const letters = {
    Q: 'M3 0H17V1H19V3H20V16H18V18H20V20H22V23H15V21H13V19H11V20H3V19H1V17H0V3H1V1H3ZM6 5V15H10V13H9V11H13V12H14V5Z',
    U: 'M0 0H7V15H13V0H20V17H19V19H17V20H3V19H1V17H0Z',
    A: 'M4 0H16V1H17V3H18V6H19V10H20V20H13V16H7V20H0V10H1V6H2V3H3V1H4ZM8 5V11H12V5Z',
    D: 'M0 0H15V1H17V2H18V3H19V5H20V15H19V17H18V18H17V19H15V20H0ZM7 5V15H12V14H13V6H12V5Z',
    R: 'M0 0H17V1H19V3H20V10H19V11H17V13H18V15H19V17H20V20H12V17H11V15H10V13H7V20H0ZM7 5V9H13V5Z',
    O: round + 'M7 5V15H13V5Z',
    G: 'M3 0H18V1H20V6H13V5H7V15H13V13H10V9H20V18H19V19H17V20H3V19H1V17H0V3H1V1H3Z',
    E: 'M0 0H20V5H7V8H18V12H7V15H20V20H0Z',
  }
  // Use separate layers for the keyline, red extrusion and face.
  const words = ['QUAD', 'ROAD', 'RAGE']
  const group = (i, y, style) =>
    '<g transform="translate(' +
    (6 - i * 2) +
    ' ' +
    (i * 23 + y) +
    ')" ' +
    style +
    '>' +
    [...words[i]]
      .map((ch, j) => '<path transform="translate(' + j * 22 + ' 0)" d="' + letters[ch] + '"/>')
      .join('') +
    '</g>'
  let graphic = '<defs>'
  for (const [name, top, mid, base, edge] of [
    ['ice', '#fff', '#fffdeb', '#cceaff', '#80b4eb'],
    ['sun', '#fffca0', '#ffe834', '#ffb410', '#f87c13'],
  ])
    graphic +=
      '<linearGradient id="' +
      name +
      '" x2="0" y2="1"><stop stop-color="' +
      top +
      '"/><stop offset=".09" stop-color="' +
      top +
      '"/><stop offset=".1" stop-color="' +
      mid +
      '"/><stop offset=".53" stop-color="' +
      mid +
      '"/><stop offset=".54" stop-color="' +
      base +
      '"/><stop offset=".88" stop-color="' +
      base +
      '"/><stop offset=".89" stop-color="' +
      edge +
      '"/></linearGradient>'
  graphic += '</defs><g transform="translate(3,4) rotate(-5 46 34) skewX(-10)">'
  for (let i = 0; i < 3; i++) {
    const ink = 'fill="#10132b" stroke="#10132b" stroke-width="4"'
    graphic +=
      '<rect x="' + (9 - i * 2) + '" y="' + (i * 23 + 3) + '" width="80" height="16" fill="#10132b"/>'
    graphic += group(i, 5, ink) + group(i, 2, ink) + group(i, 0, ink)
    graphic +=
      group(i, 4, 'fill="#be1234" stroke="#be1234" stroke-width="1"') +
      group(i, 2, 'fill="#ff4833"') +
      group(i, 0, 'fill="url(#' + (i === 2 ? 'sun' : 'ice') + ')"')
  }
  graphic +=
    '<path transform="translate(6 0)" d="M13 18H19V20H22V23H15V21H13Z" stroke="#10132b" stroke-width="1.6" fill="#cceaff" paint-order="stroke"/><path d="M18 16H24V18H26V20H28V23H21V21H19V19H18Z" fill="#cceaff"/><path d="M21 21H28V23H21Z" fill="#80b4eb"/>'
  document.querySelector('#logo').innerHTML = graphic + '</g>'
})()
