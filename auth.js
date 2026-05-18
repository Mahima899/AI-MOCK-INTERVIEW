// js/auth.js - Authentication Logic
const API = 'http://localhost:5000/api';

// Check if already logged in
if (localStorage.getItem('token')) {
  window.location.href = 'dashboard.html';
}

function switchTab(tab) {
  document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));

  if (tab === 'login') {
    document.querySelectorAll('.auth-tab')[0].classList.add('active');
    document.getElementById('login-tab').classList.add('active');
  } else {
    document.querySelectorAll('.auth-tab')[1].classList.add('active');
    document.getElementById('register-tab').classList.add('active');
  }
}

function showAlert(id, message, type = 'error') {
  const el = document.getElementById(id);
  el.className = `alert alert-${type}`;
  el.innerHTML = (type === 'error' ? '⚠️ ' : '✅ ') + message;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 4000);
}

async function handleLogin() {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const btn = document.getElementById('login-btn');

  if (!email || !password) {
    return showAlert('login-alert', 'Please fill in all fields.');
  }

  btn.disabled = true;
  btn.textContent = 'Signing in...';

  try {
    const res = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();

    if (data.success) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      showAlert('login-alert', 'Login successful! Redirecting...', 'success');
      setTimeout(() => window.location.href = 'dashboard.html', 1000);
    } else {
      showAlert('login-alert', data.message || 'Login failed.');
    }
  } catch (err) {
    showAlert('login-alert', 'Cannot connect to server. Make sure backend is running.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Sign In →';
  }
}

async function handleRegister() {
  const full_name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const confirm = document.getElementById('reg-confirm').value;
  const btn = document.getElementById('register-btn');

  if (!full_name || !email || !password) {
    return showAlert('register-alert', 'Please fill in all fields.');
  }

  if (password.length < 6) {
    return showAlert('register-alert', 'Password must be at least 6 characters.');
  }

  if (password !== confirm) {
    return showAlert('register-alert', 'Passwords do not match.');
  }

  btn.disabled = true;
  btn.textContent = 'Creating account...';

  try {
    const res = await fetch(`${API}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ full_name, email, password })
    });

    const data = await res.json();

    if (data.success) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      showAlert('register-alert', 'Account created! Redirecting...', 'success');
      setTimeout(() => window.location.href = 'dashboard.html', 1000);
    } else {
      showAlert('register-alert', data.message || 'Registration failed.');
    }
  } catch (err) {
    showAlert('register-alert', 'Cannot connect to server. Make sure backend is running.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Create Account →';
  }
}

// Enter key support
document.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    const loginTab = document.getElementById('login-tab');
    if (loginTab.classList.contains('active')) handleLogin();
    else handleRegister();
  }
});
