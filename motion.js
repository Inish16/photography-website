(function() {
  const isTouch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ----- Custom cursor ring -----
  if (!isTouch && !prefersReduced) {
    const ring = document.createElement('div');
    ring.className = 'cursor-ring';
    document.body.appendChild(ring);

    let mx = window.innerWidth / 2;
    let my = window.innerHeight / 2;
    let rx = mx, ry = my;
    let visible = false;
    let magneticEl = null;

    window.addEventListener('mousemove', (e) => {
      mx = e.clientX; my = e.clientY;
      if (!visible) { ring.classList.add('ready'); visible = true; }
    }, { passive: true });

    document.addEventListener('mouseleave', () => ring.classList.remove('ready'));
    document.addEventListener('mouseenter', () => { if (visible) ring.classList.add('ready'); });

    function tick() {
      requestAnimationFrame(tick);
      // Magnetic pull toward link/button center
      let tx = mx, ty = my;
      if (magneticEl) {
        const r = magneticEl.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        tx = mx + (cx - mx) * 0.22;
        ty = my + (cy - my) * 0.22;
      }
      rx += (tx - rx) * 0.18;
      ry += (ty - ry) * 0.18;
      ring.style.transform = 'translate(' + rx + 'px, ' + ry + 'px) translate(-50%, -50%)';
    }
    requestAnimationFrame(tick);

    document.addEventListener('mouseover', (e) => {
      const t = e.target;
      const link = t.closest('a, button, [role="button"], .thumb, .nav-btn');
      const canvas = t.closest('canvas');
      const textInput = t.closest('input[type="text"], input[type="email"], textarea');

      ring.classList.remove('hover-link', 'hover-canvas', 'hover-text');
      magneticEl = null;

      if (textInput) {
        ring.classList.add('hover-text');
      } else if (canvas) {
        ring.classList.add('hover-canvas');
      } else if (link) {
        ring.classList.add('hover-link');
        magneticEl = link;
      }
    });
    document.addEventListener('mouseout', () => {
      ring.classList.remove('hover-link', 'hover-canvas', 'hover-text');
      magneticEl = null;
    });
  }

  // ----- Page transition curtain -----
  const curtain = document.createElement('div');
  curtain.className = 'page-curtain';
  document.body.appendChild(curtain);

  function isInternalNav(a) {
    if (!a || !a.href) return false;
    if (a.target === '_blank' || a.hasAttribute('download')) return false;
    if (a.dataset.noTransition !== undefined) return false;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return false;
    try {
      const u = new URL(a.href, window.location.href);
      if (u.origin !== window.location.origin) return false;
      return u.pathname !== window.location.pathname || u.search !== window.location.search;
    } catch (e) { return false; }
  }

  if (!prefersReduced) {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (!isInternalNav(a)) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      curtain.classList.add('leaving');
      const href = a.href;
      setTimeout(() => { window.location.href = href; }, 380);
    });

    // Browser back/forward — drop any stale leaving class
    window.addEventListener('pageshow', () => {
      curtain.classList.remove('leaving');
    });
  }

  // ----- Scroll reveal -----
  // Synchronous viewport check (works without IntersectionObserver) + IO when available
  if (!prefersReduced) {
    const REVEAL_MARGIN = 60;
    function reveal() {
      document.querySelectorAll('[data-reveal]:not(.is-visible)').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight - REVEAL_MARGIN && r.bottom > REVEAL_MARGIN) {
          el.classList.add('is-visible');
        }
      });
    }
    // Initial pass on next frame so layout is settled
    requestAnimationFrame(reveal);
    setTimeout(reveal, 50);
    setTimeout(reveal, 200);

    window.addEventListener('scroll', reveal, { passive: true });
    window.addEventListener('resize', reveal, { passive: true });

    // Re-check after JS-rendered content drops in (print.js, series.js)
    if (window.MutationObserver) {
      const mo = new MutationObserver(reveal);
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }
})();
