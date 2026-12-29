// address of the newsletter backend (cloudflare worker).
const SIGNUP_URL = 'https://vaidik-newsletter.vaidiksule.workers.dev';

document.querySelectorAll('.signup').forEach((form) => {
  const msg = form.querySelector('.msg');
  const btn = form.querySelector('button');
  const fail = (t) => { msg.textContent = t; form.classList.add('bad'); btn.disabled = false; btn.textContent = 'subscribe'; };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.textContent = '';
    form.classList.remove('bad');
    if (!form.email.value.trim() || !form.email.checkValidity()) return fail('that email looks off. check it?');
    if (!SIGNUP_URL) return fail('signups open soon.');
    btn.disabled = true;
    btn.textContent = 'adding...';
    try {
      const r = await fetch(SIGNUP_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.email.value, website: form.website.value }),
      });
      if (r.status === 400) return fail('that email looks off. check it?');
      if (!r.ok) return fail("that didn't work. try again in a minute.");
      const done = document.createElement('p');
      done.className = 'joined';
      done.setAttribute('role', 'status');
      done.innerHTML = '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#111"/><path d="M5 9.300l2.700 2.700L13 6.500" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/></svg><span><b>you\'re subscribed.</b> check your inbox and reply "hi"</span>';
      form.replaceWith(done);
    } catch {
      fail("that didn't work. try again in a minute.");
    }
  });
});
