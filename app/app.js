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
  now: '<path d="M4 11.500 12 5l8 6.500V20H4z"/>', money: '<path d="M4 19V13h5v6M9.500 19V9h5v10M15 19V5h5v14"/>',
  products: '<path d="M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z"/>',
  content: '<path d="M3 5.500h18v13H3zM10 9v6l5-3z"/>', life: '<path d="M12 20S4 15 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300C20 15 12 20 12 20z"/>',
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
const week = () => { const d = today(); return d.getMonth() * 4 + Math.min(3, Math.floor((d.getDate() - 1) / 7)); };
const due = (i) => new Date(2027, 0, 14 + i * 14);
const day = (d) => d.getDate() + ' ' + MONTHS[d.getMonth()];
const sum = (a) => a.reduce((x, y) => x + (y ? 1 : 0), 0);
const head = (t, side) => el('div', { class: 'head' }, el('h2', {}, t), side);
const card = (...k) => el('section', { class: 'card' }, ...k);
const side = (t) => el('span', {}, t);
function press(b, on, then) { b.setAttribute('aria-pressed', on); b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); then(v); }); return b; }
const check = (label, on, then) => press(el('button', { class: 'check', type: 'button' }, el('i', {}, icon('tick')), el('span', {}, label)), !!on, then);
const field = (value, name, then, more = {}) => el('input', { value, 'aria-label': name, placeholder: more.placeholder || name, maxlength: 120, autocomplete: 'off', oninput: (e) => then(e.target.value), ...more });

// a list you can tick, and rewrite when you press edit
function listCard(title, items, name, id) {
  const on = editing === id;
  const count = side(sum(items.map((x) => x.d)) + ' of ' + items.length);
  const btn = el('button', { type: 'button', onclick: () => { if (on) { for (let i = items.length; i--;) if (!items[i].t.trim()) items.splice(i, 1); save(name); } editing = on ? null : id; draw(); } }, on ? 'done' : 'edit');
  const rows = on
    ? items.map((x, i) => el('div', { class: 'edit' }, field(x.t, 'goal', (v) => { x.t = v; save(name); }), el('button', { type: 'button', 'aria-label': 'remove ' + x.t, onclick: () => { items.splice(i, 1); save(name); draw(); } }, '×')))
    : items.map((x) => check(x.t || 'empty, press edit', x.d, (v) => { x.d = v; count.textContent = sum(items.map((y) => y.d)) + ' of ' + items.length; save(name); }));
  return card(head(title, btn), !on && el('p', { class: 'soft' }, count), ...rows,
    on && el('button', { class: 'btn line', type: 'button', onclick: () => { items.push({ t: '', d: false }); draw(); [...document.querySelectorAll('.edit input')].pop()?.focus(); } }, 'add one'));
}
function yearGrid(a, ai, an, b, bi, bn) {
  const g = el('div', { class: 'year' }), w = week();
  MONTHS.forEach((m, i) => {
    g.append(el('span', {}, m));
    for (let k = 0; k < 4; k++) {
      const n = i * 4 + k, half = (key, ic, word) => press(el('button', { type: 'button', 'aria-label': `${word}, ${m} week ${k + 1}` }, icon(ic)), !!S[key][n], (v) => { S[key][n] = v ? 1 : 0; save(key); });
      g.append(el('div', { class: 'pair' + (n === w ? ' now' : '') }, half(a, ai, an), half(b, bi, bn)));
    }
  });
  return [el('p', { class: 'key' }, el('span', {}, icon(ai), an), el('span', {}, icon(bi), bn)), g];
}
const STEPS = ['idea', 'made', 'shown', 'used'];
function product(i) {
  const p = S.products[i];
  return el('section', { class: 'card prod' }, head(String(i + 1), side('by ' + day(due(i)))),
    field(p.n, 'name of product ' + (i + 1), (v) => { p.n = v; save('products'); }, { placeholder: 'what is it called?', maxlength: 80 }),
    field(p.u, 'link of product ' + (i + 1), (v) => { v = v.trim(); p.u = !v || /^https?:/i.test(v) ? v.replace(/^http:/i, 'https:') : 'https://' + v; save('products'); }, { placeholder: 'link, when it is live', type: 'url', inputmode: 'url', autocapitalize: 'none', maxlength: 300 }),
    el('div', { class: 'steps' }, STEPS.map((s, k) => press(el('button', { type: 'button' }, s), !!p.s[k], (v) => { p.s[k] = v ? 1 : 0; save('products'); }))));
}

// ---- pages
const PAGES = {
  now: ['this week', () => {
    const d = today(), n = Math.round((new Date(2027, d.getMonth(), d.getDate()) - new Date(2027, 0, 1)) / 86400000) + 1, w = week(), m = d.getMonth();
    const early = new Date() < new Date(2027, 0, 1);
    const flag = (k, t) => check(t, S[k][w], (v) => { S[k][w] = v ? 1 : 0; save(k); });
    const bar = el('i'); bar.style.width = (early ? 0 : n / 3.65) + '%';
    const next = Math.max(0, Array.from({ length: 26 }, (_, i) => i).findIndex((i) => due(i) >= new Date(2027, m, d.getDate())));
    return [card(head('$10M and healthy', side(early ? 'starts tomorrow' : `day ${n} of 365`)), el('div', { class: 'bar' }, bar)),
      card(head(`${MONTHS[m]}, week ${w % 4 + 1}`), flag('moved', 'moved 3 times'), flag('video', 'video is up'), flag('letter', 'letter is sent'), flag('slept', 'slept well')),
      product(next),
      card(head('one good thing this month'), field(S.months[m], 'one good thing in ' + MONTHS[m], (v) => { S.months[m] = v; save('months'); }, { placeholder: 'write it here', maxlength: 200, class: 'full' }))];
  }],
  money: ['money', () => [listCard('the ladder', S.ladder, 'ladder', 'ladder'),
    card(head('money made so far', side('only you see this')), field(S.cash, 'money made so far', (v) => { S.cash = v; save('cash'); }, { placeholder: '$0', maxlength: 40, class: 'full' })),
    ...S.biz.map((b, i) => listCard(b.n, b.items, 'biz', 'biz' + i))]],
  products: ['26 products', () => [el('p', { class: 'soft' }, 'one every two weeks. small is fine.'), ...S.products.map((_, i) => product(i))]],
  content: ['content', () => [card(head('one video, one letter a week'), ...yearGrid('video', 'play', 'video is up', 'letter', 'mail', 'letter is sent')),
    card(head('people who follow along'), ...S.follow.map((f) => { const next = f.g.find((g) => f.c < g); const p = el('span', { class: 'soft' }, next ? 'next: ' + next.toLocaleString('en') : 'all done'); return el('div', { class: 'follow' }, el('b', {}, f.n), p, field(f.c || '', f.n + ' followers', (v) => { f.c = parseInt(v.replace(/\D/g, ''), 10) || 0; const x = f.g.find((g) => f.c < g); p.textContent = x ? 'next: ' + x.toLocaleString('en') : 'all done'; save('follow'); }, { placeholder: '0', inputmode: 'numeric', maxlength: 11 })); })),
    listCard('brand deals', S.deals, 'deals', 'deals')]],
  life: ['health and life', () => [card(head('each week'), ...yearGrid('moved', 'move', 'moved 3 times', 'slept', 'moon', 'slept well')),
    listCard("things i'll remember", S.life, 'life', 'life'),
    card(head('one good thing each month'), ...MONTHS.map((m, i) => el('div', { class: 'month' }, el('span', {}, m), field(S.months[i], 'one good thing in ' + m, (v) => { S.months[i] = v; save('months'); }, { placeholder: ' ', maxlength: 200 }))))]],
  settings: ['settings', () => {
    const names = { money: 'the money ladder', business: 'steps for each business', products: '26 products', content: 'videos, letters and followers', health: 'moving and sleep', life: "things i'll remember", months: 'one good thing each month' };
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
function go(t) { tab = t; editing = null; draw(); scrollTo(0, 0); }
for (const t of ['now', 'money', 'products', 'content', 'life']) $('#tabs').append(el('button', { type: 'button', 'data-tab': t, onclick: () => go(t) }, icon(t), t === 'now' ? 'this week' : t));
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
    S = fresh; store.set('token', token); store.set('state', S); f.reset(); tab = 'now'; gate();
  } catch (x) { token = null; m.textContent = x.status === 401 ? "that username or password isn't right." : x.status === 429 ? 'too many tries. wait a little and try again.' : "couldn't connect. check your internet and try again."; }
  b.disabled = false;
});
addEventListener('online', () => sync(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (dirty.size) sync(); } else sync(true); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
navigator.storage?.persist?.().catch(() => {});
gate();
