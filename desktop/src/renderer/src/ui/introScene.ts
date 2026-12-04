// "Movie night", the launch intro's picture (2026-12; the user's illustrated splash, ported into the
// app). In a red city flat at dusk, a viewer walks in, sits down on the sofa, points the remote; the
// TV glows red, the BingeJam mark spins into sync on it, play pops in, and the camera pushes into
// the screen until the logo fills the window. Drawn on a canvas for any time t (0..DURATION s), so
// Intro.tsx can play it, start it part-way (quick launches) or show the last frame (reduced motion).
// Its beats are mirrored by the startup sound (startupSound.ts BEAT).
//
// Changes from the original file: our real logo mark (Icon.tsx LogoMark) instead of a redrawn one,
// Inter instead of Segoe UI, the room drawn past its edges so windows of any shape are filled, and
// the viewer starts further out so a wide window doesn't show them waiting at the edge.

/** Seconds; the scene holds its last frame after this. */
export const INTRO_DURATION = 5.8

const W = 1120
const H = 630
const SCREEN = { x: 660, y: 148, w: 361, h: 218 }
/** Where the viewer starts walking from (scene x) and where they stop by the sofa. */
const WALK_FROM = -120
const WALK_TO = 416
/** Our logo (Icon.tsx LogoMark, a 48-unit box centred on 24,24): the two sync arrows, and play. */
const LOGO_RING =
  'M24,8V2L16,10l8,8V12c6.62,0 12,5.38 12,12 0,2.02 -0.5,3.94 -1.4,5.6l2.92,2.92C39.08,30.06 40,27.14 40,24c0,-8.84 -7.16,-16 -16,-16zM24,36c-6.62,0 -12,-5.38 -12,-12 0,-2.02 0.5,-3.94 1.4,-5.6L10.48,15.48C8.92,17.94 8,20.86 8,24c0,8.84 7.16,16 16,16v6l8,-8 -8,-8v6z'
const LOGO_PLAY = 'M20,17L30,24 20,31z'

type Pt = [number, number]

const clamp = (x: number): number => Math.max(0, Math.min(1, x))
const range = (x: number, a: number, b: number): number => clamp((x - a) / (b - a))
const sm = (x: number): number => x * x * (3 - 2 * x)
const ease = (t: number, a: number, b: number): number => sm(range(t, a, b))
const mix = (a: number, b: number, k: number): number => a + (b - a) * k

export interface IntroScene {
  /** Draws the frame at [t] seconds. */
  draw(t: number): void
  /** Matches the canvas to its element's size (call on window resize); redraws the last frame. */
  resize(): void
}

export interface IntroOptions {
  /** false: no camera push into the TV; the room stays in shot with the logo on the screen. */
  push?: boolean
}

export function createIntroScene(canvas: HTMLCanvasElement, options: IntroOptions = {}): IntroScene {
  const push = options.push !== false
  const c = canvas.getContext('2d', { alpha: false })!
  const paths = new Map<string, Path2D>()
  let grain: CanvasPattern | null = null
  let last = 0

  function path(s: string): Path2D {
    let p = paths.get(s)
    if (!p) {
      p = new Path2D(s)
      paths.set(s, p)
    }
    return p
  }
  function shape(s: string, color: string | CanvasGradient): void {
    c.fillStyle = color
    c.fill(path(s))
  }
  function rect(x: number, y: number, w: number, h: number, color: string | CanvasGradient): void {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function round(x: number, y: number, w: number, h: number, r: number, color: string | CanvasGradient): void {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fill()
  }
  function ellipse(x: number, y: number, rx: number, ry: number, color: string, angle = 0): void {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2)
    c.fill()
  }
  function line(points: Pt[], color: string, width: number): void {
    c.strokeStyle = color
    c.lineWidth = width
    c.lineJoin = c.lineCap = 'round'
    c.beginPath()
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.stroke()
  }
  function grad(x: number, y: number, X: number, Y: number, stops: [number, string][]): CanvasGradient {
    const g = c.createLinearGradient(x, y, X, Y)
    stops.forEach(([p, col]) => g.addColorStop(p, col))
    return g
  }
  function glow(x: number, y: number, r: number, color: string): CanvasGradient {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, 'rgba(80,8,28,0)')
    return g
  }
  function scope(fn: () => void): void {
    c.save()
    fn()
    c.restore()
  }
  function shapeAt(x: number, y: number, s: string, col: string): void {
    scope(() => {
      c.translate(x, y)
      shape(s, col)
    })
  }

  // The room reaches past the 1120×630 stage on every side, so a window of any shape is filled.
  function wall(): void {
    rect(-2500, -2000, 6200, 4000, '#35151e')
    rect(-900, -600, W + 1800, 1056, grad(0, 0, 1120, 420, [[0, '#9e4744'], [0.48, '#783334'], [1, '#50212b']]))
    // Broad sunset shadows break up the back wall.
    shape('M0 172L263 172L764 454H537Z', 'rgba(255,164,112,.08)')
    shape('M0 204L225 204L680 454H607Z', 'rgba(255,168,121,.08)')
    rect(-900, 447, W + 1800, 20, '#54232a')
    rect(-900, 447, W + 1800, 2, '#ad5451')
    rect(-900, 466, W + 1800, 900, grad(0, 466, 0, 650, [[0, '#7b3a38'], [1, '#42202a']]))
    for (let i = -6; i < 17; i++) line([[500 + (i - 5) * 115, 467], [500 + (i - 5) * 209, 640]], '#612e32', 1.3)
    ;[489, 531, 592].forEach((y) => line([[-900, y], [W + 900, y]], '#6f3334', 1))
  }
  function windowView(): void {
    const arch = 'M45 304V147C45 70 100 39 160 39C220 39 273 77 273 147V304Z'
    shape('M37 316V147C37 72 90 29 159 29C231 29 281 81 281 149V316Z', '#652d32')
    shape('M40 310V146C40 71 94 34 160 34C226 34 278 79 278 147V310Z', '#e29b7b')
    shape(arch, grad(0, 40, 0, 302, [[0, '#a74851'], [0.58, '#f38a72'], [1, '#ffc396']]))
    scope(() => {
      c.clip(path(arch))
      ellipse(211, 136, 28, 28, '#ffd39e')
      shape('M35 228L54 228V204H73V215H87V184H97V172H108V185H123V207H142V197H161V220H184V186H209V163H226V176H238V212H253V191H280V309H35Z', '#c16d65')
      shape('M36 261H58V242H72V214H98V244H118V230H133V213H152V235H167V249H184V207H205V195H212V209H224V233H243V217H266V239H282V307H36Z', '#995057')
      for (const [x, y] of [[79, 222], [87, 222], [138, 223], [199, 222], [213, 233], [254, 226], [82, 236]]) rect(x, y, 3, 6, '#ffc597')
      for (let j = 0; j < 5; j++) {
        const y = 48 + j * 15
        rect(30, y, 255, 4, '#6f363e')
        rect(30, y + 4, 255, 1.3, '#ffb092')
      }
      rect(153, 22, 6, 287, '#784349')
      rect(44, 171, 234, 5, '#784349')
      rect(158, 22, 2, 287, '#df977e')
    })
    round(31, 304, 256, 9, 2, '#e4a080')
    shape('M31 313H287L280 319H43Z', '#824248')
  }
  function art(): void {
    rect(350, 95, 96, 123, '#602b30')
    rect(346, 91, 97, 124, '#3b2026')
    rect(349, 94, 91, 118, '#efb392')
    rect(354, 99, 81, 108, '#a13b40')
    scope(() => {
      c.beginPath()
      c.rect(354, 99, 81, 108)
      c.clip()
      ellipse(413, 124, 13, 13, '#fac395')
      for (let k = 0; k < 5; k++) {
        c.beginPath()
        c.arc(350, 195, 24 + k * 12, -Math.PI * 0.55, Math.PI * 0.13)
        c.strokeStyle = k % 2 ? '#7e2735' : '#ed9474'
        c.lineWidth = 7
        c.stroke()
      }
      shape('M366 207L437 152V207Z', '#532933')
      shape('M375 207L437 173V207Z', '#f6bb91')
    })
  }
  function lamp(): void {
    ellipse(103, 474, 34, 6, '#55282d')
    ellipse(103, 467, 30, 6, '#311c24')
    round(100, 276, 5, 187, 2, '#4a2529')
    rect(103, 275, 2, 184, '#e19a74')
    ellipse(102, 464, 23, 4, '#ae6250')
    shape('M58 269Q61 224 100 220Q140 219 148 269Z', grad(59, 220, 145, 270, [[0, '#fcd29b'], [0.38, '#eda774'], [1, '#af6256']]))
    ellipse(103, 269, 45, 5.2, '#ffe2ad')
    line([[131, 271], [131, 294]], '#533035', 1)
    ellipse(131, 295, 2, 3, '#f0ae7f')
  }
  function rug(): void {
    ellipse(566, 525, 392, 59, '#572a32')
    ellipse(562, 520, 392, 58, '#bc6857')
    ellipse(562, 520, 385, 54, '#77323a')
    ellipse(562, 520, 370, 49, '#ba6252')
    ellipse(562, 520, 365, 46, '#a54f49')
    for (let k = 0; k < 3; k++) {
      c.beginPath()
      c.ellipse(560, 520, 322 - k * 30, 33 - k * 4, 0, 0, Math.PI * 2)
      c.strokeStyle = 'rgba(225,145,107,.28)'
      c.lineWidth = 1
      c.stroke()
    }
  }
  /** How far the near cushion is pressed down: contact, then a small bounce as the viewer settles. */
  function seatLoad(t: number): number {
    const contact = ease(t, 2.43, 2.62)
    return contact * (1 + 0.34 * Math.sin(Math.PI * range(t, 2.56, 2.87)))
  }
  // The sofa's depth runs toward the TV. The visible arm is drawn separately so it can cover the
  // viewer's hip as they move back into the near seat.
  function sofa(load: number): void {
    ellipse(379, 463, 187, 23, 'rgba(48,19,29,.35)', -0.13)
    for (const [x, y] of [[231, 450], [367, 464], [536, 407]]) shapeAt(x, y, 'M0 0L13 -2L8 24L3 26Z', '#39232b')
    // Timber rail, base and raised far arm.
    shape('M219 423L389 365L546 392L547 420L372 477L222 455Z', '#712b39')
    shape('M224 448L371 469L546 412L546 419L372 478L224 457Z', '#542731')
    shape('M218 422L220 340Q221 329 233 323L395 268Q408 264 415 278L433 363L257 425Z', '#8f3443')
    shape('M232 334L399 277L417 361L250 420Z', '#b74751')
    // Back pillows follow the same vanishing direction as the seat.
    for (let i = 0; i < 2; i++) {
      scope(() => {
        c.transform(0.99, -0.344, 0.2, 0.99, 232 + i * 84, 331 - i * 29)
        round(0, 0, 83, 89, 9, grad(0, 0, 60, 86, [[0, '#e37a75'], [0.2, '#d46465'], [1, '#ae414e']]))
        line([[8, 5], [71, 5]], '#e98a80', 1.3)
        for (const x of [22, 60]) ellipse(x, 32, 2, 2, '#b94e55')
      })
    }
    shape('M404 346Q404 337 413 337L529 359Q541 360 542 369L542 386L428 367Z', '#b04b56')
    shape('M405 337Q405 330 414 331L531 351Q544 354 542 361Q540 366 531 365L413 345Z', '#ea837c')
    // Each cushion has a top plane and a piped front edge.
    function cushion(bx: number, by: number, depth: number, compression: number): void {
      scope(() => {
        c.transform(1, 0.178, 0.99, -0.345, bx, by)
        round(0, -2, depth, 86, 8, '#933544')
        round(0, 2, depth, 81, 8, grad(0, 5, depth, 81, [[0, '#c95961'], [0.55, '#db6d70'], [1, '#e57b77']]))
      })
      const frontX = bx + depth
      const frontY = by + depth * 0.178
      scope(() => {
        c.transform(1, -0.345, 0.02, 1, frontX, frontY)
        round(0, 0, 84, 18 - compression, 5, '#ac4351')
        round(2, 1, 81, 3, 1.5, '#df716f')
      })
    }
    cushion(332, 393, 128, 0)
    cushion(249, 422 + load * 4, 128, load * 4)
    // The seam darkens just under the seated hip.
    if (load > 0) ellipse(339, 415 + load * 2, 29, 4, `rgba(85,28,43,${0.24 * load})`, 0.085)
    scope(() => {
      c.translate(392, 335)
      c.rotate(-0.36)
      round(-25, -16, 43, 36, 6, '#ac4c51')
      round(-27, -18, 42, 36, 6, '#ed977c')
      for (let i = 0; i < 3; i++) line([[-24 + i * 11, -12], [-16 + i * 11, -1], [-23 + i * 11, 11]], '#c2685d', 1.7)
    })
  }
  function nearArm(): void {
    shape('M221 385Q220 377 229 376L356 400Q370 402 371 414L371 460Q370 470 359 469L231 447Q222 445 222 436Z', grad(223, 378, 277, 467, [[0, '#c65b62'], [1, '#a13c4c']]))
    shape('M221 380Q222 374 231 374L359 398Q370 400 371 407Q370 414 361 413L232 389Q220 387 221 380Z', '#e47c76')
    line([[231, 389], [357, 412]], '#c96065', 1.4)
  }
  function consoleUnit(): void {
    ellipse(837, 469, 220, 12, 'rgba(46,20,28,.38)')
    for (const x of [663, 1000]) shapeAt(x, 443, 'M0 0H13L8 28H4Z', '#38202a')
    round(645, 397, 389, 55, 5, '#4a262d')
    round(641, 394, 390, 53, 5, '#a75d4d')
    round(652, 401, 162, 38, 3, '#7e4040')
    round(818, 401, 98, 38, 2, '#49252e')
    round(920, 401, 100, 38, 3, '#743a39')
    for (let x = 658; x < 810; x += 6) line([[x, 404], [x, 435]], '#a9604f', 2)
    for (let x = 926; x < 1017; x += 6) line([[x, 404], [x, 435]], '#995646', 2)
    round(834, 428, 61, 4, 1, '#bc725c')
    round(831, 423, 57, 4, 1, '#f0aa83')
    round(842, 418, 50, 4, 1, '#a15550')
    round(636, 389, 401, 9, 3, '#d38968')
    rect(642, 397, 388, 2, '#673038')
  }
  function plant(): void {
    scope(() => {
      c.translate(1077, 424)
      line([[0, 0], [-4, -72]], '#371f29', 3)
      for (const [x, y, angle] of [[-4, -52, -0.65], [1, -68, 0.63], [-1, -31, 0.8], [-5, -79, -0.2]])
        scope(() => {
          c.translate(x, y)
          c.rotate(angle)
          shape('M0 7C-16 2 -18 -16 -9 -34C6 -26 13 -13 0 7Z', '#402431')
          line([[0, 5], [-7, -23]], '#83505a', 1)
        })
      shape('M-22 -2H22L16 34Q0 42 -16 34Z', '#b96c5a')
      round(-24, -5, 48, 8, 3, '#df9876')
    })
  }
  /** The mark on the TV: the disc fades in, the arrows spin into place, play pops, the name rises. */
  function brand(x: number, y: number, r: number, t: number): void {
    const enter = ease(t, 3.26, 3.58)
    if (enter <= 0) return
    const turn = ease(t, 3.39, 4.93)
    const play = ease(t, 4.21, 4.71)
    scope(() => {
      c.translate(x, y)
      c.textAlign = 'center'
      scope(() => {
        c.translate(0, -r * 0.4)
        const size = 0.82 + 0.18 * enter
        c.scale((r * size) / 128, (r * size) / 128)
        c.globalAlpha *= enter
        ellipse(0, 0, 128, 128, '#941a35')
        c.strokeStyle = '#c34a5d'
        c.lineWidth = 2.8
        c.beginPath()
        c.arc(0, 0, 128, 0, 2 * Math.PI)
        c.stroke()
        // The logo's 48-unit box, centred: its arrows reach ±22 units, ~108 here (inside the disc).
        const k = 4.9
        scope(() => {
          c.rotate((1 - turn) * Math.PI * 1.55)
          c.scale(k, k)
          c.translate(-24, -24)
          shape(LOGO_RING, '#fffdfa')
        })
        if (play > 0)
          scope(() => {
            const pop = play + 0.18 * Math.sin(Math.PI * play)
            c.scale(pop * k, pop * k)
            c.translate(-24, -24)
            c.globalAlpha *= play
            shape(LOGO_PLAY, '#fffdfa')
          })
        const pulse = range(t, 4.57, 5.16)
        if (pulse > 0 && pulse < 1) {
          c.globalAlpha *= 0.48 * Math.sin(Math.PI * pulse)
          c.strokeStyle = '#ffc3bf'
          c.lineWidth = 2.5 * (1 - pulse) + 0.5
          c.beginPath()
          c.arc(0, 0, 115 + 39 * pulse, 0, Math.PI * 2)
          c.stroke()
        }
      })
      const name = ease(t, 4.13, 4.73)
      const tag = ease(t, 4.56, 4.99)
      scope(() => {
        c.globalAlpha *= name
        c.fillStyle = '#fffaf7'
        c.font = `700 ${r * 0.69}px Inter, "Segoe UI", sans-serif`
        c.fillText('BingeJam', 0, r * (1.28 + 0.16 * (1 - name)))
      })
      scope(() => {
        c.globalAlpha *= tag
        c.fillStyle = '#f4a2ae'
        c.font = `500 ${r * 0.28}px Inter, "Segoe UI", sans-serif`
        c.fillText('Watch together', 0, r * (1.7 + 0.11 * (1 - tag)))
      })
    })
  }
  function tv(t: number): void {
    const { x, y, w, h } = SCREEN
    const xmid = x + w / 2
    const ymid = y + h / 2
    line([[x + 75, y + h], [x + 56, 389]], '#321d26', 6)
    line([[x + w - 72, y + h], [x + w - 54, 389]], '#321d26', 6)
    round(x - 8, y - 7, w + 16, h + 16, 9, '#4b2630')
    round(x - 8, y - 9, w + 16, h + 16, 8, '#241820')
    round(x - 5, y - 7, w + 10, h + 11, 6, '#522f37')
    scope(() => {
      c.beginPath()
      c.roundRect(x, y, w, h, 4)
      c.clip()
      rect(x, y, w, h, grad(x, y, x + w, y + h, [[0, '#332b35'], [0.55, '#29232e'], [1, '#211d27']]))
      shape('M664 148H775L666 324Z', 'rgba(210,146,151,.065)')
      shape('M798 148H817L666 366H662V352Z', 'rgba(210,146,151,.045)')
      const on = ease(t, 3.06, 3.31)
      if (on) {
        c.translate(xmid, ymid)
        c.scale(1, Math.max(0.012, on))
        rect(-w / 2, -h / 2, w, h, grad(0, -h / 2, 0, h / 2, [[0, '#310b18'], [0.53, '#720f29'], [1, '#420c1b']]))
        rect(-w / 2, -h / 2, w, h, glow(0, -13, 151, 'rgba(185,29,57,.56)'))
        const sweep = range(t, 3.1, 3.49)
        if (sweep < 1) {
          const yy = mix(-h / 2, h / 2, sweep)
          rect(-w / 2, yy, w, 3, 'rgba(255,169,163,.25)')
        }
        brand(0, 0, 42, t)
      }
    })
    // Standby light: red until the TV turns on.
    ellipse(x + w - 15, y + h + 4, 1.3, 1.3, t < 3.07 ? '#ff655e' : '#b1807f')
  }
  function shoe(x: number, y: number, angle: number, back: boolean): void {
    scope(() => {
      c.translate(x, y)
      c.rotate(angle)
      shape('M-9 -9Q-2 -12 7 -8L12 -4Q16 -3 23 -2Q27 0 26 4H-10Q-13 -1 -9 -9Z', back ? '#c69a86' : '#ffe0b5')
      shape('M-10 2Q6 4 26 1V5Q6 8 -11 5Z', back ? '#49313a' : '#50323a')
      line([[6, -7], [12, -5]], '#9f574f', 1.4)
      line([[8, -5], [14, -3]], '#9f574f', 1.3)
    })
  }
  /** The remote's click: two small arcs toward the TV. */
  function pulse(t: number): void {
    const p = range(t, 2.98, 3.3)
    if (p <= 0 || p >= 1) return
    scope(() => {
      c.rotate(0.03)
      c.strokeStyle = `rgba(255,206,157,${(1 - p) * 0.9})`
      c.lineWidth = 2
      for (let i = 0; i < 2; i++) {
        c.beginPath()
        c.arc(0, 0, 10 + 26 * p + i * 9, -0.42, 0.42)
        c.stroke()
      }
    })
  }
  function person(t: number): void {
    const walk = range(t, 0, 1.72)
    const sit = ease(t, 1.8, 2.57)
    const load = seatLoad(t)
    const raise = ease(t, 2.67, 3.03)
    const relax = ease(t, 3.26, 3.73)
    const travel = 1 - Math.pow(1 - walk, 2)
    const phase = travel * Math.PI * 9
    const weight = 1 - ease(t, 1.27, 1.72)
    const hinge = ease(t, 1.62, 2.15) * (1 - ease(t, 2.21, 2.84))
    const walkX = mix(WALK_FROM, WALK_TO, travel)
    const px = walkX - 84 * sit
    const hipY = 354 + 47 * sit + 4 * load - Math.abs(Math.sin(phase)) * 4 * weight
    const backAngle = 0.045 + 0.32 * hinge - 0.26 * ease(t, 2.29, 2.86)
    scope(() => {
      c.translate(px, hipY)
      function leg(back: boolean): void {
        const a = phase + (back ? Math.PI : 0)
        // Ankle goals move with the gait until both feet plant. During the sit only the pelvis
        // moves; solve the two rigid leg segments back to each shoe.
        const footX = walkX + (back ? -14 : 11) + Math.sin(a) * 36 * weight - px
        const footY = (back ? 489 : 500) - hipY - 18 * Math.max(0, Math.cos(a)) * weight
        const hx = back ? -6 : 4
        const hy = -2
        const dx = footX - hx
        const dy = footY - 5 - hy
        const dist = Math.max(0.01, Math.hypot(dx, dy))
        const thigh = back ? 72 : 77
        const shin = back ? 73 : 76
        const along = Math.min(dist, (thigh * thigh - shin * shin + dist * dist) / (2 * dist))
        const bend = Math.sqrt(Math.max(0, thigh * thigh - along * along))
        const kneeX = hx + (dx * along + dy * bend) / dist
        const kneeY = hy + (dy * along - dx * bend) / dist
        const col = back ? '#633240' : '#904755'
        line([[hx, hy], [kneeX, kneeY]], col, back ? 23 : 26)
        line([[kneeX, kneeY], [footX, footY - 5]], col, back ? 19 : 21)
        line([[kneeX + 3, kneeY + 4], [footX + 4, footY - 11]], back ? '#79414a' : '#ac6267', 1.5)
        ellipse(footX + 8, footY + 6, 19, 2.4, 'rgba(57,25,33,.22)')
        shoe(footX, footY, Math.sin(a) * 0.17 * weight, back)
      }
      leg(true)
      leg(false)
      scope(() => {
        c.rotate(backAngle)
        const armSwing = Math.sin(phase) * weight
        // Far arm, loose raglan shirt, and the near arm overlap in that order.
        line([[-12, -66], [mix(-24 - armSwing * 12, 9, sit), -36], [mix(-17 - armSwing * 23, 39, sit), mix(-19, -6, sit)]], '#bd806c', 10)
        shape('M-16 -86Q-8 -92 7 -86Q21 -83 23 -61L20 -23L27 -2Q9 5 -19 1L-23 -34Q-27 -70 -16 -86Z', '#f7c49c')
        shape('M-20 -76Q-12 -88 3 -83L12 -67L4 -51L-23 -55Z', '#b23f4d')
        shape('M-22 -9Q-5 -4 24 -11L26 -2Q7 3 -20 1Z', '#e4a381')
        scope(() => {
          c.translate(1, -84)
          c.rotate(mix(-0.05, 0.095, sit))
          shape('M-6 -21L8 -19L9 -2Q3 5 -8 -2Z', '#d59577')
          shape('M-19 -45Q-9 -60 10 -53Q23 -50 24 -37L24 -31L29 -23L25 -21Q25 -7 16 -8L3 -10Q-9 -11 -15 -28Z', '#eca781')
          shape(
            'M-19 -20Q-31 -32 -25 -49Q-25 -60 -15 -62Q-10 -70 2 -65Q13 -70 19 -62Q33 -61 29 -51Q32 -43 21 -42Q14 -37 10 -43Q5 -33 -3 -32L-6 -22L-12 -21L-14 -14Z',
            '#30232b'
          )
          for (const [x, y, r] of [[-20, -45, 8], [-14, -58, 9], [-3, -60, 9], [9, -61, 7]]) ellipse(x, y, r, r, '#30232b')
          ellipse(-4, -25, 5, 6, '#e59a78')
          line([[-6, -26], [-3, -27], [-2, -24]], '#ad6459', 1.3)
          line([[15, -35], [21, -34]], '#53323a', 2)
          ellipse(20, -30, 1.3, 1.7, '#39252b')
          line([[20, -16], [24, -17]], '#985755', 1.1)
        })
        const elX = mix(-6 + armSwing * 11, 14, sit)
        const elY = mix(-42, -44, sit)
        const handX = mix(-3 + armSwing * 24, 34 + 25 * raise - 11 * relax, sit)
        const handY = mix(-17 + Math.abs(armSwing) * 4, -26 - 33 * raise + 13 * relax, sit)
        line([[-9, -66], [elX, elY], [handX, handY]], '#e7a17c', 11)
        line([[-10, -69], [-9 + (elX + 9) * 0.53, -69 + (elY + 69) * 0.53]], '#ae3f4e', 19)
        line([[-18 + (elX + 9) * 0.53, -69 + (elY + 69) * 0.53], [-2 + (elX + 9) * 0.53, -67 + (elY + 69) * 0.53]], '#792e3e', 1.6)
        scope(() => {
          c.translate(handX, handY)
          c.rotate(mix(-1.19, -0.27, raise) + relax * 0.15)
          round(-4, -8, 28, 9, 3, '#352431')
          round(-2, -8, 23, 2, 1, '#694955')
          ellipse(17, -6.5, 2, 1.3, '#e75d61')
          scope(() => {
            c.translate(24, -5)
            pulse(t)
          })
          ellipse(1, -1, 6, 5, '#e9a47e')
          line([[1, -4], [8, -5]], '#f1b590', 3.2)
        })
      })
    })
  }
  function makeGrain(): CanvasPattern | null {
    const g = document.createElement('canvas')
    g.width = g.height = 160
    const b = g.getContext('2d')
    if (!b) return null
    const im = b.createImageData(160, 160)
    let seed = 13
    for (let i = 0; i < im.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      im.data[i] = im.data[i + 1] = im.data[i + 2] = seed >>> 24
      im.data[i + 3] = 13
    }
    b.putImageData(im, 0, 0)
    return c.createPattern(g, 'repeat')
  }

  function draw(t: number): void {
    last = t
    const w = canvas.width
    const h = canvas.height
    if (!w || !h) return
    const base = Math.min(w / W, h / H)
    const endScale = Math.max(w / (SCREEN.w - 6), h / (SCREEN.h - 6))
    // The push into the TV: zoom grows geometrically, so it feels like a steady dolly.
    const z = push ? ease(t, 3.75, 5.13) : 0
    const power = Math.pow(Math.max(1, endScale / base), z)
    const s = base * power
    // Interpolate the camera in screen space so the television stays in shot throughout the push.
    const move = power === 1 ? 0 : (1 - 1 / power) / (1 - base / endScale)
    const centerX = mix(560, SCREEN.x + SCREEN.w / 2, move)
    const centerY = mix(315, SCREEN.y + SCREEN.h / 2, move)
    c.setTransform(1, 0, 0, 1, 0, 0)
    rect(0, 0, w, h, '#220e17')
    scope(() => {
      c.translate(w / 2, h / 2)
      c.scale(s, s)
      c.translate(-centerX, -centerY)
      wall()
      windowView()
      art()
      lamp()
      rug()
      sofa(seatLoad(t))
      nearArm()
      consoleUnit()
      plant()
      tv(t)
      person(t)
      const occlusion = ease(t, 2.25, 2.45)
      if (occlusion)
        scope(() => {
          c.globalAlpha = occlusion
          nearArm()
        })
      // The TV lights the room: dim everything, then add its red light back on top.
      const on = ease(t, 3.1, 3.64)
      if (on) {
        rect(-900, -600, W + 1800, H + 1200, `rgba(31,3,18,${0.38 * on})`)
        tv(t)
        c.globalCompositeOperation = 'screen'
        rect(380, 0, 740, 567, glow(836, 281, 347, `rgba(226,32,63,${0.25 * on * (1 - z)})`))
        scope(() => {
          c.translate(799, 495)
          c.scale(1, 0.15)
          rect(-270, -270, 540, 540, glow(0, 0, 269, `rgba(241,56,76,${0.24 * on})`))
        })
        c.globalCompositeOperation = 'source-over'
      }
    })
    // Very tall or very wide windows get a cleanly fitted final lockup.
    const idealR = Math.min(w * 0.18, h * 0.202)
    const actualR = 42 * endScale
    if (Math.abs(idealR - actualR) > actualR * 0.18 && z > 0.8) {
      scope(() => {
        c.globalAlpha = ease(z, 0.8, 1)
        rect(0, 0, w, h, grad(0, 0, 0, h, [[0, '#310b18'], [0.53, '#720f29'], [1, '#420c1b']]))
        rect(0, 0, w, h, glow(w / 2, h / 2, h * 0.7, 'rgba(185,29,57,.56)'))
        brand(w / 2, h * 0.48, idealR, t)
      })
    }
    if (grain) {
      c.fillStyle = grain
      c.fillRect(0, 0, w, h)
    }
  }

  function resize(): void {
    const d = Math.min(window.devicePixelRatio || 1, 2)
    const box = canvas.getBoundingClientRect()
    canvas.width = Math.max(1, Math.round(box.width * d))
    canvas.height = Math.max(1, Math.round(box.height * d))
    grain = makeGrain()
    draw(last)
  }

  return { draw, resize }
}
