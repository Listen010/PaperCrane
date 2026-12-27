// Original editorial illustrations, rendered locally at 1440 × 864.
import {
  base,
  box,
  cloud,
  desk,
  dot,
  fade,
  grad,
  grid,
  group,
  ink,
  leaf,
  mint,
  oval,
  paper,
  path,
  pen,
  pencil,
  pine,
  plant,
  roof,
  shine,
  stars,
  times,
  waves,
  yellow,
  coral,
  teal,
  blue,
  skyline,
  windowPane,
  books,
} from './paint'

const white = '#ffffff',
  shadow = '#0c2853',
  jade = '#136f68',
  deep = '#173c54',
  red = '#e3513b'
const palette = (name: string, ...colors: string[]) => '<defs>' + grad(name, ...colors) + '</defs>'
const pool = (x: number, y: number, w: number, h: number) => fade(0.15, oval(x, y, w, h, shadow))
export const dailyScenes: Record<string, () => string> = {}

const spark = (x: number, y: number, color = paper) =>
  group(x, y, shine(-21, 10, 24, color) + shine(14, -17, 11, color))
const range = (y: number, color: string) =>
  group(
    0,
    y,
    path(
      'M0 54L134 -26L197 14L355 -118L420 -62L535 -147L760 13L891 -78L963 -23L1069 -104L1200 -9V420H0Z',
      color,
    ),
  )
const breeze = (x: number, y: number, s = 1) =>
  group(x, y, pen('M0 6Q17 -4 43 19Q52 -2 77 -4M96 -26Q106 -30 119 -17Q130 -32 148 -31', deep, 4), s)
function canalWalk() {
  const houses = (x: number, y: number, k: number) =>
    group(
      x,
      y,
      box(-85, -110, 170, 170, 0, '#fff4d5') +
        box(-10, -72, 95, 132, 0, '#efcf9c') +
        path('M-115 -97L-59 -169H49L112 -97Z', deep) +
        pen('M-120 -104Q-105 -91 -78 -94H86L117 -104', jade, 11) +
        times(
          3,
          (i) =>
            box(-66 + i * 51, -72, 33, 50, 1, '#27575d') +
            box(-60 + i * 51, -66, 21, 36, 0, i % 2 ? '#f39c46' : '#ffc670') +
            pen(`M${-49 + i * 51} -66v36`, deep, 3),
        ) +
        box(-56, -2, 39, 62, 1, '#934c3e') +
        box(9, -2, 49, 40, 1, '#90533f') +
        box(13, 2, 40, 32, 2, yellow),
      k,
    )
  return (
    base('#a6d5cd', '#fff5d0') +
    dot(812, 169, 95, '#fff8d6') +
    fade(0.67, cloud(257, 132, 1.4) + cloud(995, 218, 0.7)) +
    range(365, '#82b7aa') +
    breeze(494, 141, 0.67) +
    range(427, '#518e84') +
    times(8, (i) => houses(34 + i * 163, 369 - 24 * (i % 3), 0.86 + (i % 3) * 0.08)) +
    box(0, 415, 1200, 305, 0, '#81c6bb') +
    times(18, (i) =>
      fade(
        0.43,
        box((i * 109) % 1140, 432 + ((i * 37) % 264), 35 + (i % 7) * 20, 5, 2, i % 3 ? '#dcffe3' : '#418d85'),
      ),
    ) +
    fade(0.58, oval(618, 536, 246, 58, '#1d5958')) +
    path(
      'M-30 451Q244 419 395 318Q590 188 808 319Q982 412 1230 441V560H869C857 312 372 305 343 560H-30Z',
      '#c79160',
    ) +
    path(
      'M-10 422Q166 405 374 290Q600 156 838 297Q1008 396 1211 413V539H864C814 261 380 261 342 539H-10Z',
      '#ffefd0',
    ) +
    pen('M0 419Q188 391 371 289Q605 149 838 294Q1033 408 1210 411', deep, 12) +
    pen('M341 541C387 259 830 259 865 541', deep, 11) +
    times(11, (i) => {
      const x = 96 + i * 100,
        off = Math.abs((i - 5) / 5)
      return group(x, 228 + Math.pow(off, 1.55) * 171, box(-8, -38, 16, 47, 2, deep) + dot(0, -38, 10, deep))
    }) +
    pen('M0 383Q188 355 371 253Q605 113 838 258Q1033 372 1210 375', deep, 4) +
    path('M446 191Q497 105 554 191Z', '#ec6c47') +
    pen('M498 179L506 220', deep, 4) +
    group(
      667,
      592,
      pool(0, 42, 199, 14) +
        path('M-200 -17Q-80 29 192 -10L121 35H-148Z', '#85472c') +
        path('M-76 1Q-60 -91 33 -66Q76 -62 94 -1Z', deep) +
        pen('M-39 -5Q-34 -58 4 -67M18 -6Q22 -61 59 -51', '#d69f5a', 8) +
        pen('M-148 54L-99 -64', deep, 8),
      0.81,
    ) +
    waves(0, 558, '#fff1cb') +
    times(5, (i) =>
      group(
        0,
        0,
        pen(`M${i * 64 - 74} -20Q${170 + i * 41} 70 ${66 + i * 55} ${290 - i * 36}`, jade, 4) +
          times(8, (j) =>
            leaf(
              69 + i * 52 + Math.sin(j / 3) * 33,
              42 + j * (28 - i * 3),
              170 + (j % 2) * 51,
              0.28 + (j % 3) * 0.05,
              j % 2 ? '#31835b' : '#558f4d',
            ),
          ),
      ),
    ) +
    group(
      1041,
      68,
      pen('M-73 6Q-113 -53 -162 -84M-93 -19Q-25 21 23 46', jade, 6) +
        leaf(-73, 6, 249, 1, jade) +
        leaf(-73, 6, 163, 0.92, '#277f72') +
        leaf(23, 46, 151, 0.72, jade),
    )
  )
}
function mugwort() {
  const dumpling = (x: number, y: number, k = 1) =>
    group(
      x,
      y,
      path('M-156 24Q-97 -47 89 -28L172 3Q95 71 -59 52Z', jade) +
        pool(2, 21, 118, 43) +
        path('M-112 4C-111 -149 99 -170 111 -1Q100 63 -27 55Q-111 48 -112 4Z', 'url(#mochi)') +
        fade(0.5, oval(-39, -75, 31, 13, '#daffb7')) +
        times(24, (i) =>
          fade(0.34, dot(((i * 43) % 160) - 77, ((i * 31) % 99) - 74, 1 + (i % 3), i % 3 ? jade : '#beee9c')),
        ),
      k,
    )
  return (
    base('#faeac9', '#bedcaa') +
    palette('mochi', '#a5d452', '#3d924d', '#13715a') +
    fade(0.25, grid('#95a664')) +
    group(
      51,
      42,
      times(7, (i) =>
        leaf(
          25 + i * 36,
          70 + (i % 2) * 69,
          i * 23 - 135,
          0.67 + (i % 3) * 0.2,
          ['#438b76', '#81b46c', '#357b60'][i % 3],
        ),
      ),
    ) +
    group(
      1020,
      92,
      oval(0, 27, 117, 103, '#9c9f6b') +
        oval(0, 0, 121, 99, paper) +
        oval(0, 0, 95, 79, '#c3d56c') +
        oval(0, 4, 80, 66, '#a5bd50') +
        pen('M-59 22Q-38 57 -9 52', paper, 7),
    ) +
    pool(559, 560, 496, 127) +
    path('M130 317H1014V485C1004 755 151 759 130 489Z', '#bd6537') +
    path('M130 319V449C132 727 1018 727 1014 458V319Z', '#df9854') +
    pen('M137 481C200 698 962 706 1007 495', '#f6c779', 13) +
    times(8, (i) =>
      group(215 + i * 99, 510 + 115 * Math.sin((i / 7) * Math.PI), box(-4, -31, 8, 58, 4, '#ae5c32')),
    ) +
    oval(572, 326, 442, 248, '#fdcc80') +
    oval(572, 326, 401, 215, '#95522e') +
    oval(572, 341, 383, 190, '#ddb964') +
    times(9, (i) => leaf(569, 386, i * 40, 1.59 + (i % 2) * 0.3, i % 2 ? '#4c8e64' : '#5b9d5a')) +
    dumpling(507, 271, 1.1) +
    dumpling(326, 343) +
    dumpling(724, 300, 1.1) +
    dumpling(525, 431, 1.18) +
    group(
      802,
      422,
      oval(0, 0, 111, 84, '#4e9042') +
        oval(9, 0, 97, 75, '#a9cd61') +
        oval(12, 2, 74, 56, '#6a3436') +
        times(22, (i) =>
          oval(-38 + ((i * 7) % 99), -33 + ((i * 47) % 64), 9, 5, i % 2 ? '#8a4440' : '#a35a49'),
        ),
      1,
      -19,
    ) +
    fade(0.85, pen('M338 208Q269 151 331 81M577 132Q525 93 573 26M685 164Q660 133 687 109', white, 13)) +
    group(
      974,
      593,
      pen('M-173 114L98 -120', jade, 9) +
        times(7, (i) =>
          leaf(34 - i * 25, -67 + i * 22, i % 2 ? 92 : -10, 0.56 + (i % 3) * 0.11, i % 2 ? jade : '#609852'),
        ),
    ) +
    spark(179, 252)
  )
}

function boatRace() {
  const drum = group(
    267,
    312,
    box(-57, -69, 114, 127, 24, red, ink, 5) +
      oval(0, 52, 56, 24, yellow, ink, 5) +
      oval(0, -48, 58, 25, paper, ink, 5) +
      times(7, (i) => dot(-45 + i * 15, -8 - (i % 2), 5, yellow)) +
      pen('M-60 -106L25 -48M95 -121L-23 -51', ink, 10),
    0.78,
    -7,
  )
  const head = group(
    948,
    299,
    path(
      'M-111 126Q-5 58 -66 -92L-16 -94Q14 -152 28 -164Q10 -54 97 -29L176 -17L169 35L55 62L13 153Z',
      'url(#gold)',
      ink,
      6,
    ) +
      path('M-71 -44L-177 -98L-138 -38L-196 -42L-109 11L-170 27L-76 43L-148 98Q-4 77 -71 -44', red, ink, 5) +
      pen('M-30 -65L-49 -147L-94 -177M-41 -118L-22 -162', ink, 13) +
      path('M56 33Q128 40 165 6L175 58Q76 102 36 59Z', red, ink, 5) +
      dot(23, -20, 38, paper, ink, 5) +
      dot(31, -18, 25, deep) +
      dot(24, -28, 9, white) +
      oval(143, -13, 34, 19, teal, ink, 5) +
      dot(157, -12, 6, ink) +
      pen('M71 19 Q189 17 188 -81 Q192 -106 163 -97', red, 7) +
      pen('M104 86Q137 94 185 54M80 95Q118 135 171 119', yellow, 13) +
      path('M-43 15Q-81 -23 -122 -5Q-74 35 -43 15', mint, ink, 5),
  )
  const rower = (x: number, k: number) =>
    group(
      x,
      315,
      path('M-55 64L-30 -40Q0 -66 31 -40L67 58Z', k % 2 ? red : coral, deep, 4) +
        dot(6, -66, 31, '#ffc088', deep, 4) +
        path('M-30 -66Q-22 -124 38 -85L19 -73Q-5 -70 -30 -58Z', ink) +
        box(-27, -89, 60, 10, 4, yellow) +
        dot(26, -66, 3.5, ink) +
        pen('M-14 -23L28 17L73 6', deep, 23) +
        pen('M-14 -23L28 17L73 6', '#fab17c', 15),
    )
  return (
    base('#8fe0d6', '#fff9cd') +
    dot(620, 167, 116, '#ffae4f') +
    cloud(377, 143, 0.83) +
    cloud(881, 83, 0.6) +
    range(348, '#529c8c') +
    fade(0.7, roof(173, 260, 0.64, jade) + roof(1017, 236, 0.62, jade)) +
    box(0, 349, 1200, 371, 0, '#18a1a5') +
    waves(40, 367, '#8ff0d3') +
    pool(539, 484, 469, 59) +
    times(5, (i) => rower(370 + i * 104, i)) +
    drum +
    path('M90 285L22 351L166 419Q285 486 794 472L976 435L963 316Q260 439 90 285Z', red, ink, 8) +
    times(12, (i) =>
      group(184 + i * 62, 380 + Math.sin(((i + 1) / 13) * Math.PI) * 21, pen('M-25 0Q-4 44 25 0', yellow, 8)),
    ) +
    pen('M100 306Q248 420 952 344', yellow, 14) +
    head +
    times(5, (i) =>
      group(
        460 + i * 104,
        288,
        box(-6, -18, 12, 282, 4, yellow, ink, 3) +
          box(-24, 191, 48, 118, 10, coral, ink, 5) +
          pen('M0 222V288', yellow, 6),
        1,
        33,
      ),
    ) +
    path(
      'M0 490Q125 616 257 536L227 598Q372 575 510 617T814 568Q926 532 980 459L969 513Q1040 433 1200 455V820H0Z',
      '#75ebcd',
    ) +
    path('M0 547Q270 689 590 638T1200 495V720H0Z', '#208996') +
    waves(0, 604, paper) +
    times(20, (i) => dot(46 + ((i * 73) % 1108), 448 + ((i * 29) % 156), 4 + (i % 4), paper))
  )
}
const confetti = (y: number) =>
  times(25, (i) =>
    group(
      60 + ((i * 137) % 1080),
      y + ((i * 79) % 217),
      i % 2 ? box(-6, -14, 12, 26, 3, [yellow, coral, mint][i % 3]) : shine(0, 0, 13, paper),
      0.6 + (i % 4) * 0.14,
      27 + i * 13,
    ),
  )
function relayRace() {
  const medal = group(
    908,
    356,
    path('M-96 -213H-33L48 -56L-9 -37Z', blue) +
      path('M60 -206H119L25 -29L-33 -38Z', '#254fbc') +
      dot(0, 0, 112, '#e47f30', deep, 6) +
      dot(0, -7, 108, 'url(#gold)', deep, 5) +
      dot(0, -6, 78, 'none', '#d48028', 6) +
      path('M0 -71L18 -29L66 -24L31 8L42 53L0 28L-44 53L-32 7L-67 -25L-19 -30Z', '#fff7b7', '#cc7828', 4),
    0.9,
    16,
  )
  return (
    base('#8bd5ff', '#a2ede3') +
    cloud(218, 113, 0.7) +
    cloud(1068, 199, 1) +
    skyline(346, '#4990b1') +
    box(0, 270, 1200, 180, 0, '#62ba74') +
    times(5, (i) => pen(`M-52 ${482 + i * 76}Q228 ${157 + i * 36} 1250 ${366 + i * 101}`, '#e95640', 99)) +
    times(5, (i) => pen(`M-52 ${482 + i * 76}Q228 ${157 + i * 36} 1250 ${366 + i * 101}`, '#ffe1ad', 5)) +
    group(
      867,
      514,
      times(6, (i) => times(2, (j) => box(i * 41, j * 41, 42, 42, 0, (i + j) % 2 ? white : ink))),
      1,
      17,
    ) +
    fade(0.28, oval(449, 556, 301, 37, deep)) +
    group(
      472,
      347,
      box(-305, -60, 610, 120, 44, red, ink, 8) +
        box(-264, -60, 515, 120, 3, 'url(#sun)') +
        box(-281, -59, 65, 118, 7, 'url(#gold)') +
        box(211, -59, 64, 118, 7, 'url(#gold)') +
        times(6, (i) => pen(`M${-158 + i * 52} -58l-36 115`, paper, 13)) +
        fade(0.63, box(-273, -44, 529, 21, 10, '#fff5da')) +
        oval(278, 0, 33, 57, red, ink, 5) +
        oval(283, 0, 22, 41, '#85313c'),
      1,
      -36,
    ) +
    medal +
    confetti(19) +
    spark(228, 299)
  )
}
Object.assign(dailyScenes, { canalWalk, mugwort, boatRace, relayRace })

function trailRun() {
  const shoe = group(
    561,
    393,
    path(
      'M-289 -107Q-249 -114 -217 -75Q-151 -24 -101 -119L-117 -182L-48 -203Q57 -64 184 -19L295 13Q356 28 335 91L-257 113Q-330 93 -313 28Z',
      coral,
      ink,
      8,
    ) +
      path('M-291 -95L-125 -53L-144 32Q-248 -11 -304 62Z', '#943b4c') +
      path(
        'M-308 47Q-113 7 -17 53Q157 102 339 50L347 113Q227 182 -86 131L-282 154Q-329 157 -308 47Z',
        paper,
        ink,
        8,
      ) +
      pen('M-278 110L-142 91M-68 91Q99 144 252 104', deep, 10) +
      times(12, (i) =>
        group(-276 + i * 54, 137 + Math.sin(i * 0.44) * -7, box(-20, -6, 40, 28, 7, deep), 1, -8),
      ) +
      path('M-147 -11L-59 33L111 -39L69 24L-71 68L-176 17Z', yellow, ink, 4) +
      times(5, (i) =>
        group(-51 + i * 39, -142 + i * 28, pen('M10 -11L-33 18', ink, 22) + pen('M10 -11L-33 18', mint, 12)),
      ) +
      pen('M-284 -72Q-346 -176 -257 -143L-231 -87', deep, 12) +
      path('M208 -4Q241 5 309 22L326 48L192 58Z', ink),
    1.07,
    10,
  )
  return (
    base('#ffb38b', '#fff5b5') +
    dot(896, 152, 98, paper) +
    range(238, '#e19778') +
    range(339, '#518e95') +
    range(423, jade) +
    path('M0 470L418 381L1126 546L1200 515V720H0Z', '#75a960') +
    path(
      'M1040 401Q846 443 945 469C1229 513 1012 645 422 720H13C458 581 1010 574 875 485Q807 429 1040 401',
      '#f4c371',
    ) +
    times(9, (i) =>
      pine(20 + i * 44, 495 + ((i * 11) % 40), 0.76 + (i % 4) * 0.34, i % 2 ? deep : '#155560'),
    ) +
    pine(1150, 678, 2.3, deep) +
    pine(997, 715, 1.56, deep) +
    pine(1071, 720, 1.2, jade) +
    pool(498, 592, 337, 37) +
    shoe +
    pen('M89 151L219 208M43 187L164 245', paper, 13) +
    spark(797, 295) +
    breeze(325, 115, 0.6)
  )
}
const wrench = (x: number, y: number, s: number, a: number) =>
  group(
    x,
    y,
    path(
      'M-47 -101C-148 -139 -98 -273 -30 -267L-34 -192L23 -171L57 -196L52 -263Q157 -199 76 -122L37 -98L36 181A51 51 0 1 1 -36 181Z',
      'url(#white)',
      ink,
      7,
    ) +
      box(-12, -78, 23, 237, 11, '#98aecc') +
      dot(0, 218, 22, teal, ink, 6),
    s,
    a,
  )
function waterWorks() {
  return (
    base('#8ed3f8', '#c9f1ff') +
    fade(0.74, grid(blue)) +
    dot(608, 357, 315, '#d9f8f4') +
    path('M0 293H331V425H0Z', 'url(#violet)', ink, 8) +
    times(2, (i) => box(98 + i * 137, 265, 52, 188, 13, '#537ae4', ink, 6)) +
    group(
      383,
      358,
      box(-34, -161, 68, 112, 15, '#98b5d0', ink, 8) +
        box(-132, -202, 264, 49, 22, coral, ink, 7) +
        dot(0, -177, 39, red, ink, 6) +
        dot(0, -177, 17, paper) +
        path('M-72 -92L87 -92V-57H216Q345 -48 330 84H201Q213 40 184 39H88V89H-72Z', 'url(#white)', ink, 8) +
        box(184, 65, 168, 52, 12, '#84a9ca', ink, 7) +
        box(-90, -93, 184, 183, 51, 'url(#violet)', ink, 7) +
        dot(4, 0, 56, paper, deep, 5) +
        pen('M-30 -3H38', red, 20),
    ) +
    group(
      648,
      565,
      path('M0 -55Q114 70 0 82Q-114 70 0 -55Z', blue, deep, 6) + pen('M-26 22Q-25 46 -9 49', white, 9),
    ) +
    wrench(939, 369, 1.04, 23) +
    waves(0, 674, teal) +
    spark(791, 188) +
    spark(134, 165)
  )
}
function appUpdate() {
  return (
    base('#28285c', '#675dde') +
    stars(58) +
    grid('#ad91f9') +
    group(560, 367, oval(0, 0, 562, 115, 'none', '#aab8fe', 3), 1, -14) +
    group(
      518,
      361,
      box(-178, -290, 356, 580, 60, '#0f1936', ink, 12) +
        box(-161, -275, 322, 550, 50, 'url(#white)') +
        box(-62, -271, 124, 25, 12, ink) +
        box(-112, 119, 224, 25, 13, '#a4aad0') +
        box(-112, 119, 173, 25, 13, blue) +
        box(-63, 242, 126, 10, 6, ink) +
        times(3, (i) => box(-110 + i * 78, 173, 64, 22, 11, ['#e1dffa', '#80d6c7', '#ffe5ac'][i])),
      1,
      8,
    ) +
    group(
      589,
      315,
      dot(0, 0, 187, deep) +
        dot(-9, -9, 185, 'url(#cool)', deep, 7) +
        dot(-9, -9, 152, 'none', paper, 5) +
        path('M-119 -24L-9 -138L104 -25H39V91H-61V-24Z', white, ink, 7),
    ) +
    group(
      855,
      466,
      box(-83, -82, 166, 164, 42, 'url(#gold)', ink, 7) + pen('M-42 -8L-4 34L46 -33', ink, 20),
      1,
      12,
    ) +
    group(
      259,
      257,
      box(-61, -62, 122, 122, 36, 'url(#violet)', ink, 6) + pen('M-27 0h54M0 -29v58', white, 12),
      1,
      -14,
    ) +
    spark(884, 183) +
    spark(262, 519)
  )
}
Object.assign(dailyScenes, { trailRun, waterWorks, appUpdate })

function nightPhoto() {
  const lens =
    dot(0, 0, 124, '#060f2b', deep, 8) +
    dot(0, 0, 99, 'url(#violet)', white, 4) +
    dot(0, 0, 77, 'url(#night)') +
    dot(0, 0, 48, '#0b1641') +
    fade(0.82, oval(-35, -32, 31, 19, '#99faff')) +
    dot(39, 31, 11, paper)
  return (
    base('#06173a', '#bd83d7') +
    stars(140) +
    fade(
      0.2,
      group(
        505,
        225,
        times(127, (i) => dot(((i * 149) % 1350) - 675, ((i * 67) % 181) - 90, 1 + (i % 7) * 2, '#90eaec')),
        1,
        -26,
      ),
    ) +
    pen('M95 308L343 136M892 195L1071 91', '#d8fffd', 3) +
    shine(94, 308, 19) +
    shine(888, 194, 23) +
    path('M828 60A73 73 0 1 0 907 160Q815 187 828 60', paper) +
    range(508, '#6d779e') +
    range(553, '#2b386b') +
    times(12, (i) => pine(i * 119, 775 - (i % 3) * 35, 0.7 + (i % 5) * 0.35, '#172449')) +
    group(
      577,
      342,
      pen('M-183 459L-10 154V410M-12 148L177 432', '#0f1b36', 35) +
        pen('M-178 449L-9 164V387M0 164L162 423', '#607aaa', 6) +
        box(-92, 117, 184, 59, 15, deep, ink, 5) +
        box(-169, -152, 86, 54, 10, '#445a88', ink, 7) +
        path('M-108 -99L-76 -169H65L114 -99Z', '#93a8c2', ink, 7) +
        box(-249, -117, 498, 253, 34, '#9db3c9', ink, 9) +
        box(-249, -50, 498, 185, 33, '#24345c', ink, 7) +
        box(-227, -89, 85, 19, 6, paper) +
        dot(206, -79, 13, coral) +
        box(158, -32, 54, 144, 17, ink) +
        group(-14, 14, lens, 1.08),
    ) +
    spark(342, 128)
  )
}
function exhibition() {
  const vase =
    path(
      'M-58 -157Q-27 -98 -70 -53C-209 1 -111 153 -65 171Q-81 183 -55 186H56Q81 179 66 166C123 120 186 9 67 -54Q24 -99 56 -159Z',
      'url(#white)',
      deep,
      6,
    ) +
    oval(0, -159, 63, 13, '#75bcc4', deep, 6) +
    pen('M-40 -109Q0 -103 40 -109M-77 -46Q0 -35 78 -46M-83 140Q0 152 83 140', '#2964a9', 8) +
    pen('M-122 40Q-56 24 -51 88T11 90Q28 68 15 39Q10 2 50 10Q86 12 69 44T25 51Q58 110 122 51', '#1a5a95', 6) +
    group(
      -39,
      39,
      times(6, (i) => group(0, 0, oval(0, -22, 12, 22, '#2a61a1'), 1, i * 60)) + dot(0, 0, 13, '#f0e19c'),
    ) +
    pen('M-89 115Q0 130 87 115', blue, 5) +
    fade(0.7, pen('M-85 -17Q-106 -4 -111 23', white, 12))
  return (
    base('#2a3146', '#bf7057') +
    times(3, (i) =>
      group(
        112 + i * 488,
        544,
        path('M-162 0V-310A162 162 0 1 1 162 -310V0Z', i === 1 ? '#e8ab67' : '#593e46') +
          box(-146, -2, 292, 13, 4, '#511f32'),
      ),
    ) +
    fade(0.23, path('M552 0H652L948 582H252Z', '#ffef9f')) +
    desk(535, '#a35840') +
    pool(601, 614, 420, 41) +
    box(345, 113, 509, 407, 16, '#ffffff17', '#fcecc5', 5) +
    group(599, 294, vase, 0.99) +
    box(404, 481, 392, 47, 6, '#d09c54', ink, 5) +
    box(318, 505, 563, 128, 9, '#283547', ink, 7) +
    box(318, 511, 563, 18, 2, '#efba69') +
    box(524, 548, 154, 57, 4, paper) +
    pen('M550 565H651M550 584H621', '#995c4c', 6) +
    fade(0.63, pen('M390 249L479 151M386 202L438 146M731 463L822 354', white, 6)) +
    pen('M-9 454Q143 611 294 467M898 468Q1060 615 1216 457', '#9f1f29', 26) +
    times(2, (i) =>
      group(
        291 + i * 614,
        481,
        box(-10, -22, 20, 184, 3, 'url(#gold)') +
          dot(0, -24, 31, 'url(#gold)', deep, 5) +
          oval(0, 184, 64, 14, 'url(#gold)', deep, 5),
      ),
    ) +
    spark(733, 171)
  )
}
Object.assign(dailyScenes, { nightPhoto, exhibition })

function puppy() {
  const ear = path('M-112 -66Q-276 -210 -194 -267Q-101 -302 -56 -180Z', '#8b4f39', ink, 9)
  const face = group(
    585,
    350,
    ear +
      group(0, 0, '<g transform="scale(-1 1)">' + ear + '</g>') +
      path('M-162 -21C-166 -245 157 -249 163 -28Q191 159 -11 143Q-203 136 -162 -21Z', 'url(#gold)', ink, 7) +
      path(
        'M-37 -157Q-8 -202 39 -158L11 -43Q81 -49 113 26C160 166 -176 156 -104 34Q-74 -30 -11 -43Z',
        paper,
      ) +
      oval(-72, -52, 22, 32, ink) +
      oval(71, -52, 22, 32, ink) +
      dot(-65, -62, 7, white) +
      dot(78, -62, 7, white) +
      path('M-37 -13Q0 -38 37 -13Q4 52 -37 -13', ink) +
      path('M-37 63Q-34 163 4 154Q48 156 37 51L0 24Z', coral, ink, 5) +
      pen('M1 93L3 143', red, 4) +
      pen('M1 6L0 32Q36 88 77 45M0 32Q-37 89 -75 45', ink, 7) +
      fade(0.6, oval(-119, 11, 23, 13, coral) + oval(119, 11, 23, 13, coral)),
    1.08,
    -6,
  )
  const paw = (x: number) =>
    group(x, 540, box(-57, -69, 114, 115, 46, paper, deep, 6) + pen('M-18 14V41M19 12V42', ink, 5))
  const heart = path('M0 62L-61 10C-120 -66 -33 -99 0 -39C34 -103 128 -55 59 13Z', red)
  return (
    base('#ffdf98', '#fee6c6') +
    windowPane() +
    fade(0.52, plant(1079, 574, 1.45)) +
    desk(540, '#b0e0d4') +
    pool(574, 647, 427, 45) +
    path('M282 389L169 278H893L948 422Z', '#bb723b', ink, 6) +
    box(287, 401, 629, 215, 20, '#814534') +
    oval(567, 469, 181, 179, '#db7936', ink, 7) +
    face +
    path('M243 477H932L901 653H282Z', '#dd8643', ink, 6) +
    path('M252 478L169 591H979L933 478Z', '#ffbc63', ink, 6) +
    paw(388) +
    paw(761) +
    group(870, 181, heart, 0.56, 15) +
    group(832, 82, heart, 0.33, -6) +
    spark(178, 220)
  )
}
const steam = (x: number, y: number) =>
  group(x, y, fade(0.78, pen('M0 0Q-25 -28 -2 -54T0 -118M66 -21Q91 -46 67 -76', white, 9)))
function breakfast() {
  const cruller = group(
    434,
    409,
    times(2, (i) =>
      group(
        0,
        33 * i,
        path(
          'M-270 -29Q-259 -64 -197 -37Q-163 -27 -96 -41Q-48 -47 13 -31Q73 -45 127 -35Q182 -17 243 -28Q305 -37 284 7Q281 33 202 27Q23 18 -52 25Q-291 50 -270 -29Z',
          'url(#gold)',
          '#a75524',
          6,
        ) +
          times(17, (j) =>
            oval(-245 + j * 31, -4 + (j % 4) * 5, j % 2 ? 8 : 4, 4, i ? '#d47e24' : '#f6db7f'),
          ),
        1,
        i ? 1 : -2,
      ),
    ),
    1,
    -19,
  )
  const bun = (x: number, y: number, s: number) =>
    group(
      x,
      y,
      pool(0, 61, 95, 28) +
        path(
          'M-99 14Q-93 -60 -41 -65Q-28 -103 0 -87Q30 -98 45 -68Q107 -37 94 16C96 112 -122 93 -99 14Z',
          paper,
          '#af673d',
          5,
        ) +
        pen('M-64 2Q-69 -55 -19 -67M-26 0Q-31 -46 -8 -66M27 -2L13 -65M64 -9Q60 -45 27 -60', '#ebc386', 7),
      s,
    )
  return (
    base('#ffe7a6', '#ffaf5e') +
    fade(0.29, grid(red)) +
    group(
      64,
      65,
      times(5, (i) => leaf(-15 + i * 19, -70, 131 + i * 19, 1.62, i % 2 ? teal : jade)),
    ) +
    pool(425, 457, 391, 161) +
    oval(409, 417, 383, 182, paper) +
    oval(409, 417, 354, 158, 'none', blue, 5) +
    group(
      931,
      269,
      pool(5, 111, 214, 54) +
        path('M-197 -47Q-169 147 0 137Q171 148 197 -47Z', blue, ink, 6) +
        pen('M-148 40Q-21 163 140 51', paper, 9) +
        oval(0, -48, 199, 94, white, ink, 6) +
        oval(0, -41, 171, 73, '#f4dfad') +
        times(17, (i) => dot(((i * 33) % 178) - 89, -81 + (i % 5) * 18, 4 + (i % 4), paper)),
    ) +
    steam(877, 150) +
    bun(265, 332, 1.04) +
    bun(443, 306, 1.02) +
    cruller +
    group(
      862,
      501,
      pool(6, 69, 182, 50) +
        oval(0, 0, 189, 106, '#8d5240') +
        oval(0, -14, 173, 90, paper) +
        oval(-39, -31, 84, 60, white, '#dfa75a', 4) +
        oval(-35, -22, 47, 41, 'url(#gold)') +
        times(12, (i) => leaf(56, 20, i * 26, 0.53 + (i % 3) * 0.16, i % 2 ? jade : '#53a655')),
      1,
      -13,
    ) +
    group(
      415,
      627,
      pen('M-310 -13H287M-312 14H292', deep, 13) + pen('M-291 -13H-212M-291 14H-212', red, 14),
      1,
      -7,
    )
  )
}
function officeMove() {
  const carton = (x: number, y: number, k: number, c: string) =>
    group(
      x,
      y,
      pool(-5, 139, 188, 27) +
        path('M-176 -102L79 -119L174 -65L177 113L-93 154L-178 93Z', c, deep, 6) +
        path('M-176 -102L79 -119L174 -65L-93 -37Z', '#ffc979', ink, 5) +
        path('M-176 -102L-93 -37V154L-178 93Z', '#ba613d', ink, 4) +
        path('M-51 -108L57 -55V4L11 12V-51L-88 -104Z', '#ffeba9') +
        box(-61, 39, 94, 62, 5, paper) +
        pen('M-44 60H13M-44 80H-9', '#ad7562', 6) +
        pen('M108 86V17M87 40L108 13L132 31M84 97L133 91', deep, 8),
      k,
    )
  return (
    base('#dbeafa', '#ffecbb') +
    windowPane() +
    fade(0.32, box(890, 64, 211, 139, 8, '#fffbdf') + box(903, 74, 186, 117, 3, '#ffbea1')) +
    desk(523, '#e3a361') +
    carton(332, 454, 1.14, '#e39455') +
    plant(355, 383, 1.05) +
    group(
      854,
      239,
      box(-181, -128, 341, 255, 16, '#24395e', ink, 7) +
        box(-166, -112, 311, 220, 8, 'url(#violet)') +
        pen('M-99 33L-46 -19L-9 1L97 -64M59 -72L99 -64L91 -30', paper, 9),
      0.96,
      11,
    ) +
    group(
      658,
      265,
      times(
        4,
        (i) =>
          box(i * 38, -53 - i * 11, 39, 192, 6, [red, yellow, teal, blue][i], ink, 4) +
          box(9 + i * 38, -9, 17, 27, 4, paper),
      ),
      1,
      -13,
    ) +
    carton(807, 465, 1.31, '#fbae56') +
    path('M582 331L697 419L607 534L452 412Z', '#e68c4c', deep, 5) +
    path('M697 419L1034 372L1132 443L790 526Z', '#ffca78', deep, 5) +
    spark(529, 147)
  )
}
Object.assign(dailyScenes, { puppy, breakfast, officeMove })

function invite() {
  const seal = group(
    614,
    471,
    dot(0, 0, 77, '#933b39') +
      dot(0, -6, 75, 'url(#sun)', ink, 4) +
      dot(0, -6, 60, 'none', '#ffb345', 4) +
      path('M-43 -34L38 2L-12 17L-1 42L-30 8L-6 4Z', paper) +
      path('M-18 -1L27 -46L23 3Z', yellow),
  )
  const bouquet = (x: number, y: number, a: number, c: string) =>
    group(
      x,
      y,
      pen('M-70 167Q26 61 0 -4', jade, 6) +
        leaf(-19, 88, -58, 0.68, teal) +
        leaf(-23, 115, 50, 0.9, jade) +
        times(7, (i) => group(0, 0, oval(0, -40, 30, 46, c), 1, (i * 360) / 7)) +
        dot(0, 0, 27, yellow) +
        times(6, (i) => group(0, 0, dot(0, -13, 4, red), 1, i * 60)),
      1,
      a,
    )
  return (
    base('#ffe9c7', '#ffa092') +
    fade(0.42, grid(white)) +
    pool(598, 607, 436, 51) +
    bouquet(179, 257, -65, coral) +
    bouquet(185, 418, -61, paper) +
    bouquet(984, 196, 29, paper) +
    bouquet(1017, 374, 38, red) +
    path('M255 290L575 67Q605 48 635 67L961 290V614H255Z', jade, ink, 8) +
    group(
      592,
      301,
      box(-245, -186, 490, 409, 11, paper, ink, 6) +
        box(-220, -160, 440, 356, 0, 'none', '#d89951', 3) +
        times(6, (i) => group(0, -79, oval(0, -23, 15, 22, coral), 1, 60 * i)) +
        dot(0, -79, 14, yellow) +
        pen('M-111 -6H111M-146 42H147M-105 87H105', '#cd8f57', 9),
      1,
      -6,
    ) +
    path('M255 290L607 501L961 290V604H255Z', teal, ink, 7) +
    path('M255 616L528 431Q607 367 688 431L961 616Z', 'url(#cool)', ink, 7) +
    seal +
    spark(305, 91) +
    spark(995, 529) +
    pen('M604 612C500 705 349 610 156 681M626 595C770 655 970 614 1033 713', red, 18)
  )
}
function answers() {
  const bubble = (x: number, y: number, k: number, col: string, content: string, angle = 0) =>
    group(
      x,
      y,
      path(
        'M-178 -143H108Q185 -143 185 -68V69Q185 128 123 128H23L-92 204L-79 128H-174Q-234 128 -234 67V-68Q-234 -143 -178 -143Z',
        col,
        ink,
        8,
      ) + content,
      k,
      angle,
    )
  const quiz = pen('M-88 -68C-83 -150 57 -129 41 -58C34 -12 -28 -32 -28 28', ink, 28) + dot(-28, 78, 16, ink)
  const check = pen('M-88 -5L-28 50L63 -60', jade, 34)
  return (
    base('#7dbdfe', '#e0edff') +
    fade(0.39, grid(blue)) +
    dot(587, 340, 288, '#91cef7') +
    bubble(404, 274, 1.27, 'url(#gold)', quiz, -10) +
    bubble(837, 399, 1.17, 'url(#white)', check, 8) +
    bubble(
      900,
      130,
      0.61,
      'url(#cool)',
      times(3, (i) => dot(-105 + i * 75, -13, 21, ink)),
      4,
    ) +
    bubble(434, 560, 0.45, 'url(#sun)', pen('M-124 -39H63M-120 31H-21', white, 30), 3) +
    spark(638, 142) +
    spark(122, 494) +
    spark(1089, 294) +
    pen('M74 171L118 193M136 90L171 139', ink, 10)
  )
}
function agenda() {
  const page = group(
    571,
    380,
    box(-325, -232, 650, 468, 28, '#ee633e', deep, 8) +
      box(-325, -252, 650, 464, 28, paper, deep, 8) +
      path('M-325 -155V-220Q-324 -250 -293 -252H292Q323 -253 325 -220V-155Z', coral, deep, 7) +
      times(6, (i) => box(-238 + 91 * i, -287, 30, 87, 15, 'url(#white)', deep, 6)) +
      times(28, (i) => {
        const x = -240 + (i % 7) * 80,
          y = -90 + Math.floor(i / 7) * 77
        return group(
          x,
          y,
          box(-29, -23, 58, 47, 12, i % 7 > 4 ? '#fdd6c2' : '#d7e4e4') +
            (i === 11
              ? dot(0, 0, 44, red) + pen('M-18 -2L-4 13L17 -16', paper, 10)
              : i === 8 || i === 16 || i === 20
                ? pen('M-16 1H16', teal, 7)
                : ''),
        )
      }),
    1,
    -7,
  )
  return (
    base('#fbd574', '#ffedbe') +
    grid(white) +
    pool(587, 624, 396, 50) +
    page +
    group(
      876,
      465,
      pool(0, 162, 155, 24) +
        dot(0, 0, 169, teal, deep, 7) +
        dot(0, 0, 141, paper, ink, 6) +
        times(12, (i) => group(0, 0, pen('M0 -124V-105', ink, i % 3 ? 5 : 9), 1, i * 30)) +
        pen('M-60 -45L0 0L76 -66', ink, 14) +
        pen('M-9 -55L17 111', coral, 6) +
        dot(0, 0, 14, red),
    ) +
    pencil(164, 385, 16, 1.15) +
    spark(966, 155) +
    spark(281, 81)
  )
}
Object.assign(dailyScenes, { invite, answers, agenda })

function classroom() {
  const apple = group(
    561,
    497,
    path('M0 -49C-86 -114 -89 38 -36 40Q-13 42 0 37C80 71 94 -99 0 -49Z', 'url(#sun)', ink, 5) +
      leaf(0, -58, 49, 0.4, '#9bca5b') +
      pen('M0 -39L-12 -82', deep, 6) +
      oval(-31, -28, 9, 13, '#ffcc89'),
  )
  return (
    base('#f8dda6', '#fac78a') +
    box(116, 64, 963, 409, 22, '#9d4b35', deep, 8) +
    box(135, 82, 925, 370, 10, jade, deep, 5) +
    fade(0.55, gridBoard()) +
    pen('M198 335L316 149L451 335ZM284 335V295H321M316 153L316 336', paper, 7) +
    pen('M248 258Q326 290 390 256M536 181H763M536 226H835M536 268H703M536 343H642', '#b0efda', 8) +
    dot(732, 345, 47, 'none', yellow, 5) +
    pen('M732 298V391M685 345H781', yellow, 5) +
    group(963, 218, dot(0, 0, 79, paper, ink, 8) + pen('M-47 -4H0L4 -50', deep, 9) + dot(0, 0, 10, red)) +
    box(102, 439, 999, 27, 7, '#e29b58', deep, 6) +
    box(831, 408, 109, 30, 5, '#ecab57', deep, 5) +
    desk(529, '#d58148') +
    books(294, 546, 1.05) +
    apple +
    plant(940, 563, 0.86) +
    group(
      611,
      593,
      path('M-265 -50Q-84 -74 0 -27Q137 -92 266 -62L298 61Q122 45 0 92Q-72 57 -302 64Z', paper, deep, 6) +
        pen('M0 -21V87M-225 -16Q-87 -31 -35 -5M42 -3L208 -34M40 33L226 6M-251 27L-40 31', '#d7b681', 5),
      0.95,
      2,
    ) +
    pencil(1016, 584, 69, 0.69)
  )
}
function gridBoard() {
  return times(5, (i) => pen(`M180 ${154 + i * 58}H886`, '#83b4a8', 2))
}
function cooking() {
  const tomato = (x: number, y: number, s: number) =>
    group(
      x,
      y,
      pool(0, 57, 76, 15) +
        dot(0, 0, 73, 'url(#sun)', ink, 5) +
        group(
          0,
          -36,
          times(5, (i) => leaf(0, 0, i * 72, 0.28, jade)),
        ) +
        shine(-37, -10, 15),
      s,
    )
  const carrot = group(
    477,
    354,
    leaf(-136, 0, -73, 0.77, jade) +
      leaf(-130, 3, -120, 0.65, teal) +
      path('M-136 -60Q-176 0 -132 63Q86 58 217 -9Q140 -58 -136 -60Z', '#f79832', ink, 6) +
      pen('M-88 -57V-29M-24 25V49M27 -48V-24M86 11V31', red, 8),
    1.07,
    -14,
  )
  const onion = (x: number, y: number, k: number) =>
    group(
      x,
      y,
      oval(0, 0, 72, 57, '#965997', deep, 4) +
        times(4, (i) => oval(0, 0, 60 - i * 14, 47 - i * 11, 'none', '#ffc9db', 6)),
      k,
      29,
    )
  return (
    base('#87c7bd', '#e2ebc0') +
    grid(paper) +
    group(
      549,
      356,
      box(-338, -235, 689, 478, 71, '#ab582f', deep, 7) +
        box(-338, -255, 689, 473, 71, '#efb477', deep, 7) +
        box(-306, -226, 628, 414, 47, 'none', '#c57645', 5) +
        box(-86, -213, 166, 29, 14, '#8abfae', ink, 4) +
        times(10, (i) => fade(0.32, pen(`M-274 ${-166 + i * 36}q79 13 165 -1t328 11`, '#b77042', 4))),
      1,
      6,
    ) +
    group(
      88,
      544,
      times(8, (i) => leaf(23, 60, 99 + 19 * i, 0.76 + (i % 3) * 0.37, i % 2 ? jade : teal)),
    ) +
    tomato(183, 166, 1.13) +
    tomato(90, 278, 0.65) +
    carrot +
    onion(414, 506, 0.99) +
    onion(523, 473, 0.79) +
    group(
      757,
      351,
      path('M-49 67L-77 -127L-13 -252Q52 -219 53 -11L52 74Z', 'url(#white)', deep, 7) +
        pen('M27 51L23 -80', '#9abac8', 6) +
        box(-41, 53, 85, 198, 15, deep, ink, 5) +
        dot(1, 88, 9, paper) +
        dot(1, 203, 9, paper),
      1,
      18,
    ) +
    group(
      1005,
      409,
      dot(0, 0, 146, paper, ink, 6) +
        dot(0, 0, 121, '#aeda6a') +
        times(15, (i) =>
          group(
            63 * Math.cos(i * 2.46),
            76 * Math.sin(i * 2.46),
            leaf(0, 0, i * 72, 0.39, i % 2 ? jade : teal),
          ),
        ) +
        tomato(-27, 10, 0.42) +
        tomato(54, -33, 0.38),
    ) +
    spark(1012, 139)
  )
}
Object.assign(dailyScenes, { classroom, cooking })

function heat() {
  const slice = group(
    427,
    450,
    path('M-246 2L0 -239L246 2Q0 258 -246 2Z', teal, ink, 7) +
      path('M-221 -20L0 -239L221 -20Q0 198 -221 -20Z', paper) +
      path('M-198 -46L0 -235L198 -46Q0 147 -198 -46Z', coral) +
      times(13, (i) => oval(-145 + i * 24, -46 - (i % 4) * 13, 6, 11, ink)) +
      times(5, (i) => oval(-57 + i * 28, -140 + (i % 2) * 17, 6, 11, ink)),
    0.99,
    -21,
  )
  return (
    base('#ff965e', '#ffea91') +
    group(
      346,
      207,
      times(14, (i) => group(0, 0, pen('M0 -142V-183', paper, 14), 1, (i * 360) / 14)) +
        dot(0, 0, 115, yellow, paper, 6),
    ) +
    cloud(944, 207, 1.15) +
    cloud(57, 284, 1) +
    desk(454, '#59cfd0') +
    waves(0, 466, '#aaffeb') +
    pool(607, 573, 392, 55) +
    slice +
    group(
      733,
      323,
      path('M-149 -119H118L86 239H-109Z', '#fed96b', ink, 7) +
        path('M-127 -81L96 -83L64 215H-85Z', '#ff9845') +
        pen('M-12 114L36 -195L112 -251', deep, 22) +
        pen('M-12 114L36 -195L112 -251', mint, 12) +
        times(6, (i) =>
          group(
            i % 2 ? -54 : 43,
            -36 + i * 37,
            fade(0.73, box(-34, -34, 70, 70, 12, '#fffce9', white, 4)),
            1,
            22 * i + 11,
          ),
        ) +
        box(-160, -134, 287, 29, 13, '#edfeff', ink, 6) +
        pen('M-110 -58L-86 130', white, 10),
      1,
      7,
    ) +
    group(
      946,
      291,
      dot(0, 0, 103, '#dacf46', ink, 6) +
        dot(0, 0, 90, paper) +
        times(8, (i) => group(0, 0, path('M0 -7L-26 -74Q0 -88 26 -74Z', yellow), 1, i * 45)),
    ) +
    group(992, 116, leaf(0, 0, 72, 1.21, jade) + leaf(0, 0, 0, 0.92, teal)) +
    spark(574, 169) +
    spark(1013, 489)
  )
}
function roadWorks() {
  const cone = (x: number, y: number, k: number) =>
    group(
      x,
      y,
      pool(-2, 4, 135, 23) +
        path('M-96 -20L-25 -265Q0 -288 27 -265L96 -20Z', coral, ink, 7) +
        path('M-48 -175H48L64 -123H-64ZM-74 -85H74L87 -39H-87Z', paper) +
        box(-121, -29, 242, 36, 12, deep, ink, 5),
      k,
    )
  const fence = group(
    629,
    407,
    times(2, (i) =>
      group(
        -315 + i * 630,
        0,
        box(-22, -162, 44, 349, 8, '#ffbd52', ink, 6) +
          box(-71, 165, 142, 32, 10, deep) +
          dot(0, -168, 41, coral, ink, 6) +
          dot(-6, -177, 18, paper),
      ),
    ) +
      times(2, (j) =>
        group(
          0,
          j * 124 - 91,
          box(-401, -48, 802, 96, 13, yellow, ink, 6) +
            times(9, (i) => group(-368 + i * 84, -46, path('M0 0H43L0 92H-43Z', ink))) +
            dot(-319, 0, 8, white) +
            dot(319, 0, 8, white),
        ),
      ),
  )
  return (
    base('#84c7e5', '#ffefbd') +
    cloud(230, 162, 0.9) +
    cloud(1109, 130, 1.12) +
    skyline(429, '#6190ac') +
    path('M0 437H1200V720H0Z', '#657485') +
    pen('M0 454H1200', paper, 11) +
    times(5, (i) => group(i * 288, 632, path('M0 0H168L207 24H10Z', '#ffe8c3'))) +
    fence +
    group(
      637,
      292,
      path('M0 -212L210 139H-210Z', yellow, ink, 11) +
        path('M0 -155L169 115H-169Z', 'none', red, 12) +
        box(-20, -73, 40, 113, 15, deep) +
        dot(0, 77, 20, deep),
    ) +
    cone(194, 617, 1.16) +
    cone(1020, 654, 0.86) +
    spark(424, 171)
  )
}
function musicHall() {
  const guitar = group(
    589,
    401,
    path(
      'M-69 32C-211 -9 -162 -153 -65 -117C5 -85 78 -169 122 -97C178 -3 67 21 119 60C298 235 86 278 0 256C-211 294 -248 136 -111 58Q-84 46 -69 32Z',
      '#b84e41',
      ink,
      9,
    ) +
      path(
        'M-98 14C-198 -61 -126 -168 -26 -105C122 -155 167 -58 94 13Q66 51 124 85C279 269 -88 298 -154 180Q-187 108 -105 64Q-59 28 -98 14Z',
        'url(#gold)',
        deep,
        6,
      ) +
      box(-34, -375, 69, 363, 8, '#973e32', deep, 6) +
      times(9, (i) => pen(`M-33 ${-317 + i * 26}h67`, '#f6c589', 4)) +
      box(-48, -413, 96, 103, 19, '#ffa45c', ink, 6) +
      times(3, (i) =>
        group(0, -392 + i * 28, box(-66, -3, 132, 7, 2, paper) + dot(-66, 1, 10, ink) + dot(66, 1, 10, ink)),
      ) +
      dot(0, 37, 66, ink, paper, 7) +
      box(-70, 148, 140, 24, 7, deep) +
      times(5, (i) => pen(`M${-18 + i * 9} -386V159`, white, 2.6)),
    0.96,
    29,
  )
  const note = (x: number, y: number, k: number, a: number) =>
    group(
      x,
      y,
      oval(-21, 0, 34, 24, mint, deep, 3) +
        box(5, -118, 11, 124, 4, mint) +
        path('M6 -118Q53 -88 65 -52Q27 -81 6 -81Z', mint),
      k,
      a,
    )
  return (
    base('#142456', '#bb5697') +
    stars(86) +
    fade(0.12, path('M131 0H173L921 681H539ZM994 0H1057L715 658H396Z', '#fff9b9')) +
    dot(617, 348, 221, '#ec907e') +
    skyline(655, '#273457') +
    desk(648, ink) +
    group(
      952,
      474,
      box(-100, -142, 200, 295, 18, '#364671', ink, 7) +
        dot(0, -59, 57, ink, coral, 7) +
        dot(0, 68, 67, ink, yellow, 8) +
        dot(0, -59, 20, teal) +
        dot(0, 68, 29, '#858ec1'),
      1,
      -3,
    ) +
    guitar +
    note(284, 319, 0.82, -18) +
    note(797, 363, 0.6, 12) +
    note(1021, 217, 1.15, 18) +
    spark(461, 175) +
    spark(678, 554)
  )
}
Object.assign(dailyScenes, { heat, roadWorks, musicHall })
