// ─── Transaction Manager ─────────────────────────────────────────────────────
// All DOM rendering uses textContent / createElement — no innerHTML on user data.
// Transactions can be deleted (balance reversal is applied automatically).

class TransactionManager {
  constructor() {
    this.transactions = [];
    this._init();
  }

  _init() {
    this._load();
    this._setupListeners();
  }

  // ── Storage ───────────────────────────────────────────────────────────────
  _storageKey() {
    const u = authManager.getCurrentUser();
    return u ? `pb_transactions_${u.id}` : null;
  }

  _load() {
    const key = this._storageKey();
    if (!key) return;
    try {
      this.transactions = JSON.parse(localStorage.getItem(key) || '[]');
    } catch {
      this.transactions = [];
    }
    this.transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  _save() {
    const key = this._storageKey();
    if (!key) return;
    localStorage.setItem(key, JSON.stringify(this.transactions));
  }

  // ── Sanitise ──────────────────────────────────────────────────────────────
  _sanitise(str) {
    return String(str || '').slice(0, 500);
  }

  // ── Event listeners ───────────────────────────────────────────────────────
  _setupListeners() {
    document.getElementById('transactionForm')?.addEventListener('submit', e => {
      e.preventDefault(); this._handleSubmit();
    });

    document.getElementById('transFilter')?.addEventListener('change', e => {
      this.displayTransactions(e.target.value);
    });
  }

  populateAccountSelect() {
    const select = document.getElementById('transAccount');
    if (!select) return;
    const accounts = window.accountManager?.accounts || [];
    select.innerHTML = '';

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Select Account';
    select.appendChild(placeholder);

    accounts.forEach(acc => {
      const opt = document.createElement('option');
      opt.value = acc.id;
      opt.textContent = `${acc.accountName} (•••• ${acc.accountNumber.slice(-4)})`;
      select.appendChild(opt);
    });
  }

  // ── Validation ────────────────────────────────────────────────────────────
  _clearErrors() {
    ['transAccount','transType','transAmount','transDate'].forEach(id => {
      const el = document.getElementById(`${id}Error`);
      if (el) el.textContent = '';
    });
    const fe = document.getElementById('transFormError');
    if (fe) { fe.textContent = ''; fe.classList.add('hidden'); }
  }

  _validate(accountId, type, amount, date) {
    let valid = true;
    if (!accountId) {
      document.getElementById('transAccountError').textContent = 'Select an account.';
      valid = false;
    }
    if (!type) {
      document.getElementById('transTypeError').textContent = 'Select a transaction type.';
      valid = false;
    }
    if (isNaN(amount) || amount <= 0) {
      document.getElementById('transAmountError').textContent = 'Enter a valid amount greater than 0.';
      valid = false;
    }
    if (!date) {
      document.getElementById('transDateError').textContent = 'Select a date.';
      valid = false;
    } else {
      const today = new Date().toISOString().split('T')[0];
      if (date > today) {
        document.getElementById('transDateError').textContent = 'Date cannot be in the future.';
        valid = false;
      }
    }
    return valid;
  }

  // ── CRUD ──────────────────────────────────────────────────────────────────
  _handleSubmit() {
    this._clearErrors();
    const accountId = document.getElementById('transAccount').value;
    const type      = document.getElementById('transType').value;
    const amount    = parseFloat(document.getElementById('transAmount').value);
    const date      = document.getElementById('transDate').value;
    const desc      = this._sanitise(document.getElementById('transDescription').value);

    if (!this._validate(accountId, type, amount, date)) return;

    if (window.accountManager) {
      const success = window.accountManager.updateAccountBalance(accountId, amount, type);
      if (!success) {
        const fe = document.getElementById('transFormError');
        fe.textContent = 'Insufficient balance for this withdrawal.';
        fe.classList.remove('hidden');
        return;
      }
    }

    const transaction = {
      id: `txn_${Date.now()}`,
      accountId, type, amount, date, description: desc,
      createdAt: new Date().toISOString()
    };

    this.transactions.unshift(transaction);
    this._save();

    document.getElementById('transactionForm').reset();
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('transDate').value = today;
    document.getElementById('transFilter').value = 'all';

    this._load();
    this.displayTransactions();
    window.showToast(`${type} of ${this._formatCurrency(amount)} recorded.`, 'success');
  }

  deleteTransaction(id) {
    const txn = this.transactions.find(t => t.id === id);
    if (!txn) return;

    window.confirmAction(
      'Delete Transaction',
      `Delete this ${txn.type} of ${this._formatCurrency(txn.amount)}? The account balance will be reversed.`,
      () => {
        if (window.accountManager) {
          window.accountManager.reverseTransaction(txn.accountId, txn.amount, txn.type);
        }
        this.transactions = this.transactions.filter(t => t.id !== id);
        this._save();
        this._load();
        this.displayTransactions();
        window.showToast('Transaction deleted and balance reversed.', 'warning');
      }
    );
  }

  // ── Display ───────────────────────────────────────────────────────────────
  displayTransactions(filter = 'all') {
    const container = document.getElementById('transactionsContainer');
    if (!container) return;
    container.innerHTML = '';

    const list = filter === 'all'
      ? this.transactions
      : this.transactions.filter(t => t.type === filter);

    if (list.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      const h = document.createElement('h3');
      h.textContent = filter === 'all' ? 'No Transactions Yet' : `No ${filter}s Found`;
      const p = document.createElement('p');
      p.textContent = 'Add your first transaction using the form.';
      empty.appendChild(h); empty.appendChild(p);
      container.appendChild(empty);
      return;
    }

    list.forEach(txn => {
      const acc = window.accountManager?.getAccountById(txn.accountId);

      const item = document.createElement('div');
      item.className = `transaction-item ${txn.type.toLowerCase()}`;

      // Header row
      const header = document.createElement('div');
      header.className = 'transaction-header';

      const typeSpan = document.createElement('span');
      typeSpan.className = 'transaction-type';
      typeSpan.textContent = txn.type;

      const amtSpan = document.createElement('span');
      amtSpan.className = `transaction-amount ${txn.type === 'Deposit' ? 'positive' : 'negative'}`;
      amtSpan.textContent = `${txn.type === 'Deposit' ? '+' : '-'}${this._formatCurrency(txn.amount)}`;

      header.appendChild(typeSpan);
      header.appendChild(amtSpan);

      // Details
      const details = document.createElement('div');
      details.className = 'transaction-details';

      const mkP = (label, value) => {
        const p = document.createElement('p');
        const b = document.createElement('strong');
        b.textContent = label + ': ';
        p.appendChild(b);
        p.appendChild(document.createTextNode(value));
        return p;
      };

      const accName = acc
        ? `${acc.accountName} (•••• ${acc.accountNumber.slice(-4)})`
        : 'Deleted Account';
      details.appendChild(mkP('Account', accName));
      details.appendChild(mkP('Date', new Date(txn.date).toLocaleDateString('en-IN', {
        year: 'numeric', month: 'long', day: 'numeric'
      })));
      if (txn.description) {
        details.appendChild(mkP('Description', txn.description));
      }

      // Delete button
      const delBtn = document.createElement('button');
      delBtn.className = 'btn btn-danger btn-sm txn-delete-btn';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => this.deleteTransaction(txn.id));

      item.appendChild(header);
      item.appendChild(details);
      item.appendChild(delBtn);
      container.appendChild(item);
    });
  }

  _formatCurrency(val) {
    const n = parseFloat(val);
    return '₹' + (isNaN(n) ? '0.00' : n.toLocaleString('en-IN', {
      minimumFractionDigits: 2, maximumFractionDigits: 2
    }));
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.transactionManager = new TransactionManager();
  const dateEl = document.getElementById('transDate');
  if (dateEl) {
    const today = new Date().toISOString().split('T')[0];
    dateEl.value = today;
    dateEl.max = today;
  }
});
