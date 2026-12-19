document.addEventListener('DOMContentLoaded', () => {
  const filterTahun = document.getElementById('filterTahunLaporan');
  const backNavLink = document.getElementById('backNavLink');
  const printMetaEl = document.getElementById('printMeta');

  const cekWargaForm = document.getElementById('cekWargaForm');
  const kodeRumahInput = document.getElementById('kodeRumahInput');
  const resetCekWargaBtn = document.getElementById('resetCekWargaBtn');
  const cekWargaError = document.getElementById('cekWargaError');
  const hasilCekWargaBox = document.getElementById('hasilCekWargaBox');
  const cekWargaIdentitas = document.getElementById('cekWargaIdentitas');
  const cekWargaRingkasan = document.getElementById('cekWargaRingkasan');
  const cekWargaTunggakanGrid = document.getElementById('cekWargaTunggakanGrid');
  const cekWargaTableBody = document.getElementById('cekWargaTableBody');
  const cekWargaLainLain = document.getElementById('cekWargaLainLain');

  const judulTunggakanLaporan = document.getElementById('judulTunggakanLaporan');
  const ringkasanTunggakanLaporan = document.getElementById('ringkasanTunggakanLaporan');
  const cariTunggakanLaporan = document.getElementById('cariTunggakanLaporan');
  const filterHanyaTunggakanLaporan = document.getElementById('filterHanyaTunggakanLaporan');
  const lapTunggakanBody = document.getElementById('lapTunggakanBody');

  const urlParams = new URLSearchParams(window.location.search);
  let activeKodeRumah = (urlParams.get('rumah') || '').trim();
  if (activeKodeRumah) {
    kodeRumahInput.value = activeKodeRumah;
  }

  if (localStorage.getItem('auth_logged_in') === 'true') {
    backNavLink.href = '../index.html';
    backNavLink.textContent = 'Kembali ke Dashboard';
  } else {
    backNavLink.href = '../LOGIN/login.html';
    backNavLink.textContent = 'Kembali ke Login';
  }

  function loadAllData() {
    return {
      dataKas: JSON.parse(localStorage.getItem('data_kas')) || [],
      dataPengeluaranKas: JSON.parse(localStorage.getItem('data_pengeluaran')) || [],
      dataSampah: JSON.parse(localStorage.getItem('data_sampah') || localStorage.getItem('data_kematian') || '[]'),
      dataPengeluaranSampah: JSON.parse(localStorage.getItem('data_pengeluaran_sampah')) || [],
      dataAgustusan: JSON.parse(localStorage.getItem('data_agustusan')) || [],
      dataPengeluaranAgustusan: JSON.parse(localStorage.getItem('data_pengeluaran_agustusan')) || [],
      dataWarga: JSON.parse(localStorage.getItem('data_warga')) || []
    };
  }

  function setSignedEl(el, val, bold = false) {
    if (!el) return;
    const prefix = val < 0 ? '-' : '';
    const text = `${prefix}${formatRupiah(Math.abs(val))}`;
    el.innerHTML = bold ? `<strong>${text}</strong>` : text;
    el.className = val >= 0 ? 'text-success' : 'text-danger';
  }

  function collectAllYears(d) {
    return [
      ...d.dataKas.map((i) => ({ tahun: getKasYear(i) })),
      ...d.dataPengeluaranKas.map((i) => ({ tahun: getPengeluaranYear(i) })),
      ...d.dataSampah.map((i) => ({ tahun: getBulanTahunFromDate(i.tanggal).tahun })),
      ...d.dataPengeluaranSampah.map((i) => ({ tahun: getPengeluaranYear(i) })),
      ...d.dataAgustusan.map((i) => ({
        tahun: getBulanTahunFromDate(i.tanggal || (i.tahun ? `${i.tahun}-08-17` : '')).tahun
      })),
      ...d.dataPengeluaranAgustusan.map((i) => ({ tahun: getPengeluaranYear(i) }))
    ];
  }

  function refreshYears(preferred) {
    const d = loadAllData();
    populateYearFilter(filterTahun, collectAllYears(d), (i) => i.tahun, preferred);
  }

  function resolveWargaByHouseCode(d, kodeRumah) {
    const kodeLower = kodeRumah.trim().toLowerCase();
    if (!kodeLower) return null;

    const matchMaster = d.dataWarga.find(
      (w) => String(w.noRumah || '').trim().toLowerCase() === kodeLower
    );

    if (matchMaster) {
      const uniqueList = getUniqueBillableWarga(d.dataWarga);
      const ownerKey = getOwnerOrHouseKey(matchMaster);
      const uniqueMatch = uniqueList.find((u) => u.key === ownerKey);
      if (uniqueMatch) {
        return {
          ...uniqueMatch,
          statusHunian: matchMaster.status || 'Tetap'
        };
      }
      return {
        noRumah: matchMaster.noRumah,
        houses: [matchMaster.noRumah],
        nama: matchMaster.nama,
        statusHunian: matchMaster.status || 'Tetap'
      };
    }

    const fallbackItem = [...d.dataKas, ...d.dataSampah, ...d.dataAgustusan].find(
      (i) => String(i.noRumah || '').trim().toLowerCase() === kodeLower
    );
    if (fallbackItem) {
      return {
        noRumah: fallbackItem.noRumah,
        houses: [fallbackItem.noRumah],
        nama: fallbackItem.nama || '-',
        statusHunian: 'Terdaftar di Iuran'
      };
    }

    return null;
  }

  function renderStatusCell(record, bulan, tahunTarget, isEnrolled = true) {
    if (record && record.status !== 'Belum') {
      const tglText = record.tanggal
        ? `<div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 2px;">${formatTanggalId(record.tanggal)}</div>`
        : '';
      return `<span class="badge badge-lunas">Lunas</span>${tglText}`;
    }
    if (!isEnrolled) {
      return `<span class="badge badge-nonaktif">Tidak Ikut</span>`;
    }
    if ((record && record.status === 'Belum') || isMonthEnded(tahunTarget, bulan)) {
      return `<span class="badge badge-belum">Belum</span>`;
    }
    return `<span style="color: var(--text-muted); font-size: 0.82rem;">Belum Jatuh Tempo</span>`;
  }

  function renderCekWarga(d, tahunDipilih) {
    if (!activeKodeRumah) {
      hasilCekWargaBox.style.display = 'none';
      cekWargaError.style.display = 'none';
      resetCekWargaBtn.style.display = 'none';
      return;
    }

    const targetWarga = resolveWargaByHouseCode(d, activeKodeRumah);
    if (!targetWarga) {
      hasilCekWargaBox.style.display = 'none';
      resetCekWargaBtn.style.display = 'inline-block';
      cekWargaError.textContent = `Kode akses / Nomor Rumah "${activeKodeRumah}" tidak ditemukan pada data warga maupun iuran.`;
      cekWargaError.style.display = 'block';
      return;
    }

    cekWargaError.style.display = 'none';
    hasilCekWargaBox.style.display = 'block';
    resetCekWargaBtn.style.display = 'inline-block';

    const tahunTarget = tahunDipilih === 'Semua' ? String(tahunSekarang) : tahunDipilih;
    cekWargaIdentitas.textContent = `Rumah ${targetWarga.noRumah} — ${targetWarga.nama} (${targetWarga.statusHunian}) | Tahun ${tahunTarget}`;

    cekWargaTableBody.innerHTML = '';
    let kasLunasCount = 0;
    let sampahLunasCount = 0;
    let agustusanLunasCount = 0;
    let kasBelumCount = 0;
    let sampahBelumCount = 0;
    let agustusanBelumCount = 0;

    const enrolledList = targetWarga.statusHunian === 'Kosong'
      ? []
      : (targetWarga.iuranList || getWargaActiveIuran(targetWarga));
    const ikutKas = enrolledList.includes('kas');
    const ikutSampah = enrolledList.includes('sampah');
    const ikutAgustusan = enrolledList.includes('agustusan');

    daftarBulan.forEach((bulan) => {
      const kasRec = d.dataKas.find(
        (i) => isSameOwnerOrHouse(i, targetWarga)
          && (i.jenis || 'kas') === 'kas'
          && (i.bulan || bulanSekarang) === bulan
          && getKasYear(i) === tahunTarget
      );
      const sampahRec = d.dataSampah.find((i) => {
        const p = getBulanTahunFromDate(i.tanggal);
        return isSameOwnerOrHouse(i, targetWarga) && p.bulan === bulan && p.tahun === tahunTarget;
      });
      const agustusanRec = d.dataAgustusan.find((i) => {
        const tgl = i.tanggal || (i.tahun ? `${i.tahun}-08-17` : '');
        const p = getBulanTahunFromDate(tgl);
        return isSameOwnerOrHouse(i, targetWarga) && p.bulan === bulan && p.tahun === tahunTarget;
      });

      if (kasRec && kasRec.status !== 'Belum') kasLunasCount += 1;
      else if (ikutKas && ((kasRec && kasRec.status === 'Belum') || isMonthEnded(tahunTarget, bulan))) kasBelumCount += 1;

      if (sampahRec && sampahRec.status !== 'Belum') sampahLunasCount += 1;
      else if (ikutSampah && ((sampahRec && sampahRec.status === 'Belum') || isMonthEnded(tahunTarget, bulan))) sampahBelumCount += 1;

      if (agustusanRec && agustusanRec.status !== 'Belum') agustusanLunasCount += 1;
      else if (ikutAgustusan && ((agustusanRec && agustusanRec.status === 'Belum') || isMonthEnded(tahunTarget, bulan))) agustusanBelumCount += 1;

      cekWargaTableBody.innerHTML += `
        <tr>
          <td><strong>${bulan}</strong></td>
          <td>${renderStatusCell(kasRec, bulan, tahunTarget, ikutKas)}</td>
          <td>${renderStatusCell(sampahRec, bulan, tahunTarget, ikutSampah)}</td>
          <td>${renderStatusCell(agustusanRec, bulan, tahunTarget, ikutAgustusan)}</td>
        </tr>
      `;
    });

    const kasSummary = ikutKas ? `${kasLunasCount} Lunas / ${kasBelumCount} Belum` : 'Tidak Ikut';
    const sampahSummary = ikutSampah ? `${sampahLunasCount} Lunas / ${sampahBelumCount} Belum` : 'Tidak Ikut';
    const agustusanSummary = ikutAgustusan ? `${agustusanLunasCount} Lunas / ${agustusanBelumCount} Belum` : 'Tidak Ikut';

    cekWargaRingkasan.textContent =
      `Kas: ${kasSummary} | Sampah: ${sampahSummary} | Agustusan: ${agustusanSummary}`;

    const arrearStats = computeWargaArrears(targetWarga, d, tahunTarget);
    const buildMiniCard = (title, info) => {
      if (!info.enrolled) {
        return `<div class="arrear-mini-card"><div class="arrear-mini-title">${title}</div><div class="arrear-mini-value" style="color: var(--text-muted);">Tidak Ikut</div></div>`;
      }
      if (info.count === 0) {
        return `<div class="arrear-mini-card"><div class="arrear-mini-title">${title}</div><div class="arrear-mini-value text-success">Lunas (Rp 0)</div></div>`;
      }
      return `<div class="arrear-mini-card has-debt"><div class="arrear-mini-title">${title} (${info.count} bln)</div><div class="arrear-mini-value">${formatRupiah(info.amount)}</div><div class="arrear-months">${escapeHtml(info.months.join(', '))}</div></div>`;
    };

    cekWargaTunggakanGrid.innerHTML = `
      ${buildMiniCard('Tunggakan Kas', arrearStats.kas)}
      ${buildMiniCard('Tunggakan Sampah', arrearStats.sampah)}
      ${buildMiniCard('Tunggakan Agustusan', arrearStats.agustusan)}
      <div class="arrear-mini-card total-debt">
        <div class="arrear-mini-title">Total Tunggakan (${tahunTarget})</div>
        <div class="arrear-mini-value">${arrearStats.totalTunggakan > 0 ? formatRupiah(arrearStats.totalTunggakan) : 'Lunas (Rp 0)'}</div>
      </div>
    `;

    const lainLainItems = d.dataKas.filter(
      (i) => isSameOwnerOrHouse(i, targetWarga)
        && i.jenis === 'lain_lain'
        && getKasYear(i) === tahunTarget
    );
    if (lainLainItems.length > 0) {
      const listText = lainLainItems
        .map((i) => `${escapeHtml(i.keterangan || 'Tambahan')} (${formatRupiah(i.nominal)} - ${escapeHtml(i.status || 'Lunas')})`)
        .join(', ');
      cekWargaLainLain.innerHTML = `<strong>Iuran Lain-lain (${tahunTarget}):</strong> ${listText}`;
      cekWargaLainLain.style.display = 'block';
    } else {
      cekWargaLainLain.style.display = 'none';
    }
  }

  function renderLaporan() {
    const d = loadAllData();
    const tahunDipilih = filterTahun.value || String(tahunSekarang);
    const matchTahun = (tahunStr) => tahunDipilih === 'Semua' || String(tahunStr) === tahunDipilih;

    // 1. Filter Kas
    const kasLunas = d.dataKas.filter((i) => i.status !== 'Belum' && matchTahun(getKasYear(i)));
    const kasKeluar = d.dataPengeluaranKas.filter((i) => matchTahun(getPengeluaranYear(i)));
    const sumKas = kasLunas.reduce((acc, i) => acc + getKasNominal(i), 0);
    const sumKeluarKas = kasKeluar.reduce((acc, i) => acc + Number(i.nominal || 0), 0);

    // 2. Filter Sampah
    const sampahLunas = d.dataSampah.filter(
      (i) => i.status !== 'Belum' && matchTahun(getBulanTahunFromDate(i.tanggal).tahun)
    );
    const sampahKeluar = d.dataPengeluaranSampah.filter((i) => matchTahun(getPengeluaranYear(i)));
    const sumSampah = sampahLunas.reduce((acc, i) => acc + getSampahNominal(i), 0);
    const sumKeluarSampah = sampahKeluar.reduce((acc, i) => acc + Number(i.nominal || 0), 0);

    // 3. Filter Kematian & Agustusan
    const agustusanLunas = d.dataAgustusan.filter((i) => {
      const tgl = i.tanggal || (i.tahun ? `${i.tahun}-08-17` : '');
      return i.status !== 'Belum' && matchTahun(getBulanTahunFromDate(tgl).tahun);
    });
    const agustusanKeluar = d.dataPengeluaranAgustusan.filter((i) => matchTahun(getPengeluaranYear(i)));
    const sumAgustusan = agustusanLunas.reduce((acc, i) => acc + getAgustusanNominal(i), 0);
    const sumKeluarAgustusan = agustusanKeluar.reduce((acc, i) => acc + Number(i.nominal || 0), 0);

    // Update KPI Cards
    document.getElementById('lapTotalKas').textContent = formatRupiah(sumKas);
    document.getElementById('lapDetailKas').textContent = `${kasLunas.length} Transaksi Lunas`;
    document.getElementById('lapPengeluaranKas').textContent = formatRupiah(sumKeluarKas);
    document.getElementById('lapDetailPengeluaran').textContent = `${kasKeluar.length} Transaksi Keluar`;
    document.getElementById('lapTotalSampah').textContent = formatRupiah(sumSampah);
    document.getElementById('lapDetailSampah').textContent = `${sampahLunas.length} Lunas | Keluar: ${formatRupiah(sumKeluarSampah)}`;
    document.getElementById('lapTotalAgustusan').textContent = formatRupiah(sumAgustusan);
    document.getElementById('lapDetailAgustusan').textContent = `${agustusanLunas.length} Lunas | Keluar: ${formatRupiah(sumKeluarAgustusan)}`;

    // Saldo Anggaran
    const saldoKas = sumKas - sumKeluarKas;
    const saldoSampah = sumSampah - sumKeluarSampah;
    const saldoAgustusan = sumAgustusan - sumKeluarAgustusan;
    const saldoGabungan = saldoKas + saldoSampah + saldoAgustusan;

    setSignedEl(document.getElementById('lapSaldoKasTotal'), saldoKas);
    setSignedEl(document.getElementById('lapSaldoSampahTotal'), saldoSampah);
    setSignedEl(document.getElementById('lapSaldoAgustusanTotal'), saldoAgustusan);
    setSignedEl(document.getElementById('lapTotalSaldoGabungan'), saldoGabungan, true);

    // Info Card & Print Meta
    const labelTahun = tahunDipilih === 'Semua' ? 'Semua Tahun' : tahunDipilih;
    const activeWarga = getUniqueBillableWarga(d.dataWarga);
    const activeWargaKasCount = getUniqueBillableWarga(d.dataWarga, 'kas').length;
    const activeWargaSampahCount = getUniqueBillableWarga(d.dataWarga, 'sampah').length;
    const activeWargaAgustusanCount = getUniqueBillableWarga(d.dataWarga, 'agustusan').length;
    const tglCetak = formatTanggalId(getTodayIsoDate());

    document.getElementById('lapTahunInfo').textContent = labelTahun;
    document.getElementById('lapWargaInfo').textContent = `${activeWarga.length} Warga`;
    document.getElementById('lapTransaksiInfo').textContent = `${kasLunas.length + sampahLunas.length + agustusanLunas.length} Data`;
    document.getElementById('lapTanggalCetak').textContent = tglCetak;
    printMetaEl.textContent = `Periode: ${labelTahun} | Dicetak pada: ${tglCetak}`;

    // Rekap Bulanan (Kas, Sampah, Agustusan)
    document.getElementById('judulRekapLaporan').textContent = `Rekap Pemasukan & Pengeluaran Per Bulan (${labelTahun})`;
    const rekapBody = document.getElementById('lapRekapBulananBody');
    rekapBody.innerHTML = '';

    daftarBulan.forEach((bulan) => {
      const kasBulanAll = d.dataKas.filter((i) => (i.bulan || bulanSekarang) === bulan && matchTahun(getKasYear(i)));
      const kasWajibLunasSet = new Set(
        kasBulanAll
          .filter((i) => i.status !== 'Belum' && (i.jenis || 'kas') === 'kas')
          .map((i) => getOwnerOrHouseKey(i))
          .filter(Boolean)
      );
      const kasRumahSet = new Set(kasBulanAll.map((i) => getOwnerOrHouseKey(i)).filter(Boolean));
      const totalWargaKas = activeWarga.length > 0 ? activeWargaKasCount : kasRumahSet.size;

      const sampahBulanAll = d.dataSampah.filter(
        (i) => getBulanTahunFromDate(i.tanggal).bulan === bulan && matchTahun(getBulanTahunFromDate(i.tanggal).tahun)
      );
      const sampahLunasSet = new Set(
        sampahBulanAll
          .filter((i) => i.status !== 'Belum')
          .map((i) => getOwnerOrHouseKey(i))
          .filter(Boolean)
      );
      const sampahRumahSet = new Set(sampahBulanAll.map((i) => getOwnerOrHouseKey(i)).filter(Boolean));
      const totalWargaSampah = activeWarga.length > 0 ? activeWargaSampahCount : sampahRumahSet.size;

      const agustusanBulanAll = d.dataAgustusan.filter((i) => {
        const tgl = i.tanggal || (i.tahun ? `${i.tahun}-08-17` : '');
        const p = getBulanTahunFromDate(tgl);
        return p.bulan === bulan && matchTahun(p.tahun);
      });
      const agustusanLunasSet = new Set(
        agustusanBulanAll
          .filter((i) => i.status !== 'Belum')
          .map((i) => getOwnerOrHouseKey(i))
          .filter(Boolean)
      );
      const agustusanRumahSet = new Set(agustusanBulanAll.map((i) => getOwnerOrHouseKey(i)).filter(Boolean));
      const totalWargaAgustusan = activeWarga.length > 0 ? activeWargaAgustusanCount : agustusanRumahSet.size;

      const masukKasBulan = kasLunas
        .filter((i) => (i.bulan || bulanSekarang) === bulan)
        .reduce((acc, i) => acc + getKasNominal(i), 0);
      const masukSampahBulan = sampahLunas
        .filter((i) => getBulanTahunFromDate(i.tanggal).bulan === bulan)
        .reduce((acc, i) => acc + getSampahNominal(i), 0);
      const masukAgustusanBulan = agustusanLunas
        .filter((i) => {
          const tgl = i.tanggal || (i.tahun ? `${i.tahun}-08-17` : '');
          return getBulanTahunFromDate(tgl).bulan === bulan;
        })
        .reduce((acc, i) => acc + getAgustusanNominal(i), 0);

      const keluarKasBulan = kasKeluar
        .filter((i) => getBulanTahunFromDate(i.tanggal).bulan === bulan)
        .reduce((acc, i) => acc + Number(i.nominal || 0), 0);
      const keluarSampahBulan = sampahKeluar
        .filter((i) => getBulanTahunFromDate(i.tanggal).bulan === bulan)
        .reduce((acc, i) => acc + Number(i.nominal || 0), 0);
      const keluarAgustusanBulan = agustusanKeluar
        .filter((i) => getBulanTahunFromDate(i.tanggal).bulan === bulan)
        .reduce((acc, i) => acc + Number(i.nominal || 0), 0);

      const totalMasuk = masukKasBulan + masukSampahBulan + masukAgustusanBulan;
      const totalKeluar = keluarKasBulan + keluarSampahBulan + keluarAgustusanBulan;
      const saldoBulan = totalMasuk - totalKeluar;
      const saldoClass = saldoBulan >= 0 ? 'text-success' : 'text-danger';
      const saldoPrefix = saldoBulan < 0 ? '-' : '';

      rekapBody.innerHTML += `
        <tr>
          <td>${bulan}</td>
          <td>${kasWajibLunasSet.size} / ${totalWargaKas} Warga</td>
          <td>${sampahLunasSet.size} / ${totalWargaSampah} Warga</td>
          <td>${agustusanLunasSet.size} / ${totalWargaAgustusan} Warga</td>
          <td class="text-success">${formatRupiah(totalMasuk)}</td>
          <td class="text-danger">${formatRupiah(totalKeluar)}</td>
          <td class="${saldoClass}">${saldoPrefix}${formatRupiah(Math.abs(saldoBulan))}</td>
        </tr>
      `;
    });

    // Rincian Pengeluaran
    document.getElementById('judulRincianPengeluaran').textContent = `Rincian Pengeluaran Dana Perumahan (${labelTahun})`;
    const pengBody = document.getElementById('lapPengeluaranBody');
    pengBody.innerHTML = '';

    const semuaPengeluaran = [
      ...kasKeluar.map((i) => ({ ...i, sumber: 'Kas' })),
      ...sampahKeluar.map((i) => ({ ...i, sumber: 'Sampah' })),
      ...agustusanKeluar.map((i) => ({ ...i, sumber: 'Kematian & Agustusan' }))
    ].sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));

    if (semuaPengeluaran.length === 0) {
      pengBody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align: center; color: var(--text-muted); padding: 20px;">
            Belum ada data pengeluaran pada periode ini.
          </td>
        </tr>
      `;
    } else {
      semuaPengeluaran.forEach((item) => {
        pengBody.innerHTML += `
          <tr>
            <td><span class="badge badge-kontrak">${escapeHtml(item.sumber)}</span></td>
            <td>${formatTanggalId(item.tanggal)}</td>
            <td>${escapeHtml(item.kategori)}</td>
            <td>${escapeHtml(item.keterangan)}</td>
            <td>${formatRupiah(item.nominal)}</td>
          </tr>
        `;
      });
    }

    renderTunggakanLaporan(d, tahunDipilih);
    renderCekWarga(d, tahunDipilih);
  }

  function renderTunggakanLaporan(d, tahunDipilih) {
    const tahunTarget = tahunDipilih === 'Semua' ? String(tahunSekarang) : tahunDipilih;
    const kataKunci = (cariTunggakanLaporan ? cariTunggakanLaporan.value : '').trim().toLowerCase();
    const hanyaMenunggak = filterHanyaTunggakanLaporan ? filterHanyaTunggakanLaporan.checked : false;

    judulTunggakanLaporan.textContent = `Tunggakan Iuran Per Individu (Tahun ${tahunTarget})`;

    const allArrears = computeAllIndividualArrears(d, tahunTarget);
    const totalNominalSemua = allArrears.reduce((acc, row) => acc + row.totalTunggakan, 0);
    const wargaMenunggakCount = allArrears.filter((row) => row.totalTunggakan > 0).length;

    ringkasanTunggakanLaporan.textContent = `Total Tunggakan: ${formatRupiah(totalNominalSemua)} (${wargaMenunggakCount} Warga Menunggak)`;

    const tersaring = allArrears.filter((row) => {
      const cocokCari = !kataKunci
        || (row.noRumah || '').toLowerCase().includes(kataKunci)
        || (row.nama || '').toLowerCase().includes(kataKunci);
      const cocokFilter = !hanyaMenunggak || row.totalTunggakan > 0;
      return cocokCari && cocokFilter;
    });

    lapTunggakanBody.innerHTML = '';

    if (tersaring.length === 0) {
      lapTunggakanBody.innerHTML = `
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

      lapTunggakanBody.innerHTML += `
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

  cekWargaForm.addEventListener('submit', (e) => {
    e.preventDefault();
    activeKodeRumah = kodeRumahInput.value.trim();
    const d = loadAllData();
    const tahunDipilih = filterTahun.value || String(tahunSekarang);
    renderTunggakanLaporan(d, tahunDipilih);
    renderCekWarga(d, tahunDipilih);
  }

  function renderTunggakanLaporan(d, tahunDipilih) {
    const tahunTarget = tahunDipilih === 'Semua' ? String(tahunSekarang) : tahunDipilih;
    const kataKunci = (cariTunggakanLaporan ? cariTunggakanLaporan.value : '').trim().toLowerCase();
    const hanyaMenunggak = filterHanyaTunggakanLaporan ? filterHanyaTunggakanLaporan.checked : false;

    judulTunggakanLaporan.textContent = `Tunggakan Iuran Per Individu (Tahun ${tahunTarget})`;

    const allArrears = computeAllIndividualArrears(d, tahunTarget);
    const totalNominalSemua = allArrears.reduce((acc, row) => acc + row.totalTunggakan, 0);
    const wargaMenunggakCount = allArrears.filter((row) => row.totalTunggakan > 0).length;

    ringkasanTunggakanLaporan.textContent = `Total Tunggakan: ${formatRupiah(totalNominalSemua)} (${wargaMenunggakCount} Warga Menunggak)`;

    const tersaring = allArrears.filter((row) => {
      const cocokCari = !kataKunci
        || (row.noRumah || '').toLowerCase().includes(kataKunci)
        || (row.nama || '').toLowerCase().includes(kataKunci);
      const cocokFilter = !hanyaMenunggak || row.totalTunggakan > 0;
      return cocokCari && cocokFilter;
    });

    lapTunggakanBody.innerHTML = '';

    if (tersaring.length === 0) {
      lapTunggakanBody.innerHTML = `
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

      lapTunggakanBody.innerHTML += `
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
  });

  resetCekWargaBtn.addEventListener('click', () => {
    activeKodeRumah = '';
    kodeRumahInput.value = '';
    renderCekWarga(loadAllData(), filterTahun.value || String(tahunSekarang));
  });

  filterTahun.addEventListener('change', renderLaporan);
  if (cariTunggakanLaporan) {
    cariTunggakanLaporan.addEventListener('input', () => {
      renderTunggakanLaporan(loadAllData(), filterTahun.value || String(tahunSekarang));
    });
  }
  if (filterHanyaTunggakanLaporan) {
    filterHanyaTunggakanLaporan.addEventListener('change', () => {
      renderTunggakanLaporan(loadAllData(), filterTahun.value || String(tahunSekarang));
    });
  }

  autoMarkLatestEndedMonth();
  refreshYears(String(tahunSekarang));
  renderLaporan();
  window.addEventListener('db:synced', () => {
    autoMarkLatestEndedMonth();
    refreshYears(filterTahun.value);
    renderLaporan();
  });
});
