import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Info,
  Layers,
  Loader2,
  Table2,
} from 'lucide-react';
import {
  buildAssetInputTemplateColumns,
  exportAssetInputTemplateToExcel,
} from '../services/excelService';
import { DatabaseState } from '../types/inventory';

interface ExportTemplateViewProps {
  db: DatabaseState;
  onExportSuccess?: (message: string) => void;
}

export const ExportTemplateView: React.FC<ExportTemplateViewProps> = ({
  db,
  onExportSuccess,
}) => {
  const sortedCategories = useMemo(
    () =>
      [...db.ASSET_CATEGORIES].sort(
        (a, b) => Number(a.SORT_ORDER || 999) - Number(b.SORT_ORDER || 999)
      ),
    [db.ASSET_CATEGORIES]
  );

  const [exportMode, setExportMode] = useState<'single' | 'all'>('single');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    sortedCategories[0]?.CATEGORY_ID || ''
  );
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string>('');
  const [includeExampleRow, setIncludeExampleRow] = useState<boolean>(true);
  const [includeGuideSheet, setIncludeGuideSheet] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [lastDownloadedInfo, setLastDownloadedInfo] = useState<{
    fileName: string;
    sheetCount: number;
    columnCount: number;
    dropdownCount: number;
  } | null>(null);

  const activeCategory = useMemo(
    () =>
      sortedCategories.find((c) => c.CATEGORY_ID === selectedCategoryId) ??
      sortedCategories[0],
    [sortedCategories, selectedCategoryId]
  );

  const subcategoriesForCategory = useMemo(() => {
    if (!activeCategory) return [];
    return db.ASSET_SUBCATEGORIES.filter(
      (s) => s.CATEGORY_ID === activeCategory.CATEGORY_ID
    ).sort((a, b) => Number(a.SORT_ORDER || 999) - Number(b.SORT_ORDER || 999));
  }, [db.ASSET_SUBCATEGORIES, activeCategory]);

  const activeSubcategory = useMemo(
    () =>
      subcategoriesForCategory.find((s) => s.SUBCATEGORY_ID === selectedSubcategoryId) ??
      subcategoriesForCategory[0],
    [subcategoriesForCategory, selectedSubcategoryId]
  );

  const previewColumns = useMemo(() => {
    if (!activeCategory) return [];
    return buildAssetInputTemplateColumns(db, activeCategory, activeSubcategory);
  }, [db, activeCategory, activeSubcategory]);

  const baseFieldCount = 16; // 15 base fields (Bagian 01-03) + 1 audit field (Bagian 05)
  const specFieldCount = Math.max(0, previewColumns.length - baseFieldCount);
  const dropdownColCount = useMemo(
    () =>
      previewColumns.filter((c) => c.dropdownOptions && c.dropdownOptions.length > 0)
        .length,
    [previewColumns]
  );

  const handleCategoryChange = (nextCategoryId: string) => {
    setSelectedCategoryId(nextCategoryId);
    const firstSub = db.ASSET_SUBCATEGORIES.find(
      (s) => s.CATEGORY_ID === nextCategoryId
    );
    setSelectedSubcategoryId(firstSub?.SUBCATEGORY_ID || '');
  };

  const handleExport = async () => {
    if (!activeCategory || isExporting) return;
    setIsExporting(true);
    setExportError(null);
    try {
      const result = await exportAssetInputTemplateToExcel(db, {
        mode: exportMode,
        categoryId: activeCategory.CATEGORY_ID,
        subcategoryId: activeSubcategory?.SUBCATEGORY_ID,
        includeExampleRow,
        includeGuideSheet,
      });
      setLastDownloadedInfo(result);
      if (onExportSuccess) {
        onExportSuccess(
          `Template Excel berhasil diunduh: ${result.fileName} (${result.dropdownCount} kolom mengambil pilihan langsung dari sheet REFERENSI_MASTER).`
        );
      }
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'Gagal membuat berkas template Excel. Silakan coba lagi.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* Header & Controls Card */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="h-9 w-9 rounded-md bg-[#0F294A] text-white flex items-center justify-center shrink-0">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[#0F294A]">
                Export Template Excel — Penambahan Aset Inventaris Baru
              </h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Menghasilkan berkas <span className="font-mono">.xlsx</span> siap isi sesuai formulir{' '}
                <span className="font-medium text-slate-800">Penambahan Aset Inventaris Baru</span>, lengkap dengan{' '}
                <span className="font-medium text-[#1D4ED8]">pilihan dropdown otomatis dari Master Data</span> per kolom (Kategori, Subkategori, Lokasi, Departemen, PIC, Kondisi, Status &amp; opsi spesifikasi) serta lebar kolom rapi.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExport}
            disabled={!activeCategory || isExporting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>
              {isExporting
                ? 'Menyiapkan Template Excel...'
                : exportMode === 'all'
                  ? `Unduh Template Semua ${sortedCategories.length} Kategori (.xlsx)`
                  : 'Unduh Template Excel (.xlsx)'}
            </span>
          </button>
        </div>

        {/* Mode Selector */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setExportMode('single')}
            className={`text-left rounded-md border p-3.5 transition-colors cursor-pointer ${
              exportMode === 'single'
                ? 'border-[#0F294A] bg-slate-50 ring-1 ring-[#0F294A]/20'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900">
                1 Kategori Terpilih (1 Sheet Input)
              </span>
              <span className="font-mono text-[11px] text-[#0F294A]">Direkomendasikan</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Cocok untuk pendataan per jenis aset (misal khusus Kendaraan, Perangkat IT, atau APAR) dengan dropdown subkategori &amp; master data aktif.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setExportMode('all')}
            className={`text-left rounded-md border p-3.5 transition-colors cursor-pointer ${
              exportMode === 'all'
                ? 'border-[#0F294A] bg-slate-50 ring-1 ring-[#0F294A]/20'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900">
                Semua {sortedCategories.length} Kategori (Multi-Sheet)
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                {sortedCategories.length} tab template
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Mengunduh 1 berkas Excel berisi seluruh {sortedCategories.length} kategori aset, masing-masing memiliki dropdown subkategori &amp; master data sendiri.
            </p>
          </button>
        </div>

        {/* Category & Options Configuration */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1">
              {exportMode === 'single'
                ? 'Pilih Kategori Aset untuk Template *'
                : 'Pratinjau Kolom Kategori'}
            </label>
            <select
              value={activeCategory?.CATEGORY_ID || ''}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            >
              {sortedCategories.map((cat) => (
                <option key={cat.CATEGORY_ID} value={cat.CATEGORY_ID}>
                  {String(cat.SORT_ORDER || '').padStart(2, '0')}. {cat.CATEGORY_CODE} — {cat.CATEGORY_NAME}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1">
              Subkategori Contoh Pengisian (Opsional)
            </label>
            <select
              value={activeSubcategory?.SUBCATEGORY_ID || ''}
              onChange={(e) => setSelectedSubcategoryId(e.target.value)}
              disabled={subcategoriesForCategory.length === 0}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            >
              {subcategoriesForCategory.map((sub) => (
                <option key={sub.SUBCATEGORY_ID} value={sub.SUBCATEGORY_ID}>
                  {sub.SUBCATEGORY_CODE} · {sub.SUBCATEGORY_NAME}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Export Checkboxes */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeExampleRow}
              onChange={(e) => setIncludeExampleRow(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#0F294A] focus:ring-[#1D4ED8]"
            />
            <span>Sertakan 1 baris contoh pengisian (Baris 3)</span>
          </label>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeGuideSheet}
              onChange={(e) => setIncludeGuideSheet(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#0F294A] focus:ring-[#1D4ED8]"
            />
            <span>Sertakan tab Petunjuk Pengisian (tab REFERENSI_MASTER selalu otomatis disertakan)</span>
          </label>
        </div>

        {exportError && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {exportError}
          </div>
        )}

        {lastDownloadedInfo && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 flex items-start gap-2.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="font-semibold">Berkas template berhasil dibuat dan diunduh</div>
              <div className="text-emerald-800 mt-0.5 break-all">
                <span className="font-mono">{lastDownloadedInfo.fileName}</span> ·{' '}
                {lastDownloadedInfo.sheetCount} sheet · {lastDownloadedInfo.columnCount} kolom ({lastDownloadedInfo.dropdownCount} kolom dilengkapi dropdown Master Data aktif untuk baris 3 s.d. 500).
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4">
          <div className="text-[11px] font-medium text-slate-500">Total Kolom Template</div>
          <div className="text-xl font-semibold text-[#0F294A] font-mono tabular-nums mt-1">
            {previewColumns.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {baseFieldCount} kolom umum &amp; audit + {specFieldCount} spesifikasi
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4">
          <div className="text-[11px] font-medium text-slate-500">Dropdown Master Data</div>
          <div className="text-xl font-semibold text-[#1D4ED8] font-mono tabular-nums mt-1">
            {dropdownColCount} Kolom
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Aktif otomatis di Excel (Baris 3–500)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4">
          <div className="text-[11px] font-medium text-slate-500">Kategori Dipratinjau</div>
          <div className="text-sm font-semibold text-slate-900 mt-1.5 truncate" title={activeCategory?.CATEGORY_NAME}>
            {activeCategory?.CATEGORY_NAME || '-'}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">
            {activeCategory?.SPEC_SHEET_NAME || '-'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4">
          <div className="text-[11px] font-medium text-slate-500">Tampilan &amp; Lebar Kolom</div>
          <div className="text-sm font-semibold text-slate-900 mt-1.5">
            Filter + Freeze + Auto-Fit
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Header terkunci &amp; lebar otomatis rapi
          </div>
        </div>
      </div>

      {/* Live Preview of Columns Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden min-w-0 max-w-full">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
          <div className="flex items-center gap-2 min-w-0">
            <Table2 className="h-4 w-4 text-[#0F294A] shrink-0" />
            <h3 className="text-sm font-semibold text-[#0F294A] truncate">
              Pratinjau Struktur Kolom &amp; Dropdown Excel · {activeCategory?.CATEGORY_CODE} ({previewColumns.length} Kolom)
            </h3>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <Layers className="h-3.5 w-3.5 text-slate-400" />
            <span>Urutan identik dengan Form Penambahan Aset Baru</span>
          </div>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-2.5 px-3 w-12 text-center">No</th>
                <th className="py-2.5 px-3">Label Kolom (Baris 1)</th>
                <th className="py-2.5 px-3">Kode Field (Baris 2)</th>
                <th className="py-2.5 px-3">Pilihan Dropdown Excel</th>
                <th className="py-2.5 px-3">Bagian Formulir</th>
                <th className="py-2.5 px-3">Contoh Isi (Baris 3)</th>
                <th className="py-2.5 px-3 text-right w-20">Lebar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {previewColumns.map((col, idx) => {
                const hasDropdown = Boolean(col.dropdownOptions && col.dropdownOptions.length > 0);
                return (
                  <tr key={`${col.key}-${idx}`} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 text-center font-mono text-slate-400 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="py-2 px-3 font-medium text-slate-900 whitespace-nowrap">
                      {col.label}
                    </td>
                    <td
                      className={`py-2 px-3 font-mono text-[11px] whitespace-nowrap ${
                        hasDropdown ? 'text-[#1D4ED8] font-medium' : 'text-slate-600'
                      }`}
                    >
                      {col.key}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {hasDropdown ? (
                        <div className="space-y-0.5">
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8]"
                            title={col.dropdownOptions?.slice(0, 12).join(', ')}
                          >
                            <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                            <span>{col.dropdownSourceLabel}</span>
                          </span>
                          {col.dropdownRefRangePreview && (
                            <div className="font-mono text-[10px] text-slate-500 pl-4">
                              {col.dropdownRefRangePreview}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Input teks / angka</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                      {col.section}
                    </td>
                    <td className="py-2 px-3 text-slate-700 max-w-[260px] truncate" title={col.exampleValue || '-'}>
                      {col.exampleValue || <span className="text-slate-400">(opsional)</span>}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                      {col.width} ch
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 bg-slate-50/60 flex items-start gap-2 text-[11px] text-slate-600">
          <Info className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0 mt-0.5" />
          <span>
            Setiap kolom bertanda dropdown (kode field biru) pada sheet template terhubung langsung ke kolom masing-masing di sheet{' '}
            <span className="font-mono font-medium text-slate-800">REFERENSI_MASTER</span> sesuai kategori yang dipilih, sehingga daftar pilihan selalu terlihat jelas dan mudah digunakan saat pengisian di Excel.
          </span>
        </div>
      </div>
    </div>
  );
};
