// Overall Best Citizen NG: inner pages. Forms, map, and scroll effects (main.js calls OBC_PAGE once fonts are ready).
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- forms ---------- */
  $$('form.form').forEach((form) => {
    const wrap = (el) => el.closest('.f');
    const check = (el) => {
      let m = '';
      if (el.type === 'checkbox') { if (el.required && !el.checked) m = 'Please tick this box to continue.'; }
      else if (el.type === 'file') { if ([...el.files].some((f) => f.size > 10 * 1024 * 1024)) m = 'Each file must be 10 MB or smaller.'; }
      else if (el.required && !el.value.trim()) m = el.tagName === 'SELECT' ? 'Please choose an option.' : 'Please fill in this field.';
      else if (el.type === 'email' && el.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim())) m = 'Please enter a valid email address.';
      else if (el.type === 'tel' && el.value && !/^[+\d][\d\s()-]{6,}$/.test(el.value.trim())) m = 'Please enter a valid telephone number.';
      const w = wrap(el);
      if (!w) return true;
      w.classList.toggle('bad', !!m);
      $('.err', w).textContent = m;
      el.setAttribute('aria-invalid', String(!!m));
      return !m;
    };
    const fields = $$('input, select, textarea', form);
    fields.forEach((el) => {
      el.addEventListener('blur', () => { if (el.value) check(el); });
      el.addEventListener('input', () => { if (wrap(el) && wrap(el).classList.contains('bad')) check(el); });
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const bad = fields.filter((el) => !check(el));
      if (bad.length) { bad[0].focus(); return; }
      const btn = $('button[type="submit"]', form), note = $('.send-note', form), done = form.nextElementSibling;
      btn.disabled = true;
      try {
        const r = await window.OBC_SEND(form);
        const ref = $('.ref', done);
        if (ref && r.reference) ref.textContent = r.reference;
        if (r.status && $('.status-out', done)) $('.status-out', done).textContent = r.status;
        $('.preview', done).hidden = !r.preview;
        form.hidden = true; done.hidden = false; done.focus();
        window.ScrollTrigger && ScrollTrigger.refresh();
      } catch (err) { note.textContent = 'Sorry, that did not go through. Please try again.'; }
      btn.disabled = false;
    });
  });

  /* story types: choosing one fills in the form */
  $$('[data-cat]').forEach((b) => b.addEventListener('click', () => {
    const s = $('#s-category');
    s.value = b.dataset.cat;
    const y = $('#share').getBoundingClientRect().top + scrollY - 60;
    window.scrollTo({ top: y, behavior: 'smooth' });
  }));

  /* ---------- line patterns, drawn as SVG ---------- */
  const TAU = Math.PI * 2, n1 = (v) => v.toFixed(1);
  const ring = (x, y, r) => `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 1 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 1 ${n1(-2 * r)} 0`;
  const petal = (R, a, k, ph, cx = 0, cy = 0, steps = 260) => { let d = ''; for (let i = 0; i <= steps; i++) { const q = i / steps * TAU, r = R + a * Math.sin(k * q + ph); d += (i ? 'L' : 'M') + n1(cx + r * Math.cos(q)) + ' ' + n1(cy + r * Math.sin(q)); } return d + 'Z'; };
  const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const path = (d, c = '') => `<path pathLength="1"${c} d="${d}"/>`;
  /* framework plates: a flat diamond, each with its own line work */
  const iso = (u, v) => [200 + (u - v) * 190, 6 + (u + v) * 88];
  const seg = (...p) => 'M' + p.map(([u, v]) => iso(u, v).map(n1).join(' ')).join('L');
  const loop = (r) => 'M' + seq(61, (i) => iso(.5 + r * Math.cos(i / 60 * TAU), .5 + r * Math.sin(i / 60 * TAU)).map(n1).join(' ')).join('L');
  const box = (a) => seg([a, a], [1 - a, a], [1 - a, 1 - a], [a, 1 - a], [a, a]);
  const DECO = [
    () => [seg([.5, .08], [.5, .92]), seg([.08, .5], [.92, .5]), box(.08)],
    () => [.1, .18, .26, .34, .42].map(box),
    () => seq(10, (i) => seg([.1 + i * .089, .1], [.1 + i * .089, .9])),
    () => seq(10, (i) => seg([.1, .1 + i * .089], [.9, .1 + i * .089])),
    () => seq(6, (i) => loop(.07 + i * .068)),
    () => [box(.1), seg([.1, .1], [.9, .9]), seg([.9, .1], [.1, .9]), loop(.2), loop(.3)],
  ];
  $$('[data-plate]').forEach((s) => {
    const [a, b, c, d] = [iso(0, 0), iso(1, 0), iso(1, 1), iso(0, 1)].map((p) => p.map(n1).join(' '));
    const low = ([x, y]) => n1(x) + ' ' + n1(y + 13);
    s.innerHTML = `<path class="edge" d="M${d}L${c}L${b}L${low(iso(1, 0))}L${low(iso(1, 1))}L${low(iso(0, 1))}Z"/><path class="face" d="M${a}L${b}L${c}L${d}Z"/><g class="deco">${DECO[+s.dataset.plate]().map((p) => `<path d="${p}"/>`).join('')}</g>`;
  });
  /* engraved lines behind the award */
  const awl = $('.aw-lines');
  if (awl) awl.innerHTML = [
    [.34, seq(12, (i) => petal(300 - i * 9, 46, 14, i / 12 * Math.PI))],
    [.26, seq(14, (i) => petal(470 - i * 5, 60, 22, i / 14 * Math.PI))],
  ].map(([o, ds]) => `<g opacity="${o}">${ds.map((d) => path(d)).join('')}</g>`).join('');
  /* the seal */
  const seal = $('.seal-art');
  if (seal) seal.innerHTML = [
    ['#0B6B46', .55, seq(12, (i) => petal(222, 44, 12, i / 12 * Math.PI))],
    ['#C9A55C', .95, seq(9, (i) => petal(146, 34, 9, i / 9 * Math.PI))],
    ['#0B6B46', .7, seq(8, (i) => petal(74, 26, 7, i / 8 * Math.PI, 0, 0, 180))],
    ['#C9A55C', 1, [ring(0, 0, 276), ring(0, 0, 282), ring(0, 0, 34)]],
  ].map(([c, o, ds]) => `<g stroke="${c}" opacity="${o}">${ds.map((d) => path(d)).join('')}</g>`).join('');
  /* dial ticks */
  const ticks = $('.dial-ticks');
  if (ticks) ticks.innerHTML = seq(180, (i) => { const a = i / 180 * TAU, l = i % 5 ? 7 : 15; return `<path d="M${n1(198 * Math.cos(a))} ${n1(198 * Math.sin(a))}L${n1((198 - l) * Math.cos(a))} ${n1((198 - l) * Math.sin(a))}"/>`; }).join('') + `<path stroke="#C9A55C" d="${ring(0, 0, 176)}"/>`;

  /* ---------- ruler: ticks rise around the active measure ---------- */
  const ruler = $('.g-ruler');
  let gPick = () => {}, gHold = 0;
  if (ruler) {
    const items = $$('.g-list li'), word = $('.g-now strong'), cx = ruler.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let act = 0, pos = 0, vis = false, raf = 0;
    gPick = (i, user) => {
      if (user) gHold = performance.now() + 1600; else if (performance.now() < gHold) return;
      if (i !== act) {
        act = i; word.textContent = items[i].textContent;
        if (window.gsap && !still) gsap.fromTo(word, { yPercent: 28, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .7, overwrite: true });
      }
      items.forEach((li, k) => li.classList.toggle('on', k === i));
      go();
    };
    items.forEach((li, i) => ['pointerenter', 'focus', 'click'].forEach((e) => $('button', li).addEventListener(e, () => gPick(i, true))));
    ruler.addEventListener('pointermove', (e) => { const r = ruler.getBoundingClientRect(); gPick(Math.min(8, Math.max(0, Math.floor((e.clientX - r.left) / r.width * 9))), true); });
    const draw = (now) => {
      raf = 0;
      const d = Math.min(devicePixelRatio || 1, 2), W = ruler.clientWidth, H = ruler.clientHeight;
      if (ruler.width !== Math.round(W * d)) { ruler.width = Math.round(W * d); ruler.height = Math.round(H * d); }
      cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, W, H);
      pos += (act - pos) * (still ? 1 : .09);
      const N = W < 700 ? 91 : 181, at = (pos + .5) / 9;
      for (let i = 0; i < N; i++) {
        const x = i / (N - 1), g = Math.exp(-Math.pow((x - at) * 13, 2)), big = i % 10 === 0;
        const h = (big ? 30 : 16) + g * (H - 44) * (.82 + (still ? 0 : .18 * Math.sin(now / 420 + i * .55)));
        cx.strokeStyle = g > .5 ? '#C9A55C' : g > .06 ? '#0B6B46' : 'rgba(8,41,28,.34)';
        cx.lineWidth = g > .06 ? 2 : 1.2;
        const px = 1 + x * (W - 2);
        cx.beginPath(); cx.moveTo(px, H); cx.lineTo(px, H - h); cx.stroke();
      }
      if (vis && !still) raf = requestAnimationFrame(draw);
    };
    const go = () => { if (!raf) raf = requestAnimationFrame(draw); };
    new IntersectionObserver((e) => { vis = e[0].isIntersecting; if (vis) go(); }).observe(ruler);
    addEventListener('resize', go);
    items[0].classList.add('on'); go();
  }

  /* ---------- map of Nigeria: reference facts only ---------- */
  const map = $('.map');
  if (map) {
    const Z = { NW: 'North West', NE: 'North East', NC: 'North Central', SW: 'South West', SE: 'South East', SS: 'South South' };
    const F = { Abia: 'Umuahia|SE', Adamawa: 'Yola|NE', 'Akwa Ibom': 'Uyo|SS', Anambra: 'Awka|SE', Bauchi: 'Bauchi|NE', Bayelsa: 'Yenagoa|SS', Benue: 'Makurdi|NC', Borno: 'Maiduguri|NE', 'Cross River': 'Calabar|SS', Delta: 'Asaba|SS', Ebonyi: 'Abakaliki|SE', Edo: 'Benin City|SS', Ekiti: 'Ado-Ekiti|SW', Enugu: 'Enugu|SE', 'FCT Abuja': 'Abuja|NC', Gombe: 'Gombe|NE', Imo: 'Owerri|SE', Jigawa: 'Dutse|NW', Kaduna: 'Kaduna|NW', Kano: 'Kano|NW', Katsina: 'Katsina|NW', Kebbi: 'Birnin Kebbi|NW', Kogi: 'Lokoja|NC', Kwara: 'Ilorin|NC', Lagos: 'Ikeja|SW', Nasarawa: 'Lafia|NC', Niger: 'Minna|NC', Ogun: 'Abeokuta|SW', Ondo: 'Akure|SW', Osun: 'Osogbo|SW', Oyo: 'Ibadan|SW', Plateau: 'Jos|NC', Rivers: 'Port Harcourt|SS', Sokoto: 'Sokoto|NW', Taraba: 'Jalingo|NE', Yobe: 'Damaturu|NE', Zamfara: 'Gusau|NW' };
    const sel = $('#map-state'), tip = $('.map-tip'), out = (k, v) => { $(`[data-m="${k}"]`).textContent = v; };
    const pick = (n) => {
      const f = F[n] && F[n].split('|');
      $$('path[data-n]', map).forEach((p) => p.classList.toggle('on', p.dataset.n === n));
      $('.map-now').textContent = n || 'Nigeria'; sel.value = n || '';
      out('cap', f ? f[0] : 'Abuja'); out('zl', f ? 'Zone' : 'Made up of'); out('zone', f ? Z[f[1]] : '36 states and the FCT');
    };
    map.addEventListener('pointermove', (e) => {
      const n = e.target.dataset && e.target.dataset.n, r = map.getBoundingClientRect();
      tip.classList.toggle('on', !!n && e.pointerType === 'mouse');
      if (n) { tip.textContent = n; tip.style.transform = `translate(${e.clientX - r.left + 14}px, ${e.clientY - r.top - 44}px)`; }
    });
    map.addEventListener('pointerleave', () => tip.classList.remove('on'));
    map.addEventListener('click', (e) => { const n = e.target.dataset.n; if (n) pick(sel.value === n ? '' : n); });
    sel.addEventListener('change', () => pick(sel.value));
  }

  /* ---------- verification: one photograph open at a time ---------- */
  const vfs = $$('.vf-p');
  let vfAt = 0;
  const vfOpen = (i) => vfs.forEach((p, k) => p.classList.toggle('on', k === i));
  if (vfs.length) {
    const vf = $('.vf'), fit = () => { if (innerWidth > 1024 && !matchMedia('(prefers-reduced-motion: reduce)').matches) vf.style.setProperty('--open', Math.ceil((vf.clientWidth - 48) * 5 / 9) + 'px'); else vf.style.removeProperty('--open'); };
    fit(); addEventListener('resize', fit);
    vfs.forEach((p, i) => { p.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') vfOpen(i); }); p.addEventListener('click', () => vfOpen(i)); });
  }

  /* ---------- track your submission: a review running on the phone ---------- */
  const trk = $('.trk-ui');
  if (trk) {
    const box = $('.trk-ph'), W = 360, H = 780, P = [[1180, 275], [1505, 389], [1143, 1098], [804, 950]]; // corners of the screen in the 2400px photo
    const place = () => {
      const k = box.clientWidth / 2400, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = P.map((p) => p.map((v) => v * k));
      const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3, d = dx1 * dy2 - dx2 * dy1;
      const g = (sx * dy2 - dx2 * sy) / d, h = (dx1 * sy - sx * dy1) / d;
      trk.style.transform = `matrix3d(${[(x1 - x0 + g * x1) / W, (y1 - y0 + g * y1) / W, 0, g / W, (x3 - x0 + h * x3) / H, (y3 - y0 + h * y3) / H, 0, h / H, 0, 0, 1, 0, x0, y0, 0, 1].join(',')})`;
      trk.classList.add('ready');
    };
    new ResizeObserver(place).observe(box);
    const steps = $$('li', trk), ref = $('[data-ref]', trk), inp = $('#tq'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let at = still ? 1 : 0, timer = 0;
    const show = () => steps.forEach((li, i) => { li.classList.toggle('done-s', i < at || at === 3 && i === 3); li.classList.toggle('now-s', i === at && at < 3); });
    show();
    inp.addEventListener('input', () => { ref.textContent = inp.value.trim().toUpperCase() || 'OBC-S-0000'; });
    if (!still) new IntersectionObserver((e) => {
      clearInterval(timer);
      if (e[0].isIntersecting) timer = setInterval(() => { at = (at + 1) % 5; if (at === 4) at = 0; show(); }, 1900);
    }, { threshold: .3 }).observe(trk);
  }
  const given = $('#t-reference') && new URLSearchParams(location.search).get('reference');
  if (given) $('#t-reference').value = given.slice(0, 40);

  /* ---------- pillars: photo follows the text ---------- */
  const items = $$('.swap-item'), pics = $$('.swap-media img');
  if (items.length) {
    const on = (i) => { items.forEach((x, k) => x.classList.toggle('on', k === i)); pics.forEach((x, k) => { x.classList.toggle('on', k <= i); }); };
    on(0);
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) on(items.indexOf(e.target)); }), { rootMargin: '-49% 0px -49% 0px' });
    items.forEach((i) => io.observe(i));
  }

  /* legal: mark the part being read */
  const links = $$('.legal-nav a');
  if (links.length) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) links.forEach((a) => a.classList.toggle('on', a.hash === '#' + e.target.id)); }), { rootMargin: '-15% 0px -70% 0px' });
    $$('.legal h3').forEach((h) => io.observe(h));
  }

  /* story page: copy the link */
  $$('[data-copy]').forEach((b) => b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(location.href); b.textContent = 'Link copied'; } catch (e) { b.textContent = location.href; } }));

  /* ---------- scroll effects ---------- */
  window.OBC_PAGE = function () {
    const mm = gsap.matchMedia();

    /* opening photo grows to the full width */
    const ex = $('.expand');
    if (ex) mm.add('(min-width: 1025px)', () => {
      gsap.to(ex, { width: () => document.documentElement.clientWidth, borderRadius: 0, ease: 'none', scrollTrigger: { trigger: ex, start: 'top 80%', end: 'top 10%', scrub: true, invalidateOnRefresh: true } });
    });

    /* vision and mission share one screen: photo opens, words fill, next photo rises */
    const vm = $('.vm');
    const words = (el) => SplitText.create(el, { type: 'words', wordsClass: 'w' }).words;
    if (vm) {
      const [a, b] = $$('.vm-l', vm);
      mm.add('(min-width: 1025px)', () => {
        const wa = words($('p', a)), wb = words($('p', b));
        gsap.set([wa, wb], { opacity: .2 });
        gsap.fromTo($('.vm-m', a), { clipPath: 'inset(20% 30% 20% 30% round 32px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: vm, start: 'top 75%', end: 'top top', scrub: true } });
        gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: vm, start: 'top top', end: '+=300%', pin: true, scrub: .4 } })
          .to(wa, { opacity: 1, stagger: .03, duration: .1 }, 0)
          .to($('.vm-m img', a), { scale: 1.14, duration: 2.6 }, 0)
          .fromTo(b, { clipPath: 'inset(100% 0% 0% 0% round 48px 48px 0px 0px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px 0px 0px 0px)', duration: 1 }, 1.5)
          .fromTo($('.vm-m img', b), { scale: 1.25, yPercent: 14 }, { scale: 1, yPercent: 0, duration: 1.6 }, 1.5)
          .to($('.container', a), { yPercent: -14, opacity: 0, duration: .8 }, 1.6)
          .to(wb, { opacity: 1, stagger: .03, duration: .1 }, 2.4)
          .to({}, { duration: .5 });
      });
      mm.add('(max-width: 1024px)', () => { [a, b].forEach((s) => gsap.fromTo(words($('p', s)), { opacity: .25 }, { opacity: 1, ease: 'none', stagger: .1, scrollTrigger: { trigger: $('p', s), start: 'top 92%', end: 'top 55%', scrub: true } })); });
    }

    /* areas of focus turn on a dial */
    const dial = $('.dial');
    if (dial) mm.add('(min-width: 1025px)', () => {
      const list = $('.dial-list'), lis = $$('li', list), disc = $('.dial-disc');
      list.classList.add('live');
      let R = 0;
      const measure = () => { R = disc.offsetWidth / 2 + innerWidth * .035; list.style.setProperty('--cx', disc.offsetLeft + disc.offsetWidth / 2 + 'px'); };
      const set = (p) => {
        const raw = p * (lis.length - 1), k = Math.floor(raw), f = raw - k, q = k + (f < .5 ? 8 * f * f * f * f : 1 - Math.pow(-2 * f + 2, 4) / 2);
        lis.forEach((li, i) => { const o = i - q, d = Math.abs(o); li.style.transform = `rotate(${o * 17}deg) translate(${R + (1 - Math.min(d, 1)) * 18}px, -50%)`; li.style.opacity = d < .5 ? 1 : Math.max(0, .42 - d * .1); li.classList.toggle('on', d < .5); });
        gsap.set('.dial-ticks', { rotation: -q * 17 });
      };
      measure();
      const st = ScrollTrigger.create({ trigger: dial, start: 'top top', end: '+=260%', pin: true, onUpdate: (s) => set(s.progress), onRefresh: (s) => { measure(); set(s.progress); } });
      set(0);
      return () => { st.kill(); list.classList.remove('live'); lis.forEach((li) => li.removeAttribute('style')); };
    });

    /* verification: the scroll opens one photograph after another */
    if (vfs.length) mm.add('(min-width: 1025px)', () => {
      const st = ScrollTrigger.create({ trigger: '.vfy', start: 'top top', end: '+=240%', pin: true, onUpdate: (s) => { const i = Math.min(4, Math.floor(s.progress * 5)); if (i !== vfAt) { vfAt = i; vfOpen(i); } } });
      gsap.from(vfs, { yPercent: 24, autoAlpha: 0, duration: 1.2, ease: 'expo.out', stagger: .09, clearProps: 'transform,opacity,visibility', scrollTrigger: { trigger: '.vf', start: 'top 82%', once: true } });
      return () => st.kill();
    });

    $$('.val').forEach((v, i) => gsap.from(v, { y: 70 + (i % 2) * 60, ease: 'none', scrollTrigger: { trigger: v, start: 'top bottom', end: 'top 55%', scrub: true } }));

    /* ruler follows the scroll until someone points at it */
    if (ruler) ScrollTrigger.create({ trigger: ruler, start: 'top 80%', end: 'top 12%', onUpdate: (s) => gPick(Math.min(8, Math.floor(s.progress * 9))) });

    /* large photos behind text open and drift */
    [['.upd', '.upd-m'], ['.aims', '.aims-m']].forEach(([s, m]) => {
      if (!$(s)) return;
      gsap.fromTo(m, { clipPath: 'inset(14% 9% 0% 9% round 32px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: s, start: 'top 90%', end: 'top 10%', scrub: true } });
      gsap.fromTo(m + ' img', { yPercent: -10 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: s, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    $$('.fill-light').forEach((p) => gsap.fromTo(words(p), { opacity: .25 }, { opacity: 1, ease: 'none', stagger: .1, scrollTrigger: { trigger: p, start: 'top 88%', end: 'top 50%', scrub: true } }));
    $$('.aims li').forEach((li, i) => { gsap.fromTo(li, { '--l': 0 }, { '--l': 1, duration: 1.6, delay: (i % 3) * .12, scrollTrigger: { trigger: li, start: 'top 90%', once: true } }); gsap.from(li, { color: 'rgba(255,255,255,.25)', duration: 1.2, delay: (i % 3) * .12, ease: 'power1.out', scrollTrigger: { trigger: li, start: 'top 90%', once: true } }); });

    /* photos inside the sentence open up */
    $$('.chip').forEach((c) => gsap.from(c, { width: 0, ease: 'none', scrollTrigger: { trigger: c, start: 'top 88%', end: 'top 58%', scrub: true } }));

    /* framework plates pull apart */
    if ($('.plates')) {
      const pl = $$('.plates li'), tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.plates', start: 'top 85%', end: 'top 18%', scrub: .5 } });
      pl.forEach((li, i) => { tl.from(li, { y: () => (2.5 - i) * li.offsetHeight * .36, duration: 1 }, 0).from($('span', li), { opacity: 0, x: -24, duration: .3 }, .55 + i * .06); });
    }

    /* the award: panel opens, lines are engraved, the award rises and stands in front */
    if (awl) {
      const st = { trigger: '.aw-stage', start: 'top 20%', end: 'bottom top', scrub: true }, cup = $('.aw-cup');
      gsap.timeline({ delay: .15 })
        .from('.aw-panel', { clipPath: 'inset(100% 0% 0% 0% round 28px)', duration: 1.5, ease: 'expo.inOut', clearProps: 'clipPath' })
        .fromTo($$('path', awl), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 2.4, ease: 'power2.inOut', stagger: .03, clearProps: 'strokeDasharray,strokeDashoffset' }, .7)
        .from('.aw-obj', { yPercent: 14, autoAlpha: 0, duration: 1.5, ease: 'expo.out' }, .85);
      $$('g', awl).forEach((g, i) => gsap.to(g, { rotation: i ? -30 : 40, svgOrigin: '0 0', ease: 'none', scrollTrigger: { ...st } }));
      if (matchMedia('(hover: hover)').matches) {
        const cx = gsap.quickTo(cup, 'x', { duration: .9, ease: 'power3' }), lx = gsap.quickTo(awl, 'x', { duration: 1.2, ease: 'power3' });
        $('.ph-award').addEventListener('pointermove', (e) => { const k = e.clientX / innerWidth - .5; cx(k * 14); lx(k * -26); });
      }
    }
    /* the seal turns with the scroll */
    if (seal) {
      $$('g', seal).forEach((g, i) => {
        gsap.fromTo($$('path', g), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 2.2, ease: 'power2.inOut', stagger: .05, delay: i * .15, scrollTrigger: { trigger: seal, start: 'top 80%', once: true } });
        gsap.fromTo(g, { rotation: [-40, 60, -80, 0][i], svgOrigin: '0 0' }, { rotation: [40, -60, 80, 0][i], svgOrigin: '0 0', ease: 'none', scrollTrigger: { trigger: seal, start: 'top bottom', end: 'bottom top', scrub: 1 } });
      });
    }

    /* four sources run down into the report */
    const flow = $('.flow-lines');
    if (flow) {
      const plot = () => {
        const W = flow.clientWidth, H = flow.clientHeight, src = $$('.flow-src li'), cols = innerWidth <= 720 ? 2 : 4, K = 13;
        const bk = $('.book-stage').getBoundingClientRect(), tx = bk.left + bk.width / 2;
        flow.setAttribute('viewBox', `0 0 ${W} ${H}`);
        flow.innerHTML = src.map((li, s) => { const r = li.getBoundingClientRect(), span = cols === 2 ? W * .19 : r.width * .86, x0 = cols === 2 ? W * (.05 + s * .235) : r.left; return seq(K, (k) => { const x = x0 + k / (K - 1) * span, e = tx + ((s - 1.5) * K + k - 6) * 1.7; return `<path pathLength="1" stroke="${(k + s) % 4 ? '#0B6B46' : '#C9A55C'}" opacity=".75" d="M${n1(x)} 0C${n1(x)} ${n1(H * .55)} ${n1(e)} ${n1(H * .4)} ${n1(e)} ${H}"/>`; }).join(''); }).join('');
      };
      let tw;
      const build = () => { plot(); if (tw) { tw.scrollTrigger.kill(); tw.kill(); } tw = gsap.fromTo($$('path', flow), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: 'none', stagger: { amount: .35, from: 'random' }, scrollTrigger: { trigger: flow, start: 'top 82%', end: 'bottom 62%', scrub: .5 } }); };
      build();
      let w0 = innerWidth, to; addEventListener('resize', () => { if (innerWidth === w0) return; w0 = innerWidth; clearTimeout(to); to = setTimeout(() => { build(); ScrollTrigger.refresh(); }, 250); });
    }

    /* two photos drift at different speeds */
    $$('.ph-inset').forEach((el) => gsap.fromTo(el, { yPercent: 26 }, { yPercent: -26, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
    $$('.collage .ph-img').forEach((el, i) => gsap.fromTo(el, { y: [40, 90, -30][i] }, { y: [-40, -110, 60][i], ease: 'none', scrollTrigger: { trigger: '.collage', start: 'top bottom', end: 'bottom top', scrub: true } }));

    /* lines light up as they are read */
    $$('.lit p, .biglist li').forEach((el) => gsap.fromTo(el, { opacity: .16 }, { opacity: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 84%', end: 'top 56%', scrub: true } }));

    /* 5D line draws from Discover to Distinguish */
    const five = $('.fived');
    if (five) mm.add('(min-width: 1025px)', () => {
      const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: five, start: 'top 72%', end: 'top 12%', scrub: .5 } });
      tl.fromTo('.fived .draw', { clipPath: 'inset(-20px 100% -20px 0)' }, { clipPath: 'inset(-20px 0% -20px 0)', duration: 5 }, 0);
      $$('li', five).forEach((li, i) => tl.from($('i', li), { scale: 0, duration: .5 }, i).from($$('h3, p', li), { y: 36, autoAlpha: 0, duration: .8 }, i + .1));
    });

    /* programme panels rise into place */
    $$('.area').forEach((a) => gsap.from(a, { scale: .93, y: 90, ease: 'none', scrollTrigger: { trigger: a, start: 'top bottom', end: 'top 45%', scrub: true } }));

    /* states draw themselves in */
    if (map) {
      const ps = $('path[data-n]', map);
      gsap.from(ps, { opacity: 0, scale: .6, transformOrigin: '50% 50%', duration: 1.1, stagger: { amount: 1, from: 'center' }, clearProps: 'transform,opacity', scrollTrigger: { trigger: map, start: 'top 78%', once: true } });
    }

    /* report cover turns with the scroll and leans to the cursor */
    const book = $('.book');
    if (book) {
      gsap.fromTo(book, { rotateY: -46 }, { rotateY: -14, ease: 'none', scrollTrigger: { trigger: '.book-stage', start: 'top bottom', end: 'center 45%', scrub: .6 } });
      const rz = gsap.quickTo('.book-stage', 'rotationY', { duration: 1 });
      const sec = book.closest('section');
      sec.addEventListener('pointermove', (e) => rz((e.clientX / innerWidth - .5) * 14));
      sec.addEventListener('pointerleave', () => rz(0));
    }

    const amb = $('.amb .bg');
    if (amb) gsap.fromTo(amb, { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.amb', start: 'top bottom', end: 'bottom top', scrub: true } });
  };
})();
