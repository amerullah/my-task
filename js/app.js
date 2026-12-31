import {
  uid,
  createDemoState,
  loadState,
  saveState,
  loadTheme,
  saveTheme,
  resolveTheme,
  loadViewMode,
  saveViewMode,
  exportJSON,
  toCSV
} from './store.js';

import {
  escapeHtml,
  renderDashboard,
  renderTasks,
  renderShopping,
  renderTravel,
  renderPresets,
  renderSettings
} from './views.js';

let state = loadState();
let theme = loadTheme();
let viewMode = loadViewMode();
let currentView = 'dashboard';
let deferredPrompt = null;

const flashcardUI = {
  flashcardLayout: 'deck',
  activeCardIndex: 0,
  flippedCards: {}
};

const filters = {
  taskQuery: '',
  taskStatus: 'SEMUA',
  taskPriority: 'SEMUA',
  taskSort: 'default',
  shopQuery: '',
  shopCategory: 'SEMUA',
  shopHideBought: false,
  shopSort: 'default',
  travelTab: 'itinerary'
};

const VIEW_TITLES = {
  dashboard: 'Kad Aktif',
  tasks: 'Tugasan',
  shopping: 'Beli-Belah',
  travel: 'Melancong & Pek',
  presets: 'Templat & Preset',
  settings: 'Tetapan & Data'
};

const mainEl = document.getElementById('main-content');
const pageTitleEl = document.getElementById('page-title');
const sidebarEl = document.getElementById('sidebar');
const backdropEl = document.getElementById('drawer-backdrop');
const hamburgerEl = document.getElementById('btn-hamburger');
const modalOverlayEl = document.getElementById('modal-overlay');
const modalTitleEl = document.getElementById('modal-title');
const modalBodyEl = document.getElementById('modal-body');

function syncThemeUI() {
  const resolved = resolveTheme(theme);
  document.documentElement.setAttribute('data-theme', resolved);
  document.documentElement.setAttribute('data-theme-pref', theme);

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', resolved === 'dark' ? '#0f172a' : '#0f766e');

  const iconEl = document.getElementById('theme-icon');
  const labelEl = document.getElementById('theme-label');
  if (iconEl && labelEl) {
    if (resolved === 'dark') {
      iconEl.textContent = '☀️';
      labelEl.textContent = 'Mod Cerah';
    } else {
      iconEl.textContent = '🌙';
      labelEl.textContent = 'Mod Gelap';
    }
  }

  document.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.setTheme === theme);
  });
}

function applyTheme(nextTheme) {
  theme = nextTheme;
  saveTheme(theme);
  syncThemeUI();
}

function toast(msg) {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 2800);
}

function commit(msg = '') {
  saveState(state);
  updateBadges();
  render();
  if (msg) toast(msg);
}

function updateBadges() {
  const activeTasks = state.tasks.filter((t) => t.status !== 'Selesai').length;
  const pendingShop = state.shopping.filter((s) => !s.bought).length;
  const trip = state.trips.find((t) => t.id === state.activeTripId) || state.trips[0];
  const unpackCount = trip ? trip.packing.filter((p) => !p.packed).length : 0;

  document.getElementById('badge-tasks').textContent = activeTasks;
  document.getElementById('badge-shopping').textContent = pendingShop;
  document.getElementById('badge-travel').textContent = unpackCount;
  document.getElementById('badge-presets').textContent = state.presets.length;
}

function openDrawer() {
  sidebarEl.classList.add('open');
  backdropEl.hidden = false;
  hamburgerEl.setAttribute('aria-expanded', 'true');
}

function closeDrawer() {
  sidebarEl.classList.remove('open');
  backdropEl.hidden = true;
  hamburgerEl.setAttribute('aria-expanded', 'false');
}

function navigate(view) {
  if (!VIEW_TITLES[view]) return;
  currentView = view;
  pageTitleEl.textContent = VIEW_TITLES[view];
  document.querySelectorAll('.nav-item, .bottom-nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === view);
  });
  closeDrawer();
  render();
}

function openModal(title, html) {
  modalTitleEl.textContent = title;
  modalBodyEl.innerHTML = html;
  modalOverlayEl.hidden = false;
}

function closeModal() {
  modalOverlayEl.hidden = true;
  modalBodyEl.innerHTML = '';
}

function downloadFile(filename, content, mime = 'text/plain;charset=utf-8') {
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

function render() {
  const activeId = document.activeElement?.id;
  const selStart = document.activeElement?.selectionStart;

  if (currentView === 'dashboard') mainEl.innerHTML = renderDashboard(state, flashcardUI);
  else if (currentView === 'tasks') mainEl.innerHTML = renderTasks(state, filters, viewMode);
  else if (currentView === 'shopping') mainEl.innerHTML = renderShopping(state, filters);
  else if (currentView === 'travel') mainEl.innerHTML = renderTravel(state, filters);
  else if (currentView === 'presets') mainEl.innerHTML = renderPresets(state);
  else if (currentView === 'settings') mainEl.innerHTML = renderSettings(theme);

  if (activeId && ['task-search', 'shop-search'].includes(activeId)) {
    const el = document.getElementById(activeId);
    if (el) {
      el.focus();
      if (typeof selStart === 'number') el.setSelectionRange(selStart, selStart);
    }
  }
}

/* ===== Modal Forms ===== */
function showTaskModal(task = null) {
  const isEdit = Boolean(task);
  openModal(isEdit ? 'Sunting Tugasan' : 'Tambah Tugasan Baru', `
    <form id="form-task" class="form-grid">
      <input type="hidden" name="id" value="${escapeHtml(task?.id || '')}" />
      <div class="form-field full">
        <label class="form-label">Tajuk Tugasan *</label>
        <input class="input" name="title" required placeholder="Contoh: Bayar bil air &amp; elektrik" value="${escapeHtml(task?.title || '')}" />
      </div>
      <div class="form-field">
        <label class="form-label">Kategori</label>
        <input class="input" name="category" placeholder="Kerja / Peribadi / Rumah" value="${escapeHtml(task?.category || 'Peribadi')}" />
      </div>
      <div class="form-field">
        <label class="form-label">Keutamaan</label>
        <select class="select" name="priority">
          <option value="Tinggi" ${task?.priority === 'Tinggi' ? 'selected' : ''}>Tinggi</option>
          <option value="Sederhana" ${!task || task?.priority === 'Sederhana' ? 'selected' : ''}>Sederhana</option>
          <option value="Rendah" ${task?.priority === 'Rendah' ? 'selected' : ''}>Rendah</option>
        </select>
      </div>
      <div class="form-field">
        <label class="form-label">Status</label>
        <select class="select" name="status">
          <option value="Belum Mula" ${!task || task?.status === 'Belum Mula' ? 'selected' : ''}>Belum Mula</option>
          <option value="Dalam Proses" ${task?.status === 'Dalam Proses' ? 'selected' : ''}>Dalam Proses</option>
          <option value="Selesai" ${task?.status === 'Selesai' ? 'selected' : ''}>Selesai</option>
        </select>
      </div>
      <div class="form-field">
        <label class="form-label">Tarikh Akhir</label>
        <input class="input" type="date" name="dueDate" value="${escapeHtml(task?.dueDate || '')}" />
      </div>
      <div class="form-field full">
        <label class="form-label">Catatan</label>
        <textarea class="textarea" name="notes" rows="2" placeholder="Maklumat tambahan...">${escapeHtml(task?.notes || '')}</textarea>
      </div>
      <div class="form-field full form-actions">
        <button type="button" class="btn" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Simpan Perubahan' : 'Tambah Tugasan'}</button>
      </div>
    </form>
  `);
}

function showShoppingModal(item = null) {
  const isEdit = Boolean(item);
  openModal(isEdit ? 'Sunting Barang' : 'Tambah Barang Beli-Belah', `
    <form id="form-shop" class="form-grid">
      <input type="hidden" name="id" value="${escapeHtml(item?.id || '')}" />
      <div class="form-field full">
        <label class="form-label">Nama Barang *</label>
        <input class="input" name="name" required placeholder="Contoh: Beras 5kg" value="${escapeHtml(item?.name || '')}" />
      </div>
      <div class="form-field">
        <label class="form-label">Kuantiti</label>
        <input class="input" name="qty" placeholder="1 pek / 2 unit" value="${escapeHtml(item?.qty || '1')}" />
      </div>
      <div class="form-field">
        <label class="form-label">Anggaran Harga (RM)</label>
        <input class="input" type="number" step="0.01" min="0" name="price" value="${escapeHtml(item?.price ?? '0')}" />
      </div>
      <div class="form-field">
        <label class="form-label">Kategori</label>
        <input class="input" name="category" placeholder="Dapur / Rumah / Peribadi" value="${escapeHtml(item?.category || 'Dapur')}" />
      </div>
      <div class="form-field">
        <label class="form-label">Kedai / Lokasi</label>
        <input class="input" name="store" placeholder="Mydin / Shopee / Kedai" value="${escapeHtml(item?.store || '')}" />
      </div>
      <div class="form-field full form-actions">
        <button type="button" class="btn" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Simpan Perubahan' : 'Tambah Barang'}</button>
      </div>
    </form>
  `);
}

function showTripModal(trip = null) {
  const isEdit = Boolean(trip);
  openModal(isEdit ? 'Sunting Percutian' : 'Rancang Percutian Baru', `
    <form id="form-trip" class="form-grid">
      <input type="hidden" name="id" value="${escapeHtml(trip?.id || '')}" />
      <div class="form-field full">
        <label class="form-label">Nama Percutian *</label>
        <input class="input" name="name" required placeholder="Contoh: Trip Cameron Highlands" value="${escapeHtml(trip?.name || '')}" />
      </div>
      <div class="form-field full">
        <label class="form-label">Destinasi *</label>
        <input class="input" name="destination" required placeholder="Contoh: Pahang, Malaysia" value="${escapeHtml(trip?.destination || '')}" />
      </div>
      <div class="form-field">
        <label class="form-label">Tarikh Pergi</label>
        <input class="input" type="date" name="startDate" value="${escapeHtml(trip?.startDate || '')}" />
      </div>
      <div class="form-field">
        <label class="form-label">Tarikh Balik</label>
        <input class="input" type="date" name="endDate" value="${escapeHtml(trip?.endDate || '')}" />
      </div>
      <div class="form-field full">
        <label class="form-label">Catatan</label>
        <textarea class="textarea" name="notes" rows="2" placeholder="Nota penginapan, pengangkutan...">${escapeHtml(trip?.notes || '')}</textarea>
      </div>
      <div class="form-field full form-actions">
        <button type="button" class="btn" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Simpan Trip' : 'Cipta Trip'}</button>
      </div>
    </form>
  `);
}

function showItineraryModal(item = null) {
  const isEdit = Boolean(item);
  openModal(isEdit ? 'Sunting Aktiviti' : 'Tambah Aktiviti Itinerari', `
    <form id="form-itinerary" class="form-grid">
      <input type="hidden" name="id" value="${escapeHtml(item?.id || '')}" />
      <div class="form-field">
        <label class="form-label">Hari Ke- *</label>
        <input class="input" type="number" min="1" name="day" required value="${escapeHtml(item?.day ?? 1)}" />
      </div>
      <div class="form-field">
        <label class="form-label">Masa</label>
        <input class="input" type="time" name="time" value="${escapeHtml(item?.time || '09:00')}" />
      </div>
      <div class="form-field full">
        <label class="form-label">Aktiviti *</label>
        <input class="input" name="activity" required placeholder="Contoh: Lawatan ke Muzium" value="${escapeHtml(item?.activity || '')}" />
      </div>
      <div class="form-field full">
        <label class="form-label">Lokasi</label>
        <input class="input" name="location" placeholder="Nama tempat / alamat" value="${escapeHtml(item?.location || '')}" />
      </div>
      <div class="form-field full">
        <label class="form-label">Catatan</label>
        <input class="input" name="notes" placeholder="Tiket, pakaian sesuai, dsb." value="${escapeHtml(item?.notes || '')}" />
      </div>
      <div class="form-field full form-actions">
        <button type="button" class="btn" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Simpan' : 'Tambah'}</button>
      </div>
    </form>
  `);
}

function showPackingModal(item = null) {
  const isEdit = Boolean(item);
  openModal(isEdit ? 'Sunting Barang Bawaan' : 'Tambah Barang Untuk Dibawa', `
    <form id="form-packing" class="form-grid">
      <input type="hidden" name="id" value="${escapeHtml(item?.id || '')}" />
      <div class="form-field full">
        <label class="form-label">Nama Barang *</label>
        <input class="input" name="name" required placeholder="Contoh: Pasport / Jaket" value="${escapeHtml(item?.name || '')}" />
      </div>
      <div class="form-field">
        <label class="form-label">Kategori</label>
        <select class="select" name="category">
          <option value="Pakaian" ${item?.category === 'Pakaian' ? 'selected' : ''}>Pakaian</option>
          <option value="Dokumen" ${item?.category === 'Dokumen' ? 'selected' : ''}>Dokumen</option>
          <option value="Elektronik" ${item?.category === 'Elektronik' ? 'selected' : ''}>Elektronik</option>
          <option value="Kesihatan" ${item?.category === 'Kesihatan' ? 'selected' : ''}>Kesihatan</option>
          <option value="Lain-lain" ${!item || item?.category === 'Lain-lain' ? 'selected' : ''}>Lain-lain</option>
        </select>
      </div>
      <div class="form-field">
        <label class="form-label">Kuantiti</label>
        <input class="input" type="number" min="1" name="qty" value="${escapeHtml(item?.qty ?? 1)}" />
      </div>
      <div class="form-field full form-actions">
        <button type="button" class="btn" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Simpan' : 'Tambah'}</button>
      </div>
    </form>
  `);
}

function showSavePresetModal(type, defaultTitle, items) {
  if (!items || items.length === 0) {
    toast('Tiada item untuk disimpan sebagai preset.');
    return;
  }
  openModal('Simpan Sebagai Preset', `
    <form id="form-preset" class="form-grid">
      <input type="hidden" name="type" value="${escapeHtml(type)}" />
      <div class="form-field full">
        <label class="form-label">Nama Preset *</label>
        <input class="input" name="title" required value="${escapeHtml(defaultTitle)}" />
      </div>
      <div class="form-field full">
        <label class="form-label">Penerangan</label>
        <input class="input" name="description" placeholder="Kegunaan preset ini..." value="Disimpan daripada ${items.length} item sedia ada." />
      </div>
      <div class="form-field full form-actions">
        <button type="button" class="btn" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">💾 Simpan Preset</button>
      </div>
    </form>
  `);
  modalBodyEl.dataset.pendingItems = JSON.stringify(items);
}

function showQuickCardModal() {
  openModal('Cipta Kad Aktif Baru', `
    <form id="form-quick-card" class="form-grid">
      <div class="form-field">
        <label class="form-label">Tajuk Kad *</label>
        <input class="input" name="title" required placeholder="Contoh: Senarai Pagi Ini" />
      </div>
      <div class="form-field">
        <label class="form-label">Ikon Comel</label>
        <select class="select" name="emoji">
          <option value="✨">✨ Bintang</option>
          <option value="✅">✅ Tugasan</option>
          <option value="🛒">🛒 Beli-Belah</option>
          <option value="🎒">🎒 Travel</option>
          <option value="🌸">🌸 Santai</option>
          <option value="🔥">🔥 Penting</option>
        </select>
      </div>
      <div class="form-field full">
        <label class="form-label">Senarai Item (satu per baris)</label>
        <textarea class="textarea" name="items" rows="4" placeholder="Contoh:&#10;Minum air&#10;Semak emel&#10;Beli roti"></textarea>
      </div>
      <div class="form-field full form-actions">
        <button type="button" class="btn" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">✨ Cipta Kad</button>
      </div>
    </form>
  `);
}

function activatePreset(presetId) {
  const pre = state.presets.find((p) => p.id === presetId);
  if (!pre) return;

  if (!Array.isArray(state.activeInstances)) state.activeInstances = [];
  const existingRuns = state.activeInstances.filter((x) => x.templateId === pre.id);
  const maxRun = existingRuns.reduce((m, x) => Math.max(m, x.runNumber || 1), 0);
  const runNumber = maxRun + 1;

  const items = pre.items.map((it) => {
    if (pre.type === 'tasks') {
      return { id: uid('itm'), text: it.title, meta: [it.category, it.priority].filter(Boolean).join(' • '), done: false };
    }
    if (pre.type === 'shopping') {
      return {
        id: uid('itm'),
        text: it.name,
        meta: [it.qty, it.price ? `RM ${Number(it.price).toFixed(2)}` : '', it.store].filter(Boolean).join(' • '),
        done: false
      };
    }
    if (pre.type === 'packing') {
      return {
        id: uid('itm'),
        text: it.name,
        meta: [it.category, it.qty ? `Kuantiti: ${it.qty}` : ''].filter(Boolean).join(' • '),
        done: false
      };
    }
    return {
      id: uid('itm'),
      text: it.activity || it.title || it.name || 'Item',
      meta: [it.day ? `Hari ${it.day}` : '', it.time, it.location].filter(Boolean).join(' • '),
      done: false
    };
  });

  const emojiMap = { tasks: '✅', shopping: '🛒', packing: '🎒', itinerary: '🗓️' };
  const instance = {
    id: uid('act'),
    templateId: pre.id,
    title: pre.title,
    runNumber,
    type: pre.type,
    emoji: emojiMap[pre.type] || '✨',
    createdAt: new Date().toISOString(),
    items
  };

  state.activeInstances.unshift(instance);
  flashcardUI.activeCardIndex = 0;
  flashcardUI.flippedCards[instance.id] = false;
  saveState(state);
  updateBadges();
  toast(`"${pre.title}"${runNumber > 1 ? ` (#${runNumber})` : ''} diaktifkan!`);
  navigate('dashboard');
}

function getActiveTrip() {
  return state.trips.find((t) => t.id === state.activeTripId) || state.trips[0];
}

function applyPreset(presetId) {
  const pre = state.presets.find((p) => p.id === presetId);
  if (!pre) return;

  if (pre.type === 'tasks') {
    pre.items.forEach((it) => {
      state.tasks.unshift({
        id: uid('tsk'),
        title: it.title,
        category: it.category || 'Umum',
        priority: it.priority || 'Sederhana',
        status: 'Belum Mula',
        dueDate: '',
        notes: ''
      });
    });
    commit(`Preset "${pre.title}" dimasukkan ke Tugasan!`);
    navigate('tasks');
  } else if (pre.type === 'shopping') {
    pre.items.forEach((it) => {
      state.shopping.unshift({
        id: uid('shp'),
        name: it.name,
        qty: it.qty || '1',
        price: Number(it.price) || 0,
        category: it.category || 'Umum',
        store: it.store || '',
        bought: false
      });
    });
    commit(`Preset "${pre.title}" dimasukkan ke Beli-Belah!`);
    navigate('shopping');
  } else if (pre.type === 'packing') {
    let trip = getActiveTrip();
    if (!trip) {
      trip = { id: uid('trip'), name: 'Percutian Baru', destination: 'Destinasi', startDate: '', endDate: '', notes: '', itinerary: [], packing: [] };
      state.trips.push(trip);
      state.activeTripId = trip.id;
    }
    pre.items.forEach((it) => {
      trip.packing.push({
        id: uid('pck'),
        name: it.name,
        category: it.category || 'Lain-lain',
        qty: Number(it.qty) || 1,
        packed: false
      });
    });
    filters.travelTab = 'packing';
    commit(`Preset "${pre.title}" dimasukkan ke ${trip.name}!`);
    navigate('travel');
  } else if (pre.type === 'itinerary') {
    let trip = getActiveTrip();
    if (!trip) {
      trip = { id: uid('trip'), name: 'Percutian Baru', destination: 'Destinasi', startDate: '', endDate: '', notes: '', itinerary: [], packing: [] };
      state.trips.push(trip);
      state.activeTripId = trip.id;
    }
    pre.items.forEach((it) => {
      trip.itinerary.push({
        id: uid('itn'),
        day: Number(it.day) || 1,
        time: it.time || '09:00',
        activity: it.activity,
        location: it.location || '',
        notes: it.notes || ''
      });
    });
    filters.travelTab = 'itinerary';
    commit(`Preset "${pre.title}" dimasukkan ke ${trip.name}!`);
    navigate('travel');
  }
}

async function triggerInstall() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') toast('Aplikasi sedang dipasang...');
    deferredPrompt = null;
  } else {
    openModal('Pasang Aplikasi (PWA)', `
      <p style="margin-top:0;">Anda boleh memasang <strong>My Task</strong> terus ke skrin utama telefon atau komputer:</p>
      <ul style="padding-left:1.2rem;margin-bottom:0.5rem;">
        <li><strong>Android / Chrome / Edge:</strong> Tekan menu pelayar (⋮) &rarr; <em>Pasang aplikasi</em> atau <em>Tambah ke Skrin Utama</em>.</li>
        <li><strong>iPhone / iPad (Safari):</strong> Tekan ikon <em>Kongsi (Share)</em> &rarr; <em>Add to Home Screen</em>.</li>
      </ul>
      <div class="form-actions">
        <button class="btn btn-primary" data-action="close-modal">Faham</button>
      </div>
    `);
  }
}

/* ===== Event Listeners ===== */
hamburgerEl.addEventListener('click', openDrawer);
document.getElementById('btn-close-drawer').addEventListener('click', closeDrawer);
backdropEl.addEventListener('click', closeDrawer);

document.getElementById('nav-list').addEventListener('click', (e) => {
  const btn = e.target.closest('.nav-item');
  if (btn?.dataset.view) navigate(btn.dataset.view);
});

document.getElementById('bottom-nav')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.bottom-nav-item');
  if (btn?.dataset.view) navigate(btn.dataset.view);
});

document.getElementById('btn-theme-toggle').addEventListener('click', () => {
  const next = resolveTheme(theme) === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  if (currentView === 'settings') render();
  toast(next === 'dark' ? 'Mod Gelap diaktifkan' : 'Mod Cerah diaktifkan');
});

document.getElementById('btn-install-app').addEventListener('click', triggerInstall);
document.getElementById('btn-modal-close').addEventListener('click', closeModal);
modalOverlayEl.addEventListener('click', (e) => {
  if (e.target === modalOverlayEl) closeModal();
});

document.addEventListener('click', (e) => {
  const themeBtn = e.target.closest('[data-set-theme]');
  if (themeBtn) {
    applyTheme(themeBtn.dataset.setTheme);
    if (currentView === 'settings') render();
    return;
  }

  const navBtn = e.target.closest('[data-nav]');
  if (navBtn) {
    navigate(navBtn.dataset.nav);
    return;
  }

  const actEl = e.target.closest('[data-action]');
  if (!actEl) return;
  const action = actEl.dataset.action;
  const id = actEl.dataset.id;

  if (action === 'close-modal') closeModal();
  else if (action === 'toggle-theme') {
    applyTheme(theme === 'dark' ? 'light' : 'dark');
    render();
  }
  else if (action === 'set-view-mode') {
    viewMode = actEl.dataset.mode;
    saveViewMode(viewMode);
    render();
  }
  else if (action === 'quick-task-filter') {
    filters.taskStatus = actEl.dataset.status || 'SEMUA';
    filters.taskPriority = actEl.dataset.prio || 'SEMUA';
    render();
  }
  else if (action === 'toggle-hide-bought') {
    filters.shopHideBought = actEl.dataset.hide === '1';
    render();
  }
  else if (action === 'activate-preset') activatePreset(id);
  else if (action === 'open-quick-card-modal') showQuickCardModal();
  else if (action === 'flip-card') {
    flashcardUI.flippedCards[id] = !flashcardUI.flippedCards[id];
    render();
  }
  else if (action === 'set-flashcard-layout') {
    flashcardUI.flashcardLayout = actEl.dataset.mode || 'deck';
    render();
  }
  else if (action === 'prev-flashcard') {
    const len = state.activeInstances.length;
    if (len > 1) {
      flashcardUI.activeCardIndex = (flashcardUI.activeCardIndex - 1 + len) % len;
      render();
    }
  }
  else if (action === 'next-flashcard') {
    const len = state.activeInstances.length;
    if (len > 1) {
      flashcardUI.activeCardIndex = (flashcardUI.activeCardIndex + 1) % len;
      render();
    }
  }
  else if (action === 'goto-flashcard') {
    flashcardUI.activeCardIndex = Number(actEl.dataset.index) || 0;
    render();
  }
  else if (action === 'remove-active-instance') {
    state.activeInstances = state.activeInstances.filter((x) => x.id !== id);
    delete flashcardUI.flippedCards[id];
    if (flashcardUI.activeCardIndex >= state.activeInstances.length) {
      flashcardUI.activeCardIndex = Math.max(0, state.activeInstances.length - 1);
    }
    commit('Kad aktif ditutup.');
  }
  else if (action === 'complete-all-instance') {
    const inst = state.activeInstances.find((x) => x.id === id);
    if (inst) {
      inst.items.forEach((it) => { it.done = true; });
      commit('Semua item ditanda selesai! 🎉');
    }
  }
  else if (action === 'install-app') triggerInstall();
  else if (action === 'print-page') window.print();
  else if (action === 'open-task-modal') showTaskModal();
  else if (action === 'edit-task') showTaskModal(state.tasks.find((t) => t.id === id));
  else if (action === 'delete-task') {
    state.tasks = state.tasks.filter((t) => t.id !== id);
    commit('Tugasan dipadam.');
  }
  else if (action === 'open-shopping-modal') showShoppingModal();
  else if (action === 'edit-shop') showShoppingModal(state.shopping.find((s) => s.id === id));
  else if (action === 'delete-shop') {
    state.shopping = state.shopping.filter((s) => s.id !== id);
    commit('Barang dipadam.');
  }
  else if (action === 'clear-bought') {
    state.shopping = state.shopping.filter((s) => !s.bought);
    commit('Barang yang sudah dibeli dibersihkan.');
  }
  else if (action === 'open-trip-modal') showTripModal();
  else if (action === 'edit-trip') showTripModal(state.trips.find((t) => t.id === id));
  else if (action === 'delete-trip') {
    state.trips = state.trips.filter((t) => t.id !== id);
    state.activeTripId = state.trips[0]?.id || null;
    commit('Percutian dipadam.');
  }
  else if (action === 'travel-tab') {
    filters.travelTab = actEl.dataset.tab;
    render();
  }
  else if (action === 'open-itinerary-modal') showItineraryModal();
  else if (action === 'edit-itinerary') {
    const trip = getActiveTrip();
    showItineraryModal(trip?.itinerary.find((it) => it.id === id));
  }
  else if (action === 'delete-itinerary') {
    const trip = getActiveTrip();
    if (trip) {
      trip.itinerary = trip.itinerary.filter((it) => it.id !== id);
      commit('Aktiviti dipadam.');
    }
  }
  else if (action === 'open-packing-modal') showPackingModal();
  else if (action === 'edit-packing') {
    const trip = getActiveTrip();
    showPackingModal(trip?.packing.find((p) => p.id === id));
  }
  else if (action === 'delete-packing') {
    const trip = getActiveTrip();
    if (trip) {
      trip.packing = trip.packing.filter((p) => p.id !== id);
      commit('Barang bawaan dipadam.');
    }
  }
  else if (action === 'save-tasks-preset') {
    showSavePresetModal('tasks', 'Preset Tugasan Saya', state.tasks.map(({ title, category, priority }) => ({ title, category, priority })));
  }
  else if (action === 'save-shopping-preset') {
    showSavePresetModal('shopping', 'Preset Beli-Belah Saya', state.shopping.map(({ name, qty, price, category, store }) => ({ name, qty, price, category, store })));
  }
  else if (action === 'save-packing-preset') {
    const trip = getActiveTrip();
    showSavePresetModal('packing', `Preset Pek: ${trip?.name || 'Travel'}`, (trip?.packing || []).map(({ name, category, qty }) => ({ name, category, qty })));
  }
  else if (action === 'save-itinerary-preset') {
    const trip = getActiveTrip();
    showSavePresetModal('itinerary', `Preset Itinerari: ${trip?.name || 'Travel'}`, (trip?.itinerary || []).map(({ day, time, activity, location, notes }) => ({ day, time, activity, location, notes })));
  }
  else if (action === 'apply-preset') applyPreset(id);
  else if (action === 'delete-preset') {
    state.presets = state.presets.filter((p) => p.id !== id);
    commit('Preset dipadam.');
  }
  else if (action === 'export-json') {
    downloadFile(`my-task-backup-${new Date().toISOString().slice(0, 10)}.json`, exportJSON(state), 'application/json');
    toast('Sandaran JSON dimuat turun.');
  }
  else if (action === 'export-csv-tasks') {
    const csv = toCSV(
      ['Tajuk', 'Kategori', 'Keutamaan', 'Status', 'Tarikh', 'Catatan'],
      state.tasks.map((t) => [t.title, t.category, t.priority, t.status, t.dueDate, t.notes])
    );
    downloadFile('my-task-tugasan.csv', csv, 'text/csv;charset=utf-8');
    toast('CSV Tugasan dimuat turun.');
  }
  else if (action === 'export-csv-shop') {
    const csv = toCSV(
      ['Nama Barang', 'Kuantiti', 'Anggaran Harga (RM)', 'Kategori', 'Kedai', 'Status'],
      state.shopping.map((s) => [s.name, s.qty, s.price, s.category, s.store, s.bought ? 'Sudah Beli' : 'Belum Beli'])
    );
    downloadFile('my-task-beli-belah.csv', csv, 'text/csv;charset=utf-8');
    toast('CSV Beli-Belah dimuat turun.');
  }
  else if (action === 'reset-demo') {
    state = createDemoState();
    commit('Data demo berjaya dipulihkan.');
  }
});

document.addEventListener('change', (e) => {
  const el = e.target;
  const action = el.dataset.action;
  const id = el.dataset.id;

  if (action === 'toggle-task') {
    const t = state.tasks.find((x) => x.id === id);
    if (t) {
      t.status = el.checked ? 'Selesai' : 'Belum Mula';
      commit(el.checked ? 'Tugasan ditanda selesai.' : 'Tugasan dibuka semula.');
    }
  } else if (action === 'change-task-status') {
    const t = state.tasks.find((x) => x.id === id);
    if (t) {
      t.status = el.value;
      commit('Status tugasan dikemas kini.');
    }
  } else if (action === 'toggle-shop') {
    const s = state.shopping.find((x) => x.id === id);
    if (s) {
      s.bought = el.checked;
      commit();
    }
  } else if (action === 'toggle-packing') {
    const trip = getActiveTrip();
    const p = trip?.packing.find((x) => x.id === id);
    if (p) {
      p.packed = el.checked;
      commit();
    }
  } else if (action === 'toggle-instance-item') {
    const inst = state.activeInstances.find((x) => x.id === el.dataset.instanceId);
    const itm = inst?.items.find((x) => x.id === el.dataset.itemId);
    if (itm) {
      itm.done = el.checked;
      commit();
    }
  } else if (el.id === 'task-status-filter') {
    filters.taskStatus = el.value;
    render();
  } else if (el.id === 'task-prio-filter') {
    filters.taskPriority = el.value;
    render();
  } else if (el.id === 'task-sort') {
    filters.taskSort = el.value;
    render();
  } else if (el.id === 'shop-sort') {
    filters.shopSort = el.value;
    render();
  } else if (el.id === 'shop-cat-filter') {
    filters.shopCategory = el.value;
    render();
  } else if (el.id === 'trip-selector') {
    state.activeTripId = el.value;
    commit();
  } else if (el.id === 'import-json-input') {
    const file = el.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const incoming = parsed.data || parsed;
        if (!Array.isArray(incoming.tasks) || !Array.isArray(incoming.shopping)) {
          throw new Error('Format tidak sah');
        }
        state = {
          tasks: incoming.tasks,
          shopping: incoming.shopping,
          trips: Array.isArray(incoming.trips) ? incoming.trips : [],
          activeTripId: incoming.activeTripId || incoming.trips?.[0]?.id || null,
          presets: Array.isArray(incoming.presets) ? incoming.presets : []
        };
        commit('Data berjaya dipulihkan daripada JSON!');
      } catch {
        toast('Fail JSON tidak sah.');
      }
    };
    reader.readAsText(file);
  }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'task-search') {
    filters.taskQuery = e.target.value;
    render();
  } else if (e.target.id === 'shop-search') {
    filters.shopQuery = e.target.value;
    render();
  }
});

document.addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target;
  const fd = new FormData(form);
  const data = Object.fromEntries(fd.entries());

  if (form.id === 'form-task') {
    if (data.id) {
      const t = state.tasks.find((x) => x.id === data.id);
      if (t) Object.assign(t, { title: data.title.trim(), category: data.category.trim(), priority: data.priority, status: data.status, dueDate: data.dueDate, notes: data.notes.trim() });
    } else {
      state.tasks.unshift({ id: uid('tsk'), title: data.title.trim(), category: data.category.trim() || 'Umum', priority: data.priority, status: data.status, dueDate: data.dueDate, notes: data.notes.trim() });
    }
    closeModal();
    commit('Tugasan disimpan.');
  } else if (form.id === 'form-shop') {
    if (data.id) {
      const s = state.shopping.find((x) => x.id === data.id);
      if (s) Object.assign(s, { name: data.name.trim(), qty: data.qty.trim() || '1', price: Number(data.price) || 0, category: data.category.trim() || 'Umum', store: data.store.trim() });
    } else {
      state.shopping.unshift({ id: uid('shp'), name: data.name.trim(), qty: data.qty.trim() || '1', price: Number(data.price) || 0, category: data.category.trim() || 'Umum', store: data.store.trim(), bought: false });
    }
    closeModal();
    commit('Barang beli-belah disimpan.');
  } else if (form.id === 'form-trip') {
    if (data.id) {
      const tr = state.trips.find((x) => x.id === data.id);
      if (tr) Object.assign(tr, { name: data.name.trim(), destination: data.destination.trim(), startDate: data.startDate, endDate: data.endDate, notes: data.notes.trim() });
    } else {
      const newTrip = { id: uid('trip'), name: data.name.trim(), destination: data.destination.trim(), startDate: data.startDate, endDate: data.endDate, notes: data.notes.trim(), itinerary: [], packing: [] };
      state.trips.push(newTrip);
      state.activeTripId = newTrip.id;
    }
    closeModal();
    commit('Percutian disimpan.');
  } else if (form.id === 'form-itinerary') {
    const trip = getActiveTrip();
    if (!trip) return;
    if (data.id) {
      const it = trip.itinerary.find((x) => x.id === data.id);
      if (it) Object.assign(it, { day: Number(data.day) || 1, time: data.time, activity: data.activity.trim(), location: data.location.trim(), notes: data.notes.trim() });
    } else {
      trip.itinerary.push({ id: uid('itn'), day: Number(data.day) || 1, time: data.time, activity: data.activity.trim(), location: data.location.trim(), notes: data.notes.trim() });
    }
    closeModal();
    commit('Aktiviti itinerari disimpan.');
  } else if (form.id === 'form-packing') {
    const trip = getActiveTrip();
    if (!trip) return;
    if (data.id) {
      const p = trip.packing.find((x) => x.id === data.id);
      if (p) Object.assign(p, { name: data.name.trim(), category: data.category, qty: Number(data.qty) || 1 });
    } else {
      trip.packing.push({ id: uid('pck'), name: data.name.trim(), category: data.category, qty: Number(data.qty) || 1, packed: false });
    }
    closeModal();
    commit('Barang bawaan disimpan.');
  } else if (form.id === 'form-preset') {
    const items = JSON.parse(modalBodyEl.dataset.pendingItems || '[]');
    state.presets.unshift({
      id: uid('pre'),
      title: data.title.trim(),
      type: data.type,
      description: data.description.trim(),
      items
    });
    delete modalBodyEl.dataset.pendingItems;
    closeModal();
    commit('Preset baru disimpan untuk guna semula!');
  } else if (form.id === 'form-quick-card') {
    const lines = String(data.items || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const instance = {
      id: uid('act'),
      templateId: null,
      title: data.title.trim(),
      runNumber: 1,
      type: 'custom',
      emoji: data.emoji || '✨',
      createdAt: new Date().toISOString(),
      items: lines.map((text) => ({ id: uid('itm'), text, meta: '', done: false }))
    };
    state.activeInstances.unshift(instance);
    flashcardUI.activeCardIndex = 0;
    flashcardUI.flippedCards[instance.id] = false;
    closeModal();
    commit('Kad aktif baru dicipta! ✨');
  } else if (form.dataset.action === 'add-instance-item-form') {
    const inst = state.activeInstances.find((x) => x.id === form.dataset.id);
    const text = String(data.text || '').trim();
    if (inst && text) {
      inst.items.push({ id: uid('itm'), text, meta: '', done: false });
      commit('Item ditambah ke kad.');
    }
  }
});

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (theme === 'system') syncThemeUI();
});

let lastMobile = window.innerWidth <= 768;
window.addEventListener('resize', () => {
  const nowMobile = window.innerWidth <= 768;
  if (nowMobile !== lastMobile) {
    lastMobile = nowMobile;
    if (currentView === 'tasks' && viewMode === 'auto') render();
  }
});

applyTheme(theme);
updateBadges();
render();
