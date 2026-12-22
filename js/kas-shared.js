const IURAN_KAS_PASTI = 5000;
const IURAN_SAMPAH_PASTI = 25000;
const IURAN_AGUSTUSAN_PASTI = 10000;
const BATAS_TANGGAL_PEMBAYARAN = 10;
const MIN_TAHUN_KAS_SAMPAH = 2027;
const ALL_IURAN_TYPES = ['kas', 'sampah', 'agustusan'];

function isIuranStartedInYear(iuranType, tahun) {
  const y = Number(tahun);
  if (!y) return false;
  if (iuranType === 'kas' || iuranType === 'sampah') {
    return y >= MIN_TAHUN_KAS_SAMPAH;
  }
  return true;
}

const daftarBulan = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const sekarang = new Date();
const bulanSekarang = daftarBulan[sekarang.getMonth()];
const tahunSekarang = sekarang.getFullYear();

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function compareNoRumah(a, b) {
  return String(a || '').trim().localeCompare(String(b || '').trim(), 'id', {
    numeric: true,
    sensitivity: 'base'
  });
}

function sortByNoRumah(list) {
  return (list || []).slice().sort((a, b) => compareNoRumah(a && a.noRumah, b && b.noRumah));
}

const RUPIAH_FORMATTER = new Intl.NumberFormat('id-ID');

function formatRupiah(nominal) {
  return `Rp ${RUPIAH_FORMATTER.format(Number(nominal || 0))}`;
}

function getTodayIsoDate() {
  const y = sekarang.getFullYear();
  const m = String(sekarang.getMonth() + 1).padStart(2, '0');
  const d = String(sekarang.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getKasYear(item) {
  return String(item.tahun || tahunSekarang);
}

function getKasNominal(item) {
  return Number(item.nominal ?? IURAN_KAS_PASTI);
}

function getSampahNominal(item) {
  return Number(item.nominal ?? IURAN_SAMPAH_PASTI);
}

function getAgustusanNominal(item) {
  return Number(item.nominal ?? IURAN_AGUSTUSAN_PASTI);
}

function getBulanTahunFromDate(dateStr) {
  if (!dateStr || !dateStr.includes('-')) {
    return { bulan: bulanSekarang, tahun: String(tahunSekarang) };
  }
  const [tahunPart, bulanPart] = dateStr.split('-');
  const bulanIndex = Number(bulanPart) - 1;
  return {
    bulan: daftarBulan[bulanIndex] || bulanSekarang,
    tahun: tahunPart || String(tahunSekarang)
  };
}

function getPengeluaranYear(item) {
  return getBulanTahunFromDate(item.tanggal).tahun;
}

function formatTanggalId(dateStr) {
  if (!dateStr || !dateStr.includes('-')) return '-';
  const [tahun, bulan, tanggal] = dateStr.split('-');
  return `${tanggal}/${bulan}/${tahun}`;
}

function formatJudulPeriode(prefix, bulan, tahun) {
  if (bulan === 'Semua' && tahun === 'Semua') {
    return `${prefix}: Semua Bulan & Semua Tahun`;
  }
  if (bulan === 'Semua') {
    return `${prefix}: Semua Bulan (${tahun})`;
  }
  if (tahun === 'Semua') {
    return `${prefix}: ${bulan} (Semua Tahun)`;
  }
  return `${prefix}: ${bulan} ${tahun}`;
}

function populateYearFilter(selectEl, items, getYearFn, preferredValue) {
  const previousValue = preferredValue ?? selectEl.value ?? String(tahunSekarang);
  const yearSet = new Set([String(tahunSekarang)]);

  items.forEach((item) => {
    const y = String(getYearFn(item) || '').trim();
    if (y) yearSet.add(y);
  });

  const sortedYears = Array.from(yearSet).sort((a, b) => Number(b) - Number(a));

  selectEl.innerHTML = '';
  sortedYears.forEach((year) => {
    const opt = document.createElement('option');
    opt.value = year;
    opt.textContent = year;
    selectEl.appendChild(opt);
  });

  const allOpt = document.createElement('option');
  allOpt.value = 'Semua';
  allOpt.textContent = 'Semua Tahun';
  selectEl.appendChild(allOpt);

  if (previousValue === 'Semua' || sortedYears.includes(previousValue)) {
    selectEl.value = previousValue;
  } else {
    selectEl.value = String(tahunSekarang);
  }
}

function initWargaAutofill(selectId = 'pilihWarga', noRumahId = 'noRumah', namaWargaId = 'namaWarga') {
  const selectEl = document.getElementById(selectId);
  const noRumahEl = document.getElementById(noRumahId);
  const namaWargaEl = document.getElementById(namaWargaId);
  if (!noRumahEl || !namaWargaEl) return;

  const dataWarga = sortByNoRumah(JSON.parse(localStorage.getItem('data_warga')) || []);

  window._wargaAutofillData = dataWarga;

  if (selectEl) {
    const prevSelected = selectEl.value;
    selectEl.innerHTML = '';
    const defaultOpt = document.createElement('option');
    defaultOpt.value = '';
    defaultOpt.textContent = dataWarga.length > 0
      ? '-- Pilih Warga Terdaftar --'
      : '-- Belum Ada Data Warga (Isi Manual) --';
    selectEl.appendChild(defaultOpt);

    dataWarga.forEach((w, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = `${w.noRumah} - ${w.nama}`;
      selectEl.appendChild(opt);
    });
    if (prevSelected && dataWarga[Number(prevSelected)]) {
      selectEl.value = prevSelected;
    }

    if (!selectEl.dataset.wargaBound) {
      selectEl.dataset.wargaBound = 'true';
      selectEl.addEventListener('change', () => {
        if (selectEl.value === '') return;
        const list = window._wargaAutofillData || [];
        const warga = list[Number(selectEl.value)];
        if (!warga) return;
        noRumahEl.value = warga.noRumah;
        namaWargaEl.value = warga.nama;
      });
    }
  }

  let datalist = document.getElementById('wargaDatalist');
  if (!datalist) {
    datalist = document.createElement('datalist');
    datalist.id = 'wargaDatalist';
    document.body.appendChild(datalist);
  }
  datalist.innerHTML = '';
  dataWarga.forEach((w) => {
    const opt = document.createElement('option');
    opt.value = w.noRumah;
    opt.label = w.nama;
    datalist.appendChild(opt);
  });
  noRumahEl.setAttribute('list', 'wargaDatalist');

  if (!noRumahEl.dataset.wargaBound) {
    noRumahEl.dataset.wargaBound = 'true';
    noRumahEl.addEventListener('input', () => {
      const val = noRumahEl.value.trim().toLowerCase();
      const list = window._wargaAutofillData || [];
      const match = list.find((w) => (w.noRumah || '').trim().toLowerCase() === val);
      if (match) {
        namaWargaEl.value = match.nama;
      }
    });
  }
}

function isMonthEnded(tahun, bulanName) {
  const bulanIdx = daftarBulan.indexOf(bulanName);
  const y = Number(tahun);
  if (bulanIdx === -1 || !y) return false;

  const now = new Date();
  const cy = now.getFullYear();
  const cm = now.getMonth();
  const cd = now.getDate();

  if (y < cy) return true;
  if (y === cy && bulanIdx < cm) return true;
  if (y === cy && bulanIdx === cm && cd > BATAS_TANGGAL_PEMBAYARAN) return true;
  return false;
}

function getEndOfMonthIsoDate(tahun, bulanName) {
  const bulanIdx = daftarBulan.indexOf(bulanName);
  const y = Number(tahun);
  return `${y}-${String(bulanIdx + 1).padStart(2, '0')}-${String(BATAS_TANGGAL_PEMBAYARAN).padStart(2, '0')}`;
}

function getLatestEndedMonthPeriod() {
  const now = new Date();
  const cy = now.getFullYear();
  const cm = now.getMonth();
  const cd = now.getDate();

  if (cd > BATAS_TANGGAL_PEMBAYARAN) {
    return { bulan: daftarBulan[cm], tahun: String(cy) };
  }
  if (cm === 0) {
    return { bulan: 'Desember', tahun: String(cy - 1) };
  }
  return { bulan: daftarBulan[cm - 1], tahun: String(cy) };
}

function normalizeOwnerName(nama) {
  return String(nama || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function getWargaActiveIuran(warga) {
  if (!warga) return [...ALL_IURAN_TYPES];
  const raw = warga.iuranAktif;
  if (raw === 'none') return [];
  if (Array.isArray(raw)) {
    return ALL_IURAN_TYPES.filter((t) => raw.includes(t));
  }
  if (typeof raw === 'string' && raw.trim() !== '') {
    const parts = raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    return ALL_IURAN_TYPES.filter((t) => parts.includes(t));
  }
  return [...ALL_IURAN_TYPES];
}

function serializeWargaActiveIuran(types) {
  const valid = ALL_IURAN_TYPES.filter((t) => (types || []).includes(t));
  return valid.length > 0 ? valid.join(',') : 'none';
}

function getOwnerOrHouseKey(item) {
  const owner = normalizeOwnerName(item && item.nama);
  if (owner) return `owner:${owner}`;
  return `house:${String((item && item.noRumah) || '').trim().toLowerCase()}`;
}

function getPeriodIndex(tahun, bulanName) {
  const y = Number(tahun);
  const m = daftarBulan.indexOf(bulanName);
  if (!y || m === -1) return -1;
  return y * 12 + m;
}

function getEntryPeriodIndex(tanggalMasuk) {
  if (!tanggalMasuk || !String(tanggalMasuk).includes('-')) return -1;
  const parts = String(tanggalMasuk).split('-');
  const y = Number(parts[0]);
  const m = Number(parts[1]) - 1;
  if (!y || m < 0 || m > 11) return -1;
  return y * 12 + m;
}

function isPeriodEligibleForWarga(warga, tahun, bulanName) {
  if (!warga || !warga.tanggalMasuk) return true;
  const entryIdx = getEntryPeriodIndex(warga.tanggalMasuk);
  if (entryIdx === -1) return true;
  if (tahun === 'Semua' || bulanName === 'Semua') return true;
  const periodIdx = getPeriodIndex(tahun, bulanName);
  if (periodIdx === -1) return true;
  return periodIdx >= entryIdx;
}

function getUniqueBillableWarga(rawWargaList, iuranType = null) {
  const active = sortByNoRumah((rawWargaList || []).filter((w) => w && w.noRumah && w.status !== 'Kosong'));
  const map = new Map();
  active.forEach((w) => {
    const key = getOwnerOrHouseKey(w);
    const rumahTrim = String(w.noRumah || '').trim();
    const wargaIuran = getWargaActiveIuran(w);
    const tglMasuk = String(w.tanggalMasuk || '').trim();
    if (!map.has(key)) {
      map.set(key, {
        key,
        noRumah: rumahTrim,
        houses: [rumahTrim],
        nama: String(w.nama || '').trim(),
        status: w.status,
        tanggalMasuk: tglMasuk,
        iuranList: [...wargaIuran]
      });
    } else {
      const existing = map.get(key);
      if (!existing.houses.some((h) => h.toLowerCase() === rumahTrim.toLowerCase())) {
        existing.houses.push(rumahTrim);
        existing.houses.sort(compareNoRumah);
        existing.noRumah = existing.houses.join(', ');
      }
      if (tglMasuk && (!existing.tanggalMasuk || tglMasuk < existing.tanggalMasuk)) {
        existing.tanggalMasuk = tglMasuk;
      }
      wargaIuran.forEach((t) => {
        if (!existing.iuranList.includes(t)) {
          existing.iuranList.push(t);
        }
      });
    }
  });
  const merged = Array.from(map.values()).sort((a, b) => compareNoRumah(a.noRumah, b.noRumah));
  if (iuranType) {
    return merged.filter((u) => u.iuranList.includes(iuranType));
  }
  return merged;
}

function isSameOwnerOrHouse(item, targetWarga) {
  const targetOwner = normalizeOwnerName(targetWarga && targetWarga.nama);
  const itemOwner = normalizeOwnerName(item && item.nama);
  if (targetOwner && itemOwner && targetOwner === itemOwner) {
    return true;
  }
  const itemRumah = String((item && item.noRumah) || '').trim().toLowerCase();
  const houses = (targetWarga && targetWarga.houses) || [String((targetWarga && targetWarga.noRumah) || '').trim()];
  return houses.some((h) => h.toLowerCase() === itemRumah)
    || itemRumah === String((targetWarga && targetWarga.noRumah) || '').trim().toLowerCase();
}

const _autoMarkCache = new Set();

function resetAutoMarkCache() {
  _autoMarkCache.clear();
}

function autoMarkUnpaidForPeriod(bulan, tahun, targetTables = ['kas', 'sampah', 'agustusan']) {
  if (!bulan || bulan === 'Semua' || !tahun || tahun === 'Semua') {
    return { kasAdded: 0, sampahAdded: 0, agustusanAdded: 0 };
  }
  if (Number(tahun) < tahunSekarang - 1 || !isMonthEnded(tahun, bulan)) {
    return { kasAdded: 0, sampahAdded: 0, agustusanAdded: 0 };
  }

  const cacheKey = `${tahun}|${bulan}|${targetTables.join(',')}`;
  if (_autoMarkCache.has(cacheKey)) {
    return { kasAdded: 0, sampahAdded: 0, agustusanAdded: 0 };
  }
  _autoMarkCache.add(cacheKey);

  const rawWarga = JSON.parse(localStorage.getItem('data_warga')) || [];
  const tahunStr = String(tahun);
  const dataWargaKas = getUniqueBillableWarga(rawWarga, 'kas').filter((w) => isPeriodEligibleForWarga(w, tahunStr, bulan));
  const dataWargaSampah = getUniqueBillableWarga(rawWarga, 'sampah').filter((w) => isPeriodEligibleForWarga(w, tahunStr, bulan));
  const dataWargaAgustusan = getUniqueBillableWarga(rawWarga, 'agustusan').filter((w) => isPeriodEligibleForWarga(w, tahunStr, bulan));

  const endDateStr = getEndOfMonthIsoDate(tahunStr, bulan);
  let kasAdded = 0;
  let sampahAdded = 0;
  let agustusanAdded = 0;

  if (targetTables.includes('kas') && isIuranStartedInYear('kas', tahunStr) && dataWargaKas.length > 0) {
    const dataKas = JSON.parse(localStorage.getItem('data_kas')) || [];
    dataWargaKas.forEach((w) => {
      const exists = dataKas.some(
        (item) => isSameOwnerOrHouse(item, w)
          && item.bulan === bulan
          && String(item.tahun || tahunSekarang) === tahunStr
          && (item.jenis || 'kas') === 'kas'
      );
      if (!exists) {
        dataKas.push({
          noRumah: w.noRumah,
          nama: w.nama,
          bulan,
          tahun: tahunStr,
          tanggal: endDateStr,
          nominal: IURAN_KAS_PASTI,
          status: 'Belum',
          jenis: 'kas',
          keterangan: 'Iuran Kas Wajib'
        });
        kasAdded += 1;
      }
    });
    if (kasAdded > 0) {
      if (window.AppDB) {
        window.AppDB.saveTable('data_kas', dataKas);
      } else {
        localStorage.setItem('data_kas', JSON.stringify(dataKas));
      }
    }
  }

  if (targetTables.includes('sampah') && isIuranStartedInYear('sampah', tahunStr) && dataWargaSampah.length > 0) {
    const dataSampah = JSON.parse(localStorage.getItem('data_sampah') || localStorage.getItem('data_kematian') || '[]');
    dataWargaSampah.forEach((w) => {
      const exists = dataSampah.some((item) => {
        const period = getBulanTahunFromDate(item.tanggal);
        return isSameOwnerOrHouse(item, w)
          && period.bulan === bulan
          && period.tahun === tahunStr;
      });
      if (!exists) {
        dataSampah.push({
          noRumah: w.noRumah,
          nama: w.nama,
          nominal: IURAN_SAMPAH_PASTI,
          tanggal: endDateStr,
          status: 'Belum'
        });
        sampahAdded += 1;
      }
    });
    if (sampahAdded > 0) {
      if (window.AppDB) {
        window.AppDB.saveTable('data_sampah', dataSampah);
      } else {
        localStorage.setItem('data_sampah', JSON.stringify(dataSampah));
      }
    }
  }

  if (targetTables.includes('agustusan') && dataWargaAgustusan.length > 0) {
    const dataAgustusan = JSON.parse(localStorage.getItem('data_agustusan')) || [];
    dataWargaAgustusan.forEach((w) => {
      const exists = dataAgustusan.some((item) => {
        const tgl = item.tanggal || (item.tahun ? `${item.tahun}-08-17` : '');
        const period = getBulanTahunFromDate(tgl);
        return isSameOwnerOrHouse(item, w)
          && period.bulan === bulan
          && period.tahun === tahunStr;
      });
      if (!exists) {
        dataAgustusan.push({
          noRumah: w.noRumah,
          nama: w.nama,
          nominal: IURAN_AGUSTUSAN_PASTI,
          tanggal: endDateStr,
          status: 'Belum'
        });
        agustusanAdded += 1;
      }
    });
    if (agustusanAdded > 0) {
      if (window.AppDB) {
        window.AppDB.saveTable('data_agustusan', dataAgustusan);
      } else {
        localStorage.setItem('data_agustusan', JSON.stringify(dataAgustusan));
      }
    }
  }

  return { kasAdded, sampahAdded, agustusanAdded };
}

function autoMarkLatestEndedMonth(targetTables = ['kas', 'sampah', 'agustusan']) {
  const latest = getLatestEndedMonthPeriod();
  return autoMarkUnpaidForPeriod(latest.bulan, latest.tahun, targetTables);
}

function buildIuranLookupMaps(datasets) {
  const dataKas = datasets.data_kas || datasets.dataKas || [];
  const dataSampah = datasets.data_sampah || datasets.dataSampah || [];
  const dataAgustusan = datasets.data_agustusan || datasets.dataAgustusan || [];

  const kasMap = new Map();
  const sampahMap = new Map();
  const agustusanMap = new Map();

  function put(map, item, tahun, bulan) {
    const owner = normalizeOwnerName(item && item.nama);
    const rumahRaw = String((item && item.noRumah) || '');
    const putOne = (idKey) => {
      const k = `${idKey}|${tahun}|${bulan}`;
      const prev = map.get(k);
      if (!prev || (prev.status === 'Belum' && item.status !== 'Belum')) {
        map.set(k, item);
      }
    };
    if (owner) putOne(`owner:${owner}`);
    rumahRaw.split(',').forEach((part) => {
      const rumah = part.trim().toLowerCase();
      if (rumah) putOne(`house:${rumah}`);
    });
  }

  dataKas.forEach((i) => {
    if ((i.jenis || 'kas') !== 'kas') return;
    put(kasMap, i, getKasYear(i), i.bulan || bulanSekarang);
  });

  dataSampah.forEach((i) => {
    const p = getBulanTahunFromDate(i.tanggal);
    put(sampahMap, i, p.tahun, p.bulan);
  });

  dataAgustusan.forEach((i) => {
    const tgl = i.tanggal || (i.tahun ? `${i.tahun}-08-17` : '');
    const p = getBulanTahunFromDate(tgl);
    put(agustusanMap, i, p.tahun, p.bulan);
  });

  return { kasMap, sampahMap, agustusanMap };
}

function findInLookupMap(map, warga, tahun, bulan) {
  const owner = normalizeOwnerName(warga && warga.nama);
  if (owner) {
    const hit = map.get(`owner:${owner}|${tahun}|${bulan}`);
    if (hit) return hit;
  }
  const houses = (warga && warga.houses) || [String((warga && warga.noRumah) || '').trim()];
  for (let i = 0; i < houses.length; i += 1) {
    const h = String(houses[i] || '').trim().toLowerCase();
    if (h) {
      const hit = map.get(`house:${h}|${tahun}|${bulan}`);
      if (hit) return hit;
    }
  }
  return null;
}

function computeWargaArrears(warga, datasets, tahunTarget, prebuiltMaps = null) {
  const tahunStr = String(tahunTarget || tahunSekarang);
  const maps = prebuiltMaps || buildIuranLookupMaps(datasets);

  const isKosong = (warga.statusHunian || warga.status) === 'Kosong';
  const enrolledList = isKosong ? [] : (warga.iuranList || getWargaActiveIuran(warga));

  function calcForType(type, defaultNominal, lookupMap) {
    const enrolled = enrolledList.includes(type);
    const months = [];
    let amount = 0;

    if (!enrolled) {
      return { enrolled: false, notStarted: false, count: 0, amount: 0, months: [] };
    }

    if (!isIuranStartedInYear(type, tahunStr)) {
      return {
        enrolled: true,
        notStarted: true,
        startYear: MIN_TAHUN_KAS_SAMPAH,
        count: 0,
        amount: 0,
        months: []
      };
    }

    daftarBulan.forEach((bulan) => {
      if (!isPeriodEligibleForWarga(warga, tahunStr, bulan)) return;
      const rec = findInLookupMap(lookupMap, warga, tahunStr, bulan);
      if (rec && rec.status !== 'Belum') return;
      if ((rec && rec.status === 'Belum') || (!rec && isMonthEnded(tahunStr, bulan))) {
        months.push(bulan.slice(0, 3));
        const nom = rec && Number(rec.nominal) > 0 ? Number(rec.nominal) : defaultNominal;
        amount += nom;
      }
    });

    return {
      enrolled: true,
      count: months.length,
      amount,
      months
    };
  }

  const kas = calcForType('kas', IURAN_KAS_PASTI, maps.kasMap);
  const sampah = calcForType('sampah', IURAN_SAMPAH_PASTI, maps.sampahMap);
  const agustusan = calcForType('agustusan', IURAN_AGUSTUSAN_PASTI, maps.agustusanMap);

  return {
    ownerKey: warga.key || getOwnerOrHouseKey(warga),
    wargaObj: warga,
    noRumah: warga.noRumah,
    nama: warga.nama,
    tanggalMasuk: warga.tanggalMasuk || '',
    kas,
    sampah,
    agustusan,
    totalBulan: kas.count + sampah.count + agustusan.count,
    totalTunggakan: kas.amount + sampah.amount + agustusan.amount
  };
}

function computeAllIndividualArrears(datasets, tahunTarget) {
  const tahunStr = String(tahunTarget || tahunSekarang);
  const rawWarga = datasets.data_warga || datasets.dataWarga || [];
  const dataKas = datasets.data_kas || datasets.dataKas || [];
  const dataSampah = datasets.data_sampah || datasets.dataSampah || [];
  const dataAgustusan = datasets.data_agustusan || datasets.dataAgustusan || [];

  const uniqueList = getUniqueBillableWarga(rawWarga);
  const knownKeys = new Set(uniqueList.map((u) => u.key));

  const fallbackRecords = [
    ...dataKas.filter((i) => (i.jenis || 'kas') === 'kas' && getKasYear(i) === tahunStr),
    ...dataSampah.filter((i) => getBulanTahunFromDate(i.tanggal).tahun === tahunStr),
    ...dataAgustusan.filter((i) => {
      const tgl = i.tanggal || (i.tahun ? `${i.tahun}-08-17` : '');
      return getBulanTahunFromDate(tgl).tahun === tahunStr;
    })
  ];

  fallbackRecords.forEach((rec) => {
    const key = getOwnerOrHouseKey(rec);
    if (!knownKeys.has(key) && rec.noRumah) {
      knownKeys.add(key);
      uniqueList.push({
        key,
        noRumah: String(rec.noRumah).trim(),
        houses: [String(rec.noRumah).trim()],
        nama: String(rec.nama || '-').trim(),
        status: 'Tetap',
        tanggalMasuk: '',
        iuranList: [...ALL_IURAN_TYPES]
      });
    }
  });

  const maps = buildIuranLookupMaps(datasets);
  return uniqueList
    .sort((a, b) => compareNoRumah(a.noRumah, b.noRumah))
    .map((warga) => computeWargaArrears(warga, datasets, tahunStr, maps));
}

function renderArrearCellHtml(arrearInfo) {
  if (!arrearInfo.enrolled) {
    return `<span class="badge badge-nonaktif">Tidak Ikut</span>`;
  }
  if (arrearInfo.notStarted) {
    return `<span class="badge badge-nonaktif">Mulai ${arrearInfo.startYear || MIN_TAHUN_KAS_SAMPAH}</span>`;
  }
  if (arrearInfo.count === 0) {
    return `<span class="badge badge-lunas">Lunas</span>`;
  }
  return `
    <div>
      <span class="badge badge-tunggakan">${arrearInfo.count} bln (${formatRupiah(arrearInfo.amount)})</span>
      <div class="arrear-months">${escapeHtml(arrearInfo.months.join(', '))}</div>
    </div>
  `;
}
