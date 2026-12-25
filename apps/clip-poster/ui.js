'use strict';
const PLATFORMS = ['youtube', 'tiktok', 'instagram', 'snapchat'];
const NAME = { youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram', snapchat: 'Spotlight' };
const ICON = {
  youtube: '<rect x="2" y="5" width="20" height="14" rx="4"/><path class="solid" d="M10 9l5.5 3-5.5 3z"/>',
  tiktok: '<path d="M14 3v11.5a4 4 0 1 1-4-4"/><path d="M14 3c.3 2.8 2.2 4.7 5 5"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle class="solid" cx="17.2" cy="6.8" r="1.2"/>',
  snapchat: '<path d="M12 3c-3.2 0-5 2.3-5 5.200v2.300l-2 .6c0 1 1.3 1.3 1.7 1.9.3 1.5-1.7 3-3.2 3.5.3 1 2 1.1 2.6 1.400l.5 1.300c1.2-.2 2-.1 2.9.5.8.6 1.5.9 2.5.9s1.7-.3 2.5-.9c.9-.6 1.7-.7 2.9-.5l.5-1.300c.6-.3 2.3-.4 2.6-1.4-1.5-.5-3.5-2-3.2-3.5.4-.6 1.7-.9 1.7-1.900l-2-.6V8.200C17 5.3 15.2 3 12 3z"/>',
};
const LIMIT = { youtube: 5000, tiktok: 2200, instagram: 2200, snapchat: 160 };

let S = null;                 // latest snapshot from the app
let view = null;              // 'clip', 'posted' or 'setup'
let current = null;           // clip id
let preview = 'post';       // 'post' (as it looks in the app), 'cover' or 'video'
let plat = 'youtube';        // the platform whose text is open
let lastClip = null;
let when = 'best';
let whenAt = '';
const picks = {};             // clip -> { platform: true/false }
const edits = {};             // clip -> platform -> fields being typed
const visibility = { youtube: 'public', tiktok: 'PUBLIC_TO_EVERYONE' };
const drawn = {};             // what each platform block last showed, to avoid redrawing while typing
const $ = (id) => document.getElementById(id);

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && !['list', 'form', 'type'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c);
  return el;
}
function icon(p) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'icon'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = ICON[p]; return s; }

let toastTimer;
function toast(text, bad) { const t = $('toast'); t.textContent = text; t.className = `toast${bad ? ' bad' : ''}`; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, bad ? 8000 : 2500); }
async function act(name, arg, btn) {
  if (btn) btn.disabled = true;
  const r = await window.poster.do(name, arg);
  if (btn) btn.disabled = false;
  if (!r.ok) { toast(r.error, true); return null; }
  return r.value === undefined ? true : r.value;
}
const web = (url) => () => act('openWeb', { url });
const day = (iso) => new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const shortDay = (iso) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const clip = () => S.clips.find((c) => c.id === current);
const gone = () => S.posted.find((c) => c.id === current);
async function copy(text) { try { await navigator.clipboard.writeText(text); toast('Comment copied'); } catch { toast('That did not copy. Click Copy again.', true); } }
const seconds = (n) => (n == null ? 'Length unknown' : `${Math.round(n)} seconds`);

// ---- text being edited ----------------------------------------------------
function fieldsOf(c, p) {
  const typed = edits[c.id] && edits[c.id][p];
  return { ...(c.fields[p] || { text: '', title: '', tags: '', titles: [], comment: '' }), ...(c.drafts[p] || {}), ...(typed || {}) };
}
const timers = {};
function edit(c, p, patch) {
  const e = edits[c.id] || (edits[c.id] = {});
  e[p] = { ...(e[p] || c.drafts[p] || {}), ...patch };
  clearTimeout(timers[c.id + p]);
  timers[c.id + p] = setTimeout(() => flush(c.id, p), 350);
  drawPost(c); drawTiles(c);
}
async function flush(id, p) {
  clearTimeout(timers[id + p]); delete timers[id + p];
  const fields = edits[id] && edits[id][p];
  if (!fields) return;
  await act('saveDraft', { clipId: id, platform: p, fields });
  const c = S.clips.find((x) => x.id === id);
  if (c) c.drafts[p] = { ...fields };
  if (edits[id][p] === fields) delete edits[id][p];
}
const flushAll = () => Promise.all(Object.keys(edits).flatMap((id) => Object.keys(edits[id]).map((p) => flush(id, p))));

// ---- status in plain words -------------------------------------------------
function describe(e, prog) {
  if (prog != null) return { cls: 'wait', text: `Uploading ${Math.floor(prog * 100)}%` };
  if (!e) return null;
  switch (e.state) {
    case 'live': return { cls: e.warning ? 'wait' : 'done', text: 'Posted' };
    case 'manual': return { cls: 'done', text: !e.found ? 'Marked as posted' : e.postedAt ? `Already posted ${shortDay(e.postedAt)}` : 'Already posted' };
    case 'queued': return { cls: 'wait', text: `Waiting to upload for ${day(e.scheduledFor)}` };
    case 'scheduled': return { cls: e.twice ? 'bad' : 'wait', text: `Goes out ${day(e.scheduledFor)}` };
    case 'processing': return { cls: 'wait', text: e.videoId ? 'YouTube is processing it' : 'Going out now' };
    case 'checking': return { cls: 'wait', text: 'Checking if it went out' };
    case 'uploading': return { cls: 'wait', text: 'Starting upload' };
    case 'failed': return { cls: 'bad', text: 'Did not post' };
    default: return null;
  }
}

// ---- top bar and clip list ---------------------------------------------------
function drawTop() {
  const left = S.connections.usage;
  $('pills').replaceChildren(
    ...PLATFORMS.map((p) => { const a = S.accounts[p]; const out = a && S.lost[p]; const t = out ? `${NAME[p]}: sign in again in Connections` : a ? `${NAME[p]}: ${a.handle || a.name}` : `${NAME[p]}: not connected`; return h('button', { class: 'pill', type: 'button', title: t, 'aria-label': t, onclick: () => go('setup') }, h('span', { class: `dot${out ? ' warn' : a ? ' ok' : ''}` }), h('span', { class: 'txt' }, out ? `${NAME[p]} signed out` : NAME[p])); }),
    ...(left ? [h('span', { class: 'pill left num', title: 'TikTok, Instagram and Spotlight posts left this month on bundle.social' }, `${left.remaining} of ${left.limit} posts left`)] : []),
  );
  document.body.dataset.view = view;
  for (const v of TABS) { const b = $(`tab-${v}`); b.setAttribute('aria-selected', String(v === view)); b.tabIndex = v === view ? 0 : -1; }
  const waiting = S.clips.some((c) => !c.broken && PLATFORMS.some((p) => !c.history[p]));
  $('scheduleBtn').hidden = !PLATFORMS.some((p) => S.accounts[p]);
  $('scheduleBtn').disabled = planning || S.scheduling > 0 || !waiting;
  $('scheduleBtn').textContent = S.scheduling > 0 ? `Scheduling, ${S.scheduling} to go` : planning ? 'Checking your accounts' : 'Schedule all';
  $('warning').hidden = !(S.warning || S.folderError);
  $('warning').textContent = S.warning || S.folderError || '';
}
function drawList() {
  const list = $('list'); const top = list.scrollTop; const focused = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.clip;
  const old = view === 'posted'; const none = !(old ? S.posted : S.clips).length && h('p', { class: 'empty' }, old ? 'Nothing here yet.' : S.folderError ? 'No clips to show.' : 'Finished clips show up here as soon as their folder has a video in it.');
  const past = old ? S.posted.map((c) => h('button', { class: 'clip old', type: 'button', 'data-clip': c.id, 'aria-current': String(c.id === current), onclick: () => open(c.id, 'posted') },
    c.thumb ? h('img', { class: 'thumb', src: c.thumb, alt: '', loading: 'lazy' }) : h('span', { class: 'thumb' }), h('span', null, h('span', { class: 'name' }, c.name), h('span', { class: 'meta' }, h('br'), `Cleared ${shortDay(c.at)}`)))) : [];
  list.replaceChildren(...(none ? [none] : []), ...(old ? [] : S.clips).map((c) => {
    const missing = c.broken ? 'Folder could not be read' : [!c.cover && 'cover', !PLATFORMS.some((p) => c.fields[p] || c.drafts[p]) && 'text'].filter(Boolean).join(' or ');
    return h('button', { class: 'clip', type: 'button', 'data-clip': c.id, 'aria-current': String(view === 'clip' && c.id === current), onclick: () => open(c.id) },
      c.cover ? h('img', { class: 'thumb', src: c.cover, alt: '', loading: 'lazy' }) : c.video ? h('video', { class: 'thumb', src: `${c.video}#t=1`, preload: 'metadata', muted: true, tabIndex: -1 }) : h('span', { class: 'thumb' }),
      h('span', null, h('span', { class: 'name' }, c.name),
        h('span', { class: 'meta', style: null }, h('br'), c.broken ? missing : missing ? `No ${missing} yet` : seconds(c.info.duration)),
        h('span', { class: 'marks' }, PLATFORMS.map((p) => {
          const d = describe(c.history[p], (S.progress[c.id] || {})[p]);
          return h('span', { class: `mark ${d ? d.cls : ''}`, title: `${NAME[p]}: ${d ? d.text : 'not posted'}` }, icon(p));
        }))));
  }), ...past);
  list.scrollTop = top;
  if (focused) { const b = [...list.querySelectorAll('[data-clip]')].find((x) => x.dataset.clip === focused); if (b) b.focus({ preventScroll: true }); }
}

// ---- one clip ------------------------------------------------------------------
const TABS = ['clip', 'posted', 'setup'];
function go(v) { if (!S || v === view) return; if (view === 'clip') lastClip = current; if (v === 'setup') { flushAll(); view = v; $('main').replaceChildren(); draw(); return; } const all = v === 'posted' ? S.posted : S.clips; const id = v === 'clip' && all.some((c) => c.id === lastClip) ? lastClip : all[0] && all[0].id; open(id, v); }
function open(id, v = 'clip') { flushAll(); current = id; view = v; if (v === 'clip') plat = firstPlat(); for (const k of Object.keys(drawn)) delete drawn[k]; $('main').replaceChildren(); delete $('main').dataset.clip; draw(); }
// Open the platform that needs you first: one that failed, else the first one still to post.
function firstPlat() { const c = clip(); if (!c || c.broken) return 'youtube'; return PLATFORMS.find((p) => (c.history[p] || {}).state === 'failed') || PLATFORMS.find((p) => !c.history[p]) || 'youtube'; }
function canPick(c, p) { return !c.history[p] && (S.progress[c.id] || {})[p] == null && !!S.accounts[p]; }
function picked(c, p) { const mine = picks[c.id] || {}; return canPick(c, p) && (p in mine ? mine[p] : !!(c.fields[p] || c.drafts[p])); }

function drawClip() {
  const c = clip();
  const main = $('main');
  if (!c) { main.replaceChildren(h('div', { class: 'panel solo' }, h('p', { class: 'dim' }, S.clips.length ? 'Pick a clip on the left.' : 'Put a finished clip in your clip folder and it opens here.'))); return; }
  if (c.broken) { main.replaceChildren(h('div', { class: 'panel solo' }, h('h2', null, c.name), h('p', { class: 'say bad' }, `This folder could not be read: ${c.broken}`))); return; }
  if (!main.querySelector('.detail') || main.dataset.clip !== c.id) {
    main.dataset.clip = c.id;
    main.replaceChildren(
      h('div', { class: 'detail' }, h('div', { class: 'side panel', id: 'side' }),
        h('div', { class: 'edit panel' }, h('h2', null, c.name), h('div', { id: 'testBox' }), h('div', { class: 'ptabs', role: 'tablist', 'aria-label': 'Platform', id: 'ptabs' }),
          h('div', { class: 'scroll' }, PLATFORMS.map((p) => h('section', { class: 'plat', id: `plat-${p}`, role: 'tabpanel', 'aria-label': NAME[p] }))))),
      h('div', { class: 'bar', id: 'bar' }));
    drawSide(c);
  }
  const side = $('side'); if (side.dataset.key !== `${c.cover}|${c.video}|${c.info.size}`) drawSide(c);
  drawTest(c);
  $('kept').hidden = !c.kept; $('kept').textContent = c.kept ? `Posted everywhere, but the folder was not cleared out. ${c.kept}` : '';
  for (const p of PLATFORMS) drawPlatform(c, p);
  showPlat(c); drawBar(c);
}
function showPlat(c) { for (const p of PLATFORMS) $(`plat-${p}`).hidden = p !== plat; drawTiles(c); drawPost(c); }
function tileStatus(c, p) {
  const e = c.history[p]; const prog = (S.progress[c.id] || {})[p]; const d = describe(e, prog); const f = fieldsOf(c, p);
  if (d) return { cls: d.cls, text: d.text.replace(/^Goes out \S+ /, '').replace('YouTube is processing it', 'Processing').replace(/^Waiting to upload.*/, 'Waiting to upload').replace('Checking if it went out', 'Checking') };
  if (!S.accounts[p]) return { cls: '', text: 'Not connected' };
  if ((f.text || '').length > LIMIT[p] || (p === 'youtube' && (f.title || '').length > 100)) return { cls: 'bad', text: 'Too long' };
  return { cls: '', text: !(f.text || '').trim() ? 'No text yet' : picked(c, p) ? 'Ready' : 'Not picked' };
}
function drawTiles(c) {
  const box = $('ptabs'); if (!box) return;
  if (!box.firstChild) box.append(...PLATFORMS.map((p, i) => h('div', { class: 'ptab' },
    h('button', { type: 'button', role: 'tab', id: `tile-${p}`, 'aria-controls': `plat-${p}`, onclick: () => { plat = p; showPlat(clip()); }, onkeydown: (ev) => { const to = { ArrowRight: i + 1, ArrowLeft: i - 1 }[ev.key]; if (to === undefined) return; ev.preventDefault(); plat = PLATFORMS[(to + 4) % 4]; showPlat(clip()); $(`tile-${plat}`).focus(); } }, icon(p), h('b', null, NAME[p]), h('span', { class: 'st num', id: `ts-${p}` })),
    h('input', { type: 'checkbox', id: `pick-${p}`, 'aria-label': `Post to ${NAME[p]}`, onchange: (ev) => { const now = clip(); (picks[now.id] || (picks[now.id] = {}))[p] = ev.target.checked; drawBar(now); } }))));
  for (const p of PLATFORMS) {
    const s = tileStatus(c, p); const b = $(`tile-${p}`); const st = $(`ts-${p}`); const tick = $(`pick-${p}`);
    b.setAttribute('aria-selected', String(p === plat)); b.tabIndex = p === plat ? 0 : -1; b.title = s.text; st.className = `st num ${s.cls}`; st.textContent = s.text;
    tick.hidden = !canPick(c, p); tick.checked = picked(c, p);
  }
}
// The picture on the left, dressed as the app it is going to. Roughly right, so you can see where the text sits on your cover.
const SIGN = { heart: 'M12 20.5C5 15.500 2.500 12 2.500 8.300 2.500 5.500 4.700 3.500 7.200 3.500c2 0 3.700 1.200 4.800 3 1.100-1.800 2.800-3 4.800-3 2.500 0 4.700 2 4.700 4.800 0 3.700-2.500 7.200-9.500 12.200z', talk: 'M12 3.500c-5.300 0-9.500 3.500-9.500 8 0 2.500 1.300 4.700 3.400 6.200L5 21.500l4.300-2.200c.9.200 1.800.3 2.700.3 5.300 0 9.500-3.600 9.500-8.100s-4.200-8-9.500-8z', send: 'M13.500 4.500 22 12l-8.500 7.500v-4.600C8 14.900 4.500 16.500 2 20c.7-6 4.300-10.300 11.500-11z', save: 'M6 3h12v18l-6-4.500L6 21z', up: 'M7 21H3V10h4zM9 10l4.200-7.500c1.700 0 2.600 1.300 2.300 2.800L14.700 9H20c1.300 0 2.200 1.200 1.900 2.500l-1.700 7.300c-.3 1.300-1.300 2.200-2.600 2.200H9z' };
const SIGNS = { youtube: ['up', 'talk', 'send'], tiktok: ['heart', 'talk', 'save', 'send'], instagram: ['heart', 'talk', 'send'], snapchat: ['heart', 'talk', 'send'] };
const sign = (k) => { const s = icon('youtube'); s.innerHTML = `<path d="${SIGN[k]}"/>`; return s; };
function drawPost(c) {
  const box = $('frame'); if (!box) return; const old = box.querySelector('.post'); if (preview !== 'post') { if (old) old.remove(); return; }
  const cover = c.cover && plat !== 'snapchat'; const src = cover ? c.cover : c.video ? `${c.video}#t=1` : '';   // Spotlight takes no cover, so it shows the video
  if (box.dataset.src !== src) { box.dataset.src = src; box.replaceChildren(cover ? h('img', { src, alt: `Cover for ${c.name}` }) : h('video', { src, preload: 'metadata', muted: true, tabIndex: -1 })); }
  const f = fieldsOf(c, plat); const a = S.accounts[plat]; const name = a ? (a.handle || a.name || '').replace(/^@/, '') : 'you'; const text = plat === 'youtube' ? f.title : (f.text || '').replace(/\s+/g, ' ');
  const post = h('div', { class: `post ${plat}` }, h('div', null, h('div', { class: 'by' }, h('img', { src: 'me.png', alt: '' }), plat === 'youtube' || plat === 'tiktok' ? `@${name}` : name), h('div', { class: `cap${text ? '' : ' none'}` }, text || (plat === 'youtube' ? 'No title yet' : 'No caption yet'))), h('div', { class: 'acts' }, SIGNS[plat].map(sign)));
  const was = box.querySelector('.post'); if (was) was.replaceWith(post); else box.append(post);
}
// A clip whose folder has been cleared out: just its links, and the comments that still need pinning.
function drawPosted(c) {
  const main = $('main'); if (!c) { main.dataset.clip = 'posted|'; main.replaceChildren(h('div', { class: 'panel solo' }, h('p', { class: 'dim' }, 'A clip moves here once all four platforms have it. Its links and comments stay for you.'))); return; }
  const key = `posted|${c.id}`; if (main.dataset.clip === key) return; main.dataset.clip = key;
  main.replaceChildren(h('div', { class: 'panel solo' }, h('h2', null, c.name),
    h('p', { class: 'lead' }, `This clip is on all four platforms, so its folder went to the Recycle Bin on ${shortDay(c.at)}. You can restore it from there.`),
    ...PLATFORMS.map((p) => { const r = c.platforms[p]; return h('div', { class: 'plat' }, h('div', { class: 'head' }, h('span', { class: 'pick off' }, icon(p), NAME[p]), h('span', { class: 'right' }, h('span', { class: 'status num done' }, r.at ? `Posted ${shortDay(r.at)}` : 'Posted'), r.link && h('button', { class: 'small', type: 'button', onclick: web(r.link) }, 'Open'))),
      r.comment && h('div', { class: 'body' }, h('div', { class: 'comment' }, h('span', null, p === 'instagram' ? 'First comment: ' : 'Comment to pin: ', h('q', null, r.comment)), h('button', { class: 'small', type: 'button', onclick: () => copy(r.comment) }, 'Copy')))); })));
}
function drawSide(c) {
  const side = $('side'); side.dataset.key = `${c.cover}|${c.video}|${c.info.size}`;
  if (!c.cover && preview === 'cover') preview = 'post';
  const media = preview === 'post' ? null : preview === 'cover' ? h('img', { src: c.cover, alt: `Cover for ${c.name}` }) : h('video', { src: c.video, controls: true, preload: 'metadata' });
  const seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Preview' }, ['post', 'cover', 'video'].map((v) => h('label', null, h('input', { type: 'radio', name: 'preview', value: v, checked: preview === v, disabled: v === 'cover' && !c.cover, onchange: () => { preview = v; drawSide(c); } }), { post: 'As a post', cover: 'Cover', video: 'Video' }[v])));
  side.replaceChildren(seg, h('div', { class: 'frame', id: 'frame' }, media),
    h('div', { class: 'facts' }, h('div', { class: 'top-row' }, h('p', { class: 'num' }, `${seconds(c.info.duration)}, ${Math.round(c.info.size / 1048576)} MB`), h('button', { class: 'small', type: 'button', onclick: () => act('openFolder', { clipId: c.id }) }, 'Open folder')),
      !c.cover && h('p', { class: 'say warn' }, 'No cover in this folder. Each platform would pick its own frame.'),
      c.extraVideos > 0 && h('p', { class: 'say warn' }, 'There is more than one video in this folder. This is the one that would be posted.'),
      ...c.notes.map((n) => h('p', null, n)), h('p', { class: 'say warn', id: 'kept', hidden: true })));
  drawPost(c);
}
function drawTest(c) {
  const t = c.history.test; const box = $('testBox');
  const key = JSON.stringify(t || null); if (box.dataset.key === key) return; box.dataset.key = key;
  if (!t || !Object.keys(t.results || {}).length) { box.replaceChildren(); return; }
  box.replaceChildren(h('div', { class: 'body' }, h('div', { class: 'row' }, h('h3', null, `Test run, ${day(t.at)}`), h('button', { class: 'link small', type: 'button', onclick: () => act('clear', { clipId: c.id, platform: 'test' }) }, 'Hide')),
    ...PLATFORMS.filter((p) => t.results[p]).map((p) => { const r = t.results[p]; return h('p', { class: `say ${r.ok ? '' : 'bad'}` }, `${NAME[p]}: ${r.message}`, r.cover === 'done' ? ' The cover worked too.' : r.cover === 'waiting' ? ' The cover goes on once YouTube finishes processing.' : r.cover === 'failed' ? ` The cover did not go on: ${r.coverError}` : '', ' ', r.link && h('button', { class: 'link', type: 'button', onclick: web(r.link) }, 'Open in Studio')); })));
}

function drawPlatform(c, p) {
  const el = $(`plat-${p}`); const e = c.history[p]; const prog = (S.progress[c.id] || {})[p]; const acc = S.accounts[p];
  const key = JSON.stringify([e || null, prog != null, acc, c.fields[p] || null, c.drafts[p] ? 1 : 0, 1]);
  if (drawn[p] === key) return;
  if (el.contains(document.activeElement) && document.activeElement.matches('textarea, input[type=text]') && !e && prog == null) return;   // never redraw under someone typing
  drawn[p] = key;
  const d = describe(e, prog); const f = fieldsOf(c, p);
  const right = h('span', { class: 'right' });
  if (d) right.append(h('span', { class: `status num ${d.cls}`, id: `st-${p}` }, d.text));
  if (e && e.link) right.append(h('button', { class: 'small', type: 'button', onclick: web(e.link) }, 'Open'));
  if (e && e.state === 'scheduled' && e.postId) right.append(h('button', { class: 'small', type: 'button', title: 'TikTok, Instagram and Spotlight go out as one post, so they cancel together', onclick: (ev) => cancel(c, p, ev.target) }, sharing(c, p).length > 1 ? `Cancel all ${sharing(c, p).length}` : 'Cancel'));
  if (e && e.state === 'manual') right.append(h('button', { class: 'small', type: 'button', onclick: () => act('clear', { clipId: c.id, platform: p }) }, e.found ? 'Not this clip' : 'Undo'));
  if (!e && prog == null) right.append(acc ? h('button', { class: 'link', type: 'button', onclick: () => act('markPosted', { clipId: c.id, platform: p }) }, 'I already posted this') : h('button', { class: 'small', type: 'button', onclick: () => go('setup') }, 'Connect it'));
  const head = h('div', { class: 'head' }, h('span', { class: 'who' }, acc ? `Posts as ${acc.handle ? (acc.handle.startsWith('@') ? acc.handle : `@${acc.handle}`) : acc.name}` : `${NAME[p]} is not connected`), right);
  const body = h('div', { class: 'body' });

  if (prog != null) body.append(h('div', { class: 'track', role: 'progressbar', 'aria-label': `${NAME[p]} upload` }, h('div', { id: `pr-${p}` })));
  else if (e) drawEntry(c, p, e, body);
  else drawFields(c, p, f, body);

  if (f.comment && (!e || e.state !== 'failed')) {
    body.append(h('div', { class: 'comment' }, h('span', null, p === 'instagram' ? 'First comment: ' : 'Comment to pin: ', h('q', null, f.comment)), h('button', { class: 'small', type: 'button', onclick: () => copy(f.comment) }, 'Copy')));
  }
  el.replaceChildren(head, ...(body.childNodes.length ? [body] : []));
  if (prog != null) paintProgress();
}
function drawEntry(c, p, e, body) {
  if (e.twice) body.append(h('p', { class: 'say bad' }, e.twice));
  if (e.warning) body.append(h('p', { class: 'say warn' }, e.warning));
  if (e.state === 'failed') {
    body.append(h('p', { class: 'say bad' }, e.error));
    if (e.maybeLive) body.append(h('p', { class: 'say warn' }, `Look at ${NAME[p]} first. It may have gone out anyway.`));
    const canRetry = p === 'youtube' ? !e.videoId : !!e.postId;
    body.append(h('div', { class: 'row' }, canRetry && h('button', { type: 'button', onclick: (ev) => act('retry', { clipId: c.id, platform: p }, ev.target) }, 'Try again'), h('button', { type: 'button', onclick: () => act('clear', { clipId: c.id, platform: p }) }, 'Clear and start over')));
  }
  if (p === 'youtube' && e.videoId && e.state !== 'failed') {
    if (e.cover === 'waiting') body.append(h('p', { class: 'say dim' }, 'The cover goes on once YouTube finishes processing. Keep Clip Poster open until then, or it will do it next time you open it.'));
    if (e.cover === 'failed') body.append(h('p', { class: 'say warn' }, `The cover did not go on. ${e.coverError} `, h('button', { class: 'link', type: 'button', onclick: web(`https://studio.youtube.com/video/${e.videoId}/edit`) }, 'Open in YouTube Studio')));
    if (e.state === 'scheduled') body.append(h('p', { class: 'say dim' }, 'To change or cancel this one, ', h('button', { class: 'link', type: 'button', onclick: web(`https://studio.youtube.com/video/${e.videoId}/edit`) }, 'open it in YouTube Studio'), '.'));
  }
}
function drawFields(c, p, f, body) {
  const counter = (n, max) => h('span', { class: `num${n > max ? ' over' : ''}` }, `${n} of ${max}`);
  const wire = (input, name, max) => { const lab = input.previousSibling; input.addEventListener('input', () => { edit(c, p, { [name]: input.value }); lab.lastChild.replaceWith(counter(input.value.length, max)); reset.hidden = false; if (!(p in (picks[c.id] || {}))) { box(true); } }); input.addEventListener('blur', () => flush(c.id, p)); };
  const box = (on) => { (picks[c.id] || (picks[c.id] = {}))[p] = on; drawBar(c); };
  const reset = h('button', { class: 'link small', type: 'button', hidden: !c.drafts[p], onclick: async () => { if (edits[c.id]) delete edits[c.id][p]; clearTimeout(timers[c.id + p]); delete c.drafts[p]; delete drawn[p]; await act('saveDraft', { clipId: c.id, platform: p, fields: null }); draw(); } }, 'Undo my edits');
  const add = (label, input, name, max) => { const lab = h('span', { class: 'lab' }, h('span', null, label), counter(input.value.length, max)); body.append(h('label', { class: 'f' }, lab, input)); wire(input, name, max); };
  if (p === 'youtube') {
    const title = h('input', { type: 'text', value: f.title || '', spellcheck: true });
    if (f.titles.length > 1) body.append(h('fieldset', { class: 'titles' }, h('legend', { class: 'dim' }, 'Pick a title'), f.titles.map((t) => h('label', null, h('input', { type: 'radio', name: 'title', checked: t === f.title, onchange: () => { title.value = t; title.dispatchEvent(new Event('input')); flush(c.id, p); } }), t))));
    add('Title', title, 'title', 100);
    title.addEventListener('input', () => body.querySelectorAll('.titles input').forEach((r, i) => { r.checked = f.titles[i] === title.value; }));
  }
  add(p === 'youtube' ? 'Description' : 'Caption', h('textarea', { rows: { youtube: 5, tiktok: 5, instagram: 7, snapchat: 3 }[p], value: f.text || '' }), 'text', LIMIT[p]);
  if (p === 'youtube') add('Tags, separated by commas', h('textarea', { rows: 2, value: f.tags || '', spellcheck: false }), 'tags', 500);
  const opts = { youtube: [['public', 'Everyone'], ['unlisted', 'Only people with the link'], ['private', 'Only me']], tiktok: [['PUBLIC_TO_EVERYONE', 'Everyone'], ['MUTUAL_FOLLOW_FRIENDS', 'Friends'], ['SELF_ONLY', 'Only me']] }[p];
  const row = h('div', { class: 'row' });
  if (opts) row.append(h('label', { class: 'row dim' }, 'Who can see it', h('select', { onchange: (ev) => { visibility[p] = ev.target.value; } }, opts.map(([v, t]) => h('option', { value: v, selected: visibility[p] === v }, t)))));
  if (p === 'snapchat') row.append(h('span', { class: 'dim say' }, 'Spotlight has no cover option, so Snapchat picks the frame.'));
  row.append(reset); body.append(row);
}
const sharing = (c, p) => PLATFORMS.filter((x) => c.history[x] && c.history[x].postId && c.history[x].postId === c.history[p].postId);
async function cancel(c, p, btn) {
  const same = sharing(c, p).map((x) => NAME[x]);
  if (await act('cancelSchedule', { clipId: c.id, platform: p }, btn)) toast(`Cancelled for ${same.join(', ')}`);
}

// The next best slots for what is ticked. YouTube has its own; the other three share one.
function bestHint(c) {
  if (S.best.error) return S.best.error;
  const yt = picked(c, 'youtube'); const rest = PLATFORMS.filter((p) => p !== 'youtube' && picked(c, p));
  if (!yt && !rest.length) return '';
  const names = rest.length === 3 ? 'the others' : rest.map((p) => NAME[p]).join(' and ');
  return [yt && `YouTube ${day(S.best.youtube)}`, rest.length && `${yt ? names : rest.map((p) => NAME[p]).join(', ')} ${day(S.best.others)}`].filter(Boolean).join(' · ');
}
function drawBar(c) {
  const bar = $('bar'); if (!bar) return; drawTiles(c);
  const n = PLATFORMS.filter((p) => picked(c, p)).length;
  if (!bar.firstChild) {
    bar.append(h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'When to post' }, [['best', 'Best time'], ['now', 'Post now'], ['schedule', 'Pick a time'], ['test', 'Test run']].map(([v, t]) => h('label', null, h('input', { type: 'radio', name: 'when', value: v, checked: when === v, onchange: () => { when = v; drawBar(clip()); } }), t))),
      h('input', { type: 'datetime-local', id: 'whenAt', 'aria-label': 'Date and time', value: whenAt, onchange: (ev) => { whenAt = ev.target.value; } }),
      h('span', { class: 'hint', id: 'hint' }), h('button', { class: 'primary go', id: 'go', type: 'button', onclick: (ev) => review(ev.target) }));
  }
  $('whenAt').hidden = when !== 'schedule';
  const anyConnected = PLATFORMS.some((p) => S.accounts[p]);
  $('hint').textContent = !anyConnected ? 'Connect an account to start posting.' : when === 'best' ? bestHint(c) : when === 'test' ? 'YouTube uploads as Private. The others are checked but not posted.' : '';
  $('go').textContent = !anyConnected ? 'Set up connections' : n ? `Review ${n} ${n === 1 ? 'post' : 'posts'}` : PLATFORMS.every((p) => c.history[p]) ? 'All done' : 'Nothing picked';
  $('go').disabled = anyConnected && !n;
}

// ---- the last look before anything is sent ---------------------------------------
async function review(btn) {
  if (!PLATFORMS.some((p) => S.accounts[p])) { go('setup'); return; }
  const c = clip();
  btn.disabled = true; await flushAll();
  const platforms = PLATFORMS.filter((p) => picked(c, p));
  const r = await act('review', { clipId: c.id, platforms, mode: when, at: whenAt ? new Date(whenAt).toISOString() : null, youtubePrivacy: visibility.youtube, tiktokPrivacy: visibility.tiktok }, btn);
  drawBar(clip()); if (!r) return;
  const count = `${r.items.length} ${r.items.length === 1 ? 'platform' : 'platforms'}`;
  const good = !r.issues.length;
  const times = [...new Set(r.items.map((i) => i.at))];
  const title = !good ? 'Fix this first' : r.mode === 'now' ? `Post "${r.clipName}" now?` : r.mode === 'schedule' ? times.length > 1 ? `Schedule "${r.clipName}"?` : `Schedule "${r.clipName}" for ${day(times[0])}?` : `Test "${r.clipName}"?`;
  const sub = !good ? 'Nothing has been sent.' : r.mode === 'test' ? 'YouTube gets a Private upload. The others are checked and then thrown away.' : `This is exactly what goes out${r.cover ? ', with your cover on every platform that takes one' : '. There is no cover, so each platform picks a frame'}.`;
  const who = { public: null, unlisted: 'Unlisted', private: 'Only me', PUBLIC_TO_EVERYONE: null, MUTUAL_FOLLOW_FRIENDS: 'Friends only', SELF_ONLY: 'Only me' };
  const dlg = $('dialog'); const close = () => dlg.close();
  const back = h('button', { type: 'button', onclick: close }, 'Go back');
  const go = good && h('button', { type: 'button', class: 'primary', id: 'confirmGo', onclick: async (ev) => { if (await act('confirm', { id: r.id }, ev.target)) { close(); const box = $('main').querySelector('.scroll'); if (box) box.scrollTop = 0; } else close(); } }, r.mode === 'now' ? `Post to ${count}` : r.mode === 'schedule' ? `Schedule on ${count}` : 'Run the test');
  dlg.replaceChildren(h('div', { class: 'dhead' }, h('h2', { id: 'dialogTitle' }, title), h('p', null, sub)),
    h('div', { class: 'dbody', tabIndex: 0 }, good && r.left.map((x) => h('p', { class: 'say note' }, x)), good ? r.items.map((i) => { const vis = r.mode !== 'test' && (i.platform === 'youtube' ? who[r.youtubePrivacy] : i.platform === 'tiktok' && r.tiktok ? who[r.tiktok.privacy] : null); return h('div', { class: 'ditem' }, h('div', null, h('div', { class: 'p' }, icon(i.platform), i.name), h('div', { class: 'dim' }, i.account), i.at && h('div', { class: 'when' }, day(i.at)), vis && h('div', { class: 'status wait' }, vis)), h('div', null, i.title && h('div', { class: 't' }, i.title), h('div', { class: 'x' }, i.text), i.tags && h('div', { class: 'g' }, `Tags: ${i.tags}`), i.tips.map((t) => h('div', { class: 'tip' }, t)), checked(i))); }) : h('ul', { class: 'issues' }, r.issues.map((x) => h('li', null, x)))),
    h('div', { class: 'dfoot' }, back, go));
  dlg.showModal(); back.focus();
}
const checked = (i) => i.check && h('div', { class: i.check.warn ? 'tip' : 'ok' }, i.check.text);

// ---- schedule everything -----------------------------------------------------------
// Every clip on its own best day. Unticking one moves the rest up, so the plan is worked out again each time.
let planning = false;
async function scheduleAll(leaveOut = [], saveSpot = false) {
  if (planning) return;
  planning = true; drawTop(); await flushAll();
  const r = await act('plan', { leaveOut, saveSpot });
  planning = false; await refresh();
  if (r) showPlan(r, leaveOut, saveSpot);
}
function showPlan(r, leaveOut, saveSpot) {
  const dlg = $('dialog'); const close = () => dlg.close(); const scroll = dlg.querySelector('.dbody') ? dlg.querySelector('.dbody').scrollTop : 0;
  const n = r.count; const clips = (x) => `${x} ${x === 1 ? 'clip' : 'clips'}`;
  const again = async (next, spot) => {
    dlg.querySelectorAll('input, .dfoot .primary').forEach((x) => { x.disabled = true; });
    const plan = await act('plan', { leaveOut: next, saveSpot: spot });
    if (!dlg.open) return;
    if (plan) showPlan(plan, next, spot); else close();
  };
  const toggle = (id, on) => again(on ? leaveOut.filter((x) => x !== id) : [...leaveOut, id], saveSpot);
  const times = (items) => { const at = new Map(); for (const i of items) { if (!at.has(i.at)) at.set(i.at, []); at.get(i.at).push(i.name); } return [...at].sort((a, b) => (a[0] < b[0] ? -1 : 1)); };
  const slots = (items) => times(items).map(([at, who]) => h('div', { class: 'slot num' }, h('span', null, day(at)), h('span', { class: 'dim' }, who.join(', '))));
  const all = (row) => row.items.flatMap((i) => [...(i.check && i.check.warn ? [i.check.text] : []), ...i.tips.map((t) => `${i.name}: ${t}`)]);
  const own = new Set(r.rows.flatMap((row) => row.items).filter((i) => i.check && i.check.own).map((i) => i.check.text));
  const every = r.rows.flatMap(all).filter((x) => !own.has(x)); const shared = [...new Set(every.filter((x, k) => every.indexOf(x) !== k))];   // the same warning on several clips is said once, at the top
  const warns = (row) => all(row).filter((x) => !shared.includes(x));
  const back = h('button', { type: 'button', onclick: close }, 'Go back');
  const go = n > 0 && h('button', { type: 'button', class: 'primary', id: 'planGo', onclick: async (ev) => { if (await act('confirmPlan', { id: r.id }, ev.target)) toast('Keep Clip Poster open until every clip is scheduled'); close(); } }, `Schedule ${clips(n)}`);
  dlg.replaceChildren(h('div', { class: 'dhead' }, h('h2', { id: 'dialogTitle' }, n ? `Schedule ${clips(n)}?` : 'Nothing to schedule yet'),
    h('p', null, n ? `One clip a day, each platform at its best time. Your PC can be off when they go out.${r.uses && r.left != null ? ` This uses ${r.uses} of the ${r.left} bundle.social posts you have left this month.` : ''}` : r.rows.length ? 'These clips are not ready.' : 'Every clip is already posted or scheduled.')),
    h('div', { class: 'dbody', tabIndex: 0 },
      r.lost.map((x) => h('p', { class: 'say note warn' }, `${x} needs you to sign in again, so it is left out. Press Connect accounts in Connections, then Schedule all.`)),
      shared.map((x) => h('p', { class: 'say note warn' }, x)),
      (n > 0 || saveSpot) && h('div', { class: 'prow', id: 'saveSpot' }, h('input', { type: 'checkbox', checked: saveSpot, 'aria-label': 'Save the next spot for a clip you are still making', onchange: (ev) => again(leaveOut, ev.target.checked) }),
        h('div', null, h('div', { class: 't' }, 'Save the next spot for a clip you are still making'), slots(r.saved))),
      r.rows.map((row) => h('div', { class: `prow${row.items.length ? '' : ' off'}` },
      row.hold ? h('span') : h('input', { type: 'checkbox', checked: !row.out, 'aria-label': `Include ${row.name}`, onchange: (ev) => toggle(row.clipId, ev.target.checked) }),
      h('div', null, h('div', { class: 't' }, row.name),
        row.hold && h('div', { class: 'tip' }, row.hold), row.out && h('div', { class: 'dim say' }, 'Left out'),
        slots(row.items),
        warns(row).map((x) => h('div', { class: 'tip' }, x)),
        row.items.length > 0 && h('details', null, h('summary', null, 'What goes out'), row.items.map((i) => h('div', { class: 'ditem' }, h('div', null, h('div', { class: 'p' }, icon(i.platform), i.name), h('div', { class: 'dim' }, i.account)), h('div', null, i.title && h('div', { class: 't' }, i.title), h('div', { class: 'x' }, i.text), i.tags && h('div', { class: 'g' }, `Tags: ${i.tags}`), i.check && !i.check.warn && checked(i))))))))),
    h('div', { class: 'dfoot' }, back, go));
  if (!dlg.open) dlg.showModal(); else dlg.querySelector('.dbody').scrollTop = scroll;
  back.focus({ preventScroll: true });
}

// ---- connections --------------------------------------------------------------------
function drawSetup() {
  const k = S.connections; const main = $('main');
  const key = JSON.stringify([k, S.accounts, S.lost, S.folder, S.keepPosted]);
  if (main.dataset.setup === key && main.querySelector('.setup')) return;
  const typing = main.querySelector('#bundleKey'); if (typing && typing.value && document.activeElement === typing && !k.bundleKey) return;
  const top = main.querySelector('.setup') ? main.querySelector('.setup').scrollTop : 0;
  main.dataset.setup = key; delete main.dataset.clip; for (const x of Object.keys(drawn)) delete drawn[x];
  const step = (ok, ...kids) => h('li', { class: ok ? 'ok' : '' }, h('div', null, ...kids));
  const keyInput = h('input', { type: 'password', id: 'bundleKey', placeholder: 'Paste your API key', autocomplete: 'off', 'aria-label': 'bundle.social API key' });
  const all3 = ['tiktok', 'instagram', 'snapchat'];
  const yt = k.youtube; const ytOn = !!S.accounts.youtube;
  main.replaceChildren(h('div', { class: 'setup' }, h('section', { class: 'panel' }, h('h2', null, 'YouTube'), h('p', { class: 'lead' }, 'This one goes straight to YouTube and is free. Google makes you register the app first, which you only do once.'),
      h('ol', { class: 'steps' },
        step(ytOn, h('p', null, 'In your browser, sign in to Google with the account that owns the channel. Then make a Personal client: choose Create a new project and the type Desktop app, and download its JSON file.'), h('p', { class: 'dim' }, 'Google only offers that file once, and only the account that made the client can use it.'), h('div', { class: 'do' }, h('button', { type: 'button', onclick: web('https://console.cloud.google.com/auth/overview/personal') }, 'Open the Personal page'))),
        step(ytOn, h('p', null, 'Turn on YouTube Data API v3 in that new project. Google names it personal-mode-app.'), h('div', { class: 'do' }, h('button', { type: 'button', onclick: web('https://console.cloud.google.com/apis/library/youtube.googleapis.com') }, 'Open the API page'))),
        step(k.googleClient, h('p', null, 'Choose the JSON file you downloaded.'), h('div', { class: 'do' }, h('button', { type: 'button', class: k.googleClient ? '' : 'primary', onclick: (ev) => act('pickGoogleFile', null, ev.target) }, k.googleClient ? 'Choose a different file' : 'Choose the file')), k.googleClient && h('p', { class: 'dim' }, 'Saved and encrypted on this PC. You can delete the downloaded file.')),
        step(ytOn, h('p', null, ytOn ? `Signed in as ${yt.name}${yt.handle ? ` (${yt.handle})` : ''}.` : yt && yt.needsSignIn ? 'Your YouTube sign-in has expired. Sign in again.' : 'Sign in and pick the channel these clips go on.'),
          !ytOn && h('p', { class: 'dim' }, 'Use the same Google account that made the client, and tick every permission box.'),
          h('div', { class: 'do' }, k.signingIn ? h('button', { type: 'button', onclick: () => act('cancelSignIn') }, 'Waiting for your browser. Cancel') : h('button', { type: 'button', class: ytOn || !k.googleClient ? '' : 'primary', disabled: !k.googleClient, onclick: async () => { if (await act('signInYouTube')) toast('YouTube is connected'); } }, ytOn ? 'Switch channel' : 'Sign in to YouTube'), ytOn && h('button', { type: 'button', onclick: () => act('signOutYouTube') }, 'Sign out'))))), h('div', { class: 'two' },
    h('section', { class: 'panel' }, h('h2', null, 'TikTok, Instagram and Spotlight'), h('p', { class: 'lead' }, 'These go through bundle.social, a separate company that posts for you through each platform\'s official sign-in. The free plan covers 20 clips a month, and one clip sent to all three counts once.'),
      h('ol', { class: 'steps' },
        step(k.bundleKey, h('p', null, 'Make a free account on bundle.social, then create an API key in its dashboard and paste it here.'),
          k.bundleKey ? h('div', { class: 'do' }, h('span', { class: 'dim' }, 'Key saved and encrypted on this PC.'), h('button', { class: 'small', type: 'button', onclick: () => act('removeBundleKey') }, 'Remove key'))
            : h('div', { class: 'do' }, h('button', { type: 'button', onclick: web('https://bundle.social/') }, 'Open bundle.social'), keyInput, h('button', { class: 'primary', type: 'button', onclick: async (ev) => { const v = keyInput.value; if (await act('saveBundleKey', { key: v }, ev.target)) { keyInput.value = ''; toast('bundle.social is connected'); refresh(); } } }, 'Save key')),
          k.bundleKey && k.teams.length > 1 && h('div', { class: 'do' }, h('label', { class: 'row dim' }, 'Team for these clips', h('select', { onchange: (ev) => act('chooseTeam', { teamId: ev.target.value }) }, h('option', { value: '', disabled: true, selected: !k.teamId }, 'Choose one'), k.teams.map((t) => h('option', { value: t.id, selected: t.id === k.teamId }, t.name))))),
          k.bundleKey && !k.teams.length && h('p', { class: 'say warn' }, 'There is no team on your bundle.social account yet. Create one in its dashboard, then press Check again below.')),
        step(all3.every((p) => S.accounts[p] && !S.lost[p]), h('p', null, 'Sign in to your three accounts. This opens in your browser, and Clip Poster never sees your passwords.'),
          h('p', { class: 'dim' }, 'Instagram has to be a professional account, which is a free switch in the Instagram app. Snapchat needs a Public Profile.'),
          h('div', { class: 'accts' }, all3.map((p) => { const a = S.accounts[p]; return h('div', null, icon(p), NAME[p], h('span', { class: `st${a && !S.lost[p] ? ' on' : ''}` }, !a ? 'Not connected' : S.lost[p] ? 'Sign in again' : (a.handle || a.name))); })),
          h('div', { class: 'do' }, h('button', { type: 'button', disabled: !k.teamId, onclick: (ev) => act('connectAccounts', null, ev.target) }, 'Connect accounts'), h('button', { type: 'button', disabled: !k.bundleKey, onclick: async (ev) => { if (await act('refreshBundle', null, ev.target)) toast('Checked'); } }, 'Check again'))))),
    h('section', { class: 'panel' }, h('h2', null, 'Clip folder'), h('p', { class: 'lead' }, S.folder), h('label', { class: 'keep' }, h('input', { type: 'checkbox', checked: !S.keepPosted, onchange: (ev) => act('keepPosted', { on: !ev.target.checked }) }), h('span', null, 'Move a clip to the Recycle Bin once all four platforms have it')), h('p', { class: 'lead' }, 'Its links and comments stay in Clip Poster under Posted. A folder with anything extra in it is left alone, and nothing else is ever changed.')))));
  main.querySelector('.setup').scrollTop = top;
}

// ---- keeping it all up to date ---------------------------------------------------------
function paintProgress() {
  const p = S.progress[current] || {};
  for (const k of PLATFORMS) { if (p[k] == null) continue; const b = $(`pr-${k}`); if (b) b.style.transform = `scaleX(${p[k]})`; for (const id of ['st', 'ts']) { const s = $(`${id}-${k}`); if (s) s.textContent = `Uploading ${Math.floor(p[k] * 100)}%`; } }
}
function draw() { drawTop(); drawList(); if (view === 'setup') drawSetup(); else { delete $('main').dataset.setup; if (view === 'posted') drawPosted(gone()); else drawClip(); } }
let loading = false; let again = false;
async function refresh() {
  if (loading) { again = true; return; }
  loading = true;
  const r = await window.poster.do('state');
  loading = false;
  if (r.ok) {
    const first = !S; S = r.value;
    if (!view) { view = PLATFORMS.some((p) => S.accounts[p]) ? 'clip' : 'setup'; current = S.clips[0] && S.clips[0].id; }
    if (view === 'clip' && current && !clip() && gone()) view = 'posted';   // it was cleared out while open
    if (view === 'posted' ? !gone() : !clip()) { const all = view === 'posted' ? S.posted : S.clips; current = all[0] && all[0].id; }
    if (first && view === 'clip') plat = firstPlat();
    draw();
  }
  if (again) { again = false; refresh(); }
}
$('dialog').addEventListener('close', () => { if (!$('dialog').open) $('dialog').replaceChildren(); });   // an old review never lingers, and one opened in the meantime is not emptied
$('scheduleBtn').addEventListener('click', () => scheduleAll());
TABS.forEach((v, i) => { const b = $(`tab-${v}`); b.title = `Ctrl+${i + 1}`; b.addEventListener('click', () => go(v)); b.addEventListener('keydown', (e) => { const to = { ArrowRight: i + 1, ArrowLeft: i - 1 }[e.key]; if (to === undefined) return; e.preventDefault(); const n = TABS[(to + 3) % 3]; go(n); $(`tab-${n}`).focus(); }); });
window.addEventListener('keydown', (e) => { if (e.ctrlKey && !e.altKey && !e.shiftKey && ['1', '2', '3'].includes(e.key) && !$('dialog').open) { e.preventDefault(); go(TABS[e.key - 1]); } });
window.addEventListener('beforeunload', () => { flushAll(); });
window.poster.onChanged(refresh);
// A folder cannot be moved while its video is loaded here, so let go of it first.
window.poster.onLetGo((id) => { for (const v of document.querySelectorAll('video')) if (decodeURIComponent(v.src).includes(`/${id}/`)) { v.pause(); v.removeAttribute('src'); v.load(); } });
window.addEventListener('focus', () => refresh());   // the next best time moves on while the window sits open
window.poster.onProgress((p) => { if (!S) return; S.progress = p; if (view === 'clip') paintProgress(); });
refresh();
