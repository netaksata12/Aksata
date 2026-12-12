if (localStorage.getItem('auth_logged_in') === 'true') {
  window.location.replace('../index.html');
}

const loginForm = document.getElementById('loginForm');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const togglePasswordBtn = document.getElementById('togglePassword');
const loginError = document.getElementById('loginError');

togglePasswordBtn.addEventListener('click', () => {
  const isHidden = passwordInput.type === 'password';
  passwordInput.type = isHidden ? 'text' : 'password';
});

loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const username = usernameInput.value.trim();
  const password = passwordInput.value;

  if (username === 'admin' && password === '121212') {
    localStorage.setItem('auth_logged_in', 'true');
    localStorage.setItem('auth_user', 'admin');
    window.location.replace('../index.html');
    return;
  }

  loginError.textContent = 'Username atau password salah. Silakan coba lagi.';
  loginError.style.display = 'block';
  passwordInput.value = '';
  passwordInput.focus();
});
