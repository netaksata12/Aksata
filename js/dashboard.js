document.addEventListener('DOMContentLoaded', () => {
  let arusChartInstance = null;
  let kasChartInstance = null;

  function renderDashboard() {
    const dataKas = JSON.parse(localStorage.getItem('data_kas')) || [];
    const dataPengeluaranKas = JSON.parse(localStorage.getItem('data_pengeluaran')) || [];
    const dataSampah = JSON.parse(localStorage.getItem('data_sampah') || localStorage.getItem('data_kematian') || '[]');
    const dataPengeluaranSampah = JSON.parse(localStorage.getItem('data_pengeluaran_sampah')) || [];
    const dataAgustusan = JSON.parse(localStorage.getItem('data_agustusan')) || [];
    const dataPengeluaranAgustusan = JSON.parse(localStorage.getItem('data_pengeluaran_agustusan')) || [];
    const dataWarga = JSON.parse(localStorage.getItem('data_warga')) || [];

    const tahunIni = String(new Date().getFullYear());
    const formatRp = (val) => {
      const num = Number(val || 0);
      if (typeof formatRupiah === 'function') {
        return `${num < 0 ? '-' : ''}${formatRupiah(Math.abs(num))}`;
      }
      return `${num < 0 ? '-' : ''}Rp ${Math.abs(num).toLocaleString('id-ID')}`;
    };

    // KPI 1: Total Kas (Lunas)
    const allLunasKas = dataKas.filter((item) => item.status === 'Lunas');
    const sumKas = allLunasKas.reduce((acc, item) => acc + Number(item.nominal ?? 5000), 0);
    document.getElementById('totalKas').textContent = formatRp(sumKas);
    document.getElementById('detailTotalKas').textContent = `${allLunasKas.length} Transaksi`;

    // KPI 2: Pengeluaran Kas Tahun Ini
    const sumPengeluaranKasTahunIni = dataPengeluaranKas
      .filter((item) => item.tanggal && item.tanggal.startsWith(`${tahunIni}-`))
      .reduce((acc, item) => acc + Number(item.nominal || 0), 0);
    document.getElementById('totalPengeluaranKas').textContent = formatRp(sumPengeluaranKasTahunIni);

    // KPI 3: Total Iuran Sampah
    const validSampah = dataSampah.filter((item) => item.status !== 'Belum');
    const sumSampah = validSampah.reduce((acc, item) => acc + Number(item.nominal ?? 25000), 0);
    document.getElementById('totalSampah').textContent = formatRp(sumSampah);

    // KPI 4: Total Iuran Agustusan
    const validAgustusan = dataAgustusan.filter((item) => item.status !== 'Belum');
    const sumAgustusan = validAgustusan.reduce((acc, item) => acc + Number(item.nominal ?? 10000), 0);
    document.getElementById('totalAgustusan').textContent = formatRp(sumAgustusan);

    // Saldo Anggaran Keseluruhan
    const totalKeluarKas = dataPengeluaranKas.reduce((acc, item) => acc + Number(item.nominal || 0), 0);
    const totalKeluarSampah = dataPengeluaranSampah.reduce((acc, item) => acc + Number(item.nominal || 0), 0);
    const totalKeluarAgustusan = dataPengeluaranAgustusan.reduce((acc, item) => acc + Number(item.nominal || 0), 0);

    const saldoKas = sumKas - totalKeluarKas;
    const saldoSampah = sumSampah - totalKeluarSampah;
    const saldoAgustusan = sumAgustusan - totalKeluarAgustusan;
    const saldoGabungan = saldoKas + saldoSampah + saldoAgustusan;

    const setSignedCell = (id, val) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = formatRp(val);
      el.className = val >= 0 ? 'text-success' : 'text-danger';
    };

    setSignedCell('saldoKasTotal', saldoKas);
    setSignedCell('saldoSampahTotal', saldoSampah);
    setSignedCell('saldoAgustusanTotal', saldoAgustusan);
    const totalSaldoEl = document.getElementById('totalSaldoSemua');
    if (totalSaldoEl) {
      totalSaldoEl.innerHTML = `<strong>${formatRp(saldoGabungan)}</strong>`;
      totalSaldoEl.className = saldoGabungan >= 0 ? 'text-success' : 'text-danger';
    }

    // Info Card
    document.getElementById('tahunAktifInfo').textContent = tahunIni;
    document.getElementById('totalTransaksiInfo').textContent = `${allLunasKas.length + validSampah.length + validAgustusan.length} Data`;
    const totalWargaInfoEl = document.getElementById('totalWargaInfo');
    if (totalWargaInfoEl) {
      const uniquePemilik = typeof getUniqueBillableWarga === 'function'
        ? getUniqueBillableWarga(dataWarga).length
        : dataWarga.length;
      totalWargaInfoEl.textContent = uniquePemilik !== dataWarga.length
        ? `${uniquePemilik} Pemilik (${dataWarga.length} Rumah)`
        : `${uniquePemilik} Warga`;
    }

    // Data Bulanan Tahun Ini untuk Charts (Single Pass)
    const bulanList = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    const bulanIdxMap = Object.create(null);
    bulanList.forEach((b, idx) => { bulanIdxMap[b] = idx; });
    const labelSingkat = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

    const pemasukanKasPerBulan = new Array(12).fill(0);
    const pengeluaranKasPerBulan = new Array(12).fill(0);
    const lunasSetPerBulan = Array.from({ length: 12 }, () => new Set());
    const lunasCountFallbackPerBulan = new Array(12).fill(0);

    for (let i = 0; i < allLunasKas.length; i += 1) {
      const item = allLunasKas[i];
      if (String(item.tahun || tahunIni) !== tahunIni) continue;
      const idx = bulanIdxMap[item.bulan];
      if (idx === undefined) continue;
      pemasukanKasPerBulan[idx] += Number(item.nominal ?? 5000);
      if ((item.jenis || 'kas') === 'kas') {
        if (typeof getOwnerOrHouseKey === 'function') {
          const k = getOwnerOrHouseKey(item);
          if (k) lunasSetPerBulan[idx].add(k);
        } else {
          lunasCountFallbackPerBulan[idx] += 1;
        }
      }
    }

    const tahunPrefix = `${tahunIni}-`;
    for (let i = 0; i < dataPengeluaranKas.length; i += 1) {
      const item = dataPengeluaranKas[i];
      if (!item.tanggal || !item.tanggal.startsWith(tahunPrefix)) continue;
      const monthIdx = Number(item.tanggal.slice(5, 7)) - 1;
      if (monthIdx >= 0 && monthIdx < 12) {
        pengeluaranKasPerBulan[monthIdx] += Number(item.nominal || 0);
      }
    }

    const jumlahLunasPerBulan = typeof getOwnerOrHouseKey === 'function'
      ? lunasSetPerBulan.map((s) => s.size)
      : lunasCountFallbackPerBulan;

    if (arusChartInstance && kasChartInstance) {
      arusChartInstance.data.datasets[0].data = pemasukanKasPerBulan;
      arusChartInstance.data.datasets[1].data = pengeluaranKasPerBulan;
      arusChartInstance.update('none');

      kasChartInstance.data.datasets[0].data = jumlahLunasPerBulan;
      kasChartInstance.update('none');
      return;
    }

    const arusCtx = document.getElementById('arusKasChart').getContext('2d');
    const goldGradSoft = arusCtx.createLinearGradient(0, 0, 0, 220);
    goldGradSoft.addColorStop(0, 'rgba(212, 175, 55, 0.28)');
    goldGradSoft.addColorStop(1, 'rgba(212, 175, 55, 0.0)');

    const blackGradSoft = arusCtx.createLinearGradient(0, 0, 0, 220);
    blackGradSoft.addColorStop(0, 'rgba(17, 17, 20, 0.14)');
    blackGradSoft.addColorStop(1, 'rgba(17, 17, 20, 0.0)');

    arusChartInstance = new Chart(arusCtx, {
      type: 'line',
      data: {
        labels: labelSingkat,
        datasets: [
          {
            label: 'Pemasukan Kas (Rp)',
            data: pemasukanKasPerBulan,
            borderColor: '#d4af37',
            backgroundColor: goldGradSoft,
            borderWidth: 2.5,
            tension: 0.4,
            fill: true,
            pointRadius: 3,
            pointBackgroundColor: '#ffffff',
            pointBorderColor: '#d4af37'
          },
          {
            label: 'Pengeluaran Kas (Rp)',
            data: pengeluaranKasPerBulan,
            borderColor: '#111114',
            backgroundColor: blackGradSoft,
            borderWidth: 2,
            tension: 0.4,
            fill: true,
            pointRadius: 3,
            pointBackgroundColor: '#ffffff',
            pointBorderColor: '#111114'
          }
        ]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { position: 'top', labels: { boxWidth: 12, usePointStyle: true } }
        },
        scales: {
          x: { grid: { display: false } },
          y: { beginAtZero: true, grid: { color: '#f1f1f4' } }
        }
      }
    });

    const kasCtx = document.getElementById('kasChart').getContext('2d');
    const goldAreaGrad = kasCtx.createLinearGradient(0, 0, 0, 220);
    goldAreaGrad.addColorStop(0, 'rgba(234, 179, 8, 0.92)');
    goldAreaGrad.addColorStop(1, 'rgba(212, 175, 55, 0.25)');

    kasChartInstance = new Chart(kasCtx, {
      type: 'line',
      data: {
        labels: labelSingkat,
        datasets: [{
          label: 'Rumah Lunas Kas',
          data: jumlahLunasPerBulan,
          borderColor: '#b0881e',
          backgroundColor: goldAreaGrad,
          borderWidth: 2,
          tension: 0.42,
          fill: true,
          pointRadius: 2.5,
          pointBackgroundColor: '#111114'
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: { grid: { display: false } },
          y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: '#f1f1f4' } }
        }
      }
    });
  }

  if (typeof autoMarkLatestEndedMonth === 'function') {
    autoMarkLatestEndedMonth();
  }
  renderDashboard();
  window.addEventListener('db:synced', () => {
    if (typeof autoMarkLatestEndedMonth === 'function') {
      autoMarkLatestEndedMonth();
    }
    renderDashboard();
  });
});
