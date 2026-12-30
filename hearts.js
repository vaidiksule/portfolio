// anonymous hearts on the letters. the total lives in a small cloudflare worker;
// this browser only remembers that it already tapped.
const HEARTS_URL = 'https://vaidik-hearts.vaidiksule.workers.dev';
const SHOW_FROM = 3; // hide the number until a letter has this many

// newsletter page: "12 people loved this" next to the date
(() => {
  const spots = document.querySelectorAll('.loved-by[data-letter]');
  if (!spots.length) return;
  fetch(HEARTS_URL).then((r) => r.json()).then((rows) => {
    const by = Object.fromEntries(rows.map((r) => [r.letter, r.hearts]));
    spots.forEach((el) => {
      const n = by[el.dataset.letter] || 0;
      if (n < SHOW_FROM) return;
      el.querySelector('i').textContent = n.toLocaleString('en') + (n === 1 ? ' person' : ' people') + ' loved this';
      el.hidden = false;
    });
  }).catch(() => {});
})();

// letter page: the button
(() => {
  const box = document.querySelector('.like');
  if (!box) return;
  const letter = box.dataset.letter;
  const btn = box.querySelector('button');
  const word = box.querySelector('.word');
  const note = box.querySelector('.note');
  const numbers = document.querySelectorAll('[data-hearts]');
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } },
  };
  let visitor = store.get('visitor');
  if (!visitor) { visitor = crypto.randomUUID(); store.set('visitor', visitor); }

  const show = (n) => numbers.forEach((el) => {
    el.querySelector('i').textContent = n;
    el.hidden = !(n >= SHOW_FROM);
  });
  const loved = (on) => {
    box.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', on);
    word.textContent = on ? 'loved it' : 'love this';
    note.querySelector('.before').hidden = on;
    note.querySelector('.after').hidden = !on;
    note.querySelector('.error').hidden = true;
  };

  if (store.get('loved:' + letter)) loved(true);
  fetch(HEARTS_URL + '?letter=' + letter).then((r) => r.json()).then((d) => show(d.hearts)).catch(() => {});

  btn.addEventListener('click', async () => {
    if (box.classList.contains('on')) return;
    loved(true);
    try {
      const r = await fetch(HEARTS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ letter, visitor }),
      });
      if (!r.ok) throw new Error(r.status);
      store.set('loved:' + letter, '1');
      show((await r.json()).hearts);
    } catch {
      loved(false);
      note.querySelector('.before').hidden = true;
      note.querySelector('.error').hidden = false;
    }
  });
})();
