const JENIS_META = {
  kas: { label: 'Kas', dataKey: 'data_kas', expKey: 'data_pengeluaran' },
  sampah: { label: 'Sampah', dataKey: 'data_sampah', expKey: 'data_pengeluaran_sampah' },
  agustusan: { label: 'Kematian & Agustusan', dataKey: 'data_agustusan', expKey: 'data_pengeluaran_agustusan' },
  semua: { label: 'Semua Iuran' }
};

function loadDatasets() {
  return {
    data_kas: JSON.parse(localStorage.getItem('data_kas')) || [],
    data_sampah: JSON.parse(localStorage.getItem('data_sampah') || localStorage.getItem('data_kematian') || '[]'),
    data_agustusan: JSON.parse(localStorage.getItem('data_agustusan')) || [],
    data_pengeluaran: JSON.parse(localStorage.getItem('data_pengeluaran')) || [],
    data_pengeluaran_sampah: JSON.parse(localStorage.getItem('data_pengeluaran_sampah')) || [],
    data_pengeluaran_agustusan: JSON.parse(localStorage.getItem('data_pengeluaran_agustusan')) || [],
    data_warga: JSON.parse(localStorage.getItem('data_warga')) || []
  };
}

let datasets = loadDatasets();

const params = new URLSearchParams(window.location.search);
const initialJenis = JENIS_META[params.get('jenis')] ? params.get('jenis') : 'kas';
let activeJenis = initialJenis;

const pageHeaderTitle = document.getElementById('pageHeaderTitle');
const tabPills = document.querySelectorAll('.tab-pill');
const filterBulan = document.getElementById('filterBulan');
const filterTahun = document.getElementById('filterTahun');
const cariHasilInput = document.getElementById('cariHasil');
const judulTabelHasil = document.getElementById('judulTabelHasil');
const ringkasanHasil = document.getElementById('ringkasanHasil');
const hasilTableBody = document.getElementById('hasilTableBody');
const rekapBulananBody = document.getElementById('rekapBulananBody');

const judulPerBulan = document.getElementById('judulPerBulan');
const pemasukanPerBulanEl = document.getElementById('pemasukanPerBulan');
const pengeluaranPerBulanEl = document.getElementById('pengeluaranPerBulan');
const selisihPerBulanEl = document.getElementById('selisihPerBulan');

const judulPerTahun = document.getElementById('judulPerTahun');
const pemasukanPerTahunEl = document.getElementById('pemasukanPerTahun');
const pengeluaranPerTahunEl = document.getElementById('pengeluaranPerTahun');
const selisihPerTahunEl = document.getElementById('selisihPerTahun');

const judulTotalAnggaran = document.getElementById('judulTotalAnggaran');
const totalAnggaranEl = document.getElementById('totalAnggaran');
const detailAnggaranEl = document.getElementById('detailAnggaran');
const judulRekapBulanan = document.getElementById('judulRekapBulanan');
const judulTunggakanHasil = document.getElementById('judulTunggakanHasil');
const ringkasanTunggakanHasil = document.getElementById('ringkasanTunggakanHasil');
const filterHanyaTunggakan = document.getElementById('filterHanyaTunggakan');
const thDetailIndividu = document.getElementById('thDetailIndividu');
const tunggakanIndividuBody = document.getElementById('tunggakanIndividuBody');

const detailModalBackdrop = document.getElementById('detailModalBackdrop');
const detailModalTitle = document.getElementById('detailModalTitle');
const detailModalSubtitle = document.getElementById('detailModalSubtitle');
const closeDetailModalBtn = document.getElementById('closeDetailModalBtn');
const detailTunggakanGrid = document.getElementById('detailTunggakanGrid');
const detailKeteranganGrid = document.getElementById('detailKeteranganGrid');
const detailBulananBody = document.getElementById('detailBulananBody');
const detailTransaksiBody = document.getElementById('detailTransaksiBody');

filterBulan.value = bulanSekarang;

function normalizeIncomeByJenis(jenis) {
  const rows = [];

  if (jenis === 'kas' || jenis === 'semua') {
    datasets.data_kas.forEach((item, originalIndex) => {
      const jenisDetail = item.jenis === 'lain_lain'
        ? `Kas - Lain-lain (${item.keterangan || 'Tambahan'})`
        : 'Kas (Iuran Wajib)';
      rows.push({
        tableKey: 'data_kas',
        originalIndex,
        noRumah: item.noRumah,
        nama: item.nama,
        jenisLabel: jenisDetail,
        bulan: item.bulan || bulanSekarang,
        tahun: getKasYear(item),
        tanggal: item.tanggal || '',
        nominal: getKasNominal(item),
        status: item.status || 'Lunas',
        isWajib: (item.jenis || 'kas') === 'kas'
      });
    });
  }

  if (jenis === 'sampah' || jenis === 'semua') {
    datasets.data_sampah.forEach((item, originalIndex) => {
      const period = getBulanTahunFromDate(item.tanggal);
      rows.push({
        tableKey: 'data_sampah',
        originalIndex,
        noRumah: item.noRumah,
        nama: item.nama,
        jenisLabel: 'Sampah',
        bulan: period.bulan,
        tahun: period.tahun,
        tanggal: item.tanggal || '',
        nominal: getSampahNominal(item),
        status: item.status || 'Lunas',
        isWajib: true
      });
    });
  }

  if (jenis === 'agustusan' || jenis === 'semua') {
    datasets.data_agustusan.forEach((item, originalIndex) => {
      const tgl = item.tanggal || (item.tahun ? `${item.tahun}-08-17` : getTodayIsoDate());
      const period = getBulanTahunFromDate(tgl);
      rows.push({
        tableKey: 'data_agustusan',
        originalIndex,
        noRumah: item.noRumah,
        nama: item.nama,
        jenisLabel: 'Kematian & Agustusan',
        bulan: period.bulan,
        tahun: period.tahun,
        tanggal: tgl,
        nominal: getAgustusanNominal(item),
        status: item.status || 'Lunas',
        isWajib: true
      });
    });
  }

  return rows;
}

function normalizeExpenseByJenis(jenis) {
  const keys = jenis === 'semua'
    ? ['data_pengeluaran', 'data_pengeluaran_sampah', 'data_pengeluaran_agustusan']
    : [JENIS_META[jenis].expKey];

  const rows = [];
  keys.forEach((key) => {
    (datasets[key] || []).forEach((item) => {
      const { bulan, tahun } = getBulanTahunFromDate(item.tanggal);
      rows.push({
        ...item,
        bulan,
        tahun,
        nominal: Number(item.nominal || 0)
      });
    });
  });
  return rows;
}

function sumIncomeLunas(list) {
  return list
    .filter((item) => item.status !== 'Belum')
    .reduce((acc, item) => acc + item.nominal, 0);
}

function sumExpenses(list) {
  return list.reduce((acc, item) => acc + item.nominal, 0);
}

function setSignedAmount(el, amount) {
  const prefix = amount < 0 ? '-' : '';
  el.textContent = `${prefix}${formatRupiah(Math.abs(amount))}`;
  el.className = amount >= 0 ? 'text-success' : 'text-danger';
}

function renderSummaryCards(incomes, expenses, bulanDipilih, tahunDipilih) {
  const labelBulan = bulanDipilih === 'Semua' ? 'Semua Bulan' : bulanDipilih;
  const labelTahun = tahunDipilih === 'Semua' ? 'Semua Tahun' : tahunDipilih;
  judulPerBulan.textContent = `Per Bulan (${labelBulan} - ${labelTahun})`;

  const masukBulan = sumIncomeLunas(incomes.filter((item) => {
    const cocokBulan = bulanDipilih === 'Semua' || item.bulan === bulanDipilih;
    const cocokTahun = tahunDipilih === 'Semua' || item.tahun === tahunDipilih;
    return cocokBulan && cocokTahun;
  }));
  const keluarBulan = sumExpenses(expenses.filter((item) => {
    const cocokBulan = bulanDipilih === 'Semua' || item.bulan === bulanDipilih;
    const cocokTahun = tahunDipilih === 'Semua' || item.tahun === tahunDipilih;
    return cocokBulan && cocokTahun;
  }));

  pemasukanPerBulanEl.textContent = formatRupiah(masukBulan);
  pengeluaranPerBulanEl.textContent = formatRupiah(keluarBulan);
  setSignedAmount(selisihPerBulanEl, masukBulan - keluarBulan);

  judulPerTahun.textContent = tahunDipilih === 'Semua'
    ? 'Per Tahun (Semua Tahun)'
    : `Per Tahun (${tahunDipilih})`;

  const masukTahun = sumIncomeLunas(incomes.filter((item) => tahunDipilih === 'Semua' || item.tahun === tahunDipilih));
  const keluarTahun = sumExpenses(expenses.filter((item) => tahunDipilih === 'Semua' || item.tahun === tahunDipilih));

  pemasukanPerTahunEl.textContent = formatRupiah(masukTahun);
  pengeluaranPerTahunEl.textContent = formatRupiah(keluarTahun);
  setSignedAmount(selisihPerTahunEl, masukTahun - keluarTahun);

  const totalMasukSemua = sumIncomeLunas(incomes);
  const totalKeluarSemua = sumExpenses(expenses);
  const totalAnggaran = totalMasukSemua - totalKeluarSemua;

  judulTotalAnggaran.textContent = `Total Anggaran ${JENIS_META[activeJenis].label}`;
  const prefixAnggaran = totalAnggaran < 0 ? '-' : '';
  totalAnggaranEl.textContent = `${prefixAnggaran}${formatRupiah(Math.abs(totalAnggaran))}`;
  totalAnggaranEl.style.color = totalAnggaran >= 0 ? 'var(--gold-dark)' : 'var(--danger)';
  detailAnggaranEl.textContent = `Pemasukan: ${formatRupiah(totalMasukSemua)} | Pengeluaran: ${formatRupiah(totalKeluarSemua)}`;
}

function renderRekapBulanan(incomes, expenses, tahunDipilih) {
  const label = JENIS_META[activeJenis].label;
  judulRekapBulanan.textContent = tahunDipilih === 'Semua'
    ? `Rekap Pemasukan & Pengeluaran ${label} Per Bulan (Semua Tahun)`
    : `Rekap Pemasukan & Pengeluaran ${label} Per Bulan (Tahun ${tahunDipilih})`;

  const jenisFilter = activeJenis === 'semua' ? null : activeJenis;
  const activeUniqueWarga = getUniqueBillableWarga(datasets.data_warga, jenisFilter);

  const masukByBulan = Object.create(null);
  const keluarByBulan = Object.create(null);
  daftarBulan.forEach((b) => {
    masukByBulan[b] = [];
    keluarByBulan[b] = 0;
  });

  incomes.forEach((item) => {
    if ((tahunDipilih === 'Semua' || item.tahun === tahunDipilih) && masukByBulan[item.bulan]) {
      masukByBulan[item.bulan].push(item);
    }
  });
  expenses.forEach((item) => {
    if ((tahunDipilih === 'Semua' || item.tahun === tahunDipilih) && keluarByBulan[item.bulan] !== undefined) {
      keluarByBulan[item.bulan] += item.nominal;
    }
  });

  const rowsHtml = daftarBulan.map((bulan) => {
    const masukItems = masukByBulan[bulan];
    let lunasCount = 0;
    let masuk = 0;
    const wajibLunasSet = new Set();
    const allRumahBulanSet = new Set();

    for (let i = 0; i < masukItems.length; i += 1) {
      const item = masukItems[i];
      const key = getOwnerOrHouseKey(item);
      if (key) allRumahBulanSet.add(key);
      if (item.status !== 'Belum') {
        lunasCount += 1;
        masuk += item.nominal;
        if (item.isWajib && key) wajibLunasSet.add(key);
      }
    }

    const eligibleCount = tahunDipilih === 'Semua'
      ? activeUniqueWarga.length
      : activeUniqueWarga.filter((u) => isPeriodEligibleForWarga(u, tahunDipilih, bulan)).length;
    const totalWarga = activeUniqueWarga.length > 0 ? eligibleCount : allRumahBulanSet.size;
    const wargaLunas = activeUniqueWarga.length > 0 || wajibLunasSet.size > 0 ? wajibLunasSet.size : lunasCount;

    const keluar = keluarByBulan[bulan];
    const saldo = masuk - keluar;
    const saldoClass = saldo >= 0 ? 'text-success' : 'text-danger';
    const saldoPrefix = saldo < 0 ? '-' : '';

    return `
      <tr>
        <td>${bulan}</td>
        <td>${wargaLunas} / ${totalWarga} Warga</td>
        <td class="text-success">${formatRupiah(masuk)}</td>
        <td class="text-danger">${formatRupiah(keluar)}</td>
        <td class="${saldoClass}">${saldoPrefix}${formatRupiah(Math.abs(saldo))}</td>
      </tr>
    `;
  });

  rekapBulananBody.innerHTML = rowsHtml.join('');
}

function refreshYearOptions(preferred) {
  const incomes = normalizeIncomeByJenis(activeJenis);
  const expenses = normalizeExpenseByJenis(activeJenis);
  populateYearFilter(filterTahun, [...incomes, ...expenses], (item) => item.tahun, preferred);
}

function syncActiveTabUI() {
  tabPills.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.jenis === activeJenis);
  });
  pageHeaderTitle.textContent = `Hasil Iuran - ${JENIS_META[activeJenis].label}`;
}

function getAutoTargetTables() {
  if (activeJenis === 'semua') return ['kas', 'sampah', 'agustusan'];
  return [activeJenis];
}

function renderTunggakanIndividu(tahunDipilih, cachedArrears = null) {
  const tahunTarget = tahunDipilih === 'Semua' ? String(tahunSekarang) : tahunDipilih;
  const kataKunci = (cariHasilInput ? cariHasilInput.value : '').trim().toLowerCase();
  const hanyaMenunggak = filterHanyaTunggakan ? filterHanyaTunggakan.checked : false;
  const isSemuaMode = activeJenis === 'semua';

  if (thDetailIndividu) {
    thDetailIndividu.style.display = isSemuaMode ? '' : 'none';
  }

  judulTunggakanHasil.textContent = isSemuaMode
    ? `Detail Iuran & Tanggungan Per Individu (Tahun ${tahunTarget})`
    : `Tunggakan Iuran Per Individu (Tahun ${tahunTarget})`;

  const allArrears = cachedArrears || computeAllIndividualArrears(datasets, tahunTarget);
  const totalNominalSemua = allArrears.reduce((acc, row) => acc + row.totalTunggakan, 0);
  const wargaMenunggakCount = allArrears.filter((row) => row.totalTunggakan > 0).length;

  ringkasanTunggakanHasil.textContent = `Total Tunggakan: ${formatRupiah(totalNominalSemua)} (${wargaMenunggakCount} Warga Menunggak)`;

  const tersaring = allArrears.filter((row) => {
    const cocokCari = !kataKunci
      || (row.noRumah || '').toLowerCase().includes(kataKunci)
      || (row.nama || '').toLowerCase().includes(kataKunci);
    const cocokFilter = !hanyaMenunggak || row.totalTunggakan > 0;
    return cocokCari && cocokFilter;
  });

  if (tersaring.length === 0) {
    const colCount = isSemuaMode ? 7 : 6;
    tunggakanIndividuBody.innerHTML = `
      <tr>
        <td colspan="${colCount}" style="text-align: center; color: var(--text-muted); padding: 20px;">
          ${hanyaMenunggak ? 'Tidak ada warga yang menunggak pada periode ini.' : 'Belum ada data warga untuk ditampilkan.'}
        </td>
      </tr>
    `;
    return;
  }

  const rowsHtml = tersaring.map((row) => {
    const totalClass = row.totalTunggakan > 0 ? 'text-danger' : 'text-success';
    const totalText = row.totalTunggakan > 0 ? formatRupiah(row.totalTunggakan) : 'Lunas (Rp 0)';
    const safeOwnerKey = encodeURIComponent(row.ownerKey).replace(/'/g, '%27');
    const detailCell = isSemuaMode
      ? `<td class="no-print"><button type="button" class="btn btn-detail" onclick="bukaDetailIndividu('${safeOwnerKey}')">Detail</button></td>`
      : '';

    return `
      <tr>
        <td><strong>${escapeHtml(row.noRumah)}</strong></td>
        <td>${escapeHtml(row.nama)}</td>
        <td>${renderArrearCellHtml(row.kas)}</td>
        <td>${renderArrearCellHtml(row.sampah)}</td>
        <td>${renderArrearCellHtml(row.agustusan)}</td>
        <td class="${totalClass}">${totalText}</td>
        ${detailCell}
      </tr>
    `;
  });
  tunggakanIndividuBody.innerHTML = rowsHtml.join('');
}

function renderDetailModalStatusCell(rec, bulan, tahunTarget, enrolled, defaultKet, iuranType, targetWarga) {
  if (rec && rec.status !== 'Belum') {
    const tgl = rec.tanggal ? formatTanggalId(rec.tanggal) : '-';
    const ket = rec.keterangan ? ` • ${escapeHtml(rec.keterangan)}` : ` • ${escapeHtml(defaultKet)}`;
    return `<span class="badge badge-lunas">Lunas</span><div class="arrear-months">${tgl}${ket}</div>`;
  }
  if (!enrolled) {
    return `<span class="badge badge-nonaktif">Tidak Ikut</span>`;
  }
  if (!isIuranStartedInYear(iuranType, tahunTarget)) {
    return `<span class="badge badge-nonaktif">Mulai ${MIN_TAHUN_KAS_SAMPAH}</span>`;
  }
  if (targetWarga && !isPeriodEligibleForWarga(targetWarga, tahunTarget, bulan)) {
    return `<span class="badge badge-nonaktif">Belum Masuk</span>`;
  }
  if ((rec && rec.status === 'Belum') || isMonthEnded(tahunTarget, bulan)) {
    return `<span class="badge badge-belum">Belum</span><div class="arrear-months">Jatuh tempo tgl 10</div>`;
  }
  return `<span style="color: var(--text-muted); font-size: 0.82rem;">Belum Jatuh Tempo</span>`;
}

window.bukaDetailIndividu = function (encodedOwnerKey, explicitTahun) {
  const ownerKey = decodeURIComponent(encodedOwnerKey || '');
  const tahunDipilih = filterTahun.value;
  const tahunTarget = explicitTahun || (tahunDipilih === 'Semua' ? String(tahunSekarang) : tahunDipilih);

  const allArrears = computeAllIndividualArrears(datasets, tahunTarget);
  const row = allArrears.find((r) => r.ownerKey === ownerKey);
  if (!row) return;

  const targetWarga = row.wargaObj || { noRumah: row.noRumah, nama: row.nama, tanggalMasuk: row.tanggalMasuk || '' };
  const tglMasukText = row.tanggalMasuk ? ` | Masuk: ${formatTanggalId(row.tanggalMasuk)}` : '';

  detailModalTitle.textContent = `Detail Iuran & Tanggungan — ${row.noRumah} (${row.nama})`;
  detailModalSubtitle.textContent = `Tahun ${tahunTarget}${tglMasukText} | Ringkasan keterangan setiap iuran dan tanggungan individu`;

  // 1. Tanggungan Per Individu (4 mini cards)
  const buildCard = (title, info) => {
    if (!info.enrolled) {
      return `<div class="arrear-mini-card"><div class="arrear-mini-title">${title}</div><div class="arrear-mini-value" style="color: var(--text-muted);">Tidak Ikut</div></div>`;
    }
    if (info.notStarted) {
      return `<div class="arrear-mini-card"><div class="arrear-mini-title">${title}</div><div class="arrear-mini-value" style="color: var(--text-muted);">Mulai ${info.startYear || MIN_TAHUN_KAS_SAMPAH}</div></div>`;
    }
    if (info.count === 0) {
      return `<div class="arrear-mini-card"><div class="arrear-mini-title">${title}</div><div class="arrear-mini-value text-success">Lunas (Rp 0)</div></div>`;
    }
    return `<div class="arrear-mini-card has-debt"><div class="arrear-mini-title">${title} (${info.count} bln)</div><div class="arrear-mini-value">${formatRupiah(info.amount)}</div><div class="arrear-months">${escapeHtml(info.months.join(', '))}</div></div>`;
  };

  detailTunggakanGrid.innerHTML = `
    ${buildCard('Tanggungan Kas', row.kas)}
    ${buildCard('Tanggungan Sampah', row.sampah)}
    ${buildCard('Tanggungan Agustusan', row.agustusan)}
    <div class="arrear-mini-card total-debt">
      <div class="arrear-mini-title">Total Tanggungan (${tahunTarget})</div>
      <div class="arrear-mini-value">${row.totalTunggakan > 0 ? formatRupiah(row.totalTunggakan) : 'Lunas (Rp 0)'}</div>
    </div>
  `;

  // 2. Keterangan Setiap Iuran
  const kasLunasItems = datasets.data_kas.filter(
    (i) => isSameOwnerOrHouse(i, targetWarga) && (i.jenis || 'kas') === 'kas' && getKasYear(i) === tahunTarget && i.status !== 'Belum'
  );
  const lainLainItems = datasets.data_kas.filter(
    (i) => isSameOwnerOrHouse(i, targetWarga) && i.jenis === 'lain_lain' && getKasYear(i) === tahunTarget
  );
  const sampahLunasItems = datasets.data_sampah.filter((i) => {
    const p = getBulanTahunFromDate(i.tanggal);
    return isSameOwnerOrHouse(i, targetWarga) && p.tahun === tahunTarget && i.status !== 'Belum';
  });
  const agustusanLunasItems = datasets.data_agustusan.filter((i) => {
    const tgl = i.tanggal || (i.tahun ? `${i.tahun}-08-17` : '');
    const p = getBulanTahunFromDate(tgl);
    return isSameOwnerOrHouse(i, targetWarga) && p.tahun === tahunTarget && i.status !== 'Belum';
  });

  const ketText = (enrolled, lunasList, info, nominalPerUnit, labelUnit) => {
    if (!enrolled) return '<span class="badge badge-nonaktif">Nonaktif / Tidak Ikut</span>';
    if (info.notStarted) return `<span class="badge badge-nonaktif">Baru dimulai tahun ${info.startYear || MIN_TAHUN_KAS_SAMPAH}</span>`;
    const totalMasuk = lunasList.reduce((acc, i) => acc + Number(i.nominal || nominalPerUnit), 0);
    const tunggakanText = info.count > 0 ? `Tunggakan ${info.count} bln (${formatRupiah(info.amount)})` : 'Tidak ada tunggakan';
    return `${labelUnit} • Lunas ${lunasList.length}x (${formatRupiah(totalMasuk)}) • ${tunggakanText}`;
  };

  const lainHtml = lainLainItems.length > 0
    ? lainLainItems.map((i) => `${escapeHtml(i.keterangan || 'Tambahan')} (${formatRupiah(i.nominal)}, ${escapeHtml(i.status || 'Lunas')})`).join('; ')
    : 'Tidak ada iuran tambahan lain-lain';

  detailKeteranganGrid.innerHTML = `
    <div class="stat-row">
      <span><strong>Kas Bulanan</strong></span>
      <span>${ketText(row.kas.enrolled, kasLunasItems, row.kas, IURAN_KAS_PASTI, `Wajib ${formatRupiah(IURAN_KAS_PASTI)}/bln`)}</span>
    </div>
    <div class="stat-row">
      <span><strong>Iuran Sampah</strong></span>
      <span>${ketText(row.sampah.enrolled, sampahLunasItems, row.sampah, IURAN_SAMPAH_PASTI, `Wajib ${formatRupiah(IURAN_SAMPAH_PASTI)}/bln`)}</span>
    </div>
    <div class="stat-row">
      <span><strong>Kematian &amp; Agustusan</strong></span>
      <span>${ketText(row.agustusan.enrolled, agustusanLunasItems, row.agustusan, IURAN_AGUSTUSAN_PASTI, `Wajib ${formatRupiah(IURAN_AGUSTUSAN_PASTI)}`)}</span>
    </div>
    <div class="stat-row">
      <span><strong>Iuran Lain-lain (Masuk Kas)</strong></span>
      <span>${lainHtml}</span>
    </div>
  `;

  // 3. Status & Keterangan Bulanan (Januari - Desember)
  const lookupMaps = buildIuranLookupMaps(datasets);
  const bulananRows = daftarBulan.map((bulan) => {
    const kasRec = findInLookupMap(lookupMaps.kasMap, targetWarga, tahunTarget, bulan);
    const sampahRec = findInLookupMap(lookupMaps.sampahMap, targetWarga, tahunTarget, bulan);
    const agustusanRec = findInLookupMap(lookupMaps.agustusanMap, targetWarga, tahunTarget, bulan);

    return `
      <tr>
        <td><strong>${bulan}</strong></td>
        <td>${renderDetailModalStatusCell(kasRec, bulan, tahunTarget, row.kas.enrolled, 'Iuran Kas Wajib', 'kas', targetWarga)}</td>
        <td>${renderDetailModalStatusCell(sampahRec, bulan, tahunTarget, row.sampah.enrolled, 'Iuran Sampah', 'sampah', targetWarga)}</td>
        <td>${renderDetailModalStatusCell(agustusanRec, bulan, tahunTarget, row.agustusan.enrolled, 'Kematian & Agustusan', 'agustusan', targetWarga)}</td>
      </tr>
    `;
  });
  detailBulananBody.innerHTML = bulananRows.join('');

  // 4. Riwayat & Keterangan Transaksi Individu
  const allPersonalIncome = normalizeIncomeByJenis('semua')
    .filter((item) => isSameOwnerOrHouse(item, targetWarga) && String(item.tahun) === tahunTarget)
    .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));

  if (allPersonalIncome.length === 0) {
    detailTransaksiBody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; color: var(--text-muted); padding: 16px;">
          Belum ada catatan transaksi iuran untuk warga ini di tahun ${tahunTarget}.
        </td>
      </tr>
    `;
  } else {
    const transaksiRows = allPersonalIncome.map((item) => {
      const badgeClass = item.status === 'Belum' ? 'badge-belum' : 'badge-lunas';
      const nominalText = item.status === 'Belum' ? formatRupiah(0) : formatRupiah(item.nominal);
      const tglText = item.tanggal ? formatTanggalId(item.tanggal) : '-';
      return `
        <tr>
          <td>${escapeHtml(item.jenisLabel)}</td>
          <td>${escapeHtml(item.bulan)}</td>
          <td>${tglText}</td>
          <td>${nominalText}</td>
          <td><span class="badge ${badgeClass}">${escapeHtml(item.status)}</span></td>
        </tr>
      `;
    });
    detailTransaksiBody.innerHTML = transaksiRows.join('');
  }

  detailModalBackdrop.classList.add('open');
};

function closeDetailModal() {
  if (detailModalBackdrop) {
    detailModalBackdrop.classList.remove('open');
  }
}

if (closeDetailModalBtn) {
  closeDetailModalBtn.addEventListener('click', closeDetailModal);
}
if (detailModalBackdrop) {
  detailModalBackdrop.addEventListener('click', (e) => {
    if (e.target === detailModalBackdrop) closeDetailModal();
  });
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && detailModalBackdrop && detailModalBackdrop.classList.contains('open')) {
    closeDetailModal();
  }
});

let cachedRenderState = {
  incomes: [],
  arrears: [],
  bulanDipilih: 'Semua',
  tahunDipilih: String(tahunSekarang)
};

function renderHasilTableOnly(incomes, bulanDipilih, tahunDipilih) {
  judulTabelHasil.textContent = formatJudulPeriode(`Laporan ${JENIS_META[activeJenis].label}`, bulanDipilih, tahunDipilih);

  const kataKunci = (cariHasilInput ? cariHasilInput.value : '').trim().toLowerCase();

  const tersaring = incomes
    .filter((item) => {
      const cocokBulan = bulanDipilih === 'Semua' || item.bulan === bulanDipilih;
      const cocokTahun = tahunDipilih === 'Semua' || item.tahun === tahunDipilih;
      const cocokCari = !kataKunci
        || (item.noRumah || '').toLowerCase().includes(kataKunci)
        || (item.nama || '').toLowerCase().includes(kataKunci)
        || (item.jenisLabel || '').toLowerCase().includes(kataKunci)
        || (item.status || '').toLowerCase().includes(kataKunci);
      return cocokBulan && cocokTahun && cocokCari;
    })
    .sort((a, b) => {
      const cmp = compareNoRumah(a.noRumah, b.noRumah);
      if (cmp !== 0) return cmp;
      const cmpYear = String(a.tahun || '').localeCompare(String(b.tahun || ''));
      if (cmpYear !== 0) return cmpYear;
      const cmpBulan = daftarBulan.indexOf(a.bulan) - daftarBulan.indexOf(b.bulan);
      if (cmpBulan !== 0) return cmpBulan;
      return String(a.tanggal || '').localeCompare(String(b.tanggal || ''));
    });

  let lunasCount = 0;
  for (let i = 0; i < tersaring.length; i += 1) {
    if (tersaring[i].status !== 'Belum') lunasCount += 1;
  }
  const belumCount = tersaring.length - lunasCount;
  ringkasanHasil.textContent = `Lunas: ${lunasCount} | Belum: ${belumCount}`;

  if (tersaring.length === 0) {
    hasilTableBody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align: center; color: var(--text-muted); padding: 24px;">
          Belum ada data iuran ${escapeHtml(JENIS_META[activeJenis].label)} untuk periode yang dipilih.
        </td>
      </tr>
    `;
    return;
  }

  const rowsHtml = tersaring.map((item) => {
    const badgeClass = item.status === 'Belum' ? 'badge-belum' : 'badge-lunas';
    const nominalText = item.status === 'Belum' ? formatRupiah(0) : formatRupiah(item.nominal);
    const tglText = item.tanggal ? formatTanggalId(item.tanggal) : '-';
    const safeItemOwnerKey = encodeURIComponent(getOwnerOrHouseKey(item)).replace(/'/g, '%27');
    const detailBtn = activeJenis === 'semua'
      ? `<button type="button" class="btn btn-detail" onclick="bukaDetailIndividu('${safeItemOwnerKey}', '${escapeHtml(item.tahun)}')">Detail</button> `
      : '';

    return `
      <tr>
        <td>${escapeHtml(item.noRumah)}</td>
        <td>${escapeHtml(item.nama)}</td>
        <td>${escapeHtml(item.jenisLabel)}</td>
        <td>${escapeHtml(item.bulan)}</td>
        <td>${escapeHtml(item.tahun)}</td>
        <td>${tglText}</td>
        <td>${nominalText}</td>
        <td><span class="badge ${badgeClass}">${escapeHtml(item.status)}</span></td>
        <td class="no-print">
          ${detailBtn}<button class="btn btn-warning" onclick="editHasil('${item.tableKey}', ${item.originalIndex})">Edit</button>
          <button class="btn btn-danger" onclick="hapusHasil('${item.tableKey}', ${item.originalIndex})">Hapus</button>
        </td>
      </tr>
    `;
  });
  hasilTableBody.innerHTML = rowsHtml.join('');
}

function renderHasil() {
  syncActiveTabUI();
  const bulanDipilih = filterBulan.value;
  const tahunDipilih = filterTahun.value;

  const autoRes = autoMarkUnpaidForPeriod(bulanDipilih, tahunDipilih, getAutoTargetTables());
  if (autoRes.kasAdded > 0 || autoRes.sampahAdded > 0 || autoRes.agustusanAdded > 0) {
    datasets = loadDatasets();
  }

  const incomes = normalizeIncomeByJenis(activeJenis);
  const expenses = normalizeExpenseByJenis(activeJenis);
  const tahunArrearsTarget = tahunDipilih === 'Semua' ? String(tahunSekarang) : tahunDipilih;
  const arrears = computeAllIndividualArrears(datasets, tahunArrearsTarget);

  cachedRenderState = { incomes, arrears, bulanDipilih, tahunDipilih };

  renderSummaryCards(incomes, expenses, bulanDipilih, tahunDipilih);
  renderRekapBulanan(incomes, expenses, tahunDipilih);
  renderTunggakanIndividu(tahunDipilih, arrears);
  renderHasilTableOnly(incomes, bulanDipilih, tahunDipilih);
}

window.editHasil = function (tableKey, originalIndex) {
  window.location.href = `input.html?edit=1&table=${encodeURIComponent(tableKey)}&index=${originalIndex}`;
};

window.hapusHasil = async function (tableKey, originalIndex) {
  const list = datasets[tableKey];
  if (!list || !list[originalIndex]) return;

  if (confirm('Yakin ingin menghapus data iuran ini?')) {
    list.splice(originalIndex, 1);
    await AppDB.saveTable(tableKey, list);
    refreshYearOptions(filterTahun.value);
    renderHasil();
  }
};

tabPills.forEach((btn) => {
  btn.addEventListener('click', () => {
    activeJenis = btn.dataset.jenis;
    const url = new URL(window.location.href);
    url.searchParams.set('jenis', activeJenis);
    window.history.replaceState({}, '', url.toString());
    refreshYearOptions(filterTahun.value);
    renderHasil();
  });
});

filterBulan.addEventListener('change', renderHasil);
filterTahun.addEventListener('change', renderHasil);
let cariHasilTimer = null;
if (cariHasilInput) {
  cariHasilInput.addEventListener('input', () => {
    clearTimeout(cariHasilTimer);
    cariHasilTimer = setTimeout(() => {
      renderTunggakanIndividu(cachedRenderState.tahunDipilih, cachedRenderState.arrears);
      renderHasilTableOnly(cachedRenderState.incomes, cachedRenderState.bulanDipilih, cachedRenderState.tahunDipilih);
    }, 100);
  });
}
if (filterHanyaTunggakan) {
  filterHanyaTunggakan.addEventListener('change', () => {
    renderTunggakanIndividu(cachedRenderState.tahunDipilih, cachedRenderState.arrears);
  });
}

autoMarkLatestEndedMonth();
datasets = loadDatasets();
refreshYearOptions(String(tahunSekarang));
renderHasil();

window.addEventListener('db:synced', () => {
  autoMarkLatestEndedMonth();
  datasets = loadDatasets();
  refreshYearOptions(filterTahun.value);
  renderHasil();
});
