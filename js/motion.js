(function () {
  const THEME_KEY = 'app_theme';
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const savedTheme = localStorage.getItem(THEME_KEY);
  const initialTheme = savedTheme === 'dark' || savedTheme === 'light'
    ? savedTheme
    : (prefersDark ? 'light' : 'light');

  document.documentElement.setAttribute('data-theme', initialTheme);

  const SUN_SVG = `
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <circle cx="12" cy="12" r="4"/>
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
    </svg>
  `;
  const MOON_SVG = `
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
    </svg>
  `;

  function getTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function updateToggleButtons() {
    const isDark = getTheme() === 'dark';
    document.querySelectorAll('.theme-toggle-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(isDark));
      btn.title = isDark ? 'Ganti ke Tema Siang (Cerah)' : 'Ganti ke Tema Malam (Gelap)';
      btn.innerHTML = isDark
        ? `${SUN_SVG}<span>Siang</span>`
        : `${MOON_SVG}<span>Malam</span>`;
    });
  }

  function toggleTheme() {
    const next = getTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.add('theme-transitioning');
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(THEME_KEY, next);
    updateToggleButtons();
    window.dispatchEvent(new CustomEvent('theme:changed', { detail: { theme: next } }));
    setTimeout(() => {
      document.documentElement.classList.remove('theme-transitioning');
    }, 520);
  }

  window.toggleAppTheme = toggleTheme;
  window.getAppTheme = getTheme;

  function ensureAmbientCanvas() {
    if (document.querySelector('.ambient-canvas')) return;
    const canvas = document.createElement('div');
    canvas.className = 'ambient-canvas no-print';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.innerHTML = `
      <span class="ambient-orb orb-amber"></span>
      <span class="ambient-orb orb-teal"></span>
      <span class="ambient-orb orb-sky"></span>
    `;
    document.body.insertBefore(canvas, document.body.firstChild);
  }

  function injectThemeToggle() {
    if (document.getElementById('themeToggleBtn')) {
      updateToggleButtons();
      return;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'themeToggleBtn';
    btn.className = 'theme-toggle-btn no-print';
    btn.addEventListener('click', toggleTheme);

    const topBarActions = document.querySelector('.top-bar-actions');
    const reportActions = document.querySelector('.report-actions');
    const loginCard = document.querySelector('.login-card');

    if (topBarActions) {
      const logoutBtn = topBarActions.querySelector('#topLogoutBtn');
      if (logoutBtn) {
        topBarActions.insertBefore(btn, logoutBtn);
      } else {
        topBarActions.appendChild(btn);
      }
    } else if (reportActions) {
      reportActions.insertBefore(btn, reportActions.firstChild);
    } else if (loginCard) {
      btn.classList.add('login-theme-btn');
      loginCard.appendChild(btn);
    }

    updateToggleButtons();
  }

  // Sliding pill highlight untuk segmented tabs (.tab-pills) ala Dormer
  function initSlidingTabs() {
    const containers = document.querySelectorAll('.tab-pills');
    containers.forEach((container) => {
      if (container.dataset.sliderInit === '1') return;
      container.dataset.sliderInit = '1';

      const slider = document.createElement('span');
      slider.className = 'tab-pill-slider';
      slider.setAttribute('aria-hidden', 'true');
      container.insertBefore(slider, container.firstChild);

      const moveSlider = () => {
        const active = container.querySelector('.tab-pill.active');
        if (!active) {
          slider.style.opacity = '0';
          return;
        }
        slider.style.opacity = '1';
        slider.style.width = `${active.offsetWidth}px`;
        slider.style.height = `${active.offsetHeight}px`;
        slider.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
      };

      container._moveSlider = moveSlider;
      requestAnimationFrame(moveSlider);
      window.addEventListener('resize', moveSlider);

      container.querySelectorAll('.tab-pill').forEach((pill) => {
        pill.addEventListener('click', () => {
          requestAnimationFrame(moveSlider);
        });
      });

      const mo = new MutationObserver(() => requestAnimationFrame(moveSlider));
      mo.observe(container, { attributes: true, subtree: true, attributeFilter: ['class'] });
    });
  }

  // Staggered GSAP-style spring entrance
  function applyStaggerAnimations() {
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    const targets = document.querySelectorAll(
      '.main-content .header, .main-content .card, .report-container .report-banner, .report-container .card, .login-card, .tab-pills'
    );
    targets.forEach((el, idx) => {
      const capped = Math.min(idx, 10);
      el.style.setProperty('--stagger-delay', `${capped * 45}ms`);
      el.classList.add('dormer-enter');
    });
  }

  // Count-up animasi halus pada nominal KPI tanpa mengubah teks non-Rupiah
  function attachCountUpObserver() {
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    const metricIds = [
      'totalKas', 'totalPengeluaranKas', 'totalSampah', 'totalAgustusan',
      'lapTotalKas', 'lapPengeluaranKas', 'lapTotalSampah', 'lapTotalAgustusan',
      'totalAnggaran'
    ];
    const rupiahRegex = /^(-?)Rp\s*([\d.]+)$/;
    const formatter = new Intl.NumberFormat('id-ID');
    const lastValues = new WeakMap();
    const animFrames = new WeakMap();

    function parseRupiahText(str) {
      const m = String(str || '').trim().match(rupiahRegex);
      if (!m) return null;
      const sign = m[1] === '-' ? -1 : 1;
      const digits = Number(m[2].replace(/\./g, ''));
      if (!Number.isFinite(digits)) return null;
      return sign * digits;
    }

    function runCountUp(el, fromVal, toVal) {
      const existingRaf = animFrames.get(el);
      if (existingRaf) cancelAnimationFrame(existingRaf);

      const duration = 420;
      const start = performance.now();

      const step = (now) => {
        const elapsed = now - start;
        const progress = Math.min(elapsed / duration, 1);
        // Ease out cubic
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(fromVal + (toVal - fromVal) * eased);
        const prefix = current < 0 ? '-' : '';
        el.dataset.animating = '1';
        el.textContent = `${prefix}Rp ${formatter.format(Math.abs(current))}`;
        delete el.dataset.animating;

        if (progress < 1) {
          animFrames.set(el, requestAnimationFrame(step));
        } else {
          const finalPrefix = toVal < 0 ? '-' : '';
          el.dataset.animating = '1';
          el.textContent = `${finalPrefix}Rp ${formatter.format(Math.abs(toVal))}`;
          delete el.dataset.animating;
          lastValues.set(el, toVal);
          animFrames.delete(el);
        }
      };

      animFrames.set(el, requestAnimationFrame(step));
    }

    metricIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;

      const initVal = parseRupiahText(el.textContent);
      lastValues.set(el, initVal === null ? 0 : initVal);

      const obs = new MutationObserver(() => {
        if (el.dataset.animating === '1') return;
        const nextVal = parseRupiahText(el.textContent);
        if (nextVal === null) return;
        const prevVal = lastValues.has(el) ? lastValues.get(el) : 0;
        if (prevVal === nextVal) return;
        lastValues.set(el, nextVal);
        runCountUp(el, prevVal, nextVal);
      });

      obs.observe(el, { childList: true, characterData: true, subtree: true });
    });
  }

  function initDormerMotion() {
    ensureAmbientCanvas();
    injectThemeToggle();
    initSlidingTabs();
    applyStaggerAnimations();
    attachCountUpObserver();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDormerMotion);
  } else {
    initDormerMotion();
  }
})();
