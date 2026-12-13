// Google Apps Script untuk Database Google Sheets - Dashboard Kas Perumahan
// Akun target: netaksata@gmail.com
// Cara pakai:
// 1. Buat Google Spreadsheet baru di Google Drive (mis. "Database Kas Perumahan").
// 2. Buka menu Extensions (Ekstensi) -> Apps Script.
// 3. Hapus kode bawaan, tempel seluruh kode ini, lalu Save.
// 4. Klik Deploy -> New deployment -> Type: Web app.
//    - Execute as: Me (netaksata@gmail.com)
//    - Who has access: Anyone
// 5. Salin Web App URL lalu tempel ke file js/config.js pada APPS_SCRIPT_URL.

const TABLE_SCHEMAS = {
  data_warga: {
    sheetName: 'warga',
    columns: ['noRumah', 'nama', 'noHp', 'status']
  },
  data_kas: {
    sheetName: 'kas',
    columns: ['noRumah', 'nama', 'bulan', 'tahun', 'tanggal', 'nominal', 'status', 'jenis', 'keterangan']
  },
  data_pengeluaran: {
    sheetName: 'pengeluaran_kas',
    columns: ['tanggal', 'kategori', 'keterangan', 'nominal']
  },
  data_sampah: {
    sheetName: 'sampah',
    columns: ['noRumah', 'nama', 'nominal', 'tanggal', 'status']
  },
  data_pengeluaran_sampah: {
    sheetName: 'pengeluaran_sampah',
    columns: ['tanggal', 'kategori', 'keterangan', 'nominal']
  },
  data_agustusan: {
    sheetName: 'agustusan',
    columns: ['noRumah', 'nama', 'nominal', 'tanggal', 'status']
  },
  data_pengeluaran_agustusan: {
    sheetName: 'pengeluaran_agustusan',
    columns: ['tanggal', 'kategori', 'keterangan', 'nominal']
  }
};

const NUMERIC_COLUMNS = {
  nominal: true
};

function getOrCreateSheet(ss, tableKey) {
  const schema = TABLE_SCHEMAS[tableKey];
  if (!schema) throw new Error('Tabel tidak dikenal: ' + tableKey);

  let sheet = ss.getSheetByName(schema.sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(schema.sheetName);
  }

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, schema.columns.length).setValues([schema.columns]);
    sheet.getRange(1, 1, 1, schema.columns.length).setFontWeight('bold');
  }
  return sheet;
}

const HOUSE_SORTED_TABLES = {
  data_warga: true,
  data_kas: true,
  data_sampah: true,
  data_agustusan: true
};

function compareNoRumah(a, b) {
  return String(a || '').trim().localeCompare(String(b || '').trim(), 'id', {
    numeric: true,
    sensitivity: 'base'
  });
}

function sortRowsForTable(tableKey, rows) {
  if (!Array.isArray(rows) || !HOUSE_SORTED_TABLES[tableKey]) {
    return rows || [];
  }
  return rows.slice().sort(function (a, b) {
    var cmp = compareNoRumah(a && a.noRumah, b && b.noRumah);
    if (cmp !== 0) return cmp;
    return String((a && a.tanggal) || '').localeCompare(String((b && b.tanggal) || ''));
  });
}

function readTable(ss, tableKey) {
  const schema = TABLE_SCHEMAS[tableKey];
  const sheet = getOrCreateSheet(ss, tableKey);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  const values = sheet.getRange(2, 1, lastRow - 1, schema.columns.length).getDisplayValues();
  const parsed = values
    .filter((row) => row.some((cell) => String(cell).trim() !== ''))
    .map((row) => {
      const obj = {};
      schema.columns.forEach((col, idx) => {
        const raw = row[idx];
        obj[col] = NUMERIC_COLUMNS[col] ? Number(raw || 0) : String(raw || '');
      });
      return obj;
    });
  return sortRowsForTable(tableKey, parsed);
}

function writeTable(ss, tableKey, rows) {
  const schema = TABLE_SCHEMAS[tableKey];
  const sheet = getOrCreateSheet(ss, tableKey);
  const sortedRows = sortRowsForTable(tableKey, rows);

  sheet.clearContents();
  sheet.getRange(1, 1, 1, schema.columns.length).setValues([schema.columns]);
  sheet.getRange(1, 1, 1, schema.columns.length).setFontWeight('bold');

  if (!Array.isArray(sortedRows) || sortedRows.length === 0) {
    return;
  }

  const matrix = sortedRows.map((item) =>
    schema.columns.map((col) => {
      const val = item && item[col] !== undefined && item[col] !== null ? item[col] : '';
      return NUMERIC_COLUMNS[col] ? Number(val || 0) : String(val);
    })
  );

  const range = sheet.getRange(2, 1, matrix.length, schema.columns.length);
  schema.columns.forEach((col, idx) => {
    if (!NUMERIC_COLUMNS[col]) {
      sheet.getRange(2, idx + 1, matrix.length, 1).setNumberFormat('@');
    }
  });
  range.setValues(matrix);
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const action = (e && e.parameter && e.parameter.action) || 'getAll';

    if (action === 'get' && e.parameter.table) {
      const tableKey = e.parameter.table;
      return jsonResponse({ ok: true, table: tableKey, rows: readTable(ss, tableKey) });
    }

    const data = {};
    Object.keys(TABLE_SCHEMAS).forEach((tableKey) => {
      data[tableKey] = readTable(ss, tableKey);
    });

    return jsonResponse({ ok: true, data: data });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const bodyText = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const payload = JSON.parse(bodyText);

    if (payload.action === 'saveTable') {
      writeTable(ss, payload.table, payload.rows || []);
      return jsonResponse({ ok: true, table: payload.table, count: (payload.rows || []).length });
    }

    if (payload.action === 'saveAll' && payload.data) {
      Object.keys(payload.data).forEach((tableKey) => {
        if (TABLE_SCHEMAS[tableKey]) {
          writeTable(ss, tableKey, payload.data[tableKey] || []);
        }
      });
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ ok: false, error: 'Action tidak valid' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}
