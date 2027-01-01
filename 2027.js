// draws vaidik's 2027 from the small worker his app saves to. it only sends what he chose to show.
(async () => {
  const box = document.getElementById('y27');
  const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  const STEPS = ['idea', 'made', 'shown', 'used'];
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.flat().filter((k) => k != null)); return e; };
  const hide = (e) => { e.setAttribute('aria-hidden', 'true'); return e; };
  const n = (a) => a.reduce((x, y) => x + (y ? 1 : 0), 0);
  const t = new Date(), now = t.getFullYear() === 2027 ? Math.min(51, Math.max(0, Math.floor(Math.round((new Date(2027, t.getMonth(), t.getDate()) - new Date(2027, 0, 4)) / 86400000) / 7))) : -1;
  const card = (title, side, ...kids) => el('section', 'card', el('div', 'head', el('h2', '', title), side ? el('span', '', side) : null), ...kids);
  const count = (items) => n(items.map((x) => x.d)) + ' of ' + items.length;
  const todo = (items) => el('ul', 'todo', items.map((x) => el('li', x.d ? 'done' : '', x.t, x.d ? el('span', 'sr', ' (done)') : null)));
  const stat = (a, word) => el('div', 'card', el('p', '', el('b', '', String(n(a))), ' of 52'), el('span', 't', word),
    hide(el('div', 'mat', ['jan', 'apr', 'jul', 'oct'].map((m, i) => [el('span', '', m), Array.from({ length: 13 }, (_, k) => i * 13 + k).map((w) => el('i', (a[w] ? 'on' : '') + (w === now ? ' now' : '')))]).flat(2))));

  let d;
  try { const r = await fetch('https://vaidik-goals.vaidiksule.workers.dev/public'); if (!r.ok) throw 0; d = await r.json(); } catch { box.replaceChildren(el('p', 'wait', "couldn't load my list right now. try again in a minute.")); return; }

  document.getElementById('rules').replaceChildren(...d.rules.map((r) => el('li', '', hide(el('b', '', (r.match(/\d+/) || ['•'])[0])), el('span', '', r))));
  const out = [];
  if (d.ladder) {
    const next = d.ladder.findIndex((x) => !x.d);
    out.push(card('the money ladder', count(d.ladder), el('ol', 'lad', d.ladder.map((x, i) => el('li', x.d ? 'on' : i === next ? 'next' : '', el('i'), el('span', '', x.t, x.d ? el('span', 'sr', ' (done)') : null))))));
  }
  const stats = [];
  if (d.video) stats.push(stat(d.video, 'videos up'), stat(d.letter, 'letters sent'));
  if (d.moved) stats.push(stat(d.moved, 'weeks i moved 3 times'), stat(d.slept, 'weeks i slept well'));
  if (stats.length) out.push(el('div', 'stats', stats));

  const split = [];
  if (d.products) { const c = card('12 products', n(d.products.map((p) => p.s[1])) + ' made', el('div', 'tiles', d.products.slice(0, 12).map((p, i) => {
    const named = p.n && p.u && /^https:\/\//.test(p.u), name = named ? Object.assign(el('a', '', p.n), { href: p.u, target: '_blank', rel: 'noopener' }) : p.n || 'product ' + (i + 1);
    const done = STEPS.filter((_, k) => p.s[k]), b = el('b', '', name); if (p.n) b.title = p.n;
    return el('div', 'tile' + (p.n ? '' : ' empty'), el('small', '', MONTHS[i]), b, hide(el('div', 'bars', STEPS.map((_, k) => el('i', p.s[k] ? 'on' : '')))), done.length ? el('span', 'sr', done.join(', ')) : null);
  })), el('p', 'key', 'the bars: idea, made, shown, used')); c.classList.add('products27'); split.push(c); }
  const life = (d.life || []).filter((x) => x.t);
  if (life.length) { const c = card("things i'll remember", count(life), todo(life)); c.classList.add('goals27'); split.push(c); }
  if (split.length) out.push(el('div', 'split', split));

  // from his daily tracker. each one shows only when he switched it on
  const when = (k) => +k.slice(8) + ' ' + MONTHS[+k.slice(5, 7) - 1], daily = [];
  const chart = (v) => { const top = Math.max(1, ...v.map((x) => x[1])); return hide(el('div', 'daychart', v.map(([l, q, t]) => { const b = el('i'); b.style.height = Math.max(3, (q / top) * 84) + 'px'; return el('div', '', el('em', '', t), b, el('small', '', l)); }))); };
  if (d.exercise?.length) {
    const all = {}; d.exercise.forEach((x) => x.x.forEach((y) => { (all[y.n] ||= []).push([String(+x.d.slice(8)), y.q, String(y.q)]); }));
    const [name, hist] = Object.entries(all).sort((a, b) => b[1].length - a[1].length)[0];
    daily.push(card('exercise', d.exercise.length + (d.exercise.length === 1 ? ' workout' : ' workouts'), hist.length > 1 ? el('p', 't', name) : null, hist.length > 1 ? chart(hist.slice(-10)) : null, el('ul', 'pairs notes days', d.exercise.slice(-4).reverse().map((x) => el('li', '', el('span', '', when(x.d)), el('div', '', x.x.map((y) => y.q + ' ' + y.n).join(', ')))))));
  }
  if (d.sleep?.length) daily.push(card('sleep', 'average ' + (d.sleep.reduce((a, x) => a + x.m, 0) / d.sleep.length / 60).toFixed(1) + ' hours', chart(d.sleep.slice(-10).map((x) => [String(+x.d.slice(8)), x.m, (x.m / 60).toFixed(1)]))));
  if (d.food?.length) daily.push(card('food', 'calories a day', chart(d.food.slice(-7).map((x) => [String(+x.d.slice(8)), x.k, x.k.toLocaleString('en')])), el('p', 't', 'protein: about ' + Math.round(d.food.reduce((a, x) => a + x.p, 0) / d.food.length) + ' g a day')));
  if (daily.length) out.push(el('div', 'extras', daily));
  if (d.memories?.length) out.push(card('memories', '', el('div', 'mem27', d.memories.slice().reverse().flatMap((x) => (x.ph.length ? x.ph : ['']).map((id, i) => {
    const img = id && Object.assign(document.createElement('img'), { src: 'https://vaidik-goals.vaidiksule.workers.dev/photo/' + id, alt: x.t || 'a photo from ' + when(x.d), loading: 'lazy' });
    return el('figure', '', img || el('div', 'word', x.t), el('figcaption', '', el('span', '', when(x.d)), i ? null : ' ' + x.t));
  })))));

  const more = [], follow = (d.follow || []).filter((f) => f.c > 0), deals = (d.deals || []).filter((x) => x.t);
  if (follow.length) more.push(card('people who follow along', '', el('ul', 'pairs', follow.map((f) => el('li', '', f.n, el('span', '', f.c.toLocaleString('en') + ' of ' + (f.g.find((g) => f.c < g) || f.g[f.g.length - 1]).toLocaleString('en')))))));
  if (deals.length) more.push(card('brand deals', count(deals), todo(deals)));
  for (const b of d.biz || []) { const items = b.items.filter((x) => x.t); if (items.length) more.push(card(b.n, count(items), todo(items))); }
  const good = (d.months || []).map((x, i) => [x, MONTHS[i]]).filter(([x]) => x);
  if (good.length) more.push(card('one good thing each month', '', el('ul', 'pairs notes', good.map(([x, m]) => el('li', '', el('span', '', m), x)))));
  if (more.length) out.push(el('div', 'extras', more));
  if (d.at) out.push(el('p', 'wait', 'last updated ' + new Date(d.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).toLowerCase() + '.'));
  box.replaceChildren(...out);
})();
