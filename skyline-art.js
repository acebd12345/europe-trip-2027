// Hand-drawn panoramic city strips. Coordinates use a common 100 unit horizon.
function panorama(key, n) {
  const seq = (m, f) => Array.from({ length: m }, (_, i) => f(i)).join('');
  const W = n * 100, P = d => '<path d="' + d + '"/>', G = (x, y, s, a) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + a + '</g>', C = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>', ink = (a, o = 1) => '<g fill="currentColor" stroke="none" opacity="' + o + '">' + a + '</g>', wash = (d, o = .18) => ink(P(d), o), thin = a => '<g stroke-width="1" fill="none">' + a + '</g>', steps = (m, x, y, dx, d) => seq(m, i => G(x + i * dx, y, 1, P(d))), vents = (m, x, y, dx, h) => thin(steps(m, x, y, dx, 'M0 0v' + h)), arches = (m, x, y, dx, h) => steps(m, x, y, dx, 'M0 0v-' + h + 'a' + dx / 2 + ' ' + dx / 2 + ' 0 0 1 ' + dx + ' 0v' + h), spire = P('M-8 0V-38L-10 -40H10L8 -38V0ZM-9 -41L-6 -47L0 -70L6 -47L9 -41ZM0 -70V-76M-6 -47H6M-8 -32H8M-8 -12H8') + wash('M0 -70L6 -47L9 -41H0ZM3 -40H8V0H3Z', .35) + vents(4, -5, -29, 3.4, 14) + vents(4, -5, -9, 3.4, 8);
  const london = P('M-10 0V-56H10V0ZM-12 -55H12L8 -62H-8ZM-7 -62V-70L-9 -72H9L7 -70V-62ZM-7 -72L-3 -81L0 -93L3 -81L7 -72ZM0 -93V-98M-11 -34H11M-11 -31H11M-11 -16H11') + wash('M5 -56H10V0H5ZM0 -93L7 -72H0ZM-11 -56L-8 -62H8L11 -56Z', .32) + vents(5, -5, -69, 2.5, 6) + vents(6, -7.5, -29, 3, 11) + vents(6, -7.5, -14, 3, 14) + C(0, -45, 8.6) + thin(seq(12, i => '<path transform="rotate(' + i * 30 + ' 0 -45)" d="M0 -53v2"/>')) + P('M-4 -48L0 -45L4 -50');
  const eye = thin(C(0, -39, 35) + C(0, -39, 32) + seq(24, i => '<g transform="rotate(' + i * 15 + ' 0 -39)">' + P('M-1 -39L0 -71') + C(0, -75, 2.1) + '</g>')) + P('M-15 0L0 -39L14 0H10L0 -33L-10 0Z') + C(0, -39, 3.3);
  const palace = P('M0 0V-25H94V0ZM0 -20H94M0 -8H94') + thin(arches(15, 2, -10, 6, 5)) + vents(21, 2, -6, 4.4, 6) + steps(8, 3, -21, 12, 'M-2 21V-6L0 -12L2 -6V21Z');
  const bt = P('M-12 0V-40H12V0H6V-9Q0 -21 -6 -9V0ZM-10 -40L0 -56L10 -40ZM0 -56V-64L9 -61H0M-11 -36H11M-11 -25H11M-11 -22H11') + wash('M0 -56L11 -40H0ZM6 -39H12V0H6Z', .3) + thin(arches(3, -6, -27, 4, 5)) + [-10, 10].map(x => G(x, -20, 1, P('M-3 0V-22L0 -31L3 -22V0ZM-3 -21H3M0 -17V-5'))).join('');
  const bridge = P('M-77 -4H77V0H-77ZM-33 -38H33V-32H-33Z') + thin(vents(19, -27, -38, 3, 6) + [-1, 1].map(a => '<g transform="scale(' + a + ' 1)">' + P('M32 -39Q43 -10 78 -6M32 -36Q43 -7 78 -4') + seq(8, i => P('M' + (44 + i * 4) + ' -4v-' + (2 + 15 * (1 - i / 8) ** 2))) + '</g>').join('')) + G(-33, 0, 1, bt) + G(33, 0, 1, bt);
  const cupola = P('M-22 0V-21H22V0ZM-16 -21V-35H16V-21ZM-18 -35Q-17 -55 -3 -58V-64H3V-58Q17 -55 18 -35ZM0 -64V-71M-3 -68H3') + wash('M0 -58Q12 -55 12 -35H18Q17 -55 0 -58Z', .4) + thin(P('M-8 -35Q-8 -53 0 -58Q8 -53 8 -35M0 -58V-35') + arches(6, -15, -21, 5, 9) + arches(6, -21, 0, 7, 13));
  const basilica = seq(7, i => { let j = [0, 6, 1, 5, 2, 4, 3][i]; return G((j - 3) * 12, 0, 1 - Math.abs(j - 3) * .12, P('M-9 0Q-7 -58 0 -84Q7 -58 9 0ZM0 -84V-96M-4 -91H4M-5 -59H5M-6 -42H6') + C(0, -84, 2.5) + wash('M0 -84Q7 -58 9 0H2Z', .25) + vents(3, -3, -56, 3, 11) + vents(3, -3, -38, 3, 14) + vents(2, -1, -72, 2, 10)); }) + P('M-36 0L-24 -31L-15 -22L0 -51L15 -22L24 -31L36 0Z') + C(0, -26, 6) + thin(arches(3, -15, 0, 10, 10) + P('M-28 0L0 -44L28 0M0 -32V-20M-6 -26H6'));
  const eiffel = P('M-42 0Q-9 -27 -2 -84H2Q9 -27 42 0H26Q0 -32 -26 0ZM0 -84V-98M-5 -83H5V-79H-5ZM-17 -45H17V-41H-17ZM-29 -23H29V-18H-29Z') + thin(P('M-9 -46L7 -54L-4 -62L3 -68L-2 -75M9 -46L-7 -54L4 -62L-3 -68L2 -75M-20 -23L14 -41M20 -23L-14 -41M-34 -2L-23 -17L-17 -14M34 -2L23 -17L17 -14')) + vents(16, -26, -23, 3.5, 5);
  const arc = P('M-28 0V-47H28V0H13V-20A13 13 0 0 0 -13 -20V0ZM-30 -44H30M-29 -36H29M-28 -32H28M-28 -6H-13M13 -6H28') + vents(13, -24, -42, 4, 5) + [-20, 20].map(x => G(x, -22, 1, C(0, 0, 4) + P('M-4 14L0 4L4 14Z'))).join('');
  const peaks = P('M-148 0L-95 -53L-77 -41L-51 -69L-32 -51L9 -89L52 -48L77 -72L118 -29L140 0Z') + wash('M-148 0L-95 -53L-114 -15L-51 -69L-73 -18L9 -89L-29 -9L77 -72L36 0Z') + thin(P('M-62 -56L-51 -62L-48 -56L-42 -60M-12 -69L0 -74L3 -69L10 -81L18 -72L23 -75L30 -68M61 -57L77 -66L85 -55'));
  const fort = P('M-91 0L-42 -21L21 -30L95 0ZM-57 -16V-37H-33V-49H-11V-60H12V-45H39V-36H60V-18ZM-55 -30H60M-33 -41H12M-12 -54H12') + vents(16, -50, -27, 6.8, 6) + vents(6, -28, -39, 6, 5) + G(38, -17, .65, bt);
  const cathedral = P('M-48 0V-30L-26 -60H25L48 -30V0ZM-48 -30H48M-27 -60L-5 -30M-14 -60L8 -30M0 -60L22 -30M14 -60L36 -30') + thin(arches(10, -45, 0, 9, 20)) + G(-24, 0, 1.27, spire) + G(32, 0, .85, spire);
  const town = P('M-38 0V-34L0 -56L38 -34V0Z') + G(-26, 0, 1.16, spire) + G(26, 0, 1.16, spire) + C(0, -30, 9) + thin(arches(3, -15, 0, 10, 11)) + [-38, -15, 15, 38].map(x => G(x, -34, .42, spire)).join('');
  const loco = P('M-43 -10L-26 -35Q-22 -40 -14 -40H43V-8H-43ZM-32 -20L-22 -34H-12V-20ZM-43 -14H43M-36 -3H47M-10 -40L3 -50L17 -40') + steps(5, -4, -34, 9, 'M0 0h5v12h-5Z') + C(-18, -6, 4) + C(28, -6, 4);
  const terminal = P('M-10 0L-7 -21H7L10 0M0 -72V-94') + seq(8, i => G(0, -21 - i * 7, 1, P('M-7 0L-10 -7H10L7 0Z') + vents(4, -5, -6, 3, 5)));
  // Layered façades, roof shadows, and the relief along each riverbank.
  const pair = (x, a) => G(x, 0, 1, a) + G(-x, 0, 1, a);
  const alpha = (o, a) => '<g opacity="' + o + '">' + a + '</g>';
  const shade = (x, y, w, h, o = .24) => wash('M' + x + ' ' + y + 'h' + w + 'v' + h + 'h-' + w + 'Z', o);
  const rails = (x, y, w, m) => thin(P('M' + x + ' ' + y + 'h' + w + 'v4h-' + w + 'Z') + vents(m, x + 1, y, (w - 2) / (m - 1), 4));
  const lightStone = (x, y, w, h) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="var(--paper)" stroke="none"/>';
  const blocks = (rows, cols, x, y, dx = 6, dy = 9) => ink(seq(rows, i => steps(cols, x, y + dy * i, dx, 'M0 0v-4h2v4Z')), .73);
  const hatch = (x, y, m) => thin(steps(m, x, y, 3, 'M0 0l4 -5'));
  const finial = P('M-3 0L0 -13L3 0ZM0 -13V-17') + C(0, -12, 1);
  const bn = london + shade(-9, -29, 4, 29) + shade(-10, -34, 20, 3, .55) + pair(10, G(0, -51, .52, finial)) + thin(P('M-6 -62L0 -72L6 -62M-6 -72L0 -76L6 -72M-9 -15H9M-9 -2H9')) + ink(C(0, -45, 1.4));
  const parliament = G(-72, 0, 1.2, palace) + G(-60, 0, .64, bt) + shade(-53, -20, 86, 6) + G(0, 0, 1, bn);
  const bus = ink(P('M-17 -3V-16Q-17 -19 -14 -19H13Q17 -19 17 -14V-3Z') + C(-10, -3, 3) + C(10, -3, 3)) + lightStone(-14, -16, 28, 4) + lightStone(-14, -10, 19, 4) + lightStone(9, -10, 5, 6) + vents(5, -9, -17, 5, 6) + vents(3, -9, -10, 5, 5);
  const suspension = bridge + pair(33, shade(-11, -37, 5, 36) + thin(P('M-6 -41L0 -50L6 -41M-6 -20H6M-6 -18H6')) + hatch(-7, -41, 4)) + shade(-76, -4, 152, 3, .48) + thin(steps(8, -20, -32, 5, 'M0 0l5 -6'));
  const casa = P('M-32 0V-48Q-33 -60 -22 -60Q-16 -78 3 -68T32 -52V0Z') + wash('M-32 -48Q-33 -60 -22 -60Q-16 -78 3 -68T32 -52Q13 -58 2 -51T-32 -48', .36) + P('M-25 -57V-73H-28L-23 -80L-18 -73H-21V-57M-23 -80V-88M-27 -84H-19') + thin(seq(3, i => G(0, -48 + i * 11, 1, P('M-32 0Q-18 5 -4 0T32 0') + steps(4, -27, 2, 15, 'M0 0Q5 -4 9 0L7 6Q4 10 2 6Z')))) + ink(seq(3, i => steps(4, -25, -45 + 11 * i, 15, 'M0 0q2 -3 5 0q-2 4 -5 0')), .62) + thin(arches(5, -30, 0, 12, 8)) + shade(23, -48, 8, 48);
  const gaudi = basilica + thin(P('M-35 0L-23 -22L-17 -15M35 0L23 -22L17 -15M-28 -12L0 -46L28 -12M-6 -26H6M0 -32V-20')) + pair(23, G(0, -26, .7, finial)) + shade(-36, -4, 72, 4);
  const pyramid = P('M-56 0L0 -41L56 0ZM0 -41L20 0') + wash('M0 -41L20 0H56Z', .37) + thin(seq(6, i => { const t = (i + 1) / 7; return P('M' + (-56 * t) + ' ' + (-41 + 41 * t) + 'L' + 56 * (1 - t) + ' 0M' + 56 * t + ' ' + (-41 + 41 * t) + 'L' + (-56 * (1 - t)) + ' 0'); }));
  const louvre = G(-92, 0, 1.9, palace) + pair(69, G(0, 0, 1.13, cupola)) + G(0, 0, 1.1, pyramid);
  const triomphe = arc + shade(21, -35, 7, 35, .36) + shade(-27, -36, 54, 4, .4) + thin(steps(7, -24, -41, 7, 'M0 0h5v3h-5Z') + P('M-16 0V-18A16 16 0 0 1 16 -18V0'));
  const notreDame = P('M-34 0V-65H-10V-43H10V-65H34V0ZM-34 -40H34M-34 -15H34') + pair(22, thin(arches(3, -9, -46, 6, 12)) + shade(4, -65, 7, 65) + rails(-12, -68, 24, 8)) + thin(arches(3, -30, 0, 20, 4)) + C(0, -28, 10) + thin(seq(6, i => '<path transform="rotate(' + 30 * i + ' 0 -28)" d="M0 -38v20"/>')) + pair(11, G(0, -65, .47, finial));
  const stephans = cathedral + thin(seq(4, i => G(0, i * 5, 1, P('M-14 -55l6 5l6 -5l6 5l6 -5l6 5l6 -5')))) + wash('M-25 -59H25L47 -30H-45Z', .21) + pair(38, G(0, -2, .54, spire)) + G(-24, -68, .74, finial) + thin(vents(6, -30, -49, 2, 20));
  const imperial = P('M-70 0V-31H70V0ZM-71 -23H71M-71 -10H71') + blocks(2, 20, -66, -16, 7, 11) + rails(-67, -35, 134, 33) + P('M-24 0V-35L0 -47L24 -35V0ZM-25 -34H25M-26 -30H26') + C(0, -39, 3) + thin(arches(6, -21, 0, 7, 9)) + vents(7, -21, -28, 7, 15) + pair(58, G(0, 0, .78, cupola));
  const chainTower = P('M-14 0V-37H14V0H7V-20A7 7 0 0 0 -7 -20V0ZM-16 -37H16V-42H-16ZM-13 -32H13M-13 -8H-7M7 -8H13') + shade(9, -36, 4, 36, .55) + hatch(-13, -37, 8);
  const chain = P('M-100 -7H100V-3H-100ZM-100 -10Q-65 -11 -44 -34Q0 7 44 -34Q65 -11 100 -10') + thin(seq(13, i => P('M' + (i - 6) * 5 + ' -7v-' + (6.5 + (i - 6) ** 2 * .25)))) + pair(44, chainTower);
  const diet = G(-138, 0, 1.28, palace) + G(18, 0, 1.28, palace) + pair(100, G(0, 0, .86, spire)) + pair(67, G(0, 0, .72, spire)) + pair(46, G(0, 0, 1.02, spire)) + G(0, 0, 1.36, cupola) + pair(28, G(0, 0, .75, spire)) + thin(P('M-18 -48Q-16 -71 0 -79Q16 -71 18 -48M-11 -48L0 -79L11 -48')) + P('M-36 0L0 -32L36 0Z') + thin(arches(5, -17, 0, 6.8, 8)) + C(0, -20, 4);
  const charles = thin(arches(5, -78, 0, 31, 3)) + P('M-80 -19H80V-24H-80Z') + steps(7, -72, -24, 23, 'M-2 0L0 -9L2 0Z') + G(36, -19, 1, bt);
  const bohemia = town + pair(26, pair(8, G(0, -43, .47, spire))) + thin(seq(6, i => '<path transform="rotate(' + 30 * i + ' 0 -30)" d="M0 -39v18"/>'));
  const painted = P('M-13 0L-10 -58H10L13 0ZM-14 -53H14V-60H-14ZM-9 -60Q-15 -70 -4 -76L0 -85L4 -76Q15 -70 9 -60ZM0 -85V-95') + shade(3, -52, 8, 52, .33) + wash('M0 -84Q2 -70 7 -63H10Q14 -70 0 -84Z', .45) + C(0, -42, 7) + thin(P('M0 -47V-42L4 -40M-11 -32H11M-12 -12H12M-11 -27H11M-10 -60Q-6 -67 0 -78Q6 -68 5 -60')) + rails(-14, -57, 28, 8) + thin(arches(4, -10, -13, 5, 9)) + hatch(-9, -27, 6);
  const ck = G(13, 0, .6, fort) + G(12, 0, .68, charles) + G(-18, 0, 1, painted);
  const alps = alpha(.58, peaks) + fort + G(-86, 0, .77, cupola) + G(78, 0, .62, churchTower()) + G(16, 0, .55, cupola) + blocks(1, 5, -7, -49, 4);
  function churchTower() { return spire + P('M-8 -38Q-19 -51 0 -61Q19 -51 8 -38Z') + C(0, -27, 6); }
  const plane = ink(P('M-26 2L-8 -2L-21 -17L-15 -18L2 -5L19 -8Q30 -8 24 -3L6 2L-4 21L-10 22L-7 4L-24 7L-31 -1L-29 -2Z'));
  const taiwan = G(-12, 0, 1, terminal) + G(23, -66, .78, plane);
  const train = loco + thin(P('M-40 -16H42M-34 0H42M-11 -45H22M-45 -56L-29 -56M-23 -56H14')) + shade(-9, -32, 47, 10, .3);
  const scenes = {
    lon: [[.125, parliament], [.39, eye], [.548, cupola, .72], [.79, suspension], [.24, bus, .83]],
    bcn: [[.14, gaudi], [.395, casa, .93], [.625, triomphe, 1.16], [.85, peaks, .52], [.85, G(-16, 0, .52, spire) + G(9, 0, .58, cupola)]],
    par: [[.13, eiffel], [.34, triomphe, 1.18], [.61, louvre, .82], [.886, notreDame, .97]],
    vie: n === 1 ? [[.5, stephans, .94]] : [[.18, cupola], [.46, stephans], [.79, imperial, .86]],
    szg: [[.5, alps]],
    bud: [[.211, chain], [.71, diet]],
    prg: n === 2 ? [[.25, bohemia, .91], [.73, charles, .66]] : [[.2, bohemia], [.602, charles, .96], [.91, churchTower(), .82]],
    ck: [[.5, ck]],
    night: [[.5, train]],
    tpe: [[.5, taiwan]]
  };
  const seed = key.charCodeAt(0) + key.charCodeAt(key.length - 1);
  const far = seq(10 * n, i => { const h = 14 + (i * 29 + seed) % 23; return P('M' + i * 10 + ' 99v-' + h + 'l5 -4l5 4v' + h + 'Z'); });
  const terraceMask = seq(n * 4, i => {
    const h = 14 + (i * 19 + seed) % 17;
    const roofMask = [P('M0 0L12 -12L25 0Z'), P('M1 0L4 -9H20L24 0Z'), P('M0 0V-4H5V-8H19V-4H25V0Z'), P('M0 0L5 -6H21L25 0Z')][(seed + i) % 4];
    return G(i * 25, 99 - h, 1, P('M0 0H25V' + h + 'H0ZM3 0V-11H6V0') + roofMask);
  });
  const terrace = seq(n * 4, i => {
    const h = 14 + (i * 19 + seed) % 17;
    const roof = [P('M0 0L12 -12L25 0Z') + C(12, -4, 1.5), P('M1 0L4 -9H20L24 0Z') + hatch(4, -1, 5), P('M0 0V-4H5V-8H19V-4H25V0Z'), P('M0 0L5 -6H21L25 0Z') + steps(2, 6, 0, 9, 'M0 0V-5L2 -8L4 -5V0Z')][(seed + i) % 4];
    return G(i * 25, 99 - h, 1, P('M0 0H25V' + h + 'H0ZM3 0V-11H6V0') + roof + shade(18, 0, 7, h) + blocks(h > 22 ? 3 : 2, 4, 3, 7, 5.5, 8) + thin(P('M0 2H25M0 10H25')));
  });
  const trees = seq(n * 2, i => G(4 + i * 50 + (seed + i * 7) % 14, 99, .52 + (i % 3) * .1, ink(P('M-2 0V-7Q-13 -8 -7 -16Q-8 -20 -5 -22Q0 -34 5 -22Q10 -20 7 -15Q13 -5 2 -7V0Z'), .65)));
  const windows = (x, y, k, gap, w = 1.8, h = 3) => seq(k, i => '<rect x="' + (x + gap * i) + '" y="' + y + '" width="' + w + '" height="' + h + '" rx=".5"/>');
  const tinyLightsB = seq(n * 4, i => {
    if (i % 2 !== 0) return '';
    const h = 14 + (i * 19 + seed) % 17;
    return windows(i * 25 + 3 + 5.5 * ((i + seed) % 3), 99 - h + 3.5, 1 + i % 2, 5.5, 1.9, 3.2);
  });
  const tinyLightsC = seq(n * 4, i => {
    if (i % 2 === 0) return '';
    const h = 14 + (i * 19 + seed) % 17;
    return windows(i * 25 + 3 + 5.5 * ((i + seed) % 3), 99 - h + 3.5, 1 + i % 2, 5.5, 1.9, 3.2);
  });
  const wheel = seq(24, i => '<g transform="rotate(' + i * 15 + ' 156 60)">' + C(156, 24, 1.33) + '</g>');
  // Dedicated landmark illumination across ALL 10 destinations (lights follow --sky-lights outside strip)
  const lamps = key === 'lon' ?
    '<g fill="#fed689"><circle cx="50" cy="54" r="8" opacity=".28"/><circle cx="50" cy="54" r="6.7" opacity=".13"/>' +
    '<path d="M46 51L50 54L54 49" stroke="#ffdc97" stroke-width="1.55" fill="none"/>' + C(50, 54, 1.2) + wheel +
    [283, 349].map(x => windows(x - 5, 66, 3, 4, 2.1, 5.2) + windows(x - 5, 84, 2, 9, 1.4, 2)).join('') +
    windows(209.5, 77, 6, 3.5, 1.6, 5.5) + windows(86, 86, 5, 4.4, 3.1, 2.3) + windows(0, 81, 5, 7.2, 2.5, 3.4) + '</g>' :
    key === 'bcn' ?
      '<g fill="#fed689">' + C(70, 73, 4.5) + windows(67, 46, 2, 4.5, 1.6, 4.2) + windows(177, 58, 4, 13.5, 2.8, 3.6) + windows(179, 69, 4, 13.5, 2.6, 3.6) + windows(297, 74, 4, 8, 2.2, 4) + '</g>' :
    key === 'par' ?
      '<g fill="#fed689">' + windows(46, 77, 11, 3.6, 1.6, 1.6) + windows(54, 56, 7, 3.6, 1.6, 1.6) + C(65, 10, 1.45) +
      windows(262, 85, 4, 19, 2.4, 4) + '<path d="M279 99L305 64L331 99Z" opacity=".24"/>' + C(443, 71, 6.2) + windows(425, 44, 3, 5, 2, 7.5) + windows(448, 44, 3, 5, 2, 7.5) + '</g>' :
    key === 'vie' ?
      (n === 1
        ? '<g fill="#fed689">' + windows(34, 72, 4, 6.5, 2, 7.5) + C(27, 40, 2) + '</g>'
        : '<g fill="#fed689">' + windows(44, 82, 4, 5.2, 1.8, 5) + windows(119, 73, 5, 5.2, 1.8, 6.5) + C(114, 36, 2) + windows(185, 81, 8, 12, 2.4, 4.2) + '</g>') :
    key === 'szg' ?
      '<g fill="#fed689">' + windows(104, 73, 14, 6.8, 1.9, 4) + windows(125, 60, 5, 6.2, 1.8, 3.6) + '</g>' :
    key === 'bud' ?
      '<g fill="#fed689">' + windows(345, 64, 6, 3.6, 1.8, 5.2) + windows(325, 89, 5, 6.8, 2.3, 5) + windows(278, 86, 6, 8, 2, 4) +
      seq(11, i => C(80 + i * 5, 92 - Math.abs(i - 5) * .9, 1.15)) + '</g>' :
    key === 'night' ?
      '<g fill="#fed689">' + windows(47, 66, 5, 9, 3.5, 9) + '<path d="M7 72L-14 66L-14 82Z" opacity=".28"/></g>' :
    key === 'prg' ?
      (n === 2
        ? '<g fill="#fed689">' + C(50, 69, 3.2) + windows(41, 90, 4, 5, 1.8, 3.8) + C(146, 61, 2.2) + '</g>'
        : '<g fill="#fed689">' + C(120, 69, 3.2) + windows(107, 90, 5, 6, 1.9, 4) + C(392, 61, 2.4) + seq(6, i => C(312 + i * 20, 77, 1.35)) + '</g>') :
    key === 'ck' ?
      '<g fill="#fed689">' + C(32, 57, 2.4) + windows(26, 75, 3, 4.5, 1.7, 3.5) + '</g>' :
    key === 'tpe' ?
      '<g fill="#fed689">' + C(38, 13, 1.5) + seq(6, i => windows(33.5, 29 + i * 7, 3, 4.2, 1.6, 3.2)) + '<circle cx="69" cy="31" r="1.4" fill="#ff9e8a"/></g>' : '';
  const water = thin(seq(10 * n, i => P('M' + i * 10 + ' ' + (103 + i % 3 * 3) + 'h' + (4 + (i * 7) % 13))));
  const glints = thin(seq(n * 2, i => P('M' + (12 + i * 50 + (seed + i * 11) % 13) + ' 102h9m-6 3h5m-8 3h4')));
  return '<svg viewBox="0 0 ' + W + ' 112" preserveAspectRatio="none" fill="var(--sky-bldg-fill, var(--paper))" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
    ink(far, .095) + '<g class="terrace-mask" fill="var(--sky-bldg-fill, var(--paper))" stroke="none">' + terraceMask + '</g>' + alpha(.42, terrace) +
    '<g class="lamps lamps-b" stroke="none" fill="#f7c580">' + alpha(.71, tinyLightsB) + '</g>' +
    '<g class="lamps lamps-c" stroke="none" fill="#f7c580">' + alpha(.71, tinyLightsC) + '</g>' +
    (scenes[key] || []).map(([x, a, s]) => G(W * x, 99, s || 1, a)).join('') + trees + P('M0 99H' + W) +
    '<g class="lamps lamps-a" fill="#ffcf87" stroke="none">' + lamps + '</g>' +
    '<rect class="horizon-mask" x="0" y="99" width="' + W + '" height="14" fill="var(--paper)" stroke="none"/>' +
    '<g class="water">' + water + '</g>' +
    '<g class="water-dusk" stroke="#f7b277">' + alpha(.46, glints) + '</g>' +
    '<g class="lamps lamps-c" stroke="#ffd891">' + alpha(.76, glints) + '</g></svg>';
}
window.skylinePanorama = panorama;
