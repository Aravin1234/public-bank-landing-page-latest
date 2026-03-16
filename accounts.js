// ─── Account Manager ─────────────────────────────────────────────────────────
// All user content is rendered via textContent (never innerHTML) to prevent XSS.
// Balance is validated before every operation; NaN is treated as 0.

class AccountManager {
  constructor() {
    this.accounts = [];
    this._editingId = null;
    this._init();
  }

  _init() {
    this._load();
    this._setupListeners();
  }

  // ── Sanitise ──────────────────────────────────────────────────────────────
  _sanitise(str) {
    return String(str || '').slice(0, 500);
  }

  // ── Storage ───────────────────────────────────────────────────────────────
  _storageKey() {
    const u = authManager.getCurrentUser();
    return u ? `pb_accounts_${u.id}` : null;
  }

  _load() {
    const key = this._storageKey();
    if (!key) return;
    try {
      this.accounts = JSON.parse(localStorage.getItem(key) || '[]');
    } catch {
      this.accounts = [];
    }
  }

  _save() {
    const key = this._storageKey();
    if (!key) return;
    localStorage.setItem(key, JSON.stringify(this.accounts));
  }

  // ── Event Listeners ───────────────────────────────────────────────────────
  _setupListeners() {
    document.getElementById('accountForm')?.addEventListener('submit', e => {
      e.preventDefault(); this._handleSubmit();
    });
    document.getElementById('cancelBtn')?.addEventListener('click', () => this._cancelEdit());
  }

  // ── Validation ────────────────────────────────────────────────────────────
  _clearErrors() {
    ['accountName','accountType','accountNumber','balance'].forEach(field => {
      const el = document.getElementById(`${field}Error`);
      if (el) el.textContent = '';
    });
    const formErr = document.getElementById('accountFormError');
    if (formErr) { formErr.textContent = ''; formErr.classList.add('hidden'); }
  }

  _validate(name, type, number, balance) {
    let valid = true;
    if (!name.trim()) {
      document.getElementById('accountNameError').textContent = 'Account name is required.';
      valid = false;
    }
    if (!type) {
      document.getElementById('accountTypeError').textContent = 'Select an account type.';
      valid = false;
    }
    if (!/^[0-9]{6,20}$/.test(number)) {
      document.getElementById('accountNumberError').textContent = 'Account number must be 6–20 digits.';
      valid = false;
    }
    if (isNaN(balance) || balance < 0) {
      document.getElementById('balanceError').textContent = 'Enter a valid balance (0 or more).';
      valid = false;
    }
    return valid;
  }

  // ── CRUD ──────────────────────────────────────────────────────────────────
  _handleSubmit() {
    this._clearErrors();
    const name    = this._sanitise(document.getElementById('accountName').value);
    const type    = document.getElementById('accountType').value;
    const number  = document.getElementById('accountNumber').value.trim();
    const balance = parseFloat(document.getElementById('balance').value);
    const desc    = this._sanitise(document.getElementById('description').value);

    if (!this._validate(name, type, number, balance)) return;

    // Duplicate account number check (excluding self when editing)
    const duplicate = this.accounts.find(a =>
      a.accountNumber === number && a.id !== this._editingId
    );
    if (duplicate) {
      document.getElementById('accountNumberError').textContent = 'That account number already exists.';
      return;
    }

    if (this._editingId) {
      const idx = this.accounts.findIndex(a => a.id === this._editingId);
      if (idx !== -1) {
        this.accounts[idx] = {
          ...this.accounts[idx],
          accountName: name, accountType: type,
          accountNumber: number, balance, description: desc,
          updatedAt: new Date().toISOString()
        };
      }
      window.showToast('Account updated successfully.', 'success');
    } else {
      this.accounts.push({
        id: `acc_${Date.now()}`,
        accountName: name, accountType: type,
        accountNumber: number, balance, description: desc,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      window.showToast('Account created successfully.', 'success');
    }

    this._save();
    this._resetForm();
    this.displayAccounts();
    this.loadAccountsTable();
  }

  editAccount(id) {
    const acc = this.accounts.find(a => a.id === id);
    if (!acc) return;
    this._editingId = id;

    document.getElementById('accountId').value    = acc.id;
    document.getElementById('accountName').value  = acc.accountName;
    document.getElementById('accountType').value  = acc.accountType;
    document.getElementById('accountNumber').value = acc.accountNumber;
    document.getElementById('balance').value      = acc.balance;
    document.getElementById('description').value  = acc.description || '';

    document.getElementById('formTitle').textContent = 'Edit Account';
    document.getElementById('submitBtn').textContent = 'Update Account';
    document.getElementById('cancelBtn').classList.remove('hidden');

    document.querySelector('.crud-form')?.scrollIntoView({ behavior: 'smooth' });
  }

  deleteAccount(id) {
    window.confirmAction(
      'Delete Account',
      'Are you sure you want to delete this account? This cannot be undone.',
      () => {
        this.accounts = this.accounts.filter(a => a.id !== id);
        this._save();
        this.displayAccounts();
        this.loadAccountsTable();
        window.showToast('Account deleted.', 'warning');
      }
    );
  }

  _cancelEdit() {
    this._editingId = null;
    this._resetForm();
  }

  _resetForm() {
    document.getElementById('accountForm').reset();
    document.getElementById('accountId').value = '';
    document.getElementById('formTitle').textContent = 'Create New Account';
    document.getElementById('submitBtn').textContent = 'Create Account';
    document.getElementById('cancelBtn').classList.add('hidden');
    this._editingId = null;
    this._clearErrors();
  }

  // ── Display: Account Status page ──────────────────────────────────────────
  displayAccounts() {
    this._load();
    const user = authManager.getCurrentUser();

    // Primary account card area
    const cardsEl = document.getElementById('primaryAccountCards');
    if (cardsEl) {
      cardsEl.innerHTML = '';
      if (this.accounts.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        const h = document.createElement('h3');
        h.textContent = 'No Accounts Yet';
        const p = document.createElement('p');
        p.textContent = 'Create your first account in the Manage Accounts section.';
        empty.appendChild(h);
        empty.appendChild(p);
        cardsEl.appendChild(empty);
      } else {
        this.accounts.forEach(acc => {
          const card = this._buildAccountCard(acc, user);
          cardsEl.appendChild(card);
        });
      }
    }

    // All accounts list
    const container = document.getElementById('accountsContainer');
    if (!container) return;
    container.innerHTML = '';

    if (this.accounts.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      const h = document.createElement('h3');
      h.textContent = 'No Accounts Found';
      const p = document.createElement('p');
      p.textContent = 'Create your first account to get started.';
      empty.appendChild(h); empty.appendChild(p);
      container.appendChild(empty);
      return;
    }

    this.accounts.forEach(acc => {
      const item = document.createElement('div');
      item.className = 'account-item';

      const info = document.createElement('div');
      info.className = 'account-item-info';

      const h4 = document.createElement('h4');
      h4.textContent = acc.accountName;

      const pType = document.createElement('p');
      pType.innerHTML = '<strong>Type:</strong> ';
      pType.appendChild(document.createTextNode(acc.accountType));

      const pNum = document.createElement('p');
      pNum.innerHTML = '<strong>Account Number:</strong> ';
      pNum.appendChild(document.createTextNode('•••• ' + acc.accountNumber.slice(-4)));

      info.appendChild(h4); info.appendChild(pType); info.appendChild(pNum);

      const balDiv = document.createElement('div');
      balDiv.className = 'account-item-balance';
      const balSpan = document.createElement('div');
      balSpan.className = 'balance';
      balSpan.textContent = this._formatCurrency(acc.balance);

      balDiv.appendChild(balSpan);
      item.appendChild(info);
      item.appendChild(balDiv);
      container.appendChild(item);
    });
  }

  _buildAccountCard(acc, user) {
    const card = document.createElement('div');
    card.className = 'account-card';

    const header = document.createElement('div');
    header.className = 'card-header';

    const h3 = document.createElement('h3');
    h3.textContent = acc.accountName;

    const typeBadge = document.createElement('span');
    typeBadge.className = 'account-type';
    typeBadge.textContent = acc.accountType;

    header.appendChild(h3); header.appendChild(typeBadge);

    const body = document.createElement('div');
    body.className = 'card-body';

    const balInfo = document.createElement('div');
    balInfo.className = 'balance-info';
    const balLabel = document.createElement('p');
    balLabel.className = 'balance-label';
    balLabel.textContent = 'Account Balance';
    const balAmt = document.createElement('p');
    balAmt.className = 'balance-amount';
    balAmt.textContent = this._formatCurrency(acc.balance);
    balInfo.appendChild(balLabel); balInfo.appendChild(balAmt);

    const details = document.createElement('div');
    details.className = 'account-details';

    const mkRow = (label, value, mask = false) => {
      const p = document.createElement('p');
      const b = document.createElement('strong');
      b.textContent = label + ': ';
      p.appendChild(b);
      p.appendChild(document.createTextNode(mask ? '•••• ' + value.slice(-4) : value));
      return p;
    };

    details.appendChild(mkRow('Account No.', acc.accountNumber, true));
    if (user) details.appendChild(mkRow('Holder', user.username));

    const statusRow = document.createElement('p');
    statusRow.innerHTML = '<strong>Status:</strong> ';
    const badge = document.createElement('span');
    badge.className = 'status-badge active';
    badge.textContent = 'Active';
    statusRow.appendChild(badge);
    details.appendChild(statusRow);

    body.appendChild(balInfo); body.appendChild(details);
    card.appendChild(header); card.appendChild(body);
    return card;
  }

  // ── Display: Manage Accounts table ────────────────────────────────────────
  loadAccountsTable() {
    this._load();
    const tbody = document.getElementById('accountsTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (this.accounts.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.style.textAlign = 'center';
      td.style.padding = '40px';
      td.style.color = 'var(--text-secondary)';
      td.textContent = 'No accounts found. Create one using the form.';
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    this.accounts.forEach(acc => {
      const tr = document.createElement('tr');

      const mkTd = (text) => {
        const td = document.createElement('td');
        td.textContent = text;
        return td;
      };

      tr.appendChild(mkTd(acc.accountName));
      tr.appendChild(mkTd(acc.accountType));

      const tdNum = document.createElement('td');
      tdNum.textContent = '•••• ' + acc.accountNumber.slice(-4);
      tr.appendChild(tdNum);

      const tdBal = document.createElement('td');
      const strong = document.createElement('strong');
      strong.textContent = this._formatCurrency(acc.balance);
      tdBal.appendChild(strong);
      tr.appendChild(tdBal);

      const tdActions = document.createElement('td');
      tdActions.className = 'action-buttons';

      const editBtn = document.createElement('button');
      editBtn.className = 'btn btn-success btn-sm';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => this.editAccount(acc.id));

      const delBtn = document.createElement('button');
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => this.deleteAccount(acc.id));

      tdActions.appendChild(editBtn);
      tdActions.appendChild(delBtn);
      tr.appendChild(tdActions);
      tbody.appendChild(tr);
    });
  }

  // ── Balance update (called by TransactionManager) ─────────────────────────
  updateAccountBalance(id, amount, type) {
    const acc = this.accounts.find(a => a.id === id);
    if (!acc) return false;

    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) return false;

    if (type === 'Deposit') {
      acc.balance = parseFloat((acc.balance + amt).toFixed(2));
    } else if (type === 'Withdrawal') {
      if (acc.balance < amt) return false;
      acc.balance = parseFloat((acc.balance - amt).toFixed(2));
    } else {
      return false;
    }

    acc.updatedAt = new Date().toISOString();
    this._save();
    this.displayAccounts();
    this.loadAccountsTable();
    return true;
  }

  reverseTransaction(id, amount, type) {
    // Reverse a previously applied transaction (for delete)
    const reverse = type === 'Deposit' ? 'Withdrawal' : 'Deposit';
    return this.updateAccountBalance(id, amount, reverse);
  }

  getAccountById(id) {
    return this.accounts.find(a => a.id === id) || null;
  }

  _formatCurrency(val) {
    const n = parseFloat(val);
    return '₹' + (isNaN(n) ? '0.00' : n.toLocaleString('en-IN', {
      minimumFractionDigits: 2, maximumFractionDigits: 2
    }));
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.accountManager = new AccountManager();
});
