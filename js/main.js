// Overall Best Citizen NG: interactions and motion (GSAP + ScrollTrigger + SplitText + Lenis).
(function () {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGSAP = typeof gsap !== 'undefined';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- rolling button labels ---------- */
  $$('.btn').forEach((b) => {
    const node = [...b.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
    if (!node) return;
    const t = node.textContent.trim();
    const roll = document.createElement('span');
    roll.className = 'roll';
    roll.innerHTML = `<span data-t="${t.replace(/"/g, '&quot;')}">${t}</span>`;
    b.replaceChild(roll, node);
  });

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  if (!reduce && typeof Lenis !== 'undefined') {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.95 });
    if (hasGSAP) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }
  const scrollToEl = (target, offset = 0) => {
    if (lenis) lenis.scrollTo(target, { offset, duration: 1.4 });
    else target.scrollIntoView({ behavior: 'smooth' });
  };
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const el = $(id);
    if (!el) return;
    e.preventDefault();
    scrollToEl(el, -20);
  }));

  /* ---------- header: solid after the hero, hides on scroll down ---------- */
  const header = $('#site-header');
  const hero = $('.hero, .ph-portrait');
  let lastY = 0;
  function onScroll() {
    const y = window.scrollY;
    const heroEnd = hero ? hero.offsetHeight - 84 : 30;
    /* inner pages: tuck the bar away sooner so it never sits on the page title */
    const hideFrom = hero ? 90 : heroEnd + 300;
    header.classList.toggle('is-solid', y > heroEnd);
    header.classList.toggle('is-hidden', y > hideFrom && y > lastY + 2);
    if (y < lastY - 2) header.classList.remove('is-hidden');
    lastY = y;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- mobile menu ---------- */
  const toggle = $('.menu-toggle');
  const overlay = $('#menu-overlay');
  function setMenu(open) {
    document.documentElement.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      overlay.hidden = false;
      lenis && lenis.stop();
      if (hasGSAP && !reduce) {
        gsap.fromTo(overlay, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .7, ease: 'expo.out' });
        gsap.fromTo($$('a', overlay), { yPercent: 110 }, { yPercent: 0, duration: .8, ease: 'expo.out', stagger: .04, delay: .1 });
      }
    } else {
      lenis && lenis.start();
      if (hasGSAP && !reduce) gsap.to(overlay, { clipPath: 'inset(0 0 100% 0)', duration: .5, ease: 'expo.in', onComplete: () => { overlay.hidden = true; } });
      else overlay.hidden = true;
    }
  }
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setMenu(false); toggle.focus(); } });
  $$('a', overlay).forEach((a) => a.addEventListener('click', () => setMenu(false)));

  /* ---------- sending forms ----------
     Set the address of the form service here when it is ready. While it is empty nothing is sent,
     and every form says so after it is submitted. */
  const FORM_ENDPOINT = '';
  window.OBC_SEND = async (form) => {
    if (!FORM_ENDPOINT) return { preview: true };
    const data = new FormData(form);
    data.append('form', form.dataset.form || 'newsletter');
    const res = await fetch(FORM_ENDPOINT, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('send failed');
    return res.json().catch(() => ({}));
  };

  /* ---------- site search ---------- */
  const end = $('.header-end');
  if (end && window.HTMLDialogElement) {
    const b = document.createElement('button');
    b.className = 'search-btn'; b.type = 'button'; b.setAttribute('aria-label', 'Search the website');
    b.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.6"/><path d="m10.500 10.500 3.300 3.300"/></svg>';
    end.prepend(b);
    let box = null;
    const build = () => {
      box = document.createElement('dialog');
      box.className = 'search'; box.setAttribute('aria-label', 'Search'); box.setAttribute('data-lenis-prevent', '');
      box.innerHTML = '<div class="search-in"><button class="search-close" type="button">Close</button><input type="search" placeholder="What are you looking for?" aria-label="Search the website" autocomplete="off"><p class="search-n" role="status"></p><div class="search-r"></div></div>';
      document.body.append(box);
      const inp = $('input', box), out = $('.search-r', box), note = $('.search-n', box);
      $('.search-close', box).addEventListener('click', () => box.close());
      box.addEventListener('close', () => { lenis && lenis.start(); });
      const run = () => {
        const words = inp.value.toLowerCase().trim().split(/\s+/).filter((w) => w.length > 1);
        out.textContent = '';
        if (!words.length) { note.textContent = ''; return; }
        const hits = (window.OBC_INDEX || []).map((p) => {
          const h = p.h.toLowerCase(), t = p.t.toLowerCase();
          if (!words.every((w) => h.includes(w) || t.includes(w) || p.p.toLowerCase().includes(w))) return null;
          return { p, s: words.reduce((a, w) => a + (h.includes(w) ? 5 : 0) + (t.includes(w) ? 1 : 0), 0) };
        }).filter(Boolean).sort((a, b2) => b2.s - a.s).slice(0, 12);
        note.textContent = hits.length ? hits.length + (hits.length === 1 ? ' result' : ' results') : 'Nothing found. Try another word.';
        hits.forEach(({ p }) => {
          const a = document.createElement('a'), t = document.createElement('b'), s = document.createElement('span');
          a.href = p.u; t.textContent = p.h; 
          const i = Math.max(0, p.t.toLowerCase().indexOf(words[0]) - 50);
          s.textContent = p.p + ': ' + (i ? '…' : '') + p.t.slice(i, i + 150).trim() + (p.t.length > i + 150 ? '…' : '');
          a.append(t, s); a.addEventListener('click', () => box.close()); out.append(a);
        });
      };
      inp.addEventListener('input', run);
      const sc = document.createElement('script'); sc.src = 'js/search-index.js'; sc.onload = run; document.head.append(sc);
    };
    b.addEventListener('click', () => {
      if (!box) build();
      lenis && lenis.stop();
      box.showModal(); $('input', box).focus();
      if (hasGSAP && !reduce) gsap.fromTo(box, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .7, ease: 'expo.out', clearProps: 'clipPath' });
    });
  }

  /* ---------- newsletter ---------- */
  $$('.news-form').forEach((form) => {
    const msg = $('.form-msg', form);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.value.trim())) { msg.textContent = 'Please enter a valid email address.'; form.email.focus(); return; }
      if (!form.consent.checked) { msg.textContent = 'Please tick the box to agree to receive emails.'; return; }
      const send = window.OBC_SEND;
      send(form).then((r) => {
        msg.textContent = r.preview ? 'Thank you. This is a preview: the form is not connected yet, so nothing was sent.' : 'Thank you. You are on the list.';
        form.reset();
      }).catch(() => { msg.textContent = 'Sorry, that did not go through. Please try again.'; });
    });
  });

  /* ---------- five pillars: one card open at a time (all open in the swipe row on small screens) ---------- */
  const pcs = $$('.pc');
  if (pcs.length) {
    const small = matchMedia('(max-width: 1024px)');
    const canHover = matchMedia('(hover: hover)').matches;
    const sync = () => pcs.forEach((c) => {
      const b = $('button', c);
      b.setAttribute('aria-expanded', String(small.matches || c.classList.contains('is-open')));
      b.tabIndex = small.matches ? -1 : 0;
    });
    const open = (card) => { pcs.forEach((c) => c.classList.toggle('is-open', c === card)); sync(); };
    let wait = 0;
    pcs.forEach((c) => {
      c.addEventListener('click', () => open(c));
      if (!canHover) return;
      c.addEventListener('pointerenter', () => { clearTimeout(wait); wait = setTimeout(() => open(c), 90); });
      c.addEventListener('pointerleave', () => clearTimeout(wait));
    });
    small.addEventListener('change', sync);
    sync();
  }

  /* ---------- WebGL ---------- */
  window.OBC_GL && window.OBC_GL.init();

  /* ---------- motion ---------- */
  if (!hasGSAP || reduce) { $$('.hero-title, .ph-title').forEach((h) => (h.style.visibility = 'visible')); return; }
  gsap.registerPlugin(ScrollTrigger, SplitText);
  gsap.defaults({ ease: 'expo.out' });
  gsap.config({ nullTargetWarn: false });

  /* programmes: a photo follows the cursor over the list */
  const plist = $('#plist');
  const pfloat = $('.pfloat');
  if (plist && pfloat && matchMedia('(hover: hover) and (min-width: 1025px)').matches) {
    const pimg = $('img', pfloat);
    $$('.prow', plist).forEach((r) => { const i = new Image(); i.src = r.dataset.img; });
    const xTo = gsap.quickTo(pfloat, 'x', { duration: .6, ease: 'power3' });
    const yTo = gsap.quickTo(pfloat, 'y', { duration: .6, ease: 'power3' });
    const rTo = gsap.quickTo(pfloat, 'rotation', { duration: .8, ease: 'power3' });
    let px = 0;
    plist.addEventListener('pointermove', (e) => {
      const r = plist.getBoundingClientRect();
      const x = e.clientX - r.left - pfloat.offsetWidth * .5;
      xTo(x); yTo(e.clientY - r.top - pfloat.offsetHeight * .5);
      rTo(gsap.utils.clamp(-8, 8, (e.clientX - px) * .4)); px = e.clientX;
    });
    $$('.prow', plist).forEach((row) => row.addEventListener('pointerenter', () => {
      if (!pimg.src.endsWith(row.dataset.img)) {
        pimg.src = row.dataset.img;
        gsap.fromTo(pimg, { scale: 1.25 }, { scale: 1, duration: .9 });
      }
    }));
    plist.addEventListener('pointerenter', (e) => {
      const r = plist.getBoundingClientRect();
      gsap.set(pfloat, { x: e.clientX - r.left - pfloat.offsetWidth * .5, y: e.clientY - r.top - pfloat.offsetHeight * .5 });
      gsap.to(pfloat, { autoAlpha: 1, scale: 1, duration: .5, overwrite: 'auto' });
    });
    plist.addEventListener('pointerleave', () => gsap.to(pfloat, { autoAlpha: 0, scale: .6, rotation: 0, duration: .4, ease: 'power2.in', overwrite: 'auto' }));
    gsap.set(pfloat, { scale: .6 });
  }

  document.fonts.ready.then(() => {
    window.OBC_PAGE && window.OBC_PAGE($, $$); // page effects first: pinned sections change the page height

    /* hero intro */
    const title = $('.hero-title, .ph-title');
    const split = SplitText.create(title, { type: 'lines', mask: 'lines', linesClass: 'line' });
    gsap.set(title, { visibility: 'visible' });
    gsap.timeline({ delay: .1 })
      .from(split.lines, { yPercent: 110, duration: 1.4, stagger: .1 })
      .from('.header-inner > *', { y: -16, autoAlpha: 0, duration: 1, stagger: .08 }, .2)
      .from('[data-hero]', { y: 30, autoAlpha: 0, duration: 1.1, stagger: .1 }, .5)
      .from('.hero-bg img', { scale: 1.12, duration: 2.4 }, 0);

    /* hero photo drifts as you scroll away */
    if ($('.hero-bg')) gsap.to('.hero-bg', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: $('.hero-bg').parentElement, start: 'top top', end: 'bottom top', scrub: true } });

    /* section headings: lines rise into place */
    $$('[data-lines]').forEach((el) => {
      SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'line', autoSplit: true, onSplit(self) {
        return gsap.from(self.lines, { yPercent: 105, duration: 1.2, stagger: .09, scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
      } });
    });

    /* intro heading fills word by word as you scroll */
    $$('.fill-words').forEach((fill) => {
      const w = SplitText.create(fill, { type: 'words', wordsClass: 'w' });
      gsap.fromTo(w.words, { color: '#C3CAC5' }, { color: '#0A1510', ease: 'none', stagger: .1,
        scrollTrigger: { trigger: fill, start: 'top 80%', end: 'top 30%', scrub: true } });
    });

    /* simple fades */
    $$('[data-fade]').forEach((el) => {
      gsap.from(el, { y: 28, autoAlpha: 0, duration: 1.1, scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });
    /* staggered groups */
    const groups = new Map();
    $$('[data-stagger]').forEach((el) => { const p = el.parentElement; groups.set(p, [...(groups.get(p) || []), el]); });
    groups.forEach((els, parent) => {
      gsap.from(els, { y: 50, autoAlpha: 0, duration: 1.2, stagger: .08, scrollTrigger: { trigger: parent, start: 'top 85%', once: true } });
    });

    /* image reveals: wipe up, image settles */
    $$('.reveal-img').forEach((fig) => {
      const img = $('img', fig);
      gsap.timeline({ scrollTrigger: { trigger: fig, start: 'top 88%', once: true } })
        .from(fig, { clipPath: 'inset(100% 0 0 0)', duration: 1.4, ease: 'expo.inOut' })
        .from(img, { scale: 1.3, duration: 1.8 }, '<.1');
    });

    /* values: glass banner opens up, steps climb into place */
    if ($('.glass-banner')) gsap.from('.glass-banner', { clipPath: 'inset(10% 8% 10% 8% round 12px)', ease: 'none', scrollTrigger: { trigger: '.glass-banner', start: 'top bottom', end: 'top 35%', scrub: true } });
    if ($('.steps-cols')) gsap.from('.step > *', { y: 60, autoAlpha: 0, duration: 1.2, stagger: { each: .05, from: 'start' }, scrollTrigger: { trigger: '.steps-cols', start: 'top 80%', once: true } });

    /* 5D model: each card settles back as the next one slides over it (native sticky, no pin) */
    const cards = $$('.stack-card');
    cards.forEach((card, i) => {
      const next = cards[i + 1];
      const img = $('.stack-img img', card);
      gsap.fromTo(img, { scale: 1.15 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: card, start: 'top bottom', end: 'top 20%', scrub: true } });
      if (!next) return;
      gsap.to(card, { scale: .92 + i * .012, ease: 'none', scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 30%', scrub: true } });
    });

    /* gentle parallax inside large photos */
    $$('.involve-img img, .story-img img').forEach((img) => {
      gsap.fromTo(img, { yPercent: -6, scale: 1.12 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    if ($('.stories-stage')) gsap.from('.story-img-2', { xPercent: 18, ease: 'none', scrollTrigger: { trigger: '.stories-stage', start: 'top bottom', end: 'bottom 40%', scrub: true } });
    if ($('.recog-media')) gsap.from('.recog-media', { clipPath: 'inset(12% 12% 12% 12% round 12px)', ease: 'none', scrollTrigger: { trigger: '.recog-media', start: 'top bottom', end: 'center center', scrub: true } });

    /* footer wordmark letters rise */
    const word = $('.foot-word');
    if (word) {
      const c = SplitText.create(word, { type: 'chars', charsClass: 'ch' });
      gsap.from(c.chars, { yPercent: 100, duration: 1.4, stagger: .025, scrollTrigger: { trigger: word, start: 'top 98%', once: true } });
    }

    ScrollTrigger.refresh();

    /* arriving at a section from another page: land on it once the layout has its final height */
    const goal = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (goal) {
      let moved = false;
      ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((t) => addEventListener(t, () => { moved = true; }, { once: true, passive: true }));
      const land = () => {
        if (moved) return;
        ScrollTrigger.refresh();
        if (lenis) { lenis.resize(); lenis.scrollTo(goal, { immediate: true, force: true }); } else goal.scrollIntoView();
      };
      requestAnimationFrame(land);
      if (document.readyState !== 'complete') addEventListener('load', () => setTimeout(land, 60), { once: true });
    }
  });
})();
