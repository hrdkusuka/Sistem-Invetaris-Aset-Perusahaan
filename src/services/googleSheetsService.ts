import {
  DEFAULT_CATEGORIES,
  DEFAULT_SUBCATEGORIES,
  FIELD_DICTIONARY_ROWS,
  PETUNJUK_ROWS,
} from '../data/categoriesAndSubcategories';
import {
  ALL_SHEET_NAMES_ORDERED,
  ASSET_CONDITIONS_SHEET_NAME,
  ASSET_STATUSES_SHEET_NAME,
  COMPANY_PROFILE_SHEET_NAME,
  CORE_SHEET_HEADERS,
  getExcelSafeTabName,
  getHeadersForSheet,
  getLogicalSheetName,
  ROLE_PERMISSIONS_SHEET_NAME,
  SPEC_SHEET_HEADERS,
  USER_CREDENTIALS_SHEET_NAME,
} from '../data/sheetSchemas';
import {
  AssetConditionRecord,
  AssetStatusRecord,
  CompanyProfile,
  DatabaseState,
  PermissionKey,
  RolePermissionsMap,
  SpecRecord,
  UserCredentialRecord,
  UserRole,
} from '../types/inventory';
import { isTruthyString, nowJakartaTimestamp, todayJakartaDate } from '../utils/formatters';

const SHEETS_BASE_URL = 'https://sheets.googleapis.com/v4/spreadsheets';

export interface SpreadsheetConnectionInfo {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  tabMap: Record<string, string>; // logicalSheetName -> actualTabTitleInSpreadsheet
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const urlMatch = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/.exec(trimmed);
  if (urlMatch?.[1]) return urlMatch[1];
  return trimmed;
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new Error('TOKEN_EXPIRED');
  }

  if (!res.ok) {
    let errDetail = `HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      errDetail = errJson?.error?.message || errDetail;
    } catch {
      // ignore parse failure
    }
    throw new Error(`Google Sheets API error: ${errDetail}`);
  }

  return res.json() as Promise<T>;
}

function escapeTabForA1(tabName: string): string {
  return `'${tabName.replace(/'/g, "''")}'`;
}

function rowsToMatrix(headers: string[], records: Array<Record<string, unknown>>): string[][] {
  const matrix: string[][] = [headers];
  for (const rec of records) {
    matrix.push(headers.map((h) => (rec[h] === undefined || rec[h] === null ? '' : String(rec[h]))));
  }
  return matrix;
}

function matrixToObjects<T extends Record<string, string>>(
  headers: string[],
  values?: string[][]
): T[] {
  if (!values || values.length <= 1) return [];
  const actualHeaders = values[0].map((h) => String(h).trim());
  const headerIdx = new Map<string, number>();
  actualHeaders.forEach((h, i) => headerIdx.set(h, i));

  const result: T[] = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    if (!row || row.every((cell) => !String(cell ?? '').trim())) continue;
    const obj: Record<string, string> = {};
    for (const h of headers) {
      const idx = headerIdx.get(h);
      obj[h] = idx !== undefined && row[idx] !== undefined ? String(row[idx]) : '';
    }
    result.push(obj as T);
  }
  return result;
}

export const DEFAULT_COMPANY_PROFILE: CompanyProfile = {
  APP_NAME: 'Sistem Inventaris Aset',
  COMPANY_NAME: '',
  COMPANY_CODE: 'INV',
  INDUSTRY: '',
  TAX_ID_NPWP: '',
  ADDRESS: '',
  CITY_PROVINCE: '',
  PHONE: '',
  EMAIL: '',
  WEBSITE: '',
  LOGO_URL: '',
  QR_LABEL_HEADER: 'INVENTARIS ASET PERUSAHAAN',
  ASSET_CODE_PREFIX: 'INV',
  TIMEZONE: 'Asia/Jakarta',
  UPDATED_AT: '',
  UPDATED_BY: '',
};

export const ALL_PERMISSION_KEYS: PermissionKey[] = [
  'dashboard_view',
  'alerts_view',
  'assets_view',
  'assets_write',
  'assets_mutate',
  'documents_manage',
  'photos_manage',
  'qr_access',
  'master_manage',
  'history_view',
  'excel_export',
  'excel_import',
  'settings_manage',
];

export const DEFAULT_ROLE_PERMISSIONS: RolePermissionsMap = {
  ADMIN: {
    dashboard_view: true,
    alerts_view: true,
    assets_view: true,
    assets_write: true,
    assets_mutate: true,
    documents_manage: true,
    photos_manage: true,
    qr_access: true,
    master_manage: true,
    history_view: true,
    excel_export: true,
    excel_import: true,
    settings_manage: true,
  },
  STAFF: {
    dashboard_view: true,
    alerts_view: true,
    assets_view: true,
    assets_write: true,
    assets_mutate: true,
    documents_manage: true,
    photos_manage: true,
    qr_access: true,
    master_manage: true,
    history_view: true,
    excel_export: true,
    excel_import: false,
    settings_manage: false,
  },
  VIEWER: {
    dashboard_view: true,
    alerts_view: true,
    assets_view: true,
    assets_write: false,
    assets_mutate: false,
    documents_manage: false,
    photos_manage: false,
    qr_access: true,
    master_manage: false,
    history_view: true,
    excel_export: true,
    excel_import: false,
    settings_manage: false,
  },
};

export function cloneDefaultRolePermissions(): RolePermissionsMap {
  return {
    ADMIN: { ...DEFAULT_ROLE_PERMISSIONS.ADMIN },
    STAFF: { ...DEFAULT_ROLE_PERMISSIONS.STAFF },
    VIEWER: { ...DEFAULT_ROLE_PERMISSIONS.VIEWER },
  };
}

export const DEFAULT_ASSET_STATUSES: AssetStatusRecord[] = [
  {
    STATUS_ID: 'STS-001',
    STATUS_CODE: 'AKTIF',
    STATUS_NAME: 'Aktif / Digunakan',
    DESCRIPTION: 'Aset aktif digunakan dalam operasional perusahaan sehari-hari.',
    SORT_ORDER: '1',
    IS_ACTIVE: 'True',
    CREATED_AT: '',
    CREATED_BY: 'SYSTEM',
    UPDATED_AT: '',
    UPDATED_BY: 'SYSTEM',
  },
  {
    STATUS_ID: 'STS-002',
    STATUS_CODE: 'CADANGAN',
    STATUS_NAME: 'Cadangan / Siap Pakai',
    DESCRIPTION: 'Aset dalam kondisi siap pakai namun sedang disimpan sebagai cadangan.',
    SORT_ORDER: '2',
    IS_ACTIVE: 'True',
    CREATED_AT: '',
    CREATED_BY: 'SYSTEM',
    UPDATED_AT: '',
    UPDATED_BY: 'SYSTEM',
  },
  {
    STATUS_ID: 'STS-003',
    STATUS_CODE: 'PERBAIKAN',
    STATUS_NAME: 'Dalam Perbaikan / Servis',
    DESCRIPTION: 'Aset sedang dalam proses perawatan, kalibrasi, atau perbaikan teknis.',
    SORT_ORDER: '3',
    IS_ACTIVE: 'True',
    CREATED_AT: '',
    CREATED_BY: 'SYSTEM',
    UPDATED_AT: '',
    UPDATED_BY: 'SYSTEM',
  },
  {
    STATUS_ID: 'STS-004',
    STATUS_CODE: 'DIPINJAM',
    STATUS_NAME: 'Dipinjam',
    DESCRIPTION: 'Aset sedang dipinjam sementara oleh unit kerja atau pihak terkait.',
    SORT_ORDER: '4',
    IS_ACTIVE: 'True',
    CREATED_AT: '',
    CREATED_BY: 'SYSTEM',
    UPDATED_AT: '',
    UPDATED_BY: 'SYSTEM',
  },
  {
    STATUS_ID: 'STS-005',
    STATUS_CODE: 'NONAKTIF',
    STATUS_NAME: 'Nonaktif / Tidak Digunakan',
    DESCRIPTION: 'Aset tidak lagi digunakan secara operasional.',
    SORT_ORDER: '5',
    IS_ACTIVE: 'True',
    CREATED_AT: '',
    CREATED_BY: 'SYSTEM',
    UPDATED_AT: '',
    UPDATED_BY: 'SYSTEM',
  },
  {
    STATUS_ID: 'STS-006',
    STATUS_CODE: 'DIHAPUSBUKUKAN',
    STATUS_NAME: 'Dihapusbukukan / Disposal',
    DESCRIPTION: 'Aset telah dihapusbukukan, dijual, dilelang, atau dihentikan dari inventaris.',
    SORT_ORDER: '6',
    IS_ACTIVE: 'True',
    CREATED_AT: '',
    CREATED_BY: 'SYSTEM',
    UPDATED_AT: '',
    UPDATED_BY: 'SYSTEM',
  },
];

export const DEFAULT_ASSET_CONDITIONS: AssetConditionRecord[] = [
  {
    CONDITION_ID: 'CND-001',
    CONDITION_CODE: 'BAIK',
    CONDITION_NAME: 'Baik / Layak Pakai',
    DESCRIPTION: 'Kondisi fisik utuh dan berfungsi normal sesuai spesifikasi.',
    SORT_ORDER: '1',
    IS_ACTIVE: 'True',
    CREATED_AT: '',
    CREATED_BY: 'SYSTEM',
    UPDATED_AT: '',
    UPDATED_BY: 'SYSTEM',
  },
  {
    CONDITION_ID: 'CND-002',
    CONDITION_CODE: 'RUSAK_RINGAN',
    CONDITION_NAME: 'Rusak Ringan',
    DESCRIPTION: 'Terdapat kerusakan minor namun masih dapat diperbaiki atau digunakan terbatas.',
    SORT_ORDER: '2',
    IS_ACTIVE: 'True',
    CREATED_AT: '',
    CREATED_BY: 'SYSTEM',
    UPDATED_AT: '',
    UPDATED_BY: 'SYSTEM',
  },
  {
    CONDITION_ID: 'CND-003',
    CONDITION_CODE: 'RUSAK_BERAT',
    CONDITION_NAME: 'Rusak Berat',
    DESCRIPTION: 'Kerusakan signifikan sehingga aset tidak dapat beroperasi secara normal.',
    SORT_ORDER: '3',
    IS_ACTIVE: 'True',
    CREATED_AT: '',
    CREATED_BY: 'SYSTEM',
    UPDATED_AT: '',
    UPDATED_BY: 'SYSTEM',
  },
  {
    CONDITION_ID: 'CND-004',
    CONDITION_CODE: 'TIDAK_LAYAK',
    CONDITION_NAME: 'Tidak Layak Pakai / Afkir',
    DESCRIPTION: 'Aset sudah tidak layak pakai dan direkomendasikan untuk penghapusan.',
    SORT_ORDER: '4',
    IS_ACTIVE: 'True',
    CREATED_AT: '',
    CREATED_BY: 'SYSTEM',
    UPDATED_AT: '',
    UPDATED_BY: 'SYSTEM',
  },
];

export function createEmptyDatabaseState(): DatabaseState {
  const specs: Record<string, SpecRecord[]> = {};
  for (const specName of Object.keys(SPEC_SHEET_HEADERS)) {
    specs[specName] = [];
  }
  return {
    ASSETS: [],
    ASSET_CATEGORIES: [...DEFAULT_CATEGORIES],
    ASSET_SUBCATEGORIES: [...DEFAULT_SUBCATEGORIES],
    ASSET_LOCATIONS: [],
    DEPARTMENTS: [],
    ASSET_STATUSES: [...DEFAULT_ASSET_STATUSES],
    ASSET_CONDITIONS: [...DEFAULT_ASSET_CONDITIONS],
    EMPLOYEES: [],
    USERS: [],
    USER_CREDENTIALS: [],
    ASSET_RELATIONS: [],
    ASSET_DOCUMENTS: [],
    ASSET_PHOTOS: [],
    ASSET_HISTORY: [],
    ASSET_LOCATION_HISTORY: [],
    ASSET_ASSIGNMENT_HISTORY: [],
    ASSET_STATUS_HISTORY: [],
    COMPANY_PROFILE: { ...DEFAULT_COMPANY_PROFILE },
    ROLE_PERMISSIONS: cloneDefaultRolePermissions(),
    specs,
  };
}

export function buildStarterData(adminUserId: string, adminEmail: string, adminName: string): DatabaseState {
  const ts = nowJakartaTimestamp();
  const base = createEmptyDatabaseState();

  base.DEPARTMENTS = [
    { DEPARTMENT_ID: 'DEPT-001', DEPARTMENT_CODE: 'GA', DEPARTMENT_NAME: 'General Affairs & Facility', PARENT_DEPARTMENT_ID: '', DESCRIPTION: 'Pengelolaan fasilitas gedung, kendaraan, dan keselamatan kerja', IS_ACTIVE: 'True', CREATED_AT: ts, CREATED_BY: adminUserId, UPDATED_AT: ts, UPDATED_BY: adminUserId },
    { DEPARTMENT_ID: 'DEPT-002', DEPARTMENT_CODE: 'IT', DEPARTMENT_NAME: 'Information Technology', PARENT_DEPARTMENT_ID: '', DESCRIPTION: 'Infrastruktur server, jaringan, dan perangkat kerja', IS_ACTIVE: 'True', CREATED_AT: ts, CREATED_BY: adminUserId, UPDATED_AT: ts, UPDATED_BY: adminUserId },
    { DEPARTMENT_ID: 'DEPT-003', DEPARTMENT_CODE: 'PROD', DEPARTMENT_NAME: 'Produksi & Manufaktur', PARENT_DEPARTMENT_ID: '', DESCRIPTION: 'Operasional mesin produksi dan lini pengemasan', IS_ACTIVE: 'True', CREATED_AT: ts, CREATED_BY: adminUserId, UPDATED_AT: ts, UPDATED_BY: adminUserId },
    { DEPARTMENT_ID: 'DEPT-004', DEPARTMENT_CODE: 'QC', DEPARTMENT_NAME: 'Quality Control & Laboratorium', PARENT_DEPARTMENT_ID: '', DESCRIPTION: 'Pengujian mutu bahan baku dan produk jadi', IS_ACTIVE: 'True', CREATED_AT: ts, CREATED_BY: adminUserId, UPDATED_AT: ts, UPDATED_BY: adminUserId },
    { DEPARTMENT_ID: 'DEPT-005', DEPARTMENT_CODE: 'WH', DEPARTMENT_NAME: 'Gudang & Logistik', PARENT_DEPARTMENT_ID: '', DESCRIPTION: 'Penyimpanan material dan distribusi armada', IS_ACTIVE: 'True', CREATED_AT: ts, CREATED_BY: adminUserId, UPDATED_AT: ts, UPDATED_BY: adminUserId },
  ];

  base.ASSET_LOCATIONS = [
    { LOCATION_ID: 'LOC-001', LOCATION_CODE: 'HQ-JKT', LOCATION_NAME: 'Kantor Pusat Jakarta', LOCATION_TYPE: 'OFFICE', PARENT_LOCATION_ID: '', ADDRESS: 'Jl. Jend. Sudirman Kav. 52', PROVINCE: 'DKI Jakarta', CITY_REGENCY: 'Jakarta Selatan', DISTRICT: 'Kebayoran Baru', VILLAGE: 'Senayan', BUILDING: 'Gedung Utama', FLOOR: 'Lantai 1-4', ROOM_AREA: 'Area Kantor Pusat', NOTES: 'Lokasi kantor utama perusahaan', IS_ACTIVE: 'True', CREATED_AT: ts, CREATED_BY: adminUserId, UPDATED_AT: ts, UPDATED_BY: adminUserId },
    { LOCATION_ID: 'LOC-002', LOCATION_CODE: 'PLT-BKS', LOCATION_NAME: 'Pabrik Utama Bekasi', LOCATION_TYPE: 'FACTORY', PARENT_LOCATION_ID: '', ADDRESS: 'Kawasan Industri Jababeka Blok C-12', PROVINCE: 'Jawa Barat', CITY_REGENCY: 'Kab. Bekasi', DISTRICT: 'Cikarang Utara', VILLAGE: 'Mekarmukti', BUILDING: 'Plant A', FLOOR: 'Lantai 1', ROOM_AREA: 'Lini Produksi Utama', NOTES: 'Fasilitas produksi utama', IS_ACTIVE: 'True', CREATED_AT: ts, CREATED_BY: adminUserId, UPDATED_AT: ts, UPDATED_BY: adminUserId },
    { LOCATION_ID: 'LOC-003', LOCATION_CODE: 'LAB-BKS', LOCATION_NAME: 'Laboratorium QC Plant A', LOCATION_TYPE: 'LAB', PARENT_LOCATION_ID: '', ADDRESS: 'Kawasan Industri Jababeka Blok C-12', PROVINCE: 'Jawa Barat', CITY_REGENCY: 'Kab. Bekasi', DISTRICT: 'Cikarang Utara', VILLAGE: 'Mekarmukti', BUILDING: 'Plant A', FLOOR: 'Lantai 2', ROOM_AREA: 'Ruang Lab QC', NOTES: 'Ruang pengujian suhu terkontrol', IS_ACTIVE: 'True', CREATED_AT: ts, CREATED_BY: adminUserId, UPDATED_AT: ts, UPDATED_BY: adminUserId },
    { LOCATION_ID: 'LOC-004', LOCATION_CODE: 'WH-BKS', LOCATION_NAME: 'Gudang Distribusi Bekasi', LOCATION_TYPE: 'WAREHOUSE', PARENT_LOCATION_ID: '', ADDRESS: 'Kawasan Industri Jababeka Blok C-14', PROVINCE: 'Jawa Barat', CITY_REGENCY: 'Kab. Bekasi', DISTRICT: 'Cikarang Utara', VILLAGE: 'Mekarmukti', BUILDING: 'Warehouse B', FLOOR: 'Lantai 1', ROOM_AREA: 'Zona Rak & Loading Dock', NOTES: 'Gudang barang jadi', IS_ACTIVE: 'True', CREATED_AT: ts, CREATED_BY: adminUserId, UPDATED_AT: ts, UPDATED_BY: adminUserId },
  ];

  base.EMPLOYEES = [
    { EMPLOYEE_ID: 'EMP-001', EMPLOYEE_CODE: 'NIK-001', EMPLOYEE_NAME: adminName || 'Administrator Aset', DEPARTMENT_ID: 'DEPT-001', POSITION: 'Asset & GA Manager', EMPLOYMENT_STATUS: 'TETAP', IS_ACTIVE: 'True', CREATED_AT: ts, CREATED_BY: adminUserId, UPDATED_AT: ts, UPDATED_BY: adminUserId },
    { EMPLOYEE_ID: 'EMP-002', EMPLOYEE_CODE: 'NIK-014', EMPLOYEE_NAME: 'Budi Santoso', DEPARTMENT_ID: 'DEPT-002', POSITION: 'IT Infrastructure Lead', EMPLOYMENT_STATUS: 'TETAP', IS_ACTIVE: 'True', CREATED_AT: ts, CREATED_BY: adminUserId, UPDATED_AT: ts, UPDATED_BY: adminUserId },
    { EMPLOYEE_ID: 'EMP-003', EMPLOYEE_CODE: 'NIK-027', EMPLOYEE_NAME: 'Siti Rahmawati', DEPARTMENT_ID: 'DEPT-004', POSITION: 'QC Laboratory Supervisor', EMPLOYMENT_STATUS: 'TETAP', IS_ACTIVE: 'True', CREATED_AT: ts, CREATED_BY: adminUserId, UPDATED_AT: ts, UPDATED_BY: adminUserId },
    { EMPLOYEE_ID: 'EMP-004', EMPLOYEE_CODE: 'NIK-042', EMPLOYEE_NAME: 'Hendro Wijaya', DEPARTMENT_ID: 'DEPT-003', POSITION: 'Production Engineering Head', EMPLOYMENT_STATUS: 'TETAP', IS_ACTIVE: 'True', CREATED_AT: ts, CREATED_BY: adminUserId, UPDATED_AT: ts, UPDATED_BY: adminUserId },
  ];

  base.USERS = [
    { USER_ID: adminUserId, USERNAME: adminEmail, EMPLOYEE_ID: 'EMP-001', USER_STATUS: 'ADMIN', IS_ACTIVE: 'True', CREATED_AT: ts, CREATED_BY: adminUserId, UPDATED_AT: ts, UPDATED_BY: adminUserId },
  ];

  base.ASSETS = [];
  base.ASSET_DOCUMENTS = [];
  base.ASSET_HISTORY = [];

  return base;
}

/**
 * Creates a brand-new 41-sheet Google Spreadsheet styled with Enterprise Navy headers
 * and pre-seeded with PETUNJUK, 25 ASSET_CATEGORIES, 297 ASSET_SUBCATEGORIES, FIELD_DICTIONARY, and creator ADMIN user.
 */
export async function createInventorySpreadsheet(
  accessToken: string,
  spreadsheetTitle: string,
  adminEmail: string,
  adminName: string,
  includeStarterData: boolean
): Promise<{ connection: SpreadsheetConnectionInfo; state: DatabaseState }> {
  const sheetsPayload = ALL_SHEET_NAMES_ORDERED.map((logicalName, index) => {
    const headers = getHeadersForSheet(logicalName);
    return {
      properties: {
        sheetId: index + 1,
        title: getExcelSafeTabName(logicalName),
        gridProperties: {
          frozenRowCount: 1,
          rowCount: 1000,
          columnCount: Math.max(26, headers.length + 4),
        },
      },
    };
  });

  const created = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets: Array<{ properties: { sheetId: number; title: string } }>;
  }>(SHEETS_BASE_URL, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: spreadsheetTitle || 'Database Inventaris Aset Perusahaan',
        timeZone: 'Asia/Jakarta',
      },
      sheets: sheetsPayload,
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  const tabMap: Record<string, string> = {};
  for (const s of created.sheets) {
    const logical = getLogicalSheetName(s.properties.title);
    tabMap[logical] = s.properties.title;
  }

  const ts = nowJakartaTimestamp();
  const adminUserId = 'USR-001';
  const dbState: DatabaseState = includeStarterData
    ? buildStarterData(adminUserId, adminEmail, adminName)
    : (() => {
        const empty = createEmptyDatabaseState();
        empty.USERS = [
          {
            USER_ID: adminUserId,
            USERNAME: adminEmail,
            EMPLOYEE_ID: '',
            USER_STATUS: 'ADMIN',
            IS_ACTIVE: 'True',
            CREATED_AT: ts,
            CREATED_BY: adminUserId,
            UPDATED_AT: ts,
            UPDATED_BY: adminUserId,
          },
        ];
        return empty;
      })();

  // Prepare batch value writes for all 41 sheets
  const valueData: Array<{ range: string; values: string[][] }> = [];

  for (const logicalName of ALL_SHEET_NAMES_ORDERED) {
    const tabTitle = tabMap[logicalName] ?? getExcelSafeTabName(logicalName);
    const headers = getHeadersForSheet(logicalName);
    let rows: Array<Record<string, unknown>> = [];

    if (logicalName === 'PETUNJUK') {
      rows = PETUNJUK_ROWS;
    } else if (logicalName === 'FIELD_DICTIONARY') {
      rows = FIELD_DICTIONARY_ROWS;
    } else if (logicalName in SPEC_SHEET_HEADERS) {
      rows = dbState.specs[logicalName] ?? [];
    } else {
      rows = ((dbState[logicalName as keyof Omit<DatabaseState, 'specs'>] ?? []) as unknown) as Array<Record<string, unknown>>;
    }

    valueData.push({
      range: `${escapeTabForA1(tabTitle)}!A1`,
      values: rowsToMatrix(headers, rows),
    });
  }

  await sheetsFetch(`${SHEETS_BASE_URL}/${spreadsheetId}/values:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data: valueData,
    }),
  });

  // Apply Enterprise Navy header formatting to row 1 header cells of every tab
  const formatRequests = created.sheets.map((s) => {
    const logical = getLogicalSheetName(s.properties.title);
    const colCount = Math.max(1, getHeadersForSheet(logical).length);
    return {
      repeatCell: {
        range: {
          sheetId: s.properties.sheetId,
          startRowIndex: 0,
          endRowIndex: 1,
          startColumnIndex: 0,
          endColumnIndex: colCount,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.059, green: 0.161, blue: 0.29 }, // #0F294A
            textFormat: {
              foregroundColor: { red: 1, green: 1, blue: 1 },
              bold: true,
              fontSize: 10,
            },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    };
  });

  await sheetsFetch(`${SHEETS_BASE_URL}/${spreadsheetId}:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({ requests: formatRequests }),
  });

  return {
    connection: {
      spreadsheetId,
      title: created.properties.title,
      spreadsheetUrl: created.spreadsheetUrl,
      tabMap,
    },
    state: dbState,
  };
}

/**
 * Inspects an existing Google Spreadsheet, discovers tab names dynamically
 * (handling ASSET_WH_HANDLING vs ASSET_WAREHOUSE_HANDLING_EQUIPMENT),
 * auto-provisions any missing required tabs and expands narrow columns,
 * and loads all 41 sheets in a single batchGet.
 */
export async function loadSpreadsheetDatabase(
  accessToken: string,
  rawSpreadsheetId: string
): Promise<{ connection: SpreadsheetConnectionInfo; state: DatabaseState; createdMissingTabs: string[] }> {
  const spreadsheetId = extractSpreadsheetId(rawSpreadsheetId);

  const meta = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets: Array<{
      properties: {
        sheetId: number;
        title: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(
    `${SHEETS_BASE_URL}/${spreadsheetId}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))`,
    accessToken
  );

  const tabMap: Record<string, string> = {};
  const expandColumnRequests: Array<Record<string, unknown>> = [];

  for (const s of meta.sheets) {
    const title = s.properties.title;
    const logical = getLogicalSheetName(title);
    tabMap[logical] = title;

    const neededCols = getHeadersForSheet(logical).length;
    const currentCols = s.properties.gridProperties?.columnCount ?? 26;
    if (neededCols > currentCols) {
      expandColumnRequests.push({
        updateSheetProperties: {
          properties: {
            sheetId: s.properties.sheetId,
            gridProperties: {
              columnCount: neededCols + 4,
            },
          },
          fields: 'gridProperties.columnCount',
        },
      });
    }
  }

  // Find missing sheets (e.g. if user created an empty sheet)
  const missingLogical = ALL_SHEET_NAMES_ORDERED.filter((logical) => !tabMap[logical]);
  const createdMissingTabs: string[] = [];

  const structureRequests: Array<Record<string, unknown>> = [...expandColumnRequests];

  if (missingLogical.length > 0) {
    for (const logical of missingLogical) {
      const safeTitle = getExcelSafeTabName(logical);
      const headers = getHeadersForSheet(logical);
      tabMap[logical] = safeTitle;
      createdMissingTabs.push(safeTitle);
      structureRequests.push({
        addSheet: {
          properties: {
            title: safeTitle,
            gridProperties: {
              frozenRowCount: 1,
              rowCount: 1000,
              columnCount: Math.max(26, headers.length + 4),
            },
          },
        },
      });
    }
  }

  if (structureRequests.length > 0) {
    await sheetsFetch(`${SHEETS_BASE_URL}/${spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({ requests: structureRequests }),
    });
  }

  if (missingLogical.length > 0) {
    // Write headers (and seed categories/subcategories/petunjuk/dictionary if newly created)
    const initValues: Array<{ range: string; values: string[][] }> = missingLogical.map((logical) => {
      const headers = getHeadersForSheet(logical);
      let seedRows: Array<Record<string, unknown>> = [];
      if (logical === 'PETUNJUK') seedRows = PETUNJUK_ROWS;
      else if (logical === 'FIELD_DICTIONARY') seedRows = FIELD_DICTIONARY_ROWS;
      else if (logical === 'ASSET_CATEGORIES') seedRows = DEFAULT_CATEGORIES as unknown as Array<Record<string, unknown>>;
      else if (logical === 'ASSET_SUBCATEGORIES') seedRows = DEFAULT_SUBCATEGORIES as unknown as Array<Record<string, unknown>>;
      return {
        range: `${escapeTabForA1(tabMap[logical])}!A1`,
        values: rowsToMatrix(headers, seedRows),
      };
    });

    await sheetsFetch(`${SHEETS_BASE_URL}/${spreadsheetId}/values:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: initValues,
      }),
    });
  }

  // BatchGet all 39 data sheets (+ optional COMPANY_PROFILE & ROLE_PERMISSIONS tabs if present)
  const dataSheets = ALL_SHEET_NAMES_ORDERED.filter(
    (name) => name !== 'PETUNJUK' && name !== 'FIELD_DICTIONARY'
  );
  if (tabMap[COMPANY_PROFILE_SHEET_NAME]) {
    dataSheets.push(COMPANY_PROFILE_SHEET_NAME);
  }
  if (tabMap[ROLE_PERMISSIONS_SHEET_NAME]) {
    dataSheets.push(ROLE_PERMISSIONS_SHEET_NAME);
  }
  if (tabMap[USER_CREDENTIALS_SHEET_NAME]) {
    dataSheets.push(USER_CREDENTIALS_SHEET_NAME);
  }
  if (tabMap[ASSET_STATUSES_SHEET_NAME]) {
    dataSheets.push(ASSET_STATUSES_SHEET_NAME);
  }
  if (tabMap[ASSET_CONDITIONS_SHEET_NAME]) {
    dataSheets.push(ASSET_CONDITIONS_SHEET_NAME);
  }

  const rangeParams = dataSheets
    .map((logical) => `ranges=${encodeURIComponent(escapeTabForA1(tabMap[logical]))}`)
    .join('&');

  const batchRes = await sheetsFetch<{
    valueRanges: Array<{ range: string; values?: string[][] }>;
  }>(`${SHEETS_BASE_URL}/${spreadsheetId}/values:batchGet?${rangeParams}`, accessToken);

  const state = createEmptyDatabaseState();

  dataSheets.forEach((logical, idx) => {
    const values = batchRes.valueRanges?.[idx]?.values;
    const headers = getHeadersForSheet(logical);
    const parsed = matrixToObjects<Record<string, string>>(headers, values);

    if (logical === COMPANY_PROFILE_SHEET_NAME) {
      const merged: CompanyProfile = { ...DEFAULT_COMPANY_PROFILE };
      for (const row of parsed) {
        const key = row.SETTING_KEY?.trim() as keyof CompanyProfile;
        if (key && key in merged) {
          merged[key] = row.SETTING_VALUE ?? '';
        }
        if (row.UPDATED_AT) merged.UPDATED_AT = row.UPDATED_AT;
        if (row.UPDATED_BY) merged.UPDATED_BY = row.UPDATED_BY;
      }
      state.COMPANY_PROFILE = merged;
    } else if (logical === ROLE_PERMISSIONS_SHEET_NAME) {
      const merged = cloneDefaultRolePermissions();
      for (const row of parsed) {
        const pKey = row.PERMISSION_KEY?.trim() as PermissionKey;
        if (!pKey || !ALL_PERMISSION_KEYS.includes(pKey)) continue;
        // ADMIN always retains full governance access
        merged.ADMIN[pKey] = true;
        if (row.STAFF !== undefined && row.STAFF !== '') {
          merged.STAFF[pKey] = isTruthyString(row.STAFF);
        }
        if (row.VIEWER !== undefined && row.VIEWER !== '') {
          merged.VIEWER[pKey] = isTruthyString(row.VIEWER);
        }
      }
      state.ROLE_PERMISSIONS = merged;
    } else if (logical === USER_CREDENTIALS_SHEET_NAME) {
      state.USER_CREDENTIALS = parsed as unknown as UserCredentialRecord[];
    } else if (logical === ASSET_STATUSES_SHEET_NAME) {
      state.ASSET_STATUSES =
        parsed.length > 0
          ? (parsed as unknown as AssetStatusRecord[])
          : [...DEFAULT_ASSET_STATUSES];
    } else if (logical === ASSET_CONDITIONS_SHEET_NAME) {
      state.ASSET_CONDITIONS =
        parsed.length > 0
          ? (parsed as unknown as AssetConditionRecord[])
          : [...DEFAULT_ASSET_CONDITIONS];
    } else if (logical in SPEC_SHEET_HEADERS) {
      state.specs[logical] = parsed;
    } else if (logical === 'ASSET_CATEGORIES') {
      state.ASSET_CATEGORIES = parsed.length > 0 ? (parsed as unknown as DatabaseState['ASSET_CATEGORIES']) : [...DEFAULT_CATEGORIES];
    } else if (logical === 'ASSET_SUBCATEGORIES') {
      state.ASSET_SUBCATEGORIES = parsed.length > 0 ? (parsed as unknown as DatabaseState['ASSET_SUBCATEGORIES']) : [...DEFAULT_SUBCATEGORIES];
    } else {
      (state as unknown as Record<string, unknown>)[logical] = parsed;
    }
  });

  return {
    connection: {
      spreadsheetId: meta.spreadsheetId,
      title: meta.properties.title,
      spreadsheetUrl: meta.spreadsheetUrl,
      tabMap,
    },
    state,
    createdMissingTabs,
  };
}

/**
 * Syncs one or more logical sheets cleanly to Google Sheets (batchClear + batchUpdate).
 */
export async function syncSheetsToGoogle(
  accessToken: string,
  spreadsheetId: string,
  tabMap: Record<string, string>,
  sheetUpdates: Array<{ logicalName: string; rows: Array<Record<string, unknown>> }>
): Promise<void> {
  if (sheetUpdates.length === 0) return;

  const clearRanges: string[] = [];
  const updateData: Array<{ range: string; values: string[][] }> = [];

  for (const item of sheetUpdates) {
    const tabTitle = tabMap[item.logicalName] ?? getExcelSafeTabName(item.logicalName);
    const headers = getHeadersForSheet(item.logicalName);
    if (headers.length === 0) continue;

    const escaped = escapeTabForA1(tabTitle);
    clearRanges.push(escaped);
    updateData.push({
      range: `${escaped}!A1`,
      values: rowsToMatrix(headers, item.rows),
    });
  }

  await sheetsFetch(`${SHEETS_BASE_URL}/${spreadsheetId}/values:batchClear`, accessToken, {
    method: 'POST',
    body: JSON.stringify({ ranges: clearRanges }),
  });

  await sheetsFetch(`${SHEETS_BASE_URL}/${spreadsheetId}/values:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data: updateData,
    }),
  });
}

/**
 * Ensures a companion Master Data tab (e.g. ASSET_STATUSES or ASSET_CONDITIONS)
 * exists in the connected Google Spreadsheet, provisions it if absent, and writes rows.
 */
export async function saveCompanionTabToGoogle(
  accessToken: string,
  connection: SpreadsheetConnectionInfo,
  logicalSheetName: string,
  rows: Array<Record<string, unknown>>
): Promise<{ updatedTabMap: Record<string, string> }> {
  const nextTabMap = { ...connection.tabMap };
  const headers = getHeadersForSheet(logicalSheetName);

  if (!nextTabMap[logicalSheetName]) {
    const addRes = await sheetsFetch<{
      replies?: Array<{ addSheet?: { properties?: { sheetId?: number } } }>;
    }>(`${SHEETS_BASE_URL}/${connection.spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            addSheet: {
              properties: {
                title: logicalSheetName,
                gridProperties: {
                  frozenRowCount: 1,
                  rowCount: 200,
                  columnCount: Math.max(12, headers.length + 2),
                },
              },
            },
          },
        ],
      }),
    });

    const newSheetId = addRes.replies?.[0]?.addSheet?.properties?.sheetId;
    if (typeof newSheetId === 'number') {
      await sheetsFetch(`${SHEETS_BASE_URL}/${connection.spreadsheetId}:batchUpdate`, accessToken, {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              repeatCell: {
                range: {
                  sheetId: newSheetId,
                  startRowIndex: 0,
                  endRowIndex: 1,
                  startColumnIndex: 0,
                  endColumnIndex: headers.length,
                },
                cell: {
                  userEnteredFormat: {
                    backgroundColor: { red: 0.059, green: 0.161, blue: 0.29 },
                    textFormat: {
                      foregroundColor: { red: 1, green: 1, blue: 1 },
                      bold: true,
                      fontSize: 10,
                    },
                  },
                },
                fields: 'userEnteredFormat(backgroundColor,textFormat)',
              },
            },
          ],
        }),
      });
    }
    nextTabMap[logicalSheetName] = logicalSheetName;
  }

  await syncSheetsToGoogle(accessToken, connection.spreadsheetId, nextTabMap, [
    { logicalName: logicalSheetName, rows },
  ]);

  return { updatedTabMap: nextTabMap };
}

/**
 * Saves Company Profile settings to a dedicated COMPANY_PROFILE sheet,
 * automatically provisioning the tab if the spreadsheet does not have it yet.
 */
export async function saveCompanyProfileToGoogle(
  accessToken: string,
  connection: SpreadsheetConnectionInfo,
  profile: CompanyProfile,
  actorUserId: string
): Promise<{ updatedTabMap: Record<string, string>; savedProfile: CompanyProfile }> {
  const nextTabMap = { ...connection.tabMap };

  if (!nextTabMap[COMPANY_PROFILE_SHEET_NAME]) {
    const addRes = await sheetsFetch<{
      replies?: Array<{ addSheet?: { properties?: { sheetId?: number } } }>;
    }>(`${SHEETS_BASE_URL}/${connection.spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            addSheet: {
              properties: {
                title: COMPANY_PROFILE_SHEET_NAME,
                gridProperties: {
                  frozenRowCount: 1,
                  rowCount: 100,
                  columnCount: 10,
                },
              },
            },
          },
        ],
      }),
    });

    const newSheetId = addRes.replies?.[0]?.addSheet?.properties?.sheetId;
    if (typeof newSheetId === 'number') {
      await sheetsFetch(`${SHEETS_BASE_URL}/${connection.spreadsheetId}:batchUpdate`, accessToken, {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              repeatCell: {
                range: {
                  sheetId: newSheetId,
                  startRowIndex: 0,
                  endRowIndex: 1,
                  startColumnIndex: 0,
                  endColumnIndex: 4,
                },
                cell: {
                  userEnteredFormat: {
                    backgroundColor: { red: 0.059, green: 0.161, blue: 0.29 },
                    textFormat: {
                      foregroundColor: { red: 1, green: 1, blue: 1 },
                      bold: true,
                      fontSize: 10,
                    },
                  },
                },
                fields: 'userEnteredFormat(backgroundColor,textFormat)',
              },
            },
          ],
        }),
      });
    }
    nextTabMap[COMPANY_PROFILE_SHEET_NAME] = COMPANY_PROFILE_SHEET_NAME;
  }

  const ts = nowJakartaTimestamp();
  const savedProfile: CompanyProfile = {
    ...profile,
    UPDATED_AT: ts,
    UPDATED_BY: actorUserId,
  };

  const keysToPersist: Array<keyof CompanyProfile> = [
    'APP_NAME',
    'COMPANY_NAME',
    'COMPANY_CODE',
    'INDUSTRY',
    'TAX_ID_NPWP',
    'ADDRESS',
    'CITY_PROVINCE',
    'PHONE',
    'EMAIL',
    'WEBSITE',
    'LOGO_URL',
    'QR_LABEL_HEADER',
    'ASSET_CODE_PREFIX',
    'TIMEZONE',
  ];

  const rows = keysToPersist.map((k) => ({
    SETTING_KEY: k,
    SETTING_VALUE: savedProfile[k] ?? '',
    UPDATED_AT: ts,
    UPDATED_BY: actorUserId,
  }));

  await syncSheetsToGoogle(accessToken, connection.spreadsheetId, nextTabMap, [
    { logicalName: COMPANY_PROFILE_SHEET_NAME, rows },
  ]);

  return { updatedTabMap: nextTabMap, savedProfile };
}

/**
 * Saves the Role Permission Matrix to a dedicated ROLE_PERMISSIONS sheet,
 * automatically provisioning the tab if not yet present in the spreadsheet.
 */
export async function saveRolePermissionsToGoogle(
  accessToken: string,
  connection: SpreadsheetConnectionInfo,
  permissions: RolePermissionsMap,
  actorUserId: string
): Promise<{ updatedTabMap: Record<string, string>; savedPermissions: RolePermissionsMap }> {
  const nextTabMap = { ...connection.tabMap };

  if (!nextTabMap[ROLE_PERMISSIONS_SHEET_NAME]) {
    const addRes = await sheetsFetch<{
      replies?: Array<{ addSheet?: { properties?: { sheetId?: number } } }>;
    }>(`${SHEETS_BASE_URL}/${connection.spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            addSheet: {
              properties: {
                title: ROLE_PERMISSIONS_SHEET_NAME,
                gridProperties: {
                  frozenRowCount: 1,
                  rowCount: 100,
                  columnCount: 10,
                },
              },
            },
          },
        ],
      }),
    });

    const newSheetId = addRes.replies?.[0]?.addSheet?.properties?.sheetId;
    if (typeof newSheetId === 'number') {
      await sheetsFetch(`${SHEETS_BASE_URL}/${connection.spreadsheetId}:batchUpdate`, accessToken, {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              repeatCell: {
                range: {
                  sheetId: newSheetId,
                  startRowIndex: 0,
                  endRowIndex: 1,
                  startColumnIndex: 0,
                  endColumnIndex: 6,
                },
                cell: {
                  userEnteredFormat: {
                    backgroundColor: { red: 0.059, green: 0.161, blue: 0.29 },
                    textFormat: {
                      foregroundColor: { red: 1, green: 1, blue: 1 },
                      bold: true,
                      fontSize: 10,
                    },
                  },
                },
                fields: 'userEnteredFormat(backgroundColor,textFormat)',
              },
            },
          ],
        }),
      });
    }
    nextTabMap[ROLE_PERMISSIONS_SHEET_NAME] = ROLE_PERMISSIONS_SHEET_NAME;
  }

  const ts = nowJakartaTimestamp();
  const normalized: RolePermissionsMap = {
    ADMIN: { ...DEFAULT_ROLE_PERMISSIONS.ADMIN },
    STAFF: { ...permissions.STAFF },
    VIEWER: { ...permissions.VIEWER },
  };

  const rows = ALL_PERMISSION_KEYS.map((key) => ({
    PERMISSION_KEY: key,
    ADMIN: 'True',
    STAFF: normalized.STAFF[key] ? 'True' : 'False',
    VIEWER: normalized.VIEWER[key] ? 'True' : 'False',
    UPDATED_AT: ts,
    UPDATED_BY: actorUserId,
  }));

  await syncSheetsToGoogle(accessToken, connection.spreadsheetId, nextTabMap, [
    { logicalName: ROLE_PERMISSIONS_SHEET_NAME, rows },
  ]);

  return { updatedTabMap: nextTabMap, savedPermissions: normalized };
}

/**
 * Saves encrypted user login credentials & password-reset status to the dedicated
 * USER_CREDENTIALS sheet, automatically provisioning the tab if not yet present.
 */
export async function saveUserCredentialsToGoogle(
  accessToken: string,
  connection: SpreadsheetConnectionInfo,
  credentials: UserCredentialRecord[]
): Promise<{ updatedTabMap: Record<string, string>; savedCredentials: UserCredentialRecord[] }> {
  const nextTabMap = { ...connection.tabMap };

  if (!nextTabMap[USER_CREDENTIALS_SHEET_NAME]) {
    const addRes = await sheetsFetch<{
      replies?: Array<{ addSheet?: { properties?: { sheetId?: number } } }>;
    }>(`${SHEETS_BASE_URL}/${connection.spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            addSheet: {
              properties: {
                title: USER_CREDENTIALS_SHEET_NAME,
                gridProperties: {
                  frozenRowCount: 1,
                  rowCount: 1000,
                  columnCount: 14,
                },
              },
            },
          },
        ],
      }),
    });

    const newSheetId = addRes.replies?.[0]?.addSheet?.properties?.sheetId;
    if (typeof newSheetId === 'number') {
      await sheetsFetch(`${SHEETS_BASE_URL}/${connection.spreadsheetId}:batchUpdate`, accessToken, {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              repeatCell: {
                range: {
                  sheetId: newSheetId,
                  startRowIndex: 0,
                  endRowIndex: 1,
                  startColumnIndex: 0,
                  endColumnIndex: 10,
                },
                cell: {
                  userEnteredFormat: {
                    backgroundColor: { red: 0.059, green: 0.161, blue: 0.29 },
                    textFormat: {
                      foregroundColor: { red: 1, green: 1, blue: 1 },
                      bold: true,
                      fontSize: 10,
                    },
                  },
                },
                fields: 'userEnteredFormat(backgroundColor,textFormat)',
              },
            },
          ],
        }),
      });
    }
    nextTabMap[USER_CREDENTIALS_SHEET_NAME] = USER_CREDENTIALS_SHEET_NAME;
  }

  await syncSheetsToGoogle(accessToken, connection.spreadsheetId, nextTabMap, [
    {
      logicalName: USER_CREDENTIALS_SHEET_NAME,
      rows: credentials as unknown as Array<Record<string, unknown>>,
    },
  ]);

  return { updatedTabMap: nextTabMap, savedCredentials: credentials };
}

/**
 * Resolves the signed-in user's role from the USERS sheet.
 * If the USERS sheet is empty, the first authenticated user is treated as ADMIN.
 */
export function resolveUserRole(
  email: string | null | undefined,
  users: DatabaseState['USERS']
): { role: UserRole; userId: string; matchedRecord?: DatabaseState['USERS'][number] } {
  const normalizedEmail = (email ?? '').trim().toLowerCase();
  if (users.length === 0) {
    return { role: 'ADMIN', userId: 'USR-001' };
  }

  const matched = users.find(
    (u) =>
      u.USERNAME.trim().toLowerCase() === normalizedEmail &&
      u.IS_ACTIVE.trim().toLowerCase() !== 'false'
  );

  if (!matched) {
    return { role: 'VIEWER', userId: normalizedEmail || 'GUEST' };
  }

  const statusUpper = (matched.USER_STATUS || '').trim().toUpperCase();
  let role: UserRole = 'VIEWER';
  if (statusUpper.includes('ADMIN')) role = 'ADMIN';
  else if (statusUpper.includes('STAFF') || statusUpper.includes('OPERATOR') || statusUpper.includes('EDITOR')) role = 'STAFF';
  else role = 'VIEWER';

  return { role, userId: matched.USER_ID || normalizedEmail, matchedRecord: matched };
}

export function getCoreSheetHeaders(name: string): string[] {
  return CORE_SHEET_HEADERS[name] ?? SPEC_SHEET_HEADERS[name] ?? [];
}

/**
 * Parses raw 2D string matrices returned from a Google Apps Script Web App (`loadAll`)
 * into a complete DatabaseState matching the 41 standard sheets + companion tabs.
 */
export function parseSheetsRawMapToDatabaseState(
  rawSheets: Record<string, string[][]>
): DatabaseState {
  const state = createEmptyDatabaseState();

  for (const [rawTabName, values] of Object.entries(rawSheets)) {
    const logical = getLogicalSheetName(rawTabName);
    const headers = getHeadersForSheet(logical);
    if (headers.length === 0) continue;

    const parsed = matrixToObjects<Record<string, string>>(headers, values);

    if (logical === COMPANY_PROFILE_SHEET_NAME) {
      const merged: CompanyProfile = { ...DEFAULT_COMPANY_PROFILE };
      for (const row of parsed) {
        const key = row.SETTING_KEY?.trim() as keyof CompanyProfile;
        if (key && key in merged) {
          merged[key] = row.SETTING_VALUE ?? '';
        }
        if (row.UPDATED_AT) merged.UPDATED_AT = row.UPDATED_AT;
        if (row.UPDATED_BY) merged.UPDATED_BY = row.UPDATED_BY;
      }
      state.COMPANY_PROFILE = merged;
    } else if (logical === ROLE_PERMISSIONS_SHEET_NAME) {
      const merged = cloneDefaultRolePermissions();
      for (const row of parsed) {
        const pKey = row.PERMISSION_KEY?.trim() as PermissionKey;
        if (!pKey || !ALL_PERMISSION_KEYS.includes(pKey)) continue;
        merged.ADMIN[pKey] = true;
        if (row.STAFF !== undefined && row.STAFF !== '') {
          merged.STAFF[pKey] = isTruthyString(row.STAFF);
        }
        if (row.VIEWER !== undefined && row.VIEWER !== '') {
          merged.VIEWER[pKey] = isTruthyString(row.VIEWER);
        }
      }
      state.ROLE_PERMISSIONS = merged;
    } else if (logical === USER_CREDENTIALS_SHEET_NAME) {
      state.USER_CREDENTIALS = parsed as unknown as UserCredentialRecord[];
    } else if (logical === ASSET_STATUSES_SHEET_NAME) {
      state.ASSET_STATUSES =
        parsed.length > 0
          ? (parsed as unknown as AssetStatusRecord[])
          : [...DEFAULT_ASSET_STATUSES];
    } else if (logical === ASSET_CONDITIONS_SHEET_NAME) {
      state.ASSET_CONDITIONS =
        parsed.length > 0
          ? (parsed as unknown as AssetConditionRecord[])
          : [...DEFAULT_ASSET_CONDITIONS];
    } else if (logical in SPEC_SHEET_HEADERS) {
      state.specs[logical] = parsed;
    } else if (logical === 'ASSET_CATEGORIES') {
      state.ASSET_CATEGORIES =
        parsed.length > 0
          ? (parsed as unknown as DatabaseState['ASSET_CATEGORIES'])
          : [...DEFAULT_CATEGORIES];
    } else if (logical === 'ASSET_SUBCATEGORIES') {
      state.ASSET_SUBCATEGORIES =
        parsed.length > 0
          ? (parsed as unknown as DatabaseState['ASSET_SUBCATEGORIES'])
          : [...DEFAULT_SUBCATEGORIES];
    } else if (logical in state) {
      (state as unknown as Record<string, unknown>)[logical] = parsed;
    }
  }

  return state;
}

/**
 * Serializes one or more logical sheets from DatabaseState into Apps Script sync payloads.
 */
export function buildScriptUpdatesForSheets(
  state: DatabaseState,
  logicalSheetNames: string[],
  actorUserId: string
): Array<{ tabName: string; headers: string[]; rows: Array<Record<string, unknown>> }> {
  const uniqueNames = Array.from(new Set(logicalSheetNames));
  const updates: Array<{ tabName: string; headers: string[]; rows: Array<Record<string, unknown>> }> = [];

  for (const logical of uniqueNames) {
    const headers = getHeadersForSheet(logical);
    if (headers.length === 0) continue;
    const tabName = getExcelSafeTabName(logical);

    if (logical === COMPANY_PROFILE_SHEET_NAME) {
      const ts = nowJakartaTimestamp();
      const rows = (Object.keys(DEFAULT_COMPANY_PROFILE) as Array<keyof CompanyProfile>)
        .filter((k) => k !== 'UPDATED_AT' && k !== 'UPDATED_BY')
        .map((k) => ({
          SETTING_KEY: k,
          SETTING_VALUE: state.COMPANY_PROFILE[k] ?? '',
          UPDATED_AT: ts,
          UPDATED_BY: actorUserId,
        }));
      updates.push({ tabName, headers, rows });
    } else if (logical === ROLE_PERMISSIONS_SHEET_NAME) {
      const ts = nowJakartaTimestamp();
      const rows = ALL_PERMISSION_KEYS.map((pKey) => ({
        PERMISSION_KEY: pKey,
        ADMIN: 'True',
        STAFF: state.ROLE_PERMISSIONS.STAFF[pKey] ? 'True' : 'False',
        VIEWER: state.ROLE_PERMISSIONS.VIEWER[pKey] ? 'True' : 'False',
        UPDATED_AT: ts,
        UPDATED_BY: actorUserId,
      }));
      updates.push({ tabName, headers, rows });
    } else if (logical === 'PETUNJUK') {
      updates.push({ tabName, headers, rows: PETUNJUK_ROWS });
    } else if (logical === 'FIELD_DICTIONARY') {
      updates.push({ tabName, headers, rows: FIELD_DICTIONARY_ROWS });
    } else if (logical in SPEC_SHEET_HEADERS) {
      updates.push({
        tabName,
        headers,
        rows: (state.specs[logical] ?? []) as Array<Record<string, unknown>>,
      });
    } else {
      const key = logical as keyof Omit<DatabaseState, 'specs'>;
      updates.push({
        tabName,
        headers,
        rows: (state[key] ?? []) as unknown as Array<Record<string, unknown>>,
      });
    }
  }

  return updates;
}

