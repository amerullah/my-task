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

export function renderDashboard(state) {
  const activeTasks = state.tasks.filter((t) => t.status !== 'Selesai');
  const doneTasks = state.tasks.filter((t) => t.status === 'Selesai');
  const pendingShop = state.shopping.filter((s) => !s.bought);
  const estTotal = pendingShop.reduce((sum, s) => sum + (Number(s.price) || 0), 0);
  const activeTrip = state.trips.find((t) => t.id === state.activeTripId) || state.trips[0];
  const packedCount = activeTrip ? activeTrip.packing.filter((p) => p.packed).length : 0;
  const totalPack = activeTrip ? activeTrip.packing.length : 0;

  return `
    <section class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-label">Tugasan Aktif</span>
        <span class="kpi-value">${activeTasks.length}</span>
        <span class="kpi-sub">${doneTasks.length} daripada ${state.tasks.length} selesai</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Perlu Dibeli</span>
        <span class="kpi-value">${pendingShop.length}</span>
        <span class="kpi-sub">Anggaran RM ${estTotal.toFixed(2)}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Pek Melancong</span>
        <span class="kpi-value">${packedCount}/${totalPack}</span>
        <span class="kpi-sub">${activeTrip ? escapeHtml(activeTrip.name) : 'Tiada trip aktif'}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Preset Tersimpan</span>
        <span class="kpi-value">${state.presets.length}</span>
        <span class="kpi-sub">Sedia untuk diguna semula</span>
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <h2 class="card-title">Tindakan Pantas</h2>
      </div>
      <div class="toolbar">
        <button class="btn btn-primary" data-action="open-task-modal">+ Tambah Tugasan</button>
        <button class="btn" data-action="open-shopping-modal">+ Tambah Barang Beli</button>
        <button class="btn" data-action="open-trip-modal">+ Rancang Percutian</button>
        <button class="btn" data-nav="presets">♻️ Guna Preset</button>
      </div>
    </section>

    <div class="grid-2">
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">Tugasan Terkini</h2>
          <button class="btn btn-sm" data-nav="tasks">Lihat Semua</button>
        </div>
        ${activeTasks.length === 0
          ? '<div class="empty-state">Semua tugasan sudah selesai! 🎉</div>'
          : `<div class="item-list">
              ${activeTasks.slice(0, 4).map((t) => `
                <div class="list-row">
                  <div class="item-main">
                    <input type="checkbox" class="item-check" data-action="toggle-task" data-id="${t.id}" ${t.status === 'Selesai' ? 'checked' : ''} aria-label="Tandakan selesai" />
                    <div>
                      <div class="item-title">${escapeHtml(t.title)}</div>
                      <div class="item-meta">
                        <span class="badge ${statusBadge(t.status)}">${escapeHtml(t.status)}</span>
                        <span class="badge ${priorityBadge(t.priority)}">${escapeHtml(t.priority)}</span>
                        ${t.dueDate ? `<span>📅 ${escapeHtml(t.dueDate)}</span>` : ''}
                      </div>
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>`
        }
      </section>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">Senarai Perlu Dibeli</h2>
          <button class="btn btn-sm" data-nav="shopping">Lihat Semua</button>
        </div>
        ${pendingShop.length === 0
          ? '<div class="empty-state">Tiada barang tertangguh untuk dibeli.</div>'
          : `<div class="item-list">
              ${pendingShop.slice(0, 4).map((s) => `
                <div class="list-row">
                  <div class="item-main">
                    <input type="checkbox" class="item-check" data-action="toggle-shop" data-id="${s.id}" ${s.bought ? 'checked' : ''} aria-label="Tandakan sudah beli" />
                    <div>
                      <div class="item-title">${escapeHtml(s.name)}</div>
                      <div class="item-meta">
                        <span>${escapeHtml(s.qty)}</span>
                        <span>• RM ${(Number(s.price) || 0).toFixed(2)}</span>
                        ${s.store ? `<span>• ${escapeHtml(s.store)}</span>` : ''}
                      </div>
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>`
        }
      </section>
    </div>
  `;
}

export function renderTasks(state, filters) {
  const q = (filters.taskQuery || '').toLowerCase();
  const statusFilter = filters.taskStatus || 'SEMUA';
  const prioFilter = filters.taskPriority || 'SEMUA';

  const filtered = state.tasks.filter((t) => {
    const matchQ = !q || t.title.toLowerCase().includes(q) || (t.category || '').toLowerCase().includes(q) || (t.notes || '').toLowerCase().includes(q);
    const matchS = statusFilter === 'SEMUA' || t.status === statusFilter;
    const matchP = prioFilter === 'SEMUA' || t.priority === prioFilter;
    return matchQ && matchS && matchP;
  });

  return `
    <section class="card">
      <div class="card-header">
        <h2 class="card-title">Pengurusan Tugasan</h2>
        <div class="toolbar">
          <button class="btn btn-sm" data-action="save-tasks-preset" title="Simpan tugasan semasa sebagai preset">💾 Simpan Preset</button>
          <button class="btn btn-primary btn-sm" data-action="open-task-modal">+ Tugasan Baru</button>
        </div>
      </div>

      <div class="toolbar" style="margin-bottom: 0.9rem;">
        <input type="search" class="input toolbar-grow" id="task-search" placeholder="Cari tugasan, kategori atau catatan..." value="${escapeHtml(filters.taskQuery || '')}" />
        <select class="select toolbar-select" id="task-status-filter" aria-label="Tapis status">
          <option value="SEMUA" ${statusFilter === 'SEMUA' ? 'selected' : ''}>Semua Status</option>
          <option value="Belum Mula" ${statusFilter === 'Belum Mula' ? 'selected' : ''}>Belum Mula</option>
          <option value="Dalam Proses" ${statusFilter === 'Dalam Proses' ? 'selected' : ''}>Dalam Proses</option>
          <option value="Selesai" ${statusFilter === 'Selesai' ? 'selected' : ''}>Selesai</option>
        </select>
        <select class="select toolbar-select" id="task-prio-filter" aria-label="Tapis keutamaan">
          <option value="SEMUA" ${prioFilter === 'SEMUA' ? 'selected' : ''}>Semua Keutamaan</option>
          <option value="Tinggi" ${prioFilter === 'Tinggi' ? 'selected' : ''}>Tinggi</option>
          <option value="Sederhana" ${prioFilter === 'Sederhana' ? 'selected' : ''}>Sederhana</option>
          <option value="Rendah" ${prioFilter === 'Rendah' ? 'selected' : ''}>Rendah</option>
        </select>
      </div>

      ${filtered.length === 0
        ? '<div class="empty-state">Tiada tugasan sepadan dengan carian anda.</div>'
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
                    <td>${escapeHtml(t.dueDate || '-')}</td>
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
  const categories = [...new Set(state.shopping.map((s) => s.category || 'Umum'))];

  const filtered = state.shopping.filter((s) => {
    const matchQ = !q || s.name.toLowerCase().includes(q) || (s.store || '').toLowerCase().includes(q);
    const matchC = catFilter === 'SEMUA' || (s.category || 'Umum') === catFilter;
    return matchQ && matchC;
  });

  const pendingTotal = state.shopping.filter((s) => !s.bought).reduce((sum, s) => sum + (Number(s.price) || 0), 0);
  const boughtCount = state.shopping.filter((s) => s.bought).length;

  return `
    <section class="kpi-grid" style="grid-template-columns: repeat(3, minmax(0, 1fr));">
      <div class="kpi-card">
        <span class="kpi-label">Belum Dibeli</span>
        <span class="kpi-value">${state.shopping.length - boughtCount}</span>
        <span class="kpi-sub">Item dalam senarai</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Sudah Dibeli</span>
        <span class="kpi-value">${boughtCount}</span>
        <span class="kpi-sub">Selesai dibeli</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Anggaran Baki</span>
        <span class="kpi-value">RM ${pendingTotal.toFixed(2)}</span>
        <span class="kpi-sub">Jumlah belum dibeli</span>
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <h2 class="card-title">Senarai Barang Perlu Dibeli</h2>
        <div class="toolbar">
          <button class="btn btn-sm" data-action="save-shopping-preset">💾 Simpan Preset</button>
          <button class="btn btn-sm" data-action="clear-bought">🧹 Bersih Sudah Beli</button>
          <button class="btn btn-primary btn-sm" data-action="open-shopping-modal">+ Tambah Barang</button>
        </div>
      </div>

      <div class="toolbar" style="margin-bottom: 0.9rem;">
        <input type="search" class="input toolbar-grow" id="shop-search" placeholder="Cari nama barang atau kedai..." value="${escapeHtml(filters.shopQuery || '')}" />
        <select class="select toolbar-select" id="shop-cat-filter" aria-label="Tapis kategori">
          <option value="SEMUA" ${catFilter === 'SEMUA' ? 'selected' : ''}>Semua Kategori</option>
          ${categories.map((c) => `<option value="${escapeHtml(c)}" ${catFilter === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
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
  const sortedItin = [...trip.itinerary].sort((a, b) => (a.day - b.day) || String(a.time).localeCompare(String(b.time)));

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
        <span>• 🎒 Pek: ${packedCount}/${trip.packing.length}</span>
      </div>
      ${trip.notes ? `<p style="margin:0.5rem 0 0;font-size:0.86rem;color:var(--text-muted);">${escapeHtml(trip.notes)}</p>` : ''}
    </section>

    <section class="card">
      <div class="tabs">
        <button class="tab-btn ${tab === 'itinerary' ? 'active' : ''}" data-action="travel-tab" data-tab="itinerary">🗓️ Itinerari (${trip.itinerary.length})</button>
        <button class="tab-btn ${tab === 'packing' ? 'active' : ''}" data-action="travel-tab" data-tab="packing">🎒 Senarai Bawaan / Pek (${packedCount}/${trip.packing.length})</button>
      </div>

      ${tab === 'itinerary' ? `
        <div class="card-header">
          <h3 class="card-title">Jadual Perjalanan</h3>
          <div class="toolbar">
            <button class="btn btn-sm" data-action="save-itinerary-preset">💾 Simpan Preset Itinerari</button>
            <button class="btn btn-primary btn-sm" data-action="open-itinerary-modal">+ Aktiviti</button>
          </div>
        </div>
        ${sortedItin.length === 0
          ? '<div class="empty-state">Belum ada aktiviti itinerari.</div>'
          : `<div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Hari</th>
                    <th>Masa</th>
                    <th>Aktiviti</th>
                    <th>Lokasi</th>
                    <th>Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  ${sortedItin.map((it) => `
                    <tr>
                      <td><span class="badge badge-info">Hari ${it.day}</span></td>
                      <td>${escapeHtml(it.time || '-')}</td>
                      <td>
                        <div style="font-weight:600;">${escapeHtml(it.activity)}</div>
                        ${it.notes ? `<div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(it.notes)}</div>` : ''}
                      </td>
                      <td>${escapeHtml(it.location || '-')}</td>
                      <td>
                        <div class="row-actions">
                          <button class="btn btn-sm" data-action="edit-itinerary" data-id="${it.id}">✏️</button>
                          <button class="btn btn-sm btn-danger" data-action="delete-itinerary" data-id="${it.id}">🗑️</button>
                        </div>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>`
        }
      ` : `
        <div class="card-header">
          <h3 class="card-title">Barang Untuk Dibawa</h3>
          <div class="toolbar">
            <button class="btn btn-sm" data-action="save-packing-preset">💾 Simpan Preset Pek</button>
            <button class="btn btn-primary btn-sm" data-action="open-packing-modal">+ Barang Pek</button>
          </div>
        </div>
        ${trip.packing.length === 0
          ? '<div class="empty-state">Belum ada barang dalam senarai bawaan.</div>'
          : `<div class="item-list">
              ${trip.packing.map((p) => `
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
                    <button class="btn btn-sm" data-action="edit-packing" data-id="${p.id}">✏️</button>
                    <button class="btn btn-sm btn-danger" data-action="delete-packing" data-id="${p.id}">🗑️</button>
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

  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Preset &amp; Templat Guna Semula</h2>
          <p style="margin:0.2rem 0 0;font-size:0.84rem;color:var(--text-muted);">Simpan senarai yang kerap digunakan dan masukkan semula dengan satu klik.</p>
        </div>
      </div>

      ${state.presets.length === 0
        ? '<div class="empty-state">Tiada preset tersimpan. Simpan preset dari tab Tugasan, Beli-Belah, atau Melancong.</div>'
        : `<div class="grid-3">
            ${state.presets.map((pre) => `
              <div class="card" style="background:var(--bg-subtle);display:flex;flex-direction:column;gap:0.65rem;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;">
                  <span class="badge badge-info">${typeLabel[pre.type] || escapeHtml(pre.type)}</span>
                  <button class="btn btn-sm btn-danger" data-action="delete-preset" data-id="${pre.id}" title="Padam preset">🗑️</button>
                </div>
                <div>
                  <div style="font-weight:700;font-size:0.96rem;">${escapeHtml(pre.title)}</div>
                  <div style="font-size:0.8rem;color:var(--text-muted);margin-top:0.2rem;">${escapeHtml(pre.description || '')}</div>
                </div>
                <div style="font-size:0.78rem;color:var(--text-muted);margin-top:auto;">
                  📦 ${pre.items.length} item tersimpan
                </div>
                <button class="btn btn-primary btn-sm" data-action="apply-preset" data-id="${pre.id}">♻️ Guna Semula Sekarang</button>
              </div>
            `).join('')}
          </div>`
      }
    </section>
  `;
}

export function renderSettings(theme) {
  return `
    <div class="grid-2">
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">Paparan &amp; Aplikasi</h2>
        </div>
        <div class="item-list">
          <div class="list-row">
            <div>
              <div class="item-title">Tema Aplikasi</div>
              <div class="item-meta">Pilih mod Cerah atau Gelap (disimpan automatik).</div>
            </div>
            <button class="btn btn-sm" data-action="toggle-theme">
              ${theme === 'dark' ? '☀️ Mod Cerah' : '🌙 Mod Gelap'}
            </button>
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
