let dataWarga = JSON.parse(localStorage.getItem('data_warga')) || [];

const wargaForm = document.getElementById('wargaForm');
const editIndexInput = document.getElementById('editIndex');
const submitBtn = document.getElementById('submitBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const formTitle = document.getElementById('formTitle');
const wargaFormFeedback = document.getElementById('wargaFormFeedback');
const wargaTableBody = document.getElementById('wargaTableBody');
const ringkasanWarga = document.getElementById('ringkasanWarga');
const cariWargaInput = document.getElementById('cariWarga');
const filterStatusSelect = document.getElementById('filterStatus');

function resetWargaForm() {
  wargaForm.reset();
  editIndexInput.value = -1;
  submitBtn.textContent = 'Simpan Warga';
  cancelEditBtn.style.display = 'none';
  formTitle.textContent = 'Input Data Warga';
}

function getStatusBadgeClass(status) {
  if (status === 'Tetap') return 'badge-tetap';
  if (status === 'Kontrak') return 'badge-kontrak';
  return 'badge-kosong';
}

function renderWargaTable() {
  const kataKunci = cariWargaInput.value.trim().toLowerCase();
  const statusFilter = filterStatusSelect.value;

  const tetapCount = dataWarga.filter((w) => w.status === 'Tetap').length;
  const kontrakCount = dataWarga.filter((w) => w.status === 'Kontrak').length;
  const uniquePemilikCount = getUniqueBillableWarga(dataWarga).length;
  ringkasanWarga.textContent = `Total: ${dataWarga.length} Rumah (${uniquePemilikCount} Pemilik Wajib) | Tetap: ${tetapCount} | Kontrak: ${kontrakCount}`;

  const tersaring = dataWarga
    .map((item, originalIndex) => ({ ...item, originalIndex }))
    .filter((item) => {
      const cocokCari = !kataKunci
        || (item.noRumah || '').toLowerCase().includes(kataKunci)
        || (item.nama || '').toLowerCase().includes(kataKunci);
      const cocokStatus = statusFilter === 'Semua' || item.status === statusFilter;
      return cocokCari && cocokStatus;
    })
    .sort((a, b) => compareNoRumah(a.noRumah, b.noRumah));

  wargaTableBody.innerHTML = '';

  if (tersaring.length === 0) {
    wargaTableBody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; color: var(--text-muted); padding: 24px;">
          Belum ada data warga yang sesuai.
        </td>
      </tr>
    `;
    return;
  }

  tersaring.forEach((item) => {
    const badgeClass = getStatusBadgeClass(item.status);
    wargaTableBody.innerHTML += `
      <tr>
        <td><strong>${escapeHtml(item.noRumah)}</strong></td>
        <td>${escapeHtml(item.nama)}</td>
        <td>${escapeHtml(item.noHp || '-')}</td>
        <td><span class="badge ${badgeClass}">${escapeHtml(item.status || 'Tetap')}</span></td>
        <td class="no-print">
          <button class="btn btn-warning" onclick="editWarga(${item.originalIndex})">Edit</button>
          <button class="btn btn-danger" onclick="hapusWarga(${item.originalIndex})">Hapus</button>
        </td>
      </tr>
    `;
  });
}

cancelEditBtn.addEventListener('click', () => {
  resetWargaForm();
  wargaFormFeedback.style.display = 'none';
});

cariWargaInput.addEventListener('input', renderWargaTable);
filterStatusSelect.addEventListener('change', renderWargaTable);

wargaForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const noRumahVal = document.getElementById('noRumah').value.trim();
  const namaVal = document.getElementById('namaWarga').value.trim();
  const noHpVal = document.getElementById('noHp').value.trim();
  const statusVal = document.getElementById('statusHunian').value;

  const editIdx = Number(editIndexInput.value);
  const duplikatIdx = dataWarga.findIndex(
    (w, i) => i !== editIdx && (w.noRumah || '').trim().toLowerCase() === noRumahVal.toLowerCase()
  );
  if (duplikatIdx !== -1) {
    alert(`No. Rumah "${noRumahVal}" sudah terdaftar atas nama ${dataWarga[duplikatIdx].nama}.`);
    return;
  }

  const itemBaru = {
    noRumah: noRumahVal,
    nama: namaVal,
    noHp: noHpVal,
    status: statusVal
  };

  let toastMsg = '';
  if (editIdx === -1) {
    dataWarga.push(itemBaru);
    toastMsg = `Data warga ${itemBaru.noRumah} berhasil disimpan`;
    wargaFormFeedback.textContent = `Data warga ${itemBaru.noRumah} (${itemBaru.nama}) berhasil disimpan.`;
  } else {
    dataWarga[editIdx] = itemBaru;
    toastMsg = `Data warga ${itemBaru.noRumah} berhasil diperbarui`;
    wargaFormFeedback.textContent = `Data warga ${itemBaru.noRumah} (${itemBaru.nama}) berhasil diperbarui.`;
  }

  dataWarga = sortByNoRumah(dataWarga);
  await AppDB.saveTable('data_warga', dataWarga);
  if (typeof window.showToast === 'function') {
    window.showToast(toastMsg, 1000);
  }
  wargaFormFeedback.style.display = 'block';
  resetWargaForm();
  renderWargaTable();
});

window.editWarga = function (originalIndex) {
  const item = dataWarga[originalIndex];
  if (!item) return;

  document.getElementById('noRumah').value = item.noRumah;
  document.getElementById('namaWarga').value = item.nama;
  document.getElementById('noHp').value = item.noHp || '';
  document.getElementById('statusHunian').value = item.status || 'Tetap';

  editIndexInput.value = originalIndex;
  submitBtn.textContent = 'Update Warga';
  cancelEditBtn.style.display = 'inline-block';
  wargaFormFeedback.style.display = 'none';
  formTitle.textContent = `Edit Data Warga (${item.noRumah})`;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.hapusWarga = async function (originalIndex) {
  const item = dataWarga[originalIndex];
  if (!item) return;
  if (confirm(`Yakin ingin menghapus data warga ${item.noRumah} (${item.nama})?`)) {
    dataWarga.splice(originalIndex, 1);
    dataWarga = sortByNoRumah(dataWarga);
  await AppDB.saveTable('data_warga', dataWarga);
    if (Number(editIndexInput.value) === originalIndex) {
      resetWargaForm();
    }
    renderWargaTable();
  }
};

renderWargaTable();
window.addEventListener('db:synced', () => {
  dataWarga = JSON.parse(localStorage.getItem('data_warga')) || [];
  renderWargaTable();
});
