// The opening: twelve screens, one for each letter of my name. With a mouse, the screen you point at flips over to an app running.
// On a phone one letter is too thin to read, so tapping a letter turns the whole wall into that app.
// Scrolling turns all twelve into one picture and moves in until it fills the window.
(() => {
  const { calm, pointer, watch, clamp, script } = Site, hero = document.querySelector('.hero'), canvas = document.getElementById('wall'), hint = document.getElementById('hint'), touch = matchMedia('(hover: none)').matches || innerWidth < 700, rest = touch ? 'Tap any letter to see an app I\'ve worked on.' : hint.textContent, peek = document.getElementById('peek'), go = document.getElementById('go'), shut = document.getElementById('shut'); hint.textContent = rest;
  const NAME = 'DEINMAIYALLA', SH = ['stream-hub', 'Stream Hub'], CP = ['clip-poster', 'Clip Poster'], BP = ['battle-planner', 'Battle Planner'], M = (id, n) => [id, n];
  const GO = [[...SH, 'the 3D credits'], [...BP, 'picking a team'], [...CP, 'one video going to four platforms'], [...SH, 'the song request card'], [...BP, 'this week\'s fights'], [...M('health', 'Mooshu Health'), 'a patient\'s blood pressure'],
    [...CP, 'nearly finished uploading'], [...M('smartcart', 'SmartCart'), 'comparing grocery prices'], [...SH, 'the credits rolling'], [...BP, 'the fight plan'], [...SH, 'the chattiest viewers'], [...M('badadvice', 'BadAdvice'), 'giving bad advice']];
  let T, r, scene, cam, wall, tiles = [], W, H, tw, th, D, over = -1, clock = 0, next = 2.4, k = 0, pick = -1, held = -1; const big = { value: null }, bigw = { value: 1600 / 760 }, feeds = {}; let showing;

  function letter(ch) {
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 512; c.height = 730; x.fillStyle = '#f3f2ee'; x.fillRect(0, 0, 512, 730);
    x.font = '900 600px Archivo, "Arial Black", sans-serif'; const m = x.measureText(ch), gw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, gh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const w = ch === 'I' ? 190 : 440, h = 640; x.translate((512 - w) / 2, 45); x.scale(w / gw, h / gh); x.fillStyle = '#0b0c0d'; x.fillText(ch, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
    const t = new T.CanvasTexture(c); t.anisotropy = 8; return t;
  }
  // The app's name along the bottom of a turned screen, so it is never a mystery picture.
  function label(text) {
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 512; c.height = 92; x.fillStyle = '#f3f2ee'; x.fillRect(0, 0, 512, 92); x.fillStyle = '#0b0c0d'; x.font = '800 50px Archivo, sans-serif'; x.textBaseline = 'middle'; x.fillText(text, 26, 49, 460); const t = new T.CanvasTexture(c); t.anisotropy = 8; return t;
  }
  function film(name) {
    const u = { value: null }; new T.TextureLoader().load(`img/${name}.webp`, (t) => { if (!u.value) u.value = t; });
    if (calm) return { u, on() {} };
    const v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto', src: `video/${name}.mp4` }); v.setAttribute('muted', '');
    v.addEventListener('playing', () => { const t = new T.VideoTexture(v); t.minFilter = T.LinearFilter; u.value = t; }, { once: true });
    return { u, on(yes) { if (yes && v.paused) v.play().catch(() => {}); else if (!yes && !v.paused) v.pause(); } };
  }
  const VERT = 'varying vec2 v;varying vec3 n;void main(){v=uv;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  // Light comes from above the viewer, so a screen dims and catches a streak of light as it turns.
  const LIT = 'float lit(){return .16+.84*pow(max(0.,n.z),.8);}float streak(){return pow(max(0.,1.-abs(n.y-.42)*5.),2.)*.5;}';
  function make(i, A, B) {
    const g = new T.Group(), geo = new T.PlaneGeometry(1, 1), col = i % 6, row = i / 6 | 0;
    const front = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: { t: { value: letter(NAME[i]) } }, vertexShader: VERT, fragmentShader: `varying vec2 v;varying vec3 n;uniform sampler2D t;${LIT}void main(){gl_FragColor=vec4(texture2D(t,v).rgb*lit()+streak(),1.);}` }));
    const back = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: { a: A.u, b: big, bw: bigw, m: { value: 0 }, asp: { value: 1 }, wide: { value: 2 }, cell: { value: new T.Vector2(col, row) } }, vertexShader: VERT, fragmentShader: `varying vec2 v;varying vec3 n;uniform sampler2D a,b;uniform float m,asp,wide,bw;uniform vec2 cell;${LIT}
      void main(){vec2 p=v;float f=320./456.;if(asp<f)p.x=(p.x-.5)*asp/f+.5;else p.y=1.-(1.-p.y)*f/asp;p=clamp(p,.004,.996);
      vec2 q=vec2((cell.x+p.x)/6.,(1.-cell.y+p.y)/2.),s=vec2((cell.x+v.x)/6.,(1.-cell.y+v.y)/2.);float w=bw;if(wide<w)s.x=(s.x-.5)*wide/w+.5;else s.y=(s.y-.5)*w/wide+.5;
      gl_FragColor=vec4(mix(texture2D(a,q).rgb,texture2D(b,s).rgb,m)*lit()+streak()*.6,1.);}` }));
    const tag = new T.Mesh(geo, new T.MeshBasicMaterial({ map: label(GO[i][1]), transparent: true })); tag.visible = !touch;
    back.rotation.x = Math.PI; const body = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0x24272a })); g.add(body, front, back, tag); wall.add(g);
    return { g, front, back, body, tag, col, row, a: 0, v: 0, to: 0, until: 0, z: 0, hit: 0 };
  }
  function layout() {
    W = canvas.clientWidth; H = canvas.clientHeight; const small = W < 700, side = small ? 12 : 20, top = small ? 64 : 68, foot = hero.querySelector('.words').offsetHeight + (small ? 40 : 44);
    tw = (W - side * 2) / 6; th = Math.min((H - top - foot) / 2, tw * (H > W ? 4.3 : 1.65)); D = H / 2 / Math.tan(Math.PI / 12);
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); r.setSize(W, H, false); cam.aspect = W / H; cam.far = D * 3; cam.near = D * .05; cam.updateProjectionMatrix(); wall.home = H / 2 - top - th;
    for (const t of tiles) { t.back.material.uniforms.asp.value = tw / th; t.back.material.uniforms.wide.value = tw * 6 / (th * 2); }
  }
  function draw(dt) {
    clock += dt; const box = hero.getBoundingClientRect(); k = calm ? 0 : clamp(-box.top / (box.height - H)); if (k > .04 && pick >= 0) unpick(); const lone = pick >= 0, all = k > .04 || lone, join = Math.max(clamp((k - .1) / .3), lone ? held = Math.min(1, held + dt * 2.5) : 0), push = clamp((k - .34) / .5), e = push * push * (3 - 2 * push);
    const cover = tall ? W / (tw * 6) : Math.max(W / (tw * 6), H / (th * 2)) * 1.02, scale = 1 + (cover - 1) * e, gap = (W < 700 ? 4 : 8) * (1 - join);
    wall.position.y = wall.home * (1 - e); wall.scale.setScalar(scale); wall.rotation.set(pointer.sy * .05 * (1 - e), pointer.sx * .075 * (1 - e), 0);
    if (!calm && !touch && over < 0 && clock > next && !all) { next = clock + 5; const off = tiles.filter((t) => t.to === 0 && t.hit < clock - 12); if (off.length) off[Math.random() * off.length | 0].until = clock + 3; }   // one at a time, so the name always reads
    tiles.forEach((t, i) => {
      const hot = i === over && !all, want = hot || (lone && (calm || clock > since + (t.col + t.row) * .05)) || (k > .04 && k > .04 + (t.col + t.row) * .018) || (clock < t.until && over < 0) ? Math.PI : 0;
      if (want !== t.to) { t.to = want; if (want) t.hit = clock; }
      t.v += ((t.to - t.a) * 95 - t.v * 14.5) * dt; t.a += t.v * dt; if (calm) t.a = t.to;
      t.z += ((hot ? 46 : 0) - t.z) * Math.min(1, dt * 9); const m = t.back.material.uniforms.m; m.value = lone || calm ? +lone : clamp(m.value + (all ? 1 : -1) * dt * 5);
      if (t.a < .02 && !all) m.value = 0; t.tag.visible = !touch && m.value < .5;
      const w = tw - gap, h = th - gap, d = 12; t.front.scale.set(w, h, 1); t.back.scale.set(w, h, 1); t.body.scale.set(w, h, d - .6); t.front.position.z = d / 2; t.back.position.z = -d / 2; const lh = Math.min(38, w * .18); t.tag.scale.set(w, lh, 1); t.tag.rotation.x = Math.PI; t.tag.position.set(0, h / 2 - lh / 2, -d / 2 - .8);
      t.g.position.set((t.col - 2.5) * tw, (.5 - t.row) * th, t.z + Math.sin(t.a) * th * .22); t.g.rotation.x = t.a;
    });
    cam.position.set(0, 0, D); hero.style.setProperty('--gone', clamp(k * 7)); hero.style.setProperty('--told', clamp((k - .42) * 7)); source(); r.render(scene, cam);
  }
  const ray = (x, y) => { const c = canvas.getBoundingClientRect(), s = new T.Raycaster(); s.setFromCamera(new T.Vector2((x - c.left) / W * 2 - 1, 1 - (y - c.top) / H * 2), cam); const p = s.ray.at(-s.ray.origin.z / s.ray.direction.z, new T.Vector3()), cx = Math.floor(p.x / tw + 3), cy = Math.floor(1 - (p.y - wall.position.y) / th); return cx < 0 || cx > 5 || cy < 0 || cy > 1 ? -1 : cy * 6 + cx; };
  const point = (i) => { if (i === over) return; over = i; if (i >= 0) Site.visit.screens.add(i); hint.textContent = i < 0 ? rest : `${GO[i][1]}: ${GO[i][2]}. Click to go to it.`; canvas.style.cursor = i < 0 ? '' : 'pointer'; if (calm) draw(0); };
  // ---- phones: the whole wall shows one app ----
  let since = 0;
  const tall = innerHeight > innerWidth;   // an upright screen gets the upright cut of the credits, so no letters are lost
  const feed = (i) => feeds[i] = feeds[i] || film(`feed-${i}`), source = () => { const f = pick >= 0 ? feed(pick) : showing; big.value = f.u.value; bigw.value = pick >= 0 || tall ? 480 / 684 : 1600 / 760; };
  function choose(i) { if (pick >= 0) return unpick(); pick = i; held = 0; since = clock; Site.visit.screens.add(i); feed(i).on(true); hint.textContent = `${GO[i][1]}: ${GO[i][2]}.`; go.textContent = `Go to ${GO[i][1]}`; go.href = '#' + GO[i][0]; peek.hidden = false; if (calm) setTimeout(() => draw(0), 400); }
  function unpick() { if (pick < 0) return; feeds[pick].on(false); pick = -1; hint.textContent = rest; peek.hidden = true; if (calm) draw(0); }
  async function start() {
    try {
      await Promise.all([script('engine/three.min.js'), document.fonts.load('900 100px Archivo', NAME)]); T = THREE;
      r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); scene = new T.Scene(); cam = new T.PerspectiveCamera(30, 1, 1, 1000); wall = new T.Group(); scene.add(wall);
      const A = film('wall'), B = film(tall ? 'feed-8' : 'show'); showing = B; tiles = [...NAME].map((_, i) => make(i, A, B)); layout(); shut.onclick = unpick; go.addEventListener('click', () => setTimeout(unpick, 50)); hero.classList.add('ready'); window.wallNow = draw;
      if (calm) { const again = () => { layout(); draw(0); }; again(); setTimeout(again, 800); addEventListener('resize', again); }
      else {
        let live = 0; watch(canvas, (dt) => { live = performance.now(); const past = hero.getBoundingClientRect().bottom < 0; A.on(!past && k < .3); B.on(!past && k > .01); if (past) unpick(); if (!past) draw(dt); }); setInterval(() => { if (performance.now() - live > 600) { A.on(false); B.on(false); } }, 700);
        let w = 0, h = 0; new ResizeObserver(() => { if (canvas.clientWidth !== w || Math.abs(canvas.clientHeight - h) > 90) { w = canvas.clientWidth; h = canvas.clientHeight; layout(); } }).observe(canvas);
      }
      canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !touch) point(k < .04 ? ray(e.clientX, e.clientY) : -1); }); canvas.addEventListener('pointerleave', () => point(-1));
      canvas.addEventListener('click', (e) => { const i = ray(e.clientX, e.clientY); if (i < 0 || k > .04) return; if (touch) return choose(i); document.getElementById(GO[i][0]).scrollIntoView({ behavior: 'auto' }); });
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); hero.classList.remove('ready'); });
    } catch (e) { console.info('The wall could not start, showing plain letters.', e.message); }
  }
  start();
})();
