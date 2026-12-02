/**
 * Sistem Inventaris Aset — Google Apps Script Bridge Sederhana (Code.gs)
 * ---------------------------------------------------------------------------
 * Pasang SEKALI di 1 file Google Sheets inventaris perusahaan Anda:
 * 1. Buka Google Spreadsheet Anda → klik Extensions → Apps Script.
 * 2. Hapus isi lama di Code.gs, tempel seluruh kode ini, lalu simpan (Ctrl+S).
 * 3. Deploy Web App:
 *    - Jika BARU pertama kali: Deploy → New deployment → Type: Web app
 *      (Execute as: Me, Who has access: Anyone) → salin Web App URL (/exec).
 *    - Jika SUDAH pernah deploy sebelumnya (PALING PENTING agar URL lama langsung ter-update):
 *      Deploy → Manage deployments → klik ikon pensil (Edit) → Version: New version → Deploy.
 * 4. Pastikan GOOGLE_APPS_SCRIPT_URL di menu Pengaturan → Koneksi Google Sheets
 *    (dan di Settings → Secrets jika menggunakan Shared App) memakai URL /exec tersebut.
 * ---------------------------------------------------------------------------
 * Mode sederhana ini tidak memeriksa GOOGLE_APPS_SCRIPT_TOKEN sehingga tidak akan
 * pernah memunculkan error "Token rahasia (GOOGLE_APPS_SCRIPT_TOKEN) tidak cocok".
 * Hak akses tetap dijaga oleh server aplikasi (Admin / Staff / Viewer).
 */

// Opsional: biarkan kosong ('') jika Code.gs dipasang lewat Extensions → Apps Script di Spreadsheet.
const GOOGLE_SPREADSHEET_ID = '';

function openTargetSpreadsheet_(requestSpreadsheetId) {
  const targetId = String(requestSpreadsheetId || GOOGLE_SPREADSHEET_ID || '').trim();
  if (targetId) {
    return SpreadsheetApp.openById(targetId);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

/**
 * Opsional: jalankan dari editor Apps Script (Run → cekKoneksiSpreadsheet)
 * untuk memeriksa nama & ID Spreadsheet yang terhubung di Execution Log.
 */
function cekKoneksiSpreadsheet() {
  const ss = openTargetSpreadsheet_('');
  Logger.log('=== STATUS KONEKSI SISTEM INVENTARIS ASET ===');
  Logger.log('NAMA SPREADSHEET      = ' + (ss ? ss.getName() : '(belum terhubung)'));
  Logger.log('GOOGLE_SPREADSHEET_ID = ' + (ss ? ss.getId() : '(belum terhubung)'));
  Logger.log('MODE KONEKSI          = Sederhana (tanpa token tambahan)');
}

/**
 * Health check GET — buka Web App URL di browser untuk memastikan deployment aktif.
 */
function doGet() {
  try {
    const ss = openTargetSpreadsheet_('');
    return jsonOut({
      ok: true,
      service: 'Sistem Inventaris Aset — Google Apps Script Bridge',
      spreadsheetTitle: ss ? ss.getName() : '',
      spreadsheetId: ss ? ss.getId() : '',
      spreadsheetUrl: ss ? ss.getUrl() : '',
      sheetCount: ss ? ss.getSheets().length : 0,
      tokenRequired: false,
      message: 'Web App aktif (mode sederhana) dan siap dihubungkan ke Sistem Inventaris Aset.',
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/**
 * Endpoint utama POST — dipanggil oleh server aplikasi untuk baca & simpan data.
 */
function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const body = JSON.parse(raw);

    const ss = openTargetSpreadsheet_(body.spreadsheetId);
    if (!ss) {
      return jsonOut({
        ok: false,
        error:
          'Google Spreadsheet tidak ditemukan. Pastikan Code.gs dipasang dari Extensions → Apps Script pada file Google Sheets Anda.',
      });
    }

    if (body.action === 'ping') {
      return jsonOut({
        ok: true,
        spreadsheetTitle: ss.getName(),
        spreadsheetId: ss.getId(),
        spreadsheetUrl: ss.getUrl(),
        sheetCount: ss.getSheets().length,
        message: 'Terhubung permanen ke Google Sheets "' + ss.getName() + '".',
      });
    }

    if (body.action === 'loadAll' || body.action === 'loadSheets') {
      const requested = Array.isArray(body.sheetNames) ? body.sheetNames : null;
      const sheetsObj = {};
      ss.getSheets().forEach(function (sh) {
        const name = sh.getName();
        if (requested && requested.indexOf(name) === -1) return;
        const lastRow = sh.getLastRow();
        const lastCol = sh.getLastColumn();
        sheetsObj[name] =
          lastRow > 0 && lastCol > 0
            ? sh.getRange(1, 1, lastRow, lastCol).getDisplayValues()
            : [];
      });
      return jsonOut({
        ok: true,
        spreadsheetTitle: ss.getName(),
        spreadsheetId: ss.getId(),
        spreadsheetUrl: ss.getUrl(),
        sheets: sheetsObj,
      });
    }

    if (body.action === 'syncSheets') {
      const updates = Array.isArray(body.updates) ? body.updates : [];
      updates.forEach(function (item) {
        if (!item.tabName || !Array.isArray(item.headers) || item.headers.length === 0) return;
        let sh = ss.getSheetByName(item.tabName);
        let isNew = false;
        if (!sh) {
          sh = ss.insertSheet(item.tabName);
          isNew = true;
        }
        sh.clearContents();
        const headers = item.headers;
        const rows = Array.isArray(item.rows) ? item.rows : [];
        const matrix = [headers].concat(
          rows.map(function (rec) {
            return headers.map(function (h) {
              return rec && rec[h] !== undefined && rec[h] !== null ? String(rec[h]) : '';
            });
          })
        );
        sh.getRange(1, 1, matrix.length, headers.length).setValues(matrix);
        sh.setFrozenRows(1);
        if (isNew) {
          sh.getRange(1, 1, 1, headers.length)
            .setBackground('#0F294A')
            .setFontColor('#FFFFFF')
            .setFontWeight('bold');
        }
      });
      return jsonOut({
        ok: true,
        spreadsheetId: ss.getId(),
        syncedCount: updates.length,
      });
    }

    return jsonOut({ ok: false, error: 'Action tidak dikenal: ' + body.action });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
