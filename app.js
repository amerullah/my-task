(() => {
  'use strict';

  const DRAFT_KEY = 'bajetbeli_active_draft';
  const SAVED_FALLBACK_KEY = 'bajetbeli_saved_sessions';
  const THEME_KEY = 'bajetbeli_theme';
  const TEXT_SIZE_KEY = 'bajetbeli_text_size';
  const DB_NAME = 'bajetbeli_db';
  const DB_VERSION = 1;
  const STORE_NAME = 'sessions';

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

  function loadTextSize() {
    return localStorage.getItem(TEXT_SIZE_KEY) === 'large' ? 'large' : 'normal';
  }

  function applyTextSize(nextSize) {
    const valid = nextSize === 'large' ? 'large' : 'normal';
    document.documentElement.setAttribute('data-text-size', valid);
    try {
      localStorage.setItem(TEXT_SIZE_KEY, valid);
    } catch {}
    const btn = document.getElementById('btn-text-size');
    const label = document.getElementById('text-size-label');
    if (btn) btn.setAttribute('aria-pressed', String(valid === 'large'));
    if (label) label.textContent = valid === 'large' ? 'Besar' : 'Normal';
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
    if (cleaned === '') return 0;
    if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
      const n = Number(cleaned);
      if (!Number.isFinite(n) || n < 0) return null;
      return Math.round(n * 100);
    }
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
      return iso;
    }
  }

  function defaultSessionTitle() {
    const d = new Date();
    const dateStr = d.toLocaleDateString('ms-MY', { day: 'numeric', month: 'short', year: 'numeric' });
    return `Belian ${dateStr}`;
  }

  /* ===== IndexedDB Permanent Storage (with localStorage fallback) ===== */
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

  function loadFallbackSessions() {
    try {
      const raw = localStorage.getItem(SAVED_FALLBACK_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveFallbackSessions(list) {
    try {
      localStorage.setItem(SAVED_FALLBACK_KEY, JSON.stringify(list));
    } catch {
      // ignore quota errors
    }
  }

  async function dbGetAllSessions() {
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const rows = Array.isArray(req.result) ? req.result : [];
          rows.sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));
          resolve(rows);
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      const rows = loadFallbackSessions();
      rows.sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));
      return rows;
    }
  }

  async function dbPutSession(session) {
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(session);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      const list = loadFallbackSessions().filter((s) => s.id !== session.id);
      list.unshift(session);
      saveFallbackSessions(list);
    }
  }

  async function dbDeleteSession(id) {
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      const list = loadFallbackSessions().filter((s) => s.id !== id);
      saveFallbackSessions(list);
    }
  }

  /* ===== State ===== */
  let draft = loadDraft();
  let savedSessions = [];
  let activeTab = 'active';
  let deferredInstallPrompt = null;
  let lastDeletedItem = null;

  function loadDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return { budgetCents: 0, items: [], updatedAt: null };
      const parsed = JSON.parse(raw);
      return {
        budgetCents: Math.max(0, Number(parsed.budgetCents) || 0),
        items: Array.isArray(parsed.items) ? parsed.items : [],
        updatedAt: parsed.updatedAt || null
      };
    } catch {
      return { budgetCents: 0, items: [], updatedAt: null };
    }
  }

  function saveDraft() {
    const now = new Date();
    draft.updatedAt = now.toISOString();
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // ignore storage errors
    }
    const statusEl = document.getElementById('draft-status-text');
    if (statusEl) statusEl.textContent = `Draf Auto-Simpan • ${formatTimeHHMMSS(now)}`;
  }

  function computeTotals(budgetCents, items) {
    const totalSpentCents = items.reduce(
      (sum, it) => sum + (Number(it.unitPriceCents) || 0) * (Number(it.qty) || 1),
      0
    );
    const remainingCents = budgetCents - totalSpentCents;

    let status = 'safe';
    let pctUsed = 0;

    if (budgetCents <= 0) {
      if (totalSpentCents > 0) {
        status = 'over';
        pctUsed = 100;
      } else {
        status = 'safe';
        pctUsed = 0;
      }
    } else {
      pctUsed = Math.min(100, Math.max(0, Math.round((totalSpentCents / budgetCents) * 100)));
      const remainingRatio = remainingCents / budgetCents;
      if (remainingCents < 0) status = 'over';
      else if (remainingRatio <= 0.25) status = 'warn';
      else status = 'safe';
    }

    return { totalSpentCents, remainingCents, status, pctUsed };
  }

  /* ===== DOM Refs ===== */
  const inputBudget = document.getElementById('input-budget');
  const displaySpent = document.getElementById('display-spent');
  const displayRemaining = document.getElementById('display-remaining');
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
  const viewHistory = document.getElementById('view-history');
  const tabBtnActive = document.getElementById('tab-btn-active');
  const tabBtnHistory = document.getElementById('tab-btn-history');
  const savedCountBadge = document.getElementById('saved-count-badge');
  const savedSessionsListEl = document.getElementById('saved-sessions-list');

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
    const isActive = tab === 'active';
    viewActive.hidden = !isActive;
    viewHistory.hidden = isActive;
    tabBtnActive.classList.toggle('active', isActive);
    tabBtnHistory.classList.toggle('active', !isActive);
    tabBtnActive.setAttribute('aria-selected', String(isActive));
    tabBtnHistory.setAttribute('aria-selected', String(!isActive));
  }

  /* ===== Render Functions ===== */
  function renderSummary() {
    const { totalSpentCents, remainingCents, status, pctUsed } = computeTotals(draft.budgetCents, draft.items);

    displaySpent.textContent = formatRM(totalSpentCents);
    displayRemaining.textContent = formatRM(remainingCents);

    summaryCard.classList.remove('status-safe', 'status-warn', 'status-over');
    summaryCard.classList.add(`status-${status}`);

    warningBadge.hidden = status !== 'over';
    progressFill.style.width = `${pctUsed}%`;
    progressBar.setAttribute('aria-valuenow', String(pctUsed));

    if (draft.budgetCents <= 0) {
      progressPctText.textContent = totalSpentCents > 0 ? 'Tiada bajet ditetapkan' : 'Tetapkan bajet di atas';
    } else {
      progressPctText.textContent = `${pctUsed}% digunakan`;
    }

    const totalQty = draft.items.reduce((sum, it) => sum + (Number(it.qty) || 1), 0);
    itemCountText.textContent = `${draft.items.length} jenis (${totalQty} unit)`;

    const checkedCount = draft.items.filter((it) => it.checked).length;
    checkedSummary.textContent = `${checkedCount}/${draft.items.length} dalam troli`;
  }

  function renderItems() {
    if (draft.items.length === 0) {
      itemsListEl.innerHTML = `
        <div class="empty-state">
          Belum ada barang dimasukkan.<br />
          Taip nama dan harga di atas untuk mula menjejak bajet anda!
        </div>
      `;
      return;
    }

    itemsListEl.innerHTML = draft.items
      .map((item) => {
        const subtotal = (Number(item.unitPriceCents) || 0) * (Number(item.qty) || 1);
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
              <span class="item-meta">${formatRM(item.unitPriceCents)} × ${item.qty}</span>
              <span class="item-subtotal">${formatRM(subtotal)}</span>
            </div>

            <div class="item-row-actions">
              <button
                type="button"
                class="btn btn-sm btn-secondary"
                data-action="edit-item"
                data-id="${escapeHtml(item.id)}"
              >✏️ Sunting</button>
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

  function renderSavedSessions() {
    savedCountBadge.textContent = String(savedSessions.length);

    if (savedSessions.length === 0) {
      savedSessionsListEl.innerHTML = `
        <div class="empty-state">
          Tiada rekod sesi tersimpan lagi.<br />
          Tekan <strong>💾 Simpan Kekal</strong> pada tab Sesi Aktif selepas selesai membeli-belah.
        </div>
      `;
      return;
    }

    savedSessionsListEl.innerHTML = savedSessions
      .map((s) => {
        const { totalSpentCents, remainingCents, status } = computeTotals(s.budgetCents, s.items || []);
        const badgeClass = status === 'over' ? 'badge-over' : status === 'warn' ? 'badge-warn' : 'badge-safe';
        const badgeText = status === 'over' ? 'Melebihi Bajet' : status === 'warn' ? 'Hampir Had' : 'Dalam Bajet';

        return `
          <article class="saved-card" data-session-id="${escapeHtml(s.id)}">
            <div class="saved-top">
              <span class="badge ${badgeClass}">${badgeText}</span>
              <h3 class="saved-title">${escapeHtml(s.title)}</h3>
              <div class="saved-date">${escapeHtml(formatDateDisplay(s.savedAt))} • ${(s.items || []).length} barang</div>
            </div>

            <div class="saved-stats">
              <div class="stat-row">
                <span class="stat-label">Bajet Asal</span>
                <span class="stat-val">${formatRM(s.budgetCents)}</span>
              </div>
              <div class="stat-row">
                <span class="stat-label">Jumlah Belanja</span>
                <span class="stat-val">${formatRM(totalSpentCents)}</span>
              </div>
              <div class="stat-row">
                <span class="stat-label">Baki Tinggal</span>
                <span class="stat-val">${formatRM(remainingCents)}</span>
              </div>
            </div>

            <div class="saved-actions">
              <button type="button" class="btn btn-sm btn-primary" data-action="load-session" data-id="${escapeHtml(s.id)}">📂 Buka</button>
              <button type="button" class="btn btn-sm btn-secondary" data-action="copy-whatsapp" data-id="${escapeHtml(s.id)}">💬 WhatsApp</button>
              <button type="button" class="btn btn-sm btn-secondary" data-action="export-csv" data-id="${escapeHtml(s.id)}">📄 CSV</button>
              <button type="button" class="btn btn-sm btn-danger" data-action="confirm-delete-session" data-id="${escapeHtml(s.id)}">🗑️ Padam</button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderAll() {
    renderSummary();
    renderItems();
  }

  /* ===== Actions & Modals ===== */
  function openEditItemModal(id) {
    const item = draft.items.find((it) => it.id === id);
    if (!item) return;

    openModal('Sunting Barang', `
      <form id="form-edit-item" class="entry-form">
        <input type="hidden" name="id" value="${escapeHtml(item.id)}" />
        <div class="field">
          <label class="field-label" for="edit-item-name">Nama Barang</label>
          <input id="edit-item-name" class="input" name="name" type="text" required value="${escapeHtml(item.name)}" />
        </div>
        <div class="entry-row">
          <div class="field field-price">
            <label class="field-label" for="edit-item-price">Harga (RM)</label>
            <input id="edit-item-price" class="input" name="price" type="text" inputmode="decimal" required value="${(item.unitPriceCents / 100).toFixed(2)}" />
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
  }

  function openSavePermanentModal() {
    if (draft.items.length === 0 && draft.budgetCents === 0) {
      showToast('Masukkan bajet atau sekurang-kurangnya satu barang dahulu.');
      return;
    }

    openModal('Simpan Kekal ke Peranti', `
      <form id="form-save-permanent" class="entry-form">
        <div class="field">
          <label class="field-label" for="save-session-title">Nama Sesi / Kedai</label>
          <input id="save-session-title" class="input" name="title" type="text" required value="${escapeHtml(defaultSessionTitle())}" placeholder="Contoh: Groceries Lotus's" />
        </div>
        <p class="section-sub">Rekod lengkap akan disimpan secara kekal di dalam peranti anda.</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Batal</button>
          <button type="submit" class="btn btn-success">💾 Simpan Kekal</button>
        </div>
      </form>
    `);
    const titleInput = document.getElementById('save-session-title');
    if (titleInput) titleInput.select();
  }

  function openPostSaveChoiceModal(title) {
    openModal('Berjaya Disimpan!', `
      <p style="margin:0;">Sesi <strong>${escapeHtml(title)}</strong> telah disimpan ke dalam <em>Rekod Tersimpan</em>.</p>
      <div class="modal-actions" style="justify-content:stretch;flex-direction:column;">
        <button type="button" class="btn btn-primary" data-action="clear-draft-after-save">✨ Mula Sesi Baru (Kosongkan Draf)</button>
        <button type="button" class="btn btn-secondary" data-action="close-modal">✏️ Teruskan Sunting Draf Ini</button>
      </div>
    `);
  }

  function openResetConfirmModal() {
    if (draft.items.length === 0 && draft.budgetCents === 0) {
      showToast('Draf sudah kosong.');
      return;
    }

    openModal('Mula Sesi Baru?', `
      <p style="margin:0;">Tindakan ini akan mengosongkan bajet dan senarai barang dalam draf semasa. Rekod yang telah disimpan kekal tidak akan terjejas.</p>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Batal</button>
        <button type="button" class="btn btn-danger" data-action="confirm-reset-draft">Kosongkan Draf</button>
      </div>
    `);
  }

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

  function exportSessionCSV(session) {
    const esc = (val) => {
      const str = String(val ?? '');
      return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const { totalSpentCents, remainingCents } = computeTotals(session.budgetCents, session.items || []);
    const rows = [
      ['Sesi', session.title],
      ['Tarikh', formatDateDisplay(session.savedAt)],
      ['Bajet Asal (RM)', (session.budgetCents / 100).toFixed(2)],
      ['Jumlah Belanja (RM)', (totalSpentCents / 100).toFixed(2)],
      ['Baki Tinggal (RM)', (remainingCents / 100).toFixed(2)],
      [],
      ['Nama Barang', 'Harga Seunit (RM)', 'Kuantiti', 'Jumlah (RM)', 'Status']
    ];
    (session.items || []).forEach((it) => {
      const sub = ((it.unitPriceCents * it.qty) / 100).toFixed(2);
      rows.push([
        it.name,
        (it.unitPriceCents / 100).toFixed(2),
        String(it.qty),
        sub,
        it.checked ? 'Dalam Troli' : 'Belum Diambil'
      ]);
    });
    const csv = '\uFEFF' + rows.map((r) => r.map(esc).join(',')).join('\n');
    const safeName = session.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'bajetbeli';
    downloadFile(`${safeName}.csv`, csv, 'text/csv;charset=utf-8');
    showToast('Fail CSV berjaya dimuat turun.');
  }

  async function copyWhatsAppSummary(session) {
    const { totalSpentCents, remainingCents } = computeTotals(session.budgetCents, session.items || []);
    const lines = [
      `🛒 *${session.title}*`,
      `📅 ${formatDateDisplay(session.savedAt)}`,
      `━━━━━━━━━━━━━━`,
      ...(session.items || []).map(
        (it, idx) => `${idx + 1}. ${it.name} (${formatRM(it.unitPriceCents)} × ${it.qty}) = *${formatRM(it.unitPriceCents * it.qty)}*`
      ),
      `━━━━━━━━━━━━━━`,
      `💰 Bajet Asal: ${formatRM(session.budgetCents)}`,
      `🧾 Jumlah Belanja: *${formatRM(totalSpentCents)}*`,
      `💵 Baki Tinggal: *${formatRM(remainingCents)}*`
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
  tabBtnHistory.addEventListener('click', () => switchTab('history'));

  inputBudget.addEventListener('input', () => {
    const cents = parseCents(inputBudget.value);
    if (cents === null) return;
    draft.budgetCents = cents;
    saveDraft();
    renderSummary();
  });

  inputBudget.addEventListener('blur', () => {
    inputBudget.value = formatCentsInput(draft.budgetCents);
  });

  document.getElementById('btn-qty-minus').addEventListener('click', () => {
    const cur = Math.max(1, parseInt(inputItemQty.value, 10) || 1);
    inputItemQty.value = String(Math.max(1, cur - 1));
  });

  document.getElementById('btn-qty-plus').addEventListener('click', () => {
    const cur = Math.max(1, parseInt(inputItemQty.value, 10) || 1);
    inputItemQty.value = String(Math.min(999, cur + 1));
  });

  formAddItem.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = inputItemName.value.trim();
    const priceCents = parseCents(inputItemPrice.value);
    const qty = Math.max(1, Math.min(999, parseInt(inputItemQty.value, 10) || 1));

    if (!name) {
      showToast('Sila masukkan nama barang.');
      inputItemName.focus();
      return;
    }
    if (priceCents === null || inputItemPrice.value.trim() === '') {
      showToast('Sila masukkan harga yang sah (contoh: 12.50).');
      inputItemPrice.focus();
      return;
    }

    draft.items.unshift({
      id: uid('itm'),
      name,
      unitPriceCents: priceCents,
      qty,
      checked: false
    });

    saveDraft();
    renderAll();

    inputItemName.value = '';
    inputItemPrice.value = '';
    inputItemQty.value = '1';
    inputItemName.focus();
  });

  document.getElementById('btn-reset-draft').addEventListener('click', openResetConfirmModal);
  document.getElementById('btn-save-permanent').addEventListener('click', openSavePermanentModal);
  document.getElementById('btn-modal-close').addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  document.getElementById('btn-export-json').addEventListener('click', () => {
    const payload = {
      app: 'BajetBeli',
      exportedAt: new Date().toISOString(),
      sessions: savedSessions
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
        const incoming = Array.isArray(parsed) ? parsed : parsed.sessions;
        if (!Array.isArray(incoming)) throw new Error('Format tidak sah');

        let importedCount = 0;
        for (const s of incoming) {
          if (s && s.id && s.title && Array.isArray(s.items)) {
            await dbPutSession(s);
            importedCount += 1;
          }
        }
        savedSessions = await dbGetAllSessions();
        renderSavedSessions();
        showToast(`${importedCount} rekod berjaya diimport!`);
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
    } else if (action === 'edit-item') {
      openEditItemModal(id);
    } else if (action === 'delete-item') {
      const idx = draft.items.findIndex((it) => it.id === id);
      if (idx === -1) return;
      const [removed] = draft.items.splice(idx, 1);
      lastDeletedItem = { item: removed, index: idx };
      saveDraft();
      renderAll();
      showToast(`"${removed.name}" dipadam.`, {
        undoAction: () => {
          if (!lastDeletedItem) return;
          draft.items.splice(Math.min(lastDeletedItem.index, draft.items.length), 0, lastDeletedItem.item);
          lastDeletedItem = null;
          saveDraft();
          renderAll();
        }
      });
    } else if (action === 'confirm-reset-draft') {
      draft = { budgetCents: 0, items: [], updatedAt: null };
      inputBudget.value = '';
      saveDraft();
      renderAll();
      closeModal();
      showToast('Sesi baru dimulakan.');
    } else if (action === 'clear-draft-after-save') {
      draft = { budgetCents: 0, items: [], updatedAt: null };
      inputBudget.value = '';
      saveDraft();
      renderAll();
      closeModal();
      showToast('Draf dikosongkan untuk sesi baru.');
    } else if (action === 'load-session') {
      const s = savedSessions.find((x) => x.id === id);
      if (!s) return;
      draft = {
        budgetCents: Number(s.budgetCents) || 0,
        items: (s.items || []).map((it) => ({ ...it, id: it.id || uid('itm') })),
        updatedAt: new Date().toISOString()
      };
      inputBudget.value = formatCentsInput(draft.budgetCents);
      saveDraft();
      renderAll();
      switchTab('active');
      showToast(`Sesi "${s.title}" dimuatkan ke draf.`);
    } else if (action === 'copy-whatsapp') {
      const s = savedSessions.find((x) => x.id === id);
      if (s) copyWhatsAppSummary(s);
    } else if (action === 'export-csv') {
      const s = savedSessions.find((x) => x.id === id);
      if (s) exportSessionCSV(s);
    } else if (action === 'confirm-delete-session') {
      const s = savedSessions.find((x) => x.id === id);
      if (!s) return;
      openModal('Padam Rekod?', `
        <p style="margin:0;">Padam rekod <strong>${escapeHtml(s.title)}</strong> secara kekal?</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Batal</button>
          <button type="button" class="btn btn-danger" data-action="delete-session" data-id="${escapeHtml(s.id)}">Padam</button>
        </div>
      `);
    } else if (action === 'delete-session') {
      await dbDeleteSession(id);
      savedSessions = await dbGetAllSessions();
      renderSavedSessions();
      closeModal();
      showToast('Rekod dipadam.');
    }
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.action === 'toggle-check') {
      const item = draft.items.find((it) => it.id === el.dataset.id);
      if (item) {
        item.checked = el.checked;
        saveDraft();
        renderAll();
      }
    }
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (form.id === 'form-edit-item') {
      e.preventDefault();
      const fd = new FormData(form);
      const id = String(fd.get('id') || '');
      const name = String(fd.get('name') || '').trim();
      const priceCents = parseCents(fd.get('price'));
      const qty = Math.max(1, Math.min(999, parseInt(String(fd.get('qty') || '1'), 10) || 1));

      if (!name || priceCents === null) {
        showToast('Sila masukkan nama dan harga yang sah.');
        return;
      }

      const item = draft.items.find((it) => it.id === id);
      if (item) {
        item.name = name;
        item.unitPriceCents = priceCents;
        item.qty = qty;
        saveDraft();
        renderAll();
        closeModal();
        showToast('Barang dikemas kini.');
      }
    } else if (form.id === 'form-save-permanent') {
      e.preventDefault();
      const fd = new FormData(form);
      const title = String(fd.get('title') || '').trim() || defaultSessionTitle();
      const { totalSpentCents, remainingCents } = computeTotals(draft.budgetCents, draft.items);

      const snapshot = {
        id: uid('ses'),
        title,
        savedAt: new Date().toISOString(),
        budgetCents: draft.budgetCents,
        totalSpentCents,
        remainingCents,
        items: draft.items.map((it) => ({ ...it }))
      };

      await dbPutSession(snapshot);
      savedSessions = await dbGetAllSessions();
      renderSavedSessions();
      openPostSaveChoiceModal(title);
    }
  });

  /* ===== PWA Install & Service Worker ===== */
  const btnInstall = document.getElementById('btn-install');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    btnInstall.hidden = false;
  });

  btnInstall.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    btnInstall.hidden = true;
  });

  document.querySelectorAll('.theme-btn[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyTheme(btn.dataset.setTheme);
    });
  });

  document.getElementById('btn-text-size')?.addEventListener('click', () => {
    const cur = loadTextSize();
    applyTextSize(cur === 'large' ? 'normal' : 'large');
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  /* ===== Init ===== */
  async function init() {
    applyTheme(loadTheme());
    applyTextSize(loadTextSize());
    inputBudget.value = formatCentsInput(draft.budgetCents);
    if (draft.updatedAt) {
      const statusEl = document.getElementById('draft-status-text');
      if (statusEl) statusEl.textContent = `Draf Dipulihkan • ${formatTimeHHMMSS(new Date(draft.updatedAt))}`;
    }
    renderAll();
    savedSessions = await dbGetAllSessions();
    renderSavedSessions();
  }

  init();
})();
