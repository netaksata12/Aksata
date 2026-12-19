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
const tunggakanIndividuBody = document.getElementById('tunggakanIndividuBody');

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

  rekapBulananBody.innerHTML = '';

  const jenisFilter = activeJenis === 'semua' ? null : activeJenis;
  const activeWargaCount = getUniqueBillableWarga(datasets.data_warga, jenisFilter).length;

  daftarBulan.forEach((bulan) => {
    const masukItems = incomes.filter(
      (item) => item.bulan === bulan && (tahunDipilih === 'Semua' || item.tahun === tahunDipilih)
    );
    const lunasItems = masukItems.filter((item) => item.status !== 'Belum');
    const wajibLunasSet = new Set(
      lunasItems
        .filter((item) => item.isWajib)
        .map((item) => getOwnerOrHouseKey(item))
        .filter(Boolean)
    );
    const allRumahBulanSet = new Set(
      masukItems
        .map((item) => getOwnerOrHouseKey(item))
        .filter(Boolean)
    );
    const totalWarga = activeWargaCount > 0 ? activeWargaCount : allRumahBulanSet.size;
    const wargaLunas = activeWargaCount > 0 || wajibLunasSet.size > 0 ? wajibLunasSet.size : lunasItems.length;

    const keluarItems = expenses.filter(
      (item) => item.bulan === bulan && (tahunDipilih === 'Semua' || item.tahun === tahunDipilih)
    );

    const masuk = sumIncomeLunas(lunasItems);
    const keluar = sumExpenses(keluarItems);
    const saldo = masuk - keluar;
    const saldoClass = saldo >= 0 ? 'text-success' : 'text-danger';
    const saldoPrefix = saldo < 0 ? '-' : '';

    rekapBulananBody.innerHTML += `
      <tr>
        <td>${bulan}</td>
        <td>${wargaLunas} / ${totalWarga} Warga</td>
        <td class="text-success">${formatRupiah(masuk)}</td>
        <td class="text-danger">${formatRupiah(keluar)}</td>
        <td class="${saldoClass}">${saldoPrefix}${formatRupiah(Math.abs(saldo))}</td>
      </tr>
    `;
  });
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

function renderTunggakanIndividu(tahunDipilih) {
  const tahunTarget = tahunDipilih === 'Semua' ? String(tahunSekarang) : tahunDipilih;
  const kataKunci = (cariHasilInput ? cariHasilInput.value : '').trim().toLowerCase();
  const hanyaMenunggak = filterHanyaTunggakan ? filterHanyaTunggakan.checked : false;

  judulTunggakanHasil.textContent = `Tunggakan Iuran Per Individu (Tahun ${tahunTarget})`;

  const allArrears = computeAllIndividualArrears(datasets, tahunTarget);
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

  tunggakanIndividuBody.innerHTML = '';

  if (tersaring.length === 0) {
    tunggakanIndividuBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--text-muted); padding: 20px;">
          ${hanyaMenunggak ? 'Tidak ada warga yang menunggak pada periode ini.' : 'Belum ada data warga untuk ditampilkan.'}
        </td>
      </tr>
    `;
    return;
  }

  tersaring.forEach((row) => {
    const totalClass = row.totalTunggakan > 0 ? 'text-danger' : 'text-success';
    const totalText = row.totalTunggakan > 0 ? formatRupiah(row.totalTunggakan) : 'Lunas (Rp 0)';

    tunggakanIndividuBody.innerHTML += `
      <tr>
        <td><strong>${escapeHtml(row.noRumah)}</strong></td>
        <td>${escapeHtml(row.nama)}</td>
        <td>${renderArrearCellHtml(row.kas)}</td>
        <td>${renderArrearCellHtml(row.sampah)}</td>
        <td>${renderArrearCellHtml(row.agustusan)}</td>
        <td class="${totalClass}">${totalText}</td>
      </tr>
    `;
  });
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

  renderSummaryCards(incomes, expenses, bulanDipilih, tahunDipilih);
  renderRekapBulanan(incomes, expenses, tahunDipilih);
  renderTunggakanIndividu(tahunDipilih);

  judulTabelHasil.textContent = formatJudulPeriode(`Laporan ${JENIS_META[activeJenis].label}`, bulanDipilih, tahunDipilih);
  hasilTableBody.innerHTML = '';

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

  const lunasCount = tersaring.filter((item) => item.status !== 'Belum').length;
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

  tersaring.forEach((item) => {
    const badgeClass = item.status === 'Belum' ? 'badge-belum' : 'badge-lunas';
    const nominalText = item.status === 'Belum' ? formatRupiah(0) : formatRupiah(item.nominal);
    const tglText = item.tanggal ? formatTanggalId(item.tanggal) : '-';

    hasilTableBody.innerHTML += `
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
          <button class="btn btn-warning" onclick="editHasil('${item.tableKey}', ${item.originalIndex})">Edit</button>
          <button class="btn btn-danger" onclick="hapusHasil('${item.tableKey}', ${item.originalIndex})">Hapus</button>
        </td>
      </tr>
    `;
  });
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
if (cariHasilInput) {
  cariHasilInput.addEventListener('input', renderHasil);
}
if (filterHanyaTunggakan) {
  filterHanyaTunggakan.addEventListener('change', renderHasil);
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
