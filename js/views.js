export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function statusBadge(status) {
  if (status === 'Selesai') return 'badge-success';
  if (status === 'Dalam Proses') return 'badge-info';
  return 'badge-neutral';
}

function priorityBadge(priority) {
  if (priority === 'Tinggi') return 'badge-danger';
  if (priority === 'Sederhana') return 'badge-warning';
  return 'badge-neutral';
}

function priorityRank(priority) {
  if (priority === 'Tinggi') return 0;
  if (priority === 'Sederhana') return 1;
  return 2;
}

function dueBadge(dueDate, status) {
  if (!dueDate || status === 'Selesai') return '';
  const today = new Date().toISOString().slice(0, 10);
  if (dueDate < today) return '<span class="badge badge-danger">Tertunggak</span>';
  if (dueDate === today) return '<span class="badge badge-warning">Hari Ini</span>';
  return '';
}

function compareDueDate(a, b) {
  const da = a.dueDate || '9999-12-31';
  const db = b.dueDate || '9999-12-31';
  return da.localeCompare(db);
}

function sortTasks(tasks, sortBy = 'default') {
  return [...tasks].sort((a, b) => {
    const doneDiff = Number(a.status === 'Selesai') - Number(b.status === 'Selesai');
    if (doneDiff !== 0) return doneDiff;

    if (sortBy === 'priority') {
      return (
        priorityRank(a.priority) - priorityRank(b.priority) ||
        compareDueDate(a, b) ||
        a.title.localeCompare(b.title, 'ms')
      );
    }
    if (sortBy === 'dueDate') {
      return (
        compareDueDate(a, b) ||
        priorityRank(a.priority) - priorityRank(b.priority) ||
        a.title.localeCompare(b.title, 'ms')
      );
    }
    if (sortBy === 'title') {
      return a.title.localeCompare(b.title, 'ms');
    }
    // default ('Pintar'): tarikh terdekat dahulu, kemudian keutamaan
    return (
      compareDueDate(a, b) ||
      priorityRank(a.priority) - priorityRank(b.priority) ||
      a.title.localeCompare(b.title, 'ms')
    );
  });
}

const TYPE_META = {
  tasks: { emoji: '✅', label: 'Tugasan', cls: 'flashcard--tasks' },
  shopping: { emoji: '🛒', label: 'Beli-Belah', cls: 'flashcard--shopping' },
  packing: { emoji: '🎒', label: 'Pek Melancong', cls: 'flashcard--packing' },
  itinerary: { emoji: '🗓️', label: 'Itinerari', cls: 'flashcard--itinerary' },
  custom: { emoji: '✨', label: 'Kad Tugasan', cls: 'flashcard--custom' }
};

function renderFlashcard(inst, isFlipped) {
  const meta = TYPE_META[inst.type] || TYPE_META.custom;
  const total = inst.items.length;
  const doneCount = inst.items.filter((it) => it.done).length;
  const pct = total ? Math.round((doneCount / total) * 100) : 0;
  const runLabel = inst.runNumber > 1 ? ` • #${inst.runNumber}` : '';

  if (!isFlipped) {
    return `
      <article class="flashcard ${meta.cls}">
        <div class="flashcard-front">
          <div class="flashcard-sticker">${escapeHtml(inst.emoji || meta.emoji)}</div>
          <span class="badge badge-info">${meta.emoji} ${meta.label}${runLabel}</span>
          <h3 class="flashcard-title">${escapeHtml(inst.title)}</h3>
          <div class="flashcard-sub">
            ${total === 0 ? 'Tiada item lagi' : `${doneCount} daripada ${total} selesai`}
          </div>
          <div class="flashcard-progress-wrap">
            <div class="flashcard-progress-label">
              <span>Kemajuan</span>
              <span>${pct}%</span>
            </div>
            <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
          </div>
          <div class="flashcard-actions">
            <button type="button" class="btn btn-primary btn-cute" data-action="flip-card" data-id="${inst.id}">
              ✨ Buka Senarai (${total})
            </button>
            ${inst.templateId ? `<button type="button" class="btn btn-cute" data-action="activate-preset" data-id="${inst.templateId}" title="Aktifkan templat ini sekali lagi">🔁 Ulang</button>` : ''}
            <button type="button" class="btn btn-danger btn-cute" data-action="remove-active-instance" data-id="${inst.id}" title="Tutup kad aktif">🗑️</button>
          </div>
        </div>
      </article>
    `;
  }

  const sortedItems = [...inst.items].sort((a, b) => Number(a.done) - Number(b.done));
  return `
    <article class="flashcard ${meta.cls}">
      <div class="flashcard-back-head">
        <div style="min-width:0;">
          <span class="badge badge-info" style="margin-bottom:0.25rem;">${meta.emoji} ${meta.label}${runLabel}</span>
          <h3 class="card-title" style="word-break:break-word;">${escapeHtml(inst.title)}</h3>
        </div>
        <button type="button" class="btn btn-sm" data-action="flip-card" data-id="${inst.id}">🔄 Depan</button>
      </div>

      <div class="flashcard-progress-label">
        <span>${doneCount}/${total} selesai</span>
        <span>${pct}%</span>
      </div>
      <div class="progress-bar" style="margin-top:-0.5rem;"><div class="progress-fill" style="width:${pct}%"></div></div>

      ${sortedItems.length === 0
        ? '<div class="empty-state" style="padding:1rem;">Tiada item dalam kad ini.</div>'
        : `<div class="flashcard-checklist">
            ${sortedItems.map((it) => `
              <label class="flashcard-item ${it.done ? 'is-done' : ''}" style="cursor:pointer;">
                <input type="checkbox" class="item-check" data-action="toggle-instance-item" data-instance-id="${inst.id}" data-item-id="${it.id}" ${it.done ? 'checked' : ''} />
                <div style="min-width:0;flex:1;">
                  <div class="flashcard-item-text">${escapeHtml(it.text)}</div>
                  ${it.meta ? `<div class="flashcard-item-meta">${escapeHtml(it.meta)}</div>` : ''}
                </div>
              </label>
            `).join('')}
          </div>`
      }

      <form class="toolbar" data-action="add-instance-item-form" data-id="${inst.id}" style="gap:0.4rem;">
        <input type="text" class="input toolbar-grow" name="text" placeholder="+ Tambah item cepat..." required style="padding:0.42rem 0.65rem;font-size:0.84rem;" />
        <button type="submit" class="btn btn-primary btn-sm">Tambah</button>
      </form>

      <div class="task-card-footer">
        <button type="button" class="btn btn-sm" data-action="complete-all-instance" data-id="${inst.id}">✅ Selesai Semua</button>
        <button type="button" class="btn btn-sm btn-danger" data-action="remove-active-instance" data-id="${inst.id}">📦 Tutup Kad</button>
      </div>
    </article>
  `;
}

export function renderDashboard(state, ui = {}) {
  const instances = state.activeInstances || [];
  const deckMode = ui.flashcardLayout || 'deck';
  const flipped = ui.flippedCards || {};
  const safeIndex = instances.length ? Math.min(Math.max(ui.activeCardIndex || 0, 0), instances.length - 1) : 0;

  return `
    <section class="card">
      <div class="card-header" style="margin-bottom:0;">
        <div>
          <h2 class="card-title">Kad Aktif Semasa (${instances.length})</h2>
          <p style="margin:0.15rem 0 0;font-size:0.8rem;color:var(--text-muted);">Hanya templat yang diaktifkan dipaparkan di sini.</p>
        </div>
        <div class="toolbar">
          ${instances.length > 1 ? `
            <div class="view-toggle" role="group" aria-label="Susunan Kad">
              <button type="button" class="view-toggle-btn ${deckMode === 'deck' ? 'active' : ''}" data-action="set-flashcard-layout" data-mode="deck">🃏 Dek</button>
              <button type="button" class="view-toggle-btn ${deckMode === 'grid' ? 'active' : ''}" data-action="set-flashcard-layout" data-mode="grid">🗂️ Semua</button>
            </div>
          ` : ''}
          <button type="button" class="btn btn-sm" data-nav="presets">♻️ Pilih Templat</button>
          <button type="button" class="btn btn-primary btn-sm" data-action="open-quick-card-modal">+ Kad Baru</button>
        </div>
      </div>
    </section>

    ${instances.length === 0
      ? `<section class="card" style="text-align:center;padding:2rem 1.25rem;">
          <div style="font-size:2.6rem;margin-bottom:0.5rem;">🌸</div>
          <h3 style="margin:0 0 0.35rem;font-size:1.08rem;">Tiada Tugasan Aktif Sekarang</h3>
          <p style="margin:0 auto 1.1rem;max-width:420px;font-size:0.86rem;color:var(--text-muted);">
            Semua templat kekal tidak aktif sehingga anda mengaktifkannya. Anda boleh mengaktifkan templat yang sama berkali-kali!
          </p>
          ${state.presets.length > 0 ? `
            <div class="toolbar" style="justify-content:center;">
              ${state.presets.slice(0, 3).map((pre) => `
                <button type="button" class="btn btn-cute" data-action="activate-preset" data-id="${pre.id}">
                  🚀 ${escapeHtml(pre.title)}
                </button>
              `).join('')}
            </div>
          ` : `<button type="button" class="btn btn-primary btn-cute" data-action="open-quick-card-modal">+ Cipta Kad Pertama</button>`}
        </section>`
      : deckMode === 'deck'
        ? `<div class="flashcard-stage">
            <div class="flashcard-nav-bar">
              <button type="button" class="btn btn-sm" data-action="prev-flashcard" ${instances.length <= 1 ? 'disabled' : ''}>← Sebelum</button>
              <div class="flashcard-dots">
                ${instances.map((inst, idx) => `
                  <button type="button" class="flashcard-dot ${idx === safeIndex ? 'active' : ''}" data-action="goto-flashcard" data-index="${idx}" aria-label="Kad ${idx + 1}"></button>
                `).join('')}
              </div>
              <button type="button" class="btn btn-sm" data-action="next-flashcard" ${instances.length <= 1 ? 'disabled' : ''}>Seterus →</button>
            </div>
            ${renderFlashcard(instances[safeIndex], Boolean(flipped[instances[safeIndex].id]))}
          </div>`
        : `<div class="flashcard-grid">
            ${instances.map((inst) => renderFlashcard(inst, Boolean(flipped[inst.id]))).join('')}
          </div>`
    }
  `;
}

export function renderTasks(state, filters, viewMode = 'auto') {
  const q = (filters.taskQuery || '').toLowerCase();
  const statusFilter = filters.taskStatus || 'SEMUA';
  const prioFilter = filters.taskPriority || 'SEMUA';
  const sortBy = filters.taskSort || 'default';

  const isMobile = window.innerWidth <= 768;
  const effectiveMode = viewMode === 'auto' ? (isMobile ? 'cards' : 'table') : viewMode;

  const filtered = sortTasks(
    state.tasks.filter((t) => {
      const matchQ = !q || t.title.toLowerCase().includes(q) || (t.category || '').toLowerCase().includes(q) || (t.notes || '').toLowerCase().includes(q);
      const matchS = statusFilter === 'SEMUA'
        ? true
        : statusFilter === 'AKTIF'
          ? t.status !== 'Selesai'
          : t.status === statusFilter;
      const matchP = prioFilter === 'SEMUA' || t.priority === prioFilter;
      return matchQ && matchS && matchP;
    }),
    sortBy
  );

  return `
    <section class="card">
      <div class="card-header">
        <h2 class="card-title">Pengurusan Tugasan (${filtered.length})</h2>
        <div class="toolbar">
          <div class="view-toggle" role="group" aria-label="Mod Paparan Tugasan">
            <button type="button" class="view-toggle-btn ${effectiveMode === 'cards' ? 'active' : ''}" data-action="set-view-mode" data-mode="cards" title="Paparan Kad">🗂️ Kad</button>
            <button type="button" class="view-toggle-btn ${effectiveMode === 'table' ? 'active' : ''}" data-action="set-view-mode" data-mode="table" title="Paparan Jadual">📋 Jadual</button>
          </div>
          <button class="btn btn-sm" data-action="save-tasks-preset" title="Simpan tugasan semasa sebagai preset">💾 Preset</button>
          <button class="btn btn-primary btn-sm" data-action="open-task-modal">+ Tugasan</button>
        </div>
      </div>

      <div class="chip-bar" role="group" aria-label="Tapis Pantas">
        <button type="button" class="chip-btn ${statusFilter === 'SEMUA' && prioFilter === 'SEMUA' ? 'active' : ''}" data-action="quick-task-filter" data-status="SEMUA" data-prio="SEMUA">Semua</button>
        <button type="button" class="chip-btn ${statusFilter === 'AKTIF' && prioFilter === 'SEMUA' ? 'active' : ''}" data-action="quick-task-filter" data-status="AKTIF" data-prio="SEMUA">Aktif</button>
        <button type="button" class="chip-btn ${prioFilter === 'Tinggi' ? 'active' : ''}" data-action="quick-task-filter" data-status="AKTIF" data-prio="Tinggi">🔥 Keutamaan Tinggi</button>
        <button type="button" class="chip-btn ${statusFilter === 'Selesai' ? 'active' : ''}" data-action="quick-task-filter" data-status="Selesai" data-prio="SEMUA">✅ Selesai</button>
      </div>

      <div class="toolbar" style="margin-bottom: 0.9rem;">
        <input type="search" class="input toolbar-grow" id="task-search" placeholder="Cari tugasan, kategori atau catatan..." value="${escapeHtml(filters.taskQuery || '')}" />
        <select class="select toolbar-select" id="task-sort" aria-label="Susun tugasan">
          <option value="default" ${sortBy === 'default' ? 'selected' : ''}>Susun: Pintar</option>
          <option value="priority" ${sortBy === 'priority' ? 'selected' : ''}>Susun: Keutamaan</option>
          <option value="dueDate" ${sortBy === 'dueDate' ? 'selected' : ''}>Susun: Tarikh Akhir</option>
          <option value="title" ${sortBy === 'title' ? 'selected' : ''}>Susun: Tajuk (A–Z)</option>
        </select>
      </div>

      ${filtered.length === 0
        ? '<div class="empty-state">Tiada tugasan sepadan dengan carian anda.</div>'
        : effectiveMode === 'cards'
          ? `<div class="task-cards">
              ${filtered.map((t) => `
                <div class="task-card ${t.status === 'Selesai' ? 'is-done' : ''}">
                  <div class="item-main">
                    <input type="checkbox" class="item-check" data-action="toggle-task" data-id="${t.id}" ${t.status === 'Selesai' ? 'checked' : ''} aria-label="Tandakan selesai" />
                    <div style="min-width:0;flex:1;">
                      <div class="item-title">${escapeHtml(t.title)}</div>
                      ${t.notes ? `<div style="font-size:0.78rem;color:var(--text-muted);margin-top:0.15rem;">${escapeHtml(t.notes)}</div>` : ''}
                      <div class="item-meta">
                        <span class="badge badge-neutral">${escapeHtml(t.category || 'Umum')}</span>
                        <span class="badge ${priorityBadge(t.priority)}">${escapeHtml(t.priority)}</span>
                        ${dueBadge(t.dueDate, t.status)}
                        ${t.dueDate ? `<span>📅 ${escapeHtml(t.dueDate)}</span>` : ''}
                      </div>
                    </div>
                  </div>
                  <div class="task-card-footer">
                    <select class="select" style="padding:0.25rem 0.45rem;font-size:0.78rem;max-width:135px;" data-action="change-task-status" data-id="${t.id}" aria-label="Ubah status tugasan">
                      <option value="Belum Mula" ${t.status === 'Belum Mula' ? 'selected' : ''}>Belum Mula</option>
                      <option value="Dalam Proses" ${t.status === 'Dalam Proses' ? 'selected' : ''}>Dalam Proses</option>
                      <option value="Selesai" ${t.status === 'Selesai' ? 'selected' : ''}>Selesai</option>
                    </select>
                    <div class="row-actions">
                      <button class="btn btn-sm" data-action="edit-task" data-id="${t.id}" title="Sunting">✏️</button>
                      <button class="btn btn-sm btn-danger" data-action="delete-task" data-id="${t.id}" title="Padam">🗑️</button>
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>`
          : `<div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Selesai</th>
                    <th>Tugasan</th>
                    <th>Kategori</th>
                    <th>Keutamaan</th>
                    <th>Status</th>
                    <th>Tarikh</th>
                    <th>Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.map((t) => `
                    <tr>
                      <td>
                        <input type="checkbox" class="item-check" data-action="toggle-task" data-id="${t.id}" ${t.status === 'Selesai' ? 'checked' : ''} aria-label="Tandakan selesai" />
                      </td>
                      <td>
                        <div style="font-weight:600; ${t.status === 'Selesai' ? 'text-decoration:line-through;opacity:0.7;' : ''}">${escapeHtml(t.title)}</div>
                        ${t.notes ? `<div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(t.notes)}</div>` : ''}
                      </td>
                      <td><span class="badge badge-neutral">${escapeHtml(t.category || 'Umum')}</span></td>
                      <td><span class="badge ${priorityBadge(t.priority)}">${escapeHtml(t.priority)}</span></td>
                      <td>
                        <select class="select" style="padding:0.25rem 0.45rem;font-size:0.8rem;min-width:115px;" data-action="change-task-status" data-id="${t.id}" aria-label="Ubah status tugasan">
                          <option value="Belum Mula" ${t.status === 'Belum Mula' ? 'selected' : ''}>Belum Mula</option>
                          <option value="Dalam Proses" ${t.status === 'Dalam Proses' ? 'selected' : ''}>Dalam Proses</option>
                          <option value="Selesai" ${t.status === 'Selesai' ? 'selected' : ''}>Selesai</option>
                        </select>
                      </td>
                      <td>
                        <div>${escapeHtml(t.dueDate || '-')}</div>
                        ${dueBadge(t.dueDate, t.status)}
                      </td>
                      <td>
                        <div class="row-actions">
                          <button class="btn btn-sm" data-action="edit-task" data-id="${t.id}" title="Sunting">✏️</button>
                          <button class="btn btn-sm btn-danger" data-action="delete-task" data-id="${t.id}" title="Padam">🗑️</button>
                        </div>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>`
      }
    </section>
  `;
}

export function renderShopping(state, filters) {
  const q = (filters.shopQuery || '').toLowerCase();
  const catFilter = filters.shopCategory || 'SEMUA';
  const hideBought = Boolean(filters.shopHideBought);
  const sortBy = filters.shopSort || 'default';
  const categories = [...new Set(state.shopping.map((s) => s.category || 'Umum'))].sort((a, b) => a.localeCompare(b, 'ms'));

  const filtered = state.shopping
    .filter((s) => {
      const matchQ = !q || s.name.toLowerCase().includes(q) || (s.store || '').toLowerCase().includes(q);
      const matchC = catFilter === 'SEMUA' || (s.category || 'Umum') === catFilter;
      const matchB = !hideBought || !s.bought;
      return matchQ && matchC && matchB;
    })
    .sort((a, b) => {
      const boughtDiff = Number(a.bought) - Number(b.bought);
      if (boughtDiff !== 0) return boughtDiff;
      if (sortBy === 'price-asc') return (Number(a.price) || 0) - (Number(b.price) || 0) || a.name.localeCompare(b.name, 'ms');
      if (sortBy === 'price-desc') return (Number(b.price) || 0) - (Number(a.price) || 0) || a.name.localeCompare(b.name, 'ms');
      return a.name.localeCompare(b.name, 'ms');
    });

  const pendingTotal = state.shopping.filter((s) => !s.bought).reduce((sum, s) => sum + (Number(s.price) || 0), 0);
  const boughtCount = state.shopping.filter((s) => s.bought).length;

  return `
    <section class="kpi-grid-3">
      <div class="kpi-card">
        <span class="kpi-label">Belum Beli</span>
        <span class="kpi-value">${state.shopping.length - boughtCount}</span>
        <span class="kpi-sub">Item aktif</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Sudah Beli</span>
        <span class="kpi-value">${boughtCount}</span>
        <span class="kpi-sub">Selesai</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Anggaran Baki</span>
        <span class="kpi-value">RM ${pendingTotal.toFixed(2)}</span>
        <span class="kpi-sub">Baki belanja</span>
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <h2 class="card-title">Senarai Barang Perlu Dibeli</h2>
        <div class="toolbar">
          <button class="btn btn-sm" data-action="save-shopping-preset">💾 Preset</button>
          <button class="btn btn-sm" data-action="clear-bought">🧹 Bersih Selesai</button>
          <button class="btn btn-primary btn-sm" data-action="open-shopping-modal">+ Tambah</button>
        </div>
      </div>

      <div class="chip-bar">
        <button type="button" class="chip-btn ${!hideBought ? 'active' : ''}" data-action="toggle-hide-bought" data-hide="0">Semua (${state.shopping.length})</button>
        <button type="button" class="chip-btn ${hideBought ? 'active' : ''}" data-action="toggle-hide-bought" data-hide="1">Belum Beli Sahaja (${state.shopping.length - boughtCount})</button>
      </div>

      <div class="toolbar" style="margin-bottom: 0.9rem;">
        <input type="search" class="input toolbar-grow" id="shop-search" placeholder="Cari nama barang atau kedai..." value="${escapeHtml(filters.shopQuery || '')}" />
        <select class="select toolbar-select" id="shop-cat-filter" aria-label="Tapis kategori">
          <option value="SEMUA" ${catFilter === 'SEMUA' ? 'selected' : ''}>Semua Kategori</option>
          ${categories.map((c) => `<option value="${escapeHtml(c)}" ${catFilter === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
        </select>
        <select class="select toolbar-select" id="shop-sort" aria-label="Susun barang">
          <option value="default" ${sortBy === 'default' ? 'selected' : ''}>Susun: Nama (A–Z)</option>
          <option value="price-asc" ${sortBy === 'price-asc' ? 'selected' : ''}>Harga: Rendah → Tinggi</option>
          <option value="price-desc" ${sortBy === 'price-desc' ? 'selected' : ''}>Harga: Tinggi → Rendah</option>
        </select>
      </div>

      ${filtered.length === 0
        ? '<div class="empty-state">Senarai beli-belah kosong.</div>'
        : `<div class="item-list">
            ${filtered.map((s) => `
              <div class="list-row ${s.bought ? 'is-done' : ''}">
                <div class="item-main">
                  <input type="checkbox" class="item-check" data-action="toggle-shop" data-id="${s.id}" ${s.bought ? 'checked' : ''} aria-label="Tandakan sudah beli" />
                  <div>
                    <div class="item-title">${escapeHtml(s.name)}</div>
                    <div class="item-meta">
                      <span class="badge badge-neutral">${escapeHtml(s.category || 'Umum')}</span>
                      <span>Kuantiti: ${escapeHtml(s.qty || '1')}</span>
                      <span>• RM ${(Number(s.price) || 0).toFixed(2)}</span>
                      ${s.store ? `<span>• 🏪 ${escapeHtml(s.store)}</span>` : ''}
                    </div>
                  </div>
                </div>
                <div class="row-actions">
                  <button class="btn btn-sm" data-action="edit-shop" data-id="${s.id}" title="Sunting">✏️</button>
                  <button class="btn btn-sm btn-danger" data-action="delete-shop" data-id="${s.id}" title="Padam">🗑️</button>
                </div>
              </div>
            `).join('')}
          </div>`
      }
    </section>
  `;
}

export function renderTravel(state, filters) {
  const trip = state.trips.find((t) => t.id === state.activeTripId) || state.trips[0];
  const tab = filters.travelTab || 'itinerary';

  if (!trip) {
    return `
      <section class="card">
        <div class="empty-state">
          <p>Belum ada perancangan percutian.</p>
          <button class="btn btn-primary" data-action="open-trip-modal">+ Cipta Trip Pertama</button>
        </div>
      </section>
    `;
  }

  const packedCount = trip.packing.filter((p) => p.packed).length;
  const totalPack = trip.packing.length;
  const packPct = totalPack ? Math.round((packedCount / totalPack) * 100) : 0;

  const sortedItin = [...trip.itinerary].sort(
    (a, b) => (Number(a.day) - Number(b.day)) || String(a.time || '99:99').localeCompare(String(b.time || '99:99'))
  );
  const dayGroups = sortedItin.reduce((acc, item) => {
    const d = Number(item.day) || 1;
    if (!acc[d]) acc[d] = [];
    acc[d].push(item);
    return acc;
  }, {});
  const orderedDays = Object.entries(dayGroups).sort((a, b) => Number(a[0]) - Number(b[0]));

  return `
    <section class="card">
      <div class="card-header">
        <div class="toolbar" style="flex:1;">
          <select class="select" id="trip-selector" style="max-width:300px;" aria-label="Pilih percutian">
            ${state.trips.map((tr) => `<option value="${tr.id}" ${tr.id === trip.id ? 'selected' : ''}>✈️ ${escapeHtml(tr.name)}</option>`).join('')}
          </select>
          <button class="btn btn-sm" data-action="open-trip-modal">+ Trip Baru</button>
          <button class="btn btn-sm" data-action="edit-trip" data-id="${trip.id}" title="Sunting trip">✏️</button>
          <button class="btn btn-sm btn-danger" data-action="delete-trip" data-id="${trip.id}" title="Padam trip">🗑️</button>
        </div>
      </div>
      <div class="item-meta" style="margin-top:0;">
        <span>📍 <strong>${escapeHtml(trip.destination)}</strong></span>
        <span>• 📅 ${escapeHtml(trip.startDate || '-')} hingga ${escapeHtml(trip.endDate || '-')}</span>
        <span>• 🎒 Pek: ${packedCount}/${totalPack} (${packPct}%)</span>
      </div>
      <div class="progress-bar" style="margin-top:0.55rem;"><div class="progress-fill" style="width:${packPct}%"></div></div>
      ${trip.notes ? `<p style="margin:0.5rem 0 0;font-size:0.86rem;color:var(--text-muted);">${escapeHtml(trip.notes)}</p>` : ''}
    </section>

    <section class="card">
      <div class="tabs">
        <button class="tab-btn ${tab === 'itinerary' ? 'active' : ''}" data-action="travel-tab" data-tab="itinerary">🗓️ Itinerari (${trip.itinerary.length})</button>
        <button class="tab-btn ${tab === 'packing' ? 'active' : ''}" data-action="travel-tab" data-tab="packing">🎒 Senarai Bawaan (${packedCount}/${totalPack})</button>
      </div>

      ${tab === 'itinerary' ? `
        <div class="card-header">
          <h3 class="card-title">Jadual Perjalanan</h3>
          <div class="toolbar">
            <button class="btn btn-sm" data-action="save-itinerary-preset">💾 Preset Itinerari</button>
            <button class="btn btn-primary btn-sm" data-action="open-itinerary-modal">+ Aktiviti</button>
          </div>
        </div>
        ${sortedItin.length === 0
          ? '<div class="empty-state">Belum ada aktiviti itinerari.</div>'
          : `<div class="timeline-groups">
              ${orderedDays.map(([day, items]) => `
                <div>
                  <h4 class="timeline-day-title">📅 Hari ${escapeHtml(day)}</h4>
                  <div class="item-list">
                    ${items.map((it) => `
                      <div class="list-row">
                        <div class="item-main">
                          <span class="timeline-time">${escapeHtml(it.time || '--:--')}</span>
                          <div style="min-width:0;">
                            <div class="item-title">${escapeHtml(it.activity)}</div>
                            <div class="item-meta">
                              ${it.location ? `<span>📍 ${escapeHtml(it.location)}</span>` : ''}
                              ${it.notes ? `<span>• ${escapeHtml(it.notes)}</span>` : ''}
                            </div>
                          </div>
                        </div>
                        <div class="row-actions">
                          <button class="btn btn-sm" data-action="edit-itinerary" data-id="${it.id}" title="Sunting">✏️</button>
                          <button class="btn btn-sm btn-danger" data-action="delete-itinerary" data-id="${it.id}" title="Padam">🗑️</button>
                        </div>
                      </div>
                    `).join('')}
                  </div>
                </div>
              `).join('')}
            </div>`
        }
      ` : `
        <div class="card-header">
          <h3 class="card-title">Barang Untuk Dibawa</h3>
          <div class="toolbar">
            <button class="btn btn-sm" data-action="save-packing-preset">💾 Preset Pek</button>
            <button class="btn btn-primary btn-sm" data-action="open-packing-modal">+ Barang Pek</button>
          </div>
        </div>
        ${trip.packing.length === 0
          ? '<div class="empty-state">Belum ada barang dalam senarai bawaan.</div>'
          : `<div class="item-list">
              ${[...trip.packing].sort((a, b) => Number(a.packed) - Number(b.packed) || (a.category || '').localeCompare(b.category || '', 'ms') || a.name.localeCompare(b.name, 'ms')).map((p) => `
                <div class="list-row ${p.packed ? 'is-done' : ''}">
                  <div class="item-main">
                    <input type="checkbox" class="item-check" data-action="toggle-packing" data-id="${p.id}" ${p.packed ? 'checked' : ''} aria-label="Tandakan sudah pek" />
                    <div>
                      <div class="item-title">${escapeHtml(p.name)}</div>
                      <div class="item-meta">
                        <span class="badge badge-neutral">${escapeHtml(p.category || 'Lain-lain')}</span>
                        <span>Kuantiti: ${escapeHtml(p.qty || 1)}</span>
                      </div>
                    </div>
                  </div>
                  <div class="row-actions">
                    <button class="btn btn-sm" data-action="edit-packing" data-id="${p.id}" title="Sunting">✏️</button>
                    <button class="btn btn-sm btn-danger" data-action="delete-packing" data-id="${p.id}" title="Padam">🗑️</button>
                  </div>
                </div>
              `).join('')}
            </div>`
        }
      `}
    </section>
  `;
}

export function renderPresets(state) {
  const typeLabel = {
    packing: '🎒 Pek Melancong',
    shopping: '🛒 Beli-Belah',
    tasks: '✅ Tugasan',
    itinerary: '🗓️ Itinerari'
  };
  const instances = state.activeInstances || [];

  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Templat &amp; Preset (${state.presets.length})</h2>
          <p style="margin:0.2rem 0 0;font-size:0.84rem;color:var(--text-muted);">Templat tidak aktif sehingga anda mengaktifkannya. Boleh diaktifkan berulang kali.</p>
        </div>
      </div>

      ${state.presets.length === 0
        ? '<div class="empty-state">Tiada templat tersimpan. Simpan templat dari tab Tugasan, Beli-Belah, atau Melancong.</div>'
        : `<div class="grid-3">
            ${state.presets.map((pre) => {
              const activeCount = instances.filter((x) => x.templateId === pre.id).length;
              return `
                <div class="card" style="background:var(--bg-subtle);display:flex;flex-direction:column;gap:0.65rem;">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;">
                    <div style="display:flex;flex-wrap:wrap;gap:0.35rem;">
                      <span class="badge badge-info">${typeLabel[pre.type] || escapeHtml(pre.type)}</span>
                      ${activeCount > 0 ? `<span class="badge badge-success">${activeCount} aktif</span>` : '<span class="badge badge-neutral">Tidak aktif</span>'}
                    </div>
                    <button class="btn btn-sm btn-danger" data-action="delete-preset" data-id="${pre.id}" title="Padam templat">🗑️</button>
                  </div>
                  <div>
                    <div style="font-weight:700;font-size:0.96rem;">${escapeHtml(pre.title)}</div>
                    <div style="font-size:0.8rem;color:var(--text-muted);margin-top:0.2rem;">${escapeHtml(pre.description || '')}</div>
                  </div>
                  <div style="font-size:0.78rem;color:var(--text-muted);margin-top:auto;">
                    📦 ${pre.items.length} item dalam templat
                  </div>
                  <div class="toolbar" style="gap:0.4rem;">
                    <button class="btn btn-primary btn-sm" style="flex:1;" data-action="activate-preset" data-id="${pre.id}">🚀 Aktifkan Kad</button>
                    <button class="btn btn-sm" data-action="apply-preset" data-id="${pre.id}" title="Masukkan ke senarai tab">📋</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>`
      }
    </section>
  `;
}

export function renderSettings(themePref) {
  return `
    <div class="grid-2">
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">Paparan &amp; Aplikasi</h2>
        </div>
        <div class="item-list">
          <div class="list-row" style="flex-wrap:wrap;align-items:center;">
            <div>
              <div class="item-title">Tema Aplikasi</div>
              <div class="item-meta">Pilih Cerah, Gelap, atau ikut tetapan peranti.</div>
            </div>
            <div class="theme-segmented theme-segmented--inline" role="group" aria-label="Pilihan Tema">
              <button type="button" class="theme-seg-btn ${themePref === 'light' ? 'active' : ''}" data-set-theme="light">☀️ Cerah</button>
              <button type="button" class="theme-seg-btn ${themePref === 'dark' ? 'active' : ''}" data-set-theme="dark">🌙 Gelap</button>
              <button type="button" class="theme-seg-btn ${themePref === 'system' ? 'active' : ''}" data-set-theme="system">🖥️ Auto</button>
            </div>
          </div>
          <div class="list-row">
            <div>
              <div class="item-title">Cetak Ringkasan</div>
              <div class="item-meta">Cetak paparan semasa atau simpan sebagai PDF.</div>
            </div>
            <button class="btn btn-sm" data-action="print-page">🖨️ Cetak</button>
          </div>
          <div class="list-row">
            <div>
              <div class="item-title">Pasang sebagai Aplikasi (PWA)</div>
              <div class="item-meta">Akses pantas dari skrin utama &amp; sokongan luar talian.</div>
            </div>
            <button class="btn btn-sm btn-accent" data-action="install-app">📲 Pasang App</button>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">Sandaran, Pulih &amp; Eksport</h2>
        </div>
        <div class="item-list">
          <div class="list-row">
            <div>
              <div class="item-title">Sandaran Penuh (JSON)</div>
              <div class="item-meta">Muat turun semua tugasan, beli-belah, trip &amp; preset.</div>
            </div>
            <button class="btn btn-sm btn-primary" data-action="export-json">⬇️ Eksport JSON</button>
          </div>
          <div class="list-row">
            <div>
              <div class="item-title">Pulih Data (JSON)</div>
              <div class="item-meta">Muat naik fail sandaran JSON sebelum ini.</div>
            </div>
            <label class="btn btn-sm" style="cursor:pointer;">
              ⬆️ Import JSON
              <input type="file" id="import-json-input" accept="application/json,.json" hidden />
            </label>
          </div>
          <div class="list-row">
            <div>
              <div class="item-title">Eksport CSV</div>
              <div class="item-meta">Buka dalam Excel atau Google Sheets.</div>
            </div>
            <div class="row-actions">
              <button class="btn btn-sm" data-action="export-csv-tasks">Tugasan</button>
              <button class="btn btn-sm" data-action="export-csv-shop">Beli-Belah</button>
            </div>
          </div>
          <div class="list-row">
            <div>
              <div class="item-title">Set Semula Data Demo</div>
              <div class="item-meta">Pulihkan contoh data asal Bahasa Melayu.</div>
            </div>
            <button class="btn btn-sm btn-danger" data-action="reset-demo">↺ Set Semula</button>
          </div>
        </div>
      </section>
    </div>
  `;
}
