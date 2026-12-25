// The Christmas overlay. The server says which game and scene are on (xmas.js); this file only draws.
(() => {
  const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
  const V = q.get('view') === 'vertical', W = V ? 1080 : 1920, H = V ? 1920 : 1080;
  const page = $('page'); page.className = V ? 'vertical' : 'wide';
  const fit = () => { page.style.transform = `scale(${Math.min(innerWidth / W, innerHeight / H)})`; }; fit(); addEventListener('resize', fit);
  if (q.get('bg')) page.style.background = `url("${q.get('bg').replace(/["\\]/g, '')}") center / cover`;
  const on = (k) => q.get(k) !== '0';
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const el = (tag, cls, css) => { const e = document.createElement(tag); if (cls) e.className = cls; if (css) Object.assign(e.style, css); return e; };

  // ---------- what each set of ornaments is made of ----------
  const P = (n) => `xmas/games/prop-${n}.webp`;
  const KITS = {
    christmas: ['candycane', 'gingerbread', 'stocking'], fortnite: ['llama', 'chugjug', 'candycane'], gta: ['cash', 'wanted', 'spray'], gta6: ['spray', 'cash', 'wanted'], cod: ['dogtags', 'crate', 'grenade'],
    fc: ['football', 'trophy', 'cards'], nba: ['basketball', 'hoop', 'trophy'], roblox: ['noob', 'robux', 'brick'], rivals: ['shield', 'reactor', 'hammer'], fallguys: ['bean', 'crown', 'candycane'],
    horror: ['lantern', 'eyeball', 'coal'], party: ['dice', 'mug', 'ace'],
  };
  const LOGO = new Set(['fortnite', 'gta', 'gta6', 'cod', 'fc', 'nba', 'roblox', 'rivals', 'fallguys']), GLOBE = new Set(['fortnite', 'gta', 'gta6', 'cod', 'fc', 'nba', 'rivals']);
  const XMAS = ['#ff2d3f', '#2fd36b', '#ffd166'];
  const load = (src) => new Promise((r) => { const i = new Image(); i.onload = () => i.decode().catch(() => {}).then(() => r(i)); i.onerror = () => r(null); i.src = src; });
  const logoOf = (g) => (LOGO.has(g.id) ? `xmas/games/logo-${g.id}.webp` : g.steam ? `xmas/art/${g.steam}/logo` : '');
  const heroOf = (g) => (GLOBE.has(g.id) ? `xmas/games/globe-${g.id}.jpg` : g.steam ? `xmas/art/${g.steam}/hero` : '');

  // Colours for a game that is not in the list: the strongest ones in its own picture.
  async function coloursFrom(src) {
    const i = src && await load(src); if (!i) return XMAS;
    const c = el('canvas'); c.width = 48; c.height = 24; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0, 48, 24);
    const d = x.getImageData(0, 0, 48, 24).data, bins = Array.from({ length: 12 }, () => ({ w: 0, h: 0 }));
    for (let k = 0; k < d.length; k += 4) {
      const [r, g, b] = [d[k] / 255, d[k + 1] / 255, d[k + 2] / 255], mx = Math.max(r, g, b), mn = Math.min(r, g, b), s = mx - mn; if (s < .12) continue;
      const h = ((mx === r ? (g - b) / s : mx === g ? 2 + (b - r) / s : 4 + (r - g) / s) * 60 + 360) % 360, n = bins[Math.floor(h / 30) % 12]; n.w += s * mx; n.h += h * s * mx;
    }
    const top = bins.filter((n) => n.w > .5).sort((a, b) => b.w - a.w).slice(0, 2).map((n) => `hsl(${Math.round(n.h / n.w)} 95% 62%)`);
    return [...top, '#ffd166', '#ffffff'].slice(0, 3);
  }

  // ---------- where everything goes ----------
  let S = null, game = null, colours = XMAS, layout = null, obsScene = '', shownInObs = true;
  // Inside OBS the page is told about scene changes at once, and whether it is on screen.
  addEventListener('obsSceneChanged', (e) => { obsScene = (e.detail && e.detail.name) || ''; if (S) place(); });
  addEventListener('obsSourceVisibleChanged', (e) => { shownInObs = !e.detail || e.detail.visible !== false; });
  const unseen = () => !shownInObs || (window.obsstudio && document.hidden) || !layout || layout.hide;
  function place() {
    const scene = q.get('scene') || (V ? 'Fort Vertical' : obsScene || S.scene), own = q.get('cam');
    const spot = (S.spots || {})[scene] || {};
    const c = own ? (([x, y, w, h]) => ({ x, y, w, h }))(own.split(',').map(Number)) : spot.w && !!spot.vertical === V ? spot : null;
    const L = { scene, cam: c, hide: /^end\b|credits/i.test(scene) };
    if (V && c && c.w < 1500) {          // camera on top, game below: pine along the seam, tree standing on it
      const y = c.y + c.h; L.kind = 'seam';
      L.seam = { x: -10, y: y - 118, w: 1100 };
      L.tree = { x: 244, y: y - 72 - 208, h: 208 };   // small and against the song card, clear of the face even when leaning
      L.sign = q.get('sign') === 'left' ? { x: 6, y: y - 96, w: 290 } : { x: 768, y: y - 96, w: 304 };
      L.hooks = [[40, y - 2, 78], [250, y + 2, 78], [818, y + 6, 78], [1034, y - 2, 78]];
      L.stage = { x: 540, y: 1330, k: 1.12 }; L.hello = { x: 300, y: y + 118 };   // over the game, never over the face
    } else if (!V && c && c.w < 1100) {  // camera in a corner: frame it, hang the sign and the tree underneath
      const k = c.w / 514, b = c.y + c.h, x = Math.min(c.x, W - c.w - 8); L.kind = 'corner';
      L.frame = { x: c.x - c.w / 8, y: c.y - c.h * 2 / 9, w: c.w * 1.25 };
      L.sign = { x: x + 4 * k, y: b + 20 * k, w: 316 * k };
      L.tree = { x: x + c.w - 196 * k, y: b + 8 * k, h: 254 * k };
      L.hooks = [58, 126, 194, 262].map((o, i) => [x + (o + 4) * k, b + (118 + (i % 2) * 5) * k, 68 * k]);
      L.stage = { x: 760, y: 700, k: 1 }; L.hello = { x: x - 40, y: b + 290 * k };
    } else {                             // no small camera (starting soon, break): pine across the top and the big tree
      L.kind = 'big';
      L.top = V ? { x: -10, y: 36, w: 1100 } : { x: -10, y: -78, w: 1940 };
      L.tree = V ? { x: 640, y: 1210, h: 540 } : { x: 1450, y: 460, h: 610 };
      L.sign = V ? { x: 40, y: 404, w: 400 } : { x: 760, y: 118, w: 400 };
      L.hooks = (V ? [70, 250, 830, 1010] : [180, 560, 1360, 1740]).map((x2, i) => [x2, V ? 152 : 128 + (i % 2) * 10, V ? 104 : 120]);
      L.stage = { x: W / 2, y: V ? 1250 : 700, k: V ? 1.12 : 1 }; L.hello = V ? { x: 110, y: 1420 } : { x: 960, y: 880 };
      if (V && /^start/i.test(scene)) { L.sign = { x: 80, y: 1430, w: 460 }; L.hello = { x: 110, y: 1610 }; }
      if (!V && /^start/i.test(scene)) { L.tree = { x: 1552, y: 596, h: 480 }; L.sign = { x: 34, y: 190, w: 400 }; L.hooks = [[500, 128, 120], [1480, 132, 120], [1640, 124, 120], [1800, 134, 120]]; }   // the logo and socials are in the middle there
    }
    layout = L;
    const box = (id, r, ok = true) => { const e = $(id), show = !!r && ok && !L.hide; e.classList.toggle('gone', !show); if (r) Object.assign(e.style, { left: r.x + 'px', top: r.y + 'px', width: (r.w || r.h * 1120 / 1440) + 'px' }); };
    box('frame', L.frame); box('seam', L.seam); box('top', L.top); box('tree', L.tree, on('tree')); box('sign', L.sign, on('sign'));
    $('hooks').style.opacity = L.hide ? 0 : 1;
    [...$('hooks').children].filter((e) => !e.classList.contains('out')).forEach(spotHook);
    bulbs = on('lights') && !L.hide ? bulbPath(L) : [];
    drawTree();
  }

  // ---------- ornaments hanging from the sign, seam or top ----------
  function spotHook(e, i) { const h = layout.hooks[i]; if (!h) return; const w = h[2]; Object.assign(e.style, { left: h[0] - w / 2 + 'px', top: h[1] + 'px', width: w + 'px', animationDelay: `${-i * 1.3}s`, animationDuration: `${4.2 + i * .5}s` }); }
  // The snow globe with the game's picture inside, painted once: CSS shading here made the picture stutter.
  function globe(hero, at) {
    const c = el('canvas', '', { width: '100%', display: 'block' }); c.width = 160; c.height = 200; const x = c.getContext('2d');
    const bmp = (u) => fetch(u).then((r) => r.blob()).then((b) => createImageBitmap(b)).catch(() => null);
    Promise.all([bmp(hero), bmp('xmas/bauble-glass.webp')]).then(([h, glass]) => {
      const cx = 80, R = 64.6, cy = 54.4 + R; x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip(); x.fillStyle = '#1b2a44'; x.fillRect(0, 0, 160, 200);
      if (h) { const k = 2 * R / Math.min(h.width, h.height), w = h.width * k, t = h.height * k; x.drawImage(h, cx - R - (w - 2 * R) * at, cy - R - (t - 2 * R) * .5, w, t); }
      const g = x.createRadialGradient(cx, cy, R * .55, cx, cy, R); g.addColorStop(0, '#04081400'); g.addColorStop(1, '#0408148c'); x.fillStyle = g; x.fillRect(0, 0, 160, 200); x.restore();
      if (glass) x.drawImage(glass, 0, 0, 160, 200);
    });
    return c;
  }
  function hang(animate) {
    const kit = KITS[game.kit] || KITS.christmas, hero = heroOf(game);
    const list = hero ? [kit[0], null, kit[1], kit[2]] : [kit[0], kit[1], kit[2], game.kit === 'christmas' ? 'candycane' : kit[0]];
    const old = [...$('hooks').children];
    old.forEach((e, i) => { e.classList.add('out'); e.style.setProperty('--d', i); setTimeout(() => e.remove(), 900); });
    list.forEach((n, i) => {
      const e = el('div', 'hook' + (animate ? ' in' : '')), d = el('div');
      if (n) { const im = el('img', '', { width: '100%' }); im.src = P(n); d.append(im); }
      else d.append(globe(hero, GLOBE.has(game.id) ? .5 : .62));
      if (animate) d.style.animationDelay = i * .11 + 's';
      e.append(d); $('hooks').append(e); spotHook(e, i);
    });
  }

  // ---------- fairy lights ----------
  let bulbs = [];
  function bulbPath(L) {
    const out = [], add = (x, y) => out.push({ x, y, p: Math.random() * 6.28, s: .7 + Math.random() * .9 });
    if (L.frame) {
      const c = L.cam, k = c.w / 514, top = c.y - 9 * k, r = c.x + c.w + 5 * k, l = c.x - 5 * k, b = c.y + c.h + 6 * k;
      for (let i = 0; i <= 15; i++) add(c.x + c.w * (i + .5) / 16, top + (i % 2 ? 6 : -5) * k);
      for (let i = 1; i <= 4; i++) { add(l + (i % 2 ? 4 : -4) * k, c.y + 24 * k * i); add(r + (i % 2 ? 4 : -4) * k, c.y + 24 * k * i); }
      for (let i = 0; i < 4; i++) { add(c.x + 10 * k + 25 * k * i, b); add(c.x + c.w - 10 * k - 25 * k * i, b); }
    }
    for (const g of [L.seam, L.top]) if (g) { const n = Math.round(g.w / 58); for (let i = 0; i < n; i++) add(g.x + g.w * (i + .5) / n, g.y + g.w * .185 * (.6 + (i % 2 ? .07 : -.05))); }
    if (L.tree && on('tree')) {
      const t = L.tree, w = t.h * 1120 / 1440;
      for (let i = 0; i < 34; i++) { const v = .17 + .68 * ((i + .5) / 34) ** .8, a = Math.sin(i * 2.4) * .92; out.push({ x: t.x + w * (.5 + a * (.03 + .37 * (v - .15) / .7)), y: t.y + t.h * v, p: Math.random() * 6.28, s: .6 + Math.random(), z: Math.max(.36, t.h / 720) }); }
      out.push({ x: t.x + w * .5, y: t.y + t.h * .075, p: 0, s: .5, z: t.h / 250, star: true });
    }
    return out;
  }
  const spriteCache = new Map();
  function sprite(col) {   // a lit bulb with its glow, drawn once per colour
    let c = spriteCache.get(col); if (c) return c;
    c = el('canvas'); c.width = c.height = 96; const x = c.getContext('2d'), g = x.createRadialGradient(48, 48, 0, 48, 48, 48);
    x.fillStyle = col; x.globalAlpha = 1; const solid = x.fillStyle;
    g.addColorStop(0, '#ffffff'); g.addColorStop(.09, '#fffdf2'); g.addColorStop(.15, solid); g.addColorStop(.24, `color-mix(in srgb, ${solid} 45%, transparent)`); g.addColorStop(.5, `color-mix(in srgb, ${solid} 13%, transparent)`); g.addColorStop(1, 'transparent');
    x.fillStyle = g; x.fillRect(0, 0, 96, 96); spriteCache.set(col, c); return c;
  }

  // ---------- snow, little game items drifting down, and bursts ----------
  const back = $('back'), lights = $('lights'), fore = $('fore');
  for (const c of [back, lights, fore]) { c.width = W; c.height = H; }
  const bx = back.getContext('2d'), lx = lights.getContext('2d'), fx = fore.getContext('2d');
  const flakePic = (() => { const c = el('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.45, '#ffffffd0'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return c; })();
  const flakes = on('snow') ? Array.from({ length: V ? 62 : 74 }, () => { const z = Math.random(); return { x: Math.random() * W, y: Math.random() * H, z, v: 38 + 75 * z, r: 4 + 9 * z * z, p: Math.random() * 6.28 }; }) : [];
  let items = [], itemPics = [], bits = [], wanted = null;
  async function setItems(g = game) {
    wanted = g; const pics = (await Promise.all((KITS[g.kit] || KITS.christmas).map((n) => load(P(n))))).filter(Boolean); if (wanted !== g) return;
    // The ornament without its string.
    itemPics = pics.map((i) => { const c = el('canvas'); c.width = 72; c.height = 76; c.getContext('2d').drawImage(i, 0, 78, 300, 312, 0, 0, 72, 75); return c; });
    items = on('snow') ? Array.from({ length: 5 }, (_, k) => ({ x: W * (k + Math.random()) / 5, y: -80 - Math.random() * H, v: 60 + Math.random() * 40, a: Math.random() * 6, w: (Math.random() - .5) * 1.6, n: k, z: .42 + Math.random() * .26 })) : [];
  }
  function burst(x, y, n, k = 1) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - .5) * 2.5, v = (520 + Math.random() * 1150) * k, pic = i % 9 === 0 && itemPics.length ? itemPics[(i / 9) % itemPics.length | 0] : null;
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: Math.random() * 6, w: (Math.random() - .5) * 14, t: 0, life: 1.7 + Math.random() * 1.3, c: colours[i % 3], s: 9 + Math.random() * 12, f: Math.random() * 6, pic, snow: i % 4 === 1 });
    }
  }
  let last = performance.now(), foreDirty = false;
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now;
    if (flakes.length) {
      bx.clearRect(0, 0, W, H);
      const wind = Math.sin(t * .13) * 22;
      for (const f of flakes) {
        f.y += f.v * dt; f.x += (wind * f.z + Math.sin(t * .9 + f.p) * 14) * dt;
        if (f.y > H + 12) { f.y = -12; f.x = Math.random() * W; } if (f.x > W + 12) f.x = -12; else if (f.x < -12) f.x = W + 12;
        bx.globalAlpha = .35 + .5 * f.z; bx.drawImage(flakePic, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
      }
      bx.globalAlpha = .92;
      if (!layout || !layout.hide) for (const i of items) {
        const p = itemPics[i.n % itemPics.length]; if (!p) continue;
        i.y += i.v * dt; i.a += i.w * dt; if (i.y > H + 60) { i.y = -60 - Math.random() * 500; i.x = 40 + Math.random() * (W - 80); }
        const c = layout && layout.cam; if (c && (layout.kind === 'big' || (i.x > c.x - 60 && i.x < c.x + c.w + 60 && i.y > c.y - 50 && i.y < c.y + c.h + 50))) continue;   // never across the camera
        bx.save(); bx.translate(i.x + Math.sin(t * .8 + i.n) * 16, i.y); bx.rotate(Math.sin(i.a) * .7); bx.scale(i.z, i.z); bx.drawImage(p, -36, -38); bx.restore();
      }
    }
    lx.clearRect(0, 0, W, H); lx.globalCompositeOperation = 'lighter';
    const size = layout && layout.kind === 'corner' ? 40 * (layout.cam.w / 514) : 58;
    bulbs.forEach((b, i) => {
      const lit = b.star ? .55 + .2 * Math.sin(t * 1.7) : .35 + .65 * Math.max(0, Math.sin(t * (1.1 + b.s) + b.p)) ** .6, s = size * (b.z || 1) * (.85 + .15 * lit);
      lx.globalAlpha = lit; lx.drawImage(sprite(b.star ? '#ffd166' : colours[i % 3]), b.x - s / 2, b.y - s / 2, s, s);
    });
    if (bits.length || foreDirty) {
      if (fore.style.display) fore.style.display = '';
      fx.clearRect(0, 0, W, H); foreDirty = bits.length > 0;
      for (const b of bits) {
        b.t += dt; const drag = Math.exp(-1.5 * dt); b.vx *= drag; b.vy = b.vy * drag + 1150 * dt; if (b.vy > 340) b.vy = 340; b.x += b.vx * dt + Math.sin(b.t * 5 + b.f) * 1.4; b.y += b.vy * dt; b.a += b.w * dt * (b.pic ? .3 : 1);
        fx.globalAlpha = Math.min(1, (b.life - b.t) * 2.4); if (fx.globalAlpha <= 0) continue;
        if (b.snow) { fx.drawImage(flakePic, b.x - b.s * .7, b.y - b.s * .7, b.s * 1.4, b.s * 1.4); continue; }
        fx.save(); fx.translate(b.x, b.y); fx.rotate(b.a);
        if (b.pic) fx.drawImage(b.pic, -36, -38); else { fx.scale(1, Math.cos(b.t * 9 + b.f)); fx.fillStyle = b.c; fx.fillRect(-b.s / 2, -b.s * .32, b.s, b.s * .64); }
        fx.restore();
      }
      bits = bits.filter((b) => b.t < b.life); if (!bits.length) fore.style.display = 'none';
    }
    requestAnimationFrame(frame);
  }

  // ---------- the tree ----------
  const SLOTS = Array.from({ length: 60 }, (_, i) => { const v = .2 + .62 * Math.sqrt(((i * .754877) % 1) * .97 + .015), h = ((i * .569840) % 1) * 2 - 1; return [.5 + h * (.02 + .345 * (v - .15) / .7), v]; });
  const pic = (p) => (p.avatar ? `/face?u=${encodeURIComponent(p.avatar)}` : '');
  const BALL = ['red', 'gold', 'blue', 'purple', 'silver', 'green'];
  const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  function ornament(p, w) {
    const e = el('div', 'orn', { width: w + 'px' }), url = pic(p), b = el('img', 'ball');
    b.src = `xmas/bauble-${BALL[hash(p.key || p.id) % 6]}.webp`; e.append(b);
    if (url) { const i = el('div', 'pic'); i.style.backgroundImage = `url("${url}")`; e.append(i); }
    else if (w > 26) { const i = el('div', 'ini', { fontSize: w * .52 + 'px' }); i.textContent = [...p.name][0].toUpperCase(); e.append(i); }
    return e;
  }
  let treeKey = '', spotlight = 0;
  function drawTree(fresh) {
    if (!layout || !layout.tree) return;
    const list = (S.tree || []).slice(0, 60), h = layout.tree.h, w = h * 1120 / 1440, key = h + '|' + list.map((p) => p.key + Math.floor(Math.log2(p.score + 1)) + (p.avatar ? 1 : 0)).join();
    if (key === treeKey) return; treeKey = key;
    const box = $('orns'); box.textContent = '';
    // With many names the baubles get smaller, and a bigger gift means a bigger one.
    const base = h * (list.length > 36 ? .062 : list.length > 16 ? .075 : .09);
    list.forEach((p, i) => {
      const o = ornament(p, base * Math.min(1.7, 1 + Math.log10(1 + p.score / 40) * .4)); o.style.left = SLOTS[i][0] * w + 'px'; o.style.top = SLOTS[i][1] * h + 'px';
      if (p.key === fresh) o.classList.add('new');
      if (h > 400) { const n = el('div', 'who ribbon'); n.textContent = p.name; n.style.translate = `${(.5 - SLOTS[i][0]) * 130}% 0`; o.append(n); }
      box.append(o);
    });
  }
  setInterval(() => {   // on the big tree the names take turns
    const o = [...$('orns').children]; o.forEach((e) => e.classList.remove('show'));
    if (layout && layout.kind === 'big' && o.length) o[(spotlight += 7) % o.length].classList.add('show');
  }, 2600);

  const greet = []; let greeting = false;
  const WHAT = { follow: 'IS ON THE TREE', sub: 'SUBBED: HUNG ON THE TREE', raid: 'RAIDED THE TREE', bits: 'DECORATED THE TREE', gift: 'DECORATED THE TREE' };
  function hello(m) {
    // Tapping a gift over and over should not queue up a hundred cards.
    const same = greet.find((g) => g.person.key === m.person.key); if (same) { same.person = m.person; return; }
    m.t = Date.now(); if (greet.length > 12) greet.shift(); greet.push(m); if (!greeting) nextHello();
  }
  async function nextHello() {
    greeting = true;
    while (greet.length) {
      while (busy) await wait(300);
      const m = greet.shift(), p = m.person; if (unseen() || !on('tree') || Date.now() - m.t > 90000) { drawTree(); continue; }
      const box = $('hello'), card = el('div', 'card'), t = el('div', 't'), n = el('div', 'n'), w = el('div', 'w');
      n.textContent = p.name; w.textContent = m.fresh ? WHAT[p.kind] || WHAT.follow : 'MADE THEIR ORNAMENT BIGGER'; t.append(n, w);
      const o = ornament(p, 96); o.style.position = 'relative'; o.style.transform = 'none'; o.classList.remove('orn'); o.classList.add('orn'); o.style.flex = 'none';
      card.append(o, t); box.className = ''; box.textContent = ''; box.append(card);
      box.style.left = layout.hello.x + 'px'; box.style.top = layout.hello.y + 'px';
      const over = box.offsetWidth + layout.hello.x - (W - 14); if (over > 0) box.style.left = layout.hello.x - over + 'px';
      sound('sparkle', .5); await wait(greet.length > 4 ? 1500 : 3000);
      box.className = 'bye'; await wait(380); treeKey = ''; drawTree(p.key); $('tree').classList.remove('bump'); void $('tree').offsetWidth; $('tree').classList.add('bump');
      if (layout.tree) burst(layout.tree.x + layout.tree.h * .39, layout.tree.y + layout.tree.h * .5, 14, .4);
      await wait(500); box.textContent = '';
    }
    greeting = false;
  }

  // ---------- the clock ----------
  let skew = 0, shown = '';
  function tick() {
    if (!S) return;
    const left = S.startAt ? Math.max(0, S.startAt + S.hours * 3600e3 - (Date.now() + skew)) : null, c = $('clock');
    let txt;
    if (left === null) txt = `${S.hours} HOURS`; else if (!left) txt = 'WE DID IT'; else { const s = Math.ceil(left / 1000), p = (n) => String(n).padStart(2, '0'); txt = `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; }
    if (txt !== shown) { shown = txt; const time = /^\d\d+:/.test(txt); c.className = time ? '' : 'words'; if (time) c.innerHTML = [...txt].map((x) => (x === ':' ? '<i>:</i>' : `<b>${x}</b>`)).join(''); else c.textContent = txt; }
    const n = `${S.opened}/${S.hours}`, e = $('count').lastElementChild; if (e.textContent !== n) e.textContent = n;
  }
  setInterval(tick, 250);

  // ---------- sound (only the wide page: both OBS pictures share one sound mix) ----------
  const buffers = {}; let ac = null;
  const LEVEL = { sleigh: .5, pop: .55, sparkle: .3, air: .35, roll: .45, cheer: .3 };
  function sound(name, gain = 1) {
    if (V || quiet || q.get('mute') === '1' || !S || !S.sound) return;
    try {
      if (!ac) { ac = new AudioContext(); for (const n of Object.keys(LEVEL)) fetch(`/sounds/${n}.wav`).then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).then((b) => { buffers[n] = b; }).catch(() => {}); }
      if (ac.state !== 'running') ac.resume().catch(() => {});
      const b = buffers[name]; if (!b || ac.state !== 'running') return;
      const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = LEVEL[name] * gain * (S.sound / 100) * .5; s.connect(g); g.connect(ac.destination); s.start();
    } catch { /* never let a sound stop the picture */ }
  }

  // ---------- the present ----------
  let busy = false; const todo = [];
  const run = async () => { if (busy) return; busy = true; while (todo.length) { try { await todo.shift()(); } catch (e) { console.error(e); } } busy = false; };
  const anim = (e, k, o) => e.animate(k, { fill: 'forwards', ...o }).finished.catch(() => {});
  // The 40 pictures of a present opening sit in one sheet. Decoded off to the side, so nothing stutters.
  const sheetOf = (kit) => fetch(`xmas/games/present-${kit}.webp`).then((r) => r.blob()).then((b) => createImageBitmap(b)).catch(() => null);
  const cellOf = (c, sheet, f) => { const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.drawImage(sheet, (f % 8) * 460, Math.floor(f / 8) * 560, 460, 560, 0, 0, c.width, c.height); };
  // The light behind it is painted once, small, then only stretched and turned.
  { const x = $('rays').getContext('2d'); x.translate(425, 425); x.fillStyle = '#fff3c8'; for (let i = 0; i < 18; i++) { x.rotate(Math.PI / 9); x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 425, 0, .125); x.fill(); } const g = x.createRadialGradient(0, 0, 0, 0, 0, 425); g.addColorStop(.06, '#0004'); g.addColorStop(.88, '#0000'); x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(-425, -425, 850, 850); }
  function paintGlow(col) { const x = $('glow').getContext('2d'), g = x.createRadialGradient(150, 150, 0, 150, 150, 150); g.addColorStop(0, '#fff7dcf2'); g.addColorStop(.2, '#ffe09aa8'); g.addColorStop(.48, `color-mix(in srgb, ${col} 46%, transparent)`); g.addColorStop(.94, `color-mix(in srgb, ${col} 0%, transparent)`); x.clearRect(0, 0, 300, 300); x.fillStyle = g; x.fillRect(0, 0, 300, 300); }
  async function openPresent(kit, content, middle, big, col) {
    paintGlow(col || colours[0]);
    const L = layout, st = L.stage, [sheet] = await Promise.all([sheetOf(kit), document.fonts.ready]);
    const box = $('box'), glow = $('glow'), rays = $('rays'), rev = $('reveal');
    for (const e of [box, glow, rays, rev]) e.getAnimations().forEach((a) => a.cancel());
    Object.assign(box.style, { left: st.x - 230 + 'px', top: st.y - 280 + 'px' }); let drawn = -1; const cell = (f) => { if (f !== drawn && sheet) { drawn = f; cellOf(box, sheet, f); } }; cell(0);
    for (const e of [glow, rays]) Object.assign(e.style, { left: st.x + 'px', top: st.y + 20 + 'px' });
    rev.textContent = ''; rev.append(...content); rev.style.width = '1000px'; rev.style.left = st.x - 500 + 'px'; rev.style.transform = 'none'; await Promise.all([...rev.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
    const tall = rev.offsetHeight, k = st.k; rev.style.top = st.y - 90 * k - tall + 'px';
    sound('sleigh');
    await anim(box, [
      { opacity: 1, transform: `translateY(${-st.y - 420}px) scale(${k}) rotate(-16deg)`, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { opacity: 1, transform: `translateY(0) scale(${k * 1.14},${k * .8}) rotate(0deg)`, offset: .5, easing: 'cubic-bezier(.2,.7,.4,1)' },
      { opacity: 1, transform: `translateY(-54px) scale(${k * .95},${k * 1.06}) rotate(5deg)`, offset: .7, easing: 'cubic-bezier(.5,0,.8,.5)' },
      { opacity: 1, transform: `translateY(0) scale(${k * 1.06},${k * .93}) rotate(0deg)`, offset: .87 }, { opacity: 1, transform: `translateY(0) scale(${k})` }], { duration: 980 });
    await wait(big ? 420 : 200);
    if (big) sound('roll', .8);
    const t0 = performance.now(), pre = big ? 1400 : 640; let popped = false;
    await new Promise((done) => { const step = (n) => {
      const t = n - t0; let f;
      if (t < pre) f = big ? Math.floor(t / 60) % 11 : Math.floor(t / pre * 12); else f = 12 + Math.floor((t - pre) / 30);
      if (f >= 12 && !popped) {
        popped = true; middle(); sound('pop'); setTimeout(() => sound('sparkle', .8), 130); if (big) setTimeout(() => sound('cheer', .8), 160);
        burst(st.x, st.y + 10, V ? 90 : 110, k);
        anim(glow, [{ opacity: 0, transform: 'scale(.1)' }, { opacity: 1, transform: 'scale(.95)', offset: .1 }, { opacity: .55, transform: 'scale(.8)', offset: .35 }, { opacity: 0, transform: 'scale(.9)' }], { duration: 3000, easing: 'ease-out' });
        anim(rays, [{ opacity: 0, transform: 'rotate(0) scale(.3)' }, { opacity: 1, transform: 'rotate(8deg) scale(1)', offset: .14 }, { opacity: .8, transform: 'rotate(34deg) scale(1)', offset: .7 }, { opacity: 0, transform: 'rotate(48deg) scale(1)' }], { duration: big ? 5600 : 3600 });
        anim(rev, [{ opacity: 0, transform: `translateY(${tall * .5 + 160}px) scale(.05) rotate(-10deg)` }, { opacity: 1, transform: 'translateY(-26px) scale(1.12) rotate(2deg)', offset: .5, easing: 'ease-in-out' }, { opacity: 1, transform: 'translateY(6px) scale(.97) rotate(-.6deg)', offset: .76, easing: 'ease-in-out' }, { opacity: 1, transform: 'none' }], { duration: 760, easing: 'cubic-bezier(.15,.8,.3,1)' });
      }
      cell(Math.min(39, f)); if (f < 39) requestAnimationFrame(step); else done();
    }; requestAnimationFrame(step); });
    await wait(big ? 5200 : 1900);
    anim(box, [{ opacity: 1, transform: `scale(${k})` }, { opacity: 1, transform: `scale(${k * 1.08},${k * .9})`, offset: .3 }, { opacity: 0, transform: `translateY(${H - st.y + 500}px) scale(${k}) rotate(14deg)` }], { duration: 620, easing: 'ease-in' });
    sound('air', .8);
    const s = L.sign || st; // the reveal shrinks away into the sign
    await anim(rev, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'translateY(-14px) scale(1.06)', offset: .22 }, { opacity: 0, transform: `translate(${s.x + (s.w || 0) / 2 - st.x}px, ${s.y + 40 - (st.y - 90 * k - tall / 2)}px) scale(.08)` }], { duration: 560, easing: 'ease-in' });
    rev.textContent = ''; if (sheet) { if (kit === game.kit) { $('mini').kit = kit; cellOf($('mini'), sheet, 0); } sheet.close(); }
  }
  function titleFor(g) {
    const src = logoOf(g), out = [];
    const words = () => { const d = el('div', 'title'); d.textContent = g.name; return d; };
    if (src) { const i = el('img', 'logo'); i.src = src; i.onerror = () => i.replaceWith(words()); out.push(i); } else out.push(words());
    const l = el('div', 'line'); l.textContent = g.line || 'UNWRAPPING A NEW GAME'; out.push(l); return out;
  }
  async function wear(g, animate) {   // put the game's look on everything
    const held = window.xmas.hold; if (held && held.game.id !== g.id) return;   // an app preview moved on to another game
    game = g; colours = g.colors || XMAS;
    document.body.style.setProperty('--a', colours[0]); document.body.style.setProperty('--b', colours[1]); document.body.style.setProperty('--c', colours[2]);
    if (!busy && $('mini').kit !== g.kit) { $('mini').kit = g.kit; sheetOf(g.kit).then((b) => { if (b) { if (game === g) cellOf($('mini'), b, 0); b.close(); } }); }   // when a present is being opened it does this itself
    hang(animate); if (wanted !== g) setItems();
    if (!g.colors) { const c = await coloursFrom(heroOf(g)); if (game === g) { colours = c; document.body.style.setProperty('--a', c[0]); } }
  }
  const old = (t) => Date.now() - t > 20000;   // it waited while this scene was off screen: do not replay it late
  function switchTo(g) {
    const t = Date.now();
    todo.push(async () => {
      if (!S || g.id !== S.game.id) return;     // you moved on before it was this one's turn
      if (unseen() || old(t)) return wear(g, false);
      await setItems(g);   // so its own things fly out of the box
      await openPresent(g.kit, titleFor(g), () => wear(g, true), false, g.colors && g.colors[0]);
    });
    run();
  }
  function hourly(m) {
    const at = Date.now();
    todo.push(async () => {
      if (unseen() || old(at)) return;
      const t = el('div', 'tag'), s = el('small'), b = el('b'); s.textContent = m.n >= m.of ? 'PRESENT ' + m.n + ' OF ' + m.of : `HOUR ${m.n} OF ${m.of}`; (m.text || 'MERRY CHRISTMAS').split(/\s+/).forEach((x) => { const e = el('span', '', { whiteSpace: 'nowrap' }); e.textContent = x; b.append(e, ' '); }); t.append(s, b);
      await openPresent('christmas', [t], () => {}, true);
      if (m.n >= m.of) for (let i = 0; i < 6; i++) { burst(W * (.15 + Math.random() * .7), H * (.35 + Math.random() * .3), 60, .8); await wait(500); }
    });
    run();
  }

  // The first present of a session makes the graphics card prepare everything it needs, which stutters.
  // So one is opened straight after loading, too faint to see and without sound.
  let quiet = false;
  function rehearse() {
    todo.push(async () => {
      await wait(1200); if (unseen()) return; quiet = true;
      for (const e of [$('stage'), fore]) e.style.opacity = .006;
      try { await openPresent(game.kit, titleFor(game), () => hang(true), false); await wait(1500); } finally { quiet = false; bits = []; for (const e of [$('stage'), fore]) e.style.opacity = ''; }
    });
    run();
  }

  // ---------- talking to Stream Hub ----------
  let target = '', layKey = '';
  function got(d) {
    if (window.xmas.hold) d = { ...d, ...window.xmas.hold };   // only the previews inside the Stream Hub app set this
    const first = !S; S = d; skew = d.now - Date.now();
    const k = JSON.stringify([d.scene, d.spots]); if (k !== layKey) { layKey = k; if (!first) place(); }
    if (first) { sound('pop', 0); game = d.game; target = d.game.id; place(); wear(d.game, true); if (!window.xmas.hold) rehearse(); } else if (d.game.id !== target) { target = d.game.id; switchTo(d.game); }
    if (!greet.length && !greeting) drawTree();
    tick();
  }
  function act(d) { if (d.do === 'hang') hello(d); else if (d.do === 'present') hourly(d); else if (d.do === 'switch') { todo.push(async () => { await setItems(d.game); await openPresent(d.game.kit, titleFor(d.game), () => wear(d.game, true), false, d.game.colors && d.game.colors[0]); }); run(); } }
  function connect() {
    addEventListener('message', (e) => { if (e.source !== parent || !e.data) return; const m = e.data; if (m.type === 'xmas') got(m.data); else if (m.type === 'xmas-do' && S) act(m.data); });
    parent.postMessage({ from: 'xmas' }, '*');
  }
  connect(); requestAnimationFrame(frame);
  window.xmas = { get state() { return { S, layout, game, busy, bits: bits.length }; }, burst, act, hold: null, dress: (g) => { todo.length = 0; target = g.id; S = { ...S, game: g }; wear(g, true); }, show: (d) => got({ ...S, now: Date.now() + skew, ...d }) };
})();
