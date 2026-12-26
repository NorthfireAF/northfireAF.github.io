// The sky from the app itself. It starts with the colours for the time of day where you are.
(() => {
  const SKIES = { Dawn: ['#ff9d7a', '#ff5f9e', '#4fd8d0'], Morning: ['#3df0c0', '#2fa8ff', '#3a5cff'], Midday: ['#7dff8a', '#2ce6b4', '#1f9fe0'], Evening: ['#46f5b0', '#8a5cff', '#ff4fc0'],
    Night: ['#5b7cff', '#7a3cf0', '#23b8c8'], Ember: ['#ffb05c', '#ff5a7a', '#b05cff'], Ice: ['#a6ecff', '#4fb4ff', '#5a6bff'], Rose: ['#ff9ccb', '#d06bff', '#5c7cff'] };
  const canvas = document.getElementById('sky'), gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) return;
  const FRAG = `precision highp float;
uniform vec2 r; uniform float t; uniform vec3 a, b, c;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
}
void main() {
    vec2 g = gl_FragCoord.xy;
    vec2 u = g / r; float s = r.x / r.y; vec2 p = vec2(u.x * s, u.y);
    vec3 o = mix(vec3(.012, .02, .045), vec3(.018, .028, .07), u.y);
    vec2 q = p - vec2(s * .5, .5);
    q = vec2(.93 * q.x + .37 * q.y, -.37 * q.x + .93 * q.y);
    float x = q.x * 2.2;
    float w = n(vec2(x * 4.0, t * .12)) * 3.0;
    for (int j = 0; j < 3; j++) {
        float f = float(j);
        float y = .06 + f * .13 + .2 * (n(vec2(x * 1.5 + f * 7.0, t * .06 + f)) - .5) + .03 * sin(x * 7.0 + t * .3 + f * 2.0);
        float d = q.y - y;
        float m = n(vec2(x * 17.0 + w, t * .3 + f * 3.0));
        float ray = .3 + 1.1 * m * m + .35 * n(vec2(x * 46.0 + w * 2.0, t * .5));
        float z = smoothstep(.42, .82, n(vec2(x * 1.25 + f * 11.3 + 2.0, t * .045 + f * 5.0)));
        float v = smoothstep(-.022, .012, d) * exp(-max(d, 0.0) * (9.0 - f * 1.5)) * ray * z;
        o += v * 1.25 * mix(a, mix(b, c, clamp(d * 5.0 - .5, 0.0, 1.0)), clamp(d * 7.0, 0.0, 1.0));
    }
    o += step(.9985, h(floor(g / 1.5))) * .35 * smoothstep(.3, 1.0, u.y);
    o = 1.0 - exp(-o * 1.35);
    o += (h(g + 40.0) - .5) / 255.0;
    gl_FragColor = vec4(o, 1.0);
}`;
  const program = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, 'attribute vec2 v; void main() { gl_Position = vec4(v, 0.0, 1.0); }'], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { canvas.remove(); return; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, 'v'); gl.vertexAttribPointer(gl.getAttribLocation(program, 'v'), 2, gl.FLOAT, false, 0, 0);
  const at = n => gl.getUniformLocation(program, n), where = { r: at('r'), t: at('t'), a: at('a'), b: at('b'), c: at('c') };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

  const hour = new Date().getHours(), part = hour < 5 || hour >= 21 ? 'Night' : hour < 8 ? 'Dawn' : hour < 12 ? 'Morning' : hour < 17 ? 'Midday' : 'Evening';
  let to = SKIES[part].map(rgb), now = to.map(x => [...x]), last = 0, seen = true, frame = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  function draw(ms) {
    const w = Math.round(canvas.clientWidth * .6), h = Math.round(canvas.clientHeight * .6);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    now = now.map((col, i) => col.map((x, j) => still.matches ? to[i][j] : x + (to[i][j] - x) * .06));
    gl.uniform2f(where.r, w, h); gl.uniform1f(where.t, 40 + (still.matches ? 0 : ms / 1000));
    gl.uniform3fv(where.a, now[0]); gl.uniform3fv(where.b, now[1]); gl.uniform3fv(where.c, now[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function tick(ms) { frame = 0; if (ms - last > 32) { last = ms; draw(ms); } go(); }
  function go() { if (!frame && seen && !still.matches && !document.hidden) frame = requestAnimationFrame(tick); }
  new IntersectionObserver(e => { seen = e[0].isIntersecting; go(); }).observe(canvas);
  document.addEventListener('visibilitychange', go);
  still.addEventListener('change', () => { draw(0); go(); });
  addEventListener('resize', () => draw(last));

  const box = document.getElementById('skies'), row = box.querySelector('div'), soon = document.getElementById('soon');
  const said = document.getElementById('now');
  const pick = name => { said.textContent = name === part ? `This is the ${part.toLowerCase()} sky, to match your clock. Try another:` : `This is the ${name.toLowerCase()} sky. Try another:`; to = SKIES[name].map(rgb); soon.style.color = SKIES[name][0]; for (const b of row.children) b.setAttribute('aria-pressed', b.textContent === name); if (still.matches) draw(0); };
  for (const name in SKIES) { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.onclick = () => pick(name); row.append(b); }
  box.hidden = false; pick(part); draw(0); go();
})();
