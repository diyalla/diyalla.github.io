// Copied from Stream Hub, where it runs behind me at the end of a stream. Changed here: canvas size, a hook before each frame, lighting made on demand.
// The 3D end credits show used by credits.html. Everything is a function of the show clock, so any moment can be
// drawn on its own (the test panel jumps around with this). 1 unit = 1 pixel on a 1080p canvas.
(() => {
const T = THREE, S = window.SHAPES, TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const mix = (a, b, k) => a + (b - a) * k;
const outExpo = (k) => (k >= 1 ? 1 : 1 - 2 ** (-10 * k));
const outCubic = (k) => 1 - (1 - k) ** 3;
const inOut = (k) => (k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const outBack = (k, s = 1.7) => 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2;
const bounce = (k) => { const a = 7.5625, d = 2.75; if (k < 1 / d) return a * k * k; if (k < 2 / d) return a * (k -= 1.5 / d) * k + .75; if (k < 2.5 / d) return a * (k -= 2.25 / d) * k + .9375; return a * (k -= 2.625 / d) * k + .984375; };
const seeded = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const num = (v) => Math.round(Number(v) || 0).toLocaleString('en-US');
const word = (v, one, many = one + 's') => (v === 1 ? one : many);

const LOOK = {
  tiktok: { a: 0x25f4ee, b: 0xfe2c55, side: 0x14161c, beams: [0x25f4ee, 0xfe2c55, 0x9ffcf8, 0xff7d97] },
  twitch: { a: 0x9146ff, b: 0xc9a6ff, side: 0x6a1fe0, beams: [0x9146ff, 0xb98cff, 0x5b3bff, 0xe3d2ff] },
  mvp: { a: 0xffc42e, b: 0xfff0c0, side: 0x5a3a08, beams: [0xffc42e, 0xfff0c0, 0xff9d2e, 0xffe08a] },
  none: { a: 0x7fd06b, b: 0xffd98a, side: 0x2b3a2a, beams: [0x7fd06b, 0xffe2a8, 0xb9f2ab, 0xfff3d6] },
};

window.CreditsShow = class {
  constructor(canvas, opts) {
    this.opts = opts;
    this.r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.capture });
    this.r.setClearColor(0, 0); this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.15;
    LOOK.none.a = new T.Color(opts.accent).getHex();
    this.glyphs = new Map(); this.shared = new Set();
    // Built the first time each one is needed, so the page opens quickly.
    const envs = { none: [[1, .93, .8], [.75, 1, .7]], tiktok: [[.25, 1.5, 1.5], [1.7, .25, .45]], twitch: [[1, .5, 2], [.7, .35, 1.7]], mvp: [[1.5, 1.1, .6], [1.1, .85, .5]] }, made = {};
    this.env = new Proxy(envs, { get: (o, k) => o[k] && (made[k] = made[k] || this.makeEnv(...o[k])) });
    const metal = (color, roughness, env = 1.25) => this.keep(new T.MeshStandardMaterial({ color, metalness: 1, roughness, envMapIntensity: env, side: T.DoubleSide }));
    this.mat = {
      1: metal(0xffb11f, .2, 1.5), 2: metal(0xe4ebf3, .17, 1.35), 3: metal(0xd9773a, .23, 1.4), 
      tiktok: metal(0x2a2e38, .25, 2), twitch: metal(0x7a2cff, .26, 1.6), none: metal(0x3e6a35, .28, 1.6),
      heart: this.keep(new T.MeshPhysicalMaterial({ color: 0xe0001f, roughness: .2, clearcoat: .7, clearcoatRoughness: .1, emissive: 0x5c0010, envMapIntensity: .55 })),
      white: this.keep(new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .25, clearcoat: .6, emissive: 0x6a6f7c, envMapIntensity: .4 })),
      ink: this.keep(new T.MeshStandardMaterial({ color: 0x0c0d12, roughness: .4 })),
      purple: this.keep(new T.MeshPhysicalMaterial({ color: 0x4a0be0, roughness: .22, clearcoat: .6, emissive: 0x2a0690, envMapIntensity: .5 })),
      cyan: this.keep(new T.MeshStandardMaterial({ color: 0x25f4ee, roughness: .35, emissive: 0x0b7f7c })), red: this.keep(new T.MeshStandardMaterial({ color: 0xfe2c55, roughness: .35, emissive: 0x8a0f28 })),
    };
    this.letters = { chrome: this.domed(0xf4f8ff, .13, 1.25), 1: this.domed(0xffb11f, .15, 1.45), 2: this.domed(0xe4ebf3, .14, 1.3), 3: this.domed(0xe07b3c, .17, 1.4) };
    this.wrap = this.domed(0x7a35ff, .22, 1.5, 'vL*vec3(.55,.8,.55)'); this.ribbon = this.domed(0xffffff, .16, 1.3, 'vL*vec3(.4,.9,.4)');
    this.ringGeo = this.keep(new T.LatheGeometry([[.79, -.08], [.79, .05], [.815, .1], [.845, .1], [.862, .055], [.908, .055], [.925, .11], [.965, .12], [1, .07], [1, -.08]].map(([x, y]) => new T.Vector2(x, y)), 112).rotateX(Math.PI / 2));
    this.disc = this.keep(new T.CircleGeometry(.8, 72)); this.bead = this.keep(new T.SphereGeometry(.021, 10, 8)); this.quad = this.keep(new T.PlaneGeometry(1, 1));
    this.gem = this.keep(new T.OctahedronGeometry(.055)); this.crownGeo = this.keep(this.makeCrown());
  }
  keep(x) { this.shared.add(x); return x; }

  // Flat letter fronts would mirror one spot of the room and look like paper. Bending the reflection top to bottom gives them the look of polished chrome.
  domed(color, roughness, env, bend = 'vec3((vL.x-330.)*.00035,(vL.y-350.)*.00125,0.)') {
    const m = this.keep(new T.MeshStandardMaterial({ color, metalness: 1, roughness, envMapIntensity: env }));
    m.onBeforeCompile = (s) => {
      s.vertexShader = 'varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;');
      s.fragmentShader = 'varying vec3 vL;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+' + bend + ');');
    };
    m.customProgramCacheKey = () => bend;
    return m;
  }

  // A photo-studio of soft lights around the metal. This is what makes gold look like gold.
  makeEnv(left, right) {
    const s = new T.Scene(), col = (c, k) => new T.Color(c[0] * k, c[1] * k, c[2] * k);
    const c = document.createElement('canvas'); c.width = 8; c.height = 512; const x = c.getContext('2d'), sky = x.createLinearGradient(0, 0, 0, 512), rgb = (a, k, w) => `rgb(${a.map((v) => Math.round(255 * clamp(v * k * (1 - w) + w * k)))})`;
    // Bright sky, sharp dark horizon, coloured floor: the classic chrome reflection.
    for (const [at, col] of [[0, '#ffffff'], [.24, '#eef4fb'], [.4, rgb(left, .62, .75)], [.488, rgb(left, .95, .8)], [.5, '#05060a'], [.56, '#10121a'], [.7, rgb(right, .4, .35)], [1, rgb(right, .75, .5)]]) sky.addColorStop(at, col);
    x.fillStyle = sky; x.fillRect(0, 0, 8, 512); const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    s.add(new T.Mesh(new T.SphereGeometry(60, 32, 64), new T.MeshBasicMaterial({ map: tex, side: T.BackSide })));
    const panel = (x, y, z, w, h, c) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    const white = [1, .98, .95];
    panel(0, 17, 23, 44, 4, col(white, 4)); panel(0, 30, 2, 30, 20, col(white, 5));
    panel(-10, 3, 26, 2, 16, col(white, 4)); panel(14, 2, 25, 1.2, 16, col(white, 3));
    panel(-28, 2, 8, 12, 30, col(left, 6)); panel(28, 2, 8, 12, 30, col(right, 6)); panel(-20, -4, 20, 5, 22, col(left, 3.500)); panel(22, -4, 19, 5, 22, col(right, 3.500)); panel(0, -26, 6, 40, 10, col(right, .8));
    const pm = new T.PMREMGenerator(this.r), t = pm.fromScene(s, .012).texture; pm.dispose(); return this.keep(t);
  }
  makeCrown() {
    const n = 160, spikes = 8, pos = [], idx = [];
    const top = (i) => { const f = ((i / n) * spikes) % 1; return .3 + .52 * (1 - Math.abs(f * 2 - 1)) ** 1.35; };
    for (let i = 0; i <= n; i++) { const a = i / n * TAU, h = top(i); for (const [r, y] of [[.5, 0], [.5 + .1 * h, h], [.45 + .1 * h, h], [.45, 0]]) pos.push(Math.sin(a) * r, y, Math.cos(a) * r); }
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4; idx.push(a, a + 4, b, b, a + 4, b + 4); }
    let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); return g;
  }

  // ---------- 3D letters and marks ----------
  shapes(cmds) {
    const p = new T.ShapePath(); let i = 0;
    while (i < cmds.length) { const c = cmds[i++]; if (c === 'M') p.moveTo(cmds[i++], cmds[i++]); else if (c === 'L') p.lineTo(cmds[i++], cmds[i++]); else if (c === 'Q') { p.quadraticCurveTo(cmds[i], cmds[i + 1], cmds[i + 2], cmds[i + 3]); i += 4; } else if (c === 'C') { p.bezierCurveTo(cmds[i], cmds[i + 1], cmds[i + 2], cmds[i + 3], cmds[i + 4], cmds[i + 5]); i += 6; } }
    return p.toShapes();
  }
  extrude(key, shapes, depth, bevel) {
    if (!this.glyphs.has(key)) this.glyphs.set(key, this.keep(new T.ExtrudeGeometry(shapes(), { depth, bevelEnabled: true, bevelThickness: bevel * 1.500, bevelSize: bevel, bevelOffset: -bevel * .4, bevelSegments: 4, curveSegments: 7 })));
    return this.glyphs.get(key);
  }
  text(str, height, front, side) {
    const g = new T.Group(), k = height / S.cap; let x = 0; g.letters = [];
    for (const ch of String(str).toUpperCase()) {
      const d = S.glyphs[ch] || S.glyphs[' '];
      if (d[1].length) {
        const m = new T.Mesh(this.extrude('g' + ch, () => this.shapes(d[1]), 130, 17), [front, side]), o = new T.Group();
        m.position.set(-d[0] / 2, -S.cap / 2, -65); o.add(m); o.position.x = x + d[0] / 2; o.home = o.position.x; g.letters.push(o); g.add(o);
      }
      x += d[0] - 14;
    }
    g.letters.forEach((o) => { o.home -= x / 2; o.position.x = o.home; });
    g.scale.setScalar(k); g.size = [x * k, height]; g.k = k; return g;
  }
  mark(platform, size) {
    const g = new T.Group();
    if (platform === 'tiktok') {
      const geo = this.extrude('tiktok', () => this.shapes(S.logos.tiktok), 90, 12);
      for (const [m, x, y, z] of [[this.mat.cyan, -34, 26, -46], [this.mat.red, 34, -26, -46], [this.mat.white, 0, 0, 30]]) { const o = new T.Mesh(geo, m); o.position.set(x, y, z - 45); g.add(o); }
      g.scale.setScalar(size / 960);
    } else {
      const v = (a) => a.map(([x, y]) => new T.Vector2(x * 40 - 480, 480 - y * 40));
      const hole = [[20.571, 11.143], [17.143, 14.571], [13.714, 14.571], [10.714, 17.571], [10.714, 14.571], [6.857, 14.571], [6.857, 1.714], [20.571, 1.714]];
      const body = this.extrude('twitch', () => { const s = new T.Shape(v([[6, 0], [1.714, 4.286], [1.714, 19.714], [6.857, 19.714], [6.857, 24], [11.143, 19.714], [14.571, 19.714], [22.286, 12], [22.286, 0]])); s.holes.push(new T.Path(v(hole))); return [s]; }, 130, 14);
      const plate = this.extrude('twitchPlate', () => [new T.Shape(v(hole))], 60, 6);
      const bar = (x) => this.extrude('twitchBar' + x, () => [new T.Shape(v([[x, 4.714], [x + 1.715, 4.714], [x + 1.715, 9.857], [x, 9.857]]))], 40, 8);
      for (const [geo, m, z] of [[body, this.mat.purple, -65], [plate, this.mat.white, -50], [bar(11.571), this.mat.purple, 14], [bar(16.286), this.mat.purple, 14]]) { const o = new T.Mesh(geo, m); o.position.z = z; g.add(o); }
      g.scale.setScalar(size / 960);
    }
    return g;
  }

  // ---------- flat things: names, numbers, glows ----------
  sheet(w, h, tex) {
    const m = new T.Mesh(this.quad, new T.ShaderMaterial({
      uniforms: { map: { value: tex }, op: { value: 1 }, wipe: { value: 2 }, shine: { value: -2 }, box: { value: new T.Vector4(0, 0, 1, 1) }, soft: { value: 0 } }, transparent: true, depthWrite: false,
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform sampler2D map;uniform float op,wipe,shine,soft;uniform vec4 box;void main(){vec4 c=texture2D(map,box.xy+v*box.zw);
        c*=1.-smoothstep(wipe-.02,wipe+.09,v.x);float e=exp(-pow((v.x-wipe)*13.,2.))+.55*exp(-pow((v.x+v.y*.12-shine)*9.,2.));c.rgb+=c.a*e;
        if(soft>0.)c*=smoothstep(0.,soft,v.x)*smoothstep(0.,soft,1.-v.x)*smoothstep(0.,soft,1.-v.y);gl_FragColor=c*op;}`,
    }));
    m.scale.set(w, h, 1); m.u = m.material.uniforms; m.size = [w, h]; m.renderOrder = 5; return m;
  }
  canvas(w, h) { const c = document.createElement('canvas'), k = this.dpr * 1.25; c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const x = c.getContext('2d'); x.scale(k, k); x.textBaseline = 'middle'; x.lineJoin = 'round'; return [c, x]; }
  tex(c) { const t = new T.CanvasTexture(c); t.premultiplyAlpha = true; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; return t; }
  font(size, weight = 800) { return `${weight} ${size}px "Montserrat Hub","Segoe UI","Segoe UI Emoji",sans-serif`; }
  fit(x, text, size, max, weight) {
    x.font = this.font(size, weight); let w = x.measureText(text).width;
    if (w > max) { size = Math.max(size * .62, size * max / w); x.font = this.font(size, weight); w = x.measureText(text).width; }
    if (w > max) { const a = Array.from(text); while (a.length > 1 && x.measureText(a.join('') + '…').width > max) a.pop(); text = a.join('') + '…'; w = x.measureText(text).width; }
    return { text, size, w };
  }
  shadowed(x, draw) { x.save(); x.shadowColor = 'rgba(0,0,0,.85)'; x.shadowBlur = 18 * this.dpr; x.shadowOffsetY = 4 * this.dpr; draw(); x.restore(); draw(); }
  label(text, { size = 60, max = 800, color = '#fff', weight = 800, align = 'center' } = {}) {
    const f = this.fit(this.canvas(4, 4)[1], text, size, max, weight), pad = 26, w = f.w + pad * 2, h = f.size * 1.5 + pad, [c, x] = this.canvas(w, h);
    x.font = this.font(f.size, weight); this.shadowed(x, () => { x.fillStyle = color; x.fillText(f.text, pad, h / 2); });
    const m = this.sheet(w, h, this.tex(c)); m.off = align === 'left' ? w / 2 - pad : 0; return m;
  }
  counter(value, unit, { size = 80, rank = 1, align = 'center', max = 640 } = {}) {
    const probe = this.canvas(4, 4)[1], small = size * .56, tint = { 1: ['#fff7cf', '#ffc933', '#e08a00'], 2: ['#ffffff', '#d5dee9', '#93a1b3'], 3: ['#ffe3cc', '#f0a066', '#b85f22'] }[rank];
    probe.font = this.font(size, 900); const nw = probe.measureText(num(value)).width; probe.font = this.font(small, 800); const uw = probe.measureText(' ' + unit).width;
    const k = Math.min(1, max / (nw + uw)), pad = 26, w = (nw + uw) * k + pad * 2, h = size * 1.4 * k + pad, [c, x] = this.canvas(w, h), base = x.getTransform();
    const m = this.sheet(w, h, this.tex(c)); let shown = -1;
    m.set = (v) => {
      v = Math.round(v); if (v === shown) return; shown = v; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.setTransform(base);
      const g = x.createLinearGradient(0, h * .2, 0, h * .8); tint.forEach((s, i) => g.addColorStop(i / 2, s));
      x.font = this.font(size * k, 900); const now = x.measureText(num(v)).width, left = align === 'left' ? pad : (w - now - uw * k) / 2;
      this.shadowed(x, () => { x.font = this.font(size * k, 900); x.fillStyle = g; x.fillText(num(v), left, h / 2); x.font = this.font(small * k, 800); x.fillStyle = '#fff'; x.fillText(' ' + unit, left + now, h / 2 + size * k * .13); });
      m.material.uniforms.map.value.needsUpdate = true;
    };
    m.set(value); m.off = align === 'left' ? w / 2 - pad : 0; return m;
  }
  letterFace(name, d) {
    const [c, x] = this.canvas(d, d); let h = 0; for (const ch of name) h = (h * 31 + ch.codePointAt(0)) % 360;
    const g = x.createLinearGradient(0, 0, d, d); g.addColorStop(0, `hsl(${h} 78% 58%)`); g.addColorStop(1, `hsl(${(h + 40) % 360} 80% 26%)`); x.fillStyle = g; x.fillRect(0, 0, d, d);
    x.font = this.font(d * .52, 900); x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText((Array.from(name.replace(/[^\p{L}\p{N}]/gu, ''))[0] || '?').toUpperCase(), d / 2, d * .54); return c;
  }
  image(url) {
    if (!url) return Promise.resolve(null);
    return this.imgs[url] = this.imgs[url] || new Promise((ok) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.referrerPolicy = 'no-referrer'; const t = setTimeout(() => ok(null), 5000); i.onload = () => { clearTimeout(t); ok(i); }; i.onerror = () => { if (/^https:/.test(url) && !i.again) { i.again = true; i.src = '/face?u=' + encodeURIComponent(url); } else { clearTimeout(t); ok(null); } }; i.src = url; });
  }
  // Light only ever adds to what is behind it, so glows look like light in the room.
  light(color, w, h, body, extra = {}) {
    const m = new T.Mesh(this.quad, new T.ShaderMaterial({ uniforms: { col: { value: new T.Color(color).convertLinearToSRGB() }, op: { value: 1 }, k: { value: 0 }, ...extra }, transparent: true, depthWrite: false,
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
      vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform vec3 col;uniform float op,k;void main(){float a=0.;${body}gl_FragColor=vec4(col*a*op,0.);}` }));
    m.scale.set(w, h, 1); m.u = m.material.uniforms; m.renderOrder = -5; return m;
  }
  glow(color, d) { return this.light(color, d, d, 'float d=length(v);a=pow(max(0.,1.-d),2.4);'); }
  shock(color, d) { const m = this.light(color, d, d, 'float d=length(v);a=exp(-pow((d-k*.92)*mix(26.,60.,k),2.))+.25*smoothstep(0.,k*.92,d)*step(d,k*.92);a*=pow(1.-k,1.3)*step(.001,k);'); m.renderOrder = 6; return m; }
  rays(color, d) { const m = this.light(color, d, d, 'float d=length(v),g=atan(v.y,v.x);a=pow(.5+.5*sin(g*9.+k),3.)*.6+pow(.5+.5*sin(g*14.-k*1.6),5.)*.5;a*=smoothstep(.12,.3,d)*pow(max(0.,1.-d),1.5);'); return m; }
  shade(d, op) { const m = new T.Mesh(this.quad, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;void main(){gl_FragColor=vec4(0.,0.,0.,${op.toFixed(2)}*(1.-smoothstep(.15,1.,length(v))));}` })); m.scale.set(d, d, 1); m.renderOrder = 1; return m; }

  // Foil and sparks fly out of a hit. The graphics card works out where each piece is from the time alone.
  pieces(count, colors, seed, spark) {
    const g = new T.InstancedBufferGeometry(); g.index = this.quad.index; g.setAttribute('position', this.quad.attributes.position);
    const R = seeded(seed), V = [], W = [], C = [], c = new T.Color();
    for (let i = 0; i < count; i++) { const a = R() * TAU, s = spark ? 700 + R() * 1900 : 500 + R() * 1500; V.push(Math.cos(a) * s, Math.sin(a) * s * (spark ? 1 : .8) + (spark ? 0 : 520), (R() - .35) * s * .7); W.push(R(), R(), R(), R()); c.setHex(colors[i % colors.length]).convertLinearToSRGB(); C.push(c.r, c.g, c.b); }
    g.setAttribute('vel', new T.InstancedBufferAttribute(new Float32Array(V), 3)); g.setAttribute('rnd', new T.InstancedBufferAttribute(new Float32Array(W), 4)); g.setAttribute('tint', new T.InstancedBufferAttribute(new Float32Array(C), 3)); g.instanceCount = count;
    const blend = spark ? { blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, transparent: true, depthWrite: false } : { blendDst: T.OneMinusSrcAlphaFactor, transparent: true };
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { t: { value: -1 } }, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, ...blend,
      vertexShader: spark
        ? `attribute vec3 vel;attribute vec4 rnd;attribute vec3 tint;uniform float t;varying vec3 c;varying float a;void main(){float k=3.2,e=exp(-k*t);vec3 p=vel*(1.-e)/k;p.y-=260.*t*t;vec2 d=normalize(vel.xy*e+vec2(0.,-520.*t)+.001);float l=(14.+length(vel)*e*.075)*(.6+rnd.x);
            p.xy+=d*position.y*l+vec2(-d.y,d.x)*position.x*(2.500+rnd.y*3.500);a=max(0.,1.-t/(.5+rnd.z*.9));c=tint*1.500;gl_Position=t<0.?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p,1.);}`
        : `attribute vec3 vel;attribute vec4 rnd;attribute vec3 tint;uniform float t;varying vec3 c;varying float a;mat3 rot(vec3 u,float g){float s=sin(g),o=cos(g),i=1.-o;return mat3(o+u.x*u.x*i,u.x*u.y*i-u.z*s,u.x*u.z*i+u.y*s,u.y*u.x*i+u.z*s,o+u.y*u.y*i,u.y*u.z*i-u.x*s,u.z*u.x*i-u.y*s,u.z*u.y*i+u.x*s,o+u.z*u.z*i);}
            void main(){float k=2.3,e=exp(-k*t);vec3 p=vel*(1.-e)/k;p.y-=(150.+120.*rnd.x)*max(0.,t-.25)*min(t,2.500);p.x+=sin(t*(2.+rnd.y*3.)+rnd.z*6.3)*36.*min(t,1.);
            mat3 m=rot(normalize(rnd.xyz-.5),t*(5.+rnd.w*9.)+rnd.x*6.3);vec3 n=m*vec3(0.,0.,1.);float g=abs(dot(n,normalize(vec3(.3,.6,.8))));c=tint*(.32+.75*g)+vec3(1.4)*pow(g,14.);
            p+=m*(position*vec3(13.+rnd.y*12.,20.+rnd.z*16.,1.));a=1.;gl_Position=t<0.||t>7.?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: spark ? 'varying vec3 c;varying float a;void main(){gl_FragColor=vec4(c*a,0.);}' : 'varying vec3 c;varying float a;void main(){gl_FragColor=vec4(c,1.);}' }));
    m.frustumCulled = false; m.renderOrder = spark ? 7 : 4; m.u = m.material.uniforms; return m;
  }

  // solo: the MVP's big picture. 'plain': a ring with no number and no crown.
  medal(p, rank, R, platform, solo) {
    const plain = solo === 'plain', first = rank === 1 && !plain, px = solo === true ? 640 : 360, g = new T.Group(), spin = new T.Group(), m = this.mat[rank]; g.add(spin);
    spin.add(new T.Mesh(this.ringGeo, m)); const beads = new T.InstancedMesh(this.bead, m, 56), M = new T.Matrix4(); for (let i = 0; i < 56; i++) beads.setMatrixAt(i, M.makeTranslation(Math.cos(i / 56 * TAU) * .885, Math.sin(i / 56 * TAU) * .885, .07)); spin.add(beads);
    const face = this.sheet(1, 1, this.tex(this.letterFace(p.name, px))); face.geometry = this.disc; face.scale.set(1, 1, 1); face.position.z = .03; face.material.depthWrite = true; face.renderOrder = 0; spin.add(face);
    // CircleGeometry has its own uv, so the picture fills the whole disc.
    this.loads.push(Promise.all([this.image(solo === true && p.big), this.image(p.avatar)]).then(([big, small]) => { const img = big || small; if (!img) return; const D = px, [c, x] = this.canvas(D, D), s = Math.min(img.width, img.height); x.imageSmoothingQuality = 'high'; x.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, D, D); face.u.map.value = this.tex(c); }));
    const back = new T.Mesh(this.disc, m); back.rotation.y = Math.PI; back.position.z = -.05; spin.add(back);
    const badge = new T.Group(), d = this.text(String(rank), .74, this.letters[rank], m); d.position.z = .34; const sh = this.shade(1.25, .85); sh.position.z = .2; badge.add(sh, d); badge.position.set(-.76, -.68, 0); if (!solo) g.add(badge);
    const tag = new T.Group(), lg = this.mark(platform, .42), back2 = new T.Mesh(this.disc, platform === 'tiktok' ? this.mat.ink : this.mat.purple); back2.scale.setScalar(.4); lg.position.z = .1; tag.add(back2, lg); tag.position.set(.74, -.66, .2); if (platform === 'twitch') { lg.children[0].material = this.mat.white; lg.children[1].visible = false; lg.children[2].material = lg.children[3].material = this.mat.white; } g.add(tag);
    let crown = null;
    if (first) {
      crown = new T.Group(); crown.add(new T.Mesh(this.crownGeo, m)); const jewels = [this.mat.heart, this.mat.cyan, this.mat.purple];
      for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU, ball = new T.Mesh(this.bead, m); ball.scale.setScalar(2.500); ball.position.set(Math.sin(a) * .572, .85, Math.cos(a) * .572); const j = new T.Mesh(this.gem, jewels[i % 3]); j.position.set(Math.sin(a) * .515, .15, Math.cos(a) * .515); j.scale.set(1, 1.25, 1); crown.add(ball, j); }
      const base = new T.Mesh(this.keep(new T.TorusGeometry(.5, .035, 12, 80)), m); base.rotation.x = Math.PI / 2; crown.add(base); g.add(crown);
    }
    g.scale.setScalar(R); g.R = R;
    g.pose = (lt, t0) => {
      const k = seg(lt, t0, t0 + .8), a = lt - t0; g.visible = k > 0; if (!g.visible) return;
      g.scale.setScalar(R * (first ? mix(2.2, 1, outExpo(seg(lt, t0, t0 + .34))) * mix(.2, 1, outCubic(seg(lt, t0, t0 + .2))) : outBack(k)));
      g.position.z = first ? 0 : mix(-1800, 0, outExpo(k));
      spin.rotation.y = (1 - outCubic(k)) * Math.PI * (first ? 4 : 2) + Math.sin(a * 1.25) * .3; spin.rotation.x = Math.sin(a * .9 + 1) * .12;
      const b = outBack(seg(lt, t0 + .45, t0 + .8), 2.500); badge.scale.setScalar(Math.max(.001, b)); d.rotation.y = Math.sin(a * 1.6) * .45; tag.scale.setScalar(Math.max(.001, outBack(seg(lt, t0 + .55, t0 + .9)))); lg.rotation.y = Math.sin(a * 1.1 + 2) * .4;
      if (crown) { const c = seg(lt, t0 + .55, t0 + 1.25); crown.visible = c > 0; crown.position.set(0, mix(3.4, .9, bounce(c)), .12); crown.rotation.set(.3 + .05 * Math.sin(a * 1.4), a * .5 + (1 - c) * 5, -.1 + (1 - c) * .5 + Math.sin(a * 1.1) * .03); }
      face.u.shine.value = ((a * .45) % 2.4) - .6;
    };
    return g;
  }

  // ---------- the animation beside each person ----------
  swarm(geo, mats, count, seed, box, size) {
    // Things that keep floating up: hearts, gifts, gems.
    const R = seeded(seed), items = [], g = new T.Group();
    for (let i = 0; i < count; i++) { const o = geo(i); const z = -30 - R() * 220; items.push({ o, x: (R() - .5) * box[0], z, s: mix(size[0], size[1], R() ** 1.6), per: 2.6 + R() * 2.2, ph: R(), sway: 14 + R() * 34, spin: (R() - .5) * 3 }); g.add(o); }
    g.run = (a) => { for (const p of items) { const k = a / p.per - p.ph * 1.1, f = k - Math.floor(k), on = k > 0; p.o.visible = on; if (!on) continue; const s = p.s * Math.sin(Math.min(1, f * 5) * Math.PI / 2) * (1 - seg(f, .82, 1)); p.o.scale.setScalar(Math.max(.001, s)); p.o.position.set(p.x + Math.sin(f * 7 + p.ph * 9) * p.sway, -box[1] / 2 + f * box[1], p.z); p.o.rotation.set(Math.sin(f * 5 + p.ph * 7) * .3, p.o.flat ? 0 : Math.sin(f * 6 + p.spin) * .9, Math.sin(f * 8 + p.ph * 6) * .35); } };
    return g;
  }
  heartGeo() { return this.extrude('heart', () => { const s = new T.Shape(); s.moveTo(0, -44); s.bezierCurveTo(-18, -28, -52, -4, -52, 22); s.bezierCurveTo(-52, 42, -38, 52, -25, 52); s.bezierCurveTo(-12, 52, -3, 44, 0, 34); s.bezierCurveTo(3, 44, 12, 52, 25, 52); s.bezierCurveTo(38, 52, 52, 42, 52, 22); s.bezierCurveTo(52, -4, 18, -28, 0, -44); return [s]; }, 14, 13); }
  bubble(platform, flip) {
    const g = new T.Group(), geo = this.extrude('bubble', () => { const s = new T.Shape(); s.moveTo(-62, 46); s.lineTo(62, 46); s.quadraticCurveTo(98, 46, 98, 8); s.quadraticCurveTo(98, -32, 62, -32); s.lineTo(-18, -32); s.lineTo(-58, -66); s.lineTo(-52, -32); s.lineTo(-62, -32); s.quadraticCurveTo(-98, -32, -98, 8); s.quadraticCurveTo(-98, 46, -62, 46); return [s]; }, 18, 9);
    g.add(new T.Mesh(geo, platform === 'twitch' ? this.mat.purple : this.mat.white)); if (flip) g.children[0].scale.x = -1; const t = this.text('YAP', 42, platform === 'twitch' ? this.mat.white : this.mat.ink, platform === 'twitch' ? this.mat.white : this.mat.ink); t.position.set(0, 7, 34); g.add(t); return g;
  }
  yaps(platform, rank, R, inner) {
    const g = new T.Group(), spots = this.seat && this.tall ? (rank === 1 ? [[1.3, .92, .56], [-1.25, .98, .5], [1.58, .08, .42], [-1.55, .02, .4]] : [[0, 1.7, .55]]) : this.seat && rank === 1 ? [[1.62, .62, .82], [1.5, -.38, .62], [-.98, 1.16, .46], [1.95, .12, .42]] : this.seat ? [[-this.seat * 1.4, 1, .62]] : rank === 1 ? [[1.62, .62, .82], [1.5, -.38, .62], [-1.3, .72, .5], [2.050, .1, .42], [-1.35, -.1, .4]] : this.tall ? [[rank === 2 ? -1.2 : 1.2, 1.15, .62]] : [[(R + 300) / R, 1.02, .62], [(R + 425) / R, .62, .44]];
    const list = spots.map(([x, y, s]) => { const left = x * inner < 0, b = this.bubble(platform, left); b.position.set(x * inner * R, y * R, 60); b.s = s * (rank === 1 ? R / 105 : 1); g.add(b); return b; });
    g.run = (a) => list.forEach((b, i) => { const k = a - i * .26; if (k < 0) { b.visible = false; return; } b.visible = true; const f = k % 2.4, pop = outBack(seg(f, 0, .28), 3) * (1 - seg(f, 2.12, 2.36)); b.scale.setScalar(Math.max(.001, b.s * pop)); b.rotation.set(0, Math.sin(k * 2 + i) * .35, (i % 2 ? .12 : -.12) + Math.sin(k * 9) * .05 * (1 - seg(f, 0, .8))); b.position.y = spots[i][1] * R + f * 9; });
    return g;
  }
  giftBox(s) {
    const g = new T.Group(), box = (w, h, d, m, y, par) => { const o = new T.Mesh(this.keep(new T.BoxGeometry(w, h, d)), m); o.position.y = y; par.add(o); return o; }, lid = new T.Group(), silver = this.ribbon;
    box(1, .72, 1, this.wrap, -.14, g); box(.2, .73, 1.02, silver, -.14, g); box(1.02, .73, .2, silver, -.14, g);
    box(1.1, .22, 1.1, this.wrap, 0, lid); box(.2, .23, 1.12, silver, 0, lid); box(1.12, .23, .2, silver, 0, lid);
    for (const d of [-1, 1]) { const b = new T.Mesh(this.keep(new T.TorusGeometry(.17, .055, 12, 40)), silver); b.scale.y = .8; b.position.set(d * .17, .24, 0); b.rotation.z = d * .5; lid.add(b); } g.add(lid);
    const beam = this.glow(0xb98cff, 2.6); beam.position.set(0, .35, -.1); g.add(beam);
    const logos = Array.from({ length: 5 }, () => { const o = this.mark('twitch', .34); g.add(o); return o; });
    g.scale.setScalar(s); g.run = (a) => { const f = a % 3.4, k = outBack(seg(f, .5, .85), 2.200) * (1 - outCubic(seg(f, 2.900, 3.300))); lid.position.set(k * .2, .33 + k * .3, 0); lid.rotation.z = -k * .3; g.rotation.set(.32, .6 + Math.sin(a * .8) * .35, 0); beam.u.op.value = k; const sq = f < .5 ? Math.sin(f * 40) * .02 : 0; g.scale.set(s * (1 + sq), s * (1 - sq), s);
      logos.forEach((o, i) => { const q = seg(f, .6 + i * .12, 2.300 + i * .12); o.visible = q > 0 && q < 1; o.position.set(Math.sin(i * 2.4) * q * .9, .3 + q * 1.3 - q * q * .4, .2 + Math.cos(i * 2.4) * .3); o.scale.setScalar(.34 / 960 * Math.sin(q * Math.PI)); o.rotation.y = q * 6 + i; }); };
    return g;
  }
  flat(imgPromise, size) { const m = this.sheet(1, 1, null); m.flat = true; m.visible = false; m.material.visible = false; const o = new T.Group(); o.add(m); o.flat = true; this.loads.push(imgPromise.then((src) => { if (!src) return; m.u.map.value = src.isTexture ? src : (src.tex = src.tex || this.imgTex(src)); m.material.visible = true; m.visible = true; })); o.scale.setScalar(size || 1); return o; }
  imgTex(img) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), k = 250 / Math.max(img.width, img.height); x.imageSmoothingQuality = 'high'; x.drawImage(img, 128 - img.width * k / 2, 128 - img.height * k / 2, img.width * k, img.height * k); return this.tex(c); }
  // A TikTok gift with its real animation: colour on one half of the video, see-through mask on the other.
  gift(id, size) {
    const m = this.sheet(size, size, null); m.visible = false; m.material.uniforms.a = { value: new T.Vector4() }; m.material.uniforms.c = { value: new T.Vector4() }; m.u.soft.value = this.seat ? .26 : .16;
    m.material.fragmentShader = 'varying vec2 v;uniform sampler2D map;uniform float op,soft;uniform vec4 c,a;void main(){vec3 x=texture2D(map,c.xy+v*c.zw).rgb;float m=texture2D(map,a.xy+v*a.zw).r*smoothstep(0.,.08,1.-v.y)*smoothstep(0.,.18,v.y)*op;float e=min(v.x,1.-v.x)+.05*sin(v.y*19.)+.03*sin(v.y*43.+1.);m*=smoothstep(.03,.03+soft,e);gl_FragColor=vec4(x*m,m);}';
    const clip = { video: null, m, from: 0, to: 0, tex: null };
    m.ready = (async () => {
      const [info, blob] = await Promise.all([fetch(`/gift/${id}.json`), fetch(`/gift/${id}.mp4`)].map(async (p, i) => { const r = await p; if (!r.ok) throw 0; return i ? r.blob() : r.json(); }));
      const v = document.createElement('video'), url = URL.createObjectURL(blob); this.trash.push(() => { v.pause(); v.removeAttribute('src'); URL.revokeObjectURL(url); }); v.muted = v.loop = v.playsInline = true; v.preload = 'auto'; v.src = url;
      await new Promise((ok, no) => { v.oncanplaythrough = ok; v.onerror = no; setTimeout(no, 8000); });
      const sq = ([x, y, w, h]) => { const s = Math.min(w, h); return new T.Vector4((x + (w - s) / 2 + 1) / info.w, 1 - (y + h) / info.h, (s - 2) / info.w, s / info.h); };   // the action sits in the bottom square
      m.u.c.value = sq(info.rgb); m.u.a.value = sq(info.a); clip.tex = new T.VideoTexture(v); clip.tex.minFilter = clip.tex.magFilter = T.LinearFilter; clip.tex.generateMipmaps = false; m.u.map.value = clip.tex; clip.video = v; this.clips.push(clip); return true;
    })().catch(() => false);
    this.loads.push(m.ready); m.clip = clip; return m;
  }

  // ---------- acts ----------
  // A sound at a moment of the show (credits-sound.js plays them): a swish as words fly in, a drum roll that ENDS at
  // that moment, the snare and cymbal it lands on, then people clapping.
  cue(t, name, gain = 1) { this.sounds.push({ t, name, gain }); }
  clap(t, gain) { this.cue(t, 'clap' + (this.acts.length % 3 + 1), gain); }
  hit(t, power) { this.hits.push([t, power]); }
  title(words, y, h) {
    // Slams in huge behind you, then flies up to become the heading.
    const pl = this.plat, W = this.W, H = this.H, g = new T.Group(), bare = pl === 'none' || pl === 'mvp', list = words.map((w) => this.text(w, 100, pl === 'mvp' ? this.letters[1] : this.letters.chrome, this.mat[pl] || this.mat[1]));
    const gap = 42, total = list.reduce((s, w) => s + w.size[0], 0) + gap * (words.length - 1) + (bare ? 0 : 150), k = Math.min(h / 100, (W - 120) / total); let x = -total * k / 2;
    const logo = bare ? null : this.mark(pl, 128 * k); if (logo) { logo.home = [x + 58 * k, y]; x += 150 * k; g.add(logo); }
    list.forEach((w, i) => { const big = Math.min(W * .95 / w.size[0], H * (this.tall ? .2 : .4) / 100); w.row = [x + w.size[0] * k / 2, y, k]; x += (w.size[0] + gap) * k; const step = Math.max(big * 100 * 1.16, 0); w.big = [0, (this.tall ? H * (this.seat ? .05 : .22) : 0) + (i ? -1 : 1) * (words.length > 1 ? step * .5 : 0), big]; g.add(w); });
    g.run = (lt) => {
      const f = inOut(seg(lt, 1.05, 1.6));
      list.forEach((w, i) => {
        const a = lt - i * .24, s = outExpo(seg(a, 0, .3)); w.visible = a > 0; w.position.set(mix(w.big[0], w.row[0], f), mix(w.big[1], w.row[1], f), mix(1250, 0, s)); w.scale.setScalar(w.k * mix(w.big[2], w.row[2], f)); w.rotation.x = (1 - s) * -.9 + Math.sin(f * Math.PI) * -.7;
        w.letters.forEach((l, j) => { l.rotation.y = Math.sin(lt * 1.7 - j * .5) * mix(.1, .3, f); l.position.y = Math.sin(lt * 2.1 - j * .55) * 45 * f; });
      });
      if (logo) { const b = outBack(seg(lt, 1.45, 1.9), 2); logo.visible = b > 0; logo.position.set(logo.home[0], logo.home[1], 0); logo.scale.setScalar(Math.max(.001, b) * 128 * k / 960); logo.rotation.y = Math.sin(lt * 1.3) * .5 + (1 - seg(lt, 1.45, 2.1)) * 6; }
    };
    return g;
  }
  podium(platform, words, people, kind, side) {
    const n = people.length, tall = this.tall, gift = kind === 'gift', t0 = this.at, g = new T.Group(), runs = [], look = LOOK[platform], seat = this.seat; if (seat && !tall) side = -seat;
    const start = 1.6, at = { 3: start, 2: n > 2 ? start + .8 : start, 1: n > 2 ? start + 2.300 : n > 1 ? start + 1.5 : start + .6 }, len = at[1] + (gift ? 6 : 4.8);
    const t = this.title(words, tall ? 815 : 432, tall ? 96 : 106); g.add(t); runs.push(t.run); this.hit(t0 + .06, 16); this.hit(t0 + .3, 24); this.cue(t0 + .2, 'swish', .9);
    const col = -side * 595, put = (o, x, y, z = 0) => { o.position.set(x + (o.off || 0), y, z); g.add(o); return o; };
    people.slice(0, 3).forEach((p, i) => {
      const rank = i + 1, a = at[rank], hero = rank === 1, info = this.describe(p, kind, platform);
      let R = hero ? (gift ? (tall ? 105 : 116) : (tall ? 165 : 186)) : tall ? 92 : gift ? 90 : rank === 2 ? 112 : 100;
      let pos = tall ? (hero ? (gift ? [-330, 205] : [0, 470]) : [rank === 2 ? -315 : 315, gift ? -80 : 10]) : hero ? (gift ? [side * 565 - 225, -222] : [side * 600, -6]) : [col - (gift ? 258 : 190), rank === 2 ? 130 : -175];
      let leftAlign = tall ? hero && gift : !hero || gift, nameX = leftAlign ? pos[0] + R + (gift && !hero ? 30 : 48) : pos[0], max = tall ? (hero ? (gift ? 560 : 900) : gift ? 340 : 420) : hero ? (gift ? 350 : 640) : gift ? 275 : 400;
      let ny = tall ? (hero ? (gift ? 245 : 235) : pos[1] - 150) : hero ? (gift ? -178 : -252) : pos[1] + 34, sizeN = hero ? (gift ? 58 : 68) : 46, sizeC = hero ? (gift ? 66 : 88) : 52;
      if (seat && tall) {
        if (gift) { if (hero) { R = 85; pos = [-405, 130]; nameX = -290; max = 420; ny = 160; sizeN = 50; sizeC = 58; } else { R = 62; pos = [295, rank === 2 ? 620 : 300]; nameX = 350; max = 280; ny = pos[1] - 98; sizeN = 38; sizeC = 42; } }
        else if (hero) { R = 140; pos = [0, 500]; max = 430; ny = 300; sizeN = 56; sizeC = 72; } else { R = 76; pos = [rank === 2 ? -385 : 385, 430]; nameX = pos[0]; max = 290; ny = pos[1] - 114; sizeN = 38; sizeC = 44; }
      } else if (seat && hero) { if (!gift) { pos = [side * 640, -6]; nameX = pos[0]; } }
      else if (seat) { R = gift ? 74 : 84; pos = [seat * 745 - (gift ? 65 : 0), rank === 2 ? 240 : -115]; leftAlign = false; nameX = seat * 745; max = 370; ny = pos[1] - R - 36; sizeN = 42; sizeC = 48; }
      const cy = ny - (hero ? (gift ? 72 : 92) : 62);
      const medal = this.medal(p, rank, R, platform); put(medal, pos[0], pos[1]); medal.position.z = 0;
      const nm = put(this.label(p.name, { size: sizeN, max, align: leftAlign ? 'left' : 'center' }), nameX, ny, 40), ct = put(this.counter(info.value, info.unit, { size: sizeC, rank, max, align: leftAlign ? 'left' : 'center' }), nameX, cy, 40);
      const sub = info.extra ? put(this.label(info.extra, { size: hero ? 34 : 28, max, weight: 700, color: 'rgba(255,255,255,.88)', align: leftAlign ? 'left' : 'center' }), nameX, cy - (hero ? 56 : 44), 40) : null;
      const halo = this.glow({ 1: 0xffb52e, 2: 0xaebfd4, 3: 0xe0803c }[rank], R * (hero ? 6.5 : 4)); put(halo, pos[0], pos[1], -60);
      const ray = hero ? put(this.rays(0xffc64a, R * 9), pos[0], pos[1], -70) : null;
      const fx = this.beside(p, kind, platform, rank, R, { x: pos[0], y: pos[1], side, col, hero }); if (fx) g.add(fx);
      const boom = a + (hero ? .3 : .22), rings = [this.shock(hero ? 0xffd56b : 0xffffff, R * (hero ? 11 : 5)), hero ? this.shock(look.a, R * 15) : null].filter(Boolean); rings.forEach((o) => put(o, pos[0], pos[1], 20));
      const spark = put(this.pieces(hero ? 190 : 46, hero ? [0xffd56b, 0xffffff, look.a, look.b] : [0xffffff, look.a], 7 * rank + this.acts.length * 31, true), pos[0], pos[1], 30);
      const foil = hero ? put(this.pieces(230, [0xffc42e, 0xffe58a, look.a, look.b, 0xffffff], 99 + this.acts.length, false), pos[0], pos[1], 10) : null;
      const gather = hero ? [0, 1, 2].map(() => put(this.shock(0xffd56b, R * 7), pos[0], pos[1], 0)) : [];
      this.hit(t0 + boom, hero ? 46 : 14); if (hero) { this.flashes.push([t0 + boom, .42]); this.cue(t0 + boom, 'roll', .8); this.cue(t0 + boom, 'crash', 1); this.clap(t0 + boom + .15, 1); }
      runs.push((lt) => {
        medal.pose(lt, a); const q = lt - boom;
        nm.u.wipe.value = mix(-.12, 1.3, outCubic(seg(lt, a + .3, a + .85))); ct.u.wipe.value = mix(-.12, 1.3, outCubic(seg(lt, a + .42, a + .9))); if (sub) sub.u.wipe.value = mix(-.12, 1.3, outCubic(seg(lt, a + .7, a + 1.2)));
        ct.set(info.value * outCubic(seg(lt, a + .4, a + (hero ? 1.9 : 1.4)))); const pulse = hero ? 1 + .14 * Math.exp(-7 * Math.max(0, lt - a - 1.9)) * (lt > a + 1.9 ? 1 : 0) : 1; ct.scale.set(ct.size[0] * pulse, ct.size[1] * pulse, 1); nm.u.shine.value = ct.u.shine.value = ((lt - a) * .5 % 2.6) - .8;
        halo.u.op.value = (hero ? .62 * seg(lt, a - .7, a) : 0) + (q > 0 ? (hero ? .15 : .55) + .9 * Math.exp(-3 * q) : 0); if (ray) { ray.u.op.value = .75 * seg(lt, a + .2, a + .8); ray.u.k.value = lt * .7; }
        rings.forEach((o, j) => { o.u.k.value = q > j * .1 ? outCubic(seg(q, j * .1, j * .1 + (hero ? 1.1 : .7))) * .999 : 0; }); spark.u.t.value = q; if (foil) foil.u.t.value = q;
        gather.forEach((o, j) => { const s = seg(lt, a - .75 + j * .2, a - .2 + j * .15); o.u.k.value = s > 0 && s < 1 ? (1 - s) * .8 + .01 : 0; });
        if (fx) fx.run(lt - a, lt);
      });
    });
    return this.act(words.join(' '), platform, len, g, runs);
  }
  describe(p, kind, platform) {
    if (kind === 'like') return { value: p.likes, unit: word(p.likes, 'like') };
    if (kind === 'yap') return { value: p.messages, unit: word(p.messages, 'chat') };
    if (platform === 'tiktok') return p.coins ? { value: p.coins, unit: word(p.coins, 'coin'), extra: p.best && p.best.name } : { value: p.gifts, unit: word(p.gifts, 'gift'), extra: p.best && p.best.name };
    return p.giftedSubs ? { value: p.giftedSubs, unit: 'gifted ' + word(p.giftedSubs, 'sub'), extra: p.bits ? `and ${num(p.bits)} ${word(p.bits, 'bit')}` : '' } : { value: p.bits, unit: word(p.bits, 'bit') };
  }
  beside(p, kind, platform, rank, R, s) {
    const g = new T.Group(), seed = rank * 17 + this.acts.length * 5, hero = s.hero, tall = this.tall;
    if (kind === 'like') { const h = this.swarm(() => new T.Mesh(this.heartGeo(), this.mat.heart), null, hero ? 34 : 9, seed, hero ? [R * 4.6, R * 5.2] : [R * 2.8, R * 3], hero ? [.28, 1.05] : [.16, .42]); g.position.set(s.x, s.y, -40); g.add(h); g.run = (a) => { g.visible = a > .25; h.run(a - .25); }; return g; }
    if (kind === 'yap') { const y = this.yaps(platform, rank, R, hero && !tall ? -s.side : 1); g.position.set(s.x, s.y, 0); g.add(y); g.run = (a) => { g.visible = a > .5; y.run(a - .5); }; return g; }
    const spot = this.seat && !hero ? (tall ? [s.x + 130, s.y + 10, 150] : [s.x + 150, s.y + 12, 170]) : this.seat && tall ? [-190, 480, 600] : tall ? (hero ? [0, 525, 760] : [s.x + (rank === 2 ? 110 : 95), s.y + 88, 230]) : hero ? [s.side * 575, 118, 800] : [s.col + 262, s.y + 4, 250];
    const settle = (o, size, box) => (a) => { const k = outBack(seg(a, .05, .5), 1.2), f = hero ? inOut(seg(a, 2.500, 3.300)) : 1, big = hero ? mix(box ? 1.2 : tall ? 1.3 : 1.62, 1, f) : 1; o.position.set(mix(tall ? 0 : spot[0] * (box ? .8 : .42), spot[0], f), mix(box ? spot[1] - 20 : tall ? 380 : 40, spot[1], f), box ? -420 : hero ? -140 : -90); o.scale.setScalar(Math.max(.001, size * k * big)); };
    if (platform === 'twitch' && p.giftedSubs) { const b = this.giftBox(1), place = settle(g, spot[2] * .36, true); g.add(b); g.run = (a) => { g.visible = a > 0; if (a > 0) { place(a); b.run(a); } }; return g; }
    const url = platform === 'twitch' ? `/cheer/${[10000, 5000, 1000, 100, 1].find((t) => p.bits >= t) || 1}.gif` : p.best && p.best.icon;
    const many = () => { const src = platform === 'twitch' ? this.gif(url) : this.image(url), w = spot[2], main = this.flat(src), sw = this.swarm(() => this.flat(src), null, hero ? 22 : 6, seed, [w * 1.15, w * 1.3], hero ? [54, 150] : [28, 66]); const o = new T.Group(); o.add(sw, main); o.run = (a) => { sw.run(a); main.position.set(0, Math.sin(a * 2.2) * 14, 30); main.rotation.z = Math.sin(a * 1.7) * .16; main.scale.setScalar(w * (hero ? .4 : .5) * (1 + .05 * Math.sin(a * 4.4))); }; return o; };
    if (platform === 'tiktok' && p.best && p.best.effect) {
      const v = this.gift(p.best.effect, 1), place = settle(v, spot[2]); g.add(v); v.clip.from = this.at; let alt = null; this.loads.push(v.ready.then((ok) => { if (!ok && p.best.icon) { alt = many(); g.add(alt); return Promise.all(this.loads.slice(-30)); } }));
      const t0 = this.at; g.run = (a, lt) => { g.visible = a > 0; if (a <= 0) return; if (alt) { settle(alt, 1)(a); alt.run(a); return; } v.visible = !!v.clip.video; v.clip.from = t0 + lt - a; place(a); }; return g;
    }
    if (!url) return null; const o = many(), place = settle(o, 1); g.add(o); g.run = (a) => { g.visible = a > 0; if (a > 0) { place(a); o.run(a); } }; return g;
  }
  gif(url) {
    // Twitch's own cheer gems, played frame by frame.
    return this.imgs['gif' + url] = this.imgs['gif' + url] || (async () => {
      const d = new ImageDecoder({ data: await (await fetch(url)).arrayBuffer(), type: 'image/gif' }); await d.tracks.ready; const n = d.tracks.selectedTrack.frameCount, frames = []; for (let i = 0; i < n; i++) { const { image } = await d.decode({ frameIndex: i }); const c = document.createElement('canvas'); c.width = image.displayWidth; c.height = image.displayHeight; c.getContext('2d').drawImage(image, 0, 0); image.close(); frames.push(c); }
      const c = document.createElement('canvas'); c.width = c.height = 224; const x = c.getContext('2d'), t = this.tex(c); let shown = -1; const show = (i) => { if (i === shown) return; shown = i; x.clearRect(0, 0, 224, 224); x.imageSmoothingQuality = 'high'; x.drawImage(frames[i], 0, 0, 224, 224); t.needsUpdate = true; }; show(0); this.ticks.push((s) => show(Math.floor(s * 20) % n)); return t;
    })().catch(() => this.image(url));
  }
  words(lines, plat, len, name, sub, chips) {
    // Whole-screen metal lettering: opening and closing.
    const g = new T.Group(), runs = [], tall = this.tall, W = this.W, h = Math.min(tall ? 215 : 275, 620 / lines.length), seat = this.seat, top = tall ? (seat ? 290 : 640) : lines.length > 1 ? 250 : 150;
    lines.forEach((l, i) => { const w = this.text(l, h, this.letters.chrome, this.mat[plat]), fit = Math.min(1, W * .94 / w.size[0]); w.scale.multiplyScalar(fit); w.position.y = top - i * (h * fit * 1.17); g.add(w); let j0 = lines.slice(0, i).join('').replace(/ /g, '').length;
      runs.push((lt) => w.letters.forEach((o, j) => { const a = seg(lt, .25 + (j0 + j) * .07, .95 + (j0 + j) * .07), e = outBack(a, 1.3); o.visible = a > 0; o.position.y = (1 - e) * 1500 / h * 190; o.position.z = (1 - outCubic(a)) * 1600; o.rotation.set((1 - e) * 1.8, Math.sin(lt * 1.3 - (j + i * 2) * .42) * .24 * a + (1 - e) * 1.2, 0); })); w.letters.forEach((o, j) => { if (j % 2 === 0) this.hit(this.at + .7 + (j0 + j) * .07, 7); }); });
    const under = top - lines.length * h * 1.12 + (tall ? 20 : -5);
    const w0 = (sub || '').split(/\s+/).filter(Boolean), half = Math.ceil(w0.length / 2);
    for (const [i, part] of (tall || w0.length < 2 ? [sub] : [w0.slice(0, half).join(' '), w0.slice(half).join(' ')]).entries()) if (part) { const s = this.label(part, { size: tall ? 54 : 66, max: tall ? 940 : 480, color: this.opts.accent, weight: 900 }); s.position.set(tall ? 0 : seat ? -seat * 640 : (i ? 1 : -1) * (W / 2 - 130 - 230), seat ? (tall ? top + 180 : under + 24 - i * 78) : under, 60); g.add(s); runs.push((lt) => { s.u.wipe.value = mix(-.12, 1.3, outCubic(seg(lt, 1.5, 2.2))); s.u.shine.value = (lt * .5 % 2.4) - .7; }); }
    (chips || []).forEach(([p, text], i) => { const o = new T.Group(), m = this.mark(p, 104), l = this.label(text, { size: tall ? 56 : 50, max: tall ? 760 : seat ? 385 : 460, align: 'left' }); m.position.x = 0; l.position.set(86 + l.off, 0, 20); o.add(m, l); const w = 86 + l.size[0], x = tall ? -w / 2 + 40 : (seat ? seat < 0 : i) ? W / 2 - 130 - w + 70 : -W / 2 + 135; o.position.set(x, seat ? (tall ? top + 185 + (chips.length - 1 - i) * 125 : under + 30 - i * 108) : under - (tall ? i * 130 : 0), 40); g.add(o); runs.push((lt) => { const e = outBack(seg(lt, 1.5 + i * .2, 2.1 + i * .2)); o.scale.setScalar(Math.max(.001, e)); m.rotation.y = Math.sin(lt * 1.2 + i) * .5; l.u.shine.value = (lt * .4 % 2.4) - .7; }); });
    const foil = this.pieces(200, [0xffc42e, LOOK[plat].a, 0xffffff, LOOK[plat].b], 5 + this.acts.length, false), sp = this.pieces(150, [0xffffff, LOOK[plat].a], 9, true); foil.position.y = sp.position.y = tall ? 400 : 60; g.add(foil, sp); const b = .8 + lines.join('').replace(/ /g, '').length * .07; this.hit(this.at + b, 30); this.flashes.push([this.at + b, .3]); this.cue(this.at + b, 'crash', .8); if (this.acts.length) this.cue(this.at + b + .1, 'cheer', .9); else this.clap(this.at + b + .15, .9); runs.push((lt) => { foil.u.t.value = sp.u.t.value = lt - b; });
    return this.act(name, plat, len, g, runs);
  }
  bumper(platform, handle) {
    const g = new T.Group(), runs = [], tall = this.tall, look = LOOK[platform], logo = this.mark(platform, tall ? 460 : 500), seat = this.seat, L = tall ? [0, seat ? 600 : 560] : [seat ? -seat * 620 : -620, 60]; g.add(logo);
    const w = this.text(platform, tall ? 170 : 205, this.letters.chrome, this.mat[platform]); w.position.set(tall ? 0 : seat ? seat * 285 : 345, tall ? (seat ? 290 : 190) : seat ? 300 : handle ? 105 : 60, 0); g.add(w); const gl = [this.glow(look.a, 1500), this.glow(look.b, 1300)]; gl[0].position.set(L[0] - 120, L[1] + 60, -200); gl[1].position.set(L[0] + 160, L[1] - 80, -200); g.add(...gl);
    const h = handle ? this.label(handle, { size: 66, max: seat && !tall ? 370 : 520 }) : null; if (h) { h.position.set(tall ? 0 : seat ? seat * 690 : 590, w.position.y - (tall ? (seat ? 140 : 165) : 185), 40); g.add(h); }
    const ring = [this.shock(look.a, 2300), this.shock(look.b, 1700)], sp = this.pieces(220, [look.a, look.b, 0xffffff], 77, true); ring.forEach((r) => { r.position.set(L[0], L[1], 10); g.add(r); }); sp.position.set(L[0], L[1], 20); g.add(sp); this.hit(this.at + .5, 40); this.flashes.push([this.at + .5, .34]); this.cue(this.at + .34, 'swoosh', 1);
    runs.push((lt) => { const k = outExpo(seg(lt, 0, .62)); logo.position.set(L[0], L[1], mix(1500, 0, k)); logo.rotation.y = (1 - outCubic(seg(lt, 0, 1))) * -9 + Math.sin(lt * 1.5) * .35; logo.rotation.z = (1 - k) * .8;
      w.letters.forEach((o, j) => { const a = seg(lt, .45 + j * .05, .95 + j * .05), e = outBack(a, 2); o.visible = a > 0; o.scale.setScalar(Math.max(.001, e)); o.rotation.y = (1 - e) * 2.500 + Math.sin(lt * 1.8 - j * .5) * .25; });
      if (h) h.u.wipe.value = mix(-.12, 1.3, outCubic(seg(lt, .9, 1.4))); const q = lt - .5; gl.forEach((x, i) => { x.u.op.value = q > 0 ? .55 + .7 * Math.exp(-3 * q) + .08 * Math.sin(lt * 5 + i * 2) : 0; }); ring.forEach((r, i) => { r.u.k.value = q > i * .09 ? outCubic(seg(q, i * .09, 1 + i * .09)) * .999 : 0; }); sp.u.t.value = q; });
    return this.act(platform === 'tiktok' ? 'TikTok' : 'Twitch', platform, 2.700, g, runs);
  }
  roll(platform, sections) {
    // New follows, subs, raids and everyone else, rolling up on two walls either side of you.
    const g = new T.Group(), tall = this.tall, few = sections.reduce((k, x) => k + x.people.length, 0) <= 14, zoom = few ? 1.22 : 1, wide2 = (tall ? (this.seat ? 465 : 490) : 590) / zoom, slim = !tall && this.seat ? 345 / zoom : wide2, chips = [], cols = [0, 1].map((i) => { const c = new T.Group(); c.w = !tall && this.seat === (i ? 1 : -1) ? slim : wide2; c.position.x = (i ? 1 : -1) * (tall ? 262 : c.w === wide2 ? 575 : 752); c.rotation.y = (i ? -1 : 1) * (tall ? .1 : .26); c.scale.setScalar(zoom); c.h = 0; g.add(c); return c; });
    const heads = sections.map((s) => this.text(s.title, 100, this.letters.chrome, this.mat[platform])), kAll = Math.min(.66, ...heads.map((h) => wide2 / h.size[0]));
    for (const [n, s] of sections.entries()) {
      // A long list fills both walls; a short one goes on whichever has more room.
      const wide = s.people.length > (s.quiet ? 18 : 8), c = wide || cols[0].h <= cols[1].h ? cols[0] : cols[1]; if (wide) c.h = Math.max(cols[0].h, cols[1].h); let y = c.h; const head = heads[n], k = Math.min(kAll, c.w * (c.w === wide2 ? 1 : .84) / head.size[0]), colW = c.w; head.scale.multiplyScalar(k); head.position.set(-colW / 2 + head.size[0] * k / 2, -y - 40, 20); c.add(head); chips.push({ o: head, y: y + 40, c, head: head.scale.x }); y += 112;
      const line = s.quiet ? 58 : 84, top = y, all = s.people.slice(0, s.max).concat(s.people.length > s.max ? [{ more: `and ${num(s.people.length - s.max)} more` }] : []), half = Math.ceil(all.length / 2), home = c;
      for (const [c, part] of wide ? [[cols[0], all.slice(0, half)], [cols[1], all.slice(half)]] : [[home, all]]) { let x = 0, y = top, row = []; const colW = c.w, push = () => { if (wide && c === cols[1]) row.forEach((o) => { o.position.x += colW - x; }); row = []; }; for (const p of part) { const o = this.chip(p, s, colW, platform, tall || c.w !== wide2); if (x && x + o.size[0] > colW) { push(); x = 0; y += line; } row.push(o); o.position.set(-colW / 2 + x + o.size[0] / 2, -y - line / 2 + 10, 0); c.add(o); chips.push({ o, y: y + line / 2, c }); x += o.size[0] + (s.quiet ? 4 : 12); } push();
        c.h = y + line + 54; }
    }
    const high = Math.max(cols[0].h, cols[1].h), view = (tall ? (this.seat ? 790 : 980) : 860) / zoom, topY = tall ? 830 : 440, extra = Math.max(0, high - view), roll = extra / Math.max(210, extra / 14), len = 4 + roll + Math.min(1.6, high / 700); this.hit(this.at + .1, 8);
    return this.act('Follows and subs', platform, len, g, [(lt) => {
      const up = extra * (roll ? seg(lt, 2.300, 2.300 + roll) : 0);
      cols.forEach((c, i) => { c.position.y = topY + up * zoom + Math.sin(lt * .8 + i) * 4; });
      for (const x of chips) { const ys = up - x.y, inK = outBack(seg(lt, .15 + x.y / 900 - up / 900, .6 + x.y / 900 - up / 900), 1.5), edge = clamp((40 - ys) / 70); const s = Math.max(.001, inK * edge); x.o.visible = s > .01 && ys > -view - 320; if (x.head) { x.o.scale.setScalar(x.head * s); x.o.letters.forEach((l, j) => { l.rotation.y = Math.sin(lt * 1.6 - j * .4) * .3; }); } else { x.o.scale.set(x.o.size[0] * s, x.o.size[1] * s, 1); x.o.u.shine.value = ((lt * .5 + x.y / 1500) % 2.8) - .8; } }
    }]);
  }
  chip(p, s, colW, platform, narrow) {
    const size = s.quiet ? 34 : 42, probe = this.canvas(4, 4)[1], note = p.more ? '' : s.note ? s.note(p) : ''; probe.font = this.font(size * .8, 800); const under = note && narrow, nw = note && !under ? probe.measureText(note).width + 16 : 0;   // in a narrow column the note goes under the name
    const f = this.fit(probe, p.more || p.name, under ? 36 : size, colW - nw - 120, s.quiet ? 700 : 800), pill = !s.quiet && !p.more, H = s.quiet ? 58 : 74, lead = pill ? 78 : 16, w = lead + Math.max(f.w, under ? probe.measureText(note).width * .7 : 0) + nw + (pill ? 30 : 16), [c, x] = this.canvas(w, H), t = this.tex(c), m = this.sheet(w, H, t);
    const draw = (img) => {
      x.clearRect(0, 0, w, H); if (pill) { x.beginPath(); x.roundRect(2, 2, w - 4, H - 4, H / 2); x.fillStyle = platform === 'twitch' ? 'rgba(44,18,92,.88)' : 'rgba(8,9,13,.86)'; x.fill(); x.lineWidth = 3; const e = x.createLinearGradient(0, 0, w, 0); e.addColorStop(0, platform === 'twitch' ? '#b98cff' : '#25f4ee'); e.addColorStop(1, platform === 'twitch' ? '#6a2cf0' : '#fe2c55'); x.strokeStyle = e; x.stroke();
        x.save(); x.beginPath(); x.arc(37, 37, 28, 0, TAU); x.clip(); x.drawImage(img || this.letterFace(p.name, 56), 9, 9, 56, 56); x.restore(); }
      const put = () => { x.font = this.font(f.size, s.quiet ? 700 : 800); x.fillStyle = p.more ? this.opts.accent : '#fff'; x.fillText(f.text, lead, H / 2 + (under ? -10 : 2)); if (note) { x.font = this.font(under ? 23 : size * .8, 800); x.fillStyle = this.opts.accent; if (under) x.fillText(note, lead, H / 2 + 20); else x.fillText(note, lead + f.w + 14, H / 2 + 3); } }; if (pill) put(); else this.shadowed(x, put); t.needsUpdate = true;
    };
    draw(); if (pill) this.loads.push(this.image(p.avatar).then((i) => i && draw(i))); return m;
  }
  // ---------- the last award: whoever did the most overall ----------
  // Chats, likes and gifts each count up to 1 point, measured against the best anyone did tonight on either platform.
  // A bit counts like a coin and a gifted sub like 500, the same as in the gifter list.
  tally(data) {
    const all = new Map(), top = { chats: 1, likes: 1, gifts: 1 };
    for (const platform of ['tiktok', 'twitch']) for (const [list, set] of [['yappers', (o, p) => { o.chats = p.messages; }], ['likers', (o, p) => { o.likes = p.likes; }], ['gifters', (o, p) => { o.gift = p; o.gifts = platform === 'tiktok' ? p.coins || p.gifts || 0 : (p.giftedSubs || 0) * 500 + (p.bits || 0); }]]) {
      for (const p of data[platform][list]) { const key = platform + ':' + p.id, o = all.get(key) || { p, platform, chats: 0, likes: 0, gifts: 0 }; set(o, p); all.set(key, o); }
    }
    const list = [...all.values()]; for (const o of list) for (const k in top) top[k] = Math.max(top[k], o[k]);
    for (const o of list) o.score = o.chats / top.chats + o.likes / top.likes + o.gifts / top.gifts;
    return list.sort((a, b) => b.score - a.score || b.chats - a.chats);
  }
  mvp(data) {
    const list = this.tally(data); if (list.length < 3) return null;   // with one or two people it would only repeat the awards before it
    const w = list[0]; return { p: w.p, platform: w.platform, stats: this.stats(w), others: list.slice(1, 7).map((o) => o.p) };
  }
  stats(w) {
    const g = w.gift || {}, stats = [[w.likes, word(w.likes, 'like')], [w.chats, word(w.chats, 'chat')]];
    if (w.platform === 'tiktok') stats.push(g.coins ? [g.coins, word(g.coins, 'coin')] : [g.gifts, word(g.gifts, 'gift')]); else stats.push([g.giftedSubs, 'gifted ' + word(g.giftedSubs, 'sub')], [g.bits, word(g.bits, 'bit')]);
    return stats.filter(([v]) => v > 0);
  }
  // Honorable mentions: outside every top 3 (and not the MVP), but they still did a lot. A handful of chats is not enough.
  mentions(data, best) {
    const out = new Set(best ? [best.platform + ':' + best.p.id] : []);
    for (const p of ['tiktok', 'twitch']) for (const l of ['likers', 'yappers', 'gifters']) for (const x of data[p][l].slice(0, 3)) out.add(p + ':' + x.id);
    const all = this.tally(data), most = (k) => Math.max(1, ...all.map((o) => o[k])), top = { chats: most('chats'), likes: most('likes'), gifts: most('gifts') };
    const share = (o, unit) => (/^like/.test(unit) ? o.likes / top.likes : /^chat/.test(unit) ? o.chats / top.chats : o.gifts / top.gifts);   // their strongest number leads
    return all.filter((o) => !out.has(o.platform + ':' + o.p.id) && (o.chats >= 15 || o.likes >= 300 || o.gifts > 0)).slice(0, this.tall && this.seat ? 5 : 6)
      
      .map((o) => { const s = this.stats(o).sort((a, b) => share(o, b[1]) - share(o, a[1])); return { p: o.p, platform: o.platform, value: s[0][0], unit: s[0][1], also: s.length > 1 ? `${num(s[1][0])} ${s[1][1]}` : '' }; });
  }
  // A wall of medals: honorable mentions in silver, shout-outs in gold. item: { p, platform, value, unit, also, over }
  wall(words, items, rank, name) {
    const tall = this.tall, s = this.seat || 1, n = items.length, t0 = this.at, g = new T.Group(), runs = [], from = 1.55, gap = .2, len = from + (n - 1) * gap + (rank === 1 ? 4 : 3.6);
    const t = this.title(words, tall ? 815 : 432, tall ? 96 : 106); g.add(t); runs.push(t.run); this.hit(t0 + .06, 16); this.hit(t0 + .3, 24); this.cue(t0 + .2, 'swish', .9); if (rank === 1) this.clap(t0 + from + .2, .85);
    // [x, y, size, widest text]. Landscape keeps clear of where you sit; vertical stays above your head.
    const spots = tall
      ? n === 1 ? [[0, 520, 150, 700]] : n === 2 ? [[-265, 510, 125, 470], [265, 510, 125, 470]] : n < 5 && n !== 3 ? [[-265, 610, 88, 440], [265, 610, 88, 440], [-330, 245, 88, 380], [330, 245, 88, 380]] : [[-350, 610, 84, 320], [0, 610, 84, 320], [350, 610, 84, 320], [-360, 250, 84, 320], [360, 250, 84, 320], [0, 250, 84, 320]]
      : this.seat
        ? n === 1 ? [[-s * 620, 70, 170, 600]] : n === 2 ? [[-s * 640, 70, 145, 540], [s * 755, 60, 100, 330]] : n === 3 ? [[-s * 745, 60, 100, 290], [-s * 425, 60, 100, 290], [s * 755, 60, 100, 290]]
          : n === 4 ? [[-s * 610, 185, 88, 520], [s * 745, 185, 88, 330], [-s * 610, -190, 88, 520], [s * 745, -190, 88, 330]]
          : [[-s * 745, 175, 84, 290], [-s * 425, 175, 84, 290], [s * 755, 175, 84, 290], [-s * 745, -190, 84, 290], [-s * 425, -190, 84, 290], [s * 755, -190, 84, 290]]
        : n < 3 ? [[-640, 60, 145, 520], [640, 60, 145, 520]] : n < 5 ? [[-640, 175, 88, 480], [640, 175, 88, 480], [-640, -190, 88, 480], [640, -190, 88, 480]] : [[-755, 175, 84, 280], [-450, 175, 84, 280], [450, 175, 84, 280], [755, 175, 84, 280], [-755, -190, 84, 280], [755, -190, 84, 280]];
    const put = (o, x, y, z = 0) => { o.position.set(x + (o.off || 0), y, z); g.add(o); return o; }, tint = rank === 1 ? 0xffb52e : 0xaebfd4;
    items.slice(0, spots.length).forEach((it, i) => {
      const [x, y, R, max] = spots[i], a = from + i * gap, look = LOOK[it.platform], z = R > 120 ? 1.35 : R > 95 ? 1.12 : 1;
      const halo = put(this.glow(tint, R * 4.6), x, y, -60), medal = put(this.medal(it.p, rank, R, it.platform, 'plain'), x, y), ring = put(this.shock(rank === 1 ? 0xffd56b : 0xffffff, R * 5.5), x, y, 20), spark = put(this.pieces(rank === 1 ? 64 : 40, [0xffffff, look.a, rank === 1 ? 0xffd56b : look.b], 700 + i * 13 + this.acts.length * 31, true), x, y, 30);
      let ty = y - R - 34 * z; const text = [put(this.label(it.p.name, { size: 42 * z, max }), x, ty, 40)];
      if (it.over) { ty -= 38 * z; text.push(put(this.label(it.over, { size: 26 * z, max, weight: 700, color: 'rgba(255,255,255,.88)' }), x, ty, 40)); }
      ty -= 48 * z; const ct = put(this.counter(it.value, it.unit, { size: 48 * z, rank, max }), x, ty, 40); text.push(ct);
      if (it.also) { ty -= 41 * z; text.push(put(this.label(it.also, { size: 28 * z, max, weight: 700, color: 'rgba(255,255,255,.88)' }), x, ty, 40)); }
      this.hit(t0 + a + .22, 7);
      runs.push((lt) => {
        medal.pose(lt, a); const q = lt - a - .22; text.forEach((o, j) => { o.u.wipe.value = mix(-.12, 1.3, outCubic(seg(lt, a + .28 + j * .11, a + .8 + j * .11))); o.u.shine.value = ((lt - a) * .5 % 2.6) - .8; });
        ct.set(it.value * outCubic(seg(lt, a + .38, a + 1.3))); halo.u.op.value = q > 0 ? .5 + .8 * Math.exp(-3 * q) : 0; ring.u.k.value = q > 0 ? outCubic(seg(q, 0, .7)) * .999 : 0; spark.u.t.value = q;
      });
    });
    return this.act(name, this.plat, len, g, runs);
  }
  finale({ p, platform, stats, others }) {
    const tall = this.tall, s = this.seat || 1, t0 = this.at, g = new T.Group(), runs = [], roll = 1.35, a = 3.75, boom = a + .3, len = 8.8, look = LOOK[platform];
    const R = tall ? 190 : 246, X = tall ? -270 : -s * 620, Y = tall ? 418 : 22, put = (o, x, y, z = 0) => { o.position.set(x + (o.off || 0), y, z); g.add(o); return o; };
    // The title slams in behind you, then settles clear of the medal.
    // Each word: [text, where it slams (y, height, widest), where it settles (x, y, height, widest)].
    const rows = (tall ? [['MVP', [420, 330, 980], [-292, 820, 84, 300]], ['OF THE NIGHT', [150, 200, 980], [170, 820, 84, 590]]] : [['MVP', [215, 290, 1500], [s * 330, 395, 190, 900]], ['OF THE NIGHT', [-45, 170, 1700], [s * 330, 228, 92, 900]]]).map(([str, a, b]) => { const w = this.text(str, 100, this.letters[1], this.mat[1]), k = (h, max) => w.k * Math.min(h / 100, max / w.size[0]); w.big = [0, a[0], k(a[1], a[2])]; w.at = [b[0], b[1], k(b[2], b[3])]; return w; });
    if (tall) { const k = Math.min(rows[0].at[2], rows[1].at[2]), wd = rows.map((w) => w.size[0] * k / w.k), gap = 34, left = -(wd[0] + wd[1] + gap) / 2; rows[0].at = [left + wd[0] / 2, 820, k]; rows[1].at = [left + wd[0] + gap + wd[1] / 2, 820, k]; }
    rows.forEach((w, i) => { g.add(w); this.hit(t0 + .3 + i * .24, 26); runs.push((lt) => { const q = lt - i * .24, k = outExpo(seg(q, 0, .32)), f = inOut(seg(lt, 1, 1.5)); w.visible = q > 0; w.position.set(mix(0, w.at[0], f), mix(w.big[1], w.at[1], f), mix(1300, 0, k)); w.scale.setScalar(mix(w.big[2], w.at[2], f)); w.rotation.x = (1 - k) * -.9 + Math.sin(f * Math.PI) * -.6; w.letters.forEach((l, j) => { l.rotation.y = Math.sin(lt * 1.6 - j * .45) * .2; }); }); });
    // While the drums roll the coin flips through the others, faster and faster.
    const coin = new T.Group(), faces = others.map((o) => { const f = this.sheet(1, 1, this.tex(this.letterFace(o.name, 360))); f.geometry = this.disc; f.material.side = T.DoubleSide; f.position.z = .03; f.visible = false; this.loads.push(this.image(o.avatar).then((img) => { if (!img) return; const [c, x] = this.canvas(360, 360), m = Math.min(img.width, img.height); x.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, 360, 360); f.u.map.value = this.tex(c); })); coin.add(f); return f; });
    const names = others.map((o) => put(this.label(o.name, { size: tall ? 60 : 62, max: tall ? 900 : 600, color: 'rgba(255,255,255,.92)' }), tall ? 0 : X, tall ? 140 : -290, 40));
    coin.add(new T.Mesh(this.ringGeo, this.mat[2])); put(coin, X, Y);
    const halo = put(this.glow(0xffb52e, R * 6.4), X, Y, -90), ray = put(this.rays(0xffc64a, R * 9.500), X, Y, -100), ray2 = put(this.rays(look.a, R * 7), X, Y, -95);
    const gather = [0, 1, 2, 3, 4, 5].map(() => put(this.shock(0xffd56b, R * 7), X, Y, 0)), rings = [this.shock(0xffd56b, R * 13), this.shock(look.a, R * 17), this.shock(0xffffff, R * 9)].map((o) => put(o, X, Y, 20));
    const spark = put(this.pieces(340, [0xffd56b, 0xffffff, look.a, look.b], 411, true), X, Y, 30), foil = [0, 1].map((i) => put(this.pieces(300, [0xffc42e, 0xffe58a, 0xffffff, look.a, look.b], 412 + i, false), i ? -X * .6 : X, Y, 10));
    const medal = put(this.medal(p, 1, R, platform, true), X, Y);
    const nm = put(this.label(p.name, { size: tall ? 92 : 80, max: tall ? 960 : 600, weight: 900 }), tall ? 0 : X, tall ? 140 : -290, 40);
    const step = tall ? 118 : 132, SX = tall ? 285 : s * 742, SY = tall ? 418 : -62, cs = stats.map(([v, unit], i) => { const c = put(this.counter(v, unit, { size: tall ? 72 : 66, rank: 1, max: tall ? 440 : 310 }), SX, SY + ((stats.length - 1) / 2 - i) * step, 40); c.v = v; return c; });
    this.hit(t0 + boom, 60); this.hit(t0 + a + .8, 16); this.flashes.push([t0 + boom, .46]);
    this.cue(t0 + .22, 'swish', 1); this.cue(t0 + boom, 'rollLong', 1); this.cue(t0 + boom, 'crashBig', 1); this.cue(t0 + boom + .15, 'cheer', 1);
    runs.push((lt) => {
      const u = seg(lt, roll, a), on = lt > roll && lt < a, ph = 2.500 * u + 11 * u * u, n = Math.floor(ph), fl = ph - n, q = lt - boom; coin.visible = on; names.forEach((o, i) => { o.visible = on && i === n % names.length; o.u.wipe.value = 2; });
      if (on) { const pop = outBack(seg(lt, roll, roll + .4)); coin.scale.setScalar(R * .8 * pop * (1 + .16 * u) * (1 - .95 * seg(lt, a - .1, a))); coin.rotation.set(Math.sin(lt * 3) * .06, (fl - .5) * Math.PI * .94, 0); coin.position.set(X + Math.sin(lt * 61) * 9 * u * u, Y + Math.cos(lt * 53) * 9 * u * u, 0); faces.forEach((f, i) => { f.visible = i === n % faces.length; }); }
      gather.forEach((o, j) => { const w = roll + .1 + j * .36, k = seg(lt, w, w + .6); o.u.k.value = k > 0 && k < 1 ? (1 - k) * .8 + .01 : 0; });
      medal.pose(lt, a); nm.u.wipe.value = mix(-.12, 1.3, outCubic(seg(lt, a + .35, a + .95))); nm.u.shine.value = ((lt - a) * .5 % 2.4) - .7;
      cs.forEach((c, i) => { const b = a + 1 + i * .28; c.u.wipe.value = mix(-.12, 1.3, outCubic(seg(lt, b, b + .5))); c.set(c.v * outCubic(seg(lt, b + .05, b + 1.2))); c.u.shine.value = ((lt - b) * .45 % 2.6) - .8; });
      halo.u.op.value = .7 * u * (lt < a ? 1 : 0) + (q > -.3 ? .22 + .9 * Math.exp(-2.500 * Math.max(0, q)) : 0); const r = seg(lt, a + .2, a + .9); ray.u.op.value = .85 * r; ray.u.k.value = lt * .7; ray2.u.op.value = .55 * r; ray2.u.k.value = -lt * .9;
      rings.forEach((o, j) => { o.u.k.value = q > j * .12 ? outCubic(seg(q, j * .12, j * .12 + 1.2)) * .999 : 0; }); spark.u.t.value = q; foil[0].u.t.value = q; foil[1].u.t.value = q - .45;
    });
    return this.act('MVP of the night', 'mvp', len, g, runs);
  }

  act(name, plat, len, g, runs) { const a = { name, plat, len, t: this.at, g, runs, y: -this.acts.length * this.H * 1.7 }; g.position.y = a.y; this.world.add(g); this.acts.push(a); this.at += len; return a; }

  // ---------- putting a stream together ----------
  async build(data) {
    this.clear(); const o = this.opts, [W0, H0] = o.size ? o.size() : [innerWidth, innerHeight]; this.tall = H0 > W0; this.H = this.tall ? 1080 * H0 / W0 : 1080; this.W = this.tall ? 1080 : 1080 * W0 / H0; this.dpr = clamp(H0 / this.H, .5, 2);
    this.seat = o.me == null ? 0 : this.tall ? 1 : o.me > 56 ? 1 : o.me < 44 ? -1 : 0;   // your real room is showing: keep the names where you are not
    this.r.setPixelRatio(1); this.r.setSize(W0, H0, false); this.D = this.H / 2 / Math.tan(Math.PI / 12);
    this.cam = new T.PerspectiveCamera(30, W0 / H0, 60, this.D + 9000); if (o.top && this.tall) this.cam.setViewOffset(W0, H0, 0, -o.top * H0 / this.H, W0, H0); this.scene = new T.Scene(); this.world = new T.Group(); this.rig = new T.Group(); this.scene.add(this.world, this.rig);
    this.acts = []; this.at = 0; this.sounds = []; this.hits = []; this.flashes = []; this.loads = []; this.clips = []; this.ticks = []; this.trash = []; this.imgs = {};
    this.lamps = [new T.PointLight(0xffffff, 1, 0, 0), new T.PointLight(0xffffff, 1, 0, 0)]; const key = new T.DirectionalLight(0xffffff, .9); key.position.set(-300, 700, 900); this.rig.add(...this.lamps, key, key.target);
    this.beams = Array.from({ length: 7 }, (_, i) => { const b = this.light(0xffffff, 1, 1, 'float y=(1.-v.y)*.5,w=mix(.12,1.,y);a=pow(max(0.,1.-abs(v.x)/w),1.7)*pow(1.-y,1.2)*smoothstep(0.,.04,y);'); b.pivot = new T.Group(); b.position.y = -this.H * .72; b.scale.set(this.H * .5, this.H * 1.5, 1); b.pivot.add(b); b.pivot.position.set((i / 6 - .5) * this.W * 1.15, this.H * .62, -260); this.rig.add(b.pivot); return b; });
    this.dust = this.makeDust(); this.rig.add(this.dust); this.flash = this.light(0xffffff, this.W * 1.3, this.H * 1.3, 'a=1.-.45*length(v)*.7;'); this.flash.renderOrder = 20; this.flash.position.z = 200; this.rig.add(this.flash);

    this.plat = 'none'; const lines = (s) => { const w = s.trim().split(/\s+/); if (w.length < 3) return w; const out = ['']; const lim = Math.ceil(s.length / 2); for (const x of w) { if (out[out.length - 1] && (out[out.length - 1] + ' ' + x).length > lim + 1) out.push(x); else out[out.length - 1] = (out[out.length - 1] + ' ' + x).trim(); } return out.slice(0, 3); };
    this.words(lines(o.title), 'none', 4.600, 'Opening', o.sub);
    const best = o.mvp === false ? null : this.mvp(data), extra = o.mentions === false ? [] : this.mentions(data, best);
    let side = -1; const nm = { tiktok: data.tiktok.name && '@' + data.tiktok.name, twitch: data.twitch.name };
    for (const p of ['tiktok', 'twitch']) {
      const b = data[p], shown = new Set([...b.likers.slice(0, 3), ...b.yappers.slice(0, 3), ...b.gifters.slice(0, 3), ...b.follows, ...b.subs, ...b.raids, ...extra.filter((x) => x.platform === p).map((x) => x.p)].map((x) => x.id)), s = (l, w) => (l.length === 1 ? w : w + 'S');
      const sections = [
        { title: `${num(b.follows.length)} NEW ${s(b.follows, 'FOLLOW')}`, people: b.follows, max: 60 }, { title: `${num(b.subs.length)} NEW ${s(b.subs, 'SUB')}`, people: b.subs, max: 40, note: (x) => (x.months > 1 ? `${num(x.months)} months` : '') },
        { title: s(b.raids, 'RAID'), people: b.raids, max: 20, note: (x) => `${num(x.viewers)} ${word(x.viewers, 'viewer')}` }, { title: 'ALSO HERE', people: o.everyone ? b.everyone.filter((x) => !shown.has(x.id)) : [], max: 80, quiet: true },
      ].filter((x) => x.people.length);
      if (!sections.length && !b.likers.length && !b.yappers.length && !b.gifters.length) continue;
      this.plat = p; this.bumper(p, nm[p]);
      for (const [list, w, kind] of [[b.likers, 'LIKER', 'like'], [b.yappers, 'YAPPER', 'yap'], [b.gifters, 'GIFTER', 'gift']]) if (list.length) { this.podium(p, ['TOP', s(list, w)], list.slice(0, 3), kind, side); side = -side; }
      if (sections.length) this.roll(p, sections);
    }
    if (extra.length) { this.plat = 'none'; this.wall(['HONORABLE', extra.length === 1 ? 'MENTION' : 'MENTIONS'], extra, 2, 'Honorable mentions'); }
    const again = o.shoutouts === false ? [] : (data.regulars || []).slice(0, this.tall && this.seat ? 5 : 6).map((p) => ({ p, platform: p.platform, over: 'top 3 in', value: p.streams, unit: 'streams' }));
    if (again.length) { this.plat = 'mvp'; this.wall(['SHOUT', again.length === 1 ? 'OUT' : 'OUTS'], again, 1, 'Shout-outs'); }
    if (best) { this.plat = 'mvp'; this.finale(best); }
    this.plat = 'none'; this.words(lines(o.end), 'none', 4 + o.hold, 'Closing', '', ['tiktok', 'twitch'].filter((p) => nm[p]).map((p) => [p, nm[p]])); this.len = this.at;
    const mine = this.acts; for (let i = 0; i < 3; i++) await Promise.race([Promise.allSettled(this.loads.slice()), new Promise((r) => setTimeout(r, 6000))]);
    if (mine !== this.acts) return false; this.acts.forEach((a) => { a.g.visible = true; }); this.r.compile(this.scene, this.cam); return true;
  }
  makeDust() {
    const n = 260, R = seeded(3), g = new T.InstancedBufferGeometry(), a = []; g.index = this.quad.index; g.setAttribute('position', this.quad.attributes.position); for (let i = 0; i < n; i++) a.push(R(), R(), R(), R()); g.setAttribute('rnd', new T.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = n;
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { t: { value: 0 }, y: { value: 0 }, v: { value: 0 }, dim: { value: new T.Vector2(this.W, this.H) }, c1: { value: new T.Color() }, c2: { value: new T.Color() } }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
      vertexShader: `attribute vec4 rnd;uniform float t,y,v;uniform vec2 dim;uniform vec3 c1,c2;varying vec3 c;varying vec2 u;void main(){float z=mix(-700.,500.,rnd.z),h=dim.y*1.9;vec3 p=vec3((rnd.x-.5)*dim.x*1.5+sin(t*.5+rnd.w*20.)*40.,mod(rnd.y*h-y+t*(18.+30.*rnd.w),h)-h*.5,z);
        float s=(3.+7.*rnd.w*rnd.w)*(1.+max(0.,z)/500.);u=position.xy*2.;p+=vec3(position.x*s,position.y*(s+min(abs(v)*.05,420.)),0.);c=mix(c1,c2,step(.5,fract(rnd.w*7.)))*(.35+.65*abs(sin(t*(1.+rnd.x*2.)+rnd.y*9.)))+.12;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: 'varying vec3 c;varying vec2 u;void main(){float a=pow(max(0.,1.-length(u)),1.5);gl_FragColor=vec4(c*a*1.6,0.);}' })); m.frustumCulled = false; m.u = m.material.uniforms; return m;
  }
  camY(t) { let i = this.acts.length - 1; while (i > 0 && t < this.acts[i].t - .5) i--; const a = this.acts[i]; if (!i) return a.y; const b = this.acts[i - 1]; return mix(b.y, a.y, inOut(seg(t, a.t - .5, a.t + .14))); }
  draw(t) {
    t = clamp(t, 0, this.len); let i = this.acts.length - 1; while (i > 0 && t < this.acts[i].t - .18) i--; const act = this.acts[i], look = LOOK[act.plat], y = this.camY(t), v = (this.camY(t + .01) - this.camY(t - .01)) / .02, lt = t - act.t;
    let sx = 0, sy = 0; for (const [h, p] of this.hits) { const d = t - h; if (d > 0 && d < .9) { const e = p * Math.exp(-6.500 * d); sx += e * Math.sin(d * 71 + h); sy += e * Math.cos(d * 63 + h * 2); } }
    this.rig.position.y = y; this.cam.position.set(Math.sin(t * .37) * 34 + sx, y + Math.cos(t * .31) * 16 + sy, this.D * (1.035 - .05 * outCubic(clamp(lt / act.len)))); this.cam.lookAt(sx * .5, y + sy * .5, 0);
    for (const a of this.acts) { a.g.visible = Math.abs(a.y - y) < this.H * 1.55; if (a.g.visible) for (const f of a.runs) f(t - a.t); }
    this.scene.environment = this.env[act.plat]; const c = new T.Color(); this.colA = this.colA || new T.Color(look.a); this.colB = this.colB || new T.Color(look.b); this.colA.setHex(look.a); this.colB.setHex(look.b);
    this.lamps[0].color.copy(this.colA); this.lamps[1].color.copy(this.colB); this.lamps.forEach((l, j) => { l.intensity = 1.3; l.position.set((j ? 1 : -1) * this.W * .55 + Math.sin(t * .9 + j * 2) * 260, Math.cos(t * .7 + j) * 320, 420); });
    const rise = seg(t, .1, 1.2); this.beams.forEach((b, j) => { c.setHex(look.beams[j % 4]).convertLinearToSRGB(); b.u.col.value.copy(c); b.u.op.value = rise * (.2 + .1 * Math.sin(t * 1.3 + j * 1.7)); b.pivot.rotation.z = (j / 6 - .5) * -.5 + Math.sin(t * .55 + j * 1.25) * .3; });
    this.dust.u.t.value = t; this.dust.u.y.value = y; this.dust.u.v.value = v; this.dust.u.c1.value.setHex(look.a).convertLinearToSRGB(); this.dust.u.c2.value.setHex(look.b).convertLinearToSRGB();
    let f = 0; for (const [h, p] of this.flashes) { const d = t - h; if (d > 0 && d < .6) f = Math.max(f, p * Math.exp(-9 * d)); } this.flash.u.op.value = f; this.flash.visible = f > .004; for (const k of this.ticks) k(t);
    if (this.opts.before) this.opts.before(this, t, act); this.r.render(this.scene, this.cam); return act;
  }
  // Keeps gift videos in step with the show. When stepping frame by frame it waits for each one.
  async videos(t, step, rate = 1) {
    for (const c of this.clips) { const on = c.m.visible && c.m.parent.visible && t >= c.from - .05 && Math.abs(c.m.parent.parent.position.y - this.camY(t)) < this.H * 1.2, want = Math.max(0, t - c.from) % (c.video.duration || 1);
      if (step) { if (on && Math.abs(c.video.currentTime - want) > .01) { await new Promise((ok) => { c.video.onseeked = ok; setTimeout(ok, 600); c.video.currentTime = want; }); c.tex.needsUpdate = true; } } else if (on) { if (c.video.paused) { c.video.currentTime = want; c.video.play().catch(() => {}); } c.video.playbackRate = clamp(rate, .25, 4); } else if (!c.video.paused) c.video.pause(); }
  }
  clear() {
    if (!this.scene) return; (this.trash || []).forEach((f) => f()); this.scene.traverse((o) => { if (o.geometry && !this.shared.has(o.geometry)) o.geometry.dispose(); for (const m of [].concat(o.material || [])) if (!this.shared.has(m)) { const u = m.uniforms; if (u && u.map && u.map.value && u.map.value.dispose) u.map.value.dispose(); m.dispose(); } if (o.isInstancedMesh) o.dispose(); }); this.scene = null; this.acts = null;
  }
};
})();
