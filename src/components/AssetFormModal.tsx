import React, { useMemo, useRef, useState } from 'react';
import { ArrowDown, Layers, RefreshCw, Save, X } from 'lucide-react';
import {
  getSpecFieldsForSheet,
  SPEC_FIELD_GROUP_ORDER,
  SpecFieldDef,
  SpecFieldGroup,
} from '../data/sheetSchemas';
import {
  AssetRecord,
  DatabaseState,
  SpecRecord,
  TrackingMethod,
} from '../types/inventory';
import {
  formatFromInputDate,
  formatToInputDate,
  generateId,
  generateNextAssetCode,
  isTruthyString,
  todayJakartaDate,
} from '../utils/formatters';

interface AssetFormModalProps {
  db: DatabaseState;
  editingAsset: AssetRecord | null;
  onClose: () => void;
  onSubmit: (payload: {
    asset: AssetRecord;
    specSheetName: string;
    specRecord: SpecRecord;
    changeReason: string;
    isEdit: boolean;
  }) => void;
}

export const AssetFormModal: React.FC<AssetFormModalProps> = ({
  db,
  editingAsset,
  onClose,
  onSubmit,
}) => {
  const isEdit = Boolean(editingAsset);
  const specSectionRef = useRef<HTMLDivElement | null>(null);
  const defaultCat = editingAsset?.CATEGORY_ID || db.ASSET_CATEGORIES[0]?.CATEGORY_ID || 'CAT001';

  const initialSubcats = db.ASSET_SUBCATEGORIES.filter((s) => s.CATEGORY_ID === defaultCat);
  const defaultSubcat = editingAsset?.SUBCATEGORY_ID || initialSubcats[0]?.SUBCATEGORY_ID || '';

  const [assetCode, setAssetCode] = useState(() =>
    editingAsset?.ASSET_CODE ||
    generateNextAssetCode(db, defaultCat, defaultSubcat, editingAsset?.ASSET_ID)
  );
  const [isCodeManual, setIsCodeManual] = useState<boolean>(Boolean(editingAsset));
  const [assetName, setAssetName] = useState(editingAsset?.ASSET_NAME || '');
  const [categoryId, setCategoryId] = useState(defaultCat);
  const [subcategoryId, setSubcategoryId] = useState(defaultSubcat);
  const [trackingMethod, setTrackingMethod] = useState<TrackingMethod>(
    (editingAsset?.TRACKING_METHOD as TrackingMethod) || 'INDIVIDUAL'
  );
  const [quantity, setQuantity] = useState(editingAsset?.QUANTITY || '1');
  const [unit, setUnit] = useState(editingAsset?.UNIT || 'Unit');
  const [acquisitionDateIso, setAcquisitionDateIso] = useState(
    formatToInputDate(editingAsset?.ACQUISITION_DATE) || formatToInputDate(todayJakartaDate())
  );
  const [acquisitionPrice, setAcquisitionPrice] = useState(editingAsset?.ACQUISITION_PRICE || '0');
  const [locationId, setLocationId] = useState(
    editingAsset?.LOCATION_ID || db.ASSET_LOCATIONS[0]?.LOCATION_ID || ''
  );
  const [departmentId, setDepartmentId] = useState(
    editingAsset?.DEPARTMENT_ID || db.DEPARTMENTS[0]?.DEPARTMENT_ID || ''
  );
  const activeConditions = useMemo(() => {
    const list = [...(db.ASSET_CONDITIONS ?? [])]
      .filter((c) => isTruthyString(c.IS_ACTIVE))
      .sort((a, b) => Number(a.SORT_ORDER || 999) - Number(b.SORT_ORDER || 999));
    return list;
  }, [db.ASSET_CONDITIONS]);

  const activeStatuses = useMemo(() => {
    const list = [...(db.ASSET_STATUSES ?? [])]
      .filter((s) => isTruthyString(s.IS_ACTIVE))
      .sort((a, b) => Number(a.SORT_ORDER || 999) - Number(b.SORT_ORDER || 999));
    return list;
  }, [db.ASSET_STATUSES]);

  const [employeeId, setEmployeeId] = useState(editingAsset?.EMPLOYEE_ID || '');
  const [assetCondition, setAssetCondition] = useState(
    editingAsset?.ASSET_CONDITION || activeConditions[0]?.CONDITION_CODE || 'BAIK'
  );
  const [assetStatus, setAssetStatus] = useState(
    editingAsset?.ASSET_STATUS || activeStatuses[0]?.STATUS_CODE || 'AKTIF'
  );
  const [notes, setNotes] = useState(editingAsset?.NOTES || '');
  const [changeReason, setChangeReason] = useState(
    isEdit ? 'Pembaruan data inventaris & spesifikasi teknis' : 'Pencatatan aset baru'
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const codePrefix = db.COMPANY_PROFILE?.ASSET_CODE_PREFIX?.trim() || 'INV';

  const selectedCategory = useMemo(
    () => db.ASSET_CATEGORIES.find((c) => c.CATEGORY_ID === categoryId),
    [db.ASSET_CATEGORIES, categoryId]
  );

  const specSheetName = selectedCategory?.SPEC_SHEET_NAME || 'ASSET_APAR';
  const specFields = useMemo(() => getSpecFieldsForSheet(specSheetName), [specSheetName]);

  const groupedSpecFields = useMemo(() => {
    const map = new Map<SpecFieldGroup, SpecFieldDef[]>();
    for (const field of specFields) {
      const list = map.get(field.group) ?? [];
      list.push(field);
      map.set(field.group, list);
    }
    return SPEC_FIELD_GROUP_ORDER.map((groupName) => ({
      groupName,
      fields: map.get(groupName) ?? [],
    })).filter((g) => g.fields.length > 0);
  }, [specFields]);

  // Hydrate existing 1:1 spec row when editing
  const [specValues, setSpecValues] = useState<Record<string, string>>(() => {
    if (!editingAsset) return {};
    const existingRows = db.specs[specSheetName] ?? [];
    const matched = existingRows.find((r) => r.ASSET_ID === editingAsset.ASSET_ID);
    return matched ? { ...matched } : {};
  });

  const subcategoriesForSelectedCat = useMemo(
    () => db.ASSET_SUBCATEGORIES.filter((s) => s.CATEGORY_ID === categoryId),
    [db.ASSET_SUBCATEGORIES, categoryId]
  );

  const selectedSubcategory = useMemo(
    () => db.ASSET_SUBCATEGORIES.find((s) => s.SUBCATEGORY_ID === subcategoryId),
    [db.ASSET_SUBCATEGORIES, subcategoryId]
  );

  const assetCodePlaceholder = useMemo(() => {
    const catSeg = selectedCategory?.CATEGORY_CODE || 'KAT';
    const subSeg = selectedSubcategory?.SUBCATEGORY_CODE
      ? `-${selectedSubcategory.SUBCATEGORY_CODE}`
      : '';
    return `Contoh: ${codePrefix}-${catSeg}${subSeg}-001`;
  }, [codePrefix, selectedCategory, selectedSubcategory]);

  const assetNamePlaceholder = useMemo(() => {
    const subName = selectedSubcategory?.SUBCATEGORY_NAME?.trim() || '';
    const catName = selectedCategory?.CATEGORY_NAME?.trim() || '';
    const catCode = (selectedCategory?.CATEGORY_CODE || '').trim().toUpperCase();
    const baseName = subName || catName || 'Aset Perusahaan';

    const suffixByCategory: Record<string, string> = {
      APAR: '6 Kg — Area Gudang',
      VEHICLES: 'B 1234 ABC — Operasional',
      COOLING: '2 PK — Ruang Kerja',
      MACHINES: 'Line Produksi 1',
      GENERATORS: '100 kVA — Ruang Genset',
      GOODS_LIFTS: 'Kapasitas 1000 Kg — Gedung Utama',
      PASSENGER_LIFTS: 'Kapasitas 8 Orang — Gedung Utama',
      WORKSHOP_TOOLS: 'Heavy Duty — Workshop',
      UTILITY: 'Unit 01 — Ruang Utilitas',
      WAREHOUSE_HANDLING: 'Kapasitas 2 Ton — Gudang Utama',
      CLEANING: 'Unit 01 — Area Operasional',
      FIRE_PROTECTION: 'Zona Lantai 1',
      WEIGHING: 'Kapasitas 150 Kg — Area QC',
      LAB_QC: 'Unit 01 — Laboratorium QC',
      ELECTRICAL: '3 Phase — Ruang Panel',
      AIR_TREATMENT: 'Unit 01 — Ruang Produksi',
      IT_EQUIPMENT: 'Unit 01 — Divisi Operasional',
      IT_COMPONENTS: 'Unit 01 — Server / PC Kantor',
      SECURITY: 'Titik Pintu Masuk Utama',
      DIGITAL_CAMERAS: 'Unit 01 — Tim Dokumentasi',
      MOBILE_DEVICES: 'Unit 01 — Operasional Lapangan',
      FURNITURE: 'Unit 01 — Ruang Kantor',
      ELECTRONICS: 'Unit 01 — Ruang Operasional',
      OFFICE_EQUIPMENT: 'Unit 01 — Ruang Administrasi',
      BUILDING_FACILITIES: 'Area Pintu Gerbang Utama',
    };

    const suffix = suffixByCategory[catCode] || 'Unit 01';
    return `Contoh: ${baseName} ${suffix}`;
  }, [selectedCategory, selectedSubcategory]);

  const handleCategoryChange = (newCatId: string) => {
    setCategoryId(newCatId);
    const matchingSubs = db.ASSET_SUBCATEGORIES.filter((s) => s.CATEGORY_ID === newCatId);
    const nextSubId = matchingSubs[0]?.SUBCATEGORY_ID || '';
    setSubcategoryId(nextSubId);

    if (!isCodeManual) {
      setAssetCode(generateNextAssetCode(db, newCatId, nextSubId, editingAsset?.ASSET_ID));
    }

    // Reset spec values if switching to a different category spec sheet
    const newCat = db.ASSET_CATEGORIES.find((c) => c.CATEGORY_ID === newCatId);
    if (newCat && editingAsset) {
      const existing = (db.specs[newCat.SPEC_SHEET_NAME] ?? []).find(
        (r) => r.ASSET_ID === editingAsset.ASSET_ID
      );
      setSpecValues(existing ? { ...existing } : {});
    } else {
      setSpecValues({});
    }
  };

  const handleSubcategoryChange = (newSubId: string) => {
    setSubcategoryId(newSubId);
    if (!isCodeManual) {
      setAssetCode(generateNextAssetCode(db, categoryId, newSubId, editingAsset?.ASSET_ID));
    }
  };

  const handleRegenerateAssetCode = () => {
    setIsCodeManual(false);
    setAssetCode(generateNextAssetCode(db, categoryId, subcategoryId, editingAsset?.ASSET_ID));
  };

  const handleTrackingChange = (method: TrackingMethod) => {
    setTrackingMethod(method);
    if (method === 'INDIVIDUAL') {
      setQuantity('1');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const trimmedCode = assetCode.trim();
    const trimmedName = assetName.trim();

    if (!trimmedCode || !trimmedName) {
      setValidationError('Kode Aset dan Nama Aset wajib diisi.');
      return;
    }

    // Rule: ASSET_CODE unique in ASSETS
    const duplicateCode = db.ASSETS.find(
      (a) =>
        a.ASSET_CODE.trim().toLowerCase() === trimmedCode.toLowerCase() &&
        a.ASSET_ID !== editingAsset?.ASSET_ID
    );
    if (duplicateCode) {
      setValidationError(
        `Kode aset "${trimmedCode}" sudah digunakan oleh ${duplicateCode.ASSET_NAME} (${duplicateCode.ASSET_ID}).`
      );
      return;
    }

    // Rule: TRACKING_METHOD = INDIVIDUAL requires QUANTITY = 1
    const qtyNum = Number(quantity);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setValidationError('Jumlah (QUANTITY) harus lebih besar dari 0.');
      return;
    }
    if (trackingMethod === 'INDIVIDUAL' && qtyNum !== 1) {
      setValidationError('Untuk metode tracking INDIVIDUAL, QUANTITY wajib bernilai 1.');
      return;
    }

    // Rule: SUBCATEGORY_ID must match CATEGORY_ID
    const validSub = subcategoriesForSelectedCat.find((s) => s.SUBCATEGORY_ID === subcategoryId);
    if (!validSub) {
      setValidationError('Subkategori tidak cocok dengan kategori yang dipilih.');
      return;
    }

    const assetId = editingAsset?.ASSET_ID || generateId('AST');
    const asset: AssetRecord = {
      ASSET_ID: assetId,
      ASSET_CODE: trimmedCode,
      ASSET_NAME: trimmedName,
      CATEGORY_ID: categoryId,
      SUBCATEGORY_ID: subcategoryId,
      TRACKING_METHOD: trackingMethod,
      QUANTITY: trackingMethod === 'INDIVIDUAL' ? '1' : String(qtyNum),
      UNIT: unit.trim() || 'Unit',
      ACQUISITION_DATE: formatFromInputDate(acquisitionDateIso),
      ACQUISITION_PRICE: String(Math.max(0, Number(acquisitionPrice) || 0)),
      LOCATION_ID: locationId,
      DEPARTMENT_ID: departmentId,
      EMPLOYEE_ID: employeeId,
      ASSET_CONDITION: assetCondition,
      ASSET_STATUS: assetStatus,
      NOTES: notes.trim(),
      IS_ACTIVE:
        assetStatus.trim().toUpperCase() === 'DIHAPUSBUKUKAN'
          ? 'False'
          : editingAsset?.IS_ACTIVE || 'True',
      CREATED_AT: editingAsset?.CREATED_AT || '',
      CREATED_BY: editingAsset?.CREATED_BY || '',
      UPDATED_AT: '',
      UPDATED_BY: '',
    };

    const cleanSpec: SpecRecord = {
      ASSET_ID: assetId,
      CREATED_AT: specValues.CREATED_AT || '',
      CREATED_BY: specValues.CREATED_BY || '',
      UPDATED_AT: '',
      UPDATED_BY: '',
    };

    for (const f of specFields) {
      cleanSpec[f.key] = (specValues[f.key] ?? '').trim();
    }

    onSubmit({
      asset,
      specSheetName,
      specRecord: cleanSpec,
      changeReason: changeReason.trim() || (isEdit ? 'Pembaruan data aset' : 'Pencatatan aset baru'),
      isEdit,
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-4xl max-h-[94vh] sm:max-h-[92vh] flex flex-col rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start sm:items-center justify-between gap-3 border-b border-slate-200 px-4 sm:px-6 py-3.5 sm:py-4 bg-white">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              {isEdit ? `Edit Aset · ${editingAsset?.ASSET_CODE}` : 'Penambahan Aset Inventaris Baru'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 break-words">
              Kategori aktif:{' '}
              <span className="font-semibold text-[#0F294A]">
                {selectedCategory?.CATEGORY_NAME || categoryId}
              </span>{' '}
              · Sheet <span className="font-mono">ASSETS</span> &amp;{' '}
              <span className="font-mono text-[#0F294A] break-all">{specSheetName}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors shrink-0"
            aria-label="Tutup form"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form id="asset-master-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-6 sm:space-y-7">
          {validationError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              {validationError}
            </div>
          )}

          {/* Section 01: Pemilihan Kategori & Subkategori (First Step so users know what they're inputting) */}
          <div className="space-y-4">
            <div className="border-b border-slate-200 pb-2">
              <h3 className="text-sm font-semibold text-[#0F294A]">
                01. Pilih Kategori &amp; Subkategori Aset
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tentukan kategori aset terlebih dahulu agar judul &amp; bidang spesifikasi teknis pada Bagian 04 otomatis menyesuaikan jenis aset.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-800">
                    Kategori Aset (25 Kategori Standar) *
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">CATEGORY_ID</span>
                </div>
                <select
                  value={categoryId}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                >
                  {db.ASSET_CATEGORIES.map((c) => (
                    <option key={c.CATEGORY_ID} value={c.CATEGORY_ID}>
                      {c.CATEGORY_CODE} · {c.CATEGORY_NAME}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-800">
                    Subkategori Aset *
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">SUBCATEGORY_ID</span>
                </div>
                <select
                  value={subcategoryId}
                  onChange={(e) => handleSubcategoryChange(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                >
                  {subcategoriesForSelectedCat.map((s) => (
                    <option key={s.SUBCATEGORY_ID} value={s.SUBCATEGORY_ID}>
                      {s.SUBCATEGORY_CODE} · {s.SUBCATEGORY_NAME}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Active category confirmation bar */}
            <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-700">
                Formulir teknis aktif untuk{' '}
                <span className="font-semibold text-[#0F294A]">
                  {selectedCategory?.CATEGORY_NAME || categoryId}
                </span>{' '}
                (<span className="font-mono text-slate-600">{specFields.length} bidang input</span> pada sheet{' '}
                <span className="font-mono text-slate-600">{specSheetName}</span>)
              </div>
              <button
                type="button"
                onClick={() =>
                  specSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
              >
                <span>Lihat Bidang Spesifikasi</span>
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Section 02: Identitas & Jumlah Aset */}
          <div className="space-y-4">
            <div className="border-b border-slate-200 pb-2">
              <h3 className="text-sm font-semibold text-[#0F294A]">
                02. Identitas &amp; Jumlah Aset
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Kode inventaris unik, nama barang/perangkat, metode tracking, dan jumlah unit.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-800">
                    Kode Aset (Otomatis) *
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">ASSET_CODE</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    required
                    value={assetCode}
                    onChange={(e) => {
                      setAssetCode(e.target.value);
                      setIsCodeManual(true);
                    }}
                    placeholder={assetCodePlaceholder}
                    className="w-full min-w-0 rounded-md border border-slate-300 bg-slate-50/70 px-3 py-2 text-sm font-mono text-slate-900 focus:bg-white focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                  />
                  <button
                    type="button"
                    onClick={handleRegenerateAssetCode}
                    title="Buat ulang kode otomatis sesuai kategori & subkategori"
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Auto</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Format otomatis:{' '}
                  <span className="font-mono text-slate-700">
                    {codePrefix}-{selectedCategory?.CATEGORY_CODE || 'KAT'}
                    {selectedSubcategory?.SUBCATEGORY_CODE
                      ? `-${selectedSubcategory.SUBCATEGORY_CODE}`
                      : ''}
                    -NNN
                  </span>
                </p>
              </div>

              <div className="sm:col-span-2">
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-800">
                    Nama Aset *
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">ASSET_NAME</span>
                </div>
                <input
                  type="text"
                  required
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  placeholder={assetNamePlaceholder}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-800">
                    Metode Pencatatan (Tracking) *
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">TRACKING_METHOD</span>
                </div>
                <select
                  value={trackingMethod}
                  onChange={(e) => handleTrackingChange(e.target.value as TrackingMethod)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                >
                  <option value="INDIVIDUAL">INDIVIDUAL (Wajib Qty = 1)</option>
                  <option value="SET">SET (Paket Komponen)</option>
                  <option value="GROUP">GROUP (Kolektif / Massal)</option>
                </select>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-800">
                    Jumlah / Kuantitas *
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">QUANTITY</span>
                </div>
                <input
                  type="number"
                  min={1}
                  required
                  disabled={trackingMethod === 'INDIVIDUAL'}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-800">
                    Satuan Barang
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">UNIT</span>
                </div>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="Unit / Set / Pcs / Lot"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 03: Perolehan, Penempatan, Penanggung Jawab & Status */}
          <div className="space-y-4">
            <div className="border-b border-slate-200 pb-2">
              <h3 className="text-sm font-semibold text-[#0F294A]">
                03. Perolehan, Penempatan, PIC &amp; Status Operasional
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Nilai pembelian, lokasi fisik penempatan, departemen pemilik, penanggung jawab, dan kondisi aset saat ini.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-800">
                    Tanggal Perolehan
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">ACQUISITION_DATE</span>
                </div>
                <input
                  type="date"
                  value={acquisitionDateIso}
                  onChange={(e) => setAcquisitionDateIso(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-800">
                    Nilai Perolehan (Rp / IDR)
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">ACQUISITION_PRICE</span>
                </div>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={acquisitionPrice}
                  onChange={(e) => setAcquisitionPrice(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-800">
                    Lokasi Penempatan Utama
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">LOCATION_ID</span>
                </div>
                <select
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                >
                  <option value="">-- Pilih Lokasi --</option>
                  {db.ASSET_LOCATIONS.map((l) => (
                    <option key={l.LOCATION_ID} value={l.LOCATION_ID}>
                      {l.LOCATION_CODE} · {l.LOCATION_NAME}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-800">
                    Departemen Pemilik
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">DEPARTMENT_ID</span>
                </div>
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                >
                  <option value="">-- Pilih Departemen --</option>
                  {db.DEPARTMENTS.map((d) => (
                    <option key={d.DEPARTMENT_ID} value={d.DEPARTMENT_ID}>
                      {d.DEPARTMENT_CODE} · {d.DEPARTMENT_NAME}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-800">
                    Penanggung Jawab / PIC (Opsional)
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">EMPLOYEE_ID</span>
                </div>
                <select
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                >
                  <option value="">-- Tanpa PIC Spesifik --</option>
                  {db.EMPLOYEES.map((emp) => (
                    <option key={emp.EMPLOYEE_ID} value={emp.EMPLOYEE_ID}>
                      {emp.EMPLOYEE_CODE} · {emp.EMPLOYEE_NAME}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-800">
                    Kondisi Fisik Aset
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">ASSET_CONDITION</span>
                </div>
                <select
                  value={assetCondition}
                  onChange={(e) => setAssetCondition(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                >
                  {activeConditions.map((c) => (
                    <option key={c.CONDITION_ID} value={c.CONDITION_CODE}>
                      {c.CONDITION_CODE} — {c.CONDITION_NAME}
                    </option>
                  ))}
                  {assetCondition &&
                    !activeConditions.some((c) => c.CONDITION_CODE === assetCondition) && (
                      <option value={assetCondition}>{assetCondition}</option>
                    )}
                </select>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-800">
                    Status Operasional Aset
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">ASSET_STATUS</span>
                </div>
                <select
                  value={assetStatus}
                  onChange={(e) => setAssetStatus(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                >
                  {activeStatuses.map((s) => (
                    <option key={s.STATUS_ID} value={s.STATUS_CODE}>
                      {s.STATUS_CODE} — {s.STATUS_NAME}
                    </option>
                  ))}
                  {assetStatus &&
                    !activeStatuses.some((s) => s.STATUS_CODE === assetStatus) && (
                      <option value={assetStatus}>{assetStatus}</option>
                    )}
                </select>
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-800">
                    Catatan Umum Aset
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">NOTES</span>
                </div>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Catatan tambahan terkait pengadaan, lokasi spesifik, atau kelengkapan..."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 04: Dynamic 1:1 Category Specifications Grouped by Section Headings */}
          <div ref={specSectionRef} className="space-y-5 scroll-mt-4">
            <div className="border-b border-slate-200 pb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#0F294A] flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[#0F294A]" />
                  <span>
                    04. Spesifikasi Teknis Khusus · {selectedCategory?.CATEGORY_NAME}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Bidang input di bawah otomatis menyesuaikan kategori yang Anda pilih di Bagian 01 dan disimpan ke sheet{' '}
                  <span className="font-mono text-slate-700">{specSheetName}</span> ({specFields.length} kolom spesifikasi).
                </p>
              </div>
            </div>

            <div className="space-y-5">
              {groupedSpecFields.map(({ groupName, fields }) => (
                <div key={groupName} className="space-y-3">
                  <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2">
                    <h4 className="text-xs font-semibold text-[#0F294A]">
                      {groupName}
                    </h4>
                    <span className="text-[11px] font-mono text-slate-500">
                      {fields.length} bidang
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {fields.map((field) => {
                      const rawVal = specValues[field.key] ?? '';
                      if (field.type === 'textarea') {
                        return (
                          <div key={field.key} className="sm:col-span-2 lg:col-span-3">
                            <div className="flex items-baseline justify-between gap-2 mb-1">
                              <label className="block text-xs font-semibold text-slate-800">
                                {field.label}
                              </label>
                              <span className="text-[10px] font-mono text-slate-400">{field.key}</span>
                            </div>
                            <textarea
                              rows={2}
                              value={rawVal}
                              onChange={(e) =>
                                setSpecValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                              }
                              placeholder={field.placeholder}
                              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                            />
                          </div>
                        );
                      }

                      if (field.type === 'select' && field.options) {
                        return (
                          <div key={field.key}>
                            <div className="flex items-baseline justify-between gap-2 mb-1">
                              <label className="block text-xs font-semibold text-slate-800">
                                {field.label}
                              </label>
                              <span className="text-[10px] font-mono text-slate-400 truncate max-w-[110px]" title={field.key}>
                                {field.key}
                              </span>
                            </div>
                            <select
                              value={rawVal}
                              onChange={(e) =>
                                setSpecValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                              }
                              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                            >
                              <option value="">-- Pilih {field.label} --</option>
                              {field.options.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      }

                      if (field.type === 'date') {
                        return (
                          <div key={field.key}>
                            <div className="flex items-baseline justify-between gap-2 mb-1">
                              <label className="block text-xs font-semibold text-slate-800">
                                {field.label}
                              </label>
                              <span className="text-[10px] font-mono text-slate-400 truncate max-w-[110px]" title={field.key}>
                                {field.key}
                              </span>
                            </div>
                            <input
                              type="date"
                              value={formatToInputDate(rawVal)}
                              onChange={(e) =>
                                setSpecValues((prev) => ({
                                  ...prev,
                                  [field.key]: formatFromInputDate(e.target.value),
                                }))
                              }
                              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                            />
                          </div>
                        );
                      }

                      return (
                        <div key={field.key}>
                          <div className="flex items-baseline justify-between gap-2 mb-1">
                            <label className="block text-xs font-semibold text-slate-800">
                              {field.label}
                            </label>
                            <span className="text-[10px] font-mono text-slate-400 truncate max-w-[110px]" title={field.key}>
                              {field.key}
                            </span>
                          </div>
                          <input
                            type="text"
                            value={rawVal}
                            onChange={(e) =>
                              setSpecValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                            }
                            placeholder={field.placeholder}
                            className={`w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none ${
                              field.type === 'number' || field.key.includes('SERIAL') || field.key.includes('IMEI')
                                ? 'font-mono tabular-nums'
                                : ''
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 05: Audit Trail Reason */}
          <div className="space-y-3 border-t border-slate-200 pt-5">
            <div>
              <h3 className="text-sm font-semibold text-[#0F294A]">
                05. Catatan Audit (Riwayat Perubahan)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tercatat otomatis pada sheet <span className="font-mono">ASSET_HISTORY</span> untuk keperluan audit inventaris.
              </p>
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <label className="block text-xs font-semibold text-slate-800">
                  Alasan Pencatatan / Perubahan *
                </label>
                <span className="text-[10px] font-mono text-slate-400">CHANGE_REASON</span>
              </div>
              <input
                type="text"
                required
                value={changeReason}
                onChange={(e) => setChangeReason(e.target.value)}
                placeholder="Contoh: Pengadaan baru Q4 2026 / Pembaruan hasil servis berkala"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 border-t border-slate-200 bg-slate-50 px-4 sm:px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 sm:py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors text-center"
          >
            Batal
          </button>
          <button
            type="submit"
            form="asset-master-form"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] transition-colors"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{isEdit ? 'Simpan Perubahan Aset' : 'Simpan Aset Baru'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

