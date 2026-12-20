const SUMBER_LABELS = {
  data_pengeluaran: 'Kas',
  data_pengeluaran_sampah: 'Sampah',
  data_pengeluaran_agustusan: 'Kematian & Agustusan'
};

const SUMBER_KEYS = Object.keys(SUMBER_LABELS);

function loadAllPengeluaran() {
  return {
    data_pengeluaran: JSON.parse(localStorage.getItem('data_pengeluaran')) || [],
    data_pengeluaran_sampah: JSON.parse(localStorage.getItem('data_pengeluaran_sampah')) || [],
    data_pengeluaran_agustusan: JSON.parse(localStorage.getItem('data_pengeluaran_agustusan')) || []
  };
}

let allPengeluaran = loadAllPengeluaran();

const pengeluaranForm = document.getElementById('pengeluaranForm');
const editTableKeyInput = document.getElementById('editTableKey');
const editIndexInput = document.getElementById('editPengeluaranIndex');
const submitBtn = document.getElementById('submitPengeluaranBtn');
const cancelBtn = document.getElementById('cancelPengeluaranBtn');
const formTitle = document.getElementById('formPengeluaranTitle');
const feedbackEl = document.getElementById('pengeluaranFeedback');

const chkPengKas = document.getElementById('chkPengKas');
const chkPengSampah = document.getElementById('chkPengSampah');
const chkPengAgustusan = document.getElementById('chkPengAgustusan');
const pengCheckboxes = [chkPengKas, chkPengSampah, chkPengAgustusan];

const tanggalInput = document.getElementById('tanggalPengeluaran');
const kategoriInput = document.getElementById('kategoriPengeluaran');
const keteranganInput = document.getElementById('keteranganPengeluaran');
const nominalInput = document.getElementById('nominalPengeluaran');

const filterSumber = document.getElementById('filterSumberPengeluaran');
const filterBulan = document.getElementById('filterBulanPengeluaran');
const filterTahun = document.getElementById('filterTahunPengeluaran');
const judulTabel = document.getElementById('judulTabelPengeluaran');
const totalPeriodeEl = document.getElementById('totalPengeluaranPeriode');
const tableBody = document.getElementById('pengeluaranTableBody');

tanggalInput.value = getTodayIsoDate();
filterBulan.value = bulanSekarang;

function syncCheckboxVisuals() {
  pengCheckboxes.forEach((cb) => {
    const card = cb.closest('.checkbox-card');
    if (card) card.classList.toggle('checked', cb.checked);
  });
}

pengCheckboxes.forEach((cb) => cb.addEventListener('change', syncCheckboxVisuals));

function setCheckboxesDisabled(disabled) {
  pengCheckboxes.forEach((cb) => {
    cb.disabled = disabled;
  });
}

function resetPengeluaranForm() {
  pengeluaranForm.reset();
  editTableKeyInput.value = '';
  editIndexInput.value = -1;
  submitBtn.textContent = 'Simpan Pengeluaran';
  cancelBtn.style.display = 'none';
  formTitle.textContent = 'Input Pengeluaran';
  setCheckboxesDisabled(false);

  chkPengKas.checked = true;
  chkPengSampah.checked = false;
  chkPengAgustusan.checked = false;
  syncCheckboxVisuals();
  tanggalInput.value = getTodayIsoDate();
}

function getAllItemsFlat() {
  const rows = [];
  SUMBER_KEYS.forEach((key) => {
    (allPengeluaran[key] || []).forEach((item, originalIndex) => {
      const { bulan, tahun } = getBulanTahunFromDate(item.tanggal);
      rows.push({
        ...item,
        tableKey: key,
        sumberLabel: SUMBER_LABELS[key],
        bulan,
        tahun,
        originalIndex
      });
    });
  });
  return rows;
}

function refreshYearOptions(preferred) {
  const flat = getAllItemsFlat();
  populateYearFilter(filterTahun, flat, (item) => item.tahun, preferred);
}

function renderPengeluaranTable() {
  const sumberDipilih = filterSumber.value;
  const bulanDipilih = filterBulan.value;
  const tahunDipilih = filterTahun.value;

  const prefix = sumberDipilih === 'Semua'
    ? 'Laporan Pengeluaran (Semua Sumber)'
    : `Laporan Pengeluaran ${SUMBER_LABELS[sumberDipilih]}`;

  judulTabel.textContent = formatJudulPeriode(prefix, bulanDipilih, tahunDipilih);
  tableBody.innerHTML = '';

  const tersaring = getAllItemsFlat()
    .filter((item) => {
      const cocokSumber = sumberDipilih === 'Semua' || item.tableKey === sumberDipilih;
      const cocokBulan = bulanDipilih === 'Semua' || item.bulan === bulanDipilih;
      const cocokTahun = tahunDipilih === 'Semua' || item.tahun === tahunDipilih;
      return cocokSumber && cocokBulan && cocokTahun;
    })
    .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));

  const totalNominal = tersaring.reduce((acc, item) => acc + Number(item.nominal || 0), 0);
  totalPeriodeEl.textContent = `Total: ${formatRupiah(totalNominal)}`;

  if (tersaring.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--text-muted); padding: 24px;">
          Belum ada data pengeluaran untuk filter yang dipilih.
        </td>
      </tr>
    `;
    return;
  }

  const rowsHtml = tersaring.map((item) => `
      <tr>
        <td><span class="badge badge-kontrak">${escapeHtml(item.sumberLabel)}</span></td>
        <td>${formatTanggalId(item.tanggal)}</td>
        <td>${escapeHtml(item.kategori)}</td>
        <td>${escapeHtml(item.keterangan)}</td>
        <td>${formatRupiah(item.nominal)}</td>
        <td class="no-print">
          <button class="btn btn-warning" onclick="editPengeluaran('${item.tableKey}', ${item.originalIndex})">Edit</button>
          <button class="btn btn-danger" onclick="hapusPengeluaran('${item.tableKey}', ${item.originalIndex})">Hapus</button>
        </td>
      </tr>
    `);
  tableBody.innerHTML = rowsHtml.join('');
}

filterSumber.addEventListener('change', renderPengeluaranTable);
filterBulan.addEventListener('change', renderPengeluaranTable);
filterTahun.addEventListener('change', renderPengeluaranTable);

cancelBtn.addEventListener('click', () => {
  resetPengeluaranForm();
  feedbackEl.style.display = 'none';
});

pengeluaranForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const checkedKeys = pengCheckboxes.filter((cb) => cb.checked).map((cb) => cb.value);
  if (checkedKeys.length === 0) {
    alert('Pilih minimal satu sumber dana pengeluaran pada checkbox!');
    return;
  }

  const tglVal = tanggalInput.value;
  const { bulan, tahun } = getBulanTahunFromDate(tglVal);
  const itemBaru = {
    tanggal: tglVal,
    kategori: kategoriInput.value,
    keterangan: keteranganInput.value.trim(),
    nominal: Number(nominalInput.value)
  };

  const editKey = editTableKeyInput.value;
  const editIdx = Number(editIndexInput.value);

  let toastMsg = '';
  if (editKey && editIdx >= 0) {
    allPengeluaran[editKey][editIdx] = itemBaru;
    await AppDB.saveTable(editKey, allPengeluaran[editKey]);
    toastMsg = `Pengeluaran ${SUMBER_LABELS[editKey]} berhasil diperbarui`;
    feedbackEl.textContent = `Pengeluaran ${SUMBER_LABELS[editKey]} berhasil diperbarui.`;
  } else {
    for (const key of checkedKeys) {
      allPengeluaran[key].push({ ...itemBaru });
      await AppDB.saveTable(key, allPengeluaran[key]);
    }
    const labels = checkedKeys.map((k) => SUMBER_LABELS[k]).join(', ');
    toastMsg = `Pengeluaran ${labels} berhasil disimpan`;
    feedbackEl.textContent = `Pengeluaran (${formatRupiah(itemBaru.nominal)}) berhasil disimpan ke: ${labels}.`;
  }

  if (typeof window.showToast === 'function') {
    window.showToast(toastMsg, 3000);
  }
  feedbackEl.style.display = 'block';

  if (filterBulan.value !== 'Semua') {
    filterBulan.value = bulan;
  }
  const targetYear = filterTahun.value !== 'Semua' ? tahun : 'Semua';
  refreshYearOptions(targetYear);

  resetPengeluaranForm();
  renderPengeluaranTable();
});

window.editPengeluaran = function (tableKey, originalIndex) {
  const item = (allPengeluaran[tableKey] || [])[originalIndex];
  if (!item) return;

  pengCheckboxes.forEach((cb) => {
    cb.checked = cb.value === tableKey;
  });
  syncCheckboxVisuals();
  setCheckboxesDisabled(true);

  tanggalInput.value = item.tanggal;
  kategoriInput.value = item.kategori;
  keteranganInput.value = item.keterangan;
  nominalInput.value = item.nominal;

  editTableKeyInput.value = tableKey;
  editIndexInput.value = originalIndex;
  submitBtn.textContent = 'Update Pengeluaran';
  cancelBtn.style.display = 'inline-block';
  feedbackEl.style.display = 'none';
  formTitle.textContent = `Edit Pengeluaran ${SUMBER_LABELS[tableKey]} (${formatTanggalId(item.tanggal)})`;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.hapusPengeluaran = async function (tableKey, originalIndex) {
  const list = allPengeluaran[tableKey];
  if (!list || !list[originalIndex]) return;

  if (confirm(`Yakin ingin menghapus data pengeluaran ${SUMBER_LABELS[tableKey]} ini?`)) {
    list.splice(originalIndex, 1);
    await AppDB.saveTable(tableKey, list);
    refreshYearOptions(filterTahun.value);
    if (editTableKeyInput.value === tableKey && Number(editIndexInput.value) === originalIndex) {
      resetPengeluaranForm();
    }
    renderPengeluaranTable();
  }
};

syncCheckboxVisuals();
refreshYearOptions(String(tahunSekarang));
renderPengeluaranTable();
window.addEventListener('db:synced', () => {
  allPengeluaran = loadAllPengeluaran();
  refreshYearOptions(filterTahun.value);
  renderPengeluaranTable();
});
