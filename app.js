(() => {
  'use strict';

  const ACTIVE_ID_KEY = 'bajetbeli_active_budget_id';
  const BUDGETS_FALLBACK_KEY = 'bajetbeli_budgets_v2';
  const RESTAURANTS_KEY = 'bajetbeli_restaurants_v1';
  const THEME_KEY = 'bajetbeli_theme';
  const DB_NAME = 'bajetbeli_db';
  const DB_VERSION = 1;
  const STORE_NAME = 'sessions';

  /* ===== Theme Management ===== */
  function loadTheme() {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'light' || t === 'dark' || t === 'high-contrast' ? t : 'high-contrast';
  }

  function applyTheme(nextTheme) {
    const valid = nextTheme === 'light' || nextTheme === 'dark' || nextTheme === 'high-contrast' ? nextTheme : 'high-contrast';
    document.documentElement.setAttribute('data-theme', valid);
    try {
      localStorage.setItem(THEME_KEY, valid);
    } catch {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', valid === 'light' ? '#F8FAFC' : valid === 'dark' ? '#0F172A' : '#000000');
    }
    document.querySelectorAll('.theme-btn[data-set-theme]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.setTheme === valid));
    });
  }

  /* ===== Utility & Integer Cents Math ===== */
  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseCents(raw) {
    if (raw === null || raw === undefined) return null;
    const cleaned = String(raw).trim().replace(',', '.');
    if (cleaned === '') return null;
    const n = Number(cleaned);
    if (!Number.isFinite(n) || n < 0) return null;
    return Math.round(n * 100);
  }

  function formatRM(cents) {
    const num = Number(cents) || 0;
    const sign = num < 0 ? '-' : '';
    const abs = Math.abs(num);
    return `${sign}RM ${(abs / 100).toFixed(2)}`;
  }

  function formatCentsInput(cents) {
    const num = Math.max(0, Number(cents) || 0);
    return num === 0 ? '' : (num / 100).toFixed(2);
  }

  function formatTimeHHMMSS(date = new Date()) {
    return date.toLocaleTimeString('ms-MY', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatBudgetDate(dateStr) {
    if (!dateStr) return '';
    try {
      const [y, m, d] = String(dateStr).split('-').map(Number);
      if (y && m && d) {
        return new Date(y, m - 1, d).toLocaleDateString('ms-MY', {
          day: 'numeric',
          month: 'short',
          year: 'numeric'
        });
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  }

  function formatDateDisplay(iso) {
    try {
      return new Date(iso).toLocaleString('ms-MY', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return iso || '';
    }
  }

  function defaultBudgetTitle() {
    const d = new Date();
    const dateStr = d.toLocaleDateString('ms-MY', { day: 'numeric', month: 'short', year: 'numeric' });
    return `Belian ${dateStr}`;
  }

  /* ===== IndexedDB Storage (with localStorage fallback) ===== */
  function openDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('IndexedDB tidak disokong'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function loadFallbackBudgets() {
    try {
      const raw = localStorage.getItem(BUDGETS_FALLBACK_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveFallbackBudgets(list) {
    try {
      localStorage.setItem(BUDGETS_FALLBACK_KEY, JSON.stringify(list));
    } catch {}
  }

  function parsePercent(raw) {
    if (raw === null || raw === undefined) return 0;
    const cleaned = String(raw).trim().replace(',', '.');
    if (cleaned === '') return 0;
    const n = Number(cleaned);
    if (!Number.isFinite(n) || n < 0) return null;
    return Math.min(100, Math.round(n * 100) / 100);
  }

  function loadRestaurants() {
    try {
      const raw = localStorage.getItem(RESTAURANTS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.map((r) => ({
        id: r.id || uid('rst'),
        name: String(r.name || 'Kedai Makan'),
        taxPct: Math.max(0, Number(r.taxPct) || 0),
        servicePct: Math.max(0, Number(r.servicePct) || 0),
        otherLabel: String(r.otherLabel || 'Caj Lain'),
        otherCents: Math.max(0, Number(r.otherCents) || 0),
        updatedAt: r.updatedAt || new Date().toISOString()
      }));
    } catch {
      return [];
    }
  }

  function saveRestaurants(list) {
    try {
      localStorage.setItem(RESTAURANTS_KEY, JSON.stringify(list));
    } catch {}
  }

  function upsertRestaurant(data) {
    const cleanName = String(data.name || '').trim();
    if (!cleanName) return;
    const existingIdx = restaurants.findIndex(
      (r) => (data.id && r.id === data.id) || r.name.toLowerCase() === cleanName.toLowerCase()
    );
    const record = {
      id: existingIdx >= 0 ? restaurants[existingIdx].id : uid('rst'),
      name: cleanName,
      taxPct: Math.max(0, Number(data.taxPct) || 0),
      servicePct: Math.max(0, Number(data.servicePct) || 0),
      otherLabel: String(data.otherLabel || 'Caj Lain').trim() || 'Caj Lain',
      otherCents: Math.max(0, Number(data.otherCents) || 0),
      updatedAt: new Date().toISOString()
    };
    if (existingIdx >= 0) restaurants[existingIdx] = record;
    else restaurants.unshift(record);
    saveRestaurants(restaurants);
  }

  function normalizeBudget(b) {
    const created = b.createdAt || b.savedAt || new Date().toISOString();
    const mode = b.mode === 'dining' ? 'dining' : 'retail';
    const c = b.charges || {};
    return {
      id: b.id || uid('bgt'),
      title: String(b.title || 'Bajet'),
      budgetDate: b.budgetDate || String(created).slice(0, 10) || todayISO(),
      budgetCents: Math.max(0, Number(b.budgetCents) || 0),
      mode,
      charges: {
        restaurantName: String(c.restaurantName || ''),
        taxPct: Math.max(0, Number(c.taxPct) || 0),
        servicePct: Math.max(0, Number(c.servicePct) || 0),
        otherLabel: String(c.otherLabel || 'Caj Lain'),
        otherCents: Math.max(0, Number(c.otherCents) || 0)
      },
      createdAt: created,
      updatedAt: b.updatedAt || b.savedAt || created,
      items: Array.isArray(b.items)
        ? b.items.map((it) => ({
            id: it.id || uid('itm'),
            name: String(it.name || ''),
            hasPrice: typeof it.hasPrice === 'boolean' ? it.hasPrice : Number(it.unitPriceCents) > 0,
            unitPriceCents: Math.max(0, Number(it.unitPriceCents) || 0),
            qty: Math.max(1, Number(it.qty) || 1),
            checked: Boolean(it.checked)
          }))
        : []
    };
  }

  async function dbGetAllBudgets() {
    try {
      const db = await openDB();
      const rows = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => reject(req.error);
      });
      const normalized = rows.map(normalizeBudget);
      normalized.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      saveFallbackBudgets(normalized);
      return normalized;
    } catch {
      const rows = loadFallbackBudgets().map(normalizeBudget);
      rows.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      return rows;
    }
  }

  async function dbPutBudget(budget) {
    const clean = normalizeBudget(budget);
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(clean);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {}
    const list = loadFallbackBudgets().filter((b) => b.id !== clean.id);
    list.unshift(clean);
    saveFallbackBudgets(list);
  }

  async function dbDeleteBudget(id) {
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {}
    saveFallbackBudgets(loadFallbackBudgets().filter((b) => b.id !== id));
  }

  /* ===== State ===== */
  let budgets = [];
  let restaurants = loadRestaurants();
  let activeBudgetId = localStorage.getItem(ACTIVE_ID_KEY) || null;
  let activeTab = 'active';
  let deferredInstallPrompt = null;
  let lastDeleted = null;

  function getActiveBudget() {
    if (!activeBudgetId) return null;
    return budgets.find((b) => b.id === activeBudgetId) || null;
  }

  function setActiveBudgetId(id) {
    activeBudgetId = id || null;
    try {
      if (activeBudgetId) localStorage.setItem(ACTIVE_ID_KEY, activeBudgetId);
      else localStorage.removeItem(ACTIVE_ID_KEY);
    } catch {}
  }

  async function persistBudget(budget) {
    if (!budget) return;
    const now = new Date();
    budget.updatedAt = now.toISOString();
    await dbPutBudget(budget);
    const statusEl = document.getElementById('draft-status-text');
    if (statusEl) statusEl.textContent = `Auto-Simpan • ${formatTimeHHMMSS(now)}`;
  }

  function applyDiningCharges(subtotalCents, mode, charges) {
    if (mode !== 'dining' || !charges) {
      return { serviceCents: 0, taxCents: 0, otherCents: 0, totalCents: subtotalCents };
    }
    const serviceCents = Math.round((subtotalCents * (Number(charges.servicePct) || 0)) / 100);
    const taxCents = Math.round((subtotalCents * (Number(charges.taxPct) || 0)) / 100);
    const otherCents = subtotalCents > 0 ? (Number(charges.otherCents) || 0) : 0;
    return {
      serviceCents,
      taxCents,
      otherCents,
      totalCents: subtotalCents + serviceCents + taxCents + otherCents
    };
  }

  function computeTotals(budgetCents, items, mode = 'retail', charges = null) {
    let confirmedSubtotalCents = 0;
    let estimatedSubtotalCents = 0;

    (items || []).forEach((it) => {
      if (!it.hasPrice) return;
      const line = (Number(it.unitPriceCents) || 0) * (Number(it.qty) || 1);
      estimatedSubtotalCents += line;
      if (it.checked) confirmedSubtotalCents += line;
    });

    const confirmed = applyDiningCharges(confirmedSubtotalCents, mode, charges);
    const estimated = applyDiningCharges(estimatedSubtotalCents, mode, charges);

    const confirmedSpentCents = confirmed.totalCents;
    const estimatedSpentCents = estimated.totalCents;
    const remainingCents = budgetCents - confirmedSpentCents;
    const estRemainingCents = budgetCents - estimatedSpentCents;

    let status = 'safe';
    let pctUsed = 0;

    if (budgetCents <= 0) {
      if (confirmedSpentCents > 0) {
        status = 'over';
        pctUsed = 100;
      } else {
        status = 'safe';
        pctUsed = 0;
      }
    } else {
      pctUsed = Math.min(100, Math.max(0, Math.round((confirmedSpentCents / budgetCents) * 100)));
      const remainingRatio = remainingCents / budgetCents;
      if (remainingCents < 0) status = 'over';
      else if (remainingRatio <= 0.25) status = 'warn';
      else status = 'safe';
    }

    return {
      confirmedSubtotalCents,
      confirmedServiceCents: confirmed.serviceCents,
      confirmedTaxCents: confirmed.taxCents,
      confirmedOtherCents: confirmed.otherCents,
      confirmedSpentCents,
      remainingCents,
      estimatedSubtotalCents,
      estimatedSpentCents,
      estRemainingCents,
      status,
      pctUsed
    };
  }

  /* ===== DOM Refs ===== */
  const noBudgetStateEl = document.getElementById('no-budget-state');
  const activeDashboardEl = document.getElementById('active-dashboard');
  const inactiveQuickWrap = document.getElementById('inactive-budgets-quick');
  const inactiveQuickList = document.getElementById('inactive-budgets-list');
  const activeBudgetNameEl = document.getElementById('active-budget-name');
  const activeBudgetDateEl = document.getElementById('active-budget-date');

  const inputBudget = document.getElementById('input-budget');
  const displaySpent = document.getElementById('display-spent');
  const displayRemaining = document.getElementById('display-remaining');
  const displayEstSpent = document.getElementById('display-est-spent');
  const displayEstRemaining = document.getElementById('display-est-remaining');
  const diningChargesStrip = document.getElementById('dining-charges-strip');
  const restaurantsListEl = document.getElementById('restaurants-list');
  const summaryCard = document.getElementById('summary-card');
  const warningBadge = document.getElementById('budget-warning-badge');
  const progressBar = document.getElementById('budget-progressbar');
  const progressFill = document.getElementById('budget-progress-fill');
  const progressPctText = document.getElementById('progress-pct-text');
  const itemCountText = document.getElementById('item-count-text');
  const checkedSummary = document.getElementById('checked-summary');
  const itemsListEl = document.getElementById('items-list');

  const formAddItem = document.getElementById('form-add-item');
  const inputItemName = document.getElementById('input-item-name');
  const inputItemPrice = document.getElementById('input-item-price');
  const inputItemQty = document.getElementById('input-item-qty');

  const viewActive = document.getElementById('view-active');
  const viewBudgets = document.getElementById('view-budgets');
  const viewSettings = document.getElementById('view-settings');
  const tabBtnActive = document.getElementById('tab-btn-active');
  const tabBtnBudgets = document.getElementById('tab-btn-budgets');
  const tabBtnSettings = document.getElementById('tab-btn-settings');
  const budgetsCountBadge = document.getElementById('budgets-count-badge');
  const budgetsListEl = document.getElementById('budgets-list');

  const modalOverlay = document.getElementById('modal-overlay');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const toastContainer = document.getElementById('toast-container');

  /* ===== UI Helpers ===== */
  function showToast(message, options = {}) {
    const el = document.createElement('div');
    el.className = 'toast';

    const span = document.createElement('span');
    span.textContent = message;
    el.appendChild(span);

    if (options.undoAction) {
      const undoBtn = document.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'toast-undo-btn';
      undoBtn.textContent = 'Buat Asal';
      undoBtn.addEventListener('click', () => {
        options.undoAction();
        el.remove();
      });
      el.appendChild(undoBtn);
    }

    toastContainer.appendChild(el);
    setTimeout(() => {
      if (el.isConnected) el.remove();
    }, options.duration || 4000);
  }

  function openModal(title, html) {
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalOverlay.hidden = false;
  }

  function closeModal() {
    modalOverlay.hidden = true;
    modalBody.innerHTML = '';
  }

  function switchTab(tab) {
    activeTab = tab;
    viewActive.hidden = tab !== 'active';
    viewBudgets.hidden = tab !== 'budgets';
    viewSettings.hidden = tab !== 'settings';

    tabBtnActive.classList.toggle('active', tab === 'active');
    tabBtnBudgets.classList.toggle('active', tab === 'budgets');
    tabBtnSettings.classList.toggle('active', tab === 'settings');

    tabBtnActive.setAttribute('aria-selected', String(tab === 'active'));
    tabBtnBudgets.setAttribute('aria-selected', String(tab === 'budgets'));
    tabBtnSettings.setAttribute('aria-selected', String(tab === 'settings'));
  }

  /* ===== Render Functions ===== */
  function renderActiveView() {
    const active = getActiveBudget();

    if (!active) {
      noBudgetStateEl.hidden = false;
      activeDashboardEl.hidden = true;

      if (budgets.length > 0) {
        inactiveQuickWrap.hidden = false;
        inactiveQuickList.innerHTML = budgets
          .slice(0, 5)
          .map((b) => {
            const { remainingCents } = computeTotals(b.budgetCents, b.items, b.mode, b.charges);
            const icon = b.mode === 'dining' ? '🍽️' : '🚀';
            return `
              <button type="button" class="btn btn-secondary btn-add-full" data-action="activate-budget" data-id="${escapeHtml(b.id)}">
                ${icon} ${escapeHtml(b.title)} (${formatRM(remainingCents)} baki)
              </button>
            `;
          })
          .join('');
      } else {
        inactiveQuickWrap.hidden = true;
        inactiveQuickList.innerHTML = '';
      }
      return;
    }

    noBudgetStateEl.hidden = true;
    activeDashboardEl.hidden = false;
    activeBudgetNameEl.textContent = active.mode === 'dining'
      ? `🍽️ ${active.title}`
      : active.title;
    activeBudgetDateEl.textContent = `📅 ${formatBudgetDate(active.budgetDate)}`;
    if (document.activeElement !== inputBudget) {
      inputBudget.value = formatCentsInput(active.budgetCents);
    }

    renderSummary(active);
    renderItems(active);
  }

  function renderSummary(active) {
    const {
      confirmedSubtotalCents,
      confirmedServiceCents,
      confirmedTaxCents,
      confirmedOtherCents,
      confirmedSpentCents,
      remainingCents,
      estimatedSpentCents,
      estRemainingCents,
      status,
      pctUsed
    } = computeTotals(active.budgetCents, active.items, active.mode, active.charges);

    displaySpent.textContent = formatRM(confirmedSpentCents);
    displayRemaining.textContent = formatRM(remainingCents);
    displayEstSpent.textContent = formatRM(estimatedSpentCents);
    displayEstRemaining.textContent = formatRM(estRemainingCents);
    displayEstRemaining.classList.toggle('is-over', estRemainingCents < 0);

    if (active.mode === 'dining') {
      const c = active.charges || {};
      const rows = [
        `<div class="charges-row"><span>Subtotal Sah</span><strong>${formatRM(confirmedSubtotalCents)}</strong></div>`
      ];
      if ((c.servicePct || 0) > 0) {
        rows.push(`<div class="charges-row"><span>Servis (${c.servicePct}%)</span><strong>${formatRM(confirmedServiceCents)}</strong></div>`);
      }
      if ((c.taxPct || 0) > 0) {
        rows.push(`<div class="charges-row"><span>Cukai / Tax (${c.taxPct}%)</span><strong>${formatRM(confirmedTaxCents)}</strong></div>`);
      }
      if ((c.otherCents || 0) > 0) {
        rows.push(`<div class="charges-row"><span>${escapeHtml(c.otherLabel || 'Caj Lain')}</span><strong>${formatRM(confirmedOtherCents)}</strong></div>`);
      }
      diningChargesStrip.hidden = false;
      diningChargesStrip.innerHTML = `
        <div class="charges-strip-head">
          <span class="charges-strip-title">🍽️ ${escapeHtml(c.restaurantName || 'Kedai Makan')}</span>
          <button type="button" class="btn btn-sm btn-secondary" data-action="edit-budget" data-id="${escapeHtml(active.id)}" style="min-height:36px;padding:0.2rem 0.6rem;font-size:0.82rem;">⚙️ Caj</button>
        </div>
        ${rows.join('')}
      `;
    } else {
      diningChargesStrip.hidden = true;
      diningChargesStrip.innerHTML = '';
    }

    summaryCard.classList.remove('status-safe', 'status-warn', 'status-over');
    summaryCard.classList.add(`status-${status}`);

    warningBadge.hidden = status !== 'over';
    progressFill.style.width = `${pctUsed}%`;
    progressBar.setAttribute('aria-valuenow', String(pctUsed));

    if (active.budgetCents <= 0) {
      progressPctText.textContent = confirmedSpentCents > 0 ? 'Tiada bajet ditetapkan' : 'Tetapkan bajet di atas';
    } else {
      progressPctText.textContent = `${pctUsed}% sah digunakan`;
    }

    const totalQty = active.items.reduce((sum, it) => sum + (Number(it.qty) || 1), 0);
    const noPriceCount = active.items.filter((it) => !it.hasPrice).length;
    itemCountText.textContent = noPriceCount > 0
      ? `${active.items.length} jenis (${noPriceCount} belum berharga)`
      : `${active.items.length} jenis (${totalQty} unit)`;

    const checkedCount = active.items.filter((it) => it.checked).length;
    checkedSummary.textContent = `${checkedCount}/${active.items.length} dalam troli`;
  }

  function renderItems(active) {
    if (active.items.length === 0) {
      itemsListEl.innerHTML = `
        <div class="empty-state">
          Belum ada barang dimasukkan.<br />
          Taip nama barang (harga boleh isi kemudian) untuk mula!
        </div>
      `;
      return;
    }

    itemsListEl.innerHTML = active.items
      .map((item) => {
        const subtotal = item.hasPrice ? (Number(item.unitPriceCents) || 0) * (Number(item.qty) || 1) : 0;
        return `
          <article class="item-card ${item.checked ? 'is-checked' : ''}" data-item-id="${escapeHtml(item.id)}">
            <div class="item-row-top">
              <input
                type="checkbox"
                class="item-checkbox"
                data-action="toggle-check"
                data-id="${escapeHtml(item.id)}"
                ${item.checked ? 'checked' : ''}
                aria-label="Tandakan ${escapeHtml(item.name)} sudah masuk troli"
              />
              <div class="item-name" data-action="edit-item" data-id="${escapeHtml(item.id)}" title="Ketik untuk sunting">
                ${escapeHtml(item.name)}
              </div>
            </div>

            <div class="item-row-mid">
              ${item.hasPrice
                ? `<span class="item-meta">${formatRM(item.unitPriceCents)} × ${item.qty}</span>
                   <span class="item-subtotal">${formatRM(subtotal)}</span>`
                : `<span class="item-meta">Kuantiti: ${item.qty}</span>
                   <span class="badge-noprice">Belum ada harga</span>`
              }
            </div>

            <div class="item-row-actions">
              <button
                type="button"
                class="btn btn-sm ${item.hasPrice ? 'btn-secondary' : 'btn-primary'}"
                data-action="edit-item"
                data-id="${escapeHtml(item.id)}"
              >${item.hasPrice ? '✏️ Sunting' : '💰 Masuk Harga'}</button>
              <button
                type="button"
                class="btn btn-sm btn-danger"
                data-action="delete-item"
                data-id="${escapeHtml(item.id)}"
                aria-label="Padam ${escapeHtml(item.name)}"
              >🗑️ Padam</button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderBudgetsList() {
    budgetsCountBadge.textContent = String(budgets.length);

    if (budgets.length === 0) {
      budgetsListEl.innerHTML = `
        <div class="empty-state">
          Belum ada bajet dicipta.<br />
          Tekan <strong>+ Cipta Bajet Baru</strong> di atas untuk mula.
        </div>
      `;
      return;
    }

    const sorted = [...budgets].sort((a, b) => {
      if (a.id === activeBudgetId) return -1;
      if (b.id === activeBudgetId) return 1;
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });

    budgetsListEl.innerHTML = sorted
      .map((b) => {
        const isCurrent = b.id === activeBudgetId;
        const {
          confirmedSpentCents,
          remainingCents,
          estimatedSpentCents,
          estRemainingCents,
          status
        } = computeTotals(b.budgetCents, b.items, b.mode, b.charges);
        const badgeClass = status === 'over' ? 'badge-over' : status === 'warn' ? 'badge-warn' : 'badge-safe';
        const badgeText = status === 'over' ? 'Melebihi Bajet' : status === 'warn' ? 'Hampir Had' : 'Dalam Bajet';
        const diningBadge = b.mode === 'dining'
          ? `<span class="badge badge-neutral">🍽️ ${escapeHtml(b.charges?.restaurantName || 'Kedai Makan')}</span>`
          : '';

        return `
          <article class="saved-card ${isCurrent ? 'is-active-budget' : ''}" data-budget-id="${escapeHtml(b.id)}">
            <div class="saved-top">
              <div class="saved-badges">
                ${isCurrent ? '<span class="badge badge-safe">● Aktif Sekarang</span>' : '<span class="badge badge-neutral">Tidak Aktif</span>'}
                <span class="badge ${badgeClass}">${badgeText}</span>
                ${diningBadge}
              </div>
              <h3 class="saved-title">${escapeHtml(b.title)}</h3>
              <div class="saved-date">📅 ${escapeHtml(formatBudgetDate(b.budgetDate))} • ${b.items.length} barang</div>
            </div>

            <div class="saved-stats">
              <div class="stat-row">
                <span class="stat-label">Bajet Asal</span>
                <span class="stat-val">${formatRM(b.budgetCents)}</span>
              </div>
              <div class="stat-row">
                <span class="stat-label">Belanja Sah (Troli)</span>
                <span class="stat-val">${formatRM(confirmedSpentCents)}</span>
              </div>
              <div class="stat-row">
                <span class="stat-label">Baki Sah</span>
                <span class="stat-val ${remainingCents < 0 ? 'is-over' : ''}">${formatRM(remainingCents)}</span>
              </div>
              <div class="stat-row">
                <span class="stat-label">Anggaran Belanja / Baki</span>
                <span class="stat-val ${estRemainingCents < 0 ? 'is-over' : ''}">${formatRM(estimatedSpentCents)} / ${formatRM(estRemainingCents)}</span>
              </div>
            </div>

            <div class="saved-actions">
              ${isCurrent
                ? `<button type="button" class="btn btn-sm btn-secondary" data-action="deactivate-budget">⏸️ Tutup</button>`
                : `<button type="button" class="btn btn-sm btn-primary" data-action="activate-budget" data-id="${escapeHtml(b.id)}">🚀 Aktifkan</button>`
              }
              <button type="button" class="btn btn-sm btn-secondary" data-action="edit-budget" data-id="${escapeHtml(b.id)}">✏️ Sunting</button>
              <button type="button" class="btn btn-sm btn-secondary" data-action="copy-whatsapp" data-id="${escapeHtml(b.id)}">💬 WhatsApp</button>
              <button type="button" class="btn btn-sm btn-secondary" data-action="export-csv" data-id="${escapeHtml(b.id)}">📄 CSV</button>
              <button type="button" class="btn btn-sm btn-danger" data-action="confirm-delete-budget" data-id="${escapeHtml(b.id)}">🗑️ Padam</button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderRestaurantsList() {
    if (!restaurantsListEl) return;
    if (restaurants.length === 0) {
      restaurantsListEl.innerHTML = `
        <div class="empty-state">
          Belum ada kedai makan tersimpan.<br />
          Tambah kedai di sini atau semasa mencipta bajet Kedai Makan.
        </div>
      `;
      return;
    }

    restaurantsListEl.innerHTML = restaurants
      .map((r) => `
        <article class="saved-card">
          <div class="saved-top">
            <h3 class="saved-title">🍽️ ${escapeHtml(r.name)}</h3>
            <div class="saved-date">
              Tax: ${r.taxPct}% • Servis: ${r.servicePct}%${r.otherCents > 0 ? ` • ${escapeHtml(r.otherLabel || 'Caj Lain')}: ${formatRM(r.otherCents)}` : ''}
            </div>
          </div>
          <div class="saved-actions">
            <button type="button" class="btn btn-sm btn-secondary" data-action="edit-restaurant" data-id="${escapeHtml(r.id)}">✏️ Sunting</button>
            <button type="button" class="btn btn-sm btn-danger" data-action="delete-restaurant" data-id="${escapeHtml(r.id)}">🗑️ Padam</button>
          </div>
        </article>
      `)
      .join('');
  }

  function renderAll() {
    renderActiveView();
    renderBudgetsList();
    renderRestaurantsList();
  }

  /* ===== Modals ===== */
  function buildDiningFieldsHTML(mode, charges = {}, saveChecked = true) {
    const c = charges || {};
    const isDining = mode === 'dining';
    return `
      <div class="field">
        <span class="field-label">Jenis Bajet</span>
        <div class="mode-selector" role="group" aria-label="Jenis Bajet">
          <button type="button" class="mode-btn ${!isDining ? 'active' : ''}" data-action="select-budget-mode" data-mode="retail">🛒 Belian Biasa</button>
          <button type="button" class="mode-btn ${isDining ? 'active' : ''}" data-action="select-budget-mode" data-mode="dining">🍽️ Kedai Makan</button>
        </div>
        <input type="hidden" id="modal-budget-mode" name="mode" value="${isDining ? 'dining' : 'retail'}" />
      </div>

      <div id="modal-dining-box" class="dining-box" ${isDining ? '' : 'hidden'}>
        ${restaurants.length > 0 ? `
          <div class="field">
            <label class="field-label" for="select-saved-restaurant">Pilih Kedai Tersimpan</label>
            <select id="select-saved-restaurant" class="input">
              <option value="">-- Kedai Baru / Isi Manual --</option>
              ${restaurants.map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)} (Tax ${r.taxPct}%, Servis ${r.servicePct}%)</option>`).join('')}
            </select>
          </div>
        ` : ''}
        <div class="field">
          <label class="field-label" for="modal-restaurant-name">Nama Kedai Makan</label>
          <input id="modal-restaurant-name" class="input" name="restaurantName" type="text" value="${escapeHtml(c.restaurantName || '')}" placeholder="Contoh: Secret Recipe / Nando's" />
        </div>
        <div class="entry-pair">
          <div class="field field-price">
            <label class="field-label" for="modal-tax-pct">Cukai / Tax (%)</label>
            <input id="modal-tax-pct" class="input" name="taxPct" type="text" inputmode="decimal" value="${c.taxPct ? String(c.taxPct) : ''}" placeholder="6" />
          </div>
          <div class="field field-qty">
            <label class="field-label" for="modal-service-pct">Servis (%)</label>
            <input id="modal-service-pct" class="input" name="servicePct" type="text" inputmode="decimal" value="${c.servicePct ? String(c.servicePct) : ''}" placeholder="10" />
          </div>
        </div>
        <div class="entry-pair">
          <div class="field field-price">
            <label class="field-label" for="modal-other-cents">Caj Lain (RM)</label>
            <input id="modal-other-cents" class="input" name="otherAmount" type="text" inputmode="decimal" value="${c.otherCents ? (c.otherCents / 100).toFixed(2) : ''}" placeholder="0.00" />
          </div>
          <div class="field field-qty">
            <label class="field-label" for="modal-other-label">Label Caj Lain</label>
            <input id="modal-other-label" class="input" name="otherLabel" type="text" value="${escapeHtml(c.otherLabel || 'Caj Lain')}" placeholder="Bungkus / Tip" />
          </div>
        </div>
        <label class="checkbox-row">
          <input type="checkbox" class="item-checkbox" name="saveRestaurant" ${saveChecked ? 'checked' : ''} />
          <span>💾 Simpan kedai &amp; % tax ini untuk guna semula</span>
        </label>
      </div>
    `;
  }

  function wireDiningModalControls() {
    const modeInput = document.getElementById('modal-budget-mode');
    const diningBox = document.getElementById('modal-dining-box');
    const sel = document.getElementById('select-saved-restaurant');

    modalBody.querySelectorAll('[data-action="select-budget-mode"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.mode === 'dining' ? 'dining' : 'retail';
        if (modeInput) modeInput.value = nextMode;
        if (diningBox) diningBox.hidden = nextMode !== 'dining';
        modalBody.querySelectorAll('[data-action="select-budget-mode"]').forEach((b) => {
          b.classList.toggle('active', b.dataset.mode === nextMode);
        });
      });
    });

    sel?.addEventListener('change', () => {
      const r = restaurants.find((x) => x.id === sel.value);
      if (!r) return;
      const nameEl = document.getElementById('modal-restaurant-name');
      const taxEl = document.getElementById('modal-tax-pct');
      const svcEl = document.getElementById('modal-service-pct');
      const othAmtEl = document.getElementById('modal-other-cents');
      const othLblEl = document.getElementById('modal-other-label');
      if (nameEl) nameEl.value = r.name;
      if (taxEl) taxEl.value = r.taxPct ? String(r.taxPct) : '';
      if (svcEl) svcEl.value = r.servicePct ? String(r.servicePct) : '';
      if (othAmtEl) othAmtEl.value = r.otherCents ? (r.otherCents / 100).toFixed(2) : '';
      if (othLblEl) othLblEl.value = r.otherLabel || 'Caj Lain';

      const titleEl = document.getElementById('create-budget-title');
      if (titleEl && titleEl.value.startsWith('Belian ')) {
        titleEl.value = `Makan: ${r.name}`;
      }
    });
  }

  function openCreateBudgetModal() {
    openModal('Cipta Bajet Baru', `
      <form id="form-create-budget" class="entry-form">
        ${buildDiningFieldsHTML('retail', {}, true)}
        <div class="field">
          <label class="field-label" for="create-budget-title">Tajuk Bajet *</label>
          <input id="create-budget-title" class="input" name="title" type="text" required value="${escapeHtml(defaultBudgetTitle())}" placeholder="Contoh: Makan Malam / Lotus's" />
        </div>
        <div class="entry-pair">
          <div class="field field-price">
            <label class="field-label" for="create-budget-amount">Jumlah Bajet (RM) *</label>
            <input id="create-budget-amount" class="input" name="amount" type="text" inputmode="decimal" required placeholder="Contoh: 150.00" />
          </div>
          <div class="field field-qty">
            <label class="field-label" for="create-budget-date">Tarikh</label>
            <input id="create-budget-date" class="input" name="budgetDate" type="date" value="${escapeHtml(todayISO())}" />
          </div>
        </div>
        <p class="section-sub">Bajet ini akan menjadi bajet aktif tunggal anda. Bajet terdahulu disimpan selamat di tab Bajet.</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Batal</button>
          <button type="submit" class="btn btn-primary">🚀 Cipta &amp; Aktifkan</button>
        </div>
      </form>
    `);
    wireDiningModalControls();
    setTimeout(() => {
      document.getElementById('create-budget-amount')?.focus();
    }, 30);
  }

  function openEditBudgetModal(id) {
    const b = budgets.find((x) => x.id === id);
    if (!b) return;

    openModal('Sunting Bajet', `
      <form id="form-edit-budget" class="entry-form">
        <input type="hidden" name="budgetId" value="${escapeHtml(b.id)}" />
        ${buildDiningFieldsHTML(b.mode, b.charges, false)}
        <div class="field">
          <label class="field-label" for="edit-budget-title">Tajuk Bajet *</label>
          <input id="edit-budget-title" class="input" name="title" type="text" required value="${escapeHtml(b.title)}" />
        </div>
        <div class="entry-pair">
          <div class="field field-price">
            <label class="field-label" for="edit-budget-amount">Jumlah Bajet (RM) *</label>
            <input id="edit-budget-amount" class="input" name="amount" type="text" inputmode="decimal" required value="${(b.budgetCents / 100).toFixed(2)}" />
          </div>
          <div class="field field-qty">
            <label class="field-label" for="edit-budget-date">Tarikh</label>
            <input id="edit-budget-date" class="input" name="budgetDate" type="date" value="${escapeHtml(b.budgetDate || todayISO())}" />
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Batal</button>
          <button type="submit" class="btn btn-primary">💾 Simpan Perubahan</button>
        </div>
      </form>
    `);
    wireDiningModalControls();
    setTimeout(() => {
      document.getElementById('edit-budget-title')?.focus();
    }, 30);
  }

  function openRestaurantModal(id = null) {
    const r = id ? restaurants.find((x) => x.id === id) : null;
    openModal(r ? 'Sunting Kedai Makan' : 'Tambah Kedai Makan', `
      <form id="form-restaurant" class="entry-form">
        <input type="hidden" name="restaurantId" value="${escapeHtml(r?.id || '')}" />
        <div class="field">
          <label class="field-label" for="rst-name">Nama Kedai Makan *</label>
          <input id="rst-name" class="input" name="name" type="text" required value="${escapeHtml(r?.name || '')}" placeholder="Contoh: Secret Recipe" />
        </div>
        <div class="entry-pair">
          <div class="field field-price">
            <label class="field-label" for="rst-tax">Cukai / Tax (%)</label>
            <input id="rst-tax" class="input" name="taxPct" type="text" inputmode="decimal" value="${r?.taxPct ? String(r.taxPct) : ''}" placeholder="6" />
          </div>
          <div class="field field-qty">
            <label class="field-label" for="rst-svc">Servis (%)</label>
            <input id="rst-svc" class="input" name="servicePct" type="text" inputmode="decimal" value="${r?.servicePct ? String(r.servicePct) : ''}" placeholder="10" />
          </div>
        </div>
        <div class="entry-pair">
          <div class="field field-price">
            <label class="field-label" for="rst-oth-amt">Caj Lain (RM)</label>
            <input id="rst-oth-amt" class="input" name="otherAmount" type="text" inputmode="decimal" value="${r?.otherCents ? (r.otherCents / 100).toFixed(2) : ''}" placeholder="0.00" />
          </div>
          <div class="field field-qty">
            <label class="field-label" for="rst-oth-lbl">Label Caj Lain</label>
            <input id="rst-oth-lbl" class="input" name="otherLabel" type="text" value="${escapeHtml(r?.otherLabel || 'Caj Lain')}" placeholder="Bungkus / Tip" />
          </div>
        </div>
        <p class="section-sub">Perubahan di sini hanya untuk sesi baharu dan tidak mengubah rekod bajet lepas.</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Batal</button>
          <button type="submit" class="btn btn-primary">💾 Simpan Kedai</button>
        </div>
      </form>
    `);
    setTimeout(() => {
      document.getElementById('rst-name')?.focus();
    }, 30);
  }

  function openEditItemModal(id) {
    const active = getActiveBudget();
    const item = active?.items.find((it) => it.id === id);
    if (!item) return;

    openModal(item.hasPrice ? 'Sunting Barang' : 'Masukkan Harga Barang', `
      <form id="form-edit-item" class="entry-form">
        <input type="hidden" name="itemId" value="${escapeHtml(item.id)}" />
        <div class="field">
          <label class="field-label" for="edit-item-name">Nama Barang *</label>
          <input id="edit-item-name" class="input" name="name" type="text" required value="${escapeHtml(item.name)}" />
        </div>
        <div class="entry-pair">
          <div class="field field-price">
            <label class="field-label" for="edit-item-price">Harga RM (Pilihan)</label>
            <input id="edit-item-price" class="input" name="price" type="text" inputmode="decimal" placeholder="0.00" value="${item.hasPrice ? (item.unitPriceCents / 100).toFixed(2) : ''}" />
          </div>
          <div class="field field-qty">
            <label class="field-label" for="edit-item-qty">Kuantiti</label>
            <input id="edit-item-qty" class="input" name="qty" type="number" inputmode="numeric" min="1" max="999" required value="${item.qty}" />
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan</button>
        </div>
      </form>
    `);

    setTimeout(() => {
      const target = item.hasPrice
        ? document.getElementById('edit-item-name')
        : document.getElementById('edit-item-price');
      target?.focus();
    }, 30);
  }

  /* ===== Export & Clipboard ===== */
  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportBudgetCSV(budget) {
    const esc = (val) => {
      const str = String(val ?? '');
      return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const {
      confirmedSubtotalCents,
      confirmedServiceCents,
      confirmedTaxCents,
      confirmedOtherCents,
      confirmedSpentCents,
      remainingCents,
      estimatedSpentCents,
      estRemainingCents
    } = computeTotals(budget.budgetCents, budget.items, budget.mode, budget.charges);
    const c = budget.charges || {};
    const rows = [
      ['Bajet', budget.title],
      ['Jenis', budget.mode === 'dining' ? `Kedai Makan (${c.restaurantName || '-'})` : 'Belian Biasa'],
      ['Tarikh', formatBudgetDate(budget.budgetDate)],
      ['Bajet Asal (RM)', (budget.budgetCents / 100).toFixed(2)],
      ['Subtotal Sah (RM)', (confirmedSubtotalCents / 100).toFixed(2)],
      ...(budget.mode === 'dining'
        ? [
            [`Servis (${c.servicePct || 0}%)`, (confirmedServiceCents / 100).toFixed(2)],
            [`Cukai / Tax (${c.taxPct || 0}%)`, (confirmedTaxCents / 100).toFixed(2)],
            [c.otherLabel || 'Caj Lain', (confirmedOtherCents / 100).toFixed(2)]
          ]
        : []),
      ['Belanja Sah (RM)', (confirmedSpentCents / 100).toFixed(2)],
      ['Baki Sah (RM)', (remainingCents / 100).toFixed(2)],
      ['Anggaran Belanja (RM)', (estimatedSpentCents / 100).toFixed(2)],
      ['Anggaran Baki (RM)', (estRemainingCents / 100).toFixed(2)],
      [],
      ['Nama Barang', 'Harga Seunit (RM)', 'Kuantiti', 'Jumlah (RM)', 'Status']
    ];
    budget.items.forEach((it) => {
      const unitStr = it.hasPrice ? (it.unitPriceCents / 100).toFixed(2) : 'Belum ada harga';
      const subStr = it.hasPrice ? ((it.unitPriceCents * it.qty) / 100).toFixed(2) : '0.00';
      rows.push([
        it.name,
        unitStr,
        String(it.qty),
        subStr,
        it.checked ? 'Dalam Troli' : 'Belum Diambil'
      ]);
    });
    const csv = '\uFEFF' + rows.map((r) => r.map(esc).join(',')).join('\n');
    const safeName = budget.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'bajetbeli';
    downloadFile(`${safeName}.csv`, csv, 'text/csv;charset=utf-8');
    showToast('Fail CSV berjaya dimuat turun.');
  }

  async function copyWhatsAppSummary(budget) {
    const {
      confirmedSubtotalCents,
      confirmedServiceCents,
      confirmedTaxCents,
      confirmedOtherCents,
      confirmedSpentCents,
      remainingCents,
      estimatedSpentCents,
      estRemainingCents
    } = computeTotals(budget.budgetCents, budget.items, budget.mode, budget.charges);
    const c = budget.charges || {};
    const diningLines = budget.mode === 'dining'
      ? [
          `🍽️ Kedai: ${c.restaurantName || 'Kedai Makan'}`,
          `• Subtotal Sah: ${formatRM(confirmedSubtotalCents)}`,
          ...(c.servicePct > 0 ? [`• Servis (${c.servicePct}%): ${formatRM(confirmedServiceCents)}`] : []),
          ...(c.taxPct > 0 ? [`• Cukai/Tax (${c.taxPct}%): ${formatRM(confirmedTaxCents)}`] : []),
          ...(c.otherCents > 0 ? [`• ${c.otherLabel || 'Caj Lain'}: ${formatRM(confirmedOtherCents)}`] : [])
        ]
      : [];

    const lines = [
      `🛒 *${budget.title}*`,
      `📅 ${formatBudgetDate(budget.budgetDate)}`,
      `━━━━━━━━━━━━━━`,
      ...budget.items.map((it, idx) => {
        const tick = it.checked ? '✅' : '⬜';
        return it.hasPrice
          ? `${tick} ${idx + 1}. ${it.name} (${formatRM(it.unitPriceCents)} × ${it.qty}) = *${formatRM(it.unitPriceCents * it.qty)}*`
          : `${tick} ${idx + 1}. ${it.name} (× ${it.qty}) — _Belum ada harga_`;
      }),
      `━━━━━━━━━━━━━━`,
      ...diningLines,
      `💰 Bajet Asal: ${formatRM(budget.budgetCents)}`,
      `🧾 Belanja Sah: *${formatRM(confirmedSpentCents)}*`,
      `💵 Baki Sah: *${formatRM(remainingCents)}*`,
      `📊 Anggaran Belanja: ${formatRM(estimatedSpentCents)} | Anggaran Baki: ${formatRM(estRemainingCents)}`
    ];
    const text = lines.join('\n');

    try {
      await navigator.clipboard.writeText(text);
      showToast('Ringkasan WhatsApp disalin ke papan keratan!');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('Ringkasan WhatsApp disalin!');
    }
  }

  /* ===== Event Listeners ===== */
  tabBtnActive.addEventListener('click', () => switchTab('active'));
  tabBtnBudgets.addEventListener('click', () => switchTab('budgets'));
  tabBtnSettings.addEventListener('click', () => switchTab('settings'));

  document.getElementById('btn-create-budget-empty').addEventListener('click', openCreateBudgetModal);
  document.getElementById('btn-create-budget-tab').addEventListener('click', openCreateBudgetModal);
  document.getElementById('btn-edit-active-budget').addEventListener('click', () => {
    const active = getActiveBudget();
    if (active) openEditBudgetModal(active.id);
  });

  document.getElementById('btn-deactivate-budget').addEventListener('click', () => {
    setActiveBudgetId(null);
    renderAll();
    showToast('Bajet ditutup.');
  });

  inputBudget.addEventListener('input', async () => {
    const active = getActiveBudget();
    if (!active) return;
    const raw = inputBudget.value.trim();
    const cents = raw === '' ? 0 : parseCents(raw);
    if (cents === null) return;
    active.budgetCents = cents;
    renderSummary(active);
    renderBudgetsList();
    await persistBudget(active);
  });

  inputBudget.addEventListener('blur', () => {
    const active = getActiveBudget();
    if (active) inputBudget.value = formatCentsInput(active.budgetCents);
  });

  document.getElementById('btn-qty-minus').addEventListener('click', () => {
    const cur = Math.max(1, parseInt(inputItemQty.value, 10) || 1);
    inputItemQty.value = String(Math.max(1, cur - 1));
  });

  document.getElementById('btn-qty-plus').addEventListener('click', () => {
    const cur = Math.max(1, parseInt(inputItemQty.value, 10) || 1);
    inputItemQty.value = String(Math.min(999, cur + 1));
  });

  formAddItem.addEventListener('submit', async (e) => {
    e.preventDefault();
    const active = getActiveBudget();
    if (!active) return;

    const name = inputItemName.value.trim();
    const rawPrice = inputItemPrice.value.trim();
    const qty = Math.max(1, Math.min(999, parseInt(inputItemQty.value, 10) || 1));

    if (!name) {
      showToast('Sila masukkan nama barang.');
      inputItemName.focus();
      return;
    }

    let hasPrice = false;
    let unitPriceCents = 0;
    if (rawPrice !== '') {
      const parsed = parseCents(rawPrice);
      if (parsed === null) {
        showToast('Sila masukkan harga yang sah (contoh: 12.50) atau biarkan kosong.');
        inputItemPrice.focus();
        return;
      }
      hasPrice = true;
      unitPriceCents = parsed;
    }

    active.items.unshift({
      id: uid('itm'),
      name,
      hasPrice,
      unitPriceCents,
      qty,
      checked: false
    });

    await persistBudget(active);
    renderAll();

    inputItemName.value = '';
    inputItemPrice.value = '';
    inputItemQty.value = '1';
    inputItemName.focus();
  });

  document.getElementById('btn-modal-close').addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  document.querySelectorAll('.theme-btn[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyTheme(btn.dataset.setTheme);
    });
  });

  document.getElementById('btn-add-restaurant')?.addEventListener('click', () => openRestaurantModal());

  document.getElementById('btn-export-json').addEventListener('click', () => {
    const payload = {
      app: 'BajetBeli',
      exportedAt: new Date().toISOString(),
      activeBudgetId,
      budgets,
      restaurants
    };
    downloadFile(
      `bajetbeli-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    showToast('Sandaran JSON berjaya dimuat turun.');
  });

  document.getElementById('input-import-json').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const incoming = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed.budgets)
            ? parsed.budgets
            : parsed.sessions;
        if (!Array.isArray(incoming)) throw new Error('Format tidak sah');

        let importedCount = 0;
        for (const raw of incoming) {
          if (raw && raw.title && Array.isArray(raw.items)) {
            await dbPutBudget(raw);
            importedCount += 1;
          }
        }
        if (Array.isArray(parsed.restaurants)) {
          parsed.restaurants.forEach((r) => upsertRestaurant(r));
          restaurants = loadRestaurants();
        }
        budgets = await dbGetAllBudgets();
        renderAll();
        showToast(`${importedCount} bajet berjaya diimport!`);
      } catch {
        showToast('Fail JSON tidak sah.');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  });

  document.addEventListener('click', async (e) => {
    const actEl = e.target.closest('[data-action]');
    if (!actEl) return;
    const action = actEl.dataset.action;
    const id = actEl.dataset.id;

    if (action === 'close-modal') {
      closeModal();
    } else if (action === 'activate-budget') {
      const target = budgets.find((b) => b.id === id);
      if (!target) return;
      setActiveBudgetId(target.id);
      renderAll();
      switchTab('active');
      showToast(`Bajet "${target.title}" diaktifkan!`);
    } else if (action === 'deactivate-budget') {
      setActiveBudgetId(null);
      renderAll();
      showToast('Bajet ditutup.');
    } else if (action === 'edit-budget') {
      openEditBudgetModal(id);
    } else if (action === 'edit-item') {
      openEditItemModal(id);
    } else if (action === 'delete-item') {
      const active = getActiveBudget();
      if (!active) return;
      const idx = active.items.findIndex((it) => it.id === id);
      if (idx === -1) return;
      const [removed] = active.items.splice(idx, 1);
      lastDeleted = { budgetId: active.id, item: removed, index: idx };
      await persistBudget(active);
      renderAll();
      showToast(`"${removed.name}" dipadam.`, {
        undoAction: async () => {
          if (!lastDeleted) return;
          const b = budgets.find((x) => x.id === lastDeleted.budgetId);
          if (!b) return;
          b.items.splice(Math.min(lastDeleted.index, b.items.length), 0, lastDeleted.item);
          lastDeleted = null;
          await persistBudget(b);
          renderAll();
        }
      });
    } else if (action === 'copy-whatsapp') {
      const b = budgets.find((x) => x.id === id);
      if (b) copyWhatsAppSummary(b);
    } else if (action === 'export-csv') {
      const b = budgets.find((x) => x.id === id);
      if (b) exportBudgetCSV(b);
    } else if (action === 'confirm-delete-budget') {
      const b = budgets.find((x) => x.id === id);
      if (!b) return;
      openModal('Padam Bajet?', `
        <p style="margin:0;">Padam bajet <strong>${escapeHtml(b.title)}</strong> secara kekal?</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Batal</button>
          <button type="button" class="btn btn-danger" data-action="delete-budget" data-id="${escapeHtml(b.id)}">Padam</button>
        </div>
      `);
    } else if (action === 'delete-budget') {
      await dbDeleteBudget(id);
      if (activeBudgetId === id) setActiveBudgetId(null);
      budgets = await dbGetAllBudgets();
      renderAll();
      closeModal();
      showToast('Bajet dipadam.');
    } else if (action === 'edit-restaurant') {
      openRestaurantModal(id);
    } else if (action === 'delete-restaurant') {
      restaurants = restaurants.filter((r) => r.id !== id);
      saveRestaurants(restaurants);
      renderRestaurantsList();
      showToast('Kedai makan dipadam.');
    }
  });

  document.addEventListener('change', async (e) => {
    const el = e.target;
    if (el.dataset.action === 'toggle-check') {
      const active = getActiveBudget();
      const item = active?.items.find((it) => it.id === el.dataset.id);
      if (item) {
        item.checked = el.checked;
        await persistBudget(active);
        renderAll();
      }
    }
  });

  function extractDiningFromForm(fd) {
    const mode = fd.get('mode') === 'dining' ? 'dining' : 'retail';
    if (mode !== 'dining') {
      return {
        mode: 'retail',
        charges: { restaurantName: '', taxPct: 0, servicePct: 0, otherLabel: 'Caj Lain', otherCents: 0 },
        saveRestaurant: false
      };
    }
    const taxPct = parsePercent(fd.get('taxPct'));
    const servicePct = parsePercent(fd.get('servicePct'));
    const rawOther = String(fd.get('otherAmount') || '').trim();
    const otherCents = rawOther === '' ? 0 : parseCents(rawOther);
    if (taxPct === null || servicePct === null || otherCents === null) {
      return { error: 'Sila masukkan nilai % tax, % servis, atau caj lain yang sah.' };
    }
    return {
      mode: 'dining',
      charges: {
        restaurantName: String(fd.get('restaurantName') || '').trim(),
        taxPct,
        servicePct,
        otherLabel: String(fd.get('otherLabel') || '').trim() || 'Caj Lain',
        otherCents
      },
      saveRestaurant: fd.get('saveRestaurant') === 'on'
    };
  }

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    const formId = form.getAttribute?.('id');
    if (formId === 'form-create-budget') {
      e.preventDefault();
      const fd = new FormData(form);
      const title = String(fd.get('title') || '').trim() || defaultBudgetTitle();
      const amountCents = parseCents(fd.get('amount'));
      const budgetDate = String(fd.get('budgetDate') || '').trim() || todayISO();

      if (amountCents === null || String(fd.get('amount') || '').trim() === '') {
        showToast('Sila tetapkan jumlah bajet (contoh: 150.00).');
        document.getElementById('create-budget-amount')?.focus();
        return;
      }

      const dining = extractDiningFromForm(fd);
      if (dining.error) {
        showToast(dining.error);
        return;
      }

      if (dining.mode === 'dining' && dining.saveRestaurant && dining.charges.restaurantName) {
        upsertRestaurant({
          name: dining.charges.restaurantName,
          taxPct: dining.charges.taxPct,
          servicePct: dining.charges.servicePct,
          otherLabel: dining.charges.otherLabel,
          otherCents: dining.charges.otherCents
        });
      }

      const newBudget = normalizeBudget({
        id: uid('bgt'),
        title,
        budgetDate,
        budgetCents: amountCents,
        mode: dining.mode,
        charges: dining.charges,
        items: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      budgets.unshift(newBudget);
      await dbPutBudget(newBudget);
      setActiveBudgetId(newBudget.id);
      closeModal();
      renderAll();
      switchTab('active');
      showToast(`Bajet "${title}" dicipta dan diaktifkan!`);
    } else if (formId === 'form-edit-budget') {
      e.preventDefault();
      const fd = new FormData(form);
      const id = String(fd.get('budgetId') || '');
      const title = String(fd.get('title') || '').trim();
      const amountCents = parseCents(fd.get('amount'));
      const budgetDate = String(fd.get('budgetDate') || '').trim() || todayISO();

      if (!title) {
        showToast('Sila masukkan tajuk bajet.');
        return;
      }
      if (amountCents === null || String(fd.get('amount') || '').trim() === '') {
        showToast('Sila masukkan jumlah bajet yang sah.');
        return;
      }

      const dining = extractDiningFromForm(fd);
      if (dining.error) {
        showToast(dining.error);
        return;
      }

      if (dining.mode === 'dining' && dining.saveRestaurant && dining.charges.restaurantName) {
        upsertRestaurant({
          name: dining.charges.restaurantName,
          taxPct: dining.charges.taxPct,
          servicePct: dining.charges.servicePct,
          otherLabel: dining.charges.otherLabel,
          otherCents: dining.charges.otherCents
        });
      }

      const b = budgets.find((x) => x.id === id);
      if (b) {
        b.title = title;
        b.budgetCents = amountCents;
        b.budgetDate = budgetDate;
        b.mode = dining.mode;
        b.charges = dining.charges;
        await persistBudget(b);
        renderAll();
        closeModal();
        showToast('Bajet dikemas kini.');
      }
    } else if (formId === 'form-restaurant') {
      e.preventDefault();
      const fd = new FormData(form);
      const id = String(fd.get('restaurantId') || '');
      const name = String(fd.get('name') || '').trim();
      const taxPct = parsePercent(fd.get('taxPct'));
      const servicePct = parsePercent(fd.get('servicePct'));
      const rawOther = String(fd.get('otherAmount') || '').trim();
      const otherCents = rawOther === '' ? 0 : parseCents(rawOther);
      const otherLabel = String(fd.get('otherLabel') || '').trim() || 'Caj Lain';

      if (!name) {
        showToast('Sila masukkan nama kedai makan.');
        return;
      }
      if (taxPct === null || servicePct === null || otherCents === null) {
        showToast('Sila masukkan nilai % tax, % servis, atau caj lain yang sah.');
        return;
      }

      // Only updates saved restaurant presets for future sessions — NEVER touches past budgets!
      upsertRestaurant({ id: id || null, name, taxPct, servicePct, otherLabel, otherCents });
      renderRestaurantsList();
      closeModal();
      showToast(`Kedai "${name}" disimpan untuk sesi akan datang.`);
    } else if (formId === 'form-edit-item') {
      e.preventDefault();
      const active = getActiveBudget();
      if (!active) return;

      const fd = new FormData(form);
      const id = String(fd.get('itemId') || '');
      const name = String(fd.get('name') || '').trim();
      const rawPrice = String(fd.get('price') || '').trim();
      const qty = Math.max(1, Math.min(999, parseInt(String(fd.get('qty') || '1'), 10) || 1));

      if (!name) {
        showToast('Sila masukkan nama barang.');
        return;
      }

      let hasPrice = false;
      let unitPriceCents = 0;
      if (rawPrice !== '') {
        const parsed = parseCents(rawPrice);
        if (parsed === null) {
          showToast('Sila masukkan harga yang sah.');
          return;
        }
        hasPrice = true;
        unitPriceCents = parsed;
      }

      const item = active.items.find((it) => it.id === id);
      if (item) {
        item.name = name;
        item.hasPrice = hasPrice;
        item.unitPriceCents = unitPriceCents;
        item.qty = qty;
        await persistBudget(active);
        renderAll();
        closeModal();
        showToast('Barang dikemas kini.');
      }
    }
  });

  /* ===== PWA Install & Service Worker ===== */
  const btnInstall = document.getElementById('btn-install');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });

  btnInstall.addEventListener('click', async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      return;
    }
    openModal('Pasang ke Skrin Utama', `
      <p style="margin:0;">Anda boleh memasang <strong>BajetBeli</strong> sebagai aplikasi di skrin utama telefon anda:</p>
      <ul style="margin:0;padding-left:1.25rem;display:flex;flex-direction:column;gap:0.4rem;">
        <li><strong>iPhone (Safari):</strong> Tekan ikon <em>Kongsi (Share)</em> di bahagian bawah &rarr; pilih <strong>Add to Home Screen</strong>.</li>
        <li><strong>Android (Chrome):</strong> Tekan menu (⋮) &rarr; pilih <strong>Pasang aplikasi</strong>.</li>
      </ul>
      <div class="modal-actions">
        <button type="button" class="btn btn-primary" data-action="close-modal">Faham</button>
      </div>
    `);
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  /* ===== Init ===== */
  async function init() {
    applyTheme(loadTheme());
    budgets = await dbGetAllBudgets();
    if (activeBudgetId && !budgets.some((b) => b.id === activeBudgetId)) {
      setActiveBudgetId(null);
    }
    renderAll();
  }

  init();
})();
