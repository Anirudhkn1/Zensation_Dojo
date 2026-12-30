/* ZENSATION DOJO — card and heading motion (home page).
   Headings brush in letter by letter, event photos open behind sliding shoji doors, cards tilt on a spring under the pointer.
   Transform / opacity / clip-path only. With reduced motion nothing here runs and everything is simply visible. */
(function () {
  'use strict';
  if (!('IntersectionObserver' in window) || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  /* headings */
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.nextElementSibling.classList.add('m-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -24% 0px' });
  $$('.dojo > .sec-head, .fest > .sec-head').forEach((head) => {
    const h = head.querySelector('h2'), text = h.textContent; let i = 0;
    const sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = text;
    const vis = document.createElement('span'); vis.setAttribute('aria-hidden', 'true');
    text.split(' ').forEach((word, k) => {
      if (k) vis.append(' ');
      const w = document.createElement('span'); w.className = 'm-word';
      Array.from(word).forEach((c) => { const s = document.createElement('i'); s.className = 'm-ch'; s.textContent = c; s.style.setProperty('--i', i++); w.append(s); });
      vis.append(w);
    });
    h.replaceChildren(sr, vis); head.classList.add('m-head');
    const mark = document.createElement('span'); mark.className = 'm-mark'; mark.setAttribute('aria-hidden', 'true'); head.before(mark); io.observe(mark);   // the closed plaque is fully clipped, so the observer can't see it — watch a marker above it
  });

  /* shoji doors over each event photo; they slide when the card's own reveal fires */
  $$('.event__img').forEach((box) => ['l', 'r'].forEach((s) => { const d = document.createElement('span'); d.className = 'shoji shoji--' + s; d.setAttribute('aria-hidden', 'true'); box.append(d); }));
  $$('.event, .dojo .card').forEach((c) => c.classList.add('m-card'));

  /* spring tilt — mouse and pen only, touch keeps native scrolling untouched */
  if (!matchMedia('(hover:hover) and (pointer:fine)').matches) return;
  $$('.m-card').forEach((el) => {
    const s = { x: 0, y: 0, l: 0, vx: 0, vy: 0, vl: 0 }, to = { x: 0, y: 0, l: 0 }; let raf = 0, last = 0, box = null;
    const step = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016); last = now; let e = 0;
      [['x', 'vx'], ['y', 'vy'], ['l', 'vl']].forEach(([k, v]) => { s[v] += ((to[k] - s[k]) * 170 - s[v] * 19) * dt; s[k] += s[v] * dt; e += Math.abs(to[k] - s[k]) + Math.abs(s[v]) * 0.05; });
      el.style.transform = 'perspective(900px) translateY(' + (-9 * s.l).toFixed(2) + 'px) rotateX(' + (-s.y * 6).toFixed(3) + 'deg) rotateY(' + (s.x * 7).toFixed(3) + 'deg)';
      el.style.setProperty('--sheen', Math.max(0, s.l).toFixed(3)); el.style.setProperty('--mx', (50 + s.x * 50).toFixed(1) + '%'); el.style.setProperty('--my', (50 + s.y * 50).toFixed(1) + '%');
      if (e < 0.004 && !to.l) { el.style.transform = ''; el.classList.remove('is-tilt'); raf = 0; return; }
      raf = e < 0.004 ? 0 : requestAnimationFrame(step);
    };
    const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'touch' || !el.classList.contains('m-done')) return; box = el.getBoundingClientRect(); el.classList.add('is-tilt'); to.l = 1; go(); });
    el.addEventListener('pointermove', (e) => { if (!to.l) return; to.x = Math.max(-1, Math.min(1, (e.clientX - box.left) / box.width * 2 - 1)); to.y = Math.max(-1, Math.min(1, (e.clientY - box.top) / box.height * 2 - 1)); go(); });
    el.addEventListener('pointerleave', () => { if (to.l) { to.x = to.y = to.l = 0; go(); } });
    window.addEventListener('scroll', () => { if (to.l) box = el.getBoundingClientRect(); }, { passive: true });
    el.addEventListener('transitionend', (e) => { if (e.target === el && e.propertyName === 'transform' && el.classList.contains('in')) el.classList.add('m-done'); });   // the entrance owns the transform until it lands
  });
})();
