import React, { useMemo, useState } from 'react';
import {
  Edit3,
  Eye,
  Filter,
  Plus,
  Printer,
  RotateCcw,
  Search,
} from 'lucide-react';
import { AssetRecord, DatabaseState, UserRole } from '../types/inventory';
import { formatIDR, isTruthyString } from '../utils/formatters';

interface AssetCatalogViewProps {
  db: DatabaseState;
  role: UserRole;
  initialCategoryFilter?: string;
  initialLocationFilter?: string;
  onClearExternalFilters?: () => void;
  onCreateAsset: () => void;
  onEditAsset: (asset: AssetRecord) => void;
  onSelectAsset: (assetId: string) => void;
  onSendToQrPrint: (assetIds: string[]) => void;
  onNavigateTransaction?: (section: 'tx_add' | 'tx_reduce' | 'tx_transfer') => void;
}

export const AssetCatalogView: React.FC<AssetCatalogViewProps> = ({
  db,
  role,
  initialCategoryFilter = '',
  initialLocationFilter = '',
  onClearExternalFilters,
  onCreateAsset,
  onEditAsset,
  onSelectAsset,
  onSendToQrPrint,
  onNavigateTransaction,
}) => {
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState(initialCategoryFilter);
  const [subcategoryId, setSubcategoryId] = useState('');
  const [locationId, setLocationId] = useState(initialLocationFilter);
  const [departmentId, setDepartmentId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [conditionFilter, setConditionFilter] = useState('');
  const [trackingFilter, setTrackingFilter] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Keep synced when navigated from dashboard chart click
  React.useEffect(() => {
    if (initialCategoryFilter) {
      setCategoryId(initialCategoryFilter);
      setSubcategoryId('');
    }
  }, [initialCategoryFilter]);

  React.useEffect(() => {
    if (initialLocationFilter) {
      setLocationId(initialLocationFilter);
    }
  }, [initialLocationFilter]);

  const catMap = useMemo(
    () => new Map(db.ASSET_CATEGORIES.map((c) => [c.CATEGORY_ID, c])),
    [db.ASSET_CATEGORIES]
  );
  const subcatMap = useMemo(
    () => new Map(db.ASSET_SUBCATEGORIES.map((s) => [s.SUBCATEGORY_ID, s])),
    [db.ASSET_SUBCATEGORIES]
  );
  const locMap = useMemo(
    () => new Map(db.ASSET_LOCATIONS.map((l) => [l.LOCATION_ID, l])),
    [db.ASSET_LOCATIONS]
  );
  const deptMap = useMemo(
    () => new Map(db.DEPARTMENTS.map((d) => [d.DEPARTMENT_ID, d])),
    [db.DEPARTMENTS]
  );
  const empMap = useMemo(
    () => new Map(db.EMPLOYEES.map((e) => [e.EMPLOYEE_ID, e])),
    [db.EMPLOYEES]
  );

  // Build quick searchable spec string per assetId (serial number, license plate, brand, model, IMEI)
  const specSearchIndex = useMemo(() => {
    const map = new Map<string, string>();
    Object.values(db.specs).forEach((rows) => {
      rows.forEach((row) => {
        if (!row.ASSET_ID) return;
        const snippet = [
          row.BRAND,
          row.MODEL,
          row.SERIAL_NUMBER,
          row.LICENSE_PLATE,
          row.IMEI_1,
          row.INDOOR_SERIAL_NUMBER,
          row.HOSTNAME,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        map.set(row.ASSET_ID, snippet);
      });
    });
    return map;
  }, [db.specs]);

  const availableSubcategories = useMemo(() => {
    if (!categoryId) return [];
    return db.ASSET_SUBCATEGORIES.filter((s) => s.CATEGORY_ID === categoryId);
  }, [db.ASSET_SUBCATEGORIES, categoryId]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.ASSETS.filter((asset) => {
      const isAct = isTruthyString(asset.IS_ACTIVE);
      if (!showInactive && !isAct) return false;
      if (categoryId && asset.CATEGORY_ID !== categoryId) return false;
      if (subcategoryId && asset.SUBCATEGORY_ID !== subcategoryId) return false;
      if (locationId && asset.LOCATION_ID !== locationId) return false;
      if (departmentId && asset.DEPARTMENT_ID !== departmentId) return false;
      if (statusFilter && asset.ASSET_STATUS !== statusFilter) return false;
      if (conditionFilter && asset.ASSET_CONDITION !== conditionFilter) return false;
      if (trackingFilter && asset.TRACKING_METHOD !== trackingFilter) return false;

      if (q) {
        const specHaystack = specSearchIndex.get(asset.ASSET_ID) ?? '';
        const haystack = [
          asset.ASSET_ID,
          asset.ASSET_CODE,
          asset.ASSET_NAME,
          asset.NOTES,
          catMap.get(asset.CATEGORY_ID)?.CATEGORY_NAME,
          subcatMap.get(asset.SUBCATEGORY_ID)?.SUBCATEGORY_NAME,
          locMap.get(asset.LOCATION_ID)?.LOCATION_NAME,
          empMap.get(asset.EMPLOYEE_ID)?.EMPLOYEE_NAME,
          specHaystack,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    db.ASSETS,
    showInactive,
    categoryId,
    subcategoryId,
    locationId,
    departmentId,
    statusFilter,
    conditionFilter,
    trackingFilter,
    search,
    specSearchIndex,
    catMap,
    subcatMap,
    locMap,
    empMap,
  ]);

  const hasActiveFilter = Boolean(
    search ||
      categoryId ||
      subcategoryId ||
      locationId ||
      departmentId ||
      statusFilter ||
      conditionFilter ||
      trackingFilter ||
      showInactive
  );

  const resetFilters = () => {
    setSearch('');
    setCategoryId('');
    setSubcategoryId('');
    setLocationId('');
    setDepartmentId('');
    setStatusFilter('');
    setConditionFilter('');
    setTrackingFilter('');
    setShowInactive(false);
    onClearExternalFilters?.();
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredAssets.length && filteredAssets.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredAssets.map((a) => a.ASSET_ID)));
    }
  };

  const toggleOne = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const canWrite = role === 'ADMIN' || role === 'STAFF';

  return (
    <div className="space-y-4">
      {/* Master Data Context Bar */}
      <div className="bg-white border border-slate-200 rounded-lg px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Master Katalog Aset Induk
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Daftar induk seluruh aset perusahaan (25 kategori &amp; 297 subkategori). Untuk penambahan stok, pengurangan, atau mutasi antar lokasi, gunakan menu Transaksi Aset.
          </p>
        </div>
        {onNavigateTransaction && canWrite && (
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => onNavigateTransaction('tx_transfer')}
              className="px-3 py-1.5 text-xs font-medium text-[#0F294A] bg-slate-50 border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              Perpindahan Lokasi
            </button>
            <button
              type="button"
              onClick={() => onNavigateTransaction('tx_reduce')}
              className="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50/70 border border-red-200 rounded-md hover:bg-red-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              Pengurangan Aset
            </button>
          </div>
        )}
      </div>

      {/* Toolbar & Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4 space-y-3 min-w-0">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
          <div className="relative w-full sm:flex-1 sm:min-w-[220px] sm:max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode aset, nama, nomor seri, plat nomor, PIC..."
              className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {selectedIds.size > 0 && (
              <button
                type="button"
                onClick={() => onSendToQrPrint(Array.from(selectedIds))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F294A] bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200/70 transition-colors whitespace-nowrap shrink-0"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Cetak QR ({selectedIds.size} terpilih)</span>
              </button>
            )}

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Filter</span>
              </button>
            )}

            {canWrite && (
              <button
                type="button"
                onClick={onCreateAsset}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Aset Baru</span>
              </button>
            )}
          </div>
        </div>

        {/* Multi-column filter row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2.5 border-t border-slate-100">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Kategori Aset
            </label>
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setSubcategoryId('');
              }}
              aria-label="Filter Kategori"
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="">Semua Kategori (25)</option>
              {db.ASSET_CATEGORIES.map((c) => (
                <option key={c.CATEGORY_ID} value={c.CATEGORY_ID}>
                  {c.CATEGORY_ID} · {c.CATEGORY_NAME}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Subkategori
            </label>
            <select
              value={subcategoryId}
              onChange={(e) => setSubcategoryId(e.target.value)}
              disabled={!categoryId}
              aria-label="Filter Subkategori"
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
            >
              <option value="">
                {categoryId ? `Semua Subkategori (${availableSubcategories.length})` : 'Pilih Kategori Dahulu'}
              </option>
              {availableSubcategories.map((s) => (
                <option key={s.SUBCATEGORY_ID} value={s.SUBCATEGORY_ID}>
                  {s.SUBCATEGORY_NAME}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Lokasi Penempatan
            </label>
            <select
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              aria-label="Filter Lokasi"
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="">Semua Lokasi</option>
              {db.ASSET_LOCATIONS.map((l) => (
                <option key={l.LOCATION_ID} value={l.LOCATION_ID}>
                  {l.LOCATION_NAME}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Departemen
            </label>
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              aria-label="Filter Departemen"
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="">Semua Departemen</option>
              {db.DEPARTMENTS.map((d) => (
                <option key={d.DEPARTMENT_ID} value={d.DEPARTMENT_ID}>
                  {d.DEPARTMENT_NAME}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Status Aset
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter Status"
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="">Semua Status</option>
              <option value="AKTIF">AKTIF</option>
              <option value="CADANGAN">CADANGAN</option>
              <option value="PERBAIKAN">PERBAIKAN</option>
              <option value="DIPINJAM">DIPINJAM</option>
              <option value="NONAKTIF">NONAKTIF</option>
              <option value="DIHAPUSBUKUKAN">DIHAPUSBUKUKAN</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Metode Tracking
            </label>
            <select
              value={trackingFilter}
              onChange={(e) => setTrackingFilter(e.target.value)}
              aria-label="Filter Metode Tracking"
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="">Semua Metode Tracking</option>
              <option value="INDIVIDUAL">INDIVIDUAL (Qty=1)</option>
              <option value="SET">SET</option>
              <option value="GROUP">GROUP</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Filter className="h-3.5 w-3.5" />
              <span className="font-mono tabular-nums font-medium text-slate-700">
                {filteredAssets.length}
              </span>{' '}
              dari {db.ASSETS.length} total baris di sheet ASSETS
            </span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-[#0F294A]"
              />
              <span>Tampilkan aset nonaktif</span>
            </label>
          </div>
          <select
            value={conditionFilter}
            onChange={(e) => setConditionFilter(e.target.value)}
            aria-label="Filter Kondisi"
            className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 focus:outline-none"
          >
            <option value="">Semua Kondisi</option>
            <option value="BAIK">Baik</option>
            <option value="RUSAK_RINGAN">Rusak Ringan</option>
            <option value="RUSAK_BERAT">Rusak Berat</option>
            <option value="TIDAK_LAYAK">Tidak Layak</option>
          </select>
        </div>
      </div>

      {/* High-Density Data Grid */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filteredAssets.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <div className="text-sm font-medium text-slate-800">
              {db.ASSETS.length === 0
                ? 'Belum ada aset tercatat di Google Sheets'
                : 'Tidak ada aset yang cocok dengan kriteria filter'}
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {db.ASSETS.length === 0
                ? 'Tambahkan aset pertama Anda atau gunakan menu Import Excel 41 Sheet untuk memuat data massal.'
                : 'Coba ubah kata kunci pencarian atau reset filter untuk melihat seluruh daftar aset.'}
            </p>
            {canWrite && db.ASSETS.length === 0 && (
              <button
                type="button"
                onClick={onCreateAsset}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Aset Pertama</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      checked={selectedIds.size === filteredAssets.length && filteredAssets.length > 0}
                      onChange={toggleSelectAll}
                      aria-label="Pilih semua aset"
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#0F294A]"
                    />
                  </th>
                  <th className="py-3 px-3">Kode &amp; Nama Aset</th>
                  <th className="py-3 px-3">Kategori · Subkategori</th>
                  <th className="py-3 px-3">Tracking &amp; Qty</th>
                  <th className="py-3 px-3">Lokasi · Departemen</th>
                  <th className="py-3 px-3">Kondisi · Status</th>
                  <th className="py-3 px-3 text-right">Nilai Perolehan</th>
                  <th className="py-3 pl-3 pr-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredAssets.map((asset) => {
                  const cat = catMap.get(asset.CATEGORY_ID);
                  const sub = subcatMap.get(asset.SUBCATEGORY_ID);
                  const loc = locMap.get(asset.LOCATION_ID);
                  const dept = deptMap.get(asset.DEPARTMENT_ID);
                  const emp = empMap.get(asset.EMPLOYEE_ID);
                  const active = isTruthyString(asset.IS_ACTIVE);

                  const statusColor =
                    asset.ASSET_STATUS === 'AKTIF'
                      ? 'text-emerald-700'
                      : asset.ASSET_STATUS === 'PERBAIKAN'
                      ? 'text-amber-700'
                      : asset.ASSET_STATUS === 'NONAKTIF' || asset.ASSET_STATUS === 'DIHAPUSBUKUKAN'
                      ? 'text-red-700'
                      : 'text-slate-700';

                  return (
                    <tr
                      key={asset.ASSET_ID}
                      className={`hover:bg-slate-50/90 transition-colors ${!active ? 'opacity-60' : ''}`}
                    >
                      <td className="py-3 pl-4 pr-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(asset.ASSET_ID)}
                          onChange={() => toggleOne(asset.ASSET_ID)}
                          aria-label={`Pilih ${asset.ASSET_CODE}`}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-[#0F294A]"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => onSelectAsset(asset.ASSET_ID)}
                          className="text-left group"
                        >
                          <div className="font-mono font-medium text-[#0F294A] group-hover:text-[#1D4ED8] group-hover:underline">
                            {asset.ASSET_CODE}
                          </div>
                          <div className="text-slate-900 font-medium mt-0.5 line-clamp-1 max-w-[260px]">
                            {asset.ASSET_NAME}
                          </div>
                        </button>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-800">{cat?.CATEGORY_NAME ?? asset.CATEGORY_ID}</div>
                        <div className="text-slate-500 mt-0.5 truncate max-w-[200px]">
                          {sub?.SUBCATEGORY_NAME ?? asset.SUBCATEGORY_ID}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-mono text-slate-800 tabular-nums">
                          {asset.QUANTITY || '1'} {asset.UNIT || 'Unit'}
                        </div>
                        <div className="text-slate-500 mt-0.5">{asset.TRACKING_METHOD}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-800 truncate max-w-[180px]">
                          {loc?.LOCATION_NAME ?? 'Belum ditentukan'}
                        </div>
                        <div className="text-slate-500 mt-0.5 truncate max-w-[180px]">
                          {dept?.DEPARTMENT_NAME ?? '-'}
                          {emp ? ` · ${emp.EMPLOYEE_NAME}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className={`font-semibold ${statusColor}`}>{asset.ASSET_STATUS}</div>
                        <div className="text-slate-500 mt-0.5">
                          {(asset.ASSET_CONDITION || 'BAIK').replace(/_/g, ' ')}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-900 tabular-nums whitespace-nowrap">
                        <div>{formatIDR(asset.ACQUISITION_PRICE)}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {asset.ACQUISITION_DATE || '-'}
                        </div>
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectAsset(asset.ASSET_ID)}
                            className="p-1.5 text-slate-500 hover:text-[#0F294A] hover:bg-slate-100 rounded transition-colors"
                            title="Inspeksi Detail Aset"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() => onEditAsset(asset)}
                              className="p-1.5 text-slate-500 hover:text-[#1D4ED8] hover:bg-slate-100 rounded transition-colors"
                              title="Edit Aset & Spesifikasi"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
