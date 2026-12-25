// The end: Stream Hub's real credits, thanking this visitor for what they did on the page.
(() => {
  const { calm, watch, engine, near, visit } = Site, box = document.getElementById('credits-roll'), canvas = document.getElementById('endshow'), again = document.getElementById('again'); let show, t = 0, on = false, busy = false, failed = false;
  const size = () => { const q = Math.min(devicePixelRatio || 1, 1.5); return [Math.round(canvas.clientWidth * q), Math.round(canvas.clientHeight * q)]; };
  function did() {
    const s = Math.round((Date.now() - visit.start) / 1000), it = (name, over, value, unit, avatar) => ({ p: { id: name, name, avatar: avatar || '' }, platform: 'none', over, value, unit: value === 1 ? unit : unit + 's' });
    const hub = visit.chats + visit.likes, all = [visit.screens.size && it('The wall', 'you turned over', visit.screens.size, 'screen'), hub && it('Stream Hub', 'you sent', hub, visit.chats ? (visit.likes ? 'chats and like' : 'chat') : 'like', 'apps/stream/icon.png'), visit.cuts && it('Clip Poster', 'you cut the internet', visit.cuts, 'time', 'img/clip-poster-icon.png'), visit.plans && it('Battle Planner', 'you used it for', Math.round(visit.plans), 'second')].filter(Boolean);
    const list = [...all, it('This page', 'you stayed for', s, 'second'), it('Scrolling', 'you covered', Math.max(1, Math.round(visit.scrolled / innerHeight)), 'screen')].slice(0, 4); return list.length === 3 ? list.slice(0, 2) : list;   // medals stand in pairs
  }
  // These medals are for apps, so they don't carry the Twitch or TikTok badge a viewer's medal has.
  const bare = (o) => { o.traverse((c) => { if (c.isGroup && Math.abs(c.position.x - .74) < .001 && Math.abs(c.position.y + .66) < .001) c.visible = false; }); return o; };
  async function play() {
    if (busy || failed) return; busy = true; again.hidden = true;
    try {
      await engine(); const items = did(), who = (Site.store.get('name') || '').trim().toUpperCase();
      class Visit extends CreditsShow { words(l, p, len, n, s, c) { return super.words(l, p, n === 'Closing' ? 1e5 : len, n, s, c); } }
      if (show) show.clear(); else show = new Visit(canvas, { accent: '#ffffff', title: '', sub: '', end: "LET'S TALK", hold: 0, mvp: false, mentions: false, size });
      show.medal = (...a) => bare(CreditsShow.prototype.medal.apply(show, a)); show.wall = (w, i, rank, n) => CreditsShow.prototype.wall.call(show, ['YOUR', 'VISIT'], items, 1, n); show.opts.title = who ? `THANKS ${who}` : 'THANKS FOR VISITING';
      const none = { name: '', likers: [], yappers: [], gifters: [], follows: [], subs: [], raids: [], everyone: [] };
      await show.build({ tiktok: none, twitch: none, regulars: [{ id: 'x', name: 'x', platform: 'tiktok', streams: 1 }] }); t = calm ? show.acts[1].t + 5 : 0; show.draw(t); box.classList.add('ready'); on = !calm; again.hidden = false;
    } catch (e) { failed = true; console.info('Credits not available.', e.message); }
    busy = false;
  }
  near(box, () => engine().catch(() => {}), '1200px');
  new IntersectionObserver((l) => { if (l[0].isIntersecting && !show) play(); }, { threshold: .45 }).observe(box);
  again.onclick = play; watch(canvas, (dt) => { if (on && !busy && show.scene) { t += dt; show.draw(t); } });
  let w = canvas.clientWidth, timer; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { if (show && canvas.clientWidth !== w) { w = canvas.clientWidth; play(); } }, 300); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); on = false; });
})();
