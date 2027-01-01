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

let token = store.get('token'), S = store.get('state'), dirty = new Set(store.get('dirty') || []), tab = 'now', editing = null, busy = false, timer;

// ---- talking to the worker
async function call(path, method = 'GET', body) {
  const r = await fetch(API + path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'server'), { status: r.status });
  return d;
}
const say = (t) => { $('#sync').textContent = t; };
function save(name) {
  dirty.add(name); store.set('state', S); store.set('dirty', [...dirty]);
  clearTimeout(timer); timer = setTimeout(sync, 500);
}
async function sync(pull = false) {
  if (!token || busy) return;
  busy = true; clearTimeout(timer);
  try {
    while (dirty.size) {
      const name = [...dirty][0], sent = JSON.stringify(S[name]);
      say('saving');
      await call('/state', 'PUT', { name, value: S[name] });
      if (JSON.stringify(S[name]) === sent) dirty.delete(name);
      store.set('dirty', [...dirty]);
    }
    if (pull) {
      const { state } = await call('/state');
      const typing = document.activeElement?.matches('#view input');
      weeks52(state);
      if (!dirty.size && !typing && JSON.stringify(state) !== JSON.stringify(S)) { S = state; store.set('state', S); draw(); }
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
function weeks52(s) { if (s?.products?.length > 12) s.products.length = 12; for (const k of ['video', 'letter', 'moved', 'slept']) if (s?.[k]?.length === 48) { const a = Array(52).fill(0); s[k].forEach((x, i) => { if (x) a[WEEKS[i >> 2][i % 4]] = 1; }); s[k] = a; } return s; }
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

// ---- pages, from the one used most to the one used least
const PAGES = {
  now: ['this week', () => {
    const d = today(), n = Math.round((new Date(2027, d.getMonth(), d.getDate()) - new Date(2027, 0, 1)) / 86400000) + 1, w = week(), m = d.getMonth(), i = nextProduct();
    const left = el('p', {}), dots = el('div', { class: 'dots', 'aria-hidden': 'true' });
    const paint = () => { const k = Object.keys(WEEKLY).filter((x) => S[x][w]).length; left.textContent = k === 4 ? 'all 4 done. good week.' : `${k} of 4 done`; dots.replaceChildren(...[0, 1, 2, 3].map((x) => el('i', { class: x < k ? 'on' : '' }))); };
    paint();
    const pd = S.products[i];
    return [el('section', { class: 'hero' }, el('div', {}, el('small', {}, `week ${w + 1} of 52`), left), el('div', { class: 'right' }, el('small', {}, `day ${n} of 365`), dots)),
      el('div', { class: 'tiles' }, Object.entries(WEEKLY).map(([k, [ic, t]]) => press(el('button', { type: 'button', class: 'tile' }, icon(ic), el('span', {}, t), el('i', {}, icon('tick'))), !!S[k][w], (v) => { setWeek(k, w, v); paint(); }))),
      card(head(pd.n ? 'next product' : 'next product: ' + (i + 1), side(daysTo(i))), productForm(i)),
      card(head('one good thing in ' + MONTHS[m]), field(S.months[m], 'one good thing in ' + MONTHS[m], (v) => { S.months[m] = v; save('months'); }, { placeholder: 'write it here', maxlength: 200, class: 'full' }))];
  }],
  year: ['my year', () => [...yearCard(),
    card(head('one good thing each month'), el('div', {}, MONTHS.map((m, i) => el('div', { class: 'month' }, el('span', {}, m), field(S.months[i], 'one good thing in ' + m, (v) => { S.months[i] = v; save('months'); }, { placeholder: i <= today().getMonth() ? 'write it here' : ' ', maxlength: 200 })))))]],
  products: ['12 products', () => {
    const c = (k) => String(sum(S.products.map((p) => p.s[k])));
    return [el('div', { class: 'four' }, STEPS.map((s, k) => el('div', {}, el('b', {}, c(k)), s))), el('section', { class: 'card flush' }, S.products.map((_, i) => productRow(i)))];
  }],
  people: ['people', () => [card(head('followers', side('once a week is enough')), S.follow.map(followRow)), listCard('brand deals', S.deals, 'deals', 'deals')]],
  goals: ['big goals', () => [listCard("things i'll remember", S.life, 'life', 'life'),
    ...S.biz.map((b, i) => listCard(b.n, b.items, 'biz', 'biz' + i, true)),
    ladderCard(),
    card(head('money made so far', side('only you see this')), field(S.cash, 'money made so far', (v) => { S.cash = v; save('cash'); }, { placeholder: '$0', maxlength: 40, class: 'full' }))]],
  settings: ['settings', () => {
    const names = { money: 'the money ladder', business: 'steps for each business', products: '12 products', content: 'videos, letters and followers', health: 'moving and sleep', life: "things i'll remember", months: 'one good thing each month' };
    const msg = el('p', { class: 'msg', role: 'status' });
    return [card(head('show on my website'), el('p', { class: 'soft' }, 'vaidik.tech/2027 shows what is switched on. the amount of money you made never shows.'),
      ...Object.entries(names).map(([k, t]) => { const i = el('input', { type: 'checkbox', role: 'switch', onchange: (e) => { S.show[k] = e.target.checked; save('show'); } }); i.checked = S.show[k]; return el('label', { class: 'switch' }, t, i); })),
    card(head('change password'), el('form', { onsubmit: async (e) => {
      e.preventDefault(); const f = e.target; msg.className = 'msg'; msg.textContent = '';
      try { await call('/password', 'POST', { old: f.old.value, pass: f.pass.value }); f.reset(); msg.className = 'msg good'; msg.textContent = 'changed. other devices are logged out.'; } catch (x) { msg.textContent = x.message === 'wrong' ? "the old password isn't right." : x.message === 'short' ? 'use at least 10 letters or numbers.' : "that didn't work. try again."; }
    } }, el('label', {}, 'old password', el('input', { name: 'old', type: 'password', autocomplete: 'current-password', required: '' })), el('label', {}, 'new password', el('input', { name: 'pass', type: 'password', autocomplete: 'new-password', minlength: 10, required: '' })), el('button', { class: 'btn' }, 'change it'), msg)),
    el('p', { class: 'card' }, el('a', { class: 'u', href: 'https://vaidik.tech/2027', target: '_blank', rel: 'noopener' }, 'see the page on my website')),
    el('p', { class: 'card' }, el('button', { class: 'btn line', type: 'button', onclick: async () => {
      await sync(); if (dirty.size && !confirm("some ticks aren't saved yet and will be lost. log out anyway?")) return;
      await call('/logout', 'POST', {}).catch(() => {}); ['token', 'state', 'dirty'].forEach(store.del); token = S = null; dirty.clear(); gate();
    } }, 'log out'))];
  }],
};
function draw() { $('#title').textContent = PAGES[tab][0]; $('#view').replaceChildren(...PAGES[tab][1]()); document.querySelectorAll('#tabs button').forEach((b) => (b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'))); }
function go(t) { tab = t; editing = openProduct = null; if (t === 'products') openProduct = nextProduct(); draw(); scrollTo(0, 0); }
for (const t of ['now', 'year', 'products', 'people', 'goals']) $('#tabs').append(el('button', { type: 'button', 'data-tab': t, onclick: () => go(t) }, icon(t), { now: 'this week', goals: 'big goals' }[t] || t));
$('#gear').addEventListener('click', () => go(tab === 'settings' ? 'now' : 'settings'));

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
    S = weeks52(fresh); store.set('token', token); store.set('state', S); f.reset(); tab = 'now'; gate();
  } catch (x) { token = null; m.textContent = x.status === 401 ? "that username or password isn't right." : x.status === 429 ? 'too many tries. wait a little and try again.' : "couldn't connect. check your internet and try again."; }
  b.disabled = false;
});
addEventListener('online', () => sync(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (dirty.size) sync(); } else { sync(true); navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {}); } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
navigator.storage?.persist?.().catch(() => {});
gate();
