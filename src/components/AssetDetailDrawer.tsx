import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowRightLeft,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileText,
  History,
  Image as ImageIcon,
  Link2,
  MapPin,
  Plus,
  Printer,
  QrCode,
  ShieldCheck,
  Star,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { getSpecFieldsForSheet } from '../data/sheetSchemas';
import {
  AssetDocumentRecord,
  AssetPhotoRecord,
  AssetRecord,
  AssetRelationRecord,
  DatabaseState,
  UserRole,
} from '../types/inventory';
import {
  daysUntil,
  formatFromInputDate,
  formatIDR,
  generateId,
  isTruthyString,
  parseDateFlexible,
  todayJakartaDate,
} from '../utils/formatters';

interface AssetDetailDrawerProps {
  assetId: string | null;
  db: DatabaseState;
  role: UserRole;
  onClose: () => void;
  onEditAsset: (asset: AssetRecord) => void;
  onQuickMutateLocation: (asset: AssetRecord, toLocationId: string, reason: string, notes: string) => void;
  onQuickMutateAssignment: (
    asset: AssetRecord,
    toEmployeeId: string,
    toDepartmentId: string,
    reason: string,
    notes: string
  ) => void;
  onQuickMutateStatus: (asset: AssetRecord, newStatus: string, reason: string, notes: string) => void;
  onAddRelation: (rel: Omit<AssetRelationRecord, 'CREATED_AT' | 'CREATED_BY' | 'UPDATED_AT' | 'UPDATED_BY'>) => void;
  onRemoveRelation: (relationId: string) => void;
  onAddDocument: (doc: Omit<AssetDocumentRecord, 'CREATED_AT' | 'CREATED_BY' | 'UPDATED_AT' | 'UPDATED_BY'>) => void;
  onToggleVerifyDocument: (docId: string, newStatus: string) => void;
  onDeactivateDocument: (docId: string) => void;
  onAddPhoto: (photo: Omit<AssetPhotoRecord, 'UPLOAD_DATE' | 'UPLOADED_BY'>) => void;
  onSetPrimaryPhoto: (assetId: string, photoId: string) => void;
  onDeactivatePhoto: (photoId: string) => void;
  onPrintSingleQr: (assetId: string) => void;
}

type DetailTab = 'overview' | 'relations' | 'documents' | 'photos' | 'qr' | 'history';

export const AssetDetailDrawer: React.FC<AssetDetailDrawerProps> = ({
  assetId,
  db,
  role,
  onClose,
  onEditAsset,
  onQuickMutateLocation,
  onQuickMutateAssignment,
  onQuickMutateStatus,
  onAddRelation,
  onRemoveRelation,
  onAddDocument,
  onToggleVerifyDocument,
  onDeactivateDocument,
  onAddPhoto,
  onSetPrimaryPhoto,
  onDeactivatePhoto,
  onPrintSingleQr,
}) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [mutationMode, setMutationMode] = useState<'none' | 'location' | 'assignment' | 'status'>('none');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  // Quick Mutation Form states
  const [targetLocId, setTargetLocId] = useState('');
  const [targetEmpId, setTargetEmpId] = useState('');
  const [targetDeptId, setTargetDeptId] = useState('');
  const [targetStatus, setTargetStatus] = useState('AKTIF');
  const [mutReason, setMutReason] = useState('');
  const [mutNotes, setMutNotes] = useState('');

  // Relation Form state
  const [relDirection, setRelDirection] = useState<'child' | 'parent'>('child');
  const [relOtherAssetId, setRelOtherAssetId] = useState('');
  const [relType, setRelType] = useState('KOMPONEN');
  const [relQty, setRelQty] = useState('1');
  const [relNotes, setRelNotes] = useState('');

  // Document Form state
  const [docType, setDocType] = useState('SERTIFIKAT_KALIBRASI');
  const [docName, setDocName] = useState('');
  const [docNumber, setDocNumber] = useState('');
  const [docIssuer, setDocIssuer] = useState('');
  const [docIssueIso, setDocIssueIso] = useState('');
  const [docExpiryIso, setDocExpiryIso] = useState('');
  const [docUrl, setDocUrl] = useState('');

  // Photo Form state
  const [photoType, setPhotoType] = useState('TAMPAK_DEPAN');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoDesc, setPhotoDesc] = useState('');
  const [photoIsPrimary, setPhotoIsPrimary] = useState(true);
  const [brokenPhotoIds, setBrokenPhotoIds] = useState<Set<string>>(new Set());

  const asset = useMemo(
    () => (assetId ? db.ASSETS.find((a) => a.ASSET_ID === assetId) ?? null : null),
    [assetId, db.ASSETS]
  );

  const category = useMemo(
    () => (asset ? db.ASSET_CATEGORIES.find((c) => c.CATEGORY_ID === asset.CATEGORY_ID) : undefined),
    [asset, db.ASSET_CATEGORIES]
  );
  const subcategory = useMemo(
    () => (asset ? db.ASSET_SUBCATEGORIES.find((s) => s.SUBCATEGORY_ID === asset.SUBCATEGORY_ID) : undefined),
    [asset, db.ASSET_SUBCATEGORIES]
  );
  const location = useMemo(
    () => (asset ? db.ASSET_LOCATIONS.find((l) => l.LOCATION_ID === asset.LOCATION_ID) : undefined),
    [asset, db.ASSET_LOCATIONS]
  );
  const department = useMemo(
    () => (asset ? db.DEPARTMENTS.find((d) => d.DEPARTMENT_ID === asset.DEPARTMENT_ID) : undefined),
    [asset, db.DEPARTMENTS]
  );
  const employee = useMemo(
    () => (asset ? db.EMPLOYEES.find((e) => e.EMPLOYEE_ID === asset.EMPLOYEE_ID) : undefined),
    [asset, db.EMPLOYEES]
  );

  const specSheetName = category?.SPEC_SHEET_NAME || '';
  const specFields = useMemo(
    () => (specSheetName ? getSpecFieldsForSheet(specSheetName) : []),
    [specSheetName]
  );
  const specRow = useMemo(() => {
    if (!asset || !specSheetName) return null;
    return (db.specs[specSheetName] ?? []).find((r) => r.ASSET_ID === asset.ASSET_ID) ?? null;
  }, [asset, specSheetName, db.specs]);

  const relations = useMemo(() => {
    if (!asset) return [];
    return db.ASSET_RELATIONS.filter(
      (r) => r.PARENT_ASSET_ID === asset.ASSET_ID || r.CHILD_ASSET_ID === asset.ASSET_ID
    );
  }, [asset, db.ASSET_RELATIONS]);

  const documents = useMemo(() => {
    if (!asset) return [];
    return db.ASSET_DOCUMENTS.filter(
      (d) => d.ASSET_ID === asset.ASSET_ID && isTruthyString(d.IS_ACTIVE)
    );
  }, [asset, db.ASSET_DOCUMENTS]);

  const photos = useMemo(() => {
    if (!asset) return [];
    return db.ASSET_PHOTOS.filter(
      (p) => p.ASSET_ID === asset.ASSET_ID && isTruthyString(p.IS_ACTIVE)
    );
  }, [asset, db.ASSET_PHOTOS]);

  const unifiedHistory = useMemo(() => {
    if (!asset) return [];
    const locMap = new Map(db.ASSET_LOCATIONS.map((l) => [l.LOCATION_ID, l.LOCATION_NAME]));
    const deptMap = new Map(db.DEPARTMENTS.map((d) => [d.DEPARTMENT_ID, d.DEPARTMENT_NAME]));
    const empMap = new Map(db.EMPLOYEES.map((e) => [e.EMPLOYEE_ID, e.EMPLOYEE_NAME]));

    const items: Array<{
      id: string;
      type: string;
      summary: string;
      reason: string;
      timestamp: string;
      actor: string;
    }> = [];

    db.ASSET_HISTORY.filter((h) => h.ASSET_ID === asset.ASSET_ID).forEach((h) => {
      items.push({
        id: `gen-${h.HISTORY_ID}`,
        type: `Umum · ${h.ACTION_TYPE}`,
        summary: `${h.FIELD_NAME}: ${h.OLD_VALUE || '(kosong)'} → ${h.NEW_VALUE || '(kosong)'}`,
        reason: h.CHANGE_REASON,
        timestamp: h.CHANGED_AT,
        actor: h.CHANGED_BY,
      });
    });

    db.ASSET_LOCATION_HISTORY.filter((h) => h.ASSET_ID === asset.ASSET_ID).forEach((h) => {
      items.push({
        id: `loc-${h.LOCATION_HISTORY_ID}`,
        type: 'Mutasi Lokasi',
        summary: `${locMap.get(h.FROM_LOCATION_ID) || h.FROM_LOCATION_ID || '-'} → ${locMap.get(h.TO_LOCATION_ID) || h.TO_LOCATION_ID}`,
        reason: h.CHANGE_REASON + (h.NOTES ? ` · ${h.NOTES}` : ''),
        timestamp: h.CREATED_AT || h.EFFECTIVE_DATE,
        actor: h.CREATED_BY,
      });
    });

    db.ASSET_ASSIGNMENT_HISTORY.filter((h) => h.ASSET_ID === asset.ASSET_ID).forEach((h) => {
      const fromStr = `${empMap.get(h.FROM_EMPLOYEE_ID) || 'Tanpa PIC'} (${deptMap.get(h.FROM_DEPARTMENT_ID) || '-'})`;
      const toStr = `${empMap.get(h.TO_EMPLOYEE_ID) || 'Tanpa PIC'} (${deptMap.get(h.TO_DEPARTMENT_ID) || '-'})`;
      items.push({
        id: `asg-${h.ASSIGNMENT_HISTORY_ID}`,
        type: 'Serah Terima PIC',
        summary: `${fromStr} → ${toStr}`,
        reason: h.CHANGE_REASON + (h.NOTES ? ` · ${h.NOTES}` : ''),
        timestamp: h.CREATED_AT || h.EFFECTIVE_DATE,
        actor: h.CREATED_BY,
      });
    });

    db.ASSET_STATUS_HISTORY.filter((h) => h.ASSET_ID === asset.ASSET_ID).forEach((h) => {
      items.push({
        id: `sts-${h.STATUS_HISTORY_ID}`,
        type: 'Perubahan Status',
        summary: `${h.OLD_STATUS || '-'} → ${h.NEW_STATUS}`,
        reason: h.CHANGE_REASON + (h.NOTES ? ` · ${h.NOTES}` : ''),
        timestamp: h.CREATED_AT || h.EFFECTIVE_DATE,
        actor: h.CREATED_BY,
      });
    });

    return items.reverse();
  }, [asset, db]);

  useEffect(() => {
    if (!asset) {
      setQrDataUrl('');
      return;
    }
    const payload = JSON.stringify({
      code: asset.ASSET_CODE,
      id: asset.ASSET_ID,
    });
    QRCode.toDataURL(payload, { width: 220, margin: 1, color: { dark: '#0F294A', light: '#FFFFFF' } })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [asset]);

  useEffect(() => {
    if (asset) {
      setTargetLocId(asset.LOCATION_ID);
      setTargetEmpId(asset.EMPLOYEE_ID);
      setTargetDeptId(asset.DEPARTMENT_ID);
      setTargetStatus(asset.ASSET_STATUS);
      setMutationMode('none');
      setMutReason('');
      setMutNotes('');
    }
  }, [asset]);

  if (!asset) return null;

  const canWrite = role === 'ADMIN' || role === 'STAFF';
  const assetMap = new Map(db.ASSETS.map((a) => [a.ASSET_ID, a]));

  const tabs: Array<{ id: DetailTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Ringkasan & Spec', icon: ShieldCheck },
    { id: 'relations', label: `Relasi (${relations.length})`, icon: Link2 },
    { id: 'documents', label: `Dokumen (${documents.length})`, icon: FileText },
    { id: 'photos', label: `Foto (${photos.length})`, icon: ImageIcon },
    { id: 'qr', label: 'Label QR', icon: QrCode },
    { id: 'history', label: `Histori (${unifiedHistory.length})`, icon: History },
  ];

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-[1px]">
      <div className="w-full max-w-full sm:max-w-3xl bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Drawer Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
              <span className="font-mono font-semibold text-[#0F294A]">{asset.ASSET_CODE}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{asset.ASSET_ID}</span>
              <span aria-hidden="true">·</span>
              <span>{asset.TRACKING_METHOD}</span>
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 mt-1 truncate">
              {asset.ASSET_NAME}
            </h2>
            <div className="text-xs text-slate-500 mt-0.5 truncate">
              {category?.CATEGORY_NAME} · {subcategory?.SUBCATEGORY_NAME}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {canWrite && (
              <button
                type="button"
                onClick={() => onEditAsset(asset)}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
              aria-label="Tutup panel detail"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="px-3 sm:px-6 border-b border-slate-200 bg-slate-50/70 flex items-center gap-1 overflow-x-auto min-w-0 max-w-full">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#0F294A] text-[#0F294A]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Tab Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-6 min-w-0">
          {/* TAB 1: OVERVIEW & SPECS */}
          {activeTab === 'overview' && (
            <>
              {/* Quick Mutation Actions */}
              {canWrite && (
                <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-slate-200">
                  <span className="text-xs font-medium text-slate-500 mr-1">Mutasi Cepat:</span>
                  <button
                    type="button"
                    onClick={() => setMutationMode(mutationMode === 'location' ? 'none' : 'location')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                      mutationMode === 'location'
                        ? 'bg-[#0F294A] text-white border-[#0F294A]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    <span>Pindah Lokasi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMutationMode(mutationMode === 'assignment' ? 'none' : 'assignment')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                      mutationMode === 'assignment'
                        ? 'bg-[#0F294A] text-white border-[#0F294A]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>Serah Terima PIC</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMutationMode(mutationMode === 'status' ? 'none' : 'status')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                      mutationMode === 'status'
                        ? 'bg-[#0F294A] text-white border-[#0F294A]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    <span>Ubah Status</span>
                  </button>
                </div>
              )}

              {/* Inline Mutation Form */}
              {mutationMode !== 'none' && canWrite && (
                <form
                  className="rounded-md border border-slate-300 bg-slate-50 p-4 space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!mutReason.trim()) return;
                    if (mutationMode === 'location') {
                      onQuickMutateLocation(asset, targetLocId, mutReason.trim(), mutNotes.trim());
                    } else if (mutationMode === 'assignment') {
                      onQuickMutateAssignment(
                        asset,
                        targetEmpId,
                        targetDeptId,
                        mutReason.trim(),
                        mutNotes.trim()
                      );
                    } else if (mutationMode === 'status') {
                      onQuickMutateStatus(asset, targetStatus, mutReason.trim(), mutNotes.trim());
                    }
                    setMutationMode('none');
                    setMutReason('');
                    setMutNotes('');
                  }}
                >
                  <div className="text-xs font-semibold text-[#0F294A]">
                    {mutationMode === 'location' && 'Mutasi Lokasi Aset (Auto-log ke ASSET_LOCATION_HISTORY)'}
                    {mutationMode === 'assignment' && 'Serah Terima PIC & Departemen (Auto-log ke ASSET_ASSIGNMENT_HISTORY)'}
                    {mutationMode === 'status' && 'Pembaruan Status Aset (Auto-log ke ASSET_STATUS_HISTORY)'}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {mutationMode === 'location' && (
                      <div className="sm:col-span-2">
                        <label className="block text-xs text-slate-600 mb-1">Lokasi Tujuan</label>
                        <select
                          value={targetLocId}
                          onChange={(e) => setTargetLocId(e.target.value)}
                          required
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                        >
                          <option value="">-- Pilih Lokasi Tujuan --</option>
                          {db.ASSET_LOCATIONS.map((l) => (
                            <option key={l.LOCATION_ID} value={l.LOCATION_ID}>
                              {l.LOCATION_CODE} · {l.LOCATION_NAME}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {mutationMode === 'assignment' && (
                      <>
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Departemen Baru</label>
                          <select
                            value={targetDeptId}
                            onChange={(e) => setTargetDeptId(e.target.value)}
                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                          >
                            <option value="">-- Pilih Departemen --</option>
                            {db.DEPARTMENTS.map((d) => (
                              <option key={d.DEPARTMENT_ID} value={d.DEPARTMENT_ID}>
                                {d.DEPARTMENT_NAME}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Karyawan PIC Baru</label>
                          <select
                            value={targetEmpId}
                            onChange={(e) => setTargetEmpId(e.target.value)}
                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                          >
                            <option value="">-- Tanpa PIC Spesifik --</option>
                            {db.EMPLOYEES.map((emp) => (
                              <option key={emp.EMPLOYEE_ID} value={emp.EMPLOYEE_ID}>
                                {emp.EMPLOYEE_NAME} ({emp.POSITION})
                              </option>
                            ))}
                          </select>
                        </div>
                      </>
                    )}

                    {mutationMode === 'status' && (
                      <div className="sm:col-span-2">
                        <label className="block text-xs text-slate-600 mb-1">Status Operasional Baru</label>
                        <select
                          value={targetStatus}
                          onChange={(e) => setTargetStatus(e.target.value)}
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                        >
                          {[...(db.ASSET_STATUSES ?? [])]
                            .filter((s) => isTruthyString(s.IS_ACTIVE))
                            .sort((a, b) => Number(a.SORT_ORDER || 999) - Number(b.SORT_ORDER || 999))
                            .map((s) => (
                              <option key={s.STATUS_ID} value={s.STATUS_CODE}>
                                {s.STATUS_CODE} — {s.STATUS_NAME}
                              </option>
                            ))}
                          {targetStatus &&
                            !(db.ASSET_STATUSES ?? []).some((s) => s.STATUS_CODE === targetStatus) && (
                              <option value={targetStatus}>{targetStatus}</option>
                            )}
                        </select>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Alasan Mutasi *</label>
                      <input
                        type="text"
                        required
                        value={mutReason}
                        onChange={(e) => setMutReason(e.target.value)}
                        placeholder="Wajib diisi untuk audit trail"
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Catatan Tambahan</label>
                      <input
                        type="text"
                        value={mutNotes}
                        onChange={(e) => setMutNotes(e.target.value)}
                        placeholder="No. BAST / referensi"
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setMutationMode('none')}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965]"
                    >
                      Proses Mutasi
                    </button>
                  </div>
                </form>
              )}

              {/* General Data Key-Value Table */}
              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-3">
                  Informasi Umum (Sheet: ASSETS)
                </h3>
                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4 text-xs border-t border-slate-200 pt-4">
                  <div>
                    <dt className="text-slate-500">Status &amp; Kondisi</dt>
                    <dd className="mt-1 font-medium text-slate-900">
                      {asset.ASSET_STATUS} · {(asset.ASSET_CONDITION || 'BAIK').replace(/_/g, ' ')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Jumlah &amp; Tracking</dt>
                    <dd className="mt-1 font-mono text-slate-900 tabular-nums">
                      {asset.QUANTITY} {asset.UNIT} · {asset.TRACKING_METHOD}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Nilai &amp; Tanggal Perolehan</dt>
                    <dd className="mt-1 font-mono text-slate-900 tabular-nums">
                      {formatIDR(asset.ACQUISITION_PRICE)} · {asset.ACQUISITION_DATE || '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Lokasi Utama</dt>
                    <dd className="mt-1 text-slate-900">
                      {location ? `${location.LOCATION_NAME} (${location.BUILDING || location.CITY_REGENCY || location.LOCATION_CODE})` : '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Departemen</dt>
                    <dd className="mt-1 text-slate-900">{department?.DEPARTMENT_NAME || '-'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Penanggung Jawab (PIC)</dt>
                    <dd className="mt-1 text-slate-900">
                      {employee ? `${employee.EMPLOYEE_NAME} (${employee.POSITION})` : 'Belum ditetapkan'}
                    </dd>
                  </div>
                  <div className="col-span-2 sm:col-span-3">
                    <dt className="text-slate-500">Catatan</dt>
                    <dd className="mt-1 text-slate-700 leading-relaxed">{asset.NOTES || '—'}</dd>
                  </div>
                </dl>
              </div>

              {/* Technical Specifications 1:1 */}
              <div>
                <div className="flex items-baseline justify-between mb-3">
                  <h3 className="text-xs font-semibold text-slate-900">
                    Spesifikasi Teknis 1:1 ({specSheetName})
                  </h3>
                  <span className="font-mono text-[11px] text-slate-500">
                    FK ASSET_ID = {asset.ASSET_ID}
                  </span>
                </div>
                {specRow ? (
                  <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3.5 text-xs border-t border-slate-200 pt-4">
                    {specFields.map((f) => {
                      const val = specRow[f.key];
                      if (!val) return null;
                      return (
                        <div
                          key={f.key}
                          className={f.type === 'textarea' ? 'col-span-2 sm:col-span-3' : ''}
                        >
                          <dt className="text-slate-500">{f.label}</dt>
                          <dd className="mt-0.5 text-slate-900 font-medium break-words">
                            {val}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                ) : (
                  <div className="border border-dashed border-slate-300 rounded-md p-5 text-center text-xs text-slate-500">
                    Spesifikasi teknis pada sheet <span className="font-mono">{specSheetName}</span> belum diisi.
                    {canWrite && ' Klik tombol Edit di atas untuk melengkapi detail teknis.'}
                  </div>
                )}
              </div>
            </>
          )}

          {/* TAB 2: RELATIONS (ASSET_RELATIONS) */}
          {activeTab === 'relations' && (
            <div className="space-y-5">
              {canWrite && (
                <form
                  className="border border-slate-200 rounded-md p-4 bg-slate-50 space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!relOtherAssetId || relOtherAssetId === asset.ASSET_ID) return;
                    const parentId = relDirection === 'child' ? asset.ASSET_ID : relOtherAssetId;
                    const childId = relDirection === 'child' ? relOtherAssetId : asset.ASSET_ID;
                    onAddRelation({
                      RELATION_ID: generateId('REL'),
                      PARENT_ASSET_ID: parentId,
                      CHILD_ASSET_ID: childId,
                      RELATION_TYPE: relType,
                      QUANTITY: relQty || '1',
                      EFFECTIVE_DATE: todayJakartaDate(),
                      END_DATE: '',
                      RELATION_STATUS: 'AKTIF',
                      NOTES: relNotes.trim(),
                    });
                    setRelOtherAssetId('');
                    setRelNotes('');
                  }}
                >
                  <div className="text-xs font-semibold text-slate-900">
                    Tambah Relasi Aset (Sheet: ASSET_RELATIONS)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Posisi Relasi</label>
                      <select
                        value={relDirection}
                        onChange={(e) => setRelDirection(e.target.value as 'child' | 'parent')}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      >
                        <option value="child">Aset ini adalah INDUK dari aset lain</option>
                        <option value="parent">Aset ini adalah ANAK/KOMPONEN dari aset lain</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Aset Terkait *</label>
                      <select
                        required
                        value={relOtherAssetId}
                        onChange={(e) => setRelOtherAssetId(e.target.value)}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      >
                        <option value="">-- Pilih Aset --</option>
                        {db.ASSETS.filter((a) => a.ASSET_ID !== asset.ASSET_ID).map((other) => (
                          <option key={other.ASSET_ID} value={other.ASSET_ID}>
                            {other.ASSET_CODE} · {other.ASSET_NAME}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Tipe Relasi</label>
                      <select
                        value={relType}
                        onChange={(e) => setRelType(e.target.value)}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      >
                        <option value="KOMPONEN">KOMPONEN</option>
                        <option value="SET_MEMBER">ANGGOTA SET</option>
                        <option value="AKSESORI">AKSESORI</option>
                        <option value="TERPASANG_DI">TERPASANG DI</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Jumlah &amp; Catatan</label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={1}
                          value={relQty}
                          onChange={(e) => setRelQty(e.target.value)}
                          className="w-20 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                        />
                        <input
                          type="text"
                          value={relNotes}
                          onChange={(e) => setRelNotes(e.target.value)}
                          placeholder="Keterangan singkat"
                          className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Simpan Relasi</span>
                    </button>
                  </div>
                </form>
              )}

              {relations.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Belum ada relasi induk-anak, set, atau komponen untuk aset ini.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                  {relations.map((rel) => {
                    const isParent = rel.PARENT_ASSET_ID === asset.ASSET_ID;
                    const linkedId = isParent ? rel.CHILD_ASSET_ID : rel.PARENT_ASSET_ID;
                    const linkedAsset = assetMap.get(linkedId);
                    return (
                      <div key={rel.RELATION_ID} className="p-3.5 flex items-center justify-between gap-4 text-xs">
                        <div>
                          <div className="font-medium text-slate-900">
                            {isParent ? 'Memiliki Anak / Komponen:' : 'Bagian dari Induk:'}{' '}
                            <span className="font-mono text-[#0F294A]">
                              {linkedAsset?.ASSET_CODE || linkedId}
                            </span>{' '}
                            — {linkedAsset?.ASSET_NAME || 'Aset tidak ditemukan'}
                          </div>
                          <div className="text-slate-500 mt-0.5">
                            Tipe: {rel.RELATION_TYPE} · Qty: {rel.QUANTITY} · Efektif: {rel.EFFECTIVE_DATE || '-'}
                            {rel.NOTES ? ` · ${rel.NOTES}` : ''}
                          </div>
                        </div>
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => onRemoveRelation(rel.RELATION_ID)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                            title="Hapus relasi"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: DOCUMENTS (ASSET_DOCUMENTS) */}
          {activeTab === 'documents' && (
            <div className="space-y-5">
              {canWrite && (
                <form
                  className="border border-slate-200 rounded-md p-4 bg-slate-50 space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!docName.trim()) return;
                    onAddDocument({
                      DOCUMENT_ID: generateId('DOC'),
                      ASSET_ID: asset.ASSET_ID,
                      DOCUMENT_TYPE: docType,
                      DOCUMENT_NAME: docName.trim(),
                      DOCUMENT_NUMBER: docNumber.trim(),
                      ISSUER: docIssuer.trim(),
                      ISSUE_DATE: formatFromInputDate(docIssueIso),
                      EXPIRY_DATE: formatFromInputDate(docExpiryIso),
                      VERIFICATION_STATUS: 'MENUNGGU_VERIFIKASI',
                      DOCUMENT_FILE_URL: docUrl.trim(),
                      NOTES: '',
                      IS_ACTIVE: 'True',
                    });
                    setDocName('');
                    setDocNumber('');
                    setDocIssuer('');
                    setDocIssueIso('');
                    setDocExpiryIso('');
                    setDocUrl('');
                  }}
                >
                  <div className="text-xs font-semibold text-slate-900">
                    Tambah Dokumen Aset (Sheet: ASSET_DOCUMENTS)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Jenis Dokumen</label>
                      <select
                        value={docType}
                        onChange={(e) => setDocType(e.target.value)}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      >
                        <option value="STNK">STNK / Pajak Kendaraan</option>
                        <option value="BPKB">BPKB</option>
                        <option value="KIR">Buku KIR / Uji Berkala</option>
                        <option value="SERTIFIKAT_KALIBRASI">Sertifikat Kalibrasi</option>
                        <option value="SIO_SIA">SIA / Riksa Uji Disnaker</option>
                        <option value="GARANSI">Kartu Garansi</option>
                        <option value="FAKTUR_PO">Faktur / Invoice Pembelian</option>
                        <option value="MANUAL_BOOK">Manual Book / SOP</option>
                        <option value="LAINNYA">Dokumen Lainnya</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Nama Dokumen *</label>
                      <input
                        type="text"
                        required
                        value={docName}
                        onChange={(e) => setDocName(e.target.value)}
                        placeholder="Contoh: Sertifikat Kalibrasi KAN 2026"
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Nomor Dokumen</label>
                      <input
                        type="text"
                        value={docNumber}
                        onChange={(e) => setDocNumber(e.target.value)}
                        placeholder="No. surat / sertifikat"
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Penerbit (ISSUER)</label>
                      <input
                        type="text"
                        value={docIssuer}
                        onChange={(e) => setDocIssuer(e.target.value)}
                        placeholder="Samsat / Disnaker / Lab Kalibrasi"
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Tanggal Terbit</label>
                      <input
                        type="date"
                        value={docIssueIso}
                        onChange={(e) => setDocIssueIso(e.target.value)}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">
                        Tanggal Berakhir (EXPIRY_DATE)
                      </label>
                      <input
                        type="date"
                        value={docExpiryIso}
                        onChange={(e) => setDocExpiryIso(e.target.value)}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-slate-600 mb-1">
                        Tautan Berkas (URL Google Drive / PDF)
                      </label>
                      <input
                        type="url"
                        value={docUrl}
                        onChange={(e) => setDocUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Simpan Dokumen</span>
                    </button>
                  </div>
                </form>
              )}

              {documents.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Belum ada dokumen legalitas atau sertifikat untuk aset ini.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                  {documents.map((doc) => {
                    const expDate = parseDateFlexible(doc.EXPIRY_DATE);
                    const daysLeft = expDate ? daysUntil(expDate) : null;
                    const expiryStatusText =
                      daysLeft === null
                        ? 'Tanpa batas waktu'
                        : daysLeft < 0
                        ? `Kadaluarsa ${Math.abs(daysLeft)} hari lalu`
                        : daysLeft <= 30
                        ? `Berakhir dalam ${daysLeft} hari`
                        : `Berlaku s/d ${doc.EXPIRY_DATE}`;

                    return (
                      <div key={doc.DOCUMENT_ID} className="p-4 flex items-start justify-between gap-4 text-xs">
                        <div className="space-y-1 min-w-0">
                          <div className="font-medium text-slate-900">
                            {doc.DOCUMENT_NAME}
                          </div>
                          <div className="text-slate-500">
                            {doc.DOCUMENT_TYPE} · No. <span className="font-mono">{doc.DOCUMENT_NUMBER || '-'}</span> · Penerbit: {doc.ISSUER || '-'}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <span
                              className={`font-semibold ${
                                daysLeft !== null && daysLeft < 0
                                  ? 'text-red-700'
                                  : daysLeft !== null && daysLeft <= 30
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {expiryStatusText}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-slate-700">
                              Verifikasi: <span className="font-medium">{doc.VERIFICATION_STATUS || 'MENUNGGU'}</span>
                            </span>
                            {doc.DOCUMENT_FILE_URL && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">·</span>
                                <a
                                  href={doc.DOCUMENT_FILE_URL}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline"
                                >
                                  <span>Buka Berkas</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </>
                            )}
                          </div>
                        </div>

                        {canWrite && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {doc.VERIFICATION_STATUS !== 'TERVERIFIKASI' && (
                              <button
                                type="button"
                                onClick={() => onToggleVerifyDocument(doc.DOCUMENT_ID, 'TERVERIFIKASI')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-emerald-700 border border-emerald-300 rounded hover:bg-emerald-50"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                <span>Verifikasi</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeactivateDocument(doc.DOCUMENT_ID)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                              title="Nonaktifkan dokumen"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: PHOTOS (ASSET_PHOTOS) */}
          {activeTab === 'photos' && (
            <div className="space-y-5">
              {canWrite && (
                <form
                  className="border border-slate-200 rounded-md p-4 bg-slate-50 space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!photoUrl.trim()) return;
                    onAddPhoto({
                      PHOTO_ID: generateId('PHT'),
                      ASSET_ID: asset.ASSET_ID,
                      PHOTO_TYPE: photoType,
                      PHOTO_FILE_URL: photoUrl.trim(),
                      PHOTO_DESCRIPTION: photoDesc.trim(),
                      IS_PRIMARY: photoIsPrimary ? 'True' : 'False',
                      IS_ACTIVE: 'True',
                      NOTES: '',
                    });
                    setPhotoUrl('');
                    setPhotoDesc('');
                  }}
                >
                  <div className="text-xs font-semibold text-slate-900">
                    Tambah Tautan Foto Aset (Sheet: ASSET_PHOTOS)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Tipe Foto</label>
                      <select
                        value={photoType}
                        onChange={(e) => setPhotoType(e.target.value)}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      >
                        <option value="TAMPAK_DEPAN">Tampak Depan</option>
                        <option value="NAMEPLATE_SN">Nameplate / Nomor Seri</option>
                        <option value="KONDISI_FISIK">Kondisi Fisik / Kerusakan</option>
                        <option value="LOKASI_TERPASANG">Lokasi Terpasang</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Deskripsi Singkat</label>
                      <input
                        type="text"
                        value={photoDesc}
                        onChange={(e) => setPhotoDesc(e.target.value)}
                        placeholder="Foto unit saat inspeksi"
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-slate-600 mb-1">URL Gambar Foto *</label>
                      <input
                        type="url"
                        required
                        value={photoUrl}
                        onChange={(e) => setPhotoUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={photoIsPrimary}
                        onChange={(e) => setPhotoIsPrimary(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-[#0F294A]"
                      />
                      <span>Jadikan foto utama (maksimal 1 foto utama aktif per aset)</span>
                    </label>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Simpan Foto</span>
                    </button>
                  </div>
                </form>
              )}

              {photos.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Belum ada foto terdokumentasi untuk aset ini.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {photos.map((photo) => {
                    const isPrimary = isTruthyString(photo.IS_PRIMARY);
                    const isBroken = brokenPhotoIds.has(photo.PHOTO_ID);
                    return (
                      <div
                        key={photo.PHOTO_ID}
                        className="border border-slate-200 rounded-md overflow-hidden bg-white"
                      >
                        <div className="aspect-[4/3] bg-slate-100 flex items-center justify-center overflow-hidden">
                          {photo.PHOTO_FILE_URL && !isBroken ? (
                            <img
                              src={photo.PHOTO_FILE_URL}
                              alt={photo.PHOTO_DESCRIPTION || asset.ASSET_NAME}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenPhotoIds((prev) => new Set(prev).add(photo.PHOTO_ID))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="flex flex-col items-center gap-2 text-slate-400 px-4 text-center">
                              <ImageIcon className="h-7 w-7" />
                              <span className="text-xs">Pratinjau gambar tidak tersedia</span>
                            </div>
                          )}
                        </div>
                        <div className="p-3 space-y-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-900 truncate">
                              {photo.PHOTO_DESCRIPTION || photo.PHOTO_TYPE}
                            </span>
                            {isPrimary && (
                              <span className="text-[11px] font-semibold text-[#0F294A] shrink-0">
                                Foto Utama
                              </span>
                            )}
                          </div>
                          <div className="text-slate-500">
                            {photo.PHOTO_TYPE} · {photo.UPLOAD_DATE || '-'}
                          </div>
                          {canWrite && (
                            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                              {!isPrimary ? (
                                <button
                                  type="button"
                                  onClick={() => onSetPrimaryPhoto(asset.ASSET_ID, photo.PHOTO_ID)}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8] hover:underline"
                                >
                                  <Star className="h-3 w-3" />
                                  <span>Set Foto Utama</span>
                                </button>
                              ) : (
                                <span className="text-[11px] text-slate-400">Aktif sebagai utama</span>
                              )}
                              <button
                                type="button"
                                onClick={() => onDeactivatePhoto(photo.PHOTO_ID)}
                                className="text-[11px] text-red-600 hover:underline"
                              >
                                Hapus
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: QR CODE LABEL */}
          {activeTab === 'qr' && (
            <div className="flex flex-col items-center py-6 space-y-5">
              <div className="w-full max-w-sm border border-slate-300 rounded-md p-5 bg-white text-center space-y-3">
                <div className="text-[11px] font-semibold tracking-wider text-[#0F294A] border-b border-slate-200 pb-2">
                  INVENTARIS ASET PERUSAHAAN
                </div>
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt={`QR Code ${asset.ASSET_CODE}`}
                    className="mx-auto h-44 w-44"
                  />
                )}
                <div className="space-y-1">
                  <div className="font-mono text-base font-bold text-slate-900">
                    {asset.ASSET_CODE}
                  </div>
                  <div className="text-xs font-medium text-slate-800">{asset.ASSET_NAME}</div>
                  <div className="text-[11px] text-slate-500">
                    {category?.CATEGORY_NAME} · {location?.LOCATION_NAME || '-'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onPrintSingleQr(asset.ASSET_ID)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965]"
              >
                <Printer className="h-4 w-4" />
                <span>Buka di Pusat Cetak Label QR</span>
              </button>
            </div>
          )}

          {/* TAB 6: UNIFIED HISTORY */}
          {activeTab === 'history' && (
            <div className="space-y-3">
              {unifiedHistory.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Belum ada catatan histori perubahan untuk aset ini.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                  {unifiedHistory.map((item) => (
                    <div key={item.id} className="p-3.5 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-semibold text-[#0F294A]">{item.type}</span>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {item.timestamp || '-'}
                        </span>
                      </div>
                      <div className="text-slate-900 font-medium">{item.summary}</div>
                      <div className="text-slate-500">
                        Alasan: {item.reason || '—'} · Oleh: <span className="font-mono">{item.actor || '-'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
