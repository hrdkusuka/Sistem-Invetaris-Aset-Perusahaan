import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_SUBCATEGORIES,
  FIELD_DICTIONARY_ROWS,
  PETUNJUK_ROWS,
} from '../data/categoriesAndSubcategories';
import {
  ALL_SHEET_NAMES_ORDERED,
  getExcelSafeTabName,
  getHeadersForSheet,
  getLogicalSheetName,
  getSpecFieldsForSheet,
  SPEC_FIELD_GROUP_ORDER,
  SPEC_SHEET_HEADERS,
  SpecFieldDef,
} from '../data/sheetSchemas';
import {
  CategoryRecord,
  DatabaseState,
  SpecRecord,
  SubcategoryRecord,
} from '../types/inventory';
import { isTruthyString, parseNumericValue, todayJakartaDate } from '../utils/formatters';

export interface ExcelImportPreview {
  fileName: string;
  matchedSheets: Array<{ logicalName: string; tabName: string; rowCount: number }>;
  ignoredSheets: string[];
  warnings: string[];
  parsedUpdates: Array<{ logicalName: string; rows: Array<Record<string, string>> }>;
}

export interface AssetTemplateColumnDef {
  key: string;
  label: string;
  section: string;
  required: boolean;
  exampleValue: string;
  dropdownSourceLabel?: string;
  dropdownRefHeader?: string;
  dropdownRefRangePreview?: string;
  dropdownOptions?: string[];
  allowCustomValue?: boolean;
  minWidth?: number;
  maxWidth?: number;
  width: number;
}

export interface AssetTemplateExportOptions {
  mode: 'single' | 'all';
  categoryId?: string;
  subcategoryId?: string;
  includeExampleRow?: boolean;
  includeGuideSheet?: boolean;
}

const EXAMPLE_SUFFIX_BY_CATEGORY: Record<string, string> = {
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
  AUDIO_VISUAL: 'Ruang Rapat Utama',
  FURNITURE: 'Ruang Kerja Lantai 2',
  PANTRY_CANTEEN: 'Area Pantry Kantor',
  OFFICE_SUPPLIES: 'Unit 01 — Administrasi',
  BUILDING_FIXTURES: 'Area Gedung Utama',
};

const STANDARD_UNIT_OPTIONS = [
  'Unit',
  'Set',
  'Pcs',
  'Buah',
  'Lot',
  'Paket',
  'Box',
  'Pasang',
  'Roll',
  'Meter',
];

const TRACKING_METHOD_OPTIONS = ['INDIVIDUAL', 'SET', 'GROUP'];

/**
 * Formats a master data option cleanly so users can recognize both ID/Code and Name in Excel dropdowns.
 */
function formatMasterChoice(idOrCode: string, name?: string, secondaryCode?: string): string {
  const cleanId = (idOrCode || '').trim();
  const cleanName = (name || '').trim();
  const cleanSec = (secondaryCode || '').trim();
  if (!cleanId) return cleanName;
  if (cleanSec && cleanSec !== cleanId && cleanName) {
    return `${cleanId} | ${cleanSec} — ${cleanName}`;
  }
  if (cleanName && cleanName !== cleanId) {
    return `${cleanId} | ${cleanName}`;
  }
  return cleanId;
}

/**
 * Computes neat, readable Excel column widths (wch) from a 2D array of cell strings.
 * Prevents truncated headers, ### dates/numbers, and cramped notes columns.
 */
export function computeNeatColumnWidths(
  aoa: string[][],
  columnOverrides?: Array<{ minWidth?: number; maxWidth?: number }>
): Array<{ wch: number }> {
  if (aoa.length === 0) return [];
  const colCount = Math.max(...aoa.map((row) => row.length));
  const cols: Array<{ wch: number }> = [];

  for (let c = 0; c < colCount; c++) {
    let maxLen = 10;
    for (let r = 0; r < aoa.length; r++) {
      const raw = aoa[r]?.[c] ?? '';
      const lines = String(raw).split(/\r?\n/);
      for (const line of lines) {
        if (line.length > maxLen) {
          maxLen = line.length;
        }
      }
    }
    const minW = columnOverrides?.[c]?.minWidth ?? 16;
    const maxW = columnOverrides?.[c]?.maxWidth ?? 48;
    const padded = maxLen + 5;
    cols.push({ wch: Math.max(minW, Math.min(maxW, padded)) });
  }

  return cols;
}

function cleanPlaceholderExample(field: SpecFieldDef): string {
  if (field.type === 'date') {
    const now = new Date();
    const nextYear = now.getFullYear() + 1;
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    return `${dd}/${mm}/${nextYear}`;
  }
  if (field.type === 'select' && field.options && field.options.length > 0) {
    return field.options[0];
  }
  if (field.placeholder) {
    const cleaned = field.placeholder
      .replace(/^Contoh:\s*/i, '')
      .replace(/^Cth:\s*/i, '')
      .split('/')[0]
      .trim();
    if (cleaned) return cleaned;
  }
  if (field.type === 'number') return '1';
  if (field.type === 'textarea') return '-';
  return '';
}

function getOrderedSpecFieldsForCategory(specSheetName: string): SpecFieldDef[] {
  const fields = getSpecFieldsForSheet(specSheetName);
  const grouped = new Map<string, SpecFieldDef[]>();
  for (const field of fields) {
    const list = grouped.get(field.group) ?? [];
    list.push(field);
    grouped.set(field.group, list);
  }
  const ordered: SpecFieldDef[] = [];
  for (const groupName of SPEC_FIELD_GROUP_ORDER) {
    const list = grouped.get(groupName);
    if (list && list.length > 0) {
      ordered.push(...list);
    }
  }
  return ordered;
}

/**
 * Builds the exact ordered list of columns matching the "Penambahan Aset Inventaris Baru"
 * form (AssetFormModal.tsx Sections 01 -> 05) for a given category, complete with master data dropdown lists.
 */
export function buildAssetInputTemplateColumns(
  db: DatabaseState,
  category: CategoryRecord,
  preferredSubcategory?: SubcategoryRecord
): AssetTemplateColumnDef[] {
  const subcategoriesForCat = [...db.ASSET_SUBCATEGORIES]
    .filter((s) => s.CATEGORY_ID === category.CATEGORY_ID && isTruthyString(s.IS_ACTIVE))
    .sort((a, b) => Number(a.SORT_ORDER || 999) - Number(b.SORT_ORDER || 999));
  const fallbackSubcats =
    subcategoriesForCat.length > 0
      ? subcategoriesForCat
      : db.ASSET_SUBCATEGORIES.filter((s) => s.CATEGORY_ID === category.CATEGORY_ID);
  const sub = preferredSubcategory ?? fallbackSubcats[0];

  const activeLocations = db.ASSET_LOCATIONS.filter((l) => isTruthyString(l.IS_ACTIVE));
  const locationList = activeLocations.length > 0 ? activeLocations : db.ASSET_LOCATIONS;

  const activeDepartments = db.DEPARTMENTS.filter((d) => isTruthyString(d.IS_ACTIVE));
  const departmentList = activeDepartments.length > 0 ? activeDepartments : db.DEPARTMENTS;

  const activeEmployees = db.EMPLOYEES.filter((e) => isTruthyString(e.IS_ACTIVE));
  const employeeList = activeEmployees.length > 0 ? activeEmployees : db.EMPLOYEES;

  const activeConditions = [...(db.ASSET_CONDITIONS ?? [])]
    .filter((c) => isTruthyString(c.IS_ACTIVE))
    .sort((a, b) => Number(a.SORT_ORDER || 999) - Number(b.SORT_ORDER || 999));
  const conditionList =
    activeConditions.length > 0 ? activeConditions : db.ASSET_CONDITIONS ?? [];

  const activeStatuses = [...(db.ASSET_STATUSES ?? [])]
    .filter((s) => isTruthyString(s.IS_ACTIVE))
    .sort((a, b) => Number(a.SORT_ORDER || 999) - Number(b.SORT_ORDER || 999));
  const statusList = activeStatuses.length > 0 ? activeStatuses : db.ASSET_STATUSES ?? [];

  const subcategoryChoices = fallbackSubcats.map((s) =>
    formatMasterChoice(s.SUBCATEGORY_ID, s.SUBCATEGORY_NAME, s.SUBCATEGORY_CODE)
  );
  const locationChoices = locationList.map((l) =>
    formatMasterChoice(l.LOCATION_ID, l.LOCATION_NAME, l.LOCATION_CODE)
  );
  const departmentChoices = departmentList.map((d) =>
    formatMasterChoice(d.DEPARTMENT_ID, d.DEPARTMENT_NAME, d.DEPARTMENT_CODE)
  );
  const employeeChoices = employeeList.map((e) =>
    formatMasterChoice(e.EMPLOYEE_ID, e.EMPLOYEE_NAME, e.EMPLOYEE_CODE)
  );
  const conditionChoices =
    conditionList.length > 0
      ? conditionList.map((c) => formatMasterChoice(c.CONDITION_CODE, c.CONDITION_NAME))
      : ['BAIK | Baik', 'RUSAK_RINGAN | Rusak Ringan', 'RUSAK_BERAT | Rusak Berat', 'TIDAK_LAYAK | Tidak Layak'];
  const statusChoices =
    statusList.length > 0
      ? statusList.map((s) => formatMasterChoice(s.STATUS_CODE, s.STATUS_NAME))
      : ['AKTIF | Aktif', 'CADANGAN | Cadangan', 'PERBAIKAN | Perbaikan', 'DIPINJAM | Dipinjam', 'NONAKTIF | Non Aktif'];

  const codePrefix = db.COMPANY_PROFILE?.ASSET_CODE_PREFIX?.trim() || 'INV';
  const catCode = (category.CATEGORY_CODE || 'KAT').trim().toUpperCase();
  const subCode = sub?.SUBCATEGORY_CODE ? `-${sub.SUBCATEGORY_CODE}` : '';
  const sampleCode = `${codePrefix}-${catCode}${subCode}-001`;

  const baseName = sub?.SUBCATEGORY_NAME?.trim() || category.CATEGORY_NAME || 'Aset Perusahaan';
  const suffix = EXAMPLE_SUFFIX_BY_CATEGORY[catCode] || 'Unit 01 — Area Operasional';
  const sampleName = `${baseName} ${suffix}`;

  const sampleCategoryChoice = formatMasterChoice(
    category.CATEGORY_ID,
    category.CATEGORY_NAME,
    category.CATEGORY_CODE
  );
  const categoryChoices = [sampleCategoryChoice];
  const sampleSubcategoryChoice = sub
    ? formatMasterChoice(sub.SUBCATEGORY_ID, sub.SUBCATEGORY_NAME, sub.SUBCATEGORY_CODE)
    : subcategoryChoices[0] || '';

  const baseColumns: Array<Omit<AssetTemplateColumnDef, 'width'>> = [
    // Bagian 01: Kategori & Subkategori
    {
      key: 'CATEGORY_ID',
      label: 'Kategori Aset *',
      section: '01. Kategori & Subkategori',
      required: true,
      exampleValue: sampleCategoryChoice,
      dropdownSourceLabel: `Kategori ${catCode} (${categoryChoices.length})`,
      dropdownRefHeader: `KATEGORI ASET (${catCode})`,
      dropdownOptions: categoryChoices,
      minWidth: 32,
      maxWidth: 46,
    },
    {
      key: 'SUBCATEGORY_ID',
      label: 'Subkategori Aset *',
      section: '01. Kategori & Subkategori',
      required: true,
      exampleValue: sampleSubcategoryChoice,
      dropdownSourceLabel: `Subkategori ${catCode} (${subcategoryChoices.length})`,
      dropdownRefHeader: `SUBKATEGORI (${catCode})`,
      dropdownOptions: subcategoryChoices,
      minWidth: 32,
      maxWidth: 46,
    },
    // Bagian 02: Identitas & Jumlah Aset
    {
      key: 'ASSET_CODE',
      label: 'Kode Aset *',
      section: '02. Identitas & Jumlah Aset',
      required: true,
      exampleValue: sampleCode,
      minWidth: 24,
    },
    {
      key: 'ASSET_NAME',
      label: 'Nama Aset *',
      section: '02. Identitas & Jumlah Aset',
      required: true,
      exampleValue: sampleName,
      minWidth: 34,
      maxWidth: 50,
    },
    {
      key: 'TRACKING_METHOD',
      label: 'Metode Pencatatan (Tracking) *',
      section: '02. Identitas & Jumlah Aset',
      required: true,
      exampleValue: 'INDIVIDUAL',
      dropdownSourceLabel: `Metode Pencatatan (${TRACKING_METHOD_OPTIONS.length})`,
      dropdownRefHeader: 'METODE PENCATATAN',
      dropdownOptions: TRACKING_METHOD_OPTIONS,
      minWidth: 28,
    },
    {
      key: 'QUANTITY',
      label: 'Jumlah / Kuantitas *',
      section: '02. Identitas & Jumlah Aset',
      required: true,
      exampleValue: '1',
      minWidth: 20,
    },
    {
      key: 'UNIT',
      label: 'Satuan Barang',
      section: '02. Identitas & Jumlah Aset',
      required: false,
      exampleValue: 'Unit',
      dropdownSourceLabel: `Satuan Barang (${STANDARD_UNIT_OPTIONS.length})`,
      dropdownRefHeader: 'SATUAN BARANG',
      dropdownOptions: STANDARD_UNIT_OPTIONS,
      allowCustomValue: true,
      minWidth: 18,
    },
    // Bagian 03: Perolehan, Penempatan, PIC & Status
    {
      key: 'ACQUISITION_DATE',
      label: 'Tanggal Perolehan (dd/MM/yyyy)',
      section: '03. Perolehan, Penempatan & Status',
      required: false,
      exampleValue: todayJakartaDate(),
      minWidth: 28,
    },
    {
      key: 'ACQUISITION_PRICE',
      label: 'Nilai Perolehan (Rp / IDR)',
      section: '03. Perolehan, Penempatan & Status',
      required: false,
      exampleValue: '5000000',
      minWidth: 25,
    },
    {
      key: 'LOCATION_ID',
      label: 'Lokasi Penempatan Utama',
      section: '03. Perolehan, Penempatan & Status',
      required: false,
      exampleValue: locationChoices[0] || '',
      dropdownSourceLabel: `Master Lokasi (${locationChoices.length})`,
      dropdownRefHeader: 'LOKASI PENEMPATAN',
      dropdownOptions: locationChoices,
      minWidth: 30,
      maxWidth: 46,
    },
    {
      key: 'DEPARTMENT_ID',
      label: 'Departemen Pemilik',
      section: '03. Perolehan, Penempatan & Status',
      required: false,
      exampleValue: departmentChoices[0] || '',
      dropdownSourceLabel: `Master Departemen (${departmentChoices.length})`,
      dropdownRefHeader: 'DEPARTEMEN PEMILIK',
      dropdownOptions: departmentChoices,
      minWidth: 28,
      maxWidth: 44,
    },
    {
      key: 'EMPLOYEE_ID',
      label: 'Penanggung Jawab / PIC (Opsional)',
      section: '03. Perolehan, Penempatan & Status',
      required: false,
      exampleValue: employeeChoices[0] || '',
      dropdownSourceLabel: `Master Karyawan/PIC (${employeeChoices.length})`,
      dropdownRefHeader: 'KARYAWAN / PIC',
      dropdownOptions: employeeChoices,
      minWidth: 30,
      maxWidth: 44,
    },
    {
      key: 'ASSET_CONDITION',
      label: 'Kondisi Fisik Aset',
      section: '03. Perolehan, Penempatan & Status',
      required: false,
      exampleValue: conditionChoices[0] || 'BAIK | Baik',
      dropdownSourceLabel: `Master Kondisi (${conditionChoices.length})`,
      dropdownRefHeader: 'KONDISI FISIK ASET',
      dropdownOptions: conditionChoices,
      minWidth: 24,
      maxWidth: 36,
    },
    {
      key: 'ASSET_STATUS',
      label: 'Status Operasional Aset',
      section: '03. Perolehan, Penempatan & Status',
      required: false,
      exampleValue: statusChoices[0] || 'AKTIF | Aktif',
      dropdownSourceLabel: `Master Status (${statusChoices.length})`,
      dropdownRefHeader: 'STATUS OPERASIONAL ASET',
      dropdownOptions: statusChoices,
      minWidth: 26,
      maxWidth: 38,
    },
    {
      key: 'NOTES',
      label: 'Catatan Umum Aset',
      section: '03. Perolehan, Penempatan & Status',
      required: false,
      exampleValue: 'Kondisi lengkap beserta aksesoris standar',
      minWidth: 34,
      maxWidth: 50,
    },
  ];

  // Bagian 04: Spesifikasi Teknis Khusus (dinamis sesuai kategori)
  const orderedSpecs = getOrderedSpecFieldsForCategory(category.SPEC_SHEET_NAME);
  const specColumns: Array<Omit<AssetTemplateColumnDef, 'width'>> = orderedSpecs.map((field) => {
    const isLongField =
      field.type === 'textarea' ||
      field.key.includes('NOTES') ||
      field.key.includes('ADDRESS') ||
      field.key.includes('SPECS') ||
      field.key.includes('DESCRIPTION');
    const labelWithHint =
      field.type === 'date' ? `${field.label} (dd/MM/yyyy)` : field.label;

    const hasOptions = field.type === 'select' && field.options && field.options.length > 0;

    return {
      key: field.key,
      label: labelWithHint,
      section: `04. Spesifikasi Teknis · ${field.group}`,
      required: false,
      exampleValue: cleanPlaceholderExample(field),
      dropdownSourceLabel: hasOptions ? `Opsi ${field.label} (${field.options!.length})` : undefined,
      dropdownRefHeader: hasOptions ? field.label.toUpperCase() : undefined,
      dropdownOptions: hasOptions ? field.options : undefined,
      allowCustomValue: hasOptions ? true : undefined,
      minWidth: isLongField ? 32 : field.type === 'date' ? 26 : 20,
      maxWidth: isLongField ? 50 : 42,
    };
  });

  // Bagian 05: Catatan Audit
  const auditColumns: Array<Omit<AssetTemplateColumnDef, 'width'>> = [
    {
      key: 'CHANGE_REASON',
      label: 'Alasan Pencatatan / Perubahan *',
      section: '05. Catatan Audit',
      required: true,
      exampleValue: 'Pencatatan aset baru',
      minWidth: 32,
      maxWidth: 48,
    },
  ];

  const allCols = [...baseColumns, ...specColumns, ...auditColumns];

  let refColCursor = 1;
  return allCols.map((col) => {
    const hasDropdown = Boolean(col.dropdownOptions && col.dropdownOptions.length > 0);
    let dropdownRefRangePreview: string | undefined;
    if (hasDropdown && col.dropdownOptions) {
      const colLetter = colIndexToLetter(refColCursor++);
      const endRow = col.dropdownOptions.length + 1;
      dropdownRefRangePreview = `REFERENSI_MASTER!$${colLetter}$2:$${colLetter}$${endRow}`;
    }

    const longestOptionLen =
      col.dropdownOptions && col.dropdownOptions.length > 0
        ? Math.max(...col.dropdownOptions.slice(0, 30).map((o) => o.length))
        : 0;
    const contentLen = Math.max(
      col.label.length,
      col.key.length,
      col.exampleValue.length,
      Math.min(longestOptionLen, 42)
    );
    const minW = col.minWidth ?? 18;
    const maxW = col.maxWidth ?? 46;
    const width = Math.max(minW, Math.min(maxW, contentLen + 5));
    return { ...col, dropdownRefRangePreview, width };
  });
}

function buildSafeTemplateTabName(category: CategoryRecord, usedNames: Set<string>): string {
  const order = String(category.SORT_ORDER || '').padStart(2, '0');
  const raw = `${order}_${category.CATEGORY_CODE || category.CATEGORY_ID}`
    .replace(/[\\/?*[\]:]/g, '_')
    .slice(0, 31);
  let candidate = raw || 'TEMPLATE_ASET';
  let suffix = 1;
  while (usedNames.has(candidate)) {
    const tag = `_${suffix++}`;
    candidate = `${raw.slice(0, 31 - tag.length)}${tag}`;
  }
  usedNames.add(candidate);
  return candidate;
}

function colIndexToLetter(colNumber1Based: number): string {
  let n = colNumber1Based;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function triggerBrowserDownload(buffer: ArrayBuffer, fileName: string): void {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports a styled Excel (.xlsx) template matching every field of "Penambahan Aset Inventaris Baru"
 * (Sections 01 -> 05) with:
 * - Native Excel Data Validation dropdown lists on every Master Data & select column (rows 3..500)
 * - AutoFilter on Row 1 + Freeze Panes (top 2 header rows)
 * - Clean Navy enterprise header styling and neatly auto-fitted column widths
 */
export async function exportAssetInputTemplateToExcel(
  db: DatabaseState,
  options: AssetTemplateExportOptions
): Promise<{ fileName: string; sheetCount: number; columnCount: number; dropdownCount: number }> {
  const {
    mode,
    categoryId,
    subcategoryId,
    includeExampleRow = true,
    includeGuideSheet = true,
  } = options;

  const sortedCategories = [...db.ASSET_CATEGORIES].sort(
    (a, b) => Number(a.SORT_ORDER || 999) - Number(b.SORT_ORDER || 999)
  );

  const targetCategories =
    mode === 'all'
      ? sortedCategories
      : sortedCategories.filter((c) => c.CATEGORY_ID === categoryId);

  const resolvedCategories =
    targetCategories.length > 0 ? targetCategories : sortedCategories.slice(0, 1);

  const wb = new ExcelJS.Workbook();
  wb.creator = db.COMPANY_PROFILE?.APP_NAME || 'Sistem Inventaris Aset';
  wb.created = new Date();

  const usedTabNames = new Set<string>();
  let firstSheetColCount = 0;
  let firstSheetDropdownCount = 0;

  // All dropdowns on template sheets reference columns directly on the visible REFERENSI_MASTER sheet
  const REF_SHEET_NAME = 'REFERENSI_MASTER';
  const refColumnRegistry = new Map<string, string>();
  const refColumns: Array<{ colIdx: number; headerTitle: string; values: string[] }> = [];
  let nextRefCol = 1;

  const registerMasterRefColumn = (
    headerTitle: string,
    values: string[],
    dedupeKey?: string
  ): string | null => {
    const cleaned = values.map((v) => String(v ?? '').trim()).filter((v) => v.length > 0);
    if (cleaned.length === 0) return null;
    const signature = dedupeKey ? `${dedupeKey}::${cleaned.join('\u0001')}` : cleaned.join('\u0001');
    const existing = refColumnRegistry.get(signature);
    if (existing) return existing;

    const colIdx = nextRefCol++;
    const colLetter = colIndexToLetter(colIdx);
    refColumns.push({ colIdx, headerTitle, values: cleaned });
    const rangeFormula = `${REF_SHEET_NAME}!$${colLetter}$2:$${colLetter}$${cleaned.length + 1}`;
    refColumnRegistry.set(signature, rangeFormula);
    return rangeFormula;
  };

  const MAX_INPUT_ROW = 500;
  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FFD5DCE4' } },
    left: { style: 'thin', color: { argb: 'FFD5DCE4' } },
    bottom: { style: 'thin', color: { argb: 'FFD5DCE4' } },
    right: { style: 'thin', color: { argb: 'FFD5DCE4' } },
  };

  for (const cat of resolvedCategories) {
    const preferredSub =
      mode === 'single' && subcategoryId
        ? db.ASSET_SUBCATEGORIES.find(
            (s) => s.SUBCATEGORY_ID === subcategoryId && s.CATEGORY_ID === cat.CATEGORY_ID
          )
        : undefined;

    const cols = buildAssetInputTemplateColumns(db, cat, preferredSub);
    if (firstSheetColCount === 0) {
      firstSheetColCount = cols.length;
      firstSheetDropdownCount = cols.filter(
        (c) => c.dropdownOptions && c.dropdownOptions.length > 0
      ).length;
    }

    const tabName =
      mode === 'single'
        ? buildSafeTemplateTabName(
            { ...cat, SORT_ORDER: 'TEMPLATE', CATEGORY_CODE: cat.CATEGORY_CODE },
            usedTabNames
          )
        : buildSafeTemplateTabName(cat, usedTabNames);

    const ws = wb.addWorksheet(tabName, {
      views: [{ state: 'frozen', ySplit: 2 }],
    });

    // Configure neat column widths
    ws.columns = cols.map((c) => ({
      key: c.key,
      width: c.width,
    }));

    // Row 1: Indonesian field labels (Navy Header)
    const row1 = ws.getRow(1);
    row1.height = 28;
    cols.forEach((col, idx) => {
      const cell = row1.getCell(idx + 1);
      cell.value = col.label;
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F294A' } };
      cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF0F294A' } },
        bottom: { style: 'thin', color: { argb: 'FF1E3A5F' } },
        left: { style: 'thin', color: { argb: 'FF24436B' } },
        right: { style: 'thin', color: { argb: 'FF24436B' } },
      };
    });

    // Row 2: Technical field keys (Blue font marks columns backed by REFERENSI_MASTER dropdowns)
    const row2 = ws.getRow(2);
    row2.height = 20;
    cols.forEach((col, idx) => {
      const cell = row2.getCell(idx + 1);
      cell.value = col.key;
      cell.font = {
        name: 'Consolas',
        size: 9,
        bold: Boolean(col.dropdownOptions && col.dropdownOptions.length > 0),
        color: {
          argb:
            col.dropdownOptions && col.dropdownOptions.length > 0
              ? 'FF1D4ED8'
              : 'FF475569',
        },
      };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
      cell.border = thinBorder;
    });

    // Row 3: Optional Example Row (soft ivory tint)
    if (includeExampleRow) {
      const row3 = ws.getRow(3);
      row3.height = 22;
      cols.forEach((col, idx) => {
        const cell = row3.getCell(idx + 1);
        cell.value = col.exampleValue;
        cell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF334155' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEFCE8' } };
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
        cell.border = thinBorder;
      });
    }

    // Bind every Master Data & select column directly to its column in REFERENSI_MASTER (rows 3..500)
    cols.forEach((col, idx) => {
      if (!col.dropdownOptions || col.dropdownOptions.length === 0) return;
      const refHeader = col.dropdownRefHeader || col.label.replace(/\s*\*\s*$/, '').toUpperCase();
      // Keep category & subcategory columns distinctly labeled per category; share global master lists cleanly
      const dedupeKey =
        col.key === 'CATEGORY_ID' || col.key === 'SUBCATEGORY_ID'
          ? `${cat.CATEGORY_CODE}_${col.key}`
          : col.key;
      const rangeFormula = registerMasterRefColumn(refHeader, col.dropdownOptions, dedupeKey);
      if (!rangeFormula) return;

      const colNum = idx + 1;
      const validationConfig: ExcelJS.DataValidation = {
        type: 'list',
        allowBlank: !col.required,
        formulae: [rangeFormula],
        showInputMessage: true,
        promptTitle: col.label.replace(/\s*\*\s*$/, '').slice(0, 32),
        prompt: col.allowCustomValue
          ? `Pilihan dari sheet ${REF_SHEET_NAME} (${col.dropdownSourceLabel || 'Master Data'}) atau ketik manual.`
          : `Pilih dari sheet ${REF_SHEET_NAME} (${col.dropdownSourceLabel || 'Master Data'}).`,
        showErrorMessage: !col.allowCustomValue,
        errorStyle: col.allowCustomValue ? 'information' : 'warning',
        errorTitle: 'Referensi Master Data',
        error: `Disarankan memilih data yang tersedia dari sheet ${REF_SHEET_NAME}.`,
      };

      for (let r = 3; r <= MAX_INPUT_ROW; r++) {
        ws.getCell(r, colNum).dataValidation = validationConfig;
      }
    });

    // Apply AutoFilter on Row 1 spanning all template columns
    const lastColLetter = colIndexToLetter(cols.length);
    ws.autoFilter = `A1:${lastColLetter}1`;
  }

  // Visible Sheet: REFERENSI_MASTER (column-per-master-list, directly referenced by every template dropdown)
  const wsRef = wb.addWorksheet(REF_SHEET_NAME, {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  if (refColumns.length > 0) {
    const maxRowsInRef = Math.max(...refColumns.map((c) => c.values.length), 1);
    const refWidths = refColumns.map((col) => {
      const maxLen = Math.max(
        col.headerTitle.length,
        ...col.values.map((v) => v.length)
      );
      return { width: Math.max(20, Math.min(48, maxLen + 5)) };
    });
    wsRef.columns = refWidths;

    // Row 1: Styled Navy Headers
    const headerRow = wsRef.getRow(1);
    headerRow.height = 26;
    refColumns.forEach((col) => {
      const cell = headerRow.getCell(col.colIdx);
      cell.value = col.headerTitle;
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F294A' } };
      cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF0F294A' } },
        bottom: { style: 'thin', color: { argb: 'FF1E3A5F' } },
        left: { style: 'thin', color: { argb: 'FF24436B' } },
        right: { style: 'thin', color: { argb: 'FF24436B' } },
      };
    });

    // Data Rows (2..N)
    for (let rIdx = 0; rIdx < maxRowsInRef; rIdx++) {
      const row = wsRef.getRow(rIdx + 2);
      row.height = 20;
      refColumns.forEach((col) => {
        const val = col.values[rIdx];
        if (val !== undefined) {
          const cell = row.getCell(col.colIdx);
          cell.value = val;
          cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
          cell.alignment = { vertical: 'middle', horizontal: 'left' };
          cell.border = thinBorder;
        }
      });
    }

    const lastRefColLetter = colIndexToLetter(refColumns.length);
    wsRef.autoFilter = `A1:${lastRefColLetter}1`;
  }

  // Optional Sheet: PETUNJUK_PENGISIAN
  if (includeGuideSheet) {
    const companyName =
      db.COMPANY_PROFILE?.COMPANY_NAME || 'Inventaris Aset Perusahaan';
    const appName = db.COMPANY_PROFILE?.APP_NAME || 'Sistem Inventaris Aset';

    const wsGuide = wb.addWorksheet('PETUNJUK_PENGISIAN', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    const guideRows: string[][] = [
      ['BAGIAN', 'ATURAN & PETUNJUK PENGISIAN TEMPLATE PENAMBAHAN ASET BARU'],
      ['Aplikasi / Perusahaan', `${appName} — ${companyName}`],
      ['Tanggal Unduh', todayJakartaDate()],
      [
        'Sumber Pilihan Dropdown',
        `Seluruh kolom dengan kode field berwarna BIRU pada sheet template mengambil daftar pilihan dropdown secara langsung dari tab ${REF_SHEET_NAME} (masing-masing kolom sesuai pilihan Kategori dan Master Data aktif).`,
      ],
      [
        'Struktur Baris Template',
        'Baris 1 = Nama Field (dengan tombol Filter kolom); Baris 2 = Kode Field Sistem; Baris 3 = Contoh Pengisian (berwarna kuning lembut — silakan timpa atau hapus sebelum mengisi data asli).',
      ],
      [
        'Kolom Wajib (*)',
        'Kolom bertanda bintang (*) wajib diisi: Kategori Aset, Subkategori Aset, Kode Aset (unik), Nama Aset, Metode Pencatatan, Jumlah/Kuantitas, dan Alasan Pencatatan.',
      ],
      [
        'Aturan Metode Pencatatan',
        'INDIVIDUAL = wajib Jumlah/Kuantitas 1; SET = paket komponen; GROUP = pencatatan kolektif/massal lebih dari 1 unit.',
      ],
      [
        'Format Tanggal & Harga',
        'Gunakan format tanggal dd/MM/yyyy (contoh: 15/08/2026). Untuk Nilai Perolehan, tulis angka murni tanpa "Rp" atau titik pemisah (contoh: 12500000).',
      ],
      [
        'Spesifikasi Teknis',
        'Kolom spesifikasi teknis pada Bagian 04 otomatis mengikuti kategori aset terpilih (termasuk Tanggal Jatuh Tempo STNK untuk kategori 25 VEHICLES — Kendaraan).',
      ],
    ];

    wsGuide.columns = [{ width: 28 }, { width: 96 }];
    guideRows.forEach((r, idx) => {
      const row = wsGuide.addRow(r);
      if (idx === 0) {
        row.height = 26;
        row.eachCell((cell) => {
          cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F294A' } };
          cell.alignment = { vertical: 'middle', horizontal: 'left' };
        });
      } else {
        row.height = 28;
        row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F294A' } };
        row.getCell(2).font = { name: 'Calibri', size: 10, color: { argb: 'FF334155' } };
        row.eachCell((cell) => {
          cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
          cell.border = thinBorder;
        });
      }
    });
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const singleCatCode = resolvedCategories[0]?.CATEGORY_CODE || 'ASET';
  const fileName =
    mode === 'all'
      ? `Template_Penambahan_Aset_25_Kategori_${stamp}.xlsx`
      : `Template_Penambahan_Aset_${singleCatCode}_${stamp}.xlsx`;

  const buffer = await wb.xlsx.writeBuffer();
  triggerBrowserDownload(buffer as ArrayBuffer, fileName);

  return {
    fileName,
    sheetCount: wb.worksheets.length,
    columnCount: firstSheetColCount,
    dropdownCount: firstSheetDropdownCount,
  };
}

/**
 * Exports all 41 sheets to an .xlsx workbook conforming to the PDF header documentation.
 * When blankTemplate=true, only PETUNJUK, ASSET_CATEGORIES (25), ASSET_SUBCATEGORIES (297),
 * and FIELD_DICTIONARY are populated; operational sheets contain headers only.
 */
export function exportDatabaseToExcel(db: DatabaseState, blankTemplate = false): void {
  const wb = XLSX.utils.book_new();

  for (const logicalName of ALL_SHEET_NAMES_ORDERED) {
    const tabName = getExcelSafeTabName(logicalName);
    const headers = getHeadersForSheet(logicalName);
    let rows: Array<Record<string, unknown>> = [];

    if (logicalName === 'PETUNJUK') {
      rows = PETUNJUK_ROWS;
    } else if (logicalName === 'FIELD_DICTIONARY') {
      rows = FIELD_DICTIONARY_ROWS;
    } else if (logicalName === 'ASSET_CATEGORIES') {
      rows = (blankTemplate ? DEFAULT_CATEGORIES : db.ASSET_CATEGORIES) as unknown as Array<Record<string, unknown>>;
    } else if (logicalName === 'ASSET_SUBCATEGORIES') {
      rows = (blankTemplate ? DEFAULT_SUBCATEGORIES : db.ASSET_SUBCATEGORIES) as unknown as Array<Record<string, unknown>>;
    } else if (!blankTemplate) {
      if (logicalName in SPEC_SHEET_HEADERS) {
        rows = db.specs[logicalName] ?? [];
      } else {
        rows = ((db[logicalName as keyof Omit<DatabaseState, 'specs'>] ?? []) as unknown) as Array<Record<string, unknown>>;
      }
    }

    const aoa: string[][] = [
      headers,
      ...rows.map((r) => headers.map((h) => (r[h] === undefined || r[h] === null ? '' : String(r[h])))),
    ];

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = computeNeatColumnWidths(aoa);
    ws['!rows'] = [{ hpt: 24 }];
    XLSX.utils.book_append_sheet(wb, ws, tabName);
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const fileName = blankTemplate
    ? `Template_41_Sheet_Inventaris_Aset_${stamp}.xlsx`
    : `Backup_Database_Inventaris_Aset_${stamp}.xlsx`;

  XLSX.writeFile(wb, fileName);
}

/**
 * Parses an uploaded .xlsx file, matches against the 41-sheet PDF schema,
 * and validates PDF business rules before committing to Google Sheets.
 */
export async function parseExcelForImport(
  file: File,
  currentDb: DatabaseState
): Promise<ExcelImportPreview> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  const matchedSheets: ExcelImportPreview['matchedSheets'] = [];
  const ignoredSheets: string[] = [];
  const warnings: string[] = [];
  const parsedUpdates: ExcelImportPreview['parsedUpdates'] = [];

  const subcatToCat = new Map<string, string>(
    currentDb.ASSET_SUBCATEGORIES.map((s) => [s.SUBCATEGORY_ID, s.CATEGORY_ID])
  );

  for (const sheetName of wb.SheetNames) {
    const logicalName = getLogicalSheetName(sheetName.trim());
    if (logicalName === 'PETUNJUK' || logicalName === 'FIELD_DICTIONARY') {
      continue;
    }

    const expectedHeaders = getHeadersForSheet(logicalName);
    if (expectedHeaders.length === 0) {
      ignoredSheets.push(sheetName);
      continue;
    }

    const ws = wb.Sheets[sheetName];
    const aoa = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, raw: false, defval: '' });
    if (aoa.length === 0) {
      matchedSheets.push({ logicalName, tabName: sheetName, rowCount: 0 });
      continue;
    }

    const fileHeaders = aoa[0].map((h) => String(h).trim());
    const idxMap = new Map<string, number>();
    fileHeaders.forEach((h, idx) => idxMap.set(h, idx));

    const missingHeaders = expectedHeaders.filter((h) => !idxMap.has(h));
    if (missingHeaders.length > 0 && missingHeaders.length < expectedHeaders.length) {
      warnings.push(
        `Sheet ${sheetName}: ${missingHeaders.length} kolom header tidak ditemukan (${missingHeaders.slice(0, 3).join(', ')}${missingHeaders.length > 3 ? '...' : ''}) dan akan diisi kosong.`
      );
    }

    const rows: Array<Record<string, string>> = [];
    for (let i = 1; i < aoa.length; i++) {
      const rawRow = aoa[i];
      if (!rawRow || rawRow.every((c) => !String(c ?? '').trim())) continue;
      const obj: Record<string, string> = {};
      for (const h of expectedHeaders) {
        const colIdx = idxMap.get(h);
        obj[h] = colIdx !== undefined && rawRow[colIdx] !== undefined ? String(rawRow[colIdx]).trim() : '';
      }
      rows.push(obj);
    }

    // Domain validations from PDF FIELD_DICTIONARY
    if (logicalName === 'ASSETS') {
      const seenCodes = new Set<string>();
      rows.forEach((r, rowIdx) => {
        if (r.ASSET_CODE) {
          if (seenCodes.has(r.ASSET_CODE)) {
            warnings.push(`ASSETS baris ${rowIdx + 2}: ASSET_CODE duplikat (${r.ASSET_CODE}).`);
          }
          seenCodes.add(r.ASSET_CODE);
        }
        if (r.TRACKING_METHOD === 'INDIVIDUAL' && parseNumericValue(r.QUANTITY) !== 1) {
          warnings.push(
            `ASSETS baris ${rowIdx + 2} (${r.ASSET_CODE || r.ASSET_ID}): Metode INDIVIDUAL wajib QUANTITY = 1 (otomatis dinormalisasi ke 1).`
          );
          r.QUANTITY = '1';
        }
        if (r.SUBCATEGORY_ID && r.CATEGORY_ID) {
          const expectedCat = subcatToCat.get(r.SUBCATEGORY_ID);
          if (expectedCat && expectedCat !== r.CATEGORY_ID) {
            warnings.push(
              `ASSETS baris ${rowIdx + 2} (${r.ASSET_CODE}): SUBCATEGORY_ID ${r.SUBCATEGORY_ID} seharusnya milik ${expectedCat}, bukan ${r.CATEGORY_ID}.`
            );
          }
        }
      });
    }

    if (logicalName === 'ASSET_RELATIONS') {
      rows.forEach((r, rowIdx) => {
        if (r.PARENT_ASSET_ID && r.PARENT_ASSET_ID === r.CHILD_ASSET_ID) {
          warnings.push(
            `ASSET_RELATIONS baris ${rowIdx + 2}: PARENT_ASSET_ID tidak boleh sama dengan CHILD_ASSET_ID (${r.PARENT_ASSET_ID}).`
          );
        }
      });
    }

    if (logicalName in SPEC_SHEET_HEADERS) {
      const seenAssetIds = new Set<string>();
      rows.forEach((r: SpecRecord, rowIdx) => {
        if (r.ASSET_ID) {
          if (seenAssetIds.has(r.ASSET_ID)) {
            warnings.push(`${sheetName} baris ${rowIdx + 2}: ASSET_ID ${r.ASSET_ID} muncul lebih dari 1 kali (aturan 1:1).`);
          }
          seenAssetIds.add(r.ASSET_ID);
        }
      });
    }

    matchedSheets.push({ logicalName, tabName: sheetName, rowCount: rows.length });
    if (rows.length > 0 || logicalName === 'ASSETS') {
      parsedUpdates.push({ logicalName, rows });
    }
  }

  return {
    fileName: file.name,
    matchedSheets,
    ignoredSheets,
    warnings,
    parsedUpdates,
  };
}
