// The two real apps on this page run in their own frames. This loads them when they get close, opens them full screen, and drives the Battle Planner tour.
(() => {
  const { calm, watch, near, clamp, el } = Site;
  for (const app of document.querySelectorAll('.app')) {
    const frame = app.querySelector('iframe'), full = app.querySelector('.full'), name = app.dataset.name; let off = [];
    near(app, () => { frame.src = frame.dataset.src; }, '1400px');
    const close = () => { app.classList.remove('open'); app.removeAttribute('role'); app.removeAttribute('aria-modal'); document.documentElement.classList.remove('locked'); off.forEach((n) => { n.inert = false; }); off = []; full.textContent = 'Full screen'; full.focus({ preventScroll: true }); app.dispatchEvent(new Event('shut')); };
    const open = () => { app.classList.add('open'); app.setAttribute('role', 'dialog'); app.setAttribute('aria-modal', 'true'); app.setAttribute('aria-label', name); document.documentElement.classList.add('locked'); for (let n = app; n !== document.body; n = n.parentElement) for (const s of n.parentElement.children) if (s !== n && !s.inert && s.tagName !== 'SCRIPT') { s.inert = true; off.push(s); } full.textContent = 'Close'; full.focus({ preventScroll: true }); };
    full.onclick = () => (app.classList.contains('open') ? close() : open()); addEventListener('keydown', (e) => { if (e.key === 'Escape' && app.classList.contains('open')) close(); });
    const go = app.querySelector('.go'); if (go) go.onclick = () => { if (matchMedia('(max-width: 760px)').matches) open(); else { app.classList.add('mine'); frame.focus(); } };
  }

  // ---- Clip Poster: the page can break the internet it sees ----
  const post = document.getElementById('app-poster'), tell = (m) => post.querySelector('iframe').contentWindow.postMessage(m, '*'), say = document.getElementById('netsay'), net = document.getElementById('net'), refuse = document.getElementById('refuse');
  net.onchange = () => { if (net.checked) Site.visit.cuts++; document.getElementById('clip-poster').classList.toggle('offline', net.checked); tell({ online: !net.checked }); say.textContent = net.checked ? 'The internet is off. Uploads stop where they are and keep trying. Leave it off for long and the app gives up and says so.' : 'The internet is back. Uploads carry on by themselves.'; };
  refuse.onchange = () => { tell({ refuse: refuse.checked }); say.textContent = refuse.checked ? 'TikTok will say no to the next post. The other three still go out.' : 'TikTok is accepting posts again. Press Try again on the one it refused.'; };
  addEventListener('message', (e) => { if (e.source === post.querySelector('iframe').contentWindow && e.data && e.data.ready) tell({ online: !net.checked, refuse: refuse.checked }); });

  // ---- Battle Planner: the page scrolls the real app from step to step ----
  const tour = document.getElementById('tour'), app = document.getElementById('app-planner'), frame = app.querySelector('iframe'), steps = [...document.querySelectorAll('#steps li')]; let marks = null, last = -1, step = -1;
  addEventListener('message', (e) => { if (e.source === frame.contentWindow && e.data && e.data.marks) { marks = e.data.marks; last = -1; } });
  const ease = (k) => k * k * k * (k * (k * 6 - 15) + 10), keys = () => { const pad = 64; return [0, marks.boss - pad, marks.team - pad, marks.gear - pad, marks.plan - pad, marks.plan - pad + 520].map((y) => clamp(y, 0, marks.end)); };
  watch(tour, (dt) => { if (app.matches('.mine, .open')) Site.visit.plans += dt; });
  if (!calm) watch(tour, () => {
    const r = tour.getBoundingClientRect(), k = clamp(-r.top / (r.height - innerHeight)); if (r.top > innerHeight * .5 || r.bottom < innerHeight * .5) app.classList.remove('mine');
    if (marks && !app.matches('.mine, .open')) { const K = keys(), at = k * (K.length - 1), i = Math.min(K.length - 2, Math.floor(at)), f = ease(clamp((at - i - .3) / .7)), y = Math.round(K[i] + (K[i + 1] - K[i]) * f); if (y !== last) { last = y; frame.contentWindow.postMessage({ scroll: y }, '*'); } }
    const s = clamp(Math.floor(k * 5 - .25), 0, 3); if (s !== step) { step = s; steps.forEach((n, i) => n.toggleAttribute('data-on', i === s)); }
  });
})();
