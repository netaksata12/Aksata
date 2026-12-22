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

    const isDarkTheme = document.documentElement.getAttribute('data-theme') === 'dark';
    const primaryAmber = isDarkTheme ? '#fbbf24' : '#f59e0b';
    const secondaryTeal = isDarkTheme ? '#38bdf8' : '#0d9488';
    const gridColor = isDarkTheme ? 'rgba(255, 255, 255, 0.07)' : 'rgba(15, 23, 42, 0.06)';
    const tickColor = isDarkTheme ? '#94a3b8' : '#64748b';
    const pointBg = isDarkTheme ? '#111827' : '#ffffff';

    if (typeof Chart === 'undefined') return;

    if (arusChartInstance && kasChartInstance) {
      arusChartInstance.data.datasets[0].data = pemasukanKasPerBulan;
      arusChartInstance.data.datasets[0].borderColor = primaryAmber;
      arusChartInstance.data.datasets[0].pointBackgroundColor = pointBg;
      arusChartInstance.data.datasets[0].pointBorderColor = primaryAmber;
      arusChartInstance.data.datasets[1].data = pengeluaranKasPerBulan;
      arusChartInstance.data.datasets[1].borderColor = secondaryTeal;
      arusChartInstance.data.datasets[1].pointBackgroundColor = pointBg;
      arusChartInstance.data.datasets[1].pointBorderColor = secondaryTeal;
      arusChartInstance.options.plugins.legend.labels.color = tickColor;
      arusChartInstance.options.scales.x.ticks.color = tickColor;
      arusChartInstance.options.scales.y.ticks.color = tickColor;
      arusChartInstance.options.scales.y.grid.color = gridColor;
      arusChartInstance.update('none');

      kasChartInstance.data.datasets[0].data = jumlahLunasPerBulan;
      kasChartInstance.data.datasets[0].borderColor = primaryAmber;
      kasChartInstance.data.datasets[0].pointBackgroundColor = primaryAmber;
      kasChartInstance.options.scales.x.ticks.color = tickColor;
      kasChartInstance.options.scales.y.ticks.color = tickColor;
      kasChartInstance.options.scales.y.grid.color = gridColor;
      kasChartInstance.update('none');
      return;
    }

    const arusCtx = document.getElementById('arusKasChart').getContext('2d');
    const goldGradSoft = arusCtx.createLinearGradient(0, 0, 0, 220);
    goldGradSoft.addColorStop(0, 'rgba(245, 158, 11, 0.34)');
    goldGradSoft.addColorStop(1, 'rgba(245, 158, 11, 0.0)');

    const tealGradSoft = arusCtx.createLinearGradient(0, 0, 0, 220);
    tealGradSoft.addColorStop(0, 'rgba(13, 148, 136, 0.22)');
    tealGradSoft.addColorStop(1, 'rgba(13, 148, 136, 0.0)');

    arusChartInstance = new Chart(arusCtx, {
      type: 'line',
      data: {
        labels: labelSingkat,
        datasets: [
          {
            label: 'Pemasukan Kas (Rp)',
            data: pemasukanKasPerBulan,
            borderColor: primaryAmber,
            backgroundColor: goldGradSoft,
            borderWidth: 2.5,
            tension: 0.42,
            fill: true,
            pointRadius: 3.5,
            pointHoverRadius: 5,
            pointBackgroundColor: pointBg,
            pointBorderColor: primaryAmber
          },
          {
            label: 'Pengeluaran Kas (Rp)',
            data: pengeluaranKasPerBulan,
            borderColor: secondaryTeal,
            backgroundColor: tealGradSoft,
            borderWidth: 2.2,
            tension: 0.42,
            fill: true,
            pointRadius: 3.5,
            pointHoverRadius: 5,
            pointBackgroundColor: pointBg,
            pointBorderColor: secondaryTeal
          }
        ]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { position: 'top', labels: { boxWidth: 12, usePointStyle: true, color: tickColor } }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: tickColor } },
          y: { beginAtZero: true, grid: { color: gridColor }, ticks: { color: tickColor } }
        }
      }
    });

    const kasCtx = document.getElementById('kasChart').getContext('2d');
    const goldAreaGrad = kasCtx.createLinearGradient(0, 0, 0, 220);
    goldAreaGrad.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
    goldAreaGrad.addColorStop(1, 'rgba(245, 158, 11, 0.03)');

    kasChartInstance = new Chart(kasCtx, {
      type: 'line',
      data: {
        labels: labelSingkat,
        datasets: [{
          label: 'Rumah Lunas Kas',
          data: jumlahLunasPerBulan,
          borderColor: primaryAmber,
          backgroundColor: goldAreaGrad,
          borderWidth: 2.4,
          tension: 0.44,
          fill: true,
          pointRadius: 3,
          pointHoverRadius: 5,
          pointBackgroundColor: primaryAmber
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: tickColor } },
          y: { beginAtZero: true, ticks: { stepSize: 1, color: tickColor }, grid: { color: gridColor } }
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
  window.addEventListener('theme:changed', renderDashboard);
});
