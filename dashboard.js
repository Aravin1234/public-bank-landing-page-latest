// ─── Dashboard Manager ────────────────────────────────────────────────────────
// Handles SPA navigation, mobile hamburger menu, toast notifications,
// and the confirm modal (replacing native confirm() dialogs).

class DashboardManager {
  constructor() {
    this.currentPage = 'home';
    this._init();
  }

  _init() {
    this._setupNav();
    this._setupHamburger();
    this._setupGrievanceForm();
    this.loadPage('home');
  }

  // ── Navigation ────────────────────────────────────────────────────────────
  _setupNav() {
    document.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', e => {
        e.preventDefault();
        const page = link.getAttribute('data-page');
        if (page) this.switchPage(page);
        // Close mobile menu on click
        document.getElementById('navMenu')?.classList.remove('open');
        document.getElementById('hamburger')?.setAttribute('aria-expanded', 'false');
      });
    });
  }

  switchPage(pageName) {
    if (this.currentPage === 'home' && pageName !== 'home') {
      window.carouselManager?.stopAutoPlay();
    }

    // Update nav active state
    document.querySelectorAll('.nav-link').forEach(link => {
      link.classList.toggle('active', link.getAttribute('data-page') === pageName);
    });

    // Swap visible page
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const target = document.getElementById(pageName);
    if (target) {
      target.classList.add('active');
      this.currentPage = pageName;
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      this.loadPage(pageName);
    }
  }

  loadPage(pageName) {
    switch (pageName) {
      case 'home':
        if (window.carouselManager) {
          window.carouselManager.reinit();
        } else {
          setTimeout(() => window.carouselManager?.reinit(), 150);
        }
        break;
      case 'account-status':
        window.accountManager?.displayAccounts();
        break;
      case 'manage-accounts':
        window.accountManager?.loadAccountsTable();
        break;
      case 'transactions':
        window.transactionManager?._load();
        window.transactionManager?.displayTransactions();
        window.transactionManager?.populateAccountSelect();
        break;
      case 'grievance':
        this._loadGrievanceHistory();
        break;
    }
  }

  // ── Hamburger menu ────────────────────────────────────────────────────────
  _setupHamburger() {
    const btn = document.getElementById('hamburger');
    const menu = document.getElementById('navMenu');
    if (!btn || !menu) return;

    btn.addEventListener('click', () => {
      const open = menu.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    // Close on outside click
    document.addEventListener('click', e => {
      if (!btn.contains(e.target) && !menu.contains(e.target)) {
        menu.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // ── Grievance form ────────────────────────────────────────────────────────
  _setupGrievanceForm() {
    const form = document.getElementById('grievanceForm');
    if (!form || form.dataset.bound) return;
    form.dataset.bound = '1';

    form.addEventListener('submit', e => {
      e.preventDefault();
      this._handleGrievance();
    });
  }

  _handleGrievance() {
    // Clear errors
    ['grievanceType','grievanceSubject','grievanceDescription'].forEach(id => {
      const el = document.getElementById(`${id}Error`);
      if (el) el.textContent = '';
    });

    const type    = document.getElementById('grievanceType').value;
    const subject = document.getElementById('grievanceSubject').value.trim().slice(0, 120);
    const desc    = document.getElementById('grievanceDescription').value.trim().slice(0, 1000);

    let valid = true;
    if (!type) {
      document.getElementById('grievanceTypeError').textContent = 'Select a grievance type.';
      valid = false;
    }
    if (!subject) {
      document.getElementById('grievanceSubjectError').textContent = 'Subject is required.';
      valid = false;
    }
    if (!desc) {
      document.getElementById('grievanceDescriptionError').textContent = 'Description is required.';
      valid = false;
    }
    if (!valid) return;

    const user = authManager.getCurrentUser();
    if (!user) return;

    const key = `pb_grievances_${user.id}`;
    let grievances = [];
    try { grievances = JSON.parse(localStorage.getItem(key) || '[]'); } catch {}

    const newG = {
      id: `grv_${Date.now()}`,
      type, subject, description: desc,
      status: 'Submitted',
      createdAt: new Date().toISOString()
    };
    grievances.push(newG);
    localStorage.setItem(key, JSON.stringify(grievances));

    document.getElementById('grievanceForm').reset();
    this._loadGrievanceHistory();
    window.showToast(`Grievance submitted. Reference ID: ${newG.id}`, 'success');
  }

  _loadGrievanceHistory() {
    const container = document.getElementById('grievanceHistory');
    if (!container) return;
    container.innerHTML = '';

    const user = authManager.getCurrentUser();
    if (!user) return;

    let grievances = [];
    try { grievances = JSON.parse(localStorage.getItem(`pb_grievances_${user.id}`) || '[]'); } catch {}
    if (grievances.length === 0) return;

    const h4 = document.createElement('h4');
    h4.textContent = 'Your Grievances';
    h4.style.marginTop = '24px';
    h4.style.marginBottom = '12px';
    container.appendChild(h4);

    // Show most recent 5
    [...grievances].reverse().slice(0, 5).forEach(g => {
      const item = document.createElement('div');
      item.className = 'grievance-item';

      const top = document.createElement('div');
      top.className = 'grievance-item-top';

      const subj = document.createElement('strong');
      subj.textContent = g.subject;

      const status = document.createElement('span');
      status.className = 'status-badge active';
      status.textContent = g.status;

      top.appendChild(subj);
      top.appendChild(status);

      const meta = document.createElement('p');
      meta.className = 'grievance-meta';
      meta.textContent = `${g.type} · ${new Date(g.createdAt).toLocaleDateString('en-IN')} · Ref: ${g.id}`;

      item.appendChild(top);
      item.appendChild(meta);
      container.appendChild(item);
    });
  }
}

// ── Global Toast ──────────────────────────────────────────────────────────────
window.showToast = function(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  const icon = { success: '✓', warning: '⚠', error: '✕', info: 'ℹ' }[type] || 'ℹ';
  const iconSpan = document.createElement('span');
  iconSpan.className = 'toast-icon';
  iconSpan.textContent = icon;

  const msgSpan = document.createElement('span');
  msgSpan.textContent = message;

  toast.appendChild(iconSpan);
  toast.appendChild(msgSpan);
  container.appendChild(toast);

  // Animate in
  requestAnimationFrame(() => toast.classList.add('visible'));

  // Remove after 4 seconds
  setTimeout(() => {
    toast.classList.remove('visible');
    setTimeout(() => toast.remove(), 300);
  }, 4000);
};

// ── Global Confirm Modal ──────────────────────────────────────────────────────
window.confirmAction = function(title, message, onConfirm) {
  const modal = document.getElementById('confirmModal');
  if (!modal) {
    if (confirm(message)) onConfirm();
    return;
  }
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmMessage').textContent = message;
  modal.classList.remove('hidden');

  const okBtn = document.getElementById('confirmOk');
  const cancelBtn = document.getElementById('confirmCancel');

  const cleanup = () => {
    modal.classList.add('hidden');
    okBtn.replaceWith(okBtn.cloneNode(true));
    cancelBtn.replaceWith(cancelBtn.cloneNode(true));
  };

  document.getElementById('confirmOk').addEventListener('click', () => {
    cleanup(); onConfirm();
  }, { once: true });
  document.getElementById('confirmCancel').addEventListener('click', cleanup, { once: true });
  modal.addEventListener('click', e => { if (e.target === modal) cleanup(); }, { once: true });
};

// ── Init ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  window.dashboardManager = new DashboardManager();
});
