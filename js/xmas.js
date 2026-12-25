// The Christmas overlay is Stream Hub's own page. Here the buttons do what the app does by itself when a game opens.
(() => {
  const { calm, near, el } = Site, box = document.getElementById('xmas-set'), frame = box.querySelector('iframe'), row = document.getElementById('games'), say = document.getElementById('xmas-say'), hangBtn = document.getElementById('hang'), gift = document.getElementById('present');
  const G = [['christmas', 'Merry Christmas', 'christmas', 'MERRY CHRISTMAS', '#e3192d #17a34a #ffd166'], ['fortnite', 'Fortnite', 'fortnite', 'MERRY VICTORY ROYALE', '#3b8bff #b14cff #ffe14a'], ['gta', 'GTA', 'gta', 'NAUGHTY LIST: FIVE STARS', '#7ed957 #ffffff #ff5a36'], ['roblox', 'Roblox', 'roblox', 'OOF THE HALLS', '#ff3b45 #ffffff #3ba0ff'], ['phasmo', 'Phasmophobia', 'horror', 'GHOST OF CHRISTMAS PRESENT', '#7ab8ff #ffb25a #e6e9f5']].map(([id, name, kit, line, c]) => ({ id, name, kit, line, colors: c.split(' '), steam: 0 }));
  const DARES = ['Chat picks the next song', 'Sing one line of a Christmas song', 'Whisper only for 5 minutes', 'Next loss: ho ho ho out loud'];
  const start = Date.now() - 5.14 * 3600e3, tree = ['LunaLoops', 'PixelPanda', 'CoffeeKid', 'BananaBandit', 'NightOwl22', 'MapleMoose', 'Tofu', 'SnowDayz', 'KettleCorn', 'Biscuit', 'OtterPop', 'Juno', 'WaffleWes', 'Zed'].map((name, i) => ({ key: 'd' + i, id: 'd' + i, name, platform: 'tiktok', kind: 'follow', score: (i * 53) % 190, at: i }));
  let game = G[0], opened = 5, ready = false, run = null, rest = 0;
  const send = (type, data) => frame.contentWindow.postMessage({ type, data }, '*'), state = () => send('xmas', { now: Date.now(), startAt: start, hours: 24, opened, scene: 'Break', spots: {}, sound: 0, game, tree, hung: tree.length });
  // Holds the overlay still while nobody can see it (from the app's own previews).
  function brake(win) {
    const raf = win.requestAnimationFrame.bind(win), held = []; let on = true, paused = []; win.requestAnimationFrame = (cb) => (on ? raf(cb) : held.push(cb));
    return (go) => { if (go === on) return; on = go; if (!go) { paused = win.document.getAnimations().filter((a) => a.playState === 'running'); paused.forEach((a) => a.pause()); return; } paused.forEach((a) => { try { a.play(); } catch { /* its element is gone */ } }); held.splice(0).forEach((cb) => raf(cb)); };
  }
  let seen = false; const settle = () => { clearTimeout(rest); if (!run) return; run(seen && !document.hidden); if (calm) rest = setTimeout(() => run(false), 2500); };
  frame.addEventListener('load', () => { if (!frame.getAttribute('src')) return; try { run = brake(frame.contentWindow); } catch { /* opened from a folder: it just keeps running */ } settle(); });
  addEventListener('message', (e) => { if (e.source === frame.contentWindow && e.data && e.data.from === 'xmas') { ready = true; state(); } });
  near(box, () => { frame.src = frame.dataset.src; }, '1200px');
  new IntersectionObserver((l) => { seen = l[0].isIntersecting; settle(); }).observe(box); document.addEventListener('visibilitychange', settle);
  const press = () => [...row.children].forEach((b, i) => b.setAttribute('aria-pressed', G[i] === game));
  row.replaceChildren(...G.map((g) => { const b = el('button', '', g.id === 'christmas' ? 'No game' : g.name); b.type = 'button'; b.onclick = () => { if (!ready || g === game) return; game = g; press(); settle(); if (calm) { frame.contentWindow.xmas.dress(g); state(); } else state(); say.textContent = g.id === 'christmas' ? 'The game closed. Back to plain Christmas.' : `Stream Hub noticed ${g.name}. New colours, ornaments and lights.`; }; return b; })); press();
  hangBtn.onclick = () => { if (!ready) return; const name = document.getElementById('who').value.trim() || 'NewViewer', had = tree.find((p) => p.key === 'me'); if (had) { had.name = name; had.score = had.score * 2 + 40; } else tree.push({ key: 'me', id: 'me', name, platform: 'twitch', kind: 'follow', score: 60, at: 99 }); const p = tree.find((x) => x.key === 'me'); settle(); state(); send('xmas-do', { do: 'hang', person: p, fresh: !had }); say.textContent = had ? 'Your ornament just got bigger.' : 'Your name is on the tree. Press again to make the ornament bigger.'; };
  gift.onclick = () => { if (!ready || calm) { say.textContent = calm ? 'Presents are off because your device asks for less motion.' : ''; return; } opened = Math.min(24, opened + 1); send('xmas-do', { do: 'present', n: opened, of: 24, text: DARES[opened % DARES.length], game }); state(); say.textContent = 'One opens every hour, with something for me to do.'; };
})();
