/* Homepage motion. Everything here is an enhancement: without this file,
   or with reduced motion switched on, the page shows its finished state. */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const motion = document.documentElement.classList.contains('motion') && 'IntersectionObserver' in window;
  if (!motion) document.documentElement.classList.remove('motion');

  /* ---------- Calendar cells in the hero drawing ---------- */
  const cellsWrap = $('#cells');
  const cells = [];
  if (cellsWrap) {
    for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) {
      const el = document.createElementNS(NS, 'rect');
      Object.entries({ x: 1102 + c * 28, y: 144 + r * 24, width: 22, height: 18, rx: 3, class: 'cell' })
        .forEach(([k, v]) => el.setAttribute(k, v));
      cellsWrap.append(el);
      cells.push(el);
    }
  }
  const book = () => {
    let free = cells.filter((c) => !c.classList.contains('is-booked'));
    if (!free.length) { cells.forEach((c) => c.classList.remove('is-booked')); free = cells; }
    free[Math.floor(Math.random() * free.length)].classList.add('is-booked');
  };

  if (!motion) { [1, 6, 11, 14].forEach((i) => cells[i] && cells[i].classList.add('is-booked')); return; }

  /* ---------- Name intro ---------- */
  const root = document.documentElement;
  let heroReady = Promise.resolve();
  if (root.classList.contains('intro')) heroReady = new Promise((ready) => {
    clearTimeout(window.introFailsafe);
    const name = $('#intro .intro-name'), bg = $('#intro .intro-bg'), logo = $('.logo');
    const inputs = ['pointerdown', 'wheel', 'touchmove', 'keydown'];
    let left = false;
    function leave() {
      if (left) return;
      left = true;
      inputs.forEach((t) => removeEventListener(t, leave));
      root.classList.add('intro-leaving');
      ready();
      // Shrink the name until it sits exactly on the logo
      const a = name.getBoundingClientRect(), b = logo.getBoundingClientRect(), k = b.width / a.width;
      const x = b.left - a.left, y = b.top + b.height / 2 - (a.top + a.height * k / 2);
      const timing = { duration: 800, easing: 'cubic-bezier(0.6, 0, 0.1, 1)', fill: 'forwards' };
      bg.animate({ clipPath: ['inset(0 0 0 0)', 'inset(0 0 100% 0)'] }, timing);
      name.animate({ transform: ['none', `translate(${x}px, ${y}px) scale(${k})`] }, timing).onfinish = () => {
        root.classList.remove('intro', 'intro-play', 'intro-leaving');
      };
    }
    // Anyone who clicks, scrolls or types goes straight to the page
    inputs.forEach((t) => addEventListener(t, leave, { passive: true }));
    const font = document.fonts ? document.fonts.load('800 1em Overpass', 'Òó').catch(() => {}) : null;
    Promise.race([font, new Promise((r) => setTimeout(r, 800))]).then(() => {
      root.classList.add('intro-play');
      setTimeout(leave, 1900);
    });
  });

  /* ---------- Reveals ---------- */
  const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    const box = e.target.classList.contains('wipe-box') ? e.target.firstElementChild : e.target;
    box.classList.add('is-in');
    const fig = $('[data-count]', box);
    if (fig) countUp(fig);
  }), { threshold: 0.3 });

  $$('[data-inview]').forEach((el) => seen.observe(el));
  // The frame is clipped, so its unclipped parent is what gets watched
  $$('.case-media .media-frame, .about-photo').forEach((el) => {
    el.classList.add('wipe');
    const box = document.createElement('div');
    box.className = 'wipe-box';
    el.replaceWith(box);
    box.append(el);
    seen.observe(box);
  });

  function countUp(el) {
    const end = Number(el.dataset.count), suffix = el.dataset.suffix || '', t0 = performance.now(), ms = 1100;
    (function tick(now) {
      const p = Math.min(1, Math.max(0, (now - t0) / ms));
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }

  /* ---------- Scroll-linked: case stack, process route, review ---------- */
  const cases = $$('.case');
  const stacked = matchMedia('(min-width: 1000px) and (min-height: 700px)');
  const route = $('#route');
  const steps = $$('.process-step');
  const quote = $('#inkquote blockquote p');
  let words = [];
  if (quote) {
    const text = quote.textContent;
    quote.textContent = '';
    words = text.split(/(\s+)/).map((t) => {
      if (!t.trim()) { quote.append(t); return null; }
      const s = document.createElement('span');
      s.className = 'w';
      s.textContent = t;
      quote.append(s);
      return s;
    }).filter(Boolean);
  }
  const clamp = (n) => Math.min(1, Math.max(0, n));
  let queued = false;
  function onScroll() {
    queued = false;
    const vh = innerHeight;
    cases.forEach((c, i) => {
      const next = cases[i + 1];
      if (!stacked.matches || !next) { c.style.transform = ''; return; }
      const gap = next.getBoundingClientRect().top - 88;
      c.style.transform = `scale(${1 - 0.06 * clamp(1 - gap / c.offsetHeight)})`;
    });
    if (route) {
      const b = route.getBoundingClientRect();
      const wide = innerWidth > 960;
      const p = wide ? clamp((vh * 0.85 - b.top) / (vh * 0.55)) : clamp((vh * 0.6 - b.top) / b.height);
      route.style.setProperty('--p', p.toFixed(4));
      steps.forEach((s, i) => {
        const at = wide ? i / steps.length : (s.offsetTop + 8) / b.height;
        s.classList.toggle('is-on', p > at + 0.005);
      });
    }
    if (words.length) {
      const b = quote.getBoundingClientRect();
      const n = clamp((vh * 0.85 - b.top) / (b.height + vh * 0.25)) * words.length;
      words.forEach((w, i) => w.classList.toggle('is-on', i < n));
    }
  }
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  onScroll();

  /* ---------- Hero: leads travelling through the system ---------- */
  const scene = $('#scene'), svg = scene && $('svg', scene), layer = $('#leads'), log = $('#runlog'), toggle = $('#sceneToggle');
  if (!svg || !log || !toggle) return;
  const small = matchMedia('(max-width: 720px)');
  const rows = $$('#o-board .rows path');
  const spin = $('#o-enrich .spin');
  const SPEED = 165; // drawing units per second
  let turn = 0, count = 0, leads = [], sinceSpawn = 99, last = 0, running = false, onScreen = true, paused = false, camera = 0;

  const path = (d) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); return p; };
  const P = {
    toEnrich: path('M170 190H345'), toGate: path('M345 190H515'), drop: path('M515 190V300'), toFork: path('M515 190H600'),
    email: path('M600 190C650 190 640 95 700 95H790C850 95 840 190 890 190'),
    linkedin: path('M600 190H890'),
    phone: path('M600 190C650 190 640 285 700 285H790C850 285 840 190 890 190'),
    toReply: path('M890 190H981'), toCal: path('M981 190H1100'),
  };
  // Each sample lead: the signal that found it, and the channel it goes out on ('' = fails the fit check)
  const SAMPLES = [
    ['new sales role posted', 'email', 'email sent'],
    ['new funding announced', 'linkedin', 'LinkedIn message sent'],
    ['opened a new office', '', ''],
    ['new head of sales', 'phone', 'call task created'],
    ['hiring three SDRs', 'email', 'email sent'],
    ['company too small', '', ''],
  ];

  /* The log types one line at a time */
  const queue = [];
  let typing = null;
  log.textContent = '';
  function say(id, text, win) { queue.push({ id, text, win }); if (queue.length > 4) queue.shift(); }
  function type(dt) {
    if (!typing) {
      const next = queue.shift();
      if (!next) return;
      const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span');
      b.textContent = 'Lead ' + next.id;
      if (next.win) li.className = 'is-win';
      li.append(b, s);
      log.append(li);
      while (log.children.length > 8) log.firstElementChild.remove();
      typing = { s, text: next.text, n: 0 };
    }
    typing.n += dt * 60;
    typing.s.textContent = typing.text.slice(0, Math.floor(typing.n));
    if (typing.n >= typing.text.length) { typing.s.textContent = typing.text; typing = null; }
  }

  const flash = (id, cls, ms) => { const el = $(id); el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); };

  function spawn() {
    const [signal, channel, sent] = SAMPLES[count % SAMPLES.length];
    const id = ++count;
    const g = document.createElementNS(NS, 'g');
    [['lead-ring', 14], ['lead-dot', 9]].forEach(([cls, r]) => {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('class', cls); c.setAttribute('r', r); g.append(c);
    });
    layer.append(g);
    const row = rows[id % rows.length];
    row.classList.add('is-hot');
    setTimeout(() => row.classList.remove('is-hot'), 1200);
    say(id, signal);
    const legs = [
      [P.toEnrich, 0.65, () => { turn += 180; spin.style.transform = `rotate(${turn}deg)`; }, () => { g.classList.add('is-rich'); say(id, 'work email found'); }],
      [P.toGate, 0.45, () => { if (channel) flash('#o-gate', 'is-open', 1300); }, () => say(id, channel ? 'fit check passed' : 'not a fit, reason logged')],
    ];
    if (channel) legs.push(
      [P.toFork, 0],
      [P[channel], 0, null, () => say(id, sent)],
      [P.toReply, 0.6, () => flash('#o-reply', 'is-up', 1500), () => say(id, 'replied, follow-ups off')],
      [P.toCal, 0, null, () => { book(); flash('#o-cal', 'hit', 400); say(id, 'call booked', true); }]);
    else legs.push([P.drop, 0.5, () => flash('#o-tray', 'hit', 400)]);
    leads.push({ g, legs, leg: 0, d: 0, wait: 0, channel, id, x: 170 });
  }

  function step(l, dt) {
    if (l.wait > 0) {
      l.wait -= dt;
      if (l.wait > 0) return true;
      const done = l.legs[l.leg][3];
      if (done) done();
      l.leg++; l.d = 0;
    }
    const leg = l.legs[l.leg];
    if (!leg) { l.g.style.opacity = 0; setTimeout(() => l.g.remove(), 260); return false; }
    const len = leg[0].getTotalLength();
    l.d = Math.min(len, l.d + SPEED * dt);
    const pt = leg[0].getPointAtLength(l.d);
    l.x = pt.x;
    l.g.setAttribute('transform', `translate(${pt.x} ${pt.y})`);
    if (l.d >= len) { if (leg[2]) leg[2](); l.wait = leg[1] || 0.001; }
    return true;
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    sinceSpawn += dt;
    if (sinceSpawn > 4.4) { sinceSpawn = 0; spawn(); }
    leads = leads.filter((l) => step(l, dt));
    type(dt);
    follow();
    requestAnimationFrame(frame);
  }

  // On phones the drawing is wider than the screen, so the view follows one lead
  let followed = null;
  function follow() {
    if (!small.matches) { if (camera !== 0) { camera = 0; svg.style.transform = ''; } return; }
    if (!leads.includes(followed)) followed = leads[leads.length - 1] || null;
    const k = 1000 / 1240, want = followed ? followed.x * k - scene.clientWidth / 2 : 0;
    const x = Math.round(Math.max(0, Math.min(1000 - scene.clientWidth, want)));
    if (Math.abs(x - camera) > 2) { camera = x; svg.style.transform = `translateX(${-x}px)`; }
  }

  function update() {
    const should = onScreen && !paused && !document.hidden;
    if (should && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    if (!should) running = false;
  }
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    paused = !paused;
    toggle.textContent = paused ? 'Play animation' : 'Pause animation';
    update();
  });
  document.addEventListener('visibilitychange', update);
  heroReady.then(() => setTimeout(() => {
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; update(); }).observe($('.hero-panel'));
  }, 900)); // let the track finish drawing first
})();
