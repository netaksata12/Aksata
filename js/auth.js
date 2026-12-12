(function () {
  const scriptEl = document.currentScript;
  const loginPath = (scriptEl && scriptEl.dataset && scriptEl.dataset.login) || 'LOGIN/login.html';

  if (localStorage.getItem('auth_logged_in') !== 'true') {
    window.location.replace(loginPath);
  }
})();
