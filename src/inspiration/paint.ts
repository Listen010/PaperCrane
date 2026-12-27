// Drawing primitives shared by the original article illustrations.
const ink = '#162950',
  paper = '#fff9df',
  yellow = '#ffd166',
  coral = '#ff6d50',
  blue = '#3670ee',
  mint = '#4cdbc1',
  teal = '#0a9c9e'
const path = (d: string, fill: string, edge = 'none', w = 0) =>
  `<path d="${d}" fill="${fill}" stroke="${edge}" stroke-width="${w}"/>`
const pen = (d: string, edge = ink, w = 5) => path(d, 'none', edge, w)
const box = (x: number, y: number, w: number, h: number, r: number, c: string, edge = 'none', n = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${edge}" stroke-width="${n}"/>`
const oval = (x: number, y: number, rx: number, ry: number, f: string, s = 'none', w = 0) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`
const dot = (x: number, y: number, r: number, c: string, s = 'none', w = 0) => oval(x, y, r, r, c, s, w)
const group = (x: number, y: number, things: string, scale = 1, angle = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${things}</g>`
const fade = (alpha: number, content: string) => `<g opacity="${alpha}">${content}</g>`
const times = (n: number, fn: (i: number) => string) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const grad = (name: string, ...colors: string[]) =>
  `<linearGradient id="${name}" x1="0" x2="0.24" y1="0" y2="1">${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`
const shine = (x: number, y: number, r: number, col = paper) =>
  group(x, y, path('M0 -32Q4 -2 26 0Q4 4 0 32Q-3 4 -26 0Q-4 -3 0 -32', col), r / 30)
const base = (top: string, bottom: string) =>
  '<defs>' +
  grad('sky', top, bottom) +
  grad('cool', '#9ff8da', '#38bdbd') +
  grad('gold', '#fff099', '#ffa234') +
  grad('sun', '#ffb260', '#fb5140') +
  grad('violet', '#9d99ff', '#4573ed') +
  grad('night', '#355491', '#15244e') +
  grad('white', '#ffffff', '#e3edef') +
  '</defs>' +
  box(0, 0, 1200, 720, 0, 'url(#sky)')
const stars = (n = 44) =>
  times(n, (i) =>
    fade(0.3 + (i % 7) * 0.09, dot((i * 167 + 54) % 1200, (i * i * 89 + 31) % 610, (i % 3) + 1, paper)),
  ) +
  shine(130, 167, 27) +
  shine(1052, 104, 26) +
  shine(804, 49, 14) +
  shine(988, 351, 13) +
  shine(237, 341, 16)
const grid = (c = paper) =>
  fade(
    0.19,
    times(25, (i) => pen('M' + i * 50 + ' 0v730', c, 1.5)) +
      times(15, (i) => pen('M0 ' + i * 50 + 'h1200', c, 1.5)),
  )
const leaf = (x: number, y: number, a: number, sc: number, c: string) =>
  group(x, y, path('M0 0 Q-67 -94 0 -145Q63 -49 0 0Z', c) + pen('M0 0 Q-7 -48 0 -108', ink, 2.8), sc, a)
const plant = (x: number, y: number, k = 1) =>
  group(
    x,
    y,
    oval(6, 5, 86, 12, '#0f244930') +
      pen('M0 -36Q-25 -160 6 -249M-6 -99Q42 -137 61 -172M-8 -113Q-53 -156 -81 -161', ink, 6) +
      leaf(-32, -136, -55, 0.89, teal) +
      leaf(0, -191, 22, 0.86, mint) +
      leaf(34, -117, 54, 0.76, teal) +
      leaf(-5, -79, 23, 0.9, '#97d881') +
      leaf(-8, -91, -49, 0.61, '#a7d980') +
      path('M-67 -95H67L50 0H-50Z', coral) +
      path('M18 -94H67L50 0H9Z', '#dc4f3e') +
      box(-75, -110, 150, 25, 6, yellow) +
      pen('M-32 -70l11 47m5-47l9 47', paper, 4),
    k,
  )
const books = (x: number, y: number, k = 1) =>
  group(
    x,
    y,
    times(3, (i) =>
      group(
        i === 1 ? 18 : 0,
        -i * 40,
        box(-122, -38, 245, 38, 10, [teal, coral, blue][i]) +
          box(-107, -30, 220, 22, 6, paper) +
          pen('M-87 -19H77', '#d9ba8d', 3),
      ),
    ),
    k,
  )
const cup = (x: number, y: number, k = 1) =>
  group(
    x,
    y,
    oval(0, 1, 82, 13, '#13295529') +
      pen('M44 -90C119 -117 100 -12 45 -26', paper, 17) +
      path('M-56 -110H56L47 -30Q43 -2 0 -2Q-45 -2 -48 -30Z', paper) +
      oval(0, -109, 56, 10, paper) +
      oval(0, -108, 46, 6, '#7c452f') +
      dot(0, -58, 18, coral) +
      pen('M-15 -138Q-34 -157 -12 -181M11 -138Q33 -165 12 -182T16 -214', paper, 6),
    k,
  )
const decor = (x: number, y: number, c: string) => group(x, y, pen('M-22 1H22M0 -21V22', c, 7), 1, 12)
const pencil = (x: number, y: number, a = 0, k = 1) =>
  group(
    x,
    y,
    box(-20, -162, 40, 278, 4, 'url(#gold)') +
      box(4, -162, 16, 278, 1, '#ed8c2b') +
      box(-20, -190, 40, 43, 10, coral) +
      box(-21, -160, 42, 25, 2, '#d1dfeb') +
      path('M-20 113H20L0 162Z', '#ffdfb3') +
      path('M-7 146H7L0 162Z', ink),
    k,
    a,
  )
const skyline = (y: number, c: string, start = 0) =>
  group(
    start,
    y,
    times(18, (i) => {
      const h = 78 + ((i * i * 47) % 128)
      return (
        box(i * 76, -h, 76, h, 2, c) +
        times(4, (j) =>
          fade(
            0.38,
            box(i * 76 + 18, -h + 18 + j * 19, 13, 6, 1, paper) +
              box(i * 76 + 43, -h + 18 + j * 19, 13, 6, 1, paper),
          ),
        )
      )
    }),
  )
const windowPane = () =>
  box(46, 53, 414, 392, 25, paper) +
  box(62, 69, 382, 360, 15, 'url(#violet)') +
  dot(338, 166, 68, yellow) +
  times(7, (i) => box(62 + i * 54, 300 - ((i * 29) % 130), 55, 128 + ((i * 29) % 130), 2, '#4964ab')) +
  box(229, 64, 14, 370, 0, paper) +
  box(54, 241, 397, 11, 0, paper)
const desk = (y = 540, col = '#eba567') =>
  box(0, y, 1200, 720 - y, 0, col) + pen('M0 ' + (y + 18) + 'H1200', '#ffffff68', 3)
const pine = (x: number, y: number, k: number, c: string) =>
  group(x, y, box(-6, -62, 12, 62, 1, ink) + path('M0 -179L-43 -103H-28L-64 -42H63L25 -103H45Z', c), k)
const hills = (a: string, b: string) =>
  path('M0 337L150 222L295 302L421 167L504 262L563 229L676 315L890 218L935 253L1065 145L1200 227V563H0Z', a) +
  path('M0 337L171 406L347 297L473 383L629 284L840 367L1100 261L1200 340V587H0Z', b)
const lantern = (x: number, y: number, s: number, c = coral) =>
  group(
    x,
    y,
    pen('M0 -400V-75', '#f8ce86', 5) +
      oval(0, 0, 93, 72, c) +
      oval(0, 0, 61, 73, 'none', '#ffd173', 4) +
      oval(0, 0, 30, 72, 'none', '#ffd173', 3) +
      box(-43, -81, 86, 17, 5, yellow) +
      box(-43, 67, 86, 16, 4, yellow) +
      pen('M0 85V112', yellow, 6) +
      dot(0, 109, 12, yellow) +
      path('M-8 115L-15 158H14L9 115Z', c),
    s,
  )
const waves = (x: number, y: number, c: string) =>
  group(
    x,
    y,
    times(17, (i) => pen('M' + ((i * 73) % 1120) + ' ' + ((i * 48) % 175) + 'q31 9 63 0', c, 3)),
  )
const cloud = (x: number, y: number, k: number, c = paper) =>
  group(
    x,
    y,
    path('M-107 0Q-128 -39 -79 -34Q-70 -78 -27 -55Q5 -126 58 -61Q96 -68 93 -32Q142 -43 154 0Z', c),
    k,
  )
const roof = (x: number, y: number, s: number, c: string) =>
  group(
    x,
    y,
    box(-128, 2, 256, 133, 3, c) +
      times(5, (i) => box(-107 + i * 46, 21, 30, 56, 3, i % 2 ? yellow : '#e8813a')) +
      path('M-169 8Q-90 -3 -11 -82L1 -95L16 -81Q97 -3 169 8L154 21H-154Z', ink) +
      pen('M-183 -5Q-160 14 -123 -1H123Q165 9 179 -8', paper, 7),
    s,
  )

export {
  ink,
  path,
  pen,
  box,
  oval,
  dot,
  group,
  fade,
  times,
  grad,
  shine,
  base,
  stars,
  grid,
  leaf,
  plant,
  books,
  cup,
  decor,
  pencil,
  skyline,
  windowPane,
  desk,
  pine,
  hills,
  lantern,
  waves,
  cloud,
  roof,
  paper,
  yellow,
  coral,
  blue,
  mint,
  teal,
}
