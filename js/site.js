/* ==========================================================================
   Flutter Practical Learning — interactions
   ========================================================================== */
(function () {
  'use strict';

  var html = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';

  /* ------------------------------------------------------------------ */
  /* Hero state shared with the WebGL module                            */
  /* ------------------------------------------------------------------ */
  var HERO = window.HERO = {
    p: 0,          // 0..1 scroll progress inside the hero
    mx: 0,         // pointer -1..1
    my: 0,
    active: true,
    ready: false
  };

  /* ------------------------------------------------------------------ */
  /* Smooth scroll (Lenis)                                              */
  /* ------------------------------------------------------------------ */
  var lenis = null;
  if (!reduce && typeof window.Lenis !== 'undefined') {
    lenis = new window.Lenis({
      duration: 1.15,
      easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); },
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.4
    });
  }

  if (hasGSAP) {
    gsap.registerPlugin(ScrollTrigger);
    if (lenis) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
    }
  }
  window.__lenis = lenis;

  /* ------------------------------------------------------------------ */
  /* Anchor navigation                                                  */
  /* ------------------------------------------------------------------ */
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var id = a.getAttribute('href');
    if (!id || id === '#') return;
    var target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    if (lenis) {
      lenis.scrollTo(target, { offset: -74, duration: 1.35 });
    } else {
      target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
    if (history.replaceState) history.replaceState(null, '', id);
  });

  /* ------------------------------------------------------------------ */
  /* Progress bar + topbar + back-to-top                                */
  /* ------------------------------------------------------------------ */
  var bar = document.getElementById('scrollbar-fill');
  var topbar = document.getElementById('topbar');
  var totop = document.getElementById('totop');
  var railnav = document.getElementById('railnav');
  var lastY = -1;

  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    if (y === lastY) return;
    lastY = y;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var prog = max > 0 ? y / max : 0;
    if (bar) bar.style.width = (prog * 100).toFixed(2) + '%';
    if (topbar) topbar.classList.toggle('is-stuck', y > 24);
    if (totop) totop.classList.toggle('is-on', y > window.innerHeight * 0.9);
    if (railnav) railnav.classList.toggle('is-on', y > window.innerHeight * 1.2);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (totop) {
    totop.addEventListener('click', function () {
      if (lenis) lenis.scrollTo(0, { duration: 1.4 });
      else window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Pointer parallax for the hero                                      */
  /* ------------------------------------------------------------------ */
  if (!reduce) {
    window.addEventListener('pointermove', function (e) {
      HERO.mx = (e.clientX / window.innerWidth) * 2 - 1;
      HERO.my = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
  }

  /* ------------------------------------------------------------------ */
  /* Word splitting (RTL safe)                                          */
  /* ------------------------------------------------------------------ */
  function splitWords(root) {
    Array.prototype.slice.call(root.childNodes).forEach(function (node) {
      if (node.nodeType === 3) {
        var parts = node.textContent.split(/(\s+)/);
        var frag = document.createDocumentFragment();
        parts.forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(part));
          } else {
            var span = document.createElement('span');
            span.className = 'w';
            span.textContent = part;
            frag.appendChild(span);
          }
        });
        root.replaceChild(frag, node);
      } else if (node.nodeType === 1 && node.tagName !== 'BR') {
        splitWords(node);
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Hero choreography                                                  */
  /* ------------------------------------------------------------------ */
  var intro = document.getElementById('hero-intro');
  var caption = document.getElementById('hero-caption');
  var phaseEl = document.getElementById('hero-phase');
  var capTitle = document.getElementById('hero-caption-title');
  var capSub = document.getElementById('hero-caption-sub');
  var hudScroll = document.getElementById('hud-scroll');
  var stepEls = Array.prototype.slice.call(document.querySelectorAll('.hud__step'));

    var PHASES = [
    {
      label: 'PHASE 01 — UNCOLLECTED',
      title: 'Every part apart',
      sub: 'Screen, board, battery, camera — each one waiting.'
    },
    {
      label: 'PHASE 02 — ASSEMBLING',
      title: 'Coming together',
      sub: 'Eight members, eight chapters, one app taking shape.'
    },
    {
      label: 'PHASE 03 — COLLECTED',
      title: 'Fully assembled',
      sub: 'The phone is complete. Now the story begins below.'
    },
    {
      label: 'PHASE 04 — RELEASE',
      title: 'Lifting off',
      sub: 'The phone breaks apart and rises up — scroll into the chapters.'
    }
  ];
  var currentPhase = -1;
  var hudDone = -1;

  function phaseIndex(p) {
    if (p < 0.28) return 0;
    if (p < 0.66) return 1;
    if (p < 0.82) return 2;
    return 3;
  }

  function setPhase(i) {
    if (i === currentPhase) return;
    currentPhase = i;
    var ph = PHASES[i];
    if (phaseEl) phaseEl.textContent = ph.label;
    if (capTitle) capTitle.textContent = ph.title;
    if (capSub) capSub.textContent = ph.sub;
    if (caption && hasGSAP && !reduce) {
      gsap.fromTo(caption,
        { y: 14, opacity: 0.15 },
        { y: 0, opacity: 1, duration: 0.6, ease: 'power2.out', overwrite: 'auto' }
      );
      gsap.fromTo([phaseEl, capTitle, capSub],
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: 0.5, stagger: 0.06, ease: 'power2.out', overwrite: 'auto' }
      );
    }
  }

  function smoothstep(a, b, x) {
    var t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  function updateHero(p) {
    HERO.p = p;
    setPhase(phaseIndex(p));

    // caption only becomes relevant once the intro title is gone
    var capVis = smoothstep(0.10, 0.20, p);
    if (caption && hasGSAP && !reduce) {
      caption.style.opacity = capVis.toFixed(3);
      caption.style.transform = 'translateY(' + ((1 - capVis) * 22).toFixed(2) + 'px)';
      caption.style.pointerEvents = capVis > 0.5 ? 'auto' : 'none';
    }

    // HUD
    var idx = phaseIndex(p);
    if (idx !== hudDone) {
      hudDone = idx;
      stepEls.forEach(function (el, i) {
        el.classList.toggle('is-active', i === idx);
        el.classList.toggle('is-done', i < idx);
      });
    }
    if (hudScroll) hudScroll.style.opacity = (1 - smoothstep(0.02, 0.12, p)).toFixed(2);
  }

  if (hasGSAP && !reduce) {
    // intro title leaves as the disassembly starts to come together
    gsap.to(intro, {
      opacity: 0,
      y: -46,
      ease: 'none',
      scrollTrigger: {
        trigger: '.hero',
        start: 'top top',
        end: '26% top',
        scrub: true
      }
    });

    ScrollTrigger.create({
      trigger: '.hero',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: function (self) { updateHero(self.progress); },
      onEnter: function () { HERO.active = true; },
      onEnterBack: function () { HERO.active = true; },
      onLeave: function () { HERO.active = false; },
      onLeaveBack: function () { HERO.active = false; }
    });
  } else {
    // reduced motion: show the assembled end state, keep everything readable
    updateHero(0.62);
    if (intro) intro.style.opacity = '0';
  }
  updateHero(HERO.p);

  /* ------------------------------------------------------------------ */
  /* Reveals                                                            */
  /* ------------------------------------------------------------------ */
  var reveals = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));

  if (hasGSAP && !reduce) {
    reveals.forEach(function (el) {
      gsap.fromTo(el,
        { opacity: 0, y: 28 },
        {
          opacity: 1,
          y: 0,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
          onComplete: function () { gsap.set(el, { clearProps: 'transform' }); }
        }
      );
    });

    // big statement: word by word
    var statement = document.querySelector('.story .statement');
    if (statement) {
      splitWords(statement);
      var words = statement.querySelectorAll('.w');
      gsap.fromTo(words,
        { opacity: 0, y: 22, filter: 'blur(6px)' },
        {
          opacity: 1, y: 0, filter: 'blur(0px)',
          duration: 0.85, stagger: 0.028, ease: 'power3.out',
          scrollTrigger: { trigger: statement, start: 'top 86%', once: true }
        }
      );
    }

    // chapter names: clip reveal
    Array.prototype.slice.call(document.querySelectorAll('.chapter__name')).forEach(function (el) {
      gsap.fromTo(el,
        { clipPath: 'inset(0 0 105% 0)', y: 26 },
        {
          clipPath: 'inset(0 0 -8% 0)',
          y: 0,
          duration: 1.05,
          ease: 'power4.out',
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          onComplete: function () { gsap.set(el, { clearProps: 'clipPath,transform' }); }
        }
      );
    });

    // stats count up
    Array.prototype.slice.call(document.querySelectorAll('.stat__num')).forEach(function (el) {
      var target = parseInt(el.getAttribute('data-count-to'), 10) || 0;
      var pad = parseInt(el.getAttribute('data-pad'), 10) || 2;
      var obj = { v: 0 };
      ScrollTrigger.create({
        trigger: el,
        start: 'top 92%',
        once: true,
        onEnter: function () {
          gsap.to(obj, {
            v: target,
            duration: 1.3,
            ease: 'power2.out',
            onUpdate: function () {
              el.textContent = String(Math.round(obj.v)).padStart(pad, '0');
            }
          });
        }
      });
    });
  } else {
    reveals.forEach(function (el) { el.style.opacity = 1; });
  }

  /* ------------------------------------------------------------------ */
  /* Rail navigation                                                    */
  /* ------------------------------------------------------------------ */
  var chapters = Array.prototype.slice.call(document.querySelectorAll('.chapter'));
  var ACCENTS = ['#19c8b0', '#a78bfa', '#5ac8fa', '#ff7a8a', '#f5c24b', '#a3e635', '#f78fc8', '#ff9b54'];
  var railLinks = [];

  if (railnav && chapters.length) {
    chapters.forEach(function (ch, i) {
      var nameEl = ch.querySelector('.chapter__name');
      var name = nameEl ? nameEl.textContent.trim() : 'شاشة ' + (i + 1);
      var a = document.createElement('a');
      a.className = 'railnav__link';
      a.href = '#' + ch.id;
      a.style.setProperty('--accent', ACCENTS[i] || '#19c8b0');
      a.innerHTML = '<span class="railnav__label">' + name + '</span><span class="railnav__dot"></span>';
      railnav.appendChild(a);
      railLinks.push(a);
    });

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var idx = chapters.indexOf(en.target);
        railLinks.forEach(function (l, i) { l.classList.toggle('is-active', i === idx); });
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    chapters.forEach(function (ch) { io.observe(ch); });
  }

  /* ------------------------------------------------------------------ */
  /* Nav active state                                                   */
  /* ------------------------------------------------------------------ */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav__link'));
  var navTargets = navLinks.map(function (l) {
    return document.querySelector(l.getAttribute('href'));
  }).filter(Boolean);

  if ('IntersectionObserver' in window && navTargets.length) {
    var navIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navLinks.forEach(function (l) {
          l.classList.toggle('is-active', l.getAttribute('href') === '#' + en.target.id);
        });
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    navTargets.forEach(function (t) { navIO.observe(t); });
  }

  /* ------------------------------------------------------------------ */
  /* Member card tilt                                                   */
  /* ------------------------------------------------------------------ */
  if (!reduce && window.matchMedia('(hover:hover)').matches) {
    Array.prototype.slice.call(document.querySelectorAll('[data-tilt]')).forEach(function (card) {
      var rx = gsap.quickTo(card, 'rotationX', { duration: 0.5, ease: 'power3.out' });
      var ry = gsap.quickTo(card, 'rotationY', { duration: 0.5, ease: 'power3.out' });
      var tz = gsap.quickTo(card, 'z', { duration: 0.5, ease: 'power3.out' });

      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        ry(px * 9);
        rx(-py * 9);
        tz(6);
      });
      card.addEventListener('pointerleave', function () {
        rx(0); ry(0); tz(0);
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Code copy buttons                                                  */
  /* ------------------------------------------------------------------ */
  Array.prototype.slice.call(document.querySelectorAll('.code__copy')).forEach(function (btn) {
    btn.addEventListener('click', function () {
      var code = btn.closest('.code');
      var pre = code ? code.querySelector('pre') : null;
      if (!pre) return;
      var text = pre.innerText;
      var done = function () {
        btn.textContent = 'تم النسخ ✓';
        btn.classList.add('is-done');
        setTimeout(function () {
          btn.textContent = 'نسخ';
          btn.classList.remove('is-done');
        }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(function () {});
      } else {
        var ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); done(); } catch (err) {}
        document.body.removeChild(ta);
      }
    });
  });

  /* ------------------------------------------------------------------ */
  /* Screenshot lightbox                                                */
  /* ------------------------------------------------------------------ */
  var lb = document.getElementById('lightbox');
  var lbImg = document.getElementById('lightbox-img');
  var lbClose = document.getElementById('lightbox-close');

  function openLB(src, alt) {
    if (!lb || !lbImg) return;
    lbImg.src = src;
    lbImg.alt = alt || '';
    lb.classList.add('is-open');
    lb.setAttribute('aria-hidden', 'false');
    if (lenis) lenis.stop();
    document.body.style.overflow = 'hidden';
  }
  function closeLB() {
    if (!lb) return;
    lb.classList.remove('is-open');
    lb.setAttribute('aria-hidden', 'true');
    if (lenis) lenis.start();
    document.body.style.overflow = '';
  }

  Array.prototype.slice.call(document.querySelectorAll('.shot__frame')).forEach(function (frame) {
    frame.addEventListener('click', function () {
      var img = frame.querySelector('img');
      if (img) openLB(img.currentSrc || img.src, img.alt);
    });
  });
  if (lb) lb.addEventListener('click', function (e) { if (e.target === lb) closeLB(); });
  if (lbClose) lbClose.addEventListener('click', closeLB);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeLB(); });

  /* ------------------------------------------------------------------ */
  /* Hero intro entrance                                                */
  /* ------------------------------------------------------------------ */
  if (hasGSAP && !reduce) {
    var titleLines = document.querySelectorAll('.hero__title .line > span');
    var introBits = ['.hero__intro .eyebrow', '.hero__sub', '.hero__chips'];
    var tl = gsap.timeline({ delay: 0.15, defaults: { ease: 'power4.out' } });
    tl.from(titleLines, { yPercent: 118, duration: 1.15, stagger: 0.11 })
      .from(introBits, { opacity: 0, y: 18, duration: 0.8, stagger: 0.09 }, '-=0.7')
      .from('.hero__hud', { opacity: 0, y: 14, duration: 0.7 }, '-=0.5')
      .from('.hero__caption', { opacity: 0, y: 14, duration: 0.7 }, '-=0.55');
    HERO.ready = true;
  }

  /* ------------------------------------------------------------------ */
  /* Refresh ScrollTrigger once fonts/images settle                     */
  /* ------------------------------------------------------------------ */
  window.addEventListener('load', function () {
    if (hasGSAP) setTimeout(function () { ScrollTrigger.refresh(); }, 120);
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      if (hasGSAP) setTimeout(function () { ScrollTrigger.refresh(); }, 80);
    });
  }
})();
