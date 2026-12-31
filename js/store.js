const STORAGE_KEY = 'my_task_app_v1';
const THEME_KEY = 'my_task_theme';

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createDemoState() {
  return {
    tasks: [
      {
        id: uid('tsk'),
        title: 'Bayar bil elektrik TNB & internet Unifi',
        category: 'Kewangan',
        priority: 'Tinggi',
        status: 'Belum Mula',
        dueDate: '2026-01-05',
        notes: 'Semak jumlah dalam aplikasi sebelum bayar.'
      },
      {
        id: uid('tsk'),
        title: 'Siapkan laporan mingguan projek',
        category: 'Kerja',
        priority: 'Tinggi',
        status: 'Dalam Proses',
        dueDate: '2026-01-03',
        notes: 'Masukkan carta prestasi suku tahun.'
      },
      {
        id: uid('tsk'),
        title: 'Servis kereta berkala 60,000 km',
        category: 'Peribadi',
        priority: 'Sederhana',
        status: 'Belum Mula',
        dueDate: '2026-01-10',
        notes: 'Tempah slot pagi di pusat servis.'
      },
      {
        id: uid('tsk'),
        title: 'Kemas rak buku & susun dokumen penting',
        category: 'Rumah',
        priority: 'Rendah',
        status: 'Selesai',
        dueDate: '2025-12-30',
        notes: 'Fail cukai dan insurans di rak atas.'
      }
    ],
    shopping: [
      {
        id: uid('shp'),
        name: 'Beras Basmati 5kg',
        qty: '1 pek',
        price: 38.50,
        category: 'Dapur',
        store: 'Mydin',
        bought: false
      },
      {
        id: uid('shp'),
        name: 'Minyak Masak 5kg',
        qty: '1 botol',
        price: 31.00,
        category: 'Dapur',
        store: 'Lotus’s',
        bought: false
      },
      {
        id: uid('shp'),
        name: 'Powerbank 20,000mAh',
        qty: '1 unit',
        price: 89.00,
        category: 'Elektronik',
        store: 'Shopee / Kedai',
        bought: false
      },
      {
        id: uid('shp'),
        name: 'Ubat Gigi & Berus Gigi Travel',
        qty: '2 set',
        price: 16.00,
        category: 'Peribadi',
        store: 'Watsons',
        bought: true
      }
    ],
    trips: [
      {
        id: 'trip_langkawi',
        name: 'Percutian Pulau Langkawi (3H2M)',
        destination: 'Langkawi, Kedah',
        startDate: '2026-01-16',
        endDate: '2026-01-18',
        notes: 'Bawa salinan tempahan hotel & kereta sewa.',
        itinerary: [
          { id: uid('itn'), day: 1, time: '09:30', activity: 'Tiba di Lapangan Terbang & ambil kereta sewa', location: 'LGK Airport', notes: 'Semak minyak & kondisi kereta' },
          { id: uid('itn'), day: 1, time: '14:00', activity: 'Daftar masuk hotel & rehat', location: 'Pantai Cenang', notes: '' },
          { id: uid('itn'), day: 1, time: '17:30', activity: 'Jalan-jalan pantai & makan malam makanan laut', location: 'Pantai Cenang', notes: '' },
          { id: uid('itn'), day: 2, time: '09:00', activity: 'Naik SkyCab & SkyBridge', location: 'Oriental Village', notes: 'Beli tiket awal atas talian' },
          { id: uid('itn'), day: 2, time: '15:00', activity: 'Island Hopping (Tasik Dayang Bunting)', location: 'Jeti Teluk Baru', notes: 'Pakai sunblock' },
          { id: uid('itn'), day: 3, time: '11:00', activity: 'Beli coklat & cenderahati bebas cukai', location: 'Kuah', notes: 'Bawa beg tambahan' }
        ],
        packing: [
          { id: uid('pck'), name: 'Kad Pengenalan & Lesen Memandu', category: 'Dokumen', qty: 1, packed: true },
          { id: uid('pck'), name: 'Pakaian mandi & selipar pantai', category: 'Pakaian', qty: 2, packed: false },
          { id: uid('pck'), name: 'Sunblock SPF50 & cermin mata hitam', category: 'Kesihatan', qty: 1, packed: false },
          { id: uid('pck'), name: 'Pengecas telefon & Powerbank', category: 'Elektronik', qty: 1, packed: true },
          { id: uid('pck'), name: 'Ubat tahan mabuk laut & plaster', category: 'Kesihatan', qty: 1, packed: false }
        ]
      }
    ],
    activeTripId: 'trip_langkawi',
    activeInstances: [],
    presets: [
      {
        id: 'pre_beach',
        title: 'Pek Percutian Pantai (3H2M)',
        type: 'packing',
        description: 'Senarai barang asas wajib bawa untuk percutian pulau atau pantai.',
        items: [
          { name: 'Kad Pengenalan / Pasport', category: 'Dokumen', qty: 1 },
          { name: 'Baju T-shirt & seluar pendek', category: 'Pakaian', qty: 4 },
          { name: 'Pakaian mandi & tuala mikrofiber', category: 'Pakaian', qty: 2 },
          { name: 'Selipar kalis air', category: 'Pakaian', qty: 1 },
          { name: 'Sunblock SPF50', category: 'Kesihatan', qty: 1 },
          { name: 'Powerbank & kabel pengecas', category: 'Elektronik', qty: 1 },
          { name: 'Beg kalis air (Dry bag)', category: 'Lain-lain', qty: 1 }
        ]
      },
      {
        id: 'pre_groceries',
        title: 'Beli-Belah Barang Dapur Asas',
        type: 'shopping',
        description: 'Preset barangan dapur bulanan untuk isi semula stok rumah.',
        items: [
          { name: 'Beras 5kg', qty: '1 pek', price: 32.00, category: 'Dapur', store: 'Pasar Raya' },
          { name: 'Telur Gred A (30 biji)', qty: '1 papan', price: 15.50, category: 'Dapur', store: 'Pasar Raya' },
          { name: 'Minyak Masak', qty: '1 botol', price: 29.90, category: 'Dapur', store: 'Pasar Raya' },
          { name: 'Bawang Merah & Bawang Putih', qty: '1kg', price: 9.00, category: 'Dapur', store: 'Pasar Basah' },
          { name: 'Sabun Pencuci Pinggan', qty: '1 botol', price: 6.50, category: 'Rumah', store: 'Pasar Raya' }
        ]
      },
      {
        id: 'pre_before_travel',
        title: 'Senarai Semak Sebelum Travel',
        type: 'tasks',
        description: 'Tugasan penting sebelum meninggalkan rumah untuk melancong.',
        items: [
          { title: 'Kunci semua pintu, tingkap & pagar rumah', category: 'Rumah', priority: 'Tinggi' },
          { title: 'Cabut plag peralatan elektrik tidak perlu', category: 'Rumah', priority: 'Tinggi' },
          { title: 'Buang sampah & kosongkan peti sejuk barang mudah rosak', category: 'Rumah', priority: 'Sederhana' },
          { title: 'Muat turun peta luar talian & pas masuk penerbangan', category: 'Travel', priority: 'Tinggi' }
        ]
      }
    ]
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDemoState();
    const parsed = JSON.parse(raw);
    return {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      shopping: Array.isArray(parsed.shopping) ? parsed.shopping : [],
      trips: Array.isArray(parsed.trips) ? parsed.trips : [],
      activeTripId: parsed.activeTripId || (parsed.trips?.[0]?.id ?? null),
      activeInstances: Array.isArray(parsed.activeInstances) ? parsed.activeInstances : [],
      presets: Array.isArray(parsed.presets) ? parsed.presets : []
    };
  } catch {
    return createDemoState();
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function loadTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  return 'system';
}

export function saveTheme(theme) {
  localStorage.setItem(THEME_KEY, theme);
}

export function resolveTheme(pref) {
  if (pref === 'dark' || pref === 'light') return pref;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const VIEW_MODE_KEY = 'my_task_view_mode';

export function loadViewMode() {
  const saved = localStorage.getItem(VIEW_MODE_KEY);
  if (saved === 'cards' || saved === 'table') return saved;
  return 'auto';
}

export function saveViewMode(mode) {
  localStorage.setItem(VIEW_MODE_KEY, mode);
}

export function exportJSON(state) {
  const payload = {
    app: 'My Task',
    exportedAt: new Date().toISOString(),
    data: state
  };
  return JSON.stringify(payload, null, 2);
}

export function toCSV(headers, rows) {
  const esc = (val) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };
  return [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
}
