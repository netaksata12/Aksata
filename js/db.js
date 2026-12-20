(function () {
  const TABLES = [
    'data_warga',
    'data_kas',
    'data_pengeluaran',
    'data_sampah',
    'data_pengeluaran_sampah',
    'data_agustusan',
    'data_pengeluaran_agustusan'
  ];

  const HOUSE_SORTED_TABLES = [
    'data_warga',
    'data_kas',
    'data_sampah',
    'data_agustusan'
  ];

  let currentStatus = { state: 'offline', text: 'DB: Lokal' };

  function compareHouseNumber(a, b) {
    return String(a || '').trim().localeCompare(String(b || '').trim(), 'id', {
      numeric: true,
      sensitivity: 'base'
    });
  }

  function sortTableRows(tableKey, rows) {
    if (!Array.isArray(rows) || !HOUSE_SORTED_TABLES.includes(tableKey)) {
      return rows;
    }
    return rows.slice().sort((a, b) => {
      const cmp = compareHouseNumber(a && a.noRumah, b && b.noRumah);
      if (cmp !== 0) return cmp;
      return String((a && a.tanggal) || '').localeCompare(String((b && b.tanggal) || ''));
    });
  }

  function isConfigured() {
    return typeof APPS_SCRIPT_URL === 'string' && APPS_SCRIPT_URL.trim().startsWith('https://');
  }

  function updateBadgeUI() {
    const badge = document.getElementById('dbSyncBadge');
    if (!badge) return;
    badge.textContent = currentStatus.text;
    badge.className = `db-sync-badge ${currentStatus.state}`;
  }

  function setStatus(state, text) {
    currentStatus = { state, text };
    updateBadgeUI();
  }

  async function syncAll() {
    if (!isConfigured()) {
      setStatus('offline', 'DB: Lokal (Sheets belum diatur)');
      return false;
    }

    setStatus('syncing', 'Sinkronisasi Sheets...');
    try {
      const separator = APPS_SCRIPT_URL.includes('?') ? '&' : '?';
      const res = await fetch(`${APPS_SCRIPT_URL.trim()}${separator}action=getAll&t=${Date.now()}`);
      const json = await res.json();

      if (!json || !json.ok || !json.data) {
        throw new Error((json && json.error) || 'Respons tidak valid');
      }

      TABLES.forEach((key) => {
        if (Array.isArray(json.data[key])) {
          const sortedRows = sortTableRows(key, json.data[key]);
          json.data[key] = sortedRows;
          localStorage.setItem(key, JSON.stringify(sortedRows));
        }
      });

      if (typeof resetAutoMarkCache === 'function') {
        resetAutoMarkCache();
      }
      setStatus('synced', 'DB: Google Sheets Aktif');
      window.dispatchEvent(new CustomEvent('db:synced', { detail: json.data }));
      return true;
    } catch (err) {
      console.error('Gagal sinkronisasi Google Sheets:', err);
      setStatus('error', 'DB: Mode Lokal (Gagal Sinkron)');
      return false;
    }
  }

  async function saveTable(tableKey, rows) {
    const sortedRows = sortTableRows(tableKey, rows);
    if (Array.isArray(rows) && sortedRows !== rows) {
      rows.splice(0, rows.length, ...sortedRows);
    }
    localStorage.setItem(tableKey, JSON.stringify(sortedRows));

    if (!isConfigured()) {
      setStatus('offline', 'DB: Lokal (Sheets belum diatur)');
      return { ok: true, localOnly: true };
    }

    setStatus('syncing', 'Menyimpan ke Sheets...');
    try {
      const res = await fetch(APPS_SCRIPT_URL.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'saveTable',
          table: tableKey,
          rows: sortedRows
        })
      });
      const json = await res.json();
      if (!json || !json.ok) {
        throw new Error((json && json.error) || 'Gagal menyimpan');
      }
      setStatus('synced', 'Tersimpan di Google Sheets');
      return { ok: true };
    } catch (err) {
      console.error('Gagal menyimpan ke Google Sheets:', err);
      setStatus('error', 'Tersimpan Lokal (Gagal ke Sheets)');
      return { ok: false, error: err.message };
    }
  }

  window.AppDB = {
    TABLES,
    isConfigured,
    syncAll,
    saveTable,
    refreshBadge: updateBadgeUI
  };

  document.addEventListener('DOMContentLoaded', () => {
    updateBadgeUI();
    syncAll();
  });
})();
