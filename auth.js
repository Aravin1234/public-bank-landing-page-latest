// ─── Auth Manager ───────────────────────────────────────────────────────────
// Uses Web Crypto SHA-256 to hash passwords before storing.
// Sessions are kept in sessionStorage (cleared on tab close) instead of
// localStorage so the session cannot be forged between browser sessions.

class AuthManager {
  constructor() {
    this.currentUser = null;
    this._init();
  }

  async _init() {
    const raw = sessionStorage.getItem('currentUser');
    const isIndex = window.location.pathname.includes('index.html') || window.location.pathname.endsWith('/');
    const isDashboard = window.location.pathname.includes('dashboard.html');

    if (raw && isIndex) {
      window.location.href = 'dashboard.html';
      return;
    }
    if (!raw && isDashboard) {
      window.location.href = 'index.html';
      return;
    }
    if (raw) {
      this.currentUser = JSON.parse(raw);
    }

    this._setupListeners();
  }

  _setupListeners() {
    // Toggle forms
    document.getElementById('showRegister')?.addEventListener('click', e => {
      e.preventDefault(); this._toggle();
    });
    document.getElementById('showLogin')?.addEventListener('click', e => {
      e.preventDefault(); this._toggle();
    });

    // Login submit
    document.getElementById('loginForm')?.addEventListener('submit', e => {
      e.preventDefault(); this._handleLogin();
    });

    // Register submit
    document.getElementById('registerForm')?.addEventListener('submit', e => {
      e.preventDefault(); this._handleRegister();
    });

    // Logout
    document.getElementById('logoutBtn')?.addEventListener('click', () => this._handleLogout());

    // Display greeting
    const greet = document.getElementById('currentUser');
    if (greet && this.currentUser) {
      greet.textContent = `Hi, ${this.currentUser.username}`;
    }

    // Password visibility toggles
    document.querySelectorAll('.toggle-password').forEach(btn => {
      btn.addEventListener('click', () => {
        const inp = document.getElementById(btn.dataset.target);
        if (!inp) return;
        inp.type = inp.type === 'password' ? 'text' : 'password';
        btn.setAttribute('aria-pressed', inp.type === 'text');
      });
    });
  }

  _toggle() {
    document.getElementById('loginPanel')?.classList.toggle('hidden');
    document.getElementById('registerPanel')?.classList.toggle('hidden');
    this._clearErrors();
  }

  _clearErrors() {
    document.querySelectorAll('.field-error').forEach(el => el.textContent = '');
    document.querySelectorAll('.form-error').forEach(el => {
      el.textContent = '';
      el.classList.add('hidden');
    });
  }

  // ── SHA-256 hash ──────────────────────────────────────────────────────────
  async _hash(str) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // ── Sanitise text to prevent XSS ─────────────────────────────────────────
  _sanitise(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ── Validate email ────────────────────────────────────────────────────────
  _validEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  // ── User storage ──────────────────────────────────────────────────────────
  _getUsers() {
    try {
      return JSON.parse(localStorage.getItem('pb_users') || '[]');
    } catch {
      return [];
    }
  }

  _saveUsers(users) {
    localStorage.setItem('pb_users', JSON.stringify(users));
  }

  // ── Login ─────────────────────────────────────────────────────────────────
  async _handleLogin() {
    this._clearErrors();
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;

    let valid = true;
    if (!username) {
      document.getElementById('loginUsernameError').textContent = 'Username is required.';
      valid = false;
    }
    if (!password) {
      document.getElementById('loginPasswordError').textContent = 'Password is required.';
      valid = false;
    }
    if (!valid) return;

    const hashed = await this._hash(password);
    const users = this._getUsers();
    const user = users.find(u => u.username === username && u.passwordHash === hashed);

    if (user) {
      // Store only non-sensitive fields in session
      const session = { id: user.id, username: user.username, email: user.email };
      this.currentUser = session;
      sessionStorage.setItem('currentUser', JSON.stringify(session));
      window.location.href = 'dashboard.html';
    } else {
      const errEl = document.getElementById('loginError');
      errEl.textContent = 'Incorrect username or password.';
      errEl.classList.remove('hidden');
    }
  }

  // ── Register ──────────────────────────────────────────────────────────────
  async _handleRegister() {
    this._clearErrors();
    const username = document.getElementById('regUsername').value.trim();
    const email    = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPassword').value;
    const confirm  = document.getElementById('regConfirm').value;

    let valid = true;
    if (username.length < 3) {
      document.getElementById('regUsernameError').textContent = 'Username must be at least 3 characters.';
      valid = false;
    }
    if (!this._validEmail(email)) {
      document.getElementById('regEmailError').textContent = 'Enter a valid email address.';
      valid = false;
    }
    if (password.length < 6) {
      document.getElementById('regPasswordError').textContent = 'Password must be at least 6 characters.';
      valid = false;
    }
    if (password !== confirm) {
      document.getElementById('regConfirmError').textContent = 'Passwords do not match.';
      valid = false;
    }
    if (!valid) return;

    const users = this._getUsers();
    if (users.find(u => u.username.toLowerCase() === username.toLowerCase())) {
      document.getElementById('regUsernameError').textContent = 'That username is already taken.';
      return;
    }
    if (users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
      document.getElementById('regEmailError').textContent = 'An account with that email already exists.';
      return;
    }

    const passwordHash = await this._hash(password);
    const newUser = {
      id: `user_${Date.now()}`,
      username,
      email,
      passwordHash,
      createdAt: new Date().toISOString()
    };
    users.push(newUser);
    this._saveUsers(users);

    const session = { id: newUser.id, username: newUser.username, email: newUser.email };
    this.currentUser = session;
    sessionStorage.setItem('currentUser', JSON.stringify(session));
    window.location.href = 'dashboard.html';
  }

  // ── Logout ────────────────────────────────────────────────────────────────
  _handleLogout() {
    sessionStorage.removeItem('currentUser');
    window.location.href = 'index.html';
  }

  getCurrentUser() {
    return this.currentUser;
  }
}

// Initialise immediately — the constructor handles async internally
const authManager = new AuthManager();
