import { dailyScenes } from './dailyScenes'
import { lifestyle } from './lifestyle'
import {
  ink,
  path,
  pen,
  box,
  oval,
  dot,
  group,
  fade,
  times,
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
} from './paint.ts'
import { occasions } from './occasions.ts'
// Hand-drawn vector scenes for common editorial subjects. Input is a known
// recipe ID only. No article fields, remote fonts, external images or icons.
const chip = (x: number, y: number, s: number) =>
  group(
    x,
    y,
    path('M-250 0L0 -115L250 0V62L0 182L-250 64Z', '#203a75') +
      path('M-250 0L0 117L250 0V44L0 163L-250 47Z', '#417ad9') +
      path('M-250 0L0 -115L250 0L0 117Z', '#9fe9fb') +
      path('M-216 0L0 -96L216 0L0 97Z', ink) +
      times(12, (i) => {
        const t = i * 18
        return pen(
          'M' +
            (-231 + t) +
            ' ' +
            (54 + t * 0.47) +
            'l-20 10v13M' +
            (231 - t) +
            ' ' +
            (54 + t * 0.47) +
            'l20 10v13',
          mint,
          6,
        )
      }),
    s,
  )
function model() {
  const circuit = times(7, (i) =>
    group(
      0,
      i * 25,
      pen('M50 230H210L340 335H505M700 333H861L990 230H1158', i % 2 ? mint : '#5370e1', 3) +
        dot(52, 230, 6, mint) +
        dot(1150, 230, 6, mint),
    ),
  )
  const web =
    pen(
      'M-126 3L-60 -80L21 -123L127 -26L80 63L-33 91Z M-126 3L-8 -10L-60 -80M-8 -10L21 -123M-8 -10L127 -26M80 63L-8 -10L-33 91M-60 -80L127 -26M-126 3L80 63',
      paper,
      4,
    ) +
    [
      [-126, 3],
      [-60, -80],
      [21, -123],
      [127, -26],
      [80, 63],
      [-33, 91],
      [-8, -10],
    ]
      .map(([x, y], i) => dot(x, y, i === 6 ? 27 : 13, i % 2 ? yellow : paper, teal, 4))
      .join('')
  return (
    base('#0f1d52', '#3054ac') +
    stars(90) +
    fade(0.17, grid()) +
    fade(0.55, circuit) +
    fade(0.3, oval(600, 555, 415, 112, ink)) +
    chip(600, 454, 1.2) +
    chip(600, 390, 1.13) +
    chip(600, 333, 1.05) +
    fade(0.38, path('M411 337L332 96H868L789 337L600 423Z', 'url(#cool)')) +
    fade(0.48, dot(600, 230, 182, 'url(#violet)', mint, 3)) +
    group(600, 241, web, 1.14) +
    group(600, 230, oval(0, 0, 350, 85, 'none', '#aacaff', 3), 1, -14) +
    dot(266, 308, 29, coral) +
    dot(919, 98, 14, yellow) +
    times(4, (i) =>
      group(
        i % 2 ? 990 : 196,
        i < 2 ? 502 : 553,
        box(-98, -20, 196, 42, 10, '#173269') +
          box(-77, -6, 90, 12, 4, '#405fb4') +
          dot(58, 1, 6, mint) +
          dot(77, 1, 5, yellow),
      ),
    )
  )
}
function robot() {
  const arm =
    pen('M921 541L1043 328L921 190L802 213', ink, 60) +
    pen('M921 541L1043 328L921 190L802 213', 'url(#gold)', 43) +
    dot(1043, 328, 52, coral, ink, 8) +
    dot(1043, 328, 23, paper) +
    dot(921, 190, 35, blue, ink, 7) +
    box(859, 512, 145, 69, 20, 'url(#sun)', ink, 6) +
    group(
      796,
      218,
      box(-47, -20, 81, 42, 12, ink) +
        pen('M-43 3l-27 27v43M36 0L60 27v41', ink, 17) +
        box(-37, 37, 73, 74, 16, mint, ink, 6) +
        shine(1, 70, 24),
      0.92,
      9,
    )
  const bot =
    oval(0, 183, 204, 27, '#374b762d') +
    pen('M-3 -213v-90', ink, 12) +
    dot(-3, -307, 22, coral, ink, 6) +
    box(-115, 14, 230, 158, 47, 'url(#white)', ink, 8) +
    box(-62, 68, 124, 56, 13, '#85b4ee') +
    times(3, (i) => box(-42 + i * 31, 89, 19, 12, 5, i === 0 ? yellow : ink)) +
    box(-224, -160, 449, 97, 29, blue, ink, 7) +
    box(-197, -244, 394, 277, 90, 'url(#white)', ink, 8) +
    box(-160, -198, 320, 180, 64, ink) +
    oval(-75, -117, 25, 42, mint) +
    oval(75, -117, 25, 42, mint) +
    pen('M-29 -70Q-4 -48 29 -70', mint, 7) +
    pen('M-112 84Q-174 77 -200 10M113 84Q224 96 228 -11', ink, 41) +
    dot(-198, 9, 31, paper, ink, 7) +
    dot(228, -9, 31, paper, ink, 7) +
    box(-147, 157, 123, 43, 18, blue, ink, 6) +
    box(22, 157, 123, 43, 18, blue, ink, 6)
  return (
    base('#b0eae4', '#d3f2ff') +
    grid('#378e9f') +
    fade(0.6, windowPane()) +
    desk(532, '#8eafdc') +
    box(870, 58, 230, 76, 12, ink) +
    pen('M894 97h26l13 -22l22 43l17 -36l24 17h70', mint, 5) +
    arm +
    group(437, 383, bot, 1.09, -5) +
    plant(98, 571, 0.77) +
    group(
      863,
      593,
      box(-70, -40, 91, 91, 12, yellow) + dot(50, -1, 54, coral) + box(35, -16, 16, 14, 4, paper),
      0.83,
      -8,
    ) +
    times(3, (i) => box(938 + i * 69, 640, 53, 9, 4, ink)) +
    shine(676, 130, 31, coral)
  )
}
function code() {
  const program = times(10, (i) => {
    const t = i % 5,
      p = t === 0 || t === 4 ? 0 : t === 2 ? 67 : 35
    return group(
      385,
      171 + i * 28,
      dot(-28, 4, 4, '#697ca8') +
        box(p, 0, 48 + (i % 4) * 16, 10, 4, [mint, '#f777a3', yellow, paper, '#90a4fb'][t]) +
        box(p + 62 + (i % 4) * 16, 0, 38 + ((i * 57) % 131), 10, 4, t % 2 ? '#95aafb' : '#ff9877') +
        box(270 + p * 0.35, 0, (i * 97) % 102, 10, 4, t % 2 ? mint : '#7785c8'),
    )
  })
  return (
    base('#2c315e', '#9a7dba') +
    fade(0.4, windowPane()) +
    stars(31) +
    desk(535, '#ba7e69') +
    path('M536 441H646L661 569H522Z', '#899fc4') +
    box(474, 562, 241, 18, 8, paper) +
    box(278, 72, 630, 433, 30, '#91a2cc', ink, 8) +
    box(299, 93, 588, 374, 16, ink) +
    times(3, (i) => dot(328 + i * 21, 120, 6, [coral, yellow, mint][i])) +
    pen('M326 143H865', '#3f507b', 2) +
    program +
    box(418, 599, 359, 57, 12, ink) +
    times(14, (i) => box(432 + i * 24, 610, 16, 11, 3, paper)) +
    box(511, 634, 159, 9, 3, paper) +
    plant(144, 589, 1.16) +
    books(1012, 601, 0.91) +
    cup(1021, 490, 0.87) +
    group(
      118,
      205,
      box(-63, -74, 130, 146, 6, yellow) + pen('M-38 -36H40M-38 -14H23M-38 8H33', ink, 6),
      0.93,
      -12,
    ) +
    group(
      978,
      191,
      box(-101, -47, 200, 94, 31, coral) +
        pen('M-42 -20L-67 0L-42 20M43 -20L69 0L43 20M12 -23L-10 23', paper, 9),
      0.83,
      8,
    )
  )
}

const writing = (x: number, y: number, n: number, w: number, c: string) =>
  group(
    x,
    y,
    times(n, (i) => box(0, i * 28, i === n - 1 ? w * 0.58 : w - ((i * 213) % 35), 10, 5, c)),
  )
const page = (x: number, y: number, r: number, k = 1) =>
  group(
    x,
    y,
    box(-163, -207, 346, 442, 18, '#121e4326') +
      box(-180, -224, 360, 448, 18, paper) +
      box(-139, -176, 188, 20, 8, ink) +
      box(-139, -133, 105, 9, 4, '#adb8c9') +
      box(-139, -91, 278, 133, 12, '#b0e9dd') +
      dot(45, -52, 24, yellow) +
      path('M-139 42L-56 -47L-4 0L22 -26L139 42Z', teal) +
      writing(-139, 81, 4, 279, '#93a7bd'),
    k,
    r,
  )
const speech = (x: number, y: number, c: string, k = 1, a = 0) =>
  group(
    x,
    y,
    box(-113, -61, 226, 121, 44, c) +
      path('M-82 47L-82 98L-24 48Z', c) +
      times(3, (i) => dot(-49 + i * 49, 1, 12, paper)),
    k,
    a,
  )
function media() {
  return (
    base('#ffcf98', '#ff8a68') +
    dot(628, 370, 325, '#ffedb0') +
    fade(0.7, pen('M-10 334Q186 718 371 393T743 389T1260 147', paper, 5)) +
    group(
      332,
      396,
      box(-153, -248, 306, 492, 44, ink) +
        box(-138, -232, 276, 457, 32, '#e1f0ff') +
        box(-54, -223, 108, 23, 12, ink) +
        dot(-75, -139, 26, teal) +
        writing(-31, -155, 2, 123, '#6b98cf') +
        box(-107, -60, 214, 142, 14, 'url(#violet)') +
        shine(0, 8, 49, yellow) +
        writing(-107, 121, 3, 210, '#a0afc1'),
      1,
      -14,
    ) +
    page(677, 340, 7, 1.2) +
    pencil(908, 430, 32, 1.4) +
    speech(277, 138, coral, 0.92, -8) +
    speech(976, 165, blue, 0.92, 11) +
    group(
      978,
      577,
      path('M-90 -6L110 -63L42 73L2 27L-35 61L-37 12Z', paper) +
        path('M-35 61L-35 11L110 -63L2 27Z', '#82baff'),
      1,
      -15,
    ) +
    shine(71, 470, 26) +
    shine(504, 62, 20, ink) +
    decor(1110, 332, paper)
  )
}
function analytics() {
  const card =
    box(-339, -222, 678, 454, 32, '#22376439') +
    box(-350, -240, 680, 450, 29, paper) +
    box(-310, -197, 178, 22, 8, ink) +
    box(-310, -152, 109, 10, 5, '#b0c6d3') +
    times(6, (i) => pen('M-275 ' + (-84 + i * 44) + 'h521', '#c6d8e6', 2)) +
    times(7, (i) => {
      const h = [48, 105, 65, 121, 133, 96, 211][i]
      return box(-271 + i * 77, 135 - h, 46, h, 7, i % 2 ? '#70bcbf' : blue)
    }) +
    pen('M-254 27L-172 -35L-97 -8L-18 -88L54 -108L139 -62L255 -185M195 -185H255V-126', coral, 15)
  return (
    base('#c4e9ef', '#609ad1') +
    grid('#3b6590') +
    group(617, 359, card, 1.13, -3) +
    group(
      243,
      507,
      dot(0, 0, 125, teal, ink, 5) +
        path('M0 0L0 -125A125 125 0 0 1 109 61Z', yellow) +
        path('M0 0L109 61A125 125 0 0 1 -86 91Z', coral) +
        dot(0, 0, 62, paper),
      1,
      -12,
    ) +
    group(
      930,
      468,
      pen('M83 80L220 202', ink, 43) +
        pen('M129 127L219 211', yellow, 46) +
        dot(0, 0, 125, '#8decd952', ink, 22) +
        pen('M-85 -6A94 94 0 0 1 -9 -84', 'white', 9),
      0.88,
      -1,
    ) +
    shine(119, 191, 29, coral) +
    shine(1086, 263, 32, yellow) +
    decor(489, 621, paper)
  )
}
function record() {
  const waves = times(65, (i) => {
    const h = 17 + Math.abs(Math.sin(i * 1.16) * Math.sin(i / 7)) * 290
    return box(i * 19 - 15, 346 - h / 2, 10, h, 6, i % 3 ? mint : yellow)
  })
  return (
    base('#272450', '#6860bf') +
    stars() +
    fade(0.85, waves) +
    dot(600, 320, 278, '#9578dd') +
    dot(600, 320, 240, '#b196ee') +
    oval(607, 650, 231, 28, '#26295f80') +
    pen('M600 498V627M461 623H739', ink, 37) +
    pen('M421 321V357C421 572 779 572 779 357V321', ink, 29) +
    box(466, 70, 268, 387, 134, 'url(#sun)', ink, 9) +
    box(480, 75, 241, 245, 100, 'url(#white)', ink, 8) +
    times(7, (i) => pen('M489 ' + (133 + i * 21) + 'h75 M713 ' + (133 + i * 21) + 'h-75', ink, 10)) +
    dot(601, 386, 29, yellow, ink, 6) +
    dot(421, 320, 25, paper, ink, 7) +
    dot(779, 320, 25, paper, ink, 7) +
    pen('M723 623Q802 688 892 612T1182 624', ink, 13) +
    speech(281, 175, coral, 0.73, -10) +
    group(
      883,
      163,
      pen('M0 0v-101l83 -8v92', paper, 15) + oval(-20, 0, 32, 23, paper) + oval(62, -14, 32, 23, paper),
      1,
      -12,
    ) +
    shine(801, 339, 30, yellow)
  )
}
function privacy() {
  const layers = times(3, (i) =>
    group(
      0,
      i * 54,
      box(-147, -52, 294, 47, 12, 'url(#white)', ink, 5) +
        times(4, (j) => dot(85 + j * 13, -29, 4, teal)) +
        box(-127, -33, 64, 7, 3, blue),
    ),
  )
  return (
    base('#0d3153', '#027e8f') +
    stars() +
    grid() +
    fade(
      0.6,
      times(3, (i) => pen('M120 ' + (430 + i * 31) + 'H1080', '#8ae4d8', 5)),
    ) +
    group(210, 433, layers, 1.05) +
    group(982, 308, layers, 0.96) +
    dot(600, 349, 300, '#075071') +
    dot(600, 349, 276, 'none', mint, 3) +
    group(
      600,
      349,
      path(
        'M0 -266Q115 -188 242 -176V-30Q244 172 0 289Q-244 173 -242 -30V-176Q-115 -188 0 -266Z',
        'url(#cool)',
        paper,
        9,
      ) +
        path('M0 -255V275Q232 157 232 -29V-168Q110 -185 0 -255Z', '#22aeb2') +
        pen('M-74 0V-76A74 74 0 0 1 74 -76V0', ink, 38) +
        pen('M-74 -15V-74A74 74 0 0 1 74 -74V-15', paper, 18) +
        box(-115, -44, 230, 185, 26, 'url(#gold)', ink, 7) +
        dot(0, 30, 29, ink) +
        box(-11, 36, 22, 62, 8, ink),
    ) +
    group(270, 182, dot(0, 0, 62, coral, ink, 6) + pen('M-28 1l20 22l36 -49', paper, 13), 1, -13) +
    group(939, 509, box(-108, -42, 216, 84, 21, paper) + times(5, (i) => dot(-66 + i * 33, 0, 8, blue)), 1, 8)
  )
}
function plan() {
  const calendar =
    box(-283, -202, 570, 423, 27, '#a66b523d') +
    box(-300, -226, 582, 427, 25, paper) +
    box(-300, -226, 582, 83, 22, coral) +
    box(-300, -182, 582, 39, 0, coral) +
    times(7, (i) => box(-254 + 77 * i, -254, 16, 61, 8, ink)) +
    times(28, (i) => {
      const x = (i % 7) * 75 - 253,
        y = Math.floor(i / 7) * 68 - 111
      return (
        box(x, y, 53, 47, 8, i === 16 ? yellow : i % 7 === 0 ? '#f8c6ac' : '#d9e4e0') +
        ([1, 4, 8, 12, 16, 22].includes(i)
          ? pen('M' + (x + 10) + ' ' + (y + 21) + 'l12 11l19 -24', teal, 8)
          : '')
      )
    }) +
    oval(-76, 46, 46, 43, 'none', coral, 6)
  const clock =
    dot(0, 0, 140, teal, ink, 7) +
    dot(0, 0, 120, paper) +
    times(12, (i) => group(0, 0, box(-3, -109, 6, 16, 3, ink), 1, i * 30)) +
    pen('M-44 -40L0 0L67 -39', ink, 11) +
    dot(0, 0, 11, coral) +
    pen('M0 0L-8 91', coral, 4)
  return (
    base('#ffe6ad', '#ffc582') +
    grid('#ce8540') +
    group(569, 345, calendar, 1.04, -5) +
    group(856, 495, clock, 1.12, 17) +
    pencil(1020, 214, 26, 0.93) +
    group(
      238,
      504,
      box(-99, -96, 189, 192, 7, '#a4e7ce') +
        writing(-66, -36, 4, 141, teal) +
        box(-50, -114, 100, 29, 3, '#78aec3'),
      0.9,
      11,
    ) +
    shine(104, 221, 34, coral) +
    decor(706, 645, blue)
  )
}
function health() {
  return (
    base('#c1ebe0', '#78cbc7') +
    grid('#158c98') +
    dot(540, 325, 285, '#d1f4e2') +
    pen('M363 259V182Q363 136 403 136H505Q546 136 546 182V251', ink, 40) +
    box(161, 227, 590, 352, 48, '#8a5d653d') +
    box(146, 204, 589, 352, 48, 'url(#sun)', ink, 6) +
    box(176, 227, 533, 306, 26, 'none', '#ffb897', 5) +
    box(403, 267, 84, 225, 12, paper) +
    box(335, 335, 224, 84, 12, paper) +
    box(241, 182, 61, 42, 9, ink) +
    box(594, 182, 61, 42, 9, ink) +
    group(
      936,
      186,
      box(-179, -85, 358, 170, 22, ink) + pen('M-147 0h53l23 -32l34 83l36 -105l35 88l22 -34h92', mint, 11),
      0.88,
      8,
    ) +
    pen('M805 343Q757 478 856 477Q930 471 921 349M854 478Q850 620 978 623Q1118 624 1082 447', ink, 22) +
    dot(1081, 436, 74, 'url(#white)', ink, 11) +
    dot(1081, 436, 45, blue) +
    dot(806, 341, 21, paper, ink, 7) +
    dot(920, 349, 21, paper, ink, 7) +
    group(
      622,
      590,
      box(-79, -24, 156, 48, 24, paper) + path('M0 -24H53A24 24 0 0 1 53 24H0Z', blue),
      0.98,
      -20,
    ) +
    shine(155, 98, 32, teal) +
    decor(264, 635, coral)
  )
}

const coin = (x: number, y: number, k = 1, rotation = 0) =>
  group(
    x,
    y,
    dot(5, 7, 65, '#f4912b') +
      dot(0, 0, 64, 'url(#gold)', '#dc7728', 5) +
      dot(0, 0, 49, 'none', '#ee9234', 5) +
      pen('M-22 -25L0 1L22 -25M-19 3H19M-19 16H19M0 3V34', '#cc682c', 8),
    k,
    rotation,
  )
const stack = (x: number, y: number, n: number, k = 1) =>
  group(
    x,
    y,
    times(n, (i) =>
      group(
        0,
        -i * 25,
        box(-82, -23, 164, 28, 2, '#f59a2f', '#bb552e', 3) +
          oval(0, -1, 82, 15, '#e78b31') +
          times(10, (j) => pen('M' + (j * 16 - 72) + ' -15v20', '#ffc25e', 4)) +
          oval(0, -24, 82, 17, yellow, '#cb742d', 3),
      ),
    ),
    k,
  )
function fund() {
  const plant =
    pen('M0 0Q-61 -128 7 -234M-18 -69Q13 -128 56 -132M-20 -128Q-64 -181 -108 -177', ink, 11) +
    leaf(-46, -133, -64, 1.15, teal) +
    leaf(9, -111, 61, 1.23, '#6cba64') +
    leaf(-4, -206, 29, 0.95, '#68d3bc')
  return (
    base('#fff4c1', '#ffce8b') +
    fade(0.5, skyline(555, '#c8ab73')) +
    desk(531, '#e9aa66') +
    oval(584, 607, 441, 57, '#8a3c3624') +
    group(553, 302, plant, 0.87) +
    path(
      'M359 304H708L730 325Q762 335 762 401V539Q761 608 677 608H393Q301 608 301 524V394Q301 348 348 325Z',
      '#ddfff7af',
      ink,
      8,
    ) +
    box(328, 276, 407, 48, 13, 'url(#cool)', ink, 7) +
    stack(422, 553, 6) +
    stack(629, 551, 4) +
    coin(532, 490, 1.35, -9) +
    pen('M341 403V496M341 510V522', paper, 11) +
    group(
      908,
      505,
      box(-97, -146, 194, 277, 26, ink) +
        box(-76, -112, 152, 62, 12, '#80e4cc') +
        times(12, (i) =>
          box(-74 + (i % 3) * 53, -27 + Math.floor(i / 3) * 36, 40, 26, 6, i % 3 === 2 ? coral : paper),
        ),
      0.99,
      13,
    ) +
    stack(212, 577, 4, 0.98) +
    coin(851, 210, 0.91, 24) +
    coin(269, 174, 0.8, -33) +
    shine(120, 313, 24, teal) +
    decor(1042, 277, coral)
  )
}
const parcel = (x: number, y: number, s = 1) =>
  group(
    x,
    y,
    path('M-145 -114L25 -166L152 -104V70L-20 133L-145 73Z', '#c57746', ink, 5) +
      path('M-145 -114L25 -166L152 -104L-22 -49Z', '#ffe1a2', ink, 4) +
      path('M-22 -49L152 -104V70L-22 133Z', '#f7ac61', ink, 4) +
      path('M-91 -132L37 -68V-6L66 -15V-78L-59 -141Z', paper) +
      path('M78 17L130 -1V50L78 67Z', paper) +
      pen('M87 29L115 19M87 40L108 33', ink, 4),
    s,
  )
function store() {
  return (
    base('#c2e9ff', '#819be5') +
    fade(0.6, skyline(526, '#7f84cd')) +
    desk(514, '#5367ab') +
    times(8, (i) => box(i * 170, 650, 95, 7, 3, '#cddbf7')) +
    group(
      590,
      320,
      box(-229, -262, 458, 535, 46, ink) +
        box(-209, -240, 418, 489, 31, paper) +
        box(-78, -235, 156, 22, 11, ink) +
        box(-164, -67, 326, 42, 11, '#ffdc93') +
        box(-167, 24, 149, 104, 7, teal) +
        box(8, 24, 149, 104, 7, coral) +
        path('M-209 -195H209L250 -109H-250Z', coral) +
        times(10, (i) =>
          path(
            'M' + (-208 + i * 41.6) + ' -195h41.6L' + (-200 + i * 50) + ' -109q-23 37 -50 0Z',
            i % 2 ? coral : '#ffe9cb',
          ),
        ) +
        pen('M-94 185H87', blue, 28),
      0.97,
      -5,
    ) +
    parcel(753, 471, 1.11) +
    parcel(951, 500, 0.72) +
    parcel(230, 512, 0.82) +
    group(
      242,
      220,
      path('M-104 -75H92L109 97H-119Z', coral, ink, 5) +
        pen('M-52 -45V-101Q-51 -153 -7 -153T43 -101V-45', ink, 12) +
        dot(-3, 22, 36, yellow),
      0.89,
      -13,
    ) +
    coin(984, 217, 0.93, 18) +
    shine(103, 325, 28) +
    shine(828, 78, 19)
  )
}
function mobility() {
  const wheel = (x: number) => dot(x, 517, 70, ink) + dot(x, 517, 43, '#a4c8db') + dot(x, 517, 22, paper)
  const pines = times(11, (i) =>
    group(
      i * 123,
      437,
      path('M-42 0L-30 -72L-55 -72L0 -165L54 -72L32 -72L46 0Z', i % 2 ? teal : '#7fb887'),
      0.72 + (i % 3) * 0.12,
    ),
  )
  return (
    base('#b4e9ed', '#f8f3c0') +
    dot(872, 157, 94, paper) +
    fade(0.35, skyline(349, '#509bb0')) +
    path('M0 226Q245 150 520 300T1200 192V500H0Z', '#86cbab') +
    pines +
    desk(435, '#7292a1') +
    pen('M0 626H245M332 626H557M667 626H893M993 626H1200', paper, 9) +
    box(926, 184, 149, 325, 20, ink) +
    box(939, 164, 142, 335, 20, paper, ink, 5) +
    box(960, 200, 98, 98, 14, teal) +
    path('M1021 208L978 252H1004L992 284L1043 233H1018Z', yellow) +
    pen('M1077 240Q1136 241 1136 324V469Q1136 579 1067 573H939Q874 572 871 475H798', ink, 13) +
    oval(457, 561, 389, 25, '#22365a58') +
    path(
      'M94 467Q126 389 262 390L361 292Q412 237 580 272Q660 282 727 378L814 402L826 512H84Z',
      'url(#cool)',
      ink,
      8,
    ) +
    path('M296 388L375 314Q401 283 478 286V388ZM507 287Q627 289 692 384L507 387Z', ink) +
    pen('M497 410V493M316 495H589M430 421H464M621 416H649', ink, 5) +
    path('M108 443L193 432L163 466H98Z', paper) +
    box(762, 419, 51, 26, 7, coral) +
    wheel(237) +
    wheel(684) +
    group(171, 172, leaf(0, 0, 67, 0.88, teal) + leaf(0, 0, -24, 0.75, '#8ac855')) +
    shine(716, 170, 27)
  )
}
function book() {
  const pages =
    path('M600 400Q401 310 160 386L86 579L600 672L1112 581L1046 378Q849 304 600 400Z', coral, ink, 8) +
    path('M600 393Q355 296 158 368L113 550L600 643L1081 554L1036 375Q834 291 600 393Z', '#f1cda2', ink, 5) +
    path(
      'M600 402Q384 269 170 347L124 518Q340 477 600 619Q826 476 1069 518L1028 350Q837 275 600 402Z',
      paper,
      ink,
      6,
    ) +
    pen('M600 427V607', ink, 5) +
    times(3, (i) =>
      pen(
        'M' +
          (230 - i * 10) +
          ' ' +
          (423 + i * 25) +
          'q142 -23 280 71M705 ' +
          (504 + i * 22) +
          'q123 -87 265 -58',
        '#d9b884',
        4,
      ),
    )
  const cottage =
    box(-64, -116, 129, 127, 5, '#ffecb9', ink, 6) +
    box(-20, -62, 41, 74, 13, teal) +
    box(32, -179, 23, 63, 4, coral) +
    path('M-98 -103L-11 -207L102 -108Z', coral, ink, 6) +
    dot(-6, -145, 16, yellow)
  return (
    base('#34527b', '#90d0d3') +
    stars(84) +
    dot(567, 258, 180, 'url(#gold)') +
    pages +
    group(640, 371, cottage, 1.09, 4) +
    pine(447, 406, 1.33, teal) +
    pine(351, 380, 0.72, '#7bd4ae') +
    pine(815, 383, 1.17, '#307d7c') +
    path('M295 159Q348 136 387 188Q417 136 456 153Q413 157 390 216Q349 162 295 159Z', paper) +
    pencil(186, 375, 35, 0.84) +
    shine(716, 119, 24) +
    shine(914, 249, 39, yellow) +
    shine(360, 84, 19, yellow)
  )
}

const cake = (x: number, y: number, s: number) =>
  group(
    x,
    y,
    oval(0, 20, 116, 50, '#a85832') +
      times(14, (i) => group(i * 15 - 96, 25 - (i % 2) * 2, box(-9, -26, 22, 40, 10, '#e79145'))) +
      oval(0, -9, 113, 46, 'url(#gold)', '#c9632a', 5) +
      oval(0, -10, 77, 30, 'none', '#ca662a', 4) +
      times(8, (i) =>
        dot(Math.cos((i * Math.PI) / 4) * 44, Math.sin((i * Math.PI) / 4) * 17 - 10, 8, '#c9712c'),
      ) +
      dot(0, -10, 12, '#f79429'),
    s,
  )
function midautumn() {
  const rabbit =
    oval(0, 0, 80, 99, paper) +
    oval(-36, -92, 70, 62, paper) +
    group(-64, -126, oval(0, -50, 25, 78, paper) + oval(0, -50, 10, 53, '#f6ae9e'), 1, -15) +
    group(-10, -130, oval(0, -50, 23, 87, paper) + oval(0, -50, 9, 64, '#f6ae9e'), 1, 17) +
    dot(-74, -105, 7, ink) +
    dot(-64, -80, 10, '#f8b08f') +
    dot(75, 46, 29, 'white') +
    oval(-48, 80, 69, 19, paper)
  return (
    base('#1e376a', '#659fbc') +
    stars(76) +
    fade(0.14, dot(609, 253, 239, paper)) +
    dot(609, 253, 207, 'url(#gold)') +
    fade(0.29, oval(700, 193, 44, 47, paper) + dot(682, 109, 18, paper) + dot(735, 269, 17, paper)) +
    fade(0.66, cloud(408, 220, 0.88) + cloud(840, 289, 0.77)) +
    hills('#3a7198', '#31547b') +
    path('M0 399Q325 445 596 422Q924 391 1200 426V660H0Z', '#5599af') +
    waves(0, 423, '#93ccd7') +
    times(7, (i) =>
      pen('M' + (564 - (i % 3) * 19) + ' ' + (440 + i * 12) + 'h' + (83 + (i % 3) * 34), '#ffeea0', 6),
    ) +
    path('M0 516Q255 466 441 570Q765 697 1200 484V720H0Z', ink) +
    group(356, 504, rabbit, 1.02) +
    cake(775, 596, 0.92) +
    cake(925, 565, 0.73) +
    lantern(128, 115, 0.9) +
    lantern(1058, 125, 1.22) +
    lantern(933, 55, 0.62)
  )
}
const zongzi = (x: number, y: number, s: number, r: number) =>
  group(
    x,
    y,
    path(
      'M-145 71L-52 -138Q-29 -172 -2 -154L136 45Q166 81 131 104L-108 121Q-162 117 -145 71Z',
      '#388958',
      ink,
      5,
    ) +
      path('M-144 77L-52 -138Q-33 -167 -6 -154L35 -90L-66 83L-115 114Z', '#68ac62') +
      path('M-147 56Q-5 55 103 -5L138 53L147 83Q7 109 -118 121Z', '#99ca66') +
      pen('M-143 56Q-4 80 106 -4M-133 79Q-6 100 126 21', '#427c40', 4) +
      pen('M-100 -43Q-6 10 89 -27M-117 4Q12 56 109 -2M-47 -146L47 105', '#fde5a0', 8) +
      pen('M-3 19Q-79 -43 -93 10Q-86 50 -3 19Q58 -34 66 13Q54 57 -3 19L-17 78M-3 19L54 72', paper, 6),
    s,
    r,
  )
function duanwu() {
  return (
    base('#e7f2ba', '#6abab5') +
    dot(646, 211, 129, paper) +
    fade(0.37, hills('#77a67c', '#438b77')) +
    box(0, 366, 1200, 354, 0, '#45bba7') +
    waves(40, 366, '#b3e4c8') +
    group(
      170,
      138,
      leaf(0, 0, 89, 1.4, '#1e8661') + leaf(-42, -13, 129, 1.65, '#247750') + leaf(40, 39, 139, 1.7, teal),
    ) +
    pen('M-7 -10Q109 143 408 184', '#305e32', 13) +
    group(
      940,
      116,
      leaf(39, 16, -116, 1.6, '#5a9a63') +
        leaf(-37, -8, -123, 1.48, '#1e8661') +
        leaf(-73, 4, -154, 1.67, teal),
    ) +
    pen('M1200 -25Q1066 117 776 117', '#305e32', 13) +
    oval(602, 556, 423, 123, '#14736790') +
    oval(589, 523, 415, 127, paper, '#1c7e80', 12) +
    oval(589, 523, 368, 95, '#b6dfcc') +
    zongzi(741, 355, 1.08, 6) +
    zongzi(425, 385, 1.15, -13) +
    zongzi(619, 485, 0.88, 7) +
    dotsOfRice(885, 517) +
    shine(314, 244, 30) +
    shine(960, 350, 23, yellow)
  )
}
function dotsOfRice(x: number, y: number) {
  return times(13, (i) =>
    group(x + ((i * 9) % 83), y + ((i * i * 7) % 43), oval(0, 0, 10, 5, paper), 1, i * 39),
  )
}
function festival() {
  const fireworks = (x: number, y: number, s: number, c: string) =>
    group(
      x,
      y,
      times(24, (i) =>
        group(
          0,
          0,
          pen('M0 -38v-' + (i % 2 ? 55 : 100), c, 5) + dot(0, i % 2 ? -120 : -158, 6, c),
          1,
          15 * i,
        ),
      ),
      s,
    )
  return (
    base('#73203c', '#ff8365') +
    stars(85) +
    dot(590, 252, 148, 'url(#gold)') +
    fireworks(338, 168, 0.73, yellow) +
    fireworks(836, 201, 0.87, paper) +
    fade(0.53, cloud(503, 278, 0.95) + cloud(848, 316, 0.7)) +
    path('M0 353L111 262L269 341L355 265L577 408L694 331L766 365L1005 261L1200 350V679H0Z', '#b4444b') +
    roof(83, 442, 1.1, '#bc4032') +
    roof(339, 464, 1.29, '#c84b32') +
    roof(908, 446, 1.08, '#e56331') +
    roof(1150, 426, 1.18, '#db5831') +
    roof(623, 341, 1.05, '#bc4032') +
    roof(623, 415, 1.4, '#bd3339') +
    path('M0 553Q245 492 480 592Q820 661 1200 495V720H0Z', '#f8c387') +
    path('M0 586Q390 513 600 634Q854 682 1200 533V720H0Z', '#bf3038') +
    lantern(71, 112, 1.15) +
    lantern(176, 54, 0.62) +
    lantern(1060, 121, 1.34) +
    lantern(1169, 241, 0.74) +
    pen('M0 567Q593 732 1200 559', '#a02c36', 7) +
    times(11, (i) =>
      group(
        56 + i * 109,
        602 + 75 * Math.sin((i * Math.PI) / 10),
        oval(0, 0, 23, 21, 'url(#gold)') + box(-11, -26, 22, 7, 2, ink) + box(-8, 19, 16, 4, 1, ink),
      ),
    )
  )
}
const recipes: Record<string, () => string> = {
  ...lifestyle,
  ...dailyScenes,
  ...occasions,
  model,
  robot,
  code,
  media,
  analytics,
  record,
  privacy,
  plan,
  health,
  fund,
  store,
  mobility,
  book,
  midautumn,
  duanwu,
  festival,
}
const cache = new Map<string, string>()
export function drawScene(id: string) {
  if (!Object.hasOwn(recipes, id)) throw Error('没有该配图')
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="864" viewBox="0 0 1200 720" stroke-linejoin="round" stroke-linecap="round">' +
    recipes[id]() +
    '</svg>'
  )
}
export function sceneUrl(id: string) {
  const hit = cache.get(id)
  if (hit) return hit
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(drawScene(id))
  cache.set(id, url)
  return url
}
export async function renderScene(id: string) {
  const img = new Image()
  img.src = sceneUrl(id)
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = 1440
  canvas.height = 864
  canvas.getContext('2d')!.drawImage(img, 0, 0)
  return canvas.toDataURL('image/jpeg', 0.94)
}
