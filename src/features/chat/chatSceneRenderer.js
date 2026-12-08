const vertexSource = `
  attribute vec3 position;
  attribute vec4 material;
  uniform vec2 sceneSize;
  varying vec4 color;

  void main() {
    float depth = 1.0 + position.z / 580.0;
    gl_Position = vec4(position.x * 2.0 / sceneSize.x, position.y * 2.0 / sceneSize.y, position.z / 580.0, depth);
    color = material;
  }
`

const fragmentSource = `
  precision mediump float;
  varying vec4 color;

  void main() {
    gl_FragColor = vec4(color.rgb * color.a, color.a);
  }
`

const motion = {
  entry:    { duration: 1500, y: .52, sparks: 34, size: 2 },
  launch:   { duration: 1100, y: .8, sparks: 52, size: 1.7 },
  wait:     { duration: 2700, y: .7, sparks: 28, size: 1.05, chamber: true },
  stream:   { duration: 2400, y: .64, sparks: 20, size: 1.25, chamber: true },
  next:     { duration: 950, y: .58, sparks: 29, size: 1.5 },
  previous: { duration: 950, y: .58, sparks: 29, size: 1.5 },
  apply:    { duration: 1000, y: .58, sparks: 56, size: 1.95 },
  fold:     { duration: 1100, y: .58, sparks: 24, size: 1.3 },
  extend:   { duration: 1150, y: .62, sparks: 31, size: 1.45 },
  fracture: { duration: 1350, y: .6, sparks: 68, size: 1.9 },
  retry:    { duration: 1200, y: .63, sparks: 60, size: 1.75, chamber: true },
  arrive:   { duration: 1150, y: .65, sparks: 60, size: 1.9 },
  menu:     { duration: 750, y: .48, sparks: 18, size: 1.15 },
}

const TAU = Math.PI * 2
const brass = [.94, .64, .3]
const hotGlass = [1, .9, .7]
const metal = [.48, .54, .58]
const damaged = [1, .25, .16]
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const smooth = (value) => value * value * (3 - 2 * value)
const mix = (start, end, amount) => start + (end - start) * amount

function createProgram(gl) {
  function compile(type, source) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
    gl.deleteShader(shader)
    return null
  }

  const vertex = compile(gl.VERTEX_SHADER, vertexSource)
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource)
  const program = vertex && fragment && gl.createProgram()
  if (program) {
    gl.attachShader(program, vertex)
    gl.attachShader(program, fragment)
    gl.linkProgram(program)
  }
  if (vertex) gl.deleteShader(vertex)
  if (fragment) gl.deleteShader(fragment)
  if (program && gl.getProgramParameter(program, gl.LINK_STATUS)) return program
  if (program) gl.deleteProgram(program)
  return null
}

function palette(canvas, effect) {
  if (effect === 'fracture') return damaged
  const token = getComputedStyle(canvas).getPropertyValue('--accent').trim()
  if (!/^#[a-f\d]{3}([a-f\d]{3})?$/i.test(token)) return brass
  const encoded = token.length === 4 ? [...token.slice(1)].map((digit) => digit.repeat(2)).join('') : token.slice(1)
  return [0, 2, 4].map((index) => parseInt(encoded.slice(index, index + 2), 16) / 255)
}

function makeSparks(count) {
  return Array.from({ length: count }, () => ({
    bearing: Math.random() * TAU,
    speed: .27 + Math.random() * .85,
    depth: -140 + Math.random() * 300,
    twist: Math.random() * TAU,
    delay: Math.random() * .22,
    width: .65 + Math.random() * 3.2,
    heat: Math.random(),
  }))
}

function mesh() {
  const values = new Float32Array(7 * 11000)
  let length = 0

  function point([x, y, z], color, alpha) {
    if (length + 7 > values.length) return
    const [r, g, b] = color
    values.set([x, y, z, r, g, b, alpha], length)
    length += 7
  }

  function triangle(a, b, c, color, alpha) {
    point(a, color, alpha)
    point(b, color, alpha)
    point(c, color, alpha)
  }

  function quad(a, b, c, d, color, alpha) {
    triangle(a, b, c, color, alpha)
    triangle(a, c, d, color, alpha)
  }

  function glow(x, y, z, rx, ry, color, alpha) {
    for (let index = 0; index < 24; index++) {
      const first = index * TAU / 24
      const next = (index + 1) * TAU / 24
      point([x, y, z], color, alpha)
      point([x + Math.cos(first) * rx, y + Math.sin(first) * ry, z], color, 0)
      point([x + Math.cos(next) * rx, y + Math.sin(next) * ry, z], color, 0)
    }
  }

  function ring({ x, y, z, radius, width, tilt, roll, spin, sides, gap, color, alpha }) {
    function vertex(angle, distance, bevel = 0) {
      const across = Math.cos(angle) * distance
      const up = Math.sin(angle) * distance * Math.cos(tilt)
      return [
        x + across * Math.cos(roll) - up * Math.sin(roll),
        y + across * Math.sin(roll) + up * Math.cos(roll),
        z + Math.sin(angle) * distance * Math.sin(tilt) + bevel,
      ]
    }

    const inner = radius - width
    for (let index = 0; index < sides; index++) {
      const start = index * TAU / sides + spin + gap
      const end = (index + 1) * TAU / sides + spin - gap
      const a = vertex(start, radius)
      const b = vertex(end, radius)
      const c = vertex(end, inner)
      const d = vertex(start, inner)
      quad(a, b, c, d, index % 4 === 1 ? hotGlass : color, alpha * (index % 2 ? .82 : 1))
      quad(d, c, vertex(end, inner, 6), vertex(start, inner, 6), metal, alpha * .68)
      quad(a, b, vertex(end, radius + 1.4), vertex(start, radius + 1.4), brass, alpha * .83)
    }
  }

  function plate(x, y, z, width, height, pitch, yaw, color, alpha) {
    function corner(localX, localY, depth = 0) {
      return [
        x + localX * Math.cos(yaw),
        y + localY * Math.cos(pitch) + depth * Math.sin(pitch),
        z + localX * Math.sin(yaw) - localY * Math.sin(pitch) + depth * Math.cos(pitch),
      ]
    }
    const a = corner(-width, -height)
    const b = corner(width, -height)
    const c = corner(width, height)
    const d = corner(-width, height)
    quad(a, b, c, d, color, alpha * .12)
    quad(a, b, corner(width, -height + 2), corner(-width, -height + 2), brass, alpha)
    quad(c, d, corner(-width, height - 2), corner(width, height - 2), color, alpha)
    quad(b, c, corner(width, height, 7), corner(width, -height, 7), brass, alpha * .7)
    quad(a, d, corner(-width, height, 7), corner(-width, -height, 7), metal, alpha * .55)
  }

  function shard(x, y, z, width, length, twist, color, alpha) {
    const alongX = Math.cos(twist) * length
    const alongY = Math.sin(twist) * length
    const acrossX = Math.sin(twist) * width
    const acrossY = -Math.cos(twist) * width
    const tip = [x + alongX, y + alongY, z + 6]
    const left = [x + acrossX, y + acrossY, z]
    const right = [x - acrossX, y - acrossY, z]
    const spine = [x, y, z - width * 2]
    triangle(tip, left, spine, color, alpha)
    triangle(tip, spine, right, hotGlass, alpha * .55)
  }

  return { values, reset: () => { length = 0 }, get length() { return length }, glow, ring, plate, shard }
}

function drawParticles(geometry, state, time, progress, x, y, radius, alpha, color) {
  const { event, sparks, sustaining } = state
  const fracture = event.effect === 'fracture'
  const gather = event.effect === 'retry'
  for (const [index, spark] of sparks.entries()) {
    const portion = sustaining ? (time * spark.speed + spark.delay * 4) % 1 : (progress - spark.delay) / (1 - spark.delay)
    if (portion < 0 || portion >= 1) continue
    const t = smooth(portion)
    const spread = gather ? 1 - t : fracture ? .2 + t * 1.4 : .12 + t
    const bearing = spark.bearing + (sustaining ? time * .24 : t * spark.heat * .48)
    const distance = radius * spread * spark.speed
    const px = x + Math.cos(bearing) * distance * 1.38
    const py = y + Math.sin(bearing) * distance * .84 - (fracture ? 40 : 18) * t * t
    const z = spark.depth * spread - 18
    const opacity = alpha * clamp(1 - portion * .72, 0, 1)
    const sparkColor = spark.heat > .5 ? color : brass
    const width = spark.width * (fracture || gather ? 1.5 : .6)
    const length = width * (fracture ? 3.5 : 2.1) + spark.speed * (gather ? 14 : 8) * (1 - portion)
    geometry.shard(px, py, z, width, length, bearing + spark.twist * (fracture ? portion : .15), sparkColor, opacity)
    if (index % 5 === 0) geometry.glow(px, py, z, 11, 6, sparkColor, opacity * .24)
  }
}

function drawScene(geometry, state, time, width, height) {
  const { event, config, color, sustaining } = state
  const t = clamp(time * 1000 / config.duration, 0, 1)
  const phase = smooth(t)
  const impulse = Math.sin(t * Math.PI)
  const envelope = sustaining ? clamp(time * 4, 0, 1) : Math.sin(Math.PI * Math.pow(t, .7))
  const radius = clamp(Math.min(width, height) * .19, 42, 156) * config.size
  const direction = event.direction ?? (event.effect === 'previous' ? -1 : 1)
  const x = ((event.x ?? .5) - .5) * width
  const y = (.5 - (event.y ?? config.y)) * height
  const plateWidth = event.width == null ? radius : clamp(event.width * width * .49, radius * .45, radius * 2.2)
  const plateHeight = event.height == null ? radius * .23 : clamp(event.height * height * .48, 14, radius * .64)
  const launching = event.effect === 'launch'
  const turning = event.effect === 'next' || event.effect === 'previous'
  const endX = event.endX == null ? x : (event.endX - .5) * width
  const endY = event.endY == null ? y + Math.min(height * .43, 265) : (.5 - event.endY) * height
  const landingX = launching ? mix(x, endX, phase) + impulse * Math.min(width * .14, 108) : x
  const landingY = launching ? mix(y, endY, phase) + impulse * Math.min(height * .12, 72) : y
  const solidness = sustaining ? .64 + Math.sin(time * 2.9) * .08 : envelope

  geometry.glow(landingX, landingY, 62, radius * 2.4, radius * 1.25, color, envelope * .17)
  geometry.glow(landingX, landingY, 42, radius * 1.4, radius * .62, brass, envelope * .23)

  if (event.effect === 'entry') {
    for (let layer = 0; layer < 9; layer++) {
      const travel = (phase * 2.1 + layer / 9) % 1
      const spread = mix(.16, .97, travel * travel)
      const railY = (layer - 4) * height * .08 + (phase - .4) * 55
      const z = mix(420, -112, travel)
      geometry.plate(x, railY, z, width * spread * .49, Math.max(12, height * .036), .48, .12, color, envelope * .45)
    }
  } else if (turning || launching || event.effect === 'fold' || event.effect === 'extend' || event.effect === 'menu') {
    const faces = turning || event.effect === 'fold' ? 3 : 2
    for (let face = faces - 1; face >= 0; face--) {
      const yaw = turning ? direction * (phase * Math.PI * .83 + face * .68) : Math.sin(phase * Math.PI) * -.5
      const pathOffset = turning ? direction * (face - 1) * (radius * .3) : face * 8
      const lift = event.effect === 'extend' ? face * radius * .3 * phase : face * 8
      geometry.plate(landingX + pathOffset, landingY - lift, face * 33 - impulse * 68,
        plateWidth * (turning ? .97 : 1.18), plateHeight, .35 + face * .13, yaw, color, envelope * (.62 - face * .1))
    }
  }

  const ringCount = config.chamber || event.effect === 'apply' ? 4 : 2
  for (let index = ringCount - 1; index >= 0; index--) {
    const flight = sustaining ? .86 + Math.sin(time * 2.3 + index) * .115 : .34 + phase * (.67 + index * .12)
    const tilt = sustaining ? .60 + Math.sin(time * 2.4 + index * 1.5) * .75 : 1.27 - phase * .64 + index * .31
    geometry.ring({
      x: landingX, y: landingY + (index - .5) * 5, z: 62 - index * 28,
      radius: radius * flight * (.56 + index * .17), width: 3 + index * 1.2,
      tilt, roll: (index - .8) * .66, spin: time * (index % 2 ? -.9 : 1.2),
      sides: index % 2 ? 18 : 12, gap: index === 1 ? .042 : .02,
      color: index % 2 ? brass : color, alpha: solidness * (index === 0 ? .9 : .61),
    })
  }

  if (sustaining || event.effect === 'arrive' || event.effect === 'apply') {
    geometry.glow(landingX, landingY, -24, radius * .49, radius * .42, hotGlass, solidness * .42)
    geometry.ring({
      x: landingX, y: landingY, z: -25, radius: radius * .26, width: radius * .09,
      tilt: .35 + Math.sin(time * 2.4) * .42, roll: time, spin: time * .9,
      sides: 6, gap: .018, color: hotGlass, alpha: solidness * .75,
    })
  }

  drawParticles(geometry, state, time, t, landingX, landingY, radius, envelope * .86, color)
}

export function createChatScene(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, depth: false, powerPreference: 'low-power' })
  if (!gl) return null
  const program = createProgram(gl)
  const buffer = program && gl.createBuffer()
  if (!buffer) {
    if (program) gl.deleteProgram(program)
    return null
  }

  const clipSize = gl.getUniformLocation(program, 'sceneSize')
  const geometry = mesh()
  let width = 0
  let height = 0
  let frame = 0
  let cue = null

  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, geometry.values.byteLength, gl.DYNAMIC_DRAW)
  const position = gl.getAttribLocation(program, 'position')
  const material = gl.getAttribLocation(program, 'material')
  gl.enableVertexAttribArray(position)
  gl.enableVertexAttribArray(material)
  gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 28, 0)
  gl.vertexAttribPointer(material, 4, gl.FLOAT, false, 28, 12)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.clearColor(0, 0, 0, 0)

  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    const resolution = Math.min(window.devicePixelRatio || 1, 1.6, 1800 / Math.max(width, height, 1))
    canvas.width = Math.max(1, Math.round(width * resolution))
    canvas.height = Math.max(1, Math.round(height * resolution))
    gl.viewport(0, 0, canvas.width, canvas.height)
    if (cue && !frame && width && height) frame = requestAnimationFrame(render)
  }

  function clear() {
    cancelAnimationFrame(frame)
    frame = 0
    cue = null
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  function render(now) {
    frame = 0
    if (!cue || !width || !height) return
    const time = (now - cue.start) / 1000
    if (!cue.sustaining && time * 1000 >= cue.config.duration) {
      clear()
      return
    }
    geometry.reset()
    drawScene(geometry, cue, time, width, height)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform2f(clipSize, width, height)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, geometry.values.subarray(0, geometry.length))
    gl.drawArrays(gl.TRIANGLES, 0, geometry.length / 7)
    frame = requestAnimationFrame(render)
  }

  const observer = 'ResizeObserver' in window ? new ResizeObserver(resize) : null
  if (observer) observer.observe(canvas)
  else window.addEventListener('resize', resize)
  resize()

  return {
    play(event) {
      const config = motion[event?.effect]
      if (!config) {
        clear()
        return
      }
      cue = {
        event, config, color: palette(canvas, event.effect), start: performance.now(),
        sustaining: Boolean(config.chamber && event.active), sparks: makeSparks(config.sparks),
      }
      if (!width || !height) resize()
      if (!frame) frame = requestAnimationFrame(render)
    },
    dispose() {
      if (observer) observer.disconnect()
      else window.removeEventListener('resize', resize)
      clear()
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    },
  }
}
