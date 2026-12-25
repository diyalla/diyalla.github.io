// Shared by every demo: one animation loop that only runs what is on screen, the pointer, parallax and on-demand scripts.
window.Site = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, cx: -9999, cy: -9999 };
  const items = new Map(); let raf = 0, last = 0;
  const io = new IntersectionObserver((list) => { for (const e of list) { const it = items.get(e.target); if (it) it.forEach((x) => { x.on = e.isIntersecting; }); } wake(); }, { rootMargin: '80px' });
  function wake() { if (!raf && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0; const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now; let any = false;
    pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 6); pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 6);
    for (const set of items.values()) for (const it of set) if (it.on) { any = true; it.fn(dt, now / 1000); }
    if (any && !document.hidden) raf = requestAnimationFrame(frame);
  }
  // Calls fn(dt, time) every frame while el is near the screen.
  function watch(el, fn) { const it = { fn, on: false }; if (!items.has(el)) items.set(el, []); items.get(el).push(it); io.unobserve(el); io.observe(el); return () => { it.on = false; }; }
  addEventListener('pointermove', (e) => { pointer.cx = e.clientX; pointer.cy = e.clientY; if (e.pointerType === 'mouse') { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer.x = pointer.y = 0; pointer.cx = pointer.cy = -9999; });
  document.addEventListener('visibilitychange', wake);

  const loads = {};
  const script = (src) => loads[src] = loads[src] || new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete loads[src]; s.remove(); no(new Error('Could not load ' + src)); }; document.head.append(s); });
  async function engine() {
    await Promise.all([script('engine/three.min.js'), script('engine/shapes.js'), ...['700', '800', '900'].map((w) => document.fonts.load(w + ' 40px "Montserrat Hub"'))]);
    await script('engine/credits-show.js');
  }
  const near = (el, fn, margin = '900px') => { const o = new IntersectionObserver((l) => { if (l.some((e) => e.isIntersecting)) { o.disconnect(); fn(); } }, { rootMargin: margin }); o.observe(el); };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const store = { get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } } };

  if (!calm) addEventListener('DOMContentLoaded', () => {
    // data-depth: how far a layer slides against the page. data-lean: a picture that stands up as it reaches the middle.
    for (const n of document.querySelectorAll('[data-depth]')) { const d = Number(n.dataset.depth), swing = Number(n.dataset.swing || 0), box = n.parentElement; watch(box, () => { const r = box.getBoundingClientRect(), off = r.top + r.height / 2 - innerHeight / 2; n.style.transform = `translate3d(${(-pointer.sx * swing).toFixed(1)}px,${(off * d - pointer.sy * swing * .5).toFixed(1)}px,0)`; }); }
    for (const n of document.querySelectorAll('[data-lean]')) { const s = Number(n.dataset.lean), img = n.querySelector('img'); watch(n, () => { const r = n.getBoundingClientRect(), k = clamp((r.top + r.height / 2 - innerHeight * .5) / innerHeight, -.6, 1); img.style.transform = `translate3d(0,${(k * 60).toFixed(1)}px,0) rotateX(${(k * 30 - pointer.sy * 4).toFixed(2)}deg) rotateY(${(k * s * 26 + pointer.sx * 6).toFixed(2)}deg) scale(${(1 - Math.abs(k) * .08).toFixed(3)})`; }); }
  });
  const visit = { start: Date.now(), screens: new Set(), chats: 0, likes: 0, cuts: 0, plans: 0, scrolled: 0 }; let was = scrollY; addEventListener('scroll', () => { visit.scrolled += Math.abs(scrollY - was); was = scrollY; }, { passive: true });   // counted for the credits at the end, kept only in this tab
  return { visit, calm, pointer, watch, engine, script, near, clamp, el, store };
})();
