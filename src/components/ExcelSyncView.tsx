import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import { ALL_SHEET_NAMES_ORDERED, getExcelSafeTabName } from '../data/sheetSchemas';
import {
  ExcelImportPreview,
  exportDatabaseToExcel,
  parseExcelForImport,
} from '../services/excelService';
import { DatabaseState, UserRole } from '../types/inventory';

interface ExcelSyncViewProps {
  db: DatabaseState;
  role: UserRole;
  onCommitImport: (preview: ExcelImportPreview) => void;
  onOpenExportTemplate?: () => void;
}

export const ExcelSyncView: React.FC<ExcelSyncViewProps> = ({
  db,
  role,
  onCommitImport,
  onOpenExportTemplate,
}) => {
  const [preview, setPreview] = useState<ExcelImportPreview | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);

  const isAdmin = role === 'ADMIN';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    setParsing(true);
    try {
      const result = await parseExcelForImport(file, db);
      setPreview(result);
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'Gagal membaca berkas Excel. Pastikan format .xlsx valid.'
      );
      setPreview(null);
    } finally {
      setParsing(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Export Section */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="h-5 w-5 text-[#0F294A] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Export Workbook Excel (41 Sheet Standar PDF)
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Menghasilkan berkas <span className="font-mono">.xlsx</span> lengkap berisi seluruh 41 sheet (termasuk <span className="font-mono">PETUNJUK</span>, <span className="font-mono">FIELD_DICTIONARY</span>, 25 kategori, 297 subkategori, dan alias 31-karakter <span className="font-mono">ASSET_WH_HANDLING</span>).
              </p>
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => exportDatabaseToExcel(db, false)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] transition-colors"
            >
              <Download className="h-4 w-4" />
              <span>Export Seluruh Data Aktif ({db.ASSETS.length} Aset · 41 Sheet)</span>
            </button>

            <button
              type="button"
              onClick={() => exportDatabaseToExcel(db, true)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Unduh Template Kosong (Header + 25 Kategori + 297 Subkategori)</span>
            </button>

            {onOpenExportTemplate && (
              <button
                type="button"
                onClick={onOpenExportTemplate}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-[#1D4ED8] bg-blue-50/70 border border-blue-200 rounded-md hover:bg-blue-50 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Buka Menu Export Template Penambahan Aset Baru (Kolom Rapi)</span>
              </button>
            )}
          </div>
        </div>

        {/* Import Section */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex items-start gap-3">
            <Upload className="h-5 w-5 text-[#0F294A] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Import Excel 41 Sheet ke Google Sheets
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Unggah berkas <span className="font-mono">.xlsx</span> sesuai template untuk divalidasi secara otomatis sebelum disinkronkan ke Google Sheets perusahaan.
              </p>
            </div>
          </div>

          {!isAdmin ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
              Fitur impor massal ke Google Sheets hanya tersedia untuk peran <span className="font-semibold text-slate-900">ADMIN</span>.
            </div>
          ) : (
            <div className="space-y-3 border-t border-slate-100 pt-4">
              <label className="flex flex-col items-center justify-center gap-2 border border-dashed border-slate-300 rounded-md p-6 cursor-pointer hover:bg-slate-50 transition-colors text-xs text-slate-600">
                <Upload className="h-6 w-6 text-[#0F294A]" />
                <span className="font-medium text-slate-800">
                  {parsing ? 'Membaca dan memvalidasi berkas Excel...' : 'Pilih berkas Excel (.xlsx) untuk pratinjau impor'}
                </span>
                <span className="text-[11px] text-slate-500">
                  Validasi otomatis: kode unik, INDIVIDUAL Qty=1, kecocokan kategori-subkategori, &amp; relasi
                </span>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  disabled={parsing}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {parseError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                  {parseError}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Import Validation Preview */}
      {preview && isAdmin && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Pratinjau Hasil Validasi: {preview.fileName}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {preview.matchedSheets.length} sheet dikenali · {preview.parsedUpdates.length} sheet siap disinkronkan ·{' '}
                {preview.warnings.length} catatan validasi
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Batalkan
              </button>
              <button
                type="button"
                disabled={preview.parsedUpdates.length === 0}
                onClick={() => {
                  onCommitImport(preview);
                  setPreview(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Sinkronkan {preview.parsedUpdates.length} Sheet ke Google Sheets</span>
              </button>
            </div>
          </div>

          {preview.warnings.length > 0 && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-4 space-y-1.5 text-xs text-amber-900">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Catatan Validasi Skema ({preview.warnings.length})</span>
              </div>
              <ul className="list-disc pl-5 space-y-1 max-h-40 overflow-y-auto">
                {preview.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
            {preview.matchedSheets.map((s) => (
              <div
                key={s.tabName}
                className="border border-slate-200 rounded px-3 py-2 flex items-center justify-between gap-2"
              >
                <span className="font-mono text-[11px] text-slate-700 truncate" title={s.logicalName}>
                  {s.tabName}
                </span>
                <span className="font-mono font-semibold text-[#0F294A] tabular-nums">
                  {s.rowCount}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 41-Sheet Structure Reference */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">
          Daftar 41 Sheet Terpetakan dalam Database
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 text-xs">
          {ALL_SHEET_NAMES_ORDERED.map((name, idx) => (
            <div
              key={name}
              className="flex items-center gap-2 border border-slate-100 bg-slate-50/70 rounded px-2.5 py-1.5"
            >
              <span className="font-mono text-[11px] text-slate-400 tabular-nums w-5">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span className="font-mono text-[11px] text-slate-800 truncate" title={name}>
                {getExcelSafeTabName(name)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
