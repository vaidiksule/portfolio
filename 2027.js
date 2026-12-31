// draws vaidik's 2027 from the small worker his app saves to. it only sends what he chose to show.
(async () => {
  const box = document.getElementById('y27');
  const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  const STEPS = ['idea', 'made', 'shown', 'used'];
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.flat().filter((k) => k != null)); return e; };
  const n = (a) => a.reduce((x, y) => x + (y ? 1 : 0), 0);
  const due = (i) => { const d = new Date(2027, 0, 14 + i * 14); return d.getDate() + ' ' + MONTHS[d.getMonth()]; };
  const section = (title, side, ...kids) => el('section', '', el('div', 'head', el('h2', '', title), side ? el('span', '', side) : null), ...kids);
  const ticks = (items) => el('ul', 'ticks', items.map((x) => { const li = el('li', x.d ? 'done' : '', x.t); if (x.d) li.append(el('span', 'sr', ' (done)')); return li; }));
  const grid = (a) => { const g = el('div', 'weeks'); g.setAttribute('aria-hidden', 'true'); MONTHS.forEach((m, i) => g.append(el('div', '', el('span', '', m), ...[0, 1, 2, 3].map((k) => el('i', a[i * 4 + k] ? 'on' : ''))))); return g; };
  let d;
  try { const r = await fetch('https://vaidik-goals.vaidiksule.workers.dev/public'); if (!r.ok) throw 0; d = await r.json(); } catch { box.replaceChildren(el('p', 'wait', "couldn't load my list right now. try again in a minute.")); return; }

  const out = [], big = (v, t) => el('div', 'card', el('b', '', v), el('span', '', t)), stats = [];
  if (d.products) stats.push(big(n(d.products.map((p) => p.s[1])) + ' of 26', 'products made'));
  if (d.video) stats.push(big(n(d.video) + ' of 48', 'videos up'));
  if (d.letter) stats.push(big(n(d.letter) + ' of 48', 'letters sent'));
  if (d.moved) stats.push(big(n(d.moved) + ' of 48', 'weeks i moved 3 times'));
  if (stats.length) out.push(el('div', 'stats', stats));
  out.push(section('my rules', '', el('ul', 'ticks plain', d.rules.map((r) => el('li', '', r)))));
  if (d.ladder) out.push(section('the money ladder', n(d.ladder.map((x) => x.d)) + ' of ' + d.ladder.length, el('ol', 'ladder', d.ladder.map((x) => el('li', x.d ? 'done' : '', x.t)))));
  if (d.products) out.push(section('26 products', 'one every two weeks', el('div', 'prods', d.products.map((p, i) => {
    const name = p.u && /^https:\/\//.test(p.u) && p.n ? Object.assign(el('a', 'u', p.n), { href: p.u, target: '_blank', rel: 'noopener' }) : p.n || 'coming by ' + due(i);
    return el('div', 'card' + (p.n ? '' : ' empty'), el('span', 'no', String(i + 1)), el('h3', '', name), p.n || n(p.s) ? el('p', 'steps', STEPS.map((s, k) => el('span', p.s[k] ? 'on' : '', s))) : null);
  }))));
  if (d.video) out.push(section('a video and a letter every week', '4 weeks off', el('div', 'two', el('div', 'card', el('h3', '', 'videos'), grid(d.video)), el('div', 'card', el('h3', '', 'letters'), grid(d.letter)))));
  const follow = (d.follow || []).filter((f) => f.c > 0);
  if (follow.length) out.push(section('people who follow along', '', el('ul', 'rows', follow.map((f) => { const next = f.g.find((g) => f.c < g) || f.g[f.g.length - 1]; return el('li', 'fol', el('b', '', f.n), el('span', '', f.c.toLocaleString('en') + ' of ' + next.toLocaleString('en'))); }))));
  const deals = (d.deals || []).filter((x) => x.t);
  if (deals.length) out.push(section('brand deals', '', ticks(deals)));
  if (d.moved) out.push(section('health', '', el('div', 'two', el('div', 'card', el('h3', '', 'moved 3 times'), grid(d.moved)), el('div', 'card', el('h3', '', 'slept well'), grid(d.slept)))));
  if (d.life) out.push(section("things i'll remember", '', ticks(d.life.filter((x) => x.t))));
  if (d.biz) out.push(section('businesses', '', el('div', 'two', d.biz.map((b) => el('div', 'card', el('h3', '', b.n), ticks(b.items.filter((x) => x.t)))))));
  const good = (d.months || []).map((t, i) => [t, MONTHS[i]]).filter(([t]) => t);
  if (good.length) out.push(section('one good thing each month', '', el('ul', 'rows', good.map(([t, m]) => el('li', 'good', el('span', '', m), t)))));
  if (d.at) out.push(el('p', 'wait', 'last updated ' + new Date(d.at).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' }).toLowerCase() + '.'));
  box.replaceChildren(...out);
})();
