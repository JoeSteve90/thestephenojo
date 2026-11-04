document.getElementById('year').textContent = new Date().getFullYear();

const themeToggle = document.getElementById('themeToggle');

if (themeToggle) {
  themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('theme', next);
    } catch (e) {}
  });
}

const revealEls = document.querySelectorAll('.reveal');

document.querySelectorAll('.skill-chips').forEach((group) => {
  group.querySelectorAll('.skill-chip').forEach((chip, i) => chip.style.setProperty('--i', Math.min(i, 8)));
});

// The process loop is decorative: run it only while it is on screen.
const flow = document.querySelector('.flow-diagram');
if (flow && 'IntersectionObserver' in window) {
  new IntersectionObserver((entries) => {
    entries.forEach((entry) => flow.classList.toggle('is-playing', entry.isIntersecting));
  }).observe(flow);
} else if (flow) {
  flow.classList.add('is-playing');
}

if ('IntersectionObserver' in window && revealEls.length) {
  const observer = new IntersectionObserver(
    (entries) => {
      // Elements that arrive together (a row of cards) cascade, capped so nothing waits long.
      const arriving = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
      arriving.forEach((entry, i) => {
        entry.target.style.setProperty('--reveal-delay', Math.min(i, 5) * 70 + 'ms');
        entry.target.classList.add('in-view');
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
  );

  revealEls.forEach((el) => observer.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add('in-view'));
}

document.querySelectorAll('.work-media').forEach((media) => {
  const slides = media.querySelectorAll('img, .photo-placeholder');
  const dots = media.querySelectorAll('.work-media-dot');
  let index = 0;

  function show(i) {
    index = (i + slides.length) % slides.length;
    slides.forEach((slide, idx) => slide.classList.toggle('is-active', idx === index));
    dots.forEach((dot, idx) => dot.classList.toggle('is-active', idx === index));
  }

  const prevBtn = media.querySelector('.work-media-prev');
  const nextBtn = media.querySelector('.work-media-next');
  if (prevBtn) prevBtn.addEventListener('click', () => show(index - 1));
  if (nextBtn) nextBtn.addEventListener('click', () => show(index + 1));
  dots.forEach((dot, idx) => dot.addEventListener('click', () => show(idx)));

  show(0);
});

document.querySelectorAll('[data-open-modal]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const modal = document.getElementById(btn.dataset.openModal);
    if (modal && typeof modal.showModal === 'function') modal.showModal();
  });
});

document.querySelectorAll('[data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const dialog = btn.closest('dialog');
    if (dialog) dialog.close();
  });
});

const contactForm = document.getElementById('contact-form');
const CONTACT_API_URL = 'https://thestephenojo-contact-2.onrender.com/api/contact';

if (contactForm) {
  const statusEl = document.getElementById('form-status');
  const submitBtn = contactForm.querySelector('button[type="submit"]');

  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const message = document.getElementById('message').value.trim();

    submitBtn.disabled = true;
    submitBtn.setAttribute('aria-busy', 'true');
    submitBtn.textContent = 'Sending…';
    // The contact server can take a few seconds to wake up; say so instead of looking stuck.
    const slowTimer = setTimeout(() => { submitBtn.textContent = 'Still sending…'; }, 5000);
    const controller = new AbortController();
    const abortTimer = setTimeout(() => controller.abort(), 60000);
    statusEl.textContent = '';
    statusEl.classList.remove('is-error', 'is-success');

    try {
      const res = await fetch(CONTACT_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, message }),
        signal: controller.signal,
      });

      if (!res.ok) throw new Error('Request failed');

      statusEl.textContent = "Message sent — I'll get back to you soon.";
      statusEl.classList.add('is-success');
      contactForm.reset();
    } catch (err) {
      statusEl.textContent = 'Your message didn’t send. Please try again, or email officialstephenojo@gmail.com.';
      statusEl.classList.add('is-error');
    } finally {
      clearTimeout(slowTimer);
      clearTimeout(abortTimer);
      submitBtn.removeAttribute('aria-busy');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send message';
    }
  });
}