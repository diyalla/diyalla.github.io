// A small stream to play with. The chat rules and replies follow Stream Hub's own; the credits are its real 3D engine.
(() => {
  const { calm, watch, engine, clamp, el, store } = Site, $ = (id) => document.getElementById(id), set = $('set'), log = $('chatlog'), over = $('overlay');
  const SONGS = [['Paper Planets', 'The Night Shift Club', 'plane'], ['Two Left Shoes', 'Party of Nine', 'shoes'], ['Left On Red', 'Bus Stop Choir', 'car'], ['Static Bloom', 'Kitefall', 'grass'], ['Long Way Up', 'Mira Vance', 'sky'], ['Half Moon Diner', 'Otto and the Lamps', 'street']].map(([title, artist, a]) => ({ title, artist, artwork: `art/${a}.webp` }));
  const COLOURS = ['#8fd4ff', '#ffb27a', '#e6a6ff', '#ffe08a', '#7fe0c0'], people = [['LunaLoops', 18, 2], ['PixelPanda', 12, 5], ['CoffeeKid', 9, 3], ['BananaBandit', 4, 6], ['NightOwl22', 6, 1]].map(([name, likes, chats], i) => ({ id: 'v' + i, name, likes, chats, c: COLOURS[i] }));
  const LINES = ['this song is so good', 'hi from Ottawa!', 'who picked this one', 'that was close', 'LETS GO', 'first time here, love this', 'the credits at the end are the best part', 'can we get a clip of that'];
  const me = { id: 'me', name: store.get('name') || '', likes: 0, chats: 0, me: true }; people.push(me);
  let qid = 0; const ask = (s, who) => ({ ...s, id: 's' + ++qid, qid: 'q' + qid, requestedBy: who.me ? called() : who.name, uid: who.me ? 'twitch:me' : 'tiktok:' + who.id, mine: !!who.me });
  const called = () => me.name.trim() || 'You'; let now = { song: ask(SONGS[0], people[0]), t: 72, d: 188 }, queue = [ask(SONGS[1], people[1])], pick = 2, show = null, playing = false, t = 0, building = false, current = -1;

  function say(who, text, bot) { const li = el('li', bot ? 'bot' : ''), b = el('b', '', bot ? 'Stream Hub' : who.me ? called() : who.name); if (who && who.c) b.style.setProperty('--c', who.c); li.append(b, text); log.append(li); while (log.children.length > 12) log.firstChild.remove(); if (!calm) li.animate([{ transform: 'translateY(14px)', opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 350, easing: 'cubic-bezier(.16,1,.3,1)' }); }
  // The song card is Stream Hub's own overlay page. It gets the same messages here as it does from the app.
  const send = (type, data) => over.contentWindow && over.contentWindow.postMessage({ type, data }, '*'), toast = (text, kind = 'ok', artwork) => send('toast', { text, kind, artwork });
  const overlay = () => send('state', { nowPlaying: now.song, current: now.song, queue, playback: { state: 'playing', time: now.t, duration: now.d }, commands: ['!play'], whoCanRequest: 'everyone', twitchWhoCanRequest: 'everyone', twitch: { channel: 'demo' } });
  addEventListener('message', (e) => { if (e.source === over.contentWindow && e.data && e.data.from === 'overlay') overlay(); });
  function ranks() {
    for (const [id, key] of [['toplikes', 'likes'], ['topchats', 'chats']]) {
      const top = people.filter((p) => p[key]).sort((a, b) => b[key] - a[key]).slice(0, 3); if (!top.includes(me)) top[3] = me;
      $(id).replaceChildren(...top.map((p) => { const s = el('span', p.me ? 'me' : ''); s.append(el('em', '', p.me ? called() : p.name), String(p[key])); return s; }));
    }
  }
  const reply = (text) => setTimeout(() => say(null, text, true), 500);
  function command(text) {
    const [cmd, ...rest] = text.trim().split(/\s+/), arg = rest.join(' '), name = called();
    if (/^!play$/i.test(cmd)) {
      if (!arg) return toast(`${name}: type a song name after the command`, 'warn');
      if (queue.length >= 6) return toast(`${name}: the queue is full`, 'warn');
      if (queue.filter((q) => q.mine).length >= 3) return toast(`${name}: you already have 3 in the queue`, 'warn');
      const known = SONGS.find((s) => s.title.toLowerCase().includes(arg.toLowerCase())), s = known || { title: arg.replace(/(^|\s)\S/g, (c) => c.toUpperCase()).slice(0, 60), artist: 'Your request', artwork: 'icon.png' };
      if (queue.some((q) => q.title === s.title)) return toast(`${name}: "${s.title}" is already queued`, 'warn');
      queue.push(ask(s, me)); const n = queue.length; overlay(); toast(`${name} added ${s.title}${n > 1 ? ` · #${n} in queue` : ' · up next'}`, 'ok', s.artwork); reply(`@${name} your song is in: ${s.title} - ${s.artist}${n > 1 ? ` (#${n} in the queue)` : ' (up next)'}`);
    } else if (/^!revoke$/i.test(cmd)) {
      const i = queue.findLastIndex((q) => q.mine); if (i < 0) return toast(`${name}: you have no song in the queue`, 'warn'); const [q] = queue.splice(i, 1); overlay(); toast(`${name} removed ${q.title}`, 'warn');
    } else if (/^!clip$/i.test(cmd)) { toast(`${name} is saving the last minute`, 'clip'); setTimeout(() => { toast(`${name}, your clip is on Discord`, 'clip'); reply(`@${name} your clip is up! Watch it on Discord`); }, 2200); }
    else if (/^!skip$/i.test(cmd)) toast(`${name}: only mods can skip`, 'warn');
  }
  function chat(text) { text = text.trim().slice(0, 120); if (!text) return; me.chats++; Site.visit.chats++; say(me, text); command(text); ranks(); }
  const like = () => { me.likes++; Site.visit.likes++; $('likes').textContent = me.likes; ranks(); };

  // ---- the credits ----
  function tally() {
    const slim = (p, x) => ({ id: p.id, name: p.me ? called() : p.name, avatar: '', ...x }), by = (k) => people.filter((p) => p[k]).sort((a, b) => b[k] - a[k]), empty = { name: '', likers: [], yappers: [], gifters: [], follows: [], subs: [], raids: [], everyone: [] };
    return { regulars: [], twitch: empty, tiktok: { ...empty, name: 'your_stream', likers: by('likes').map((p) => slim(p, { likes: p.likes })), yappers: by('chats').map((p) => slim(p, { messages: p.chats })), follows: [me, people[2], people[4]].map((p) => slim(p)), everyone: people.map((p) => slim(p)) } };
  }
  const canvas = $('credits'), size = () => { const q = Math.min(devicePixelRatio || 1, 1.5); return [Math.round(canvas.clientWidth * q), Math.round(canvas.clientHeight * q)]; };
  function mark() { const i = show.acts.findLastIndex((a) => t >= a.t - .05); if (i !== current) { current = i; [...$('acts').children].forEach((b, j) => b.setAttribute('aria-pressed', j === i)); } }
  function jump(i) { const a = show.acts[i]; t = calm ? a.t + a.len * .82 : a.t; if (!playing) open(); show.draw(t); mark(); }
  function open() { playing = true; set.classList.add('live'); $('roll').textContent = 'Back to the stream'; }
  function close() { playing = false; set.classList.remove('live'); $('roll').textContent = 'Roll the credits'; }
  async function roll() {
    if (building) return; if (playing) return close(); building = true; $('roll').disabled = true; $('roll').textContent = 'Setting the stage…'; $('hubsay').textContent = '';
    try {
      await engine(); show = show || new CreditsShow(canvas, { me: 63, accent: '#7fd06b', title: 'STREAM CREDITS', sub: 'Thank you for watching', end: 'SEE YOU SOON', hold: 3, everyone: true, mvp: true, mentions: false, shoutouts: false, size });
      await show.build(tally()); t = 0; current = -1;
      $('acts').replaceChildren(...show.acts.map((a, i) => { const b = el('button', '', a.name === a.name.toUpperCase() ? a.name[0] + a.name.slice(1).toLowerCase() : a.name); b.type = 'button'; b.onclick = () => jump(i); return b; }));
      open(); if (calm) jump(2); else show.draw(0); mark(); const r = set.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) set.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    } catch (e) { console.info('Credits not available.', e.message); close(); $('hubsay').textContent = 'Your browser could not start 3D graphics, so the credits can\'t play here.'; }
    building = false; $('roll').disabled = false;
  }
  let tick = 0; if (!calm) watch(set, (dt) => {
    if (playing && show && show.scene) { t += dt * 1.12; if (t >= show.len) { close(); return; } show.draw(t); mark(); }
    else { now.t += dt; tick += dt; if (now.t >= now.d) next(); else if (tick > .5) { tick = 0; overlay(); } }
  });
  function next() { now = { song: queue.shift() || ask(SONGS[pick++ % SONGS.length], people[pick % 5]), t: 0, d: 170 + pick * 7 % 60 }; overlay(); }
  let seen = false; new IntersectionObserver((l) => { seen = l[0].isIntersecting; }).observe(set);
  let line = 0; setInterval(() => { if (!seen || playing || document.hidden || line > 60) return; const p = people[(line * 3 + 1) % 5]; line++; if (line % 3) { p.likes++; } else p.chats++; if (line % 2) say(p, LINES[line % LINES.length]); ranks(); }, 2600);
  let wide = canvas.clientWidth; addEventListener('resize', () => { if (show && playing && canvas.clientWidth !== wide) close(); wide = canvas.clientWidth; });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); show = null; close(); });

  $('who').value = me.name; $('who').addEventListener('input', (e) => { me.name = e.target.value.slice(0, 18); store.set('name', me.name); ranks(); });
  $('chatform').addEventListener('submit', (e) => { e.preventDefault(); chat($('msg').value); $('msg').value = ''; });
  document.querySelectorAll('[data-say]').forEach((b) => b.addEventListener('click', () => chat(b.dataset.say)));
  $('like').addEventListener('click', like);
  $('roll').addEventListener('click', roll); Site.camera(set);
  people.slice(0, 5).forEach((p, i) => say(p, LINES[i])); overlay(); ranks();

  // ---- the stream taken apart ----
  const deck = $('deck'), plies = [...deck.children], pin = deck.closest('.apart');
  const pose = (k) => {
    const e = k * k * (3 - 2 * k), small = innerWidth < 900, gap = deck.clientWidth * (small ? .3 : .27) * e, P = Site.pointer;
    deck.style.transform = `translate3d(0,0,${-e * deck.clientWidth * (small ? .7 : .6)}px) rotateX(${-e * (small ? 20 : 12) - P.sy * 4}deg) rotateY(${-e * (small ? 46 : 52) + P.sx * 7}deg)`;
    plies.forEach((p, i) => { p.style.transform = `translate3d(0,0,${(i - 1) * gap * 1.25 + i}px)`; p.lastElementChild.style.opacity = clamp(e * 2 - 1); });
  };
  if (calm) pose(1); else watch(pin, () => { const r = pin.getBoundingClientRect(); pose(clamp((-r.top + innerHeight * .12) / (r.height - innerHeight) * 1.25)); });
})();
