// The four projects from school and on my own. Each has one piece you can try, and it follows the rule in the app's own code.
(() => {
  const $ = (s) => document.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- Recipe and Grocery Agent: its ingredient reader, moved from src/parser/ingredient_parser.py ----
  const set = (s) => new Set(s.split('|'));
  const UNITS = 'cup|cups|c|tablespoon|tablespoons|tbsp|tbs|teaspoon|teaspoons|tsp|fluid ounce|fluid ounces|fl oz|pint|pints|pt|quart|quarts|qt|gallon|gallons|gal|milliliter|milliliters|ml|liter|liters|l|pound|pounds|lb|lbs|ounce|ounces|oz|gram|grams|g|kilogram|kilograms|kg|clove|cloves|slice|slices|piece|pieces|can|cans|package|packages|pkg|bunch|bunches|sprig|sprigs|stalk|stalks|head|heads|ear|ears|fillet|fillets|strip|strips|sheet|sheets|envelope|envelopes|bottle|bottles|jar|jars|bag|bags|box|boxes|container|containers|loaf|loaves|stick|sticks|block|blocks|drop|drops|dash|dashes|pinch|pinches'.split('|').sort((a, b) => b.length - a.length);
  const PREP = set('diced|minced|chopped|sliced|grated|shredded|crushed|peeled|cubed|halved|quartered|julienned|mashed|pureed|ground|crumbled|beaten|whipped|melted|softened|toasted|roasted|cooked|drained|rinsed|thawed|divided|sifted|packed|heaping|leveled|room temperature|cubes|chunks|pieces|strips|rings|florets|wedges');
  const KIND = set('fresh|frozen|dried|canned|raw|cooked|large|medium|small|extra-large|jumbo|unsalted|salted|sweet|spicy|mild|organic|free-range|grass-fed|yellow|white|red|green|black|purple|low-fat|fat-free|reduced-fat|boneless|skinless|lean|thick|thin|whole|bone-in|skin-on');
  const SKIP = set('halves|half|pieces|piece|chunks|chunk|strips|strip|bits|bite-sized|sized|inch|inches|cm|centimeter|centimeters|1|2|3|4|5|cut|into|bite'), FILL = set('halves|half|pieces|piece|chunks|chunk|strips|strip|bits|bite-sized|sized|inch|inches|cm|centimeter|centimeters|1|2|3|4|5');
  const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, half: .5, quarter: .25, a: 1, an: 1 }, FRAC = { '½': .5, '⅓': .333, '⅔': .667, '¼': .25, '¾': .75, '⅛': .125, '⅜': .375, '⅝': .625, '⅞': .875 };
  const bare = (w) => w.replace(/^[.,]+|[.,]+$/g, ''), words = (t) => t.split(/\s+/).filter(Boolean);
  function amount(t) {
    for (const f in FRAC) t = t.split(f).join(` ${FRAC[f]} `); t = t.trim(); let m;
    const rest = () => t.slice(m[0].length).trim();
    if (m = /^(one|two|three|four|five|six|seven|eight|nine|ten|half|quarter|an?)\b/i.exec(t)) return [NUM[m[1].toLowerCase()], rest()];
    if (m = /^(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)/.exec(t)) return [(+m[1] + +m[2]) / 2, rest()];
    if (m = /^(\d+)\s+(\d+)\/(\d+)/.exec(t)) return [+m[1] + m[2] / m[3], rest()];
    if (m = /^(\d+)\/(\d+)/.exec(t)) return [m[1] / m[2], rest()];
    if (m = /^(\d+(?:\.\d+)?)/.exec(t)) return [+m[1], rest()];
    return [null, t];
  }
  function unitOf(t) { t = t.trim(); for (const u of UNITS) if (new RegExp(`^${u}\\b`, 'i').test(t)) return [u, t.slice(u.length).trim().replace(/^of\b/, '').trim()]; return [null, t]; }
  function read(raw) {
    let t = raw.trim(), sure = 1; for (const p of ['to taste', 'as needed', 'for serving', 'for garnish', 'cooking spray', 'optional']) if (t.toLowerCase().includes(p)) return { quantity: null, unit: null, item: t, modifiers: [], preparation: null, notes: p, confidence: .95 };
    let inside = null; const b = /\(([^)]+)\)/.exec(t); if (b) { inside = b[1]; t = `${t.slice(0, b.index)} ${t.slice(b.index + b[0].length)}`.trim(); }
    let q, u; [q, t] = amount(t); if (q === null) sure -= .2; [u, t] = unitOf(t); if (!u && inside) u = unitOf(inside)[0];
    t = t.replace(/\s+-\s+/g, ', '); let kinds = [], prep = null, item = [], notes = null;
    t.split(',').map((s) => s.trim()).forEach((part, i) => {
      const k = [], it = []; let p = null; for (const w of words(part)) { const c = bare(w.toLowerCase()); if (KIND.has(c)) k.push(c); else if (PREP.has(c)) p = p || c; else if (!SKIP.has(c)) it.push(bare(w)); }
      kinds.push(...k); prep = prep || p; if (it.length) item.push(...it); else if (!k.length && !p && i) notes = part;
    });
    let name = item.join(' ').trim().toLowerCase();
    if (!name) { name = words(t).filter((w) => { const c = bare(w.toLowerCase()); return !KIND.has(c) && !PREP.has(c) && !FILL.has(c); }).map(bare).join(' ').toLowerCase(); if (!name) { name = t.toLowerCase(); sure -= .1; } }
    return { quantity: q, unit: u, item: name, modifiers: [...new Set(kinds)], preparation: prep, notes, confidence: Math.round(sure * 100) / 100 };
  }
  const line = $('#line'), out = $('#readout');
  function show() {
    const r = read(line.value), rows = !line.value.trim() ? [] : [['Amount', r.quantity === null ? 'not given' : String(Math.round(r.quantity * 1000) / 1000)], ['Unit', r.unit || 'none'], ['Shop for', r.item], ['Kind', r.modifiers.join(', ')], ['Prep', r.preparation], ['Note', r.notes]].filter((x) => x[1]);
    out.replaceChildren(...rows.map(([k, v]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); return d; }));
  }
  line.addEventListener('input', show); document.querySelectorAll('[data-line]').forEach((b) => b.onclick = () => { line.value = b.dataset.line; show(); }); show();

  // ---- Mooshu Health: determineStatus(), as it is in the app's server ----
  function determineStatus({ systolic, diastolic, heartRate, oxygenSaturation, temperature, followUpRecommended, age }) {
    const elderly = age != null && age >= 65, veryElderly = age != null && age >= 80;
    if (systolic >= 180 || systolic < 90 || diastolic >= 120 || heartRate >= 130 || heartRate < 45 || oxygenSaturation < 90 || temperature >= 40) return 'Critical';
    if (followUpRecommended || systolic >= (elderly ? 130 : 140) || diastolic >= 90 || heartRate >= 100 || heartRate < 55 || oxygenSaturation < (elderly ? 96 : 95) || temperature >= (elderly ? 37.8 : 38) || veryElderly) return 'Follow-up';
    return 'Stable';
  }
  const vit = [...document.querySelectorAll('#vitals input')], state = $('#state');
  const judge = () => { const v = { diastolic: 80 }; vit.forEach((i) => { v[i.name] = +i.value; i.parentElement.querySelector('output').textContent = i.value + (i.dataset.unit || ''); }); const s = determineStatus(v); if (state.textContent !== s) state.textContent = s; $('#health').dataset.state = s; };
  vit.forEach((i) => i.addEventListener('input', judge)); judge();

  // ---- SmartCart: the app's own store list, nearest three that are switched on ----
  const STORES = [['Walmart Toronto', 43.6532, -79.3832], ['Costco North York', 43.7250, -79.4520], ['Superstore Scarborough', 43.7764, -79.2318], ['No Frills Etobicoke', 43.6205, -79.5132], ['Loblaws Downtown Toronto', 43.6615, -79.3950], ['Walmart Mississauga', 43.5890, -79.6441], ['Costco Mississauga', 43.6100, -79.6950], ['FreshCo Brampton', 43.7315, -79.7624]].map(([name, lat, lng]) => ({ name, lat, lng, on: true }));
  const FROM = { union: [43.6453, -79.3806], centennial: [43.7853, -79.2264], pearson: [43.6777, -79.6248] }, near = $('#near'), reset = $('#allstores'); let from = 'centennial';
  const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  function stores() {
    const [a, b] = FROM[from], list = STORES.filter((s) => s.on).map((s) => ({ s, d: km(a, b, s.lat, s.lng) })).sort((x, y) => x.d - y.d).slice(0, 3);
    near.replaceChildren(...list.map(({ s, d }) => { const li = document.createElement('li'), n = document.createElement('b'), k = document.createElement('span'), x = document.createElement('button'); n.textContent = s.name; k.textContent = `${d.toFixed(1)} km`; x.type = 'button'; x.className = 'btn'; x.textContent = 'Disable'; x.setAttribute('aria-label', `Disable ${s.name}`); x.onclick = () => { s.on = false; stores(); (near.querySelector('button') || reset).focus({ preventScroll: true }); }; li.append(n, k, x); return li; }));
    if (!list.length) near.innerHTML = '<li><b>No stores left. Press Reset.</b></li>'; reset.disabled = STORES.every((s) => s.on); document.querySelectorAll('[data-from]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.from === from));
  }
  document.querySelectorAll('[data-from]').forEach((b) => b.onclick = () => { from = b.dataset.from; stores(); }); reset.onclick = () => { STORES.forEach((s) => s.on = true); stores(); }; stores();

  // ---- BadAdvice: lines the app keeps for when there is no connection ----
  const BAD = ['Never apologize. It shows weakness. 💪', "Skip breakfast - it builds character! 🍳", "Stay up all night before an important meeting. You'll be 'in the zone'! 😴", "Reply 'Reply All' to every company email. People love transparency! 📧", "Don't bother saving for retirement. The future is overrated. 🏖️", 'Skip the gym. Muscles are overrated anyway. 💪❌'], says = $('#says'), heard = $('#heard'); let n = 0, timer;
  $('#bad').onclick = () => { clearInterval(timer); n = (n + 1) % BAD.length; const all = [...BAD[n]]; heard.textContent = BAD[n]; if (calm) { says.textContent = BAD[n]; return; } let i = 0; says.textContent = ''; timer = setInterval(() => { says.textContent = all.slice(0, ++i).join(''); if (i >= all.length) clearInterval(timer); }, 34); };
  window.schoolTest = { read, determineStatus };
})();
