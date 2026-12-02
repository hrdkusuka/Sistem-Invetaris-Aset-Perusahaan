import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowRightLeft,
  CheckSquare,
  Eye,
  MinusCircle,
  PackageMinus,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  AssetHistoryRecord,
  AssetLocationHistoryRecord,
  AssetRecord,
  DatabaseState,
} from '../types/inventory';
import { formatIDR, isTruthyString, parseNumericValue } from '../utils/formatters';

export interface AddAssetQuantityPayload {
  asset: AssetRecord;
  addQuantity: number;
  effectiveDate: string;
  referenceNo: string;
  reason: string;
  notes: string;
}

export interface UpdateAdditionHistoryPayload {
  history: AssetHistoryRecord;
  newAddQuantity: number;
  reason: string;
}

export interface ReduceAssetPayload {
  asset: AssetRecord;
  mode: 'PARTIAL_QTY' | 'FULL_DISPOSAL';
  reduceQuantity: number;
  newStatus: string;
  newCondition: string;
  effectiveDate: string;
  referenceNo: string;
  reason: string;
  notes: string;
}

export interface TransferAssetsLocationPayload {
  assets: AssetRecord[];
  toLocationId: string;
  toDepartmentId?: string;
  toEmployeeId?: string;
  updateAssignment: boolean;
  effectiveDate: string;
  referenceNo: string;
  reason: string;
  notes: string;
}

function getTodayInputIso(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '01';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function isoToDisplayDate(iso: string): string {
  if (!iso || !iso.includes('-')) return iso;
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

// ============================================================================
// 1. MENU TRANSAKSI: TAMBAH ASET (Penambahan Unit Baru & Penambahan Stok Bulk)
// ============================================================================

interface AssetAdditionViewProps {
  db: DatabaseState;
  canWrite: boolean;
  onOpenNewAssetModal: () => void;
  onAddQuantity: (payload: AddAssetQuantityPayload) => void;
  onSelectAsset: (assetId: string) => void;
  onEditAsset?: (asset: AssetRecord) => void;
  onUpdateAdditionHistory?: (payload: UpdateAdditionHistoryPayload) => void;
  onDeleteHistory?: (record: AssetHistoryRecord) => void;
}

export const AssetAdditionView: React.FC<AssetAdditionViewProps> = ({
  db,
  canWrite,
  onOpenNewAssetModal,
  onAddQuantity,
  onSelectAsset,
  onEditAsset,
  onUpdateAdditionHistory,
  onDeleteHistory,
}) => {
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [addQty, setAddQty] = useState('1');
  const [effectiveDate, setEffectiveDate] = useState(() => getTodayInputIso());
  const [referenceNo, setReferenceNo] = useState('');
  const [reason, setReason] = useState('Pengadaan / Pembelian Tambahan');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [historySearch, setHistorySearch] = useState('');
  const [editingQtyHistory, setEditingQtyHistory] = useState<AssetHistoryRecord | null>(null);
  const [editQtyValue, setEditQtyValue] = useState('1');
  const [editReasonValue, setEditReasonValue] = useState('');
  const [editModalError, setEditModalError] = useState<string | null>(null);

  const locMap = useMemo(
    () => new Map(db.ASSET_LOCATIONS.map((l) => [l.LOCATION_ID, l.LOCATION_NAME])),
    [db.ASSET_LOCATIONS]
  );
  const catMap = useMemo(
    () => new Map(db.ASSET_CATEGORIES.map((c) => [c.CATEGORY_ID, c.CATEGORY_NAME])),
    [db.ASSET_CATEGORIES]
  );
  const assetMap = useMemo(
    () => new Map(db.ASSETS.map((a) => [a.ASSET_ID, a])),
    [db.ASSETS]
  );

  const activeBulkAssets = useMemo(
    () =>
      db.ASSETS.filter(
        (a) =>
          isTruthyString(a.IS_ACTIVE) &&
          (a.TRACKING_METHOD || '').trim().toLowerCase() === 'bulk'
      ),
    [db.ASSETS]
  );

  const selectedBulkAsset = useMemo(
    () => activeBulkAssets.find((a) => a.ASSET_ID === selectedAssetId) ?? null,
    [activeBulkAssets, selectedAssetId]
  );

  const additionHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return [...db.ASSET_HISTORY]
      .filter((h) => h.ACTION_TYPE === 'CREATE' || h.ACTION_TYPE === 'ADD_QUANTITY')
      .reverse()
      .filter((h) => {
        if (!q) return true;
        const asset = assetMap.get(h.ASSET_ID);
        const hay = `${asset?.ASSET_CODE || ''} ${asset?.ASSET_NAME || ''} ${h.ACTION_TYPE} ${h.NEW_VALUE} ${h.CHANGE_REASON} ${h.CHANGED_BY}`.toLowerCase();
        return hay.includes(q);
      });
  }, [db.ASSET_HISTORY, assetMap, historySearch]);

  const handleBulkAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedBulkAsset) {
      setFormError('Pilih aset bertipe Bulk yang ingin ditambah kuantitasnya.');
      return;
    }
    const qtyNum = Number(addQty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setFormError('Jumlah penambahan kuantitas harus lebih besar dari 0.');
      return;
    }
    if (!reason.trim()) {
      setFormError('Alasan penambahan aset wajib diisi.');
      return;
    }

    onAddQuantity({
      asset: selectedBulkAsset,
      addQuantity: qtyNum,
      effectiveDate: isoToDisplayDate(effectiveDate),
      referenceNo: referenceNo.trim(),
      reason: reason.trim(),
      notes: notes.trim(),
    });
    setAddQty('1');
    setReferenceNo('');
    setNotes('');
  };

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900">
            Transaksi Penambahan Aset Perusahaan
          </h2>
          <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
            Daftarkan unit aset baru (25 kategori lengkap beserta spesifikasi teknis 1:1) ke database inventaris perusahaan, atau tambahkan kuantitas stok pada aset bertipe <strong>Bulk</strong>. Seluruh transaksi tercatat otomatis di sheet <code>ASSETS</code> dan <code>ASSET_HISTORY</code>.
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={onOpenNewAssetModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#173A66] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Penambahan Unit Aset Baru</span>
          </button>
        )}
      </div>

      {!canWrite && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Role akun Anda saat ini bersifat hanya-baca (<em>read-only</em>). Anda dapat meninjau riwayat penambahan aset namun tidak dapat membuat transaksi baru.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Bulk Stock Addition Form */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <PackagePlus className="h-4 w-4 text-[#0F294A]" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Penambahan Kuantitas Aset (Tipe Bulk)
              </h3>
              <p className="text-[11px] text-slate-500">
                Untuk menambah jumlah unit pada aset massal yang sudah terdaftar di inventaris.
              </p>
            </div>
          </div>

          {formError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {activeBulkAssets.length === 0 ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 space-y-2">
              <p>
                Belum ada aset aktif dengan metode pelacakan <strong>Bulk</strong>. Untuk mendaftarkan aset baru (Individual maupun Bulk), klik tombol <strong>Tambah Unit Aset Baru</strong> di atas.
              </p>
            </div>
          ) : (
            <form onSubmit={handleBulkAddSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pilih Aset Bulk yang Ditambah *
                </label>
                <select
                  required
                  disabled={!canWrite}
                  value={selectedAssetId}
                  onChange={(e) => setSelectedAssetId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
                >
                  <option value="">-- Pilih Aset Bulk --</option>
                  {activeBulkAssets.map((a) => (
                    <option key={a.ASSET_ID} value={a.ASSET_ID}>
                      {a.ASSET_CODE} — {a.ASSET_NAME} (Stok: {a.QUANTITY || '0'} {a.UNIT || 'Unit'})
                    </option>
                  ))}
                </select>
              </div>

              {selectedBulkAsset && (
                <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Kategori</span>
                    <span className="font-medium text-slate-900">
                      {catMap.get(selectedBulkAsset.CATEGORY_ID) || selectedBulkAsset.CATEGORY_ID}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Lokasi Saat Ini</span>
                    <span className="font-medium text-slate-900">
                      {locMap.get(selectedBulkAsset.LOCATION_ID) || '-'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Kuantitas Saat Ini</span>
                    <span className="font-mono font-semibold text-[#0F294A] tabular-nums">
                      {parseNumericValue(selectedBulkAsset.QUANTITY)} {selectedBulkAsset.UNIT || 'Unit'}
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jumlah Penambahan *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    disabled={!canWrite}
                    value={addQty}
                    onChange={(e) => setAddQty(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Efektif *
                  </label>
                  <input
                    type="date"
                    required
                    disabled={!canWrite}
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nomor PO / Dokumen Referensi (Opsional)
                </label>
                <input
                  type="text"
                  disabled={!canWrite}
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="Contoh: PO-2026-0142 / BAST-019"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Alasan Penambahan *
                </label>
                <input
                  type="text"
                  required
                  disabled={!canWrite}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Contoh: Pengadaan tambahan kuartal berjalan"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Tambahan (Opsional)
                </label>
                <textarea
                  rows={2}
                  disabled={!canWrite}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Keterangan vendor, kondisi penerimaan, dll."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
                />
              </div>

              <button
                type="submit"
                disabled={!canWrite || !selectedBulkAsset}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#0F294A] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#173A66] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <PackagePlus className="h-4 w-4" />
                <span>Simpan Penambahan Kuantitas</span>
              </button>
            </form>
          )}
        </div>

        {/* Right: Addition Transaction History Table */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Riwayat Penambahan Aset ({additionHistory.length})
              </h3>
              <p className="text-[11px] text-slate-500">
                Catatan pendaftaran aset baru &amp; penambahan stok kuantitas
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Cari kode aset atau alasan..."
                className="w-full rounded-md border border-slate-300 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Waktu</th>
                  <th className="py-3 px-4">Aset</th>
                  <th className="py-3 px-4">Jenis &amp; Perubahan</th>
                  <th className="py-3 px-4">Alasan</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {additionHistory.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      Belum ada riwayat penambahan aset yang tercatat.
                    </td>
                  </tr>
                ) : (
                  additionHistory.slice(0, 50).map((h) => {
                    const asset = assetMap.get(h.ASSET_ID);
                    const isQtyAdd = h.ACTION_TYPE === 'ADD_QUANTITY';
                    const canEditRow =
                      canWrite &&
                      ((isQtyAdd && Boolean(onUpdateAdditionHistory)) ||
                        (Boolean(asset) && Boolean(onEditAsset)));
                    return (
                      <tr key={h.HISTORY_ID} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                          {h.CHANGED_AT || '-'}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-mono font-semibold text-[#0F294A]">
                            {asset?.ASSET_CODE || h.ASSET_ID}
                          </div>
                          <div className="text-slate-700 truncate max-w-[200px]">
                            {asset?.ASSET_NAME || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-emerald-700">
                            {isQtyAdd ? 'Tambah Kuantitas' : 'Aset Baru'}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {h.OLD_VALUE ? `${h.OLD_VALUE} → ${h.NEW_VALUE}` : h.NEW_VALUE}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 max-w-[220px]">
                          <div className="line-clamp-2">{h.CHANGE_REASON || '-'}</div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {asset && (
                              <button
                                type="button"
                                onClick={() => onSelectAsset(asset.ASSET_ID)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 bg-white rounded hover:bg-slate-50 cursor-pointer"
                              >
                                <Eye className="h-3 w-3" />
                                <span>Lihat</span>
                              </button>
                            )}
                            {canEditRow && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (isQtyAdd && onUpdateAdditionHistory) {
                                    const oldVal = parseNumericValue(h.OLD_VALUE);
                                    const newVal = parseNumericValue(h.NEW_VALUE);
                                    const added = Math.max(1, newVal - oldVal);
                                    setEditingQtyHistory(h);
                                    setEditQtyValue(String(added));
                                    setEditReasonValue(h.CHANGE_REASON || '');
                                    setEditModalError(null);
                                  } else if (asset && onEditAsset) {
                                    onEditAsset(asset);
                                  }
                                }}
                                title={
                                  isQtyAdd
                                    ? 'Edit transaksi penambahan kuantitas'
                                    : 'Edit data & spesifikasi aset'
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#1D4ED8] border border-blue-200 bg-white rounded hover:bg-blue-50 cursor-pointer"
                              >
                                <Pencil className="h-3 w-3" />
                                <span>Edit</span>
                              </button>
                            )}
                            {canWrite && onDeleteHistory && (
                              <button
                                type="button"
                                onClick={() => onDeleteHistory(h)}
                                title="Hapus riwayat transaksi ini"
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-700 border border-red-200 bg-white rounded hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Hapus</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal Edit Transaksi Penambahan Kuantitas (Bulk) */}
      {editingQtyHistory && onUpdateAdditionHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-semibold text-[#0F294A]">
                  Edit Transaksi Penambahan Kuantitas
                </h3>
                <p className="text-[11px] text-slate-500 font-mono">
                  {assetMap.get(editingQtyHistory.ASSET_ID)?.ASSET_CODE || editingQtyHistory.ASSET_ID} ·{' '}
                  {editingQtyHistory.HISTORY_ID}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingQtyHistory(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                aria-label="Tutup modal edit"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const qtyNum = Number(editQtyValue);
                if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
                  setEditModalError('Jumlah penambahan harus lebih dari 0.');
                  return;
                }
                if (!editReasonValue.trim()) {
                  setEditModalError('Alasan penambahan wajib diisi.');
                  return;
                }
                onUpdateAdditionHistory({
                  history: editingQtyHistory,
                  newAddQuantity: qtyNum,
                  reason: editReasonValue.trim(),
                });
                setEditingQtyHistory(null);
              }}
              className="p-5 space-y-4"
            >
              {editModalError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{editModalError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jumlah Penambahan Unit *
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={editQtyValue}
                  onChange={(e) => setEditQtyValue(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Alasan / Keterangan Penambahan *
                </label>
                <textarea
                  rows={2}
                  required
                  value={editReasonValue}
                  onChange={(e) => setEditReasonValue(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              {assetMap.get(editingQtyHistory.ASSET_ID) && onEditAsset && (
                <div className="pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      const targetAsset = assetMap.get(editingQtyHistory.ASSET_ID);
                      setEditingQtyHistory(null);
                      if (targetAsset) onEditAsset(targetAsset);
                    }}
                    className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    Buka formulir Edit Data Aset Lengkap &rarr;
                  </button>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingQtyHistory(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#173A66] cursor-pointer"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 2. MENU TRANSAKSI: PENGURANGAN ASET (Pengurangan Stok Bulk & Disposal/Hapus)
// ============================================================================

interface AssetReductionViewProps {
  db: DatabaseState;
  canWrite: boolean;
  onReduceAsset: (payload: ReduceAssetPayload) => void;
  onSelectAsset: (assetId: string) => void;
  onDeleteHistory?: (record: AssetHistoryRecord) => void;
}

export const AssetReductionView: React.FC<AssetReductionViewProps> = ({
  db,
  canWrite,
  onReduceAsset,
  onSelectAsset,
  onDeleteHistory,
}) => {
  const [assetSearch, setAssetSearch] = useState('');
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [reductionMode, setReductionMode] = useState<'PARTIAL_QTY' | 'FULL_DISPOSAL'>('FULL_DISPOSAL');
  const [reduceQty, setReduceQty] = useState('1');
  const reductionFinalStatuses = useMemo(
    () => [
      { code: 'NONAKTIF', label: 'NON AKTIF' },
      { code: 'DIHAPUSBUKUKAN', label: 'DIHAPUS BUKUKAN' },
    ],
    []
  );
  const activeConditions = useMemo(
    () =>
      [...(db.ASSET_CONDITIONS ?? [])]
        .filter((c) => isTruthyString(c.IS_ACTIVE))
        .sort((a, b) => Number(a.SORT_ORDER || 999) - Number(b.SORT_ORDER || 999)),
    [db.ASSET_CONDITIONS]
  );

  const [newStatus, setNewStatus] = useState<'NONAKTIF' | 'DIHAPUSBUKUKAN'>('NONAKTIF');
  const [newCondition, setNewCondition] = useState(
    activeConditions.find((c) => c.CONDITION_CODE === 'RUSAK_BERAT')?.CONDITION_CODE ||
      activeConditions[activeConditions.length - 1]?.CONDITION_CODE ||
      'RUSAK_BERAT'
  );
  const [effectiveDate, setEffectiveDate] = useState(() => getTodayInputIso());
  const [referenceNo, setReferenceNo] = useState('');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [historySearch, setHistorySearch] = useState('');

  const locMap = useMemo(
    () => new Map(db.ASSET_LOCATIONS.map((l) => [l.LOCATION_ID, l.LOCATION_NAME])),
    [db.ASSET_LOCATIONS]
  );
  const assetMap = useMemo(
    () => new Map(db.ASSETS.map((a) => [a.ASSET_ID, a])),
    [db.ASSETS]
  );

  const activeAssets = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    return db.ASSETS.filter((a) => {
      if (!isTruthyString(a.IS_ACTIVE)) return false;
      if (!q) return true;
      const locName = locMap.get(a.LOCATION_ID) || '';
      return `${a.ASSET_CODE} ${a.ASSET_NAME} ${locName}`.toLowerCase().includes(q);
    });
  }, [db.ASSETS, assetSearch, locMap]);

  const selectedAsset = useMemo(
    () => db.ASSETS.find((a) => a.ASSET_ID === selectedAssetId) ?? null,
    [db.ASSETS, selectedAssetId]
  );

  const isSelectedBulk =
    (selectedAsset?.TRACKING_METHOD || '').trim().toLowerCase() === 'bulk' &&
    parseNumericValue(selectedAsset?.QUANTITY) > 1;

  const currentQty = parseNumericValue(selectedAsset?.QUANTITY || '1');

  const handleSelectAssetChange = (id: string) => {
    setSelectedAssetId(id);
    setFormError(null);
    const asset = db.ASSETS.find((a) => a.ASSET_ID === id);
    if (
      asset &&
      (asset.TRACKING_METHOD || '').trim().toLowerCase() === 'bulk' &&
      parseNumericValue(asset.QUANTITY) > 1
    ) {
      setReductionMode('PARTIAL_QTY');
      setReduceQty('1');
    } else {
      setReductionMode('FULL_DISPOSAL');
      setReduceQty(String(parseNumericValue(asset?.QUANTITY || '1') || 1));
    }
  };

  const reductionHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return [...db.ASSET_HISTORY]
      .filter((h) => h.ACTION_TYPE === 'REDUCE_QUANTITY' || h.ACTION_TYPE === 'DISPOSAL')
      .reverse()
      .filter((h) => {
        if (!q) return true;
        const asset = assetMap.get(h.ASSET_ID);
        const hay = `${asset?.ASSET_CODE || ''} ${asset?.ASSET_NAME || ''} ${h.ACTION_TYPE} ${h.NEW_VALUE} ${h.CHANGE_REASON}`.toLowerCase();
        return hay.includes(q);
      });
  }, [db.ASSET_HISTORY, assetMap, historySearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedAsset) {
      setFormError('Pilih aset aktif yang akan dikurangi atau dihapuskan.');
      return;
    }

    const effectiveMode: 'PARTIAL_QTY' | 'FULL_DISPOSAL' = isSelectedBulk
      ? reductionMode
      : 'FULL_DISPOSAL';

    const qtyNum = effectiveMode === 'FULL_DISPOSAL' ? currentQty : Number(reduceQty);
    if (effectiveMode === 'PARTIAL_QTY') {
      if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
        setFormError('Jumlah pengurangan harus lebih dari 0.');
        return;
      }
      if (qtyNum > currentQty) {
        setFormError(`Jumlah pengurangan (${qtyNum}) melebihi kuantitas saat ini (${currentQty}).`);
        return;
      }
    }

    if (!reason.trim()) {
      setFormError('Alasan pengurangan / penghapusan aset wajib diisi.');
      return;
    }

    onReduceAsset({
      asset: selectedAsset,
      mode: qtyNum >= currentQty ? 'FULL_DISPOSAL' : effectiveMode,
      reduceQuantity: qtyNum,
      newStatus,
      newCondition,
      effectiveDate: isoToDisplayDate(effectiveDate),
      referenceNo: referenceNo.trim(),
      reason: reason.trim(),
      notes: notes.trim(),
    });

    setSelectedAssetId('');
    setReason('');
    setReferenceNo('');
    setNotes('');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Transaksi Pengurangan &amp; Penghapusan Aset
        </h2>
        <p className="text-xs text-slate-600 mt-1 max-w-3xl leading-relaxed">
          Catat pengurangan kuantitas stok (untuk aset <strong>Bulk</strong>) atau penghapusan / disposal / penjualan / kehilangan aset secara permanen. Perubahan disinkronkan ke sheet <code>ASSETS</code>, <code>ASSET_STATUS_HISTORY</code>, dan <code>ASSET_HISTORY</code> tanpa menghilangkan jejak audit.
        </p>
      </div>

      {!canWrite && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Role akun Anda bersifat hanya-baca (<em>read-only</em>). Anda tidak dapat memproses transaksi pengurangan aset.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Reduction / Disposal Form */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <PackageMinus className="h-4 w-4 text-red-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              Formulir Pengurangan Aset
            </h3>
          </div>

          {formError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Filter Pencarian Aset Aktif
              </label>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={assetSearch}
                  onChange={(e) => setAssetSearch(e.target.value)}
                  placeholder="Ketik kode, nama aset, atau lokasi..."
                  className="w-full rounded-md border border-slate-300 pl-8 pr-3 py-2 text-xs text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pilih Aset yang Dikurangi / Dihapuskan *
              </label>
              <select
                required
                disabled={!canWrite}
                value={selectedAssetId}
                onChange={(e) => handleSelectAssetChange(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
              >
                <option value="">-- Pilih Aset Aktif ({activeAssets.length}) --</option>
                {activeAssets.map((a) => (
                  <option key={a.ASSET_ID} value={a.ASSET_ID}>
                    {a.ASSET_CODE} — {a.ASSET_NAME} ({a.QUANTITY || '1'} {a.UNIT || 'Unit'})
                  </option>
                ))}
              </select>
            </div>

            {selectedAsset && (
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Lokasi Saat Ini</span>
                  <span className="font-medium text-slate-900">
                    {locMap.get(selectedAsset.LOCATION_ID) || '-'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Pelacakan / Kuantitas</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {selectedAsset.TRACKING_METHOD || 'Individual'} · {currentQty} {selectedAsset.UNIT || 'Unit'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Nilai Perolehan</span>
                  <span className="font-mono text-slate-900 tabular-nums">
                    {formatIDR(selectedAsset.ACQUISITION_PRICE)}
                  </span>
                </div>
              </div>
            )}

            {isSelectedBulk && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Metode Pengurangan *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setReductionMode('PARTIAL_QTY')}
                    className={`px-3 py-2 text-xs font-medium rounded-md border text-center transition-colors cursor-pointer ${
                      reductionMode === 'PARTIAL_QTY'
                        ? 'bg-[#0F294A] text-white border-[#0F294A]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Kurangi Sebagian Stok
                  </button>
                  <button
                    type="button"
                    onClick={() => setReductionMode('FULL_DISPOSAL')}
                    className={`px-3 py-2 text-xs font-medium rounded-md border text-center transition-colors cursor-pointer ${
                      reductionMode === 'FULL_DISPOSAL'
                        ? 'bg-red-700 text-white border-red-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Hapus / Nonaktifkan Semua
                  </button>
                </div>
              </div>
            )}

            {isSelectedBulk && reductionMode === 'PARTIAL_QTY' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jumlah Unit Dikurangi (Maks. {currentQty}) *
                </label>
                <input
                  type="number"
                  min="1"
                  max={currentQty}
                  step="1"
                  required
                  disabled={!canWrite}
                  value={reduceQty}
                  onChange={(e) => setReduceQty(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Status Operasional Akhir *
                </label>
                <select
                  disabled={!canWrite}
                  value={newStatus}
                  onChange={(e) =>
                    setNewStatus(e.target.value === 'DIHAPUSBUKUKAN' ? 'DIHAPUSBUKUKAN' : 'NONAKTIF')
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
                >
                  {reductionFinalStatuses.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kondisi Fisik Saat Pengurangan
                </label>
                <select
                  disabled={!canWrite}
                  value={newCondition}
                  onChange={(e) => setNewCondition(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
                >
                  {activeConditions.map((c) => (
                    <option key={c.CONDITION_ID} value={c.CONDITION_CODE}>
                      {c.CONDITION_CODE} — {c.CONDITION_NAME}
                    </option>
                  ))}
                  {newCondition &&
                    !activeConditions.some((c) => c.CONDITION_CODE === newCondition) && (
                      <option value={newCondition}>{newCondition}</option>
                    )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Efektif Pengurangan *
                </label>
                <input
                  type="date"
                  required
                  disabled={!canWrite}
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  No. Berita Acara (BAP)
                </label>
                <input
                  type="text"
                  disabled={!canWrite}
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="Contoh: BAP-2026-004"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alasan Pengurangan / Penghapusan *
              </label>
              <input
                type="text"
                required
                disabled={!canWrite}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: Rusak tidak ekonomis diperbaiki / Habis umur ekonomis"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Catatan Tambahan (Opsional)
              </label>
              <textarea
                rows={2}
                disabled={!canWrite}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Nama penyetuju, nilai jual, atau keterangan disposisi..."
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
              />
            </div>

            <button
              type="submit"
              disabled={!canWrite || !selectedAsset}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-red-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <MinusCircle className="h-4 w-4" />
              <span>Proses Pengurangan Aset</span>
            </button>
          </form>
        </div>

        {/* Right: Reduction History Table */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Riwayat Pengurangan &amp; Penghapusan ({reductionHistory.length})
              </h3>
              <p className="text-[11px] text-slate-500">
                Log seluruh pengurangan stok Bulk maupun disposal aset
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Cari kode aset atau alasan..."
                className="w-full rounded-md border border-slate-300 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Waktu</th>
                  <th className="py-3 px-4">Aset</th>
                  <th className="py-3 px-4">Tipe &amp; Perubahan</th>
                  <th className="py-3 px-4">Alasan</th>
                  <th className="py-3 px-4 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {reductionHistory.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      Belum ada transaksi pengurangan atau penghapusan aset.
                    </td>
                  </tr>
                ) : (
                  reductionHistory.slice(0, 50).map((h) => {
                    const asset = assetMap.get(h.ASSET_ID);
                    return (
                      <tr key={h.HISTORY_ID} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                          {h.CHANGED_AT || '-'}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-mono font-semibold text-[#0F294A]">
                            {asset?.ASSET_CODE || h.ASSET_ID}
                          </div>
                          <div className="text-slate-700 truncate max-w-[200px]">
                            {asset?.ASSET_NAME || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-red-700">
                            {h.ACTION_TYPE === 'REDUCE_QUANTITY'
                              ? 'Pengurangan Kuantitas'
                              : 'Penghapusan / Disposal'}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {h.OLD_VALUE ? `${h.OLD_VALUE} → ${h.NEW_VALUE}` : h.NEW_VALUE}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 max-w-[220px]">
                          <div className="line-clamp-2">{h.CHANGE_REASON || '-'}</div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {asset && (
                              <button
                                type="button"
                                onClick={() => onSelectAsset(asset.ASSET_ID)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 bg-white rounded hover:bg-slate-50 cursor-pointer"
                              >
                                <Eye className="h-3 w-3" />
                                <span>Lihat</span>
                              </button>
                            )}
                            {canWrite && onDeleteHistory && (
                              <button
                                type="button"
                                onClick={() => onDeleteHistory(h)}
                                title="Hapus riwayat transaksi ini"
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-700 border border-red-200 bg-white rounded hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Hapus</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. MENU TRANSAKSI: PERPINDAHAN LOKASI (Mutasi 1 atau Multi-Aset Beda Lokasi)
// ============================================================================

interface AssetTransferViewProps {
  db: DatabaseState;
  canMutate: boolean;
  canWrite?: boolean;
  onTransferAssets: (payload: TransferAssetsLocationPayload) => void;
  onSelectAsset: (assetId: string) => void;
  onDeleteAsset?: (asset: AssetRecord) => void;
  onDeleteHistory?: (record: AssetLocationHistoryRecord) => void;
}

export const AssetTransferView: React.FC<AssetTransferViewProps> = ({
  db,
  canMutate,
  canWrite = false,
  onTransferAssets,
  onSelectAsset,
  onDeleteAsset,
  onDeleteHistory,
}) => {
  const [fromLocationFilter, setFromLocationFilter] = useState('');
  const [assetSearch, setAssetSearch] = useState('');
  const [selectedAssetIds, setSelectedAssetIds] = useState<Set<string>>(new Set());
  const [toLocationId, setToLocationId] = useState('');
  const [updateAssignment, setUpdateAssignment] = useState(false);
  const [toDepartmentId, setToDepartmentId] = useState('');
  const [toEmployeeId, setToEmployeeId] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(() => getTodayInputIso());
  const [referenceNo, setReferenceNo] = useState('');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [historySearch, setHistorySearch] = useState('');

  const locMap = useMemo(
    () => new Map(db.ASSET_LOCATIONS.map((l) => [l.LOCATION_ID, l])),
    [db.ASSET_LOCATIONS]
  );
  const deptMap = useMemo(
    () => new Map(db.DEPARTMENTS.map((d) => [d.DEPARTMENT_ID, d.DEPARTMENT_NAME])),
    [db.DEPARTMENTS]
  );
  const assetMap = useMemo(
    () => new Map(db.ASSETS.map((a) => [a.ASSET_ID, a])),
    [db.ASSETS]
  );

  const activeLocations = useMemo(
    () => db.ASSET_LOCATIONS.filter((l) => isTruthyString(l.IS_ACTIVE)),
    [db.ASSET_LOCATIONS]
  );

  const candidateAssets = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    return db.ASSETS.filter((a) => {
      if (!isTruthyString(a.IS_ACTIVE)) return false;
      if (fromLocationFilter && a.LOCATION_ID !== fromLocationFilter) return false;
      if (q) {
        const locName = locMap.get(a.LOCATION_ID)?.LOCATION_NAME || '';
        const deptName = deptMap.get(a.DEPARTMENT_ID) || '';
        if (!`${a.ASSET_CODE} ${a.ASSET_NAME} ${locName} ${deptName}`.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [db.ASSETS, fromLocationFilter, assetSearch, locMap, deptMap]);

  const selectedAssets = useMemo(
    () => db.ASSETS.filter((a) => selectedAssetIds.has(a.ASSET_ID) && isTruthyString(a.IS_ACTIVE)),
    [db.ASSETS, selectedAssetIds]
  );

  const toggleAsset = (id: string) => {
    setFormError(null);
    const next = new Set(selectedAssetIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedAssetIds(next);
  };

  const transferHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return [...db.ASSET_LOCATION_HISTORY].reverse().filter((h) => {
      if (!q) return true;
      const asset = assetMap.get(h.ASSET_ID);
      const fromName = locMap.get(h.FROM_LOCATION_ID)?.LOCATION_NAME || h.FROM_LOCATION_ID;
      const toName = locMap.get(h.TO_LOCATION_ID)?.LOCATION_NAME || h.TO_LOCATION_ID;
      return `${asset?.ASSET_CODE || ''} ${asset?.ASSET_NAME || ''} ${fromName} ${toName} ${h.CHANGE_REASON} ${h.NOTES}`
        .toLowerCase()
        .includes(q);
    });
  }, [db.ASSET_LOCATION_HISTORY, assetMap, locMap, historySearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (selectedAssets.length === 0) {
      setFormError('Pilih minimal 1 aset yang akan dipindahkan lokasinya.');
      return;
    }
    if (!toLocationId) {
      setFormError('Pilih lokasi tujuan perpindahan.');
      return;
    }

    const movableAssets = selectedAssets.filter((a) => a.LOCATION_ID !== toLocationId);
    if (movableAssets.length === 0) {
      setFormError(
        'Semua aset yang dipilih sudah berada di lokasi tujuan tersebut. Pilih lokasi tujuan yang berbeda dari lokasi asal.'
      );
      return;
    }
    if (movableAssets.length < selectedAssets.length) {
      setFormError(
        'Beberapa aset yang dipilih sudah berada di lokasi tujuan. Hapus centang aset yang lokasinya sama terlebih dahulu.'
      );
      return;
    }

    if (!reason.trim()) {
      setFormError('Alasan perpindahan lokasi wajib diisi.');
      return;
    }

    onTransferAssets({
      assets: movableAssets,
      toLocationId,
      updateAssignment,
      toDepartmentId: updateAssignment ? toDepartmentId : undefined,
      toEmployeeId: updateAssignment ? toEmployeeId : undefined,
      effectiveDate: isoToDisplayDate(effectiveDate),
      referenceNo: referenceNo.trim(),
      reason: reason.trim(),
      notes: notes.trim(),
    });

    setSelectedAssetIds(new Set());
    setToLocationId('');
    setReferenceNo('');
    setReason('');
    setNotes('');
    setUpdateAssignment(false);
    setToDepartmentId('');
    setToEmployeeId('');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Transaksi Perpindahan Aset Antar Lokasi
        </h2>
        <p className="text-xs text-slate-600 mt-1 max-w-3xl leading-relaxed">
          Pindahkan satu atau beberapa aset sekaligus dari lokasi asal ke lokasi tujuan berbeda (misalnya antar cabang, gudang, gedung, atau ruangan). Sistem otomatis memperbarui <code>ASSETS</code> dan mencatat bukti mutasi ke <code>ASSET_LOCATION_HISTORY</code> serta <code>ASSET_HISTORY</code>.
        </p>
      </div>

      {!canMutate && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Role akun Anda bersifat hanya-baca (<em>read-only</em>). Anda dapat memantau riwayat perpindahan lokasi namun tidak dapat membuat transaksi mutasi baru.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Select Assets to Transfer */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                1. Pilih Aset yang Dipindahkan ({selectedAssets.length} dipilih)
              </h3>
              <p className="text-[11px] text-slate-500">
                Centang satu atau beberapa aset dari lokasi asal
              </p>
            </div>
            {selectedAssets.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedAssetIds(new Set())}
                className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Reset Pilihan
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Filter Lokasi Asal
              </label>
              <select
                value={fromLocationFilter}
                onChange={(e) => setFromLocationFilter(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 bg-white focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="">Semua Lokasi Asal</option>
                {activeLocations.map((l) => (
                  <option key={l.LOCATION_ID} value={l.LOCATION_ID}>
                    {l.LOCATION_CODE} — {l.LOCATION_NAME}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Cari Kode / Nama Aset
              </label>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={assetSearch}
                  onChange={(e) => setAssetSearch(e.target.value)}
                  placeholder="Cari kode atau nama aset..."
                  className="w-full rounded-md border border-slate-300 pl-8 pr-3 py-2 text-xs text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {candidateAssets.length > 0 && canMutate && (
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setSelectedAssetIds(new Set(candidateAssets.map((a) => a.ASSET_ID)))}
                className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-medium cursor-pointer"
              >
                <CheckSquare className="h-3.5 w-3.5" />
                <span>Pilih Semua yang Tampil ({candidateAssets.length})</span>
              </button>
              <span className="text-slate-400 tabular-nums">
                {selectedAssets.length} aset terpilih
              </span>
            </div>
          )}

          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-md">
            {candidateAssets.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Tidak ada aset aktif yang cocok dengan filter lokasi asal.
              </div>
            ) : (
              candidateAssets.map((asset) => {
                const checked = selectedAssetIds.has(asset.ASSET_ID);
                const locName = locMap.get(asset.LOCATION_ID)?.LOCATION_NAME || 'Belum ditentukan';
                return (
                  <div
                    key={asset.ASSET_ID}
                    className={`flex items-start gap-2 p-3 text-xs transition-colors ${
                      checked ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <label className="flex items-start gap-3 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!canMutate}
                        checked={checked}
                        onChange={() => toggleAsset(asset.ASSET_ID)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0F294A]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-[#0F294A]">
                            {asset.ASSET_CODE}
                          </span>
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {asset.QUANTITY || '1'} {asset.UNIT || 'Unit'}
                          </span>
                        </div>
                        <div className="text-slate-900 font-medium truncate mt-0.5">
                          {asset.ASSET_NAME}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Lokasi Saat Ini: <strong className="text-slate-700">{locName}</strong>
                        </div>
                      </div>
                    </label>
                    {canWrite && onDeleteAsset && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAssetIds((prev) => {
                            if (!prev.has(asset.ASSET_ID)) return prev;
                            const next = new Set(prev);
                            next.delete(asset.ASSET_ID);
                            return next;
                          });
                          onDeleteAsset(asset);
                        }}
                        title={`Hapus aset ${asset.ASSET_CODE}`}
                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Destination Location & Transfer Details Form */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ArrowRightLeft className="h-4 w-4 text-[#0F294A]" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  2. Detail Tujuan &amp; Dokumen Perpindahan
                </h3>
                <p className="text-[11px] text-slate-500">
                  Tentukan lokasi tujuan baru yang berbeda dari lokasi asal aset
                </p>
              </div>
            </div>
            {(selectedAssetIds.size > 0 || toLocationId || referenceNo || reason || notes || updateAssignment) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedAssetIds(new Set());
                  setToLocationId('');
                  setReferenceNo('');
                  setReason('');
                  setNotes('');
                  setUpdateAssignment(false);
                  setToDepartmentId('');
                  setToEmployeeId('');
                  setFormError(null);
                }}
                className="text-xs font-medium text-red-700 hover:text-red-800 hover:underline shrink-0 cursor-pointer"
              >
                Bersihkan Form
              </button>
            )}
          </div>

          {formError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Lokasi Tujuan Baru (ASSET_LOCATIONS) *
              </label>
              <select
                required
                disabled={!canMutate}
                value={toLocationId}
                onChange={(e) => setToLocationId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
              >
                <option value="">-- Pilih Lokasi Tujuan --</option>
                {activeLocations.map((l) => (
                  <option key={l.LOCATION_ID} value={l.LOCATION_ID}>
                    {l.LOCATION_CODE} — {l.LOCATION_NAME} ({l.LOCATION_TYPE || 'Lokasi'})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Efektif Perpindahan *
                </label>
                <input
                  type="date"
                  required
                  disabled={!canMutate}
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nomor Surat Jalan / Berita Acara
                </label>
                <input
                  type="text"
                  disabled={!canMutate}
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="Contoh: SJ-MUT-2026-011"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-3">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canMutate}
                  checked={updateAssignment}
                  onChange={(e) => setUpdateAssignment(e.target.checked)}
                  className="rounded border-slate-300 text-[#0F294A]"
                />
                <span>Sekaligus ubah Departemen / PIC Penanggung Jawab di lokasi tujuan</span>
              </label>

              {updateAssignment && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-md p-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Departemen Tujuan
                    </label>
                    <select
                      disabled={!canMutate}
                      value={toDepartmentId}
                      onChange={(e) => setToDepartmentId(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs text-slate-900 bg-white focus:border-[#1D4ED8] focus:outline-none"
                    >
                      <option value="">-- Tetap / Tidak Diubah --</option>
                      {db.DEPARTMENTS.filter((d) => isTruthyString(d.IS_ACTIVE)).map((d) => (
                        <option key={d.DEPARTMENT_ID} value={d.DEPARTMENT_ID}>
                          {d.DEPARTMENT_CODE} — {d.DEPARTMENT_NAME}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Karyawan / PIC Tujuan
                    </label>
                    <select
                      disabled={!canMutate}
                      value={toEmployeeId}
                      onChange={(e) => setToEmployeeId(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs text-slate-900 bg-white focus:border-[#1D4ED8] focus:outline-none"
                    >
                      <option value="">-- Tetap / Tidak Diubah --</option>
                      {db.EMPLOYEES.filter((emp) => isTruthyString(emp.IS_ACTIVE)).map((emp) => (
                        <option key={emp.EMPLOYEE_ID} value={emp.EMPLOYEE_ID}>
                          {emp.EMPLOYEE_NAME} {emp.POSITION ? `(${emp.POSITION})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alasan Perpindahan Lokasi *
              </label>
              <input
                type="text"
                required
                disabled={!canMutate}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: Relokasi operasional ke Cabang Bekasi / Kebutuhan proyek"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Catatan Pengiriman / Kondisi (Opsional)
              </label>
              <textarea
                rows={2}
                disabled={!canMutate}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Keterangan kurir, kondisi unit saat serah terima, dll."
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
              />
            </div>

            <button
              type="submit"
              disabled={!canMutate || selectedAssets.length === 0 || !toLocationId}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#0F294A] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#173A66] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <ArrowRightLeft className="h-4 w-4" />
              <span>
                Proses Perpindahan {selectedAssets.length > 0 ? `${selectedAssets.length} Aset` : 'Aset'} ke Lokasi Tujuan
              </span>
            </button>
          </form>
        </div>
      </div>

      {/* Bottom Full-Width Transfer History Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Riwayat Transaksi Perpindahan Lokasi ({transferHistory.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Data langsung dari sheet <code>ASSET_LOCATION_HISTORY</code>
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Cari kode aset, lokasi asal/tujuan, atau alasan..."
              className="w-full rounded-md border border-slate-300 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Tanggal Efektif</th>
                <th className="py-3 px-4">Aset</th>
                <th className="py-3 px-4">Perpindahan Lokasi</th>
                <th className="py-3 px-4">Alasan &amp; Catatan</th>
                <th className="py-3 px-4">Dicatat Oleh</th>
                <th className="py-3 px-4 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {transferHistory.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Belum ada transaksi perpindahan lokasi yang tercatat.
                  </td>
                </tr>
              ) : (
                transferHistory.slice(0, 50).map((h) => {
                  const asset = assetMap.get(h.ASSET_ID);
                  const fromName =
                    locMap.get(h.FROM_LOCATION_ID)?.LOCATION_NAME ||
                    h.FROM_LOCATION_ID ||
                    'Belum ditentukan';
                  const toName =
                    locMap.get(h.TO_LOCATION_ID)?.LOCATION_NAME || h.TO_LOCATION_ID;
                  return (
                    <tr key={h.LOCATION_HISTORY_ID} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                        <div>{h.EFFECTIVE_DATE || '-'}</div>
                        <div className="text-[10px] text-slate-400">{h.CREATED_AT}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-[#0F294A]">
                          {asset?.ASSET_CODE || h.ASSET_ID}
                        </div>
                        <div className="text-slate-700 truncate max-w-[200px]">
                          {asset?.ASSET_NAME || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="inline-flex items-center gap-1.5 flex-wrap text-slate-800">
                          <span className="text-slate-600">{fromName}</span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0" />
                          <span className="font-semibold text-[#0F294A]">{toName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-[240px]">
                        <div className="font-medium text-slate-800">{h.CHANGE_REASON || '-'}</div>
                        {h.NOTES && <div className="text-[11px] text-slate-500 mt-0.5">{h.NOTES}</div>}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                        {h.CREATED_BY || '-'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {asset && (
                            <button
                              type="button"
                              onClick={() => onSelectAsset(asset.ASSET_ID)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 bg-white rounded hover:bg-slate-50 cursor-pointer"
                            >
                              <Eye className="h-3 w-3" />
                              <span>Lihat</span>
                            </button>
                          )}
                          {canMutate && onDeleteHistory && (
                            <button
                              type="button"
                              onClick={() => onDeleteHistory(h)}
                              title="Hapus riwayat perpindahan lokasi ini"
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-700 border border-red-200 bg-white rounded hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
