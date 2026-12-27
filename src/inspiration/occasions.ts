// Original full-bleed Chinese calendar and lifestyle illustrations.
import {
  ink,
  paper,
  yellow,
  coral,
  blue,
  mint,
  teal,
  base,
  box,
  dot,
  oval,
  pen,
  path,
  group,
  fade,
  times,
  shine,
  grid,
  leaf,
  books,
  pencil,
  skyline,
  desk,
  pine,
  hills,
  lantern,
  cloud,
  waves,
  roof,
} from './paint.ts'

const petal = (x: number, y: number, k: number, c = coral) =>
  group(
    x,
    y,
    times(5, (i) => group(0, 0, oval(0, -23, 17, 26, c), 1, 72 * i)) +
      dot(0, 0, 12, yellow) +
      dot(0, 0, 6, '#f89535'),
    k,
  )
const bean = (x: number, y: number, angle: number, s = 1, c = '#a43630') =>
  group(x, y, oval(0, 0, 32, 21, c, '#7e2d37', 3) + pen('M-18 -6Q-7 -15 4 -10', '#ffd897', 5), s, angle)
function porridge() {
  const grains = times(70, (i) => {
    const angle = i * 2.4,
      r = Math.sqrt(i / 70)
    const x = 596 + 239 * r * Math.cos(angle),
      y = 340 + 61 * r * Math.sin(angle)
    return group(
      x,
      y,
      oval(0, 0, 13 + (i % 8), 8, ['#ffcc8b', '#ffebab', '#f2a44b', '#fee3b2', '#f99d71'][i % 5]),
      1,
      29 * i,
    )
  })
  return (
    base('#9e243b', '#fa8057') +
    fade(0.23, grid('#ffa96c')) +
    dot(599, 306, 253, '#ffd681') +
    fade(0.58, cloud(218, 253, 0.82) + cloud(982, 183, 0.78)) +
    lantern(122, 96, 0.78) +
    lantern(1065, 53, 1.23) +
    desk(421, '#f3b479') +
    path('M0 486L590 442L1200 573V720H0Z', '#eb6045') +
    fade(
      0.35,
      times(6, (i) => pen('M-10 ' + (532 + i * 26) + 'L1204 ' + (666 + i * 26), yellow, 3)),
    ) +
    oval(586, 575, 371, 79, '#ab3236') +
    oval(590, 559, 361, 77, paper) +
    oval(590, 555, 317, 62, '#dbdfd9') +
    box(470, 517, 254, 55, 21, '#b8dce4', ink, 5) +
    oval(596, 557, 126, 22, '#8aa8c5') +
    path('M311 337H882Q866 550 596 550Q339 550 311 337Z', 'url(#white)', ink, 6) +
    path('M345 434Q570 527 846 432L828 457Q569 544 370 460Z', '#416faa') +
    times(7, (i) => petal(377 + i * 73, 425 + 42 * Math.sin((i * Math.PI) / 6), 0.29, '#3864a1')) +
    oval(596, 338, 285, 86, paper, ink, 5) +
    oval(596, 341, 263, 73, '#d67353') +
    path('M677 330L908 80Q937 55 954 88Q972 107 937 125L738 341Z', '#ae542d', ink, 5) +
    pen('M728 288L923 96', '#ffb064', 10) +
    grains +
    bean(476, 341, -14, 1.2) +
    bean(689, 366, 19, 1.1) +
    bean(758, 317, -33, 0.91) +
    bean(624, 319, 5, 0.73) +
    bean(572, 369, 44, 0.58) +
    bean(400, 326, 13, 0.54) +
    pen(
      'M511 263C562 213 445 186 514 130M606 245C675 171 561 171 631 73M691 251Q715 220 687 193T698 131',
      paper,
      12,
    ) +
    bean(936, 523, -46, 1.1) +
    bean(990, 566, 15, 0.97) +
    bean(247, 620, 15, 1.16) +
    pen('M102 686Q129 512 304 454M169 529Q169 483 122 450', '#732039', 12) +
    petal(160, 510, 0.95, paper) +
    petal(96, 473, 0.56, '#ffd3bb') +
    petal(275, 468, 0.7, paper) +
    shine(261, 327, 26) +
    shine(1012, 344, 19, yellow)
  )
}
const swallow = (x: number, y: number, k: number, r: number) =>
  group(
    x,
    y,
    path(
      'M0 0Q-50 -47 -133 -37Q-45 -8 -7 35L9 79L12 36L42 69L23 23Q42 -8 116 -53Q61 -53 17 -9Q8 -22 0 0Z',
      ink,
    ) + path('M1 0L14 -3L-1 -15Z', coral),
    k,
    r,
  )
function dragon() {
  const kite = (n: number) =>
    group(
      0,
      0,
      dot(0, 0, 48, '#e74b36', '#ab252a', 6) +
        dot(0, 0, 35, yellow) +
        path('M-41 -14Q0 37 41 -14Q34 32 0 37Q-39 26 -41 -14Z', teal) +
        dot(0, -7, 11, coral) +
        path('M-30 29L-61 69L-62 48L-90 60L-47 15M30 29L61 69L62 48L90 60L47 15', n % 2 ? yellow : coral),
      1,
      0,
    )
  const head =
    pen('M-50 -32L-81 -125L-53 -119L-33 -78M50 -32L81 -125L53 -119L33 -78', '#ae3b27', 19) +
    pen('M-50 -32L-81 -125L-53 -119L-33 -78M50 -32L81 -125L53 -119L33 -78', yellow, 10) +
    path(
      'M0 -81L-112 -98L-91 -41L-147 -65L-114 17L-153 14Q-136 80 -44 94L0 146L44 94Q136 80 153 14L114 17L147 -65L91 -41L112 -98Z',
      '#ed4e38',
      '#a82f23',
      6,
    ) +
    path('M0 -75L40 -23L0 40L-40 -23Z', yellow) +
    dot(0, -23, 17, teal) +
    times(2, (i) =>
      group(
        i ? 62 : -62,
        -7,
        dot(0, 0, 45, paper, ink, 6) + dot(i ? -6 : 6, 4, 26, ink) + dot(0, -4, 10, paper),
      ),
    ) +
    box(-84, 28, 168, 69, 34, teal, ink, 5) +
    dot(-29, 52, 12, ink) +
    dot(29, 52, 12, ink) +
    pen('M-58 66C-205 -26 -152 192 -234 110M58 66C205 -26 152 192 234 110', yellow, 8) +
    path('M-57 94H57L36 112L-28 120Z', ink) +
    pen('M-29 89L-23 105M29 89L23 105', paper, 10)
  return (
    base('#50bace', '#ffedbb') +
    dot(942, 171, 104, '#fff9cc') +
    cloud(144, 189, 0.94) +
    cloud(1060, 362, 0.99) +
    cloud(319, 87, 0.52) +
    group(0, 207, hills('#8bc4af', '#66b697')) +
    path('M0 614Q210 540 490 650Q855 430 1200 572V720H0Z', '#549e7e') +
    path('M0 638Q244 578 652 698Q828 641 1200 600V720H0Z', '#a8cc59') +
    pen('M828 191Q556 667 211 743', paper, 4) +
    pen('M827 181Q293 3 204 432L160 518M203 417Q72 460 69 571', coral, 9) +
    times(8, (i) =>
      group(
        [219, 261, 311, 376, 455, 549, 643, 737][i],
        [430, 351, 287, 233, 189, 166, 151, 157][i],
        kite(i),
        0.47 + i * 0.056,
        [22, 37, 48, 54, 62, 78, 92, 104][i],
      ),
    ) +
    group(870, 201, head, 0.97, -17) +
    swallow(463, 432, 0.44, 9) +
    swallow(379, 461, 0.28, -6) +
    times(12, (i) => petal(i * 109, 643 + ((i * 97) % 80), 0.3 + (i % 4) * 0.075, i % 2 ? coral : paper))
  )
}
const windmill = (x: number, y: number, s: number, r: number) =>
  group(
    x,
    y,
    path('M-5 -156H5L12 1H-12Z', paper, ink, 3) +
      times(3, (i) =>
        group(0, -156, path('M0 5L-15 -21L1 -126L10 -124L9 0Z', paper, ink, 3), 1, 120 * i + r),
      ) +
      dot(0, -156, 14, yellow, ink, 3),
    s,
  )
function earth() {
  return (
    base('#b6e9fa', '#e8ffd2') +
    dot(310, 208, 118, 'url(#gold)') +
    cloud(170, 255, 1) +
    cloud(990, 219, 0.85) +
    cloud(670, 104, 0.63) +
    fade(0.48, skyline(563, '#66b7bd')) +
    path('M0 576Q185 433 516 604Q946 381 1200 571V720H0Z', '#60bab0') +
    path('M0 618Q345 503 738 616Q1054 490 1200 586V720H0Z', '#237374') +
    windmill(948, 549, 1.27, 22) +
    windmill(1085, 527, 0.73, -11) +
    oval(613, 624, 365, 51, '#1e615f') +
    dot(577, 377, 252, 'url(#violet)', ink, 8) +
    path(
      'M345 279Q370 168 535 130L566 178L521 191L539 229L463 236L442 304L387 322L370 364L347 342Z',
      '#95d76c',
    ) +
    path('M389 355L478 376L539 448L506 492L466 509L461 559L441 549L425 460L387 434L367 384Z', '#89de8d') +
    path(
      'M660 160L728 184L783 237L809 299L732 335L694 307L664 339L650 303L595 283L625 235L614 189Z',
      '#50c98d',
    ) +
    path('M602 339L690 371L763 366L721 425L706 468L667 512L620 470L623 433L562 405Z', '#a0dc6d') +
    path('M722 532L754 498L783 505L744 560Z', mint) +
    pen('M418 238Q459 171 551 158M538 597Q623 620 709 561', '#ffffff80', 12) +
    pen('M557 137C556 89 546 69 560 48', '#156e56', 10) +
    leaf(556, 106, -59, 0.85, '#33996d') +
    leaf(554, 128, 56, 1.01, '#66c554') +
    pine(230, 626, 1.12, '#193f51') +
    pine(295, 661, 0.7, teal) +
    pine(916, 623, 0.63, '#1f525c') +
    leaf(119, 719, -28, 1.29, '#8cca53') +
    leaf(132, 732, 33, 1.3, teal) +
    leaf(1111, 732, -40, 1.48, '#52bd7b') +
    leaf(1111, 721, 26, 1.53, '#9bd95f') +
    shine(871, 254, 25) +
    shine(291, 342, 29) +
    swallow(918, 81, 0.33, 6)
  )
}

const fish = (x: number, y: number, s: number, r: number, c: string) =>
  group(
    x,
    y,
    path('M-65 0Q-14 -61 52 -8L92 -33L83 1L91 32L52 9Q-14 60 -65 0Z', c, ink, 4) +
      dot(-33, -7, 7, ink) +
      pen('M-16 -23Q-3 1 -16 22', paper, 6) +
      pen('M16 -22Q27 -1 16 20', paper, 6),
    s,
    r,
  )
function water() {
  const drop = 'M596 47C546 172 361 289 361 429C361 711 832 711 832 429C832 290 654 187 596 47Z'
  return (
    base('#bceef6', '#f1f8d6') +
    cloud(172, 172, 0.92) +
    cloud(1010, 104, 0.69) +
    dot(895, 241, 97, '#ffdb86') +
    fade(0.32, skyline(532, '#368cb5')) +
    path('M0 392Q133 362 301 456T624 465T996 442L1200 403V720H0Z', '#42bec6') +
    path('M0 473Q146 418 291 512T630 561T992 495L1200 470V720H0Z', '#1a95b6') +
    waves(35, 537, '#95e6ef') +
    oval(597, 625, 442, 59, 'none', '#9df2ec', 5) +
    oval(597, 622, 304, 45, '#1364a2') +
    '<defs><clipPath id="drop">' +
    path(drop, 'black') +
    '</clipPath></defs>' +
    path(drop, '#c6fdff', ink, 9) +
    '<g clip-path="url(#drop)">' +
    path('M320 341Q548 240 743 363T874 354V703H318Z', 'url(#cool)') +
    path('M314 407Q453 312 603 396T895 386V667H320Z', 'url(#violet)') +
    path('M291 550Q470 433 584 539T967 499V720H311Z', '#144c9c') +
    '</g>' +
    path(drop, 'none', ink, 7) +
    fish(545, 417, 1.18, -9, 'url(#gold)') +
    fish(686, 493, 0.73, 12, coral) +
    fish(510, 525, 0.53, -14, paper) +
    times(5, (i) => dot(460 + i * 47, 294 + ((i * 77) % 167), 6 + i, 'none', paper, 4)) +
    pen('M406 435Q393 370 485 270M696 554Q778 518 785 433', paper, 13) +
    times(6, (i) =>
      dot(
        i < 3 ? 239 + i * 23 : 986 - (i - 3) * 38,
        292 + ((i * 97) % 234),
        9 + 5 * (i % 3),
        '#9ee7ef',
        paper,
        5,
      ),
    ) +
    leaf(73, 727, 18, 1.08, '#004f79') +
    leaf(164, 735, -47, 1.6, '#055c76') +
    leaf(1004, 762, 57, 1.76, teal) +
    leaf(1140, 740, -15, 1.16, '#014868') +
    shine(418, 199, 22) +
    shine(796, 306, 35) +
    shine(352, 524, 15) +
    shine(1123, 309, 16)
  )
}
const confetti = (n: number) =>
  times(n, (i) =>
    group(
      55 + ((i * 287) % 1112),
      40 + ((i * i * 46) % 411),
      i % 2
        ? box(-6, -16, 13, 30, 2, [coral, blue, yellow, mint, paper][i % 5])
        : dot(0, 0, 6 + (i % 5), [yellow, teal, coral, paper][i % 4]),
      0.67 + (i % 4) * 0.14,
      i * 132,
    ),
  )
function campus() {
  const cap =
    path('M-110 -14H111V87Q0 147 -111 87Z', '#223766', ink, 6) +
    path('M12 10H108V84Q79 109 11 112Z', '#365586') +
    path('M-201 -18L2 -104L200 -18L2 60Z', '#324883', ink, 8) +
    path('M-178 -18L3 -93L94 -55L-74 21Z', '#4866a7') +
    pen('M0 -15L144 10L155 93', yellow, 7) +
    dot(0, -15, 12, yellow) +
    dot(155, 92, 11, 'url(#gold)') +
    path('M155 99Q190 115 181 173L141 170Q134 131 155 99Z', 'url(#gold)') +
    pen('M156 118L157 168', '#ee7739', 5)
  return (
    base('#5cbff5', '#fff4bd') +
    dot(956, 138, 88, '#ffe981') +
    cloud(132, 231, 0.94) +
    cloud(893, 196, 1.1) +
    cloud(565, 380, 0.75) +
    box(0, 488, 1200, 235, 2, '#80bd82') +
    box(187, 455, 826, 189, 0, '#da8653') +
    box(171, 438, 864, 26, 3, '#fffada') +
    times(19, (i) => box(220 + 41 * i, 483, 24, 40, 1, ink) + box(220 + 41 * i, 547, 24, 42, 1, '#4c6694')) +
    box(414, 399, 372, 239, 0, '#ecaa62') +
    path('M375 422L601 307L825 422Z', '#fbe6ac', paper, 14) +
    dot(601, 383, 36, paper, ink, 4) +
    pen('M601 365V384L617 392', ink, 7) +
    box(531, 462, 143, 172, 9, '#293761') +
    times(6, (i) => box(428 + i * 64, 429, 22, 203, 5, paper)) +
    times(5, (i) => pine(80 + 160 * i + (i >= 2 ? 400 : 0), 651, 1 + (i % 3) * 0.16, '#256b69')) +
    path('M0 651L1200 617V720H0Z', '#50aa78') +
    path('M529 627H683L835 720H334Z', '#f4d792') +
    confetti(55) +
    group(574, 166, cap, 1.09, -11) +
    group(934, 329, cap, 0.67, 23) +
    group(234, 305, cap, 0.73, -31) +
    group(230, 91, cap, 0.36, 31) +
    books(244, 648, 0.86) +
    group(
      868,
      598,
      box(-149, -36, 287, 75, 33, paper, ink, 5) +
        oval(117, 1, 28, 36, '#dfb984', ink, 5) +
        pen('M122 21Q95 -6 129 -10', paper, 6) +
        box(-48, -37, 60, 77, 3, coral) +
        path('M-46 32L-61 85L-31 73L-11 98L-2 38', coral),
      0.93,
      -15,
    )
  )
}
function parent() {
  const family =
    path('M-66 -36L-40 -134H30L64 -26L49 76L39 209H5L-9 85L-34 207H-72L-74 159L-52 41Z', '#183455') +
    path('M-55 -126Q-57 -153 -20 -161H15Q47 -150 52 -117L71 34H-64Z', '#213f62') +
    dot(-4, -192, 42, ink) +
    path('M-30 -176H23V-133H-32Z', ink) +
    pen('M-51 -99L-93 -164L-67 -223M44 -99L92 -156L59 -220', ink, 27) +
    pen('M-15 -225Q-65 -232 -62 -177L-39 -130M22 -225Q66 -233 61 -184L48 -127', '#254268', 24) +
    path('M-32 -307Q0 -333 31 -309L53 -226Q-3 -207 -53 -226Z', coral) +
    pen('M-25 -298L-73 -310L-130 -353M29 -296L94 -312L137 -361', coral, 17) +
    dot(-133, -356, 10, ink) +
    dot(139, -363, 10, ink) +
    dot(-2, -340, 34, ink) +
    dot(27, -360, 14, ink) +
    path('M-31 -339Q-6 -362 31 -340V-324H-31Z', '#263963') +
    pen('M-17 -316Q30 -297 38 -317Q74 -358 123 -328', yellow, 10) +
    path('M-66 -93Q-17 -151 32 -99L51 8L-69 8Z', '#9c4c44', ink, 6) +
    box(-54, -72, 84, 66, 15, '#db7944') +
    pen('M-35 -57H12', yellow, 5)
  return (
    base('#67488c', '#f9b362') +
    starsInSky() +
    dot(610, 312, 234, '#ffc968') +
    dot(610, 312, 187, '#fff2ab') +
    fade(0.42, cloud(228, 298, 1.46, '#ffc092') + cloud(999, 286, 1.18, '#ffe5ae')) +
    box(0, 367, 1200, 368, 0, '#976f9c') +
    path('M413 369H808L958 735H230Z', '#f0a277') +
    waves(56, 373, '#ffd391') +
    waves(157, 460, '#c58189') +
    path('M0 335L216 399H0M1200 306L978 382H1200', '#55477d') +
    group(
      177,
      373,
      path('M-43 0L-31 14H51L65 0Z', ink) +
        path('M-24 0L-6 -159H22L42 0Z', paper) +
        path('M-11 -112H28L31 -80H-16Z', coral) +
        box(-18, -160, 53, 31, 3, yellow, ink, 5) +
        path('M-29 -163L6 -197L42 -163Z', ink),
    ) +
    swallow(839, 131, 0.39, -12) +
    swallow(928, 94, 0.28, 3) +
    swallow(412, 180, 0.31, 2) +
    path('M0 559L191 622L495 574L706 566L1200 670V720H0Z', '#42345a') +
    group(622, 458, family, 0.86) +
    path('M0 670L215 595L346 639L499 589L688 605L888 622L1015 526L1200 600V720H0Z', ink) +
    times(11, (i) =>
      leaf(i * 38 - 20, 658 + ((i * 47) % 89), ((i * 33) % 99) - 41, 0.6 + (i % 4) * 0.19, '#382d50'),
    ) +
    times(8, (i) =>
      leaf(1041 + i * 29, 597 + ((i * 47) % 89), ((i * 33) % 99) - 41, 0.6 + (i % 4) * 0.16, ink),
    )
  )
}
const starsInSky = () =>
  times(32, (i) => dot((77 * i) % 1200, 21 + ((i * i * 213) % 335), 1 + (i % 3), '#ffeecc'))

const mum = (x: number, y: number, size: number, c: string) =>
  group(
    x,
    y,
    times(17, (i) => group(0, 0, oval(0, -51, 10, 47, c, '#c2521c', 2), 1, (i * 360) / 17)) +
      times(11, (i) => group(0, 0, oval(0, -32, 10, 28, 'url(#gold)', '#e55d14', 1), 1, (i * 360) / 11)) +
      dot(0, 0, 23, '#ff9036') +
      times(8, (i) => group(0, 0, dot(0, -13, 4, yellow), 1, i * 45)),
    size,
  )
function autumn() {
  return (
    base('#ffe8b4', '#fcb676') +
    dot(790, 200, 120, 'url(#sun)') +
    cloud(986, 226, 0.78) +
    cloud(642, 244, 0.71) +
    cloud(162, 143, 1.15) +
    hills('#dd9269', '#c47451') +
    path('M0 370Q208 501 413 410Q734 210 1200 394V720H0Z', '#8a5045') +
    path('M0 450Q348 559 636 401Q883 283 1200 501V720H0Z', '#523949') +
    roof(446, 276, 1.01, '#733444') +
    roof(447, 205, 0.74, '#a34a3c') +
    roof(447, 158, 0.55, '#993e30') +
    pen('M447 107V72', ink, 7) +
    dot(447, 81, 11, '#be4333') +
    path('M0 438Q279 298 488 401Q684 501 946 436L1200 488V720H0Z', '#d16b39') +
    path('M391 382L460 380C260 487 1121 423 756 623L651 720H312C1134 463 122 516 391 382Z', '#ffca78') +
    path('M0 504Q262 372 548 531L253 695L0 697M1200 489Q1008 461 842 595L710 721H1200Z', '#5e4642') +
    times(6, (i) =>
      pine(50 + i * 38, 503 - (i % 4) * 22, 1 + (i % 3) * 0.22, i % 2 ? '#642e30' : '#993e30'),
    ) +
    swallow(659, 97, 0.32, 5) +
    swallow(718, 111, 0.25, -3) +
    swallow(562, 83, 0.2, 10) +
    times(10, (i) =>
      leaf(
        24 + i * 27 + (i > 5 ? 879 : 0),
        704 - ((i * 7) % 38),
        i % 2 ? -32 : 34,
        1.22 + (i % 3) * 0.23,
        '#3b6147',
      ),
    ) +
    mum(103, 567, 1.06, '#ffae28') +
    mum(267, 621, 0.73, '#ffe370') +
    mum(162, 692, 0.77, coral) +
    mum(1030, 497, 0.68, paper) +
    mum(1127, 619, 1.21, '#ffcb49') +
    mum(931, 641, 0.86, '#ff913d')
  )
}
function rains() {
  const willow = (x: number, y: number, r: number, k = 1) =>
    group(
      x,
      y,
      pen('M0 0Q4 162 -12 265', '#1c8976', 4) +
        times(7, (i) =>
          group(
            3 - i * i * 0.27,
            34 * i,
            path('M0 0Q49 7 35 72Q28 33 0 0Z', i % 2 ? '#439a71' : '#8aba63'),
            0.94,
            i % 2 ? -9 : 53,
          ),
        ),
      k,
      r,
    )
  const house = (x: number, y: number, k: number) =>
    group(
      x,
      y,
      box(-123, -68, 245, 159, 0, paper) +
        box(-84, -22, 38, 35, 0, '#325356') +
        box(-16, -40, 46, 116, 0, '#2f5757') +
        box(54, -17, 33, 37, 0, '#325356') +
        path('M-163 -66L-103 -114H106L170 -65Q0 -87 -163 -66Z', '#194855') +
        pen('M-164 -73Q-131 -55 -103 -65H107Q142 -54 162 -68', '#2d5a65', 6),
      k,
    )
  const umbrella =
    pen('M0 -149V155Q-6 201 -50 185Q-75 166 -65 142', ink, 11) +
    path(
      'M-254 37C-178 -182 159 -185 254 37Q177 -1 129 31Q73 -1 0 31Q-84 -3 -125 31Q-172 -3 -254 37Z',
      'url(#sun)',
      ink,
      5,
    ) +
    pen('M-125 31Q-111 -51 -5 -125Q95 -80 129 31M0 31V-125', '#a83626', 5) +
    petal(-73, -22, 0.5, paper) +
    petal(-126, -45, 0.2, paper) +
    petal(135, -28, 0.24, yellow)
  return (
    base('#cedfde', '#f2f0c8') +
    dot(428, 174, 129, '#fff8d9') +
    fade(0.5, hills('#a5c5bb', '#7fa698')) +
    house(145, 316, 0.79) +
    house(314, 367, 0.66) +
    house(497, 356, 0.86) +
    house(640, 350, 0.59) +
    house(1049, 328, 1.21) +
    box(0, 406, 1200, 314, 0, '#77b4ad') +
    waves(57, 415, '#bae6d5') +
    path('M-20 418Q193 220 420 417V449H310Q263 292 69 450H-20Z', '#466566') +
    pen('M-20 415Q191 199 423 413', paper, 7) +
    oval(305, 601, 114, 14, 'none', paper, 4) +
    oval(472, 522, 69, 11, 'none', paper, 3) +
    oval(978, 544, 133, 19, 'none', paper, 4) +
    path('M0 634Q271 579 560 636T1200 615V720H0Z', '#345959') +
    times(86, (i) =>
      pen('M' + ((i * 113) % 1213) + ' ' + ((i * i * 349) % 694) + 'l-10 29', '#ffffff88', 3),
    ) +
    pen('M-100 -15Q129 64 548 -30', '#33665e', 31) +
    times(7, (i) => willow(30 + i * 72, 10 - i * 4, -5 + 2 * i, 0.65 + ((i * 7) % 4) * 0.2)) +
    swallow(588, 175, 0.54, -9) +
    swallow(471, 213, 0.33, 11) +
    group(783, 419, umbrella, 1.23, 13) +
    leaf(50, 718, 33, 1.33, '#216f61') +
    leaf(87, 727, -34, 1.07, '#16443f') +
    times(7, (i) => petal(60 + i * 155, 698 - ((i * 79) % 62), 0.26 + (i % 3) * 0.08, '#ffc99f'))
  )
}
function bouquet() {
  const rose = (x: number, y: number, r: number, c: string, s: number) =>
    group(
      x,
      y,
      times(7, (i) => group(0, 0, oval(0, -44, 42, 51, c, '#ac4255', 3), 1, (360 / 7) * i)) +
        dot(0, 0, 58, c, '#b9434e', 4) +
        pen(
          'M35 -39Q-27 -55 -37 5Q-34 48 13 42Q54 23 34 -9Q15 -35 -6 -15Q-20 -8 -9 5Q-2 14 10 7',
          '#a8374f',
          6,
        ),
      s,
      r,
    )
  const note =
    box(-255, -121, 510, 282, 13, '#ffc593', ink, 4) +
    path('M-251 -99L-40 -258Q0 -280 42 -253L257 -99L12 88Z', '#f0a178', ink, 4) +
    group(
      -7,
      -99,
      box(-210, -121, 418, 214, 9, paper, ink, 4) + pen('M-145 -52H51M-145 -18H139M-145 17H26', '#ce9c92', 7),
      1,
      8,
    ) +
    path('M-255 -111L0 56L255 -111V150H-255Z', '#ffe3a5', ink, 4) +
    path('M-253 144L-36 -8Q0 -29 38 -5L254 144Q259 163 232 164H-232Q-256 163 -253 144Z', paper, ink, 4) +
    path('M0 92C-110 38 -40 -31 0 20C46 -31 112 38 0 92Z', coral)
  return (
    base('#ffcec6', '#fff3df') +
    dot(624, 324, 286, '#fff4d8') +
    times(18, (i) =>
      group(599, 380, leaf(0, -214, 0, 1 + (i % 4) * 0.16, i % 2 ? '#327a68' : '#66a473'), 1, i * 20),
    ) +
    rose(377, 229, -16, '#ff7660', 1.12) +
    rose(824, 233, 36, '#ffacb0', 1.24) +
    mum(573, 117, 0.87, '#ffb049') +
    petal(217, 384, 1.5, paper) +
    petal(986, 345, 1.71, paper) +
    petal(712, 127, 1.18, '#ed6673') +
    group(613, 432, note, 1.12, -8) +
    rose(320, 570, 37, '#fa8992', 0.98) +
    petal(896, 526, 1.12, '#ffb758') +
    rose(955, 615, 7, '#fb654d', 0.74) +
    times(13, (i) =>
      group(
        i % 2 ? 942 + ((i * 23) % 242) : 38 + ((37 * i) % 222),
        45 + ((i * i * 39) % 640),
        oval(0, 0, 11, 21, i % 2 ? coral : '#f48198'),
        1,
        i * 39,
      ),
    ) +
    shine(137, 353, 27) +
    shine(980, 178, 28) +
    shine(713, 608, 23, yellow)
  )
}
function workshop() {
  const gear =
    times(12, (i) => group(0, 0, box(-20, -150, 40, 36, 3, ink), 1, 30 * i)) +
    dot(0, 0, 126, ink) +
    dot(0, 0, 99, '#578397') +
    dot(0, 0, 65, ink) +
    dot(0, 0, 42, '#eaf0dc')
  const crane =
    box(-15, -405, 30, 407, 1, yellow, ink, 5) +
    times(8, (i) => pen('M-12 ' + (-384 + i * 44) + 'l25 22l-25 22', ink, 4)) +
    pen('M-251 -336L0 -467L189 -337', ink, 6) +
    box(-274, -349, 488, 31, 0, yellow, ink, 5) +
    box(-35, -371, 89, 75, 2, '#f59129', ink, 5) +
    box(9, -361, 34, 45, 3, ink) +
    pen('M-224 -318V-180Q-173 -178 -195 -123Q-211 -100 -239 -124', ink, 9)
  return (
    base('#4885b9', '#e8ffff') +
    grid() +
    dot(166, 123, 69, '#fff2ad') +
    cloud(337, 222, 0.88) +
    fade(0.63, skyline(443, '#456b8a')) +
    group(919, 460, crane, 0.93) +
    group(219, 391, gear, 1.11, -16) +
    group(389, 269, gear, 0.62, 11) +
    desk(444, '#f88f55') +
    group(
      720,
      556,
      box(-305, -109, 638, 230, 8, '#eae4c3', ink, 6) +
        box(-291, -93, 609, 197, 6, '#649dc7') +
        pen('M-238 -60H-88V74H97V-66H281V71H148M143 -72V-6H272M-28 -56H46V28H-27Z', paper, 5),
      1,
      -9,
    ) +
    oval(501, 561, 354, 68, '#18345135') +
    path('M211 499Q211 203 464 175Q715 167 741 470L848 511Q797 565 604 564L244 540Z', 'url(#gold)', ink, 8) +
    path('M459 175Q647 208 657 489L534 494Q562 324 459 175Z', '#ffa729') +
    path('M225 476Q501 515 742 457L843 503Q633 563 229 524Z', '#ef842e', ink, 6) +
    path('M265 429Q289 244 433 222Q349 252 336 440Z', paper) +
    box(378, 411, 103, 42, 5, '#fd8132') +
    times(4, (i) => box(392 + i * 22, 420, 9, 24, 4, ink)) +
    pencil(942, 571, 74, 0.94) +
    confetti(9)
  )
}
export const occasions = { porridge, dragon, earth, water, campus, parent, autumn, rains, bouquet, workshop }
