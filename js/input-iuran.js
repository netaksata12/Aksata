let dataKas = JSON.parse(localStorage.getItem('data_kas')) || [];
let dataSampah = JSON.parse(localStorage.getItem('data_sampah') || localStorage.getItem('data_kematian') || '[]');
let dataAgustusan = JSON.parse(localStorage.getItem('data_agustusan')) || [];

const iuranForm = document.getElementById('iuranForm');
const editTableInput = document.getElementById('editTable');
const editIndexInput = document.getElementById('editIndex');
const formTitle = document.getElementById('formTitle');
const submitBtn = document.getElementById('submitBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const feedbackEl = document.getElementById('iuranFormFeedback');

const bulanInput = document.getElementById('bulanIuran');
const tahunInput = document.getElementById('tahunIuran');
const tanggalInput = document.getElementById('tanggalIuran');
const statusInput = document.getElementById('statusIuran');

const chkKas = document.getElementById('chkKas');
const chkSampah = document.getElementById('chkSampah');
const chkAgustusan = document.getElementById('chkAgustusan');
const chkLainLain = document.getElementById('chkLainLain');

const panelLainLain = document.getElementById('panelLainLain');
const nominalLainInput = document.getElementById('nominalLainLain');
const keteranganLainInput = document.getElementById('keteranganLainLain');
const rincianPreviewEl = document.getElementById('rincianPreview');
const totalPreviewEl = document.getElementById('totalNominalPreview');

const allCheckboxes = [chkKas, chkSampah, chkAgustusan, chkLainLain];

bulanInput.value = bulanSekarang;
tahunInput.value = tahunSekarang;
tanggalInput.value = getTodayIsoDate();

function syncCheckboxVisuals() {
  allCheckboxes.forEach((cb) => {
    const card = cb.closest('.checkbox-card');
    if (card) card.classList.toggle('checked', cb.checked);
  });

  const isLainChecked = chkLainLain.checked;
  panelLainLain.style.display = isLainChecked ? 'block' : 'none';
  nominalLainInput.required = isLainChecked;
  keteranganLainInput.required = isLainChecked;

  const parts = [];
  let total = 0;
  if (chkKas.checked) {
    parts.push(`Kas (${formatRupiah(IURAN_KAS_PASTI)})`);
    total += IURAN_KAS_PASTI;
  }
  if (chkSampah.checked) {
    parts.push(`Sampah (${formatRupiah(IURAN_SAMPAH_PASTI)})`);
    total += IURAN_SAMPAH_PASTI;
  }
  if (chkAgustusan.checked) {
    parts.push(`Kematian & Agustusan (${formatRupiah(IURAN_AGUSTUSAN_PASTI)})`);
    total += IURAN_AGUSTUSAN_PASTI;
  }
  if (chkLainLain.checked) {
    const nomLain = Number(nominalLainInput.value || 0);
    parts.push(`Lain-lain (${formatRupiah(nomLain)})`);
    total += nomLain;
  }

  rincianPreviewEl.textContent = parts.length > 0 ? `Dipilih: ${parts.join(' + ')}` : 'Belum ada jenis iuran dipilih';
  totalPreviewEl.textContent = `Total: ${formatRupiah(total)}`;
}

allCheckboxes.forEach((cb) => cb.addEventListener('change', syncCheckboxVisuals));
nominalLainInput.addEventListener('input', syncCheckboxVisuals);

const DEFAULT_DESC = {
  kas: 'Iuran wajib Rp 5.000 / bulan',
  sampah: 'Iuran wajib Rp 25.000',
  agustusan: 'Iuran wajib Rp 10.000'
};

function applyWargaIuranPreferences(noRumahVal) {
  if (editTableInput.value) return;

  const trimmed = String(noRumahVal || '').trim().toLowerCase();
  const dataWarga = JSON.parse(localStorage.getItem('data_warga')) || [];
  const matched = trimmed
    ? dataWarga.find((w) => String(w.noRumah || '').trim().toLowerCase() === trimmed)
    : null;

  const mapping = [
    { cb: chkKas, type: 'kas' },
    { cb: chkSampah, type: 'sampah' },
    { cb: chkAgustusan, type: 'agustusan' }
  ];

  if (!matched) {
    mapping.forEach(({ cb, type }) => {
      cb.disabled = false;
      const card = cb.closest('.checkbox-card');
      if (card) {
        card.classList.remove('disabled');
        const desc = card.querySelector('.checkbox-card-desc');
        if (desc) desc.textContent = DEFAULT_DESC[type];
      }
    });
    syncCheckboxVisuals();
    return;
  }

  const activeList = matched.status === 'Kosong' ? [] : getWargaActiveIuran(matched);
  mapping.forEach(({ cb, type }) => {
    const allowed = activeList.includes(type);
    const card = cb.closest('.checkbox-card');
    cb.disabled = !allowed;
    if (!allowed) {
      cb.checked = false;
    }
    if (card) {
      card.classList.toggle('disabled', !allowed);
      const desc = card.querySelector('.checkbox-card-desc');
      if (desc) {
        desc.textContent = allowed
          ? DEFAULT_DESC[type]
          : (matched.status === 'Kosong' ? 'Rumah Kosong (Nonaktif)' : 'Nonaktif di Data Warga');
      }
    }
  });
  syncCheckboxVisuals();
}

function setAllCheckboxesDisabled(disabled) {
  allCheckboxes.forEach((cb) => {
    cb.disabled = disabled;
    const card = cb.closest('.checkbox-card');
    if (card) card.classList.toggle('disabled', disabled);
  });
}

function resetIuranForm() {
  iuranForm.reset();
  editTableInput.value = '';
  editIndexInput.value = -1;
  submitBtn.textContent = 'Simpan Iuran';
  cancelEditBtn.style.display = 'none';
  formTitle.textContent = 'Form Input Iuran';
  setAllCheckboxesDisabled(false);

  bulanInput.value = bulanSekarang;
  tahunInput.value = tahunSekarang;
  tanggalInput.value = getTodayIsoDate();
  statusInput.value = 'Lunas';

  chkKas.checked = true;
  chkSampah.checked = false;
  chkAgustusan.checked = false;
  chkLainLain.checked = false;
  applyWargaIuranPreferences('');
}

function loadEditFromQuery() {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('edit')) return;

  const table = params.get('table');
  const idx = Number(params.get('index'));
  if (!Number.isInteger(idx) || idx < 0) return;

  let item = null;
  if (table === 'data_kas') item = dataKas[idx];
  if (table === 'data_sampah') item = dataSampah[idx];
  if (table === 'data_agustusan') item = dataAgustusan[idx];
  if (!item) return;

  document.getElementById('noRumah').value = item.noRumah || '';
  document.getElementById('namaWarga').value = item.nama || '';

  const tgl = item.tanggal || (item.tahun ? `${item.tahun}-08-17` : getTodayIsoDate());
  tanggalInput.value = tgl;
  const period = getBulanTahunFromDate(tgl);
  bulanInput.value = item.bulan || period.bulan;
  tahunInput.value = item.tahun || period.tahun;
  statusInput.value = item.status || 'Lunas';

  chkKas.checked = false;
  chkSampah.checked = false;
  chkAgustusan.checked = false;
  chkLainLain.checked = false;

  if (table === 'data_kas') {
    if (item.jenis === 'lain_lain') {
      chkLainLain.checked = true;
      nominalLainInput.value = Number(item.nominal || 0);
      keteranganLainInput.value = item.keterangan || '';
    } else {
      chkKas.checked = true;
    }
  } else if (table === 'data_sampah') {
    chkSampah.checked = true;
  } else if (table === 'data_agustusan') {
    chkAgustusan.checked = true;
  }

  setAllCheckboxesDisabled(true);
  editTableInput.value = table;
  editIndexInput.value = String(idx);
  submitBtn.textContent = 'Update Iuran';
  cancelEditBtn.style.display = 'inline-block';
  formTitle.textContent = `Edit Data Iuran (${item.noRumah})`;
  syncCheckboxVisuals();
}

function getRedirectJenis(table) {
  if (table === 'data_sampah') return 'sampah';
  if (table === 'data_agustusan') return 'agustusan';
  return 'kas';
}

cancelEditBtn.addEventListener('click', () => {
  const editTable = editTableInput.value;
  resetIuranForm();
  feedbackEl.style.display = 'none';
  if (editTable) {
    window.location.href = `hasil.html?jenis=${getRedirectJenis(editTable)}`;
  }
});

iuranForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const isAnyChecked = allCheckboxes.some((cb) => cb.checked);
  if (!isAnyChecked) {
    alert('Pilih minimal satu jenis iuran pada checkbox!');
    return;
  }

  const noRumahVal = document.getElementById('noRumah').value.trim();
  const namaVal = document.getElementById('namaWarga').value.trim();
  const bulanVal = bulanInput.value;
  const tahunVal = String(tahunInput.value).trim() || String(tahunSekarang);
  const tanggalVal = tanggalInput.value;
  const statusVal = statusInput.value;

  const editTable = editTableInput.value;
  const editIdx = Number(editIndexInput.value);

  // Mode Edit 1 Baris
  if (editTable && editIdx >= 0) {
    if (editTable === 'data_kas') {
      const isLain = chkLainLain.checked;
      dataKas[editIdx] = {
        noRumah: noRumahVal,
        nama: namaVal,
        bulan: bulanVal,
        tahun: tahunVal,
        tanggal: tanggalVal,
        nominal: isLain ? Number(nominalLainInput.value) : IURAN_KAS_PASTI,
        status: statusVal,
        jenis: isLain ? 'lain_lain' : 'kas',
        keterangan: isLain ? keteranganLainInput.value.trim() : 'Iuran Kas Wajib'
      };
      await AppDB.saveTable('data_kas', dataKas);
    } else if (editTable === 'data_sampah') {
      dataSampah[editIdx] = {
        noRumah: noRumahVal,
        nama: namaVal,
        nominal: IURAN_SAMPAH_PASTI,
        tanggal: tanggalVal,
        status: statusVal
      };
      await AppDB.saveTable('data_sampah', dataSampah);
    } else if (editTable === 'data_agustusan') {
      dataAgustusan[editIdx] = {
        noRumah: noRumahVal,
        nama: namaVal,
        nominal: IURAN_AGUSTUSAN_PASTI,
        tanggal: tanggalVal,
        status: statusVal
      };
      await AppDB.saveTable('data_agustusan', dataAgustusan);
    }

    sessionStorage.setItem('pending_toast', `Data iuran ${noRumahVal} berhasil diperbarui`);
    window.location.href = `hasil.html?jenis=${getRedirectJenis(editTable)}`;
    return;
  }

  // Mode Input Baru (bisa centang banyak sekaligus)
  const savedLabels = [];
  const skippedLabels = [];
  let kasChanged = false;
  let sampahChanged = false;
  let agustusanChanged = false;

  const ownerTarget = { noRumah: noRumahVal, nama: namaVal };

  function upsertMandatory(list, newItem, periodMatcher, label) {
    const existingIdx = list.findIndex((item) => isSameOwnerOrHouse(item, ownerTarget) && periodMatcher(item));
    if (existingIdx !== -1) {
      const existing = list[existingIdx];
      if (existing.status === 'Belum') {
        list[existingIdx] = newItem;
        return 'saved';
      }
      skippedLabels.push(`${label} (pemilik "${namaVal}" sudah tercatat di No. Rumah ${existing.noRumah})`);
      return 'skipped';
    }
    list.push(newItem);
    return 'saved';
  }

  if (chkKas.checked) {
    const kasItem = {
      noRumah: noRumahVal,
      nama: namaVal,
      bulan: bulanVal,
      tahun: tahunVal,
      tanggal: tanggalVal,
      nominal: IURAN_KAS_PASTI,
      status: statusVal,
      jenis: 'kas',
      keterangan: 'Iuran Kas Wajib'
    };
    const res = upsertMandatory(
      dataKas,
      kasItem,
      (item) => item.bulan === bulanVal && String(item.tahun || tahunSekarang) === tahunVal && (item.jenis || 'kas') === 'kas',
      'Kas'
    );
    if (res === 'saved') {
      kasChanged = true;
      savedLabels.push(`Kas (${formatRupiah(IURAN_KAS_PASTI)})`);
    }
  }

  if (chkLainLain.checked) {
    const nominalLain = Number(nominalLainInput.value);
    const ketLain = keteranganLainInput.value.trim();
    dataKas.push({
      noRumah: noRumahVal,
      nama: namaVal,
      bulan: bulanVal,
      tahun: tahunVal,
      tanggal: tanggalVal,
      nominal: nominalLain,
      status: statusVal,
      jenis: 'lain_lain',
      keterangan: ketLain
    });
    kasChanged = true;
    savedLabels.push(`Lain-lain: ${ketLain} (${formatRupiah(nominalLain)} -> masuk Kas)`);
  }

  if (chkSampah.checked) {
    const sampahItem = {
      noRumah: noRumahVal,
      nama: namaVal,
      nominal: IURAN_SAMPAH_PASTI,
      tanggal: tanggalVal,
      status: statusVal
    };
    const period = getBulanTahunFromDate(tanggalVal);
    const res = upsertMandatory(
      dataSampah,
      sampahItem,
      (item) => {
        const p = getBulanTahunFromDate(item.tanggal);
        return p.bulan === period.bulan && p.tahun === period.tahun;
      },
      'Sampah'
    );
    if (res === 'saved') {
      sampahChanged = true;
      savedLabels.push(`Sampah (${formatRupiah(IURAN_SAMPAH_PASTI)})`);
    }
  }

  if (chkAgustusan.checked) {
    const agustusanItem = {
      noRumah: noRumahVal,
      nama: namaVal,
      nominal: IURAN_AGUSTUSAN_PASTI,
      tanggal: tanggalVal,
      status: statusVal
    };
    const period = getBulanTahunFromDate(tanggalVal);
    const res = upsertMandatory(
      dataAgustusan,
      agustusanItem,
      (item) => {
        const tgl = item.tanggal || (item.tahun ? `${item.tahun}-08-17` : '');
        const p = getBulanTahunFromDate(tgl);
        return p.bulan === period.bulan && p.tahun === period.tahun;
      },
      'Kematian & Agustusan'
    );
    if (res === 'saved') {
      agustusanChanged = true;
      savedLabels.push(`Kematian & Agustusan (${formatRupiah(IURAN_AGUSTUSAN_PASTI)})`);
    }
  }

  if (kasChanged) await AppDB.saveTable('data_kas', dataKas);
  if (sampahChanged) await AppDB.saveTable('data_sampah', dataSampah);
  if (agustusanChanged) await AppDB.saveTable('data_agustusan', dataAgustusan);

  if (savedLabels.length === 0 && skippedLabels.length > 0) {
    feedbackEl.style.color = '#b91c1c';
    feedbackEl.innerHTML = `Tidak disimpan (aturan 1 pemilik bayar 1x): ${skippedLabels.map(escapeHtml).join('; ')}.`;
    feedbackEl.style.display = 'block';
    if (typeof window.showToast === 'function') {
      window.showToast('Data dilewati (pemilik sudah membayar)', 1000, true);
    }
    return;
  }

  resetIuranForm();
  bulanInput.value = bulanVal;
  tahunInput.value = tahunVal;
  tanggalInput.value = tanggalVal;

  const skipNote = skippedLabels.length > 0
    ? `<br><span style="color: #b45309;">Dilewati (1 pemilik bayar 1x): ${skippedLabels.map(escapeHtml).join('; ')}</span>`
    : '';
  feedbackEl.style.color = '#166534';
  feedbackEl.innerHTML = `Berhasil menyimpan iuran ${escapeHtml(noRumahVal)} (${escapeHtml(namaVal)}): ${savedLabels.map(escapeHtml).join(', ')}. <a href="hasil.html" style="color: var(--gold-dark); text-decoration: underline;">Lihat Hasil Iuran</a>${skipNote}`;
  feedbackEl.style.display = 'block';
  if (typeof window.showToast === 'function') {
    window.showToast(`Iuran ${noRumahVal} berhasil disimpan`, 1000);
  }
});

syncCheckboxVisuals();
initWargaAutofill();
const noRumahField = document.getElementById('noRumah');
const pilihWargaField = document.getElementById('pilihWarga');
if (pilihWargaField) {
  pilihWargaField.addEventListener('change', () => applyWargaIuranPreferences(noRumahField.value));
}
if (noRumahField) {
  noRumahField.addEventListener('input', () => applyWargaIuranPreferences(noRumahField.value));
}
loadEditFromQuery();
window.addEventListener('db:synced', () => {
  dataKas = JSON.parse(localStorage.getItem('data_kas')) || [];
  dataSampah = JSON.parse(localStorage.getItem('data_sampah') || localStorage.getItem('data_kematian') || '[]');
  dataAgustusan = JSON.parse(localStorage.getItem('data_agustusan')) || [];
  initWargaAutofill();
  applyWargaIuranPreferences(noRumahField ? noRumahField.value : '');
  loadEditFromQuery();
});
