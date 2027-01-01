// my 2027. ticks are kept on the phone first, then sent to the worker, so it works offline too.
const API = 'https://vaidik-goals.vaidiksule.workers.dev';
const $ = (s) => document.querySelector(s);
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('2027:' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('2027:' + k, JSON.stringify(v)); } catch { /* private window */ } },
  del(k) { try { localStorage.removeItem('2027:' + k); } catch { /* private window */ } },
};
const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const ICON = {
  tick: '<path d="M5 12.500 10 17.500 19.500 7"/>',
  play: '<path d="M7 5v14l12-7z"/>', mail: '<path d="M3 6h18v12H3zM3.500 6.500 12 13l8.500-6.500"/>',
  move: '<path d="M3 9v6M6 6.500v11M18 6.500v11M21 9v6M6 12h12"/>', moon: '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>',
  exercise: '<path d="M3 9v6M6 6.500v11M18 6.500v11M21 9v6M6 12h12"/>', sleep: '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>',
  video: '<path d="M7 5v14l12-7z"/>', letter: '<path d="M3 6h18v12H3zM3.500 6.500 12 13l8.500-6.500"/>', habit: '<circle cx="12" cy="12" r="8"/><path d="M8.500 12.200 11 14.700l4.500-5"/>',
  li: '<path d="M5 10v9M5 5.500v.1M10 19v-9M10 14c0-5 8-5 8 0v5"/>', food: '<path d="M7 4v7M4.500 4v4.500a2.500 2.500 0 0 0 5 0V4M7 11v9M17 4c-3 2-3 7 0 9zM17 13v7"/>',
  memories: '<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4"/><circle cx="15.500" cy="9" r="1.300"/>', bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.500 1.500h-15zM10 21h4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', cam: '<path d="M4 8h4l1.500-2.500h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.500"/>', up: '<path d="M6 14.500 12 9l6 5.500"/>', next: '<path d="M9.500 5 16 12l-6.500 7"/>', back: '<path d="M14.500 5 8 12l6.500 7"/>',
  now: '<path d="M4 11.5 12 5l8 6.500V20H4z"/>', year: '<path d="M4 6h16v14H4zM4 10.500h16M8.500 3.500V7M15.500 3.500V7"/>',
  products: '<path d="M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z"/>',
  people: '<circle cx="9" cy="8.500" r="3.500"/><path d="M2.500 19.500c.5-4 3-6 6.500-6s6 2 6.500 6M15.500 5.300a3.500 3.500 0 0 1 0 6.400M18 14.200c2 .8 3.200 2.600 3.500 5.300"/>',
  goals: '<path d="M5 21V4h13l-2.500 4.500L18 13H5"/>', down: '<path d="M6 9.500 12 15l6-5.500"/>', x: '<path d="M7 7l10 10M17 7 7 17"/>',
};
const icon = (n) => { const t = document.createElement('template'); t.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[n] + '</svg>'; return t.content.firstChild; };
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter((x) => x != null && x !== false));
  return e;
}

let token = store.get('token'), S = store.get('state'), dirty = new Set(store.get('dirty') || []), tab = 'today', editing = null, busy = false, timer;

// every day of 2027: ticks, exercise, sleep, food, water, journal and memory
let D = store.get('days') || {}, daysAt = store.get('daysAt') || 0;
const EMPTY = () => ({ c: {}, ex: [], sl: null, fd: [], wa: 0, j: '', g: ['', '', ''], m: { on: false, pub: false, t: '', ph: [] } });
const HABITS = () => [['exercise', 'exercise', 3], ['sleep', 'sleep', 5, 7], ['food', 'healthy eating', 5], ['x', 'x post', 7], ['li', 'linkedin post', 5], ['video', 'video', 1], ['letter', 'letter', 1]].map(([id, t, p, h = 0]) => ({ id, t, p, on: true, h }));

// photos live on the phone (indexeddb) and are sent when there is internet
const shelf = new Promise((ok) => { try { const q = indexedDB.open('2027', 1); q.onupgradeneeded = () => q.result.createObjectStore('photos'); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); } catch { ok(null); } });
const spare = new Map();
async function keep(id, v) { spare.set(id, v); const db = await shelf; if (!db) return; await new Promise((ok) => { const t = db.transaction('photos', 'readwrite'); v ? t.objectStore('photos').put(v, id) : t.objectStore('photos').delete(id); t.oncomplete = t.onerror = t.onabort = ok; }); }
async function look(id) { if (spare.get(id)) return spare.get(id); const db = await shelf; return db && new Promise((ok) => { const q = db.transaction('photos').objectStore('photos').get(id); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); }); }
const urls = new Map();
async function photoUrl(id) {
  if (urls.has(id)) return urls.get(id);
  let b = await look(id);
  if (!b) { const r = await fetch(API + '/photo/' + id, { headers: { Authorization: 'Bearer ' + token } }); if (!r.ok) throw new Error('photo'); b = await r.arrayBuffer(); keep(id, b); }
  const u = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })); urls.set(id, u); return u;
}
async function shrink(file, max, q = 0.8) {
  const u = URL.createObjectURL(file), img = new Image(); img.src = u;
  try { await img.decode(); } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); }
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  return (await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('photo'))), 'image/jpeg', q))).arrayBuffer();
}

// ---- talking to the worker
async function send(name) {
  if (name.startsWith('day:')) return call('/day', 'PUT', { day: name.slice(4), value: D[name.slice(4)] });
  if (name.startsWith('pic:')) { const [, id, d] = name.split(':'), b = await look(id); return b && call('/photo/' + id + '?day=' + d, 'PUT', b); }
  if (name.startsWith('del:')) return call('/photo/' + name.slice(4), 'DELETE');
  return call('/state', 'PUT', { name, value: S[name] });
}
async function call(path, method = 'GET', body) {
  const r = await fetch(API + path, { method, headers: { ...(body ? { 'Content-Type': body instanceof ArrayBuffer ? 'image/jpeg' : 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body instanceof ArrayBuffer ? body : body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'server'), { status: r.status });
  return d;
}
const say = (t) => { $('#sync').textContent = t; };
function save(name) {
  dirty.add(name); store.set(name.startsWith('day:') ? 'days' : 'state', name.startsWith('day:') ? D : S); store.set('dirty', [...dirty]);
  clearTimeout(timer); timer = setTimeout(sync, 500);
}
async function sync(pull = false) {
  if (!token || busy) return;
  busy = true; clearTimeout(timer);
  try {
    while (dirty.size) {
      const name = [...dirty][0], sent = JSON.stringify(name.startsWith('day:') ? D[name.slice(4)] : S[name]);
      say('saving');
      await send(name);
      if (JSON.stringify(name.startsWith('day:') ? D[name.slice(4)] : S[name]) === sent) dirty.delete(name);
      store.set('dirty', [...dirty]);
    }
    if (pull) {
      const { state } = await call('/state');
      const got = await call('/days?since=' + daysAt), typing = document.activeElement?.matches('#view input:not([type=checkbox]), #view textarea');
      weeks52(state);
      if (!typing && !dirty.size) {
        let fresh = JSON.stringify(state) !== JSON.stringify(S);
        S = state; store.set('state', S);
        for (const [k, v] of Object.entries(got.days)) if (JSON.stringify(v) !== JSON.stringify(D[k])) { D[k] = v; fresh = true; }
        daysAt = got.at; store.set('days', D); store.set('daysAt', daysAt);
        if (fresh) draw();
      }
    }
    say(dirty.size ? 'saving' : 'saved');
  } catch (e) {
    if (e.status === 401) { token = null; store.del('token'); gate(); } else { say(navigator.onLine ? 'not saved yet' : 'offline, will save later'); clearTimeout(timer); timer = setTimeout(sync, 15000); }
  }
  busy = false;
}

// ---- pieces
const today = () => { const n = new Date(); return n < new Date(2027, 0, 1) ? new Date(2027, 0, 1) : n > new Date(2027, 11, 31, 23) ? new Date(2027, 11, 31) : n; };
// 52 weeks, monday to sunday. week 1 starts on 4 january, and the days before it count for week 1
const monday = (n) => new Date(2027, 0, 4 + n * 7);
const week = () => { const d = today(); return Math.min(51, Math.max(0, Math.floor(Math.round((new Date(2027, d.getMonth(), d.getDate()) - monday(0)) / 86400000) / 7))); };
const WEEKS = MONTHS.map((_, m) => Array.from({ length: 52 }, (_, n) => n).filter((n) => monday(n).getMonth() === m));
const dates = (n) => { const a = monday(n), b = new Date(2027, 0, 10 + n * 7); return (a.getMonth() === b.getMonth() ? a.getDate() : day(a)) + ' to ' + day(b); };
// older saves had 4 weeks a month (48). move each tick to the same week of its month
function weeks52(s) { if (s) { s.habits ||= HABITS(); s.remind ||= { on: false, am: '08:30', pm: '20:30', tz: 'Asia/Kolkata' }; for (const k of ['exercise', 'sleep', 'food', 'memories']) s.show[k] ??= false; } if (s?.products?.length > 12) s.products.length = 12; for (const k of ['video', 'letter', 'moved', 'slept']) if (s?.[k]?.length === 48) { const a = Array(52).fill(0); s[k].forEach((x, i) => { if (x) a[WEEKS[i >> 2][i % 4]] = 1; }); s[k] = a; } return s; }
weeks52(S);
const due = (i) => new Date(2027, i + 1, 0); // 12 products, each by the last day of its month
const day = (d) => d.getDate() + ' ' + MONTHS[d.getMonth()];
const sum = (a) => a.reduce((x, y) => x + (y ? 1 : 0), 0);
const head = (t, side) => el('div', { class: 'head' }, el('h2', {}, t), side);
const card = (...k) => el('section', { class: 'card' }, ...k);
const side = (t) => el('span', {}, t);
function press(b, on, then) { b.setAttribute('aria-pressed', on); b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); then(v); }); return b; }
const check = (label, on, then) => press(el('button', { class: 'check', type: 'button' }, el('i', {}, icon('tick')), el('span', {}, label)), !!on, then);
const field = (value, name, then, more = {}) => el('input', { value, 'aria-label': name, placeholder: more.placeholder || name, maxlength: 120, autocomplete: 'off', oninput: (e) => then(e.target.value), ...more });

// ---- a list you can tick, and rewrite when you press edit. folded ones open with a tap
const open = new Set();
const track = (done, all) => { const i = el('i'); i.style.width = (all ? (done / all) * 100 : 0) + '%'; return el('div', { class: 'bar', 'aria-hidden': 'true' }, i); };
const done = (items) => sum(items.map((x) => x.d));
function listCard(title, items, name, id, fold = false) {
  const on = editing === id, shown = !fold || on || open.has(id);
  const count = side(done(items) + ' of ' + items.length), line = track(done(items), items.length);
  const again = () => { count.textContent = done(items) + ' of ' + items.length; line.firstChild.style.width = (done(items) / items.length) * 100 + '%'; };
  const edit = el('button', { type: 'button', class: 'link', onclick: () => { if (on) { for (let i = items.length; i--;) if (!items[i].t.trim()) items.splice(i, 1); save(name); } editing = on ? null : id; draw(); } }, on ? 'done' : 'edit');
  const top = fold
    ? el('button', { type: 'button', class: 'fold', 'aria-expanded': String(shown), onclick: () => { open.has(id) ? open.delete(id) : open.add(id); editing = null; draw(); } }, el('h2', {}, title), count, icon('down'))
    : head(title, el('div', { class: 'both' }, count, edit));
  if (!shown) return card(top, line);
  const rows = on
    ? items.map((x, i) => el('div', { class: 'edit' }, field(x.t, 'goal', (v) => { x.t = v; save(name); }), el('button', { type: 'button', 'aria-label': 'remove ' + x.t, onclick: () => { items.splice(i, 1); save(name); draw(); } }, icon('x'))))
    : items.filter((x) => x.t).map((x) => check(x.t, x.d, (v) => { x.d = v; again(); save(name); }));
  if (!on && !rows.length) rows.push(el('p', { class: 'soft none' }, 'nothing here yet. press edit to add one.'));
  return card(top, fold && line, el('div', { class: 'rows' }, rows),
    on && el('button', { class: 'btn line', type: 'button', onclick: () => { items.push({ t: '', d: false }); draw(); [...document.querySelectorAll('.edit input')].pop()?.focus(); } }, 'add one'),
    fold && el('div', { class: 'foot' }, edit));
}

// ---- the four weekly things
const WEEKLY = { moved: ['move', 'moved 3 times', 'moved'], video: ['play', 'video is up', 'videos'], letter: ['mail', 'letter is sent', 'letters'], slept: ['moon', 'slept well', 'slept'] };
let which = 'moved', openProduct = null;
const setWeek = (k, n, v) => { S[k][n] = v ? 1 : 0; save(k); };

function yearCard() {
  const w = week(), keys = Object.keys(WEEKLY);
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'what to show' }, keys.map((k) => { const b = el('button', { type: 'button', 'aria-pressed': String(k === which), onclick: () => { which = k; draw(); } }, icon(WEEKLY[k][0]), el('b', {}, String(sum(S[k]))), WEEKLY[k][2]); return b; }));
  const count = side(`${sum(S[which])} of 52`);
  const grid = el('div', { class: 'grid' }, MONTHS.map((m, i) => el('div', { class: 'mon' + (i === today().getMonth() ? ' cur' : '') }, el('span', {}, m), WEEKS[i].map((n) => {
    return press(el('button', { type: 'button', class: n === w ? 'now' : '', 'aria-label': `${WEEKLY[which][1]}, week ${n + 1}, ${dates(n)}` }, String(n + 1)), !!S[which][n], (v) => { setWeek(which, n, v); count.textContent = `${sum(S[which])} of 52`; seg.children[keys.indexOf(which)].querySelector('b').textContent = sum(S[which]); });
  }))));
  return [seg, card(head(WEEKLY[which][1], count), el('p', { class: 'soft hint' }, 'each box is one week, monday to sunday.'), grid)];
}

// ---- products
const STEPS = ['idea', 'made', 'shown', 'used'];
const nextProduct = () => { const d = today(), t = new Date(2027, d.getMonth(), d.getDate()); for (let i = 0; i < 12; i++) if (due(i) >= t && !S.products[i].s[2]) return i; return 11; };
const daysTo = (i) => { const d = today(), n = Math.round((due(i) - new Date(2027, d.getMonth(), d.getDate())) / 86400000); return n < 0 ? 'was due ' + day(due(i)) : n === 0 ? 'due today' : n === 1 ? 'due tomorrow' : `${n} days left`; };
function productForm(i, after) {
  const p = S.products[i];
  return [field(p.n, 'name of product ' + (i + 1), (v) => { p.n = v; save('products'); after?.(); }, { placeholder: 'what is it called?', maxlength: 80, class: 'full' }),
    field(p.u, 'link of product ' + (i + 1), (v) => { v = v.trim(); p.u = !v || /^https?:/i.test(v) ? v.replace(/^http:/i, 'https:') : 'https://' + v; save('products'); }, { placeholder: 'link, when it is live', type: 'url', inputmode: 'url', autocapitalize: 'none', maxlength: 300, class: 'full' }),
    el('div', { class: 'steps' }, STEPS.map((s, k) => press(el('button', { type: 'button' }, s), !!p.s[k], (v) => { p.s[k] = v ? 1 : 0; save('products'); after?.(); })))];
}
function productRow(i) {
  const p = S.products[i], on = openProduct === i;
  const name = el('b', {}), bars = el('span', { class: 'bars', 'aria-hidden': 'true' });
  const paint = () => { name.textContent = p.n || 'product ' + (i + 1); name.className = p.n ? '' : 'none'; bars.replaceChildren(...p.s.map((x) => el('i', { class: x ? 'on' : '' }))); };
  paint();
  return el('div', { class: 'prow' + (on ? ' open' : '') },
    el('button', { type: 'button', class: 'phead', 'aria-expanded': String(on), onclick: () => { openProduct = on ? null : i; draw(); } }, el('span', { class: 'no' }, String(i + 1)), el('span', { class: 'mid' }, name, el('small', {}, 'by ' + day(due(i)))), bars),
    on && el('div', { class: 'pform' }, productForm(i, paint)));
}

function followRow(f) {
  const p = el('span', { class: 'soft' }), line = track(0, 1);
  const paint = () => { const x = f.g.find((g) => f.c < g), top = x || f.g[f.g.length - 1]; p.textContent = x ? 'next: ' + x.toLocaleString('en') : 'all done'; line.firstChild.style.width = Math.min(100, (f.c / top) * 100) + '%'; };
  paint();
  return el('div', { class: 'follow' }, el('div', {}, el('b', {}, f.n), p, line), field(f.c || '', f.n + ' followers', (v) => { f.c = parseInt(v.replace(/\D/g, ''), 10) || 0; paint(); save('follow'); }, { placeholder: '0', inputmode: 'numeric', maxlength: 11 }));
}
function ladderCard() {
  const at = S.ladder.findIndex((x) => !x.d), on = editing === 'ladder';
  if (on) return listCard('the money ladder', S.ladder, 'ladder', 'ladder');
  const edit = el('button', { type: 'button', class: 'link', onclick: () => { editing = 'ladder'; draw(); } }, 'edit');
  return card(head('the money ladder', el('div', { class: 'both' }, side(done(S.ladder) + ' of ' + S.ladder.length), edit)),
    el('div', { class: 'lad' }, S.ladder.map((x, i) => press(el('button', { type: 'button', class: i === at ? 'next' : '' }, el('i', {}, icon('tick')), el('span', {}, x.t), i === at && el('small', {}, 'next')), !!x.d, (v) => { x.d = v; save('ladder'); draw(); }))));
}

// ---- days and weeks
const iso = (d) => '2027-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const dateOf = (k) => new Date(2027, +k.slice(5, 7) - 1, +k.slice(8));
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const WORD = 'sunday monday tuesday wednesday thursday friday saturday'.split(' ');
const weekOf = (d) => Math.min(51, Math.max(0, Math.floor(Math.round((d - monday(0)) / 86400000) / 7)));
// the days of a week. week 1 also holds 1, 2 and 3 january
const daysIn = (w) => { const a = []; for (let d = w ? monday(w) : new Date(2027, 0, 1); d <= plus(monday(w), 6) && d.getFullYear() === 2027; d = plus(d, 1)) a.push(iso(d)); return a; };
let cur = iso(today()), seenDay = cur, part = 'week', lookWeek = weekOf(today()), lookMonth = today().getMonth(), goalsPart = 'products', from = 'today', exName = '', memMonth = -1, busyFood = '';
const of = (k) => D[k] || EMPTY();
const LINK = { exercise: 'moved', sleep: 'slept', video: 'video', letter: 'letter' };
const count = (h, w) => { const c = daysIn(w).filter((k) => D[k]?.c[h.id]).length; return h.p === 1 && LINK[h.id] && S[LINK[h.id]][w] ? Math.max(1, c) : c; };
// change a day, and when a goal is reached or lost for its week, tick or untick the year by itself
function edit(k, fn) {
  const w = weekOf(dateOf(k)), was = S.habits.filter((h) => LINK[h.id]).map((h) => [h, daysIn(w).filter((x) => D[x]?.c[h.id]).length]);
  const v = D[k] ||= EMPTY(); fn(v); save('day:' + k);
  for (const [h, n] of was) {
    const now = daysIn(w).filter((x) => D[x]?.c[h.id]).length, f = LINK[h.id];
    if (now >= h.p && !S[f][w]) { S[f][w] = 1; save(f); } else if (n >= h.p && now < h.p && S[f][w]) { S[f][w] = 0; save(f); }
  }
}
const tick = (k, id, v) => edit(k, (d) => { if (v) d.c[id] = 1; else delete d.c[id]; });
// ---- sleep. a night always belongs to the day you wake up
const mins = (t) => +t.slice(0, 2) * 60 + +t.slice(3), clockOf = (n) => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
const length = (b, w) => (mins(w) - mins(b) + 1440) % 1440;
const sleepGoal = () => S.habits.find((h) => h.id === 'sleep')?.h || 7;
// the date you went to bed: the evening before, unless it was after midnight
const bedDate = (k, b, w) => plus(dateOf(k), (w ? mins(b) > mins(w) : mins(b) >= 900) ? -1 : 0);
function setSleep(k, fn) {
  edit(k, (d) => { const had = d.sl?.m; d.sl ||= { m: 0, b: '', w: '', f: 0 }; fn(d.sl); if (d.sl.m) { if (d.sl.m >= sleepGoal() * 60) d.c.sleep = 1; else delete d.c.sleep; } else if (had) delete d.c.sleep; });
}
// evening: one tap when you go to bed. morning: it asks when you woke up, with the time filled in
function sleepCard() {
  if (cur !== iso(today()) || !S.habits.some((h) => h.id === 'sleep' && h.on)) return null;
  const n = new Date(), h = n.getHours(), now = clockOf(h * 60 + n.getMinutes()), night = h >= 18 || h < 6;
  const next = plus(today(), 1), k = h >= 18 ? (next.getFullYear() === 2027 ? iso(next) : '') : iso(today()), x = k && of(k).sl;
  const asleep = (d) => { const z = of(d).sl; return z?.b && !z.w && !z.m ? z.b : ''; }, went = asleep(iso(today()));
  const since = went ? (n - (() => { const b = bedDate(iso(today()), went, ''); b.setHours(+went.slice(0, 2), +went.slice(3)); return b; })()) / 60000 : 0;
  if (went && since >= 120) {
    const t = el('input', { type: 'time', value: now, 'aria-label': 'i woke up at' });
    return el('section', { class: 'card ask' }, el('p', {}, el('b', {}, h < 12 ? 'good morning' : 'welcome back'), el('small', {}, `you went to bed at ${clock12(went)}.`)),
      el('div', { class: 'line when' }, el('b', {}, 'i woke up at'), t), el('button', { type: 'button', class: 'btn', onclick: () => { setSleep(iso(today()), (z) => { z.w = t.value || now; z.m = length(z.b, z.w); }); draw(); } }, 'save'));
  }
  if (night && k) {
    if (x?.b && !x.w && !x.m) return el('section', { class: 'card ask' }, el('p', {}, el('b', {}, 'good night'), el('small', {}, `in bed at ${clock12(x.b)}. i'll ask when you wake up.`)), el('button', { type: 'button', class: 'btn line', onclick: () => { setSleep(k, (z) => { z.b = ''; }); draw(); } }, "i'm still awake"));
    if (!x?.m) return el('button', { type: 'button', class: 'btn sleepy', onclick: () => { setSleep(k, (z) => { z.b = now; z.w = ''; }); draw(); } }, icon('sleep'), "i'm going to sleep");
    return null;
  }
  return of(iso(today())).sl?.m || night ? null : el('button', { type: 'button', class: 'card tap', onclick: () => go('sleep') }, el('span', {}, el('b', {}, 'how did you sleep?'), el('small', {}, 'add when you went to bed and woke up')), icon('next'));
}
const daily = () => S.habits.filter((h) => h.on && h.t && h.p > 1), weekly = () => S.habits.filter((h) => h.on && h.t && h.p === 1);
const hm = (m) => `${Math.floor(m / 60)} h${m % 60 ? ' ' + Math.round(m % 60) + ' min' : ''}`;
const round = (n) => Math.round(n).toLocaleString('en');
const total = (a, f) => a.reduce((x, y) => x + (+f(y) || 0), 0);
// goals that need work now: as many days left as needed, or just one spare
function behind() {
  const w = week(), k = iso(today()), all = daysIn(w), left = all.length - all.indexOf(k);
  return S.habits.filter((h) => h.on && h.t && h.p < 7 && !of(k).c[h.id]).map((h) => ({ h, need: h.p - count(h, w), left })).filter((x) => x.need > 0 && x.need <= left && left <= x.need + 1);
}
const leftWord = (n) => (n === 1 ? 'last day of the week' : n + ' days left');

// ---- small pieces for the daily pages
const step = (label, get, set, by = 1, show = String) => { const b = el('b', {}, show(get())); const go2 = (n) => { set(Math.max(0, get() + n)); b.textContent = show(get()); }; return el('div', { class: 'step' }, el('button', { type: 'button', 'aria-label': 'less ' + label, onclick: () => go2(-by) }, '−'), b, el('button', { type: 'button', 'aria-label': 'more ' + label, onclick: () => go2(by) }, '+')); };
const pick = (items, on, then, name) => el('div', { class: 'opts', role: 'group', 'aria-label': name }, items.map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String(v === on), onclick: () => then(v) }, t)));
const bars = (v, name) => { const m = Math.max(1, ...v.map((x) => x[1])); return el('div', { class: 'chart', role: 'img', 'aria-label': name + ': ' + v.filter((x) => x[1]).map((x) => x[0] + ' ' + (x[2] ?? x[1])).join(', ') }, v.map(([l, n, t], i) => { const b = el('i', { class: n ? (i === v.length - 1 || v[i].at ? 'hi' : 'up') : '' }); b.style.height = Math.max(4, (n / m) * 84) + 'px'; return el('div', {}, el('em', {}, n ? t ?? String(n) : ''), b, el('small', {}, l)); })); };
const flip = (title, sub, on, then) => { const i = el('input', { type: 'checkbox', role: 'switch', onchange: (e) => then(e.target.checked) }); i.checked = on; return el('label', { class: 'switch solo' }, el('span', {}, title, el('small', {}, sub)), i); };
const onSite = (key, what) => card(flip('show on my website', `${what} on vaidik.tech/2027`, S.show[key], (v) => { S.show[key] = v; save('show'); }));
const dayWord = (k) => (k === iso(today()) ? 'today' : k === iso(plus(today(), -1)) ? 'yesterday' : day(dateOf(k)));
const area = (value, name, then, more = {}) => { const a = el('textarea', { 'aria-label': name, rows: 5, maxlength: 6000, oninput: (e) => then(e.target.value), ...more }); a.value = value; return a; };
const pic = (id, alt) => { const i = el('img', { alt, class: 'ph' }); photoUrl(id).then((u) => { i.src = u; }).catch(() => i.classList.add('gone')); return i; };
const chooser = (label, ic, then, cls = 'btn', many = false) => el('label', { class: cls + ' file' }, icon(ic), label && el('span', {}, label), el('input', { type: 'file', accept: 'image/*', multiple: many && '', 'aria-label': label || 'add a photo', onchange: (e) => { const f = [...e.target.files]; e.target.value = ''; if (f.length) then(f); } }));

function habitRow(h, k) {
  const v = of(k), page = { exercise: 'exercise', sleep: 'sleep', food: 'food' }[h.id], w = weekOf(dateOf(k));
  const ex = v.ex.filter((x) => x.n && x.q), cal = total(v.fd, (x) => x.k);
  const sub = h.id === 'exercise' ? (ex.length ? ex.map((x) => x.q + ' ' + x.n).join(', ') : 'tap to add what you did') : h.id === 'sleep' ? (v.sl?.m ? hm(v.sl.m) + (v.sl.m < h.h * 60 ? `, your goal is ${h.h} h` : '') : v.sl?.b ? `in bed at ${clock12(v.sl.b)}` : 'tap to add your hours') : h.id === 'food' && v.fd.length ? `${round(cal)} calories, ${round(total(v.fd, (x) => x.p))} g protein` : h.p === 7 ? 'every day' : `${count(h, w)} of ${h.p} this week`;
  const on = !!v.c[h.id], ic = icon(ICON[h.id] ? h.id : 'habit');
  const box = el('button', { type: 'button', class: 'dot', 'aria-pressed': String(on), 'aria-label': h.t, onclick: () => { tick(k, h.id, !on); draw(); } }, icon('tick'));
  return el('div', { class: 'hrow' }, el('button', { type: 'button', class: 'hmain', tabindex: page ? false : '-1', onclick: () => { if (page) go(page); else { tick(k, h.id, !on); draw(); } } }, ic, el('span', {}, el('b', {}, h.t), el('small', {}, sub))), box);
}
function weekRow(h, k) {
  const w = weekOf(dateOf(k)), on = count(h, w) > 0;
  return el('div', { class: 'hrow' }, el('div', { class: 'hmain' }, icon(ICON[h.id] ? h.id : 'habit'), el('span', {}, el('b', {}, h.t), el('small', {}, on ? 'done this week' : 'by sunday'))),
    el('button', { type: 'button', class: 'dot', 'aria-pressed': String(on), 'aria-label': h.t, onclick: () => { if (on) { daysIn(w).forEach((x) => D[x]?.c[h.id] && tick(x, h.id, false)); const f = LINK[h.id]; if (f && S[f][w]) { S[f][w] = 0; save(f); } } else tick(k, h.id, true); draw(); } }, icon('tick')));
}
function dayStrip() {
  const d = dateOf(cur), mon = plus(d, -((d.getDay() + 6) % 7)), list = daily();
  return el('div', { class: 'strip' }, [0, 1, 2, 3, 4, 5, 6].map((i) => { const x = plus(mon, i), ok = x.getFullYear() === 2027 && x <= today(), k = iso(x), n = ok ? list.filter((h) => D[k]?.c[h.id]).length : 0;
    return el('button', { type: 'button', disabled: !ok && '', 'aria-label': WORD[x.getDay()] + ' ' + day(x), 'aria-current': k === cur && ok && 'date', onclick: () => { cur = k; draw(); } }, el('small', {}, WORD[x.getDay()][0]), el('b', {}, String(x.getDate())), el('i', { class: n && n >= list.length ? 'f' : n ? 'h' : '' })); }));
}
const mover = (label, back, fwd) => el('div', { class: 'mover' }, el('button', { type: 'button', 'aria-label': 'earlier', disabled: !back && '', onclick: back || (() => {}) }, icon('back')), el('b', {}, label), el('button', { type: 'button', 'aria-label': 'later', disabled: !fwd && '', onclick: fwd || (() => {}) }, icon('next')));

// ---- the journal and its photos
async function addPhotos(k, files) {
  say('adding photo');
  for (const f of files.slice(0, 8 - of(k).m.ph.length)) {
    try { const b = await shrink(f, 1400), id = [...crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16).padStart(2, '0')).join(''); await keep(id, b); edit(k, (d) => { d.m.ph.push(id); }); save('pic:' + id + ':' + k); } catch { say("that photo didn't open"); }
  }
  draw();
}
function dropPhoto(k, id) { if (!confirm('remove this photo?')) return; edit(k, (d) => { d.m.ph = d.m.ph.filter((x) => x !== id); }); dirty.delete('pic:' + id + ':' + k); save('del:' + id); keep(id, null); urls.delete(id); draw(); }

// ---- food
const past = (f, key, n) => { const seen = new Map(); for (const k of Object.keys(D).sort().reverse()) for (const x of f(D[k])) if (x[key] && !seen.has(x[key])) seen.set(x[key], x); return [...seen.values()].slice(0, n); };
async function readFood(k, file) {
  busyFood = 'looking at your photo...'; draw();
  try {
    const { items } = await call('/food', 'POST', await shrink(file, 900, 0.75));
    busyFood = items.length ? '' : "i couldn't see food in that photo. try again or type it.";
    if (items.length) edit(k, (d) => d.fd.push(...items));
  } catch (e) { busyFood = !navigator.onLine ? 'you are offline. type it for now.' : e.status === 429 ? 'that is enough photos for today. type it for now.' : "that didn't work. try again or type it."; }
  if (tab === 'food') draw();
}

// ---- reminders
const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
async function setReminders(on) {
  if (on) {
    if (!canPush()) throw new Error('home');
    if (await Notification.requestPermission() !== 'granted') throw new Error('blocked');
    const reg = await navigator.serviceWorker.ready, { key } = await call('/push/key');
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)) });
    await call('/push/sub', 'POST', sub.toJSON());
    S.remind.tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } else { const sub = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription(); if (sub) { await call('/push/off', 'POST', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); } }
  S.remind.on = on; save('remind');
}
const TIMES = Array.from({ length: 48 }, (_, i) => String(i >> 1).padStart(2, '0') + (i % 2 ? ':30' : ':00'));
const clock12 = (t) => { const h = +t.slice(0, 2); return `${h % 12 || 12}:${t.slice(3)} ${h < 12 ? 'am' : 'pm'}`; };
function remindCard() {
  const msg = el('p', { class: 'msg good', role: 'status' });
  const sw = flip('send me reminders', 'on this phone', S.remind.on, async (v) => {
    msg.className = 'msg good'; msg.textContent = '';
    try { await setReminders(v); draw(); } catch (e) { sw.querySelector('input').checked = false; msg.className = 'msg'; msg.textContent = e.message === 'home' ? 'first add this app to your home screen, then open it from there and try again.' : e.message === 'blocked' ? 'notifications are blocked. allow them for this app in your phone settings.' : "that didn't work. check your internet and try again."; }
  });
  const time = (key, label) => { const s = el('select', { 'aria-label': label, onchange: (e) => { S.remind[key] = e.target.value; save('remind'); } }, TIMES.map((t) => el('option', { value: t }, clock12(t)))); s.value = S.remind[key]; return el('div', { class: 'line' }, el('span', {}, label), s); };
  return card(head('reminders'), el('p', { class: 'soft' }, 'it writes only when something is left. mornings: sleep and goals you are behind on. evenings: what is left today.'), sw,
    S.remind.on && [time('am', 'morning'), time('pm', 'evening'), el('button', { class: 'btn line gap', type: 'button', onclick: async () => { msg.className = 'msg good'; msg.textContent = 'sending...'; try { await sync(); const { sent } = await call('/push/test', 'POST', {}); msg.textContent = sent ? 'sent. it should show up in a few seconds.' : "it didn't reach this phone. switch reminders off and on again."; } catch { msg.textContent = "that didn't work. try again."; } } }, 'send me a test')], msg);
}

// ---- the week, the month and the year
const goodThings = () => card(head('one good thing each month'), el('div', {}, MONTHS.map((m, i) => el('div', { class: 'month' }, el('span', {}, m), field(S.months[i], 'one good thing in ' + m, (v) => { S.months[i] = v; save('months'); }, { placeholder: i <= today().getMonth() ? 'write it here' : ' ', maxlength: 200 })))));
function weekPage() {
  const w = lookWeek, now = week(), all = daysIn(w), show = all.slice(-7), t = iso(today()), list = S.habits.filter((h) => h.on && h.t), ok = list.filter((h) => count(h, w) >= h.p).length, left = w === now ? all.length - all.indexOf(t) : 0;
  const todo = list.map((h) => [h, h.p - count(h, w)]).filter((x) => x[1] > 0);
  return [mover(`week ${w + 1}, ${dates(w)}`, w > 0 && (() => { lookWeek--; draw(); }), w < now && (() => { lookWeek++; draw(); })),
    el('section', { class: 'hero' }, el('div', {}, el('small', {}, w === now ? 'this week' : 'that week'), el('p', {}, w === now ? leftWord(left) : ok === list.length ? 'everything done' : 'finished')), el('div', { class: 'right' }, el('small', {}, 'goals reached'), el('p', {}, `${ok} of ${list.length}`))),
    card(el('div', { class: 'mrow mtop', 'aria-hidden': 'true' }, el('span', {}), show.map((k) => el('small', { class: k === t ? 'on' : '' }, WORD[dateOf(k).getDay()][0]))),
      list.map((h) => el('div', { class: 'mrow' }, el('span', {}, el('b', {}, h.t), el('small', {}, `${count(h, w)} of ${h.p}`)), show.map((k) => el('button', { type: 'button', disabled: k > t && '', 'aria-label': `${h.t}, ${WORD[dateOf(k).getDay()]} ${day(dateOf(k))}`, 'aria-pressed': String(!!D[k]?.c[h.id]), onclick: () => { tick(k, h.id, !D[k]?.c[h.id]); draw(); } })))),
      w === 0 && el('p', { class: 'soft note' }, 'week 1 also counts 1, 2 and 3 january.')),
    w === now && todo.length > 0 && card(head('still to do before sunday ends'), todo.map(([h, n]) => el('div', { class: 'line thin' }, el('span', {}, h.t), el('span', { class: 'soft' }, h.p === 1 ? 'not yet' : n + ' more')))),
    el('p', { class: 'soft center' }, 'when you reach a goal, the week is ticked in your year by itself.')];
}
function monthPage() {
  const m = lookMonth, t = today(), len = new Date(2027, m + 1, 0).getDate(), until = m === t.getMonth() ? t.getDate() : len;
  const days = Array.from({ length: until }, (_, i) => iso(new Date(2027, m, i + 1))), list = S.habits.filter((h) => h.on && h.t), used = days.filter((k) => Object.keys(D[k]?.c || {}).length);
  const nights = days.map((k) => of(k).sl?.m).filter(Boolean), ate = days.filter((k) => of(k).fd.length), avg = (a, f) => (a.length ? total(a, f) / a.length : 0);
  const ex = {}; days.forEach((k) => of(k).ex.forEach((x) => { if (x.q) ex[x.n] = (ex[x.n] || 0) + x.q; }));
  const thanks = days.flatMap((k) => of(k).g.filter(Boolean)), box = (a, b, c) => el('section', { class: 'card' }, el('small', {}, a), el('p', {}, b), el('small', {}, c)), mems = days.filter((k) => of(k).m.on).length;
  const stats = [nights.length && box('sleep', hm(Math.round(avg(nights, (x) => x))), 'a night'), ate.length && box('protein', round(avg(ate, (k) => total(D[k].fd, (x) => x.p))) + ' g', 'a day'), ate.length && box('calories', round(avg(ate, (k) => total(D[k].fd, (x) => x.k))), 'a day'), days.some((k) => of(k).wa) && box('water', (Math.round(avg(days.filter((k) => of(k).wa), (k) => D[k].wa) * 10) / 10) + ' glasses', 'a day'), mems && box('memories', String(mems), 'saved'), days.some((k) => of(k).j) && box('journal', String(days.filter((k) => of(k).j).length), 'days written')].filter(Boolean);
  return [mover(MONTHS[m] + ' 2027', m > 0 && (() => { lookMonth--; draw(); }), m < t.getMonth() && (() => { lookMonth++; draw(); })),
    el('section', { class: 'hero' }, el('div', {}, el('small', {}, m === t.getMonth() ? 'so far' : 'your month'), el('p', {}, 'habits and health')), el('div', { class: 'right' }, el('small', {}, 'days ticked'), el('p', {}, `${used.length} of ${until}`))),
    card(head('habits'), list.map((h) => { const n = h.p === 1 ? WEEKS[m].filter((w) => w <= week() && count(h, w)).length : days.filter((k) => D[k]?.c[h.id]).length, g = h.p === 1 ? Math.max(1, WEEKS[m].filter((w) => w <= week()).length) : Math.max(1, Math.round((h.p * until) / 7)); return el('div', { class: 'hab' }, el('div', { class: 'line thin' }, el('span', {}, h.t), el('span', { class: 'soft' }, `${n} of ${g}`)), track(Math.min(n, g), g)); })),
    stats.length > 0 && el('div', { class: 'boxes' }, stats),
    Object.keys(ex).length > 0 && card(head('exercise', side('all together')), Object.entries(ex).sort((a, b) => b[1] - a[1]).map(([n, q]) => el('div', { class: 'line thin' }, el('span', {}, n), el('b', {}, round(q))))),
    thanks.length > 0 && card(head('i was grateful for'), el('ul', { class: 'thanks' }, thanks.slice(-12).map((x) => el('li', {}, x)))),
    card(head('one good thing in ' + MONTHS[m]), field(S.months[m], 'one good thing in ' + MONTHS[m], (v) => { S.months[m] = v; save('months'); }, { placeholder: 'write it here', maxlength: 200, class: 'full' }))];
}

// ---- pages, from the one used most to the one used least
const SUB = { exercise: 'today', sleep: 'today', journal: 'today', habits: 'today', settings: 'today' };
const PAGES = {
  today: [() => (cur === iso(today()) ? 'today' : WORD[dateOf(cur).getDay()]), () => {
    const d = dateOf(cur), v = of(cur), list = daily(), n = list.filter((h) => v.c[h.id]).length, late = behind(), ring = el('div', { class: 'ring', 'aria-hidden': 'true' }), i = nextProduct();
    ring.style.background = `radial-gradient(#111 56%, transparent 58%), conic-gradient(#fff ${list.length ? (n / list.length) * 100 : 0}%, #4a4a4a 0)`;
    return [dayStrip(), sleepCard(),
      el('section', { class: 'hero' }, el('div', {}, el('small', {}, `${WORD[d.getDay()]} ${day(d)}, week ${weekOf(d) + 1} of 52`), el('p', {}, n && n === list.length ? 'all done. good day.' : `${n} of ${list.length} done`)), ring),
      cur === iso(today()) && late.length > 0 && el('section', { class: 'warn' }, icon('bell'), el('div', {}, late.map(({ h, need, left }) => el('p', {}, el('b', {}, h.p === 1 ? `${h.t}: not done this week` : `${h.t}: ${h.p - need} of ${h.p} this week`), el('small', {}, h.p === 1 ? leftWord(left) + '.' : `${leftWord(left)}. do ${need} more.`))))),
      el('section', { class: 'card flush' }, list.map((h) => habitRow(h, cur)), !list.length && el('p', { class: 'soft none' }, 'no daily goals yet. add one below.'), el('button', { type: 'button', class: 'link wide', onclick: () => go('habits') }, 'change my goals')),
      weekly().length > 0 && el('section', { class: 'card flush' }, el('h2', { class: 'mini' }, 'once a week'), weekly().map((h) => weekRow(h, cur))),
      el('button', { type: 'button', class: 'card tap', onclick: () => go('journal') }, el('span', {}, el('b', {}, 'my day'), el('small', {}, v.j ? v.j.slice(0, 70) : 'write a few lines, what you are grateful for, photos')), icon(v.j ? 'next' : 'plus')),
      el('button', { type: 'button', class: 'card tap', onclick: () => { goalsPart = 'products'; go('goals'); } }, el('span', {}, el('b', {}, S.products[i].n || 'product ' + (i + 1)), el('small', {}, 'next product, ' + daysTo(i))), icon('next'))];
  }],
  habits: ['my goals', () => {
    const gone = HABITS().filter((h) => !S.habits.some((x) => x.id === h.id)), again = () => { save('habits'); draw(); };
    const often = (h) => step('times a week for ' + h.t, () => h.p, (v) => { h.p = Math.min(7, Math.max(1, v)); save('habits'); }, 1, (v) => (v >= 7 ? 'every day' : v === 1 ? 'once a week' : v + ' a week'));
    const form = el('form', { class: 'addrow', onsubmit: (e) => { e.preventDefault(); const t = e.target.t.value.trim().toLowerCase(); if (!t) return; const old = gone.find((h) => h.t === t); S.habits.push(old || { id: 'h' + Math.random().toString(36).slice(2, 9), t, p: 7, on: true, h: 0 }); again(); } }, el('input', { name: 't', 'aria-label': 'new goal', placeholder: 'like meditate or no sugar', maxlength: 40, autocomplete: 'off' }), el('button', { class: 'btn' }, 'add'));
    return [el('p', { class: 'soft top' }, 'choose how often you want to do each one.'),
      S.habits.map((h, i) => el('section', { class: 'card goal' + (h.on ? '' : ' off') },
        el('div', { class: 'gtop' }, field(h.t, 'name of goal', (v) => { h.t = v; save('habits'); }, { maxlength: 40 }), el('button', { type: 'button', class: 'ib', disabled: !i && '', 'aria-label': 'move up ' + h.t, onclick: () => { S.habits.splice(i - 1, 0, S.habits.splice(i, 1)[0]); again(); } }, icon('up')), el('button', { type: 'button', class: 'ib', 'aria-label': 'remove ' + h.t, onclick: () => { if (confirm(`remove "${h.t}"? the days you already ticked stay saved.`)) { S.habits.splice(i, 1); again(); } } }, icon('x'))),
        el('div', { class: 'line' }, often(h), flip('', '', h.on, (v) => { h.on = v; again(); })),
        h.id === 'sleep' && el('div', { class: 'line' }, el('span', {}, 'hours a night'), step('hours', () => h.h, (v) => { h.h = Math.min(14, v); save('habits'); }, 0.5)))),
      card(head('add a goal'), form, gone.length > 0 && el('div', { class: 'chips' }, gone.map((h) => el('button', { type: 'button', onclick: () => { S.habits.push(h); again(); } }, '+ ' + h.t))))];
  }],
  exercise: ['exercise', () => {
    const v = of(cur), w = weekOf(dateOf(cur)), h = S.habits.find((x) => x.id === 'exercise') || { p: 3, id: 'exercise' };
    const change = (fn) => edit(cur, (d) => { fn(d.ex); if (d.ex.some((x) => x.n && x.q)) d.c.exercise = 1; else delete d.c.exercise; });
    const before = Object.keys(D).filter((k) => k < cur && D[k].ex.some((x) => x.q)).sort().pop();
    const names = [...new Set([...past((d) => d.ex, 'n', 12).map((x) => x.n), 'pushups', 'squats', 'pull ups', 'plank (sec)', 'run (km)'])].filter((n) => !v.ex.some((x) => x.n === n)).slice(0, 8);
    const done2 = past((d) => d.ex.filter((x) => x.q), 'n', 12).map((x) => x.n), show = done2.includes(exName) ? exName : done2[0];
    const add = (n, q = 10) => { change((a) => a.push({ n, q })); exName = n; draw(); };
    const hist = Object.keys(D).sort().map((k) => [String(dateOf(k).getDate()), total(D[k].ex.filter((x) => x.n === show), (x) => x.q)]).filter((x) => x[1]).slice(-8);
    const n = count(h, w), seg = el('div', { class: 'seg3', 'aria-hidden': 'true' }, Array.from({ length: h.p }, (_, i) => el('i', { class: i < n ? 'on' : '' })));
    return [card(head('what did you do?', side(dayWord(cur))),
      v.ex.map((x, i) => el('div', { class: 'line ex' }, el('b', {}, x.n), step(x.n, () => x.q, (q) => change((a) => { a[i].q = q; }), /km/.test(x.n) ? 0.5 : 5), el('button', { type: 'button', class: 'ib', 'aria-label': 'remove ' + x.n, onclick: () => { change((a) => a.splice(i, 1)); draw(); } }, icon('x')))),
      !v.ex.length && before && el('button', { type: 'button', class: 'btn line', onclick: () => { change((a) => a.push(...D[before].ex.filter((x) => x.q).map((x) => ({ ...x })))); draw(); } }, 'same as last time: ' + D[before].ex.filter((x) => x.q).map((x) => x.q + ' ' + x.n).join(', ')),
      el('div', { class: 'chips' }, names.map((t) => el('button', { type: 'button', onclick: () => add(t, past((d) => d.ex.filter((x) => x.n === t && x.q), 'n', 1)[0]?.q) }, '+ ' + t))),
      el('form', { class: 'addrow', onsubmit: (e) => { e.preventDefault(); const t = e.target.n.value.trim().toLowerCase(), q = parseFloat(e.target.q.value) || 10; if (t) add(t, q); } }, el('input', { name: 'n', 'aria-label': 'exercise', placeholder: 'something else', maxlength: 40, autocomplete: 'off' }), el('input', { name: 'q', class: 'num', 'aria-label': 'how many', placeholder: '10', inputmode: 'decimal', maxlength: 6, autocomplete: 'off' }), el('button', { class: 'btn' }, 'add'))),
    card(head('this week', side(`${n} of ${h.p}`)), seg),
    hist.length > 0 && card(head(show, side(hist.length === 1 ? 'first time' : `last ${hist.length} times`)), bars(hist, show), done2.length > 1 && el('div', { class: 'chips' }, done2.map((t) => el('button', { type: 'button', 'aria-pressed': String(t === show), onclick: () => { exName = t; draw(); } }, t)))),
    onSite('exercise', 'your workouts and this chart'), el('button', { class: 'btn gap', type: 'button', onclick: () => go('today', true) }, 'done')];
  }],
  sleep: ['sleep', () => {
    const k = cur, v = of(k).sl, far = (o) => plus(dateOf(k), o), name = (d) => WORD[d.getDay()].slice(0, 3) + ' ' + day(d);
    // the boxes stay in place while the phone's time wheel is open. only the words around them change
    const bed = el('input', { type: 'time', value: v?.b || '', 'aria-label': 'went to bed' }), up = el('input', { type: 'time', value: v?.w || '', 'aria-label': 'woke up' });
    const bedDay = el('small', {}), upDay = el('small', {}, name(far(0))), sumUp = el('p', { class: 'big', 'aria-live': 'polite' }), note = el('div', { class: 'center soft' });
    const week7 = el('div', {});
    const paint = () => {
      const x = of(k).sl, m = x?.m || 0, goal = sleepGoal(), odd = m > 840 && x.b && x.w, flipped = odd && clockOf((mins(x.w) + 720) % 1440);
      bedDay.textContent = x?.b ? name(bedDate(k, x.b, x.w)) : 'the night before'; sumUp.textContent = m ? hm(m) : '–';
      note.replaceChildren(...(odd ? [el('p', {}, `that's a lot of sleep. did you wake up at ${clock12(flipped)}?`), el('button', { type: 'button', class: 'btn line gapup', onclick: () => { up.value = flipped; times(); } }, `yes, ${clock12(flipped)}`)]
        : m ? [el('p', {}, `counts for ${name(far(0))}, when you woke up.`), el('p', {}, m >= goal * 60 ? 'goal reached, ticked.' : `your goal is ${goal} h, so it isn't ticked.`)]
          : [el('p', {}, x?.b ? 'add the time you woke up. that can wait until morning.' : 'sleep counts for the day you wake up.')]));
      const wk = daysIn(weekOf(dateOf(k))).slice(-7), got = wk.map((d) => of(d).sl?.m || 0), some = got.filter(Boolean);
      week7.replaceChildren(...(some.length ? [card(head('this week', side('average ' + hm(Math.round(total(some, (q) => q) / some.length)))), bars(wk.map((d, n) => [WORD[dateOf(d).getDay()][0], got[n], (got[n] / 60).toFixed(1).replace('.0', '')]), 'sleep this week'))] : []));
    };
    const times = () => { setSleep(k, (x) => { const had = x.b && x.w; x.b = bed.value; x.w = up.value; if (x.b && x.w) x.m = length(x.b, x.w); else if (had) x.m = 0; }); paint(); };
    for (const b of [bed, up]) { b.addEventListener('change', times); b.addEventListener('input', times); }
    const more = (n) => () => { setSleep(k, (x) => { x.m = Math.min(1440, Math.max(0, (x.m || 420 - n) + n)); x.b = x.w = ''; }); bed.value = up.value = ''; paint(); };
    paint();
    return [mover(k === iso(today()) ? 'last night' : 'the night before ' + name(far(0)), k > '2027-01-01' && (() => { cur = iso(far(-1)); draw(); }), k < iso(today()) && (() => { cur = iso(far(1)); draw(); })),
      card(el('div', { class: 'line when' }, el('span', {}, el('b', {}, 'went to bed'), bedDay), bed), el('div', { class: 'line when' }, el('span', {}, el('b', {}, 'woke up'), upDay), up),
        el('div', { class: 'sumup' }, sumUp, note),
        el('div', { class: 'line hours' }, el('span', { class: 'soft' }, "or just set the hours"), el('div', { class: 'step' }, el('button', { type: 'button', 'aria-label': '15 minutes less', onclick: more(-15) }, '−'), el('button', { type: 'button', 'aria-label': '15 minutes more', onclick: more(15) }, '+')))),
      card(head('how do you feel?'), pick([[1, 'tired'], [2, 'okay'], [3, 'good']], v?.f, (f) => { setSleep(k, (x) => { x.f = f; }); draw(); }, 'how you feel')),
      week7, onSite('sleep', 'your sleep chart'), el('button', { class: 'btn gap', type: 'button', onclick: () => go('today', true) }, 'done')];
  }],
  journal: [() => (cur === iso(today()) ? 'my day' : day(dateOf(cur))), () => {
    const v = of(cur), set = (fn) => edit(cur, fn);
    return [card(head('how was the day?', side(day(dateOf(cur)))), area(v.j, 'how was the day?', (t) => set((d) => { d.j = t; }), { placeholder: 'a few lines is enough' })),
      card(head('i am grateful for'), [0, 1, 2].map((i) => field(v.g[i], 'grateful for ' + (i + 1), (t) => set((d) => { d.g[i] = t; }), { placeholder: ['something small', 'a person', 'one more'][i], maxlength: 200, class: 'full gapin' }))),
      card(head('photos', side(v.m.ph.length ? v.m.ph.length + ' of 8' : '')), el('div', { class: 'thumbs' }, v.m.ph.map((id) => el('div', {}, pic(id, 'photo from ' + day(dateOf(cur))), el('button', { type: 'button', 'aria-label': 'remove photo', onclick: () => dropPhoto(cur, id) }, icon('x')))), v.m.ph.length < 8 && chooser('', 'plus', (f) => addPhotos(cur, f), 'add', true))),
      card(flip('save to my memories', 'adds this day to my 2027', v.m.on, (x) => { set((d) => { d.m.on = x; if (!x) d.m.pub = false; }); draw(); }),
        v.m.on && [field(v.m.t, 'name of this memory', (t) => set((d) => { d.m.t = t; }), { placeholder: 'give it a short name', maxlength: 120, class: 'full gapin' }), flip('show this one on my website', 'only its name and photos. never what you wrote.', v.m.pub, (x) => { set((d) => { d.m.pub = x; }); if (x && !S.show.memories) { S.show.memories = true; save('show'); } })]),
      el('p', { class: 'soft center lockline' }, 'what you write here never shows on the website.'), el('button', { class: 'btn', type: 'button', onclick: () => go(from === 'memories' ? 'memories' : 'today', true) }, 'done')];
  }],
  food: ['food', () => {
    const v = of(cur), set = (fn) => edit(cur, fn), stats = el('section', { class: 'four three' });
    const paint = () => { const a = of(cur); stats.replaceChildren(...[[round(total(a.fd, (x) => x.k)), 'calories'], [round(total(a.fd, (x) => x.p)) + ' g', 'protein'], [String(a.wa), a.wa === 1 ? 'glass' : 'glasses']].map(([n, t]) => el('div', {}, el('b', {}, n), t))); };
    paint();
    const num = (t) => Math.max(0, parseFloat(t) || 0), often = past((d) => d.fd, 't', 20).filter((x) => !v.fd.some((y) => y.t === x.t)).slice(0, 6);
    return [dayStrip(), stats,
      card(chooser('take a photo of my food', 'cam', (f) => readFood(cur, f[0]), 'btn' + (busyFood.startsWith('looking') ? ' wait' : '')), busyFood && el('p', { class: 'soft center', role: 'status' }, busyFood),
        el('form', { class: 'addfood', onsubmit: (e) => { e.preventDefault(); const f = e.target, t = f.t.value.trim(); if (!t) return; busyFood = ''; set((d) => d.fd.push({ t, k: num(f.k.value), p: num(f.p.value), g: 0 })); draw(); } }, el('input', { name: 't', 'aria-label': 'food', placeholder: 'or type it: 2 rotis', maxlength: 80, autocomplete: 'off' }), el('input', { name: 'k', 'aria-label': 'calories', placeholder: 'calories', inputmode: 'decimal', maxlength: 6, autocomplete: 'off' }), el('input', { name: 'p', 'aria-label': 'protein in grams', placeholder: 'protein', inputmode: 'decimal', maxlength: 5, autocomplete: 'off' }), el('button', { class: 'btn' }, 'add')),
        often.length > 0 && el('div', { class: 'chips' }, often.map((x) => el('button', { type: 'button', onclick: () => { set((d) => d.fd.push({ ...x })); draw(); } }, '+ ' + x.t)))),
      v.fd.length > 0 && card(head('what i ate', side('tap a number to fix it')), el('div', { class: 'frow ftop', 'aria-hidden': 'true' }, el('small', {}, ''), el('small', {}, 'calories'), el('small', {}, 'protein'), el('small', {}, '')),
        v.fd.map((x, i) => el('div', { class: 'frow' }, field(x.t, 'food', (t) => set((d) => { d.fd[i].t = t; }), { maxlength: 80 }), field(x.k || '', 'calories of ' + x.t, (t) => { set((d) => { d.fd[i].k = num(t); d.fd[i].g = 0; }); paint(); }, { inputmode: 'decimal', maxlength: 6, placeholder: '0' }), field(x.p || '', 'protein of ' + x.t, (t) => { set((d) => { d.fd[i].p = num(t); }); paint(); }, { inputmode: 'decimal', maxlength: 5, placeholder: '0' }), el('button', { type: 'button', class: 'ib', 'aria-label': 'remove ' + x.t, onclick: () => { set((d) => d.fd.splice(i, 1)); draw(); } }, icon('x')))),
        v.fd.some((x) => x.g) && el('p', { class: 'soft note' }, 'numbers from a photo are guesses. it can\'t see oil or exact portions.')),
      card(el('div', { class: 'line' }, el('span', {}, el('b', {}, 'water'), el('small', {}, 'glasses')), step('water', () => of(cur).wa, (n) => { set((d) => { d.wa = Math.min(40, n); }); paint(); }))),
      S.habits.some((h) => h.id === 'food' && h.on) && card(check('i ate healthy ' + (cur === iso(today()) ? 'today' : 'this day'), v.c.food, (x) => tick(cur, 'food', x))),
      onSite('food', 'your calories and protein per day')];
  }],
  year: ['my year', () => [pick([['week', 'week'], ['month', 'month'], ['year', 'year']], part, (v) => { part = v; draw(); }, 'what to show'), ...{ week: weekPage, month: monthPage, year: () => [...yearCard(), goodThings()] }[part]()]],
  memories: ['my 2027', () => {
    const all = Object.keys(D).filter((k) => D[k].m.on).sort().reverse(), months = [...new Set(all.map((k) => +k.slice(5, 7) - 1))].reverse(), list = all.filter((k) => memMonth < 0 || +k.slice(5, 7) - 1 === memMonth);
    const when = el('input', { type: 'date', name: 'd', min: '2027-01-01', max: iso(today()), value: iso(today()), 'aria-label': 'which day' });
    return [months.length > 1 && el('div', { class: 'chips first' }, [[-1, 'all'], ...months.map((m) => [m, MONTHS[m]])].map(([m, t]) => el('button', { type: 'button', 'aria-pressed': String(m === memMonth), onclick: () => { memMonth = m; draw(); } }, t))),
      all.length ? el('div', { class: 'mems' }, list.map((k, i) => el('button', { type: 'button', class: i % 5 ? '' : 'w', onclick: () => { cur = k; go('journal'); } }, D[k].m.ph[0] ? pic(D[k].m.ph[0], '') : el('div', { class: 'ph word' }, D[k].m.t || day(dateOf(k))), el('small', {}, day(dateOf(k)) + (D[k].m.ph.length > 1 ? `, ${D[k].m.ph.length} photos` : '') + (D[k].m.pub && S.show.memories ? ', on my website' : '')), el('b', {}, D[k].m.t || 'a day to remember')))) : el('section', { class: 'card' }, el('p', {}, 'no memories yet.'), el('p', { class: 'soft' }, 'pick a day, add a photo and give it a name. it stays private until you say so.')),
      card(head('add a memory'), el('form', { class: 'addrow', onsubmit: (e) => { e.preventDefault(); if (!when.value.startsWith('2027-') || when.value > iso(today())) return; cur = when.value; edit(cur, (d) => { d.m.on = true; }); go('journal'); } }, when, el('button', { class: 'btn' }, 'open'))),
      onSite('memories', 'only the memories you choose')];
  }],
  goals: ['my goals', () => [pick([['products', 'products'], ['people', 'people'], ['big', 'big goals']], goalsPart, (v) => { goalsPart = v; editing = null; draw(); }, 'which goals'), ...{
    products: () => { const c = (k) => String(sum(S.products.map((p) => p.s[k]))); return [el('div', { class: 'four' }, STEPS.map((s, k) => el('div', {}, el('b', {}, c(k)), s))), el('section', { class: 'card flush' }, S.products.map((_, i) => productRow(i)))]; },
    people: () => [card(head('followers', side('once a week is enough')), S.follow.map(followRow)), listCard('brand deals', S.deals, 'deals', 'deals')],
    big: () => [listCard("things i'll remember", S.life, 'life', 'life'), ...S.biz.map((b, i) => listCard(b.n, b.items, 'biz', 'biz' + i, true)), ladderCard(),
      card(head('money made so far', side('only you see this')), field(S.cash, 'money made so far', (v) => { S.cash = v; save('cash'); }, { placeholder: '$0', maxlength: 40, class: 'full' }))],
  }[goalsPart]()]],
  settings: ['settings', () => {
    const names = { money: 'the money ladder', business: 'steps for each business', products: '12 products', content: 'videos, letters and followers', health: 'moving and sleep', life: "things i'll remember", months: 'one good thing each month', exercise: 'my exercise', sleep: 'my sleep', food: 'calories and protein', memories: 'memories i choose' };
    const msg = el('p', { class: 'msg', role: 'status' });
    return [remindCard(), card(head('show on my website'), el('p', { class: 'soft' }, 'vaidik.tech/2027 shows what is switched on. your journal and the money you made never show.'),
      ...Object.entries(names).map(([k, t]) => { const i = el('input', { type: 'checkbox', role: 'switch', onchange: (e) => { S.show[k] = e.target.checked; save('show'); } }); i.checked = S.show[k]; return el('label', { class: 'switch' }, t, i); })),
    card(head('change password'), el('form', { onsubmit: async (e) => {
      e.preventDefault(); const f = e.target; msg.className = 'msg'; msg.textContent = '';
      try { await call('/password', 'POST', { old: f.old.value, pass: f.pass.value }); f.reset(); msg.className = 'msg good'; msg.textContent = 'changed. other devices are logged out.'; } catch (x) { msg.textContent = x.message === 'wrong' ? "the old password isn't right." : x.message === 'short' ? 'use at least 10 letters or numbers.' : "that didn't work. try again."; }
    } }, el('label', {}, 'old password', el('input', { name: 'old', type: 'password', autocomplete: 'current-password', required: '' })), el('label', {}, 'new password', el('input', { name: 'pass', type: 'password', autocomplete: 'new-password', minlength: 10, required: '' })), el('button', { class: 'btn' }, 'change it'), msg)),
    el('p', { class: 'card' }, el('a', { class: 'u', href: 'https://vaidik.tech/2027', target: '_blank', rel: 'noopener' }, 'see the page on my website')),
    el('p', { class: 'card' }, el('button', { class: 'btn line', type: 'button', onclick: async () => {
      await sync(); if (S.remind.on) await setReminders(false).catch(() => {}); await sync(); if (dirty.size && !confirm("some ticks aren't saved yet and will be lost. log out anyway?")) return;
      await call('/logout', 'POST', {}).catch(() => {}); ['token', 'state', 'dirty', 'days', 'daysAt'].forEach(store.del); token = S = null; D = {}; daysAt = 0; dirty.clear(); spare.clear(); urls.clear(); shelf.then((db) => db?.transaction('photos', 'readwrite').objectStore('photos').clear()); gate();
    } }, 'log out'))];
  }],
};
function draw() {
  const [t, f] = PAGES[tab], main = SUB[tab] || tab;
  $('#title').textContent = typeof t === 'function' ? t() : t; $('#back').hidden = !SUB[tab];
  $('#view').replaceChildren(...f().flat(3).filter(Boolean));
  document.querySelectorAll('#tabs button').forEach((b) => (b.dataset.tab === main ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
}
let scrolled = 0;
function go(t, back = false) {
  if (!SUB[tab]) scrolled = scrollY;
  if (!back) from = SUB[tab] ? from : tab;
  if (t === 'journal' && tab === 'today') from = 'today';
  tab = t; editing = openProduct = null; if (t !== 'food') busyFood = ''; exName = ''; if (t === 'goals') openProduct = nextProduct();
  if (t === 'year') { lookWeek = week(); lookMonth = today().getMonth(); }
  draw(); scrollTo(0, back ? scrolled : 0);
}
for (const [t, ic] of [['today', 'now'], ['food', 'food'], ['year', 'year'], ['memories', 'memories'], ['goals', 'goals']]) $('#tabs').append(el('button', { type: 'button', 'data-tab': t, onclick: () => { cur = iso(today()); go(t); } }, icon(ic), t));
$('#back').addEventListener('click', () => go(tab === 'journal' && from === 'memories' ? 'memories' : tab === 'settings' && !SUB[from] ? from : 'today', true));
// a new morning: move to the new day when the app is opened again
setInterval(() => { if (!document.hidden && token && S && tab === 'today' && !document.activeElement?.matches('#view input')) draw(); }, 300000);
function newDay() { const k = iso(today()); if (k !== seenDay) { if (cur === seenDay) cur = k; seenDay = k; if (S && token) { lookWeek = week(); lookMonth = today().getMonth(); draw(); } } }
$('#gear').addEventListener('click', () => go(tab === 'settings' ? (SUB[from] ? 'today' : from) : 'settings', tab === 'settings'));

function gate() {
  const inside = !!(token && S);
  $('#login').hidden = !!token; $('#app').hidden = !inside;
  if (inside) draw();
  if (token) sync(true);
}
$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, b = f.querySelector('button'), m = f.querySelector('.msg'); m.textContent = ''; b.disabled = true;
  try {
    token = (await call('/login', 'POST', { user: f.username.value, pass: f.password.value })).token;
    const fresh = (await call('/state')).state;
    for (const k of dirty) if (S?.[k]) fresh[k] = S[k];
    S = weeks52(fresh); store.set('token', token); store.set('state', S); f.reset(); tab = 'today'; gate();
  } catch (x) { token = null; m.textContent = x.status === 401 ? "that username or password isn't right." : x.status === 429 ? 'too many tries. wait a little and try again.' : "couldn't connect. check your internet and try again."; }
  b.disabled = false;
});
addEventListener('online', () => sync(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (dirty.size) sync(); } else { newDay(); if (token && S && tab === 'today') draw(); sync(true); navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {}); } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
navigator.storage?.persist?.().catch(() => {});
// a tapped reminder opens the right page
const openAt = (p) => { if (p === 'month') { part = 'month'; go('year'); const m = today().getMonth(); lookMonth = Math.max(0, m - 1); draw(); } else if (PAGES[p]) { cur = iso(today()); go(p); } };
navigator.serviceWorker?.addEventListener('message', (e) => { if (token && S && e.data?.go) openAt(e.data.go); });
gate();
if (token && S) { const p = new URLSearchParams(location.search).get('go'); if (p) { history.replaceState(null, '', './'); openAt(p); } }
