(function () {
  const sidebar = document.querySelector('.sidebar');
  if (!sidebar) return;

  const authScript = document.querySelector('script[data-login]');
  const loginPath = (authScript && authScript.dataset.login) || 'LOGIN/login.html';

  function performLogout() {
    localStorage.removeItem('auth_logged_in');
    localStorage.removeItem('auth_user');
    window.location.replace(loginPath);
  }

  // 1. Bungkus header sidebar & tambahkan tombol collapse (PC)
  const brandTitle = sidebar.querySelector('h2');
  if (brandTitle && !sidebar.querySelector('.sidebar-header')) {
    const headerWrap = document.createElement('div');
    headerWrap.className = 'sidebar-header';
    brandTitle.parentNode.insertBefore(headerWrap, brandTitle);
    headerWrap.appendChild(brandTitle);

    const collapseBtn = document.createElement('button');
    collapseBtn.type = 'button';
    collapseBtn.id = 'sidebarCollapseBtn';
    collapseBtn.className = 'sidebar-collapse-btn no-print';
    collapseBtn.title = 'Kecilkan / Perbesar Sidebar';
    collapseBtn.setAttribute('aria-label', 'Kecilkan atau perbesar sidebar');
    collapseBtn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polyline points="15 18 9 12 15 6"></polyline>
      </svg>
    `;
    headerWrap.appendChild(collapseBtn);

    if (localStorage.getItem('sidebar_collapsed') === 'true') {
      document.body.classList.add('sidebar-collapsed');
    }

    collapseBtn.addEventListener('click', () => {
      const collapsed = document.body.classList.toggle('sidebar-collapsed');
      localStorage.setItem('sidebar_collapsed', String(collapsed));
    });
  }

  // 2. Tambahkan ikon SVG pada menu utama agar tetap informatif saat sidebar dikecilkan
  const iconMap = {
    'Dashboard': `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>`,
    'Data Warga': `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    'Input Iuran': `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/><rect x="3" y="3" width="18" height="18" rx="3"/></svg>`,
    'Hasil Iuran': `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>`,
    'Pengeluaran': `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 19V5M5 12l7-7 7 7"/><rect x="3" y="3" width="18" height="18" rx="3"/></svg>`,
    'Kas Bulanan': `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>`,
    'Iuran Sampah': `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>`,
    'Iuran Agustusan': `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15 9 22 9 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9 9 9 12 2"/></svg>`
  };

  sidebar.querySelectorAll(':scope > a.nav-link').forEach((link) => {
    const label = link.textContent.trim();
    const iconSvg = iconMap[label];
    if (iconSvg && !link.querySelector('.nav-icon')) {
      link.title = label;
      link.innerHTML = `<span class="nav-icon" aria-hidden="true">${iconSvg}</span><span class="nav-text">${label}</span>`;
    }
  });

  sidebar.querySelectorAll(':scope > .nav-group > .nav-toggle').forEach((toggleBtn) => {
    const labelSpan = toggleBtn.querySelector('span:first-child');
    const chevron = toggleBtn.querySelector('.chevron');
    if (labelSpan && !toggleBtn.querySelector('.nav-icon')) {
      const label = labelSpan.textContent.trim();
      const iconSvg = iconMap[label] || '';
      toggleBtn.title = label;
      const mainWrap = document.createElement('span');
      mainWrap.className = 'nav-toggle-main';
      mainWrap.innerHTML = `<span class="nav-icon" aria-hidden="true">${iconSvg}</span><span class="nav-text">${label}</span>`;
      toggleBtn.innerHTML = '';
      toggleBtn.appendChild(mainWrap);
      if (chevron) toggleBtn.appendChild(chevron);
    }

    toggleBtn.addEventListener('click', () => {
      const group = toggleBtn.closest('.nav-group');
      if (!group) return;

      if (document.body.classList.contains('sidebar-collapsed') && window.innerWidth > 768) {
        document.body.classList.remove('sidebar-collapsed');
        localStorage.setItem('sidebar_collapsed', 'false');
        group.classList.add('open');
        toggleBtn.setAttribute('aria-expanded', 'true');
        return;
      }

      const isOpen = group.classList.toggle('open');
      toggleBtn.setAttribute('aria-expanded', String(isOpen));
    });
  });

  // 3. Footer sidebar hanya menampilkan info user aktif
  const activeUser = localStorage.getItem('auth_user') || 'admin';
  if (!sidebar.querySelector('.sidebar-footer')) {
    const footer = document.createElement('div');
    footer.className = 'sidebar-footer no-print';
    footer.innerHTML = `
      <div class="sidebar-user" title="${activeUser}">
        <span class="sidebar-user-avatar">${activeUser.charAt(0).toUpperCase()}</span>
        <div class="sidebar-user-info">
          <div style="font-weight: 600; color: #ffffff;">${activeUser}</div>
          <div style="font-size: 0.74rem; color: #71717a;">Administrator</div>
        </div>
      </div>
    `;
    sidebar.appendChild(footer);
  }

  // 4. Pastikan Top Bar ada di semua halaman & tombol Logout berada di sisi kanan atas
  const mainContent = document.querySelector('.main-content');
  if (mainContent) {
    let topBar = mainContent.querySelector('.top-bar');
    if (!topBar) {
      topBar = document.createElement('div');
      topBar.className = 'top-bar no-print';
      topBar.innerHTML = `
        <span class="top-bar-subtitle">Sistem Manajemen Keuangan &amp; Warga Perumahan</span>
        <div class="top-bar-actions"></div>
      `;
      mainContent.insertBefore(topBar, mainContent.firstChild);
    }

    let actions = topBar.querySelector('.top-bar-actions');
    if (!actions) {
      actions = document.createElement('div');
      actions.className = 'top-bar-actions';
      topBar.appendChild(actions);
    }

    if (!actions.querySelector('#dbSyncBadge')) {
      const badge = document.createElement('span');
      badge.id = 'dbSyncBadge';
      badge.className = 'db-sync-badge';
      badge.textContent = 'DB: Lokal';
      actions.appendChild(badge);
    }

    if (!actions.querySelector('#topLogoutBtn')) {
      const topLogoutBtn = document.createElement('button');
      topLogoutBtn.type = 'button';
      topLogoutBtn.id = 'topLogoutBtn';
      topLogoutBtn.className = 'top-bar-logout';
      topLogoutBtn.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
          <polyline points="16 17 21 12 16 7"/>
          <line x1="21" y1="12" x2="9" y2="12"/>
        </svg>
        <span>Logout</span>
      `;
      topLogoutBtn.addEventListener('click', performLogout);
      actions.appendChild(topLogoutBtn);
    }
  }

  // 5. Tambahkan Mobile Topbar & Backdrop Drawer (Logout tetap di kanan atas pada mobile)
  if (!document.querySelector('.mobile-topbar')) {
    const mobileBar = document.createElement('header');
    mobileBar.className = 'mobile-topbar no-print';
    mobileBar.innerHTML = `
      <div class="mobile-topbar-left">
        <button type="button" id="mobileMenuBtn" class="mobile-menu-btn" aria-label="Buka menu navigasi">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="3" y1="6" x2="21" y2="6"/>
            <line x1="3" y1="12" x2="21" y2="12"/>
            <line x1="3" y1="18" x2="21" y2="18"/>
          </svg>
        </button>
        <span class="mobile-brand">Kas Perumahan</span>
      </div>
      <button type="button" id="mobileLogoutBtn" class="mobile-logout-btn">Logout</button>
    `;
    document.body.insertBefore(mobileBar, document.body.firstChild);

    const backdrop = document.createElement('div');
    backdrop.className = 'sidebar-backdrop no-print';
    document.body.appendChild(backdrop);

    const closeMobileMenu = () => document.body.classList.remove('sidebar-mobile-open');

    mobileBar.querySelector('#mobileMenuBtn').addEventListener('click', () => {
      document.body.classList.toggle('sidebar-mobile-open');
    });
    mobileBar.querySelector('#mobileLogoutBtn').addEventListener('click', performLogout);
    backdrop.addEventListener('click', closeMobileMenu);

    sidebar.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', closeMobileMenu);
    });
  }

  // 6. Bungkus tabel agar bisa di-scroll horizontal di mobile
  document.querySelectorAll('table').forEach((table) => {
    if (!table.parentElement.classList.contains('table-responsive')) {
      const wrapper = document.createElement('div');
      wrapper.className = 'table-responsive';
      table.parentNode.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    }
  });

  // 7. Notifikasi Toast (default durasi 3 detik = 3000ms)
  let toastTimer = null;
  window.showToast = function (message, duration = 3000, isError = false) {
    let toastEl = document.getElementById('appToast');
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'appToast';
      toastEl.className = 'app-toast no-print';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }

    toastEl.textContent = message;
    toastEl.classList.toggle('error', Boolean(isError));
    toastEl.classList.add('show');

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('show');
    }, duration);
  };

  const pendingToast = sessionStorage.getItem('pending_toast');
  if (pendingToast) {
    sessionStorage.removeItem('pending_toast');
    window.showToast(pendingToast, 3000);
  }
})();
