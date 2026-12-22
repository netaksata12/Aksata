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

const bulanAwalInput = document.getElementById('bulanAwalIuran');
const bulanAkhirInput = document.getElementById('bulanAkhirIuran');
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

bulanAwalInput.value = bulanSekarang;
bulanAkhirInput.value = bulanSekarang;
tahunInput.value = tahunSekarang;
tanggalInput.value = getTodayIsoDate();

function getSelectedMonthRange() {
  const startIdx = daftarBulan.indexOf(bulanAwalInput.value);
  const endIdx = daftarBulan.indexOf(bulanAkhirInput.value);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    return [];
  }
  return daftarBulan.slice(startIdx, endIdx + 1);
}

function buildIsoDateForPeriod(tahunVal, bulanName, referenceIsoDate) {
  const bulanIdx = daftarBulan.indexOf(bulanName);
  const y = Number(tahunVal) || tahunSekarang;
  const refParts = String(referenceIsoDate || '').split('-');
  const refDay = refParts.length === 3 ? Number(refParts[2]) : new Date().getDate();
  const maxDay = new Date(y, bulanIdx + 1, 0).getDate();
  const safeDay = Math.min(Math.max(refDay || 1, 1), maxDay);
  return `${y}-${String(bulanIdx + 1).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

let currentMatchedWarga = null;

function resolveWargaEntryTarget(noRumahVal, namaVal) {
  const dataWarga = JSON.parse(localStorage.getItem('data_warga')) || [];
  const trimmedRumah = String(noRumahVal || '').trim().toLowerCase();
  const trimmedNama = String(namaVal || '').trim().toLowerCase();
  const uniqueList = getUniqueBillableWarga(dataWarga);

  if (trimmedRumah) {
    const rawMatch = dataWarga.find((w) => String(w.noRumah || '').trim().toLowerCase() === trimmedRumah);
    if (rawMatch) {
      const ownerKey = getOwnerOrHouseKey(rawMatch);
      const uniqueMatch = uniqueList.find((u) => u.key === ownerKey);
      return {
        ...rawMatch,
        tanggalMasuk: (uniqueMatch && uniqueMatch.tanggalMasuk) || rawMatch.tanggalMasuk || ''
      };
    }
  }
  if (trimmedNama) {
    const ownerMatch = uniqueList.find((u) => String(u.nama || '').trim().toLowerCase() === trimmedNama);
    if (ownerMatch) return ownerMatch;
  }
  return null;
}

function syncCheckboxVisuals() {
  allCheckboxes.forEach((cb) => {
    const card = cb.closest('.checkbox-card');
    if (card) card.classList.toggle('checked', cb.checked);
  });

  const isLainChecked = chkLainLain.checked;
  panelLainLain.style.display = isLainChecked ? 'block' : 'none';
  nominalLainInput.required = isLainChecked;
  keteranganLainInput.required = isLainChecked;

  const monthsRange = getSelectedMonthRange();
  const isEditingMode = Boolean(editTableInput.value);
  const targetYear = String(tahunInput.value || tahunSekarang);
  const eligibleMonths = (!isEditingMode && currentMatchedWarga && currentMatchedWarga.tanggalMasuk)
    ? monthsRange.filter((b) => isPeriodEligibleForWarga(currentMatchedWarga, targetYear, b))
    : monthsRange;
  const monthCount = isEditingMode ? 1 : eligibleMonths.length;

  const parts = [];
  let total = 0;

  if (monthsRange.length === 0 && !isEditingMode) {
    rincianPreviewEl.textContent = 'Rentang tidak valid: Bulan Akhir harus >= Bulan Awal';
    totalPreviewEl.textContent = 'Total: Rp 0';
    return;
  }

  if (monthsRange.length > 0 && monthCount === 0 && !isEditingMode && !isLainChecked && currentMatchedWarga && currentMatchedWarga.tanggalMasuk) {
    rincianPreviewEl.textContent = `Semua bulan pada rentang berada sebelum tanggal masuk (${formatTanggalId(currentMatchedWarga.tanggalMasuk)})`;
    totalPreviewEl.textContent = 'Total: Rp 0';
    return;
  }

  const rangeTag = !isEditingMode && monthsRange.length > 1
    ? ` [${eligibleMonths[0] || bulanAwalInput.value} - ${eligibleMonths[eligibleMonths.length - 1] || bulanAkhirInput.value}, ${monthCount} bln]`
    : '';
  const entryNote = currentMatchedWarga && currentMatchedWarga.tanggalMasuk
    ? ` • Masuk: ${formatTanggalId(currentMatchedWarga.tanggalMasuk)}`
    : '';

  if (chkKas.checked) {
    const subTotal = IURAN_KAS_PASTI * monthCount;
    parts.push(monthCount > 1
      ? `Kas (${monthCount} × ${formatRupiah(IURAN_KAS_PASTI)} = ${formatRupiah(subTotal)})`
      : `Kas (${formatRupiah(IURAN_KAS_PASTI)})`);
    total += subTotal;
  }
  if (chkSampah.checked) {
    const subTotal = IURAN_SAMPAH_PASTI * monthCount;
    parts.push(monthCount > 1
      ? `Sampah (${monthCount} × ${formatRupiah(IURAN_SAMPAH_PASTI)} = ${formatRupiah(subTotal)})`
      : `Sampah (${formatRupiah(IURAN_SAMPAH_PASTI)})`);
    total += subTotal;
  }
  if (chkAgustusan.checked) {
    const subTotal = IURAN_AGUSTUSAN_PASTI * monthCount;
    parts.push(monthCount > 1
      ? `Kematian & Agustusan (${monthCount} × ${formatRupiah(IURAN_AGUSTUSAN_PASTI)} = ${formatRupiah(subTotal)})`
      : `Kematian & Agustusan (${formatRupiah(IURAN_AGUSTUSAN_PASTI)})`);
    total += subTotal;
  }
  if (chkLainLain.checked) {
    const nomLain = Number(nominalLainInput.value || 0);
    parts.push(`Lain-lain (${formatRupiah(nomLain)})`);
    total += nomLain;
  }

  rincianPreviewEl.textContent = parts.length > 0
    ? `Dipilih${rangeTag}: ${parts.join(' + ')}${entryNote}`
    : `Belum ada jenis iuran dipilih${entryNote}`;
  totalPreviewEl.textContent = `Total: ${formatRupiah(total)}`;
}

allCheckboxes.forEach((cb) => cb.addEventListener('change', syncCheckboxVisuals));
nominalLainInput.addEventListener('input', syncCheckboxVisuals);
bulanAwalInput.addEventListener('change', () => {
  if (!editTableInput.value) {
    const startIdx = daftarBulan.indexOf(bulanAwalInput.value);
    const endIdx = daftarBulan.indexOf(bulanAkhirInput.value);
    if (endIdx < startIdx) {
      bulanAkhirInput.value = bulanAwalInput.value;
    }
  }
  syncCheckboxVisuals();
});
bulanAkhirInput.addEventListener('change', syncCheckboxVisuals);

const DEFAULT_DESC = {
  kas: 'Iuran wajib Rp 5.000 / bulan',
  sampah: 'Iuran wajib Rp 25.000',
  agustusan: 'Iuran wajib Rp 10.000'
};

function applyWargaIuranPreferences(noRumahVal) {
  if (editTableInput.value) return;

  const namaInputEl = document.getElementById('namaWarga');
  const matched = resolveWargaEntryTarget(noRumahVal, namaInputEl ? namaInputEl.value : '');
  currentMatchedWarga = matched;
  const currentYear = Number(tahunInput.value) || tahunSekarang;

  const mapping = [
    { cb: chkKas, type: 'kas' },
    { cb: chkSampah, type: 'sampah' },
    { cb: chkAgustusan, type: 'agustusan' }
  ];

  const activeList = !matched
    ? [...ALL_IURAN_TYPES]
    : (matched.status === 'Kosong' ? [] : getWargaActiveIuran(matched));

  mapping.forEach(({ cb, type }) => {
    const startedForYear = isIuranStartedInYear(type, currentYear);
    const enrolledByWarga = activeList.includes(type);
    const allowed = startedForYear && enrolledByWarga;
    const card = cb.closest('.checkbox-card');

    cb.disabled = !allowed;
    if (!allowed) {
      cb.checked = false;
    }

    if (card) {
      card.classList.toggle('disabled', !allowed);
      const desc = card.querySelector('.checkbox-card-desc');
      if (desc) {
        if (!startedForYear) {
          desc.textContent = `Baru bisa diinput mulai tahun ${MIN_TAHUN_KAS_SAMPAH}`;
        } else if (!enrolledByWarga) {
          desc.textContent = matched && matched.status === 'Kosong'
            ? 'Rumah Kosong (Nonaktif)'
            : 'Nonaktif di Data Warga';
        } else {
          desc.textContent = DEFAULT_DESC[type];
        }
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

  bulanAwalInput.value = bulanSekarang;
  bulanAkhirInput.value = bulanSekarang;
  bulanAkhirInput.disabled = false;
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
  const targetBulan = item.bulan || period.bulan;
  bulanAwalInput.value = targetBulan;
  bulanAkhirInput.value = targetBulan;
  bulanAkhirInput.disabled = true;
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
  const bulanAwalVal = bulanAwalInput.value;
  const bulanAkhirVal = bulanAkhirInput.value;
  const tahunVal = String(tahunInput.value).trim() || String(tahunSekarang);
  const tanggalVal = tanggalInput.value;
  const statusVal = statusInput.value;

  const editTable = editTableInput.value;
  const editIdx = Number(editIndexInput.value);

  if ((chkKas.checked && !isIuranStartedInYear('kas', tahunVal))
    || (chkSampah.checked && !isIuranStartedInYear('sampah', tahunVal))) {
    if (typeof window.showToast === 'function') {
      window.showToast(`Iuran Kas dan Sampah baru bisa diinput mulai tahun ${MIN_TAHUN_KAS_SAMPAH}`, 3000, true);
    }
    alert(`Iuran Kas dan Sampah baru bisa diinput mulai tahun ${MIN_TAHUN_KAS_SAMPAH}!`);
    tahunInput.focus();
    return;
  }

  // Mode Edit 1 Baris
  if (editTable && editIdx >= 0) {
    if (editTable === 'data_kas') {
      const isLain = chkLainLain.checked;
      dataKas[editIdx] = {
        noRumah: noRumahVal,
        nama: namaVal,
        bulan: bulanAwalVal,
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

  const monthsInRange = getSelectedMonthRange();
  if (monthsInRange.length === 0) {
    alert('Bulan Akhir tidak boleh lebih kecil dari Bulan Awal!');
    bulanAkhirInput.focus();
    return;
  }

  const matchedEntryTarget = resolveWargaEntryTarget(noRumahVal, namaVal);
  const eligibleMonths = matchedEntryTarget && matchedEntryTarget.tanggalMasuk
    ? monthsInRange.filter((b) => isPeriodEligibleForWarga(matchedEntryTarget, tahunVal, b))
    : monthsInRange;
  const skippedBeforeEntry = matchedEntryTarget && matchedEntryTarget.tanggalMasuk
    ? monthsInRange.filter((b) => !isPeriodEligibleForWarga(matchedEntryTarget, tahunVal, b))
    : [];

  const needsMonthlyEligibility = chkKas.checked || chkSampah.checked || chkAgustusan.checked;
  if (needsMonthlyEligibility && eligibleMonths.length === 0 && !chkLainLain.checked) {
    const msg = `Tidak ada bulan wajib yang bisa disimpan karena periode tersebut sebelum tanggal masuk warga (${formatTanggalId(matchedEntryTarget.tanggalMasuk)}).`;
    feedbackEl.style.color = 'var(--danger)';
    feedbackEl.textContent = msg;
    feedbackEl.style.display = 'block';
    if (typeof window.showToast === 'function') {
      window.showToast('Periode sebelum tanggal masuk warga', 3000, true);
    }
    return;
  }

  // Mode Input Baru (mendukung range bulan & centang banyak jenis sekaligus)
  const savedLabels = [];
  const skippedLabels = [];
  if (skippedBeforeEntry.length > 0 && needsMonthlyEligibility) {
    skippedLabels.push(`${skippedBeforeEntry.join(', ')} (sebelum tanggal masuk ${formatTanggalId(matchedEntryTarget.tanggalMasuk)})`);
  }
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
    let savedKasMonths = 0;
    eligibleMonths.forEach((bulanItem) => {
      const kasItem = {
        noRumah: noRumahVal,
        nama: namaVal,
        bulan: bulanItem,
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
        (item) => item.bulan === bulanItem && String(item.tahun || tahunSekarang) === tahunVal && (item.jenis || 'kas') === 'kas',
        `Kas (${bulanItem})`
      );
      if (res === 'saved') {
        kasChanged = true;
        savedKasMonths += 1;
      }
    });
    if (savedKasMonths > 0) {
      savedLabels.push(`Kas ${savedKasMonths} bln (${formatRupiah(IURAN_KAS_PASTI * savedKasMonths)})`);
    }
  }

  if (chkLainLain.checked) {
    const nominalLain = Number(nominalLainInput.value);
    const ketLain = keteranganLainInput.value.trim();
    dataKas.push({
      noRumah: noRumahVal,
      nama: namaVal,
      bulan: bulanAwalVal,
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
    let savedSampahMonths = 0;
    const tanggalRefPeriod = getBulanTahunFromDate(tanggalVal);
    eligibleMonths.forEach((bulanItem) => {
      const tglPeriode = (eligibleMonths.length === 1
        && tanggalRefPeriod.bulan === bulanItem
        && tanggalRefPeriod.tahun === tahunVal)
        ? tanggalVal
        : buildIsoDateForPeriod(tahunVal, bulanItem, tanggalVal);

      const sampahItem = {
        noRumah: noRumahVal,
        nama: namaVal,
        nominal: IURAN_SAMPAH_PASTI,
        tanggal: tglPeriode,
        status: statusVal
      };
      const res = upsertMandatory(
        dataSampah,
        sampahItem,
        (item) => {
          const p = getBulanTahunFromDate(item.tanggal);
          return p.bulan === bulanItem && p.tahun === tahunVal;
        },
        `Sampah (${bulanItem})`
      );
      if (res === 'saved') {
        sampahChanged = true;
        savedSampahMonths += 1;
      }
    });
    if (savedSampahMonths > 0) {
      savedLabels.push(`Sampah ${savedSampahMonths} bln (${formatRupiah(IURAN_SAMPAH_PASTI * savedSampahMonths)})`);
    }
  }

  if (chkAgustusan.checked) {
    let savedAgustusanMonths = 0;
    const tanggalRefPeriod = getBulanTahunFromDate(tanggalVal);
    eligibleMonths.forEach((bulanItem) => {
      const tglPeriode = (eligibleMonths.length === 1
        && tanggalRefPeriod.bulan === bulanItem
        && tanggalRefPeriod.tahun === tahunVal)
        ? tanggalVal
        : buildIsoDateForPeriod(tahunVal, bulanItem, tanggalVal);

      const agustusanItem = {
        noRumah: noRumahVal,
        nama: namaVal,
        nominal: IURAN_AGUSTUSAN_PASTI,
        tanggal: tglPeriode,
        status: statusVal
      };
      const res = upsertMandatory(
        dataAgustusan,
        agustusanItem,
        (item) => {
          const tgl = item.tanggal || (item.tahun ? `${item.tahun}-08-17` : '');
          const p = getBulanTahunFromDate(tgl);
          return p.bulan === bulanItem && p.tahun === tahunVal;
        },
        `Kematian & Agustusan (${bulanItem})`
      );
      if (res === 'saved') {
        agustusanChanged = true;
        savedAgustusanMonths += 1;
      }
    });
    if (savedAgustusanMonths > 0) {
      savedLabels.push(`Kematian & Agustusan ${savedAgustusanMonths} bln (${formatRupiah(IURAN_AGUSTUSAN_PASTI * savedAgustusanMonths)})`);
    }
  }

  if (kasChanged) await AppDB.saveTable('data_kas', dataKas);
  if (sampahChanged) await AppDB.saveTable('data_sampah', dataSampah);
  if (agustusanChanged) await AppDB.saveTable('data_agustusan', dataAgustusan);

  if (savedLabels.length === 0 && skippedLabels.length > 0) {
    feedbackEl.style.color = 'var(--danger)';
    feedbackEl.innerHTML = `Tidak disimpan: ${skippedLabels.map(escapeHtml).join('; ')}.`;
    feedbackEl.style.display = 'block';
    if (typeof window.showToast === 'function') {
      window.showToast('Data dilewati', 3000, true);
    }
    return;
  }

  resetIuranForm();
  bulanAwalInput.value = bulanAwalVal;
  bulanAkhirInput.value = bulanAkhirVal;
  tahunInput.value = tahunVal;
  tanggalInput.value = tanggalVal;
  applyWargaIuranPreferences('');

  const rangeLabel = monthsInRange.length > 1
    ? `${bulanAwalVal}–${bulanAkhirVal} ${tahunVal}`
    : `${bulanAwalVal} ${tahunVal}`;
  const skipNote = skippedLabels.length > 0
    ? `<br><span style="color: var(--warning);">Dilewati: ${skippedLabels.map(escapeHtml).join('; ')}</span>`
    : '';
  feedbackEl.style.color = 'var(--success)';
  feedbackEl.innerHTML = `Berhasil menyimpan iuran ${escapeHtml(noRumahVal)} (${escapeHtml(namaVal)}) periode ${escapeHtml(rangeLabel)}: ${savedLabels.map(escapeHtml).join(', ')}. <a href="hasil.html" style="color: var(--gold-dark); text-decoration: underline;">Lihat Hasil Iuran</a>${skipNote}`;
  feedbackEl.style.display = 'block';
  if (typeof window.showToast === 'function') {
    window.showToast(`Iuran ${noRumahVal} (${rangeLabel}) berhasil disimpan`, 3000);
  }
});

applyWargaIuranPreferences('');
initWargaAutofill();
const noRumahField = document.getElementById('noRumah');
const namaWargaField = document.getElementById('namaWarga');
const pilihWargaField = document.getElementById('pilihWarga');
if (pilihWargaField) {
  pilihWargaField.addEventListener('change', () => applyWargaIuranPreferences(noRumahField.value));
}
if (noRumahField) {
  noRumahField.addEventListener('input', () => applyWargaIuranPreferences(noRumahField.value));
}
if (namaWargaField) {
  namaWargaField.addEventListener('input', () => applyWargaIuranPreferences(noRumahField ? noRumahField.value : ''));
}
tahunInput.addEventListener('input', () => applyWargaIuranPreferences(noRumahField ? noRumahField.value : ''));
tahunInput.addEventListener('change', () => applyWargaIuranPreferences(noRumahField ? noRumahField.value : ''));
loadEditFromQuery();
window.addEventListener('db:synced', () => {
  dataKas = JSON.parse(localStorage.getItem('data_kas')) || [];
  dataSampah = JSON.parse(localStorage.getItem('data_sampah') || localStorage.getItem('data_kematian') || '[]');
  dataAgustusan = JSON.parse(localStorage.getItem('data_agustusan')) || [];
  initWargaAutofill();
  applyWargaIuranPreferences(noRumahField ? noRumahField.value : '');
  loadEditFromQuery();
});
