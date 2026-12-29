const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

/* ---------- Theme ---------- */
// One switch in the header, one in the phone bar: they stay in step
const themeToggles = document.querySelectorAll('.theme-toggle');
const themeColor = document.querySelector('meta[name="theme-color"]');

function syncTheme() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  themeToggles.forEach((btn) => btn.setAttribute('aria-pressed', String(isDark)));
  if (themeColor) themeColor.content = isDark ? '#0B1424' : '#EEF3F7'; // browser bar on phones
}

syncTheme();
themeToggles.forEach((btn) => btn.addEventListener('click', () => {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  syncTheme();
  try { localStorage.setItem('theme', next); } catch (e) {}
}));

/* ---------- Current section in nav ---------- */
const navLinks = Array.from(document.querySelectorAll('.nav-links a[href^="#"], .bottom-nav a[href^="#"]'));

// The raspberry dot sits under the section you are in
const navBar = document.querySelector('.nav');
const navDot = document.createElement('span');
navDot.className = 'nav-dot';
if (navBar) navBar.append(navDot);
function moveNavDot() {
  const a = document.querySelector('.nav-links a[aria-current]');
  if (!a || !a.offsetParent) { navDot.style.opacity = 0; return; }
  const x = a.getBoundingClientRect().left - navBar.getBoundingClientRect().left + a.offsetWidth / 2 - 4;
  navDot.style.transform = `translateX(${x}px)`;
  navDot.style.opacity = 1;
}
window.addEventListener('resize', moveNavDot);
if (document.fonts) document.fonts.ready.then(moveNavDot);

const sectionIds = [...new Set(navLinks.map((a) => a.getAttribute('href').slice(1)))];
const sections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);

if ('IntersectionObserver' in window && sections.length) {
  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = entry.target.id;
        navLinks.forEach((a) => {
          if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'location');
          else a.removeAttribute('aria-current');
        });
        moveNavDot();
      });
    },
    { rootMargin: '-40% 0px -55% 0px' }
  );
  const heroTop = document.getElementById('top');
  if (heroTop) spy.observe(heroTop); // clears the dot while the hero is on screen
  sections.forEach((s) => spy.observe(s));
}

/* ---------- Screenshot viewers ---------- */
document.querySelectorAll('.media').forEach((media) => {
  const slides = media.querySelectorAll('.media-frame img');
  const count = media.querySelector('.media-count');
  const frame = media.querySelector('.media-frame');
  let index = 0;

  function show(i) {
    index = (i + slides.length) % slides.length;
    slides.forEach((slide, idx) => slide.classList.toggle('is-active', idx === index));
    if (count) count.textContent = `${index + 1} of ${slides.length}`;
    if (frame) frame.scrollTop = 0;
  }

  media.querySelectorAll('[data-media]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const step = btn.dataset.media === 'next' ? 1 : -1;
      media.dataset.dir = step; // tells the CSS which side the next screenshot enters from
      show(index + step);
    });
  });

  if (slides.length < 2) {
    const controls = media.querySelector('.media-controls');
    if (controls) controls.hidden = true;
  }
});

/* ---------- Case-study dialogs ----------
   Each dialog has a shareable address: #outbound opens #modal-outbound,
   #ai-edge opens #modal-ai-edge, and so on. */
const CASE_PREFIX = 'modal-';
let hashBeforeCase = '';

function caseSlug(dialog) { return dialog.id.slice(CASE_PREFIX.length); }

function setHash(hash) {
  const url = location.pathname + location.search + (hash ? '#' + hash : '');
  history.replaceState(null, '', url);
}

function openCase(dialog) {
  if (!dialog || typeof dialog.showModal !== 'function' || dialog.open) return;
  const current = location.hash.slice(1);
  if (current !== caseSlug(dialog)) hashBeforeCase = current;
  dialog.showModal();
  setHash(caseSlug(dialog));
}

function openCaseFromHash() {
  const slug = location.hash.slice(1);
  if (!slug) return;
  const dialog = document.getElementById(CASE_PREFIX + slug);
  if (!dialog || !dialog.classList.contains('case-modal')) return;
  // Put the matching card behind the dialog so closing lands somewhere sensible
  const card = document.querySelector(`[data-open-modal="${dialog.id}"]`);
  if (card) card.closest('.case')?.scrollIntoView({ block: 'center' });
  hashBeforeCase = 'work';
  openCase(dialog);
}

document.querySelectorAll('[data-open-modal]').forEach((btn) => {
  btn.addEventListener('click', () => openCase(document.getElementById(btn.dataset.openModal)));
});

document.querySelectorAll('[data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const dialog = btn.closest('dialog');
    if (dialog) dialog.close();
  });
});

document.querySelectorAll('dialog.case-modal').forEach((dialog) => {
  // Clicking the dimmed backdrop closes the dialog
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });

  dialog.addEventListener('close', () => {
    // Pause the walkthrough video and restore the address the visitor came from
    dialog.querySelectorAll('video').forEach((v) => v.pause());
    if (location.hash.slice(1) === caseSlug(dialog)) setHash(hashBeforeCase);
  });

  // "Copy link" button in the dialog's top bar
  const bar = dialog.querySelector('.case-modal-bar');
  const close = bar && bar.querySelector('.case-modal-close');
  if (bar && close && navigator.clipboard) {
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'case-modal-copy';
    copy.textContent = 'Copy link';
    copy.addEventListener('click', async () => {
      const link = `${location.origin}${location.pathname}#${caseSlug(dialog)}`;
      try {
        await navigator.clipboard.writeText(link);
        copy.textContent = 'Link copied';
      } catch (e) {
        copy.textContent = 'Couldn’t copy';
      }
      setTimeout(() => { copy.textContent = 'Copy link'; }, 2000);
    });
    const actions = document.createElement('div');
    actions.className = 'case-modal-actions';
    close.replaceWith(actions);
    actions.append(copy, close);
  }
});

openCaseFromHash();
window.addEventListener('hashchange', openCaseFromHash);

/* ---------- Contact form ---------- */
const contactForm = document.getElementById('contact-form');
const CONTACT_API_URL = 'https://thestephenojo-contact-2.onrender.com/api/contact';

if (contactForm) {
  const statusEl = document.getElementById('form-status');
  const submitBtn = contactForm.querySelector('button[type="submit"]');
  const fields = {
    name: {
      el: document.getElementById('name'),
      check: (v) => (v ? '' : 'Add your name so I know who I’m replying to.'),
    },
    email: {
      el: document.getElementById('email'),
      check: (v) => {
        if (!v) return 'Add an email address so I can reply.';
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'That email looks incomplete. It should look like name@company.com.';
      },
    },
    message: {
      el: document.getElementById('message'),
      check: (v) => (v ? '' : 'Tell me a little about what you want to automate.'),
    },
  };

  function validate(key) {
    const f = fields[key];
    const msg = f.check(f.el.value.trim());
    const errEl = document.getElementById(`${key}-error`);
    errEl.textContent = msg;
    f.el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  }

  Object.keys(fields).forEach((key) => {
    const el = fields[key].el;
    el.addEventListener('blur', () => { if (el.value.trim() || el.dataset.touched) validate(key); el.dataset.touched = '1'; });
    el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') validate(key); });
  });

  // The form's server can sleep when idle and take up to a minute to start.
  // Wake it as soon as someone starts filling the form in, so it's ready by the time they press Send.
  let woken = false;
  contactForm.addEventListener('focusin', () => {
    if (woken) return;
    woken = true;
    fetch(new URL('/', CONTACT_API_URL), { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
  });

  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submitBtn.disabled) return;

    const results = Object.keys(fields).map(validate);
    if (results.includes(false)) {
      const firstBad = Object.keys(fields).find((k) => fields[k].el.getAttribute('aria-invalid') === 'true');
      fields[firstBad].el.focus();
      return;
    }

    const label = submitBtn.textContent;
    submitBtn.style.width = `${submitBtn.offsetWidth}px`;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';
    statusEl.textContent = '';
    statusEl.classList.remove('is-error');

    const controller = new AbortController();
    const slowTimer = setTimeout(() => {
      statusEl.textContent = 'Still sending. The server can take up to a minute to wake up, so please keep this page open.';
    }, 8000);
    const giveUpTimer = setTimeout(() => controller.abort(), 70000);

    try {
      const res = await fetch(CONTACT_API_URL, {
        signal: controller.signal,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: fields.name.el.value.trim(),
          email: fields.email.el.value.trim(),
          message: fields.message.el.value.trim(),
        }),
      });
      if (!res.ok) throw new Error('Request failed');

      statusEl.textContent = 'Message sent. I’ll get back to you soon.';
      contactForm.reset();
      Object.values(fields).forEach((f) => { f.el.removeAttribute('aria-invalid'); delete f.el.dataset.touched; });
    } catch (err) {
      statusEl.textContent = err.name === 'AbortError'
        ? 'The server didn’t answer in time, so your message wasn’t sent. What you wrote is still here. Try again, or email officialstephenojo@gmail.com.'
        : 'Your message didn’t send, and what you wrote is still here. Try again, or email officialstephenojo@gmail.com.';
      statusEl.classList.add('is-error');
    } finally {
      clearTimeout(slowTimer);
      clearTimeout(giveUpTimer);
      submitBtn.disabled = false;
      submitBtn.textContent = label;
      submitBtn.style.width = '';
    }
  });
}
