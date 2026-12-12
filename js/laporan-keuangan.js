document.addEventListener('DOMContentLoaded', () => {
  const filterTahun = document.getElementById('filterTahunLaporan');
  const backNavLink = document.getElementById('backNavLink');
  const printMetaEl = document.getElementById('printMeta');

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
    const years = [
      ...d.dataKas.map((i) => ({ tahun: getKasYear(i) })),
      ...d.dataPengeluaranKas.map((i) => ({ tahun: getPengeluaranYear(i) })),
      ...d.dataSampah.map((i) => ({ tahun: getBulanTahunFromDate(i.tanggal).tahun })),
      ...d.dataPengeluaranSampah.map((i) => ({ tahun: getPengeluaranYear(i) })),
      ...d.dataAgustusan.map((i) => ({
        tahun: getBulanTahunFromDate(i.tanggal || (i.tahun ? `${i.tahun}-08-17` : '')).tahun
      })),
      ...d.dataPengeluaranAgustusan.map((i) => ({ tahun: getPengeluaranYear(i) }))
    ];
    return years;
  }

  function refreshYears(preferred) {
    const d = loadAllData();
    populateYearFilter(filterTahun, collectAllYears(d), (i) => i.tahun, preferred);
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
    document.getElementById('lapDetailSampah').textContent = `Pengeluaran: ${formatRupiah(sumKeluarSampah)}`;
    document.getElementById('lapTotalAgustusan').textContent = formatRupiah(sumAgustusan);
    document.getElementById('lapDetailAgustusan').textContent = `Pengeluaran: ${formatRupiah(sumKeluarAgustusan)}`;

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
    const tglCetak = formatTanggalId(getTodayIsoDate());

    document.getElementById('lapTahunInfo').textContent = labelTahun;
    document.getElementById('lapWargaInfo').textContent = `${activeWarga.length} Warga`;
    document.getElementById('lapTransaksiInfo').textContent = `${kasLunas.length + sampahLunas.length + agustusanLunas.length} Data`;
    document.getElementById('lapTanggalCetak').textContent = tglCetak;
    printMetaEl.textContent = `Periode: ${labelTahun} | Dicetak pada: ${tglCetak}`;

    // Rekap Bulanan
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
      const kasRumahSet = new Set(
        kasBulanAll.map((i) => getOwnerOrHouseKey(i)).filter(Boolean)
      );
      const totalWarga = activeWarga.length > 0 ? activeWarga.length : kasRumahSet.size;
      const wargaLunas = kasWajibLunasSet.size;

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
          <td>${wargaLunas} / ${totalWarga} Warga</td>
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
  }

  filterTahun.addEventListener('change', renderLaporan);

  refreshYears(String(tahunSekarang));
  renderLaporan();
  window.addEventListener('db:synced', () => {
    refreshYears(filterTahun.value);
    renderLaporan();
  });
});
