import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Link2,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shield,
  ShieldCheck,
  Terminal,
  Upload,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import {
  CompanyProfile,
  DatabaseState,
  IntegrationConnectionMode,
  IntegrationSettingsSummary,
  PermissionKey,
  RolePermissionsMap,
  UserRecord,
  UserRole,
} from '../types/inventory';
import {
  ALL_PERMISSION_KEYS,
  cloneDefaultRolePermissions,
  SpreadsheetConnectionInfo,
} from '../services/googleSheetsService';
import { generateId, isTruthyString } from '../utils/formatters';

export type SettingsTab = 'company' | 'roles' | 'users' | 'integration';

export interface UserPasswordOptions {
  password?: string;
  mustChangePassword?: boolean;
}

function extractSpreadsheetIdClient(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const match = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/.exec(trimmed);
  return match?.[1] || trimmed;
}

function escapeSingleQuotedJs(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, '');
}

function generateSecureToken(length = 32): string {
  const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = 'ak_';
  for (let i = 0; i < length; i++) {
    out += charset[bytes[i] % charset.length];
  }
  return out;
}

function buildAppsScriptCode(tokenInput: string, spreadsheetIdInput: string): string {
  const cleanToken = tokenInput.trim();
  const cleanSheetId = extractSpreadsheetIdClient(spreadsheetIdInput);
  const tokenConstBlock = cleanToken
    ? `const GOOGLE_APPS_SCRIPT_TOKEN = '${escapeSingleQuotedJs(cleanToken)}';\n`
    : '';
  const tokenCheckBlock = cleanToken
    ? `    if (!body.token || String(body.token).trim() !== GOOGLE_APPS_SCRIPT_TOKEN) {
      return jsonOut({ ok: false, error: 'Token rahasia (GOOGLE_APPS_SCRIPT_TOKEN) tidak cocok.' });
    }\n\n`
    : '';

  return `/**
 * Sistem Inventaris Aset — Google Apps Script Bridge Sederhana (Code.gs)
 * ---------------------------------------------------------------------------
 * Pasang SEKALI di 1 file Google Sheets inventaris perusahaan Anda:
 * 1. Buka Google Spreadsheet Anda → klik Extensions → Apps Script.
 * 2. Hapus isi lama di Code.gs, tempel seluruh kode ini, lalu simpan (Ctrl+S).
 * 3. Deploy Web App:
 *    - Baru pertama kali: Deploy → New deployment → Type: Web app
 *      (Execute as: Me, Who has access: Anyone).
 *    - Sudah pernah deploy: Deploy → Manage deployments → Edit (ikon pensil)
 *      → Version: New version → Deploy.
 * 4. Tempel Web App URL (/exec) di Pengaturan → Koneksi Google Sheets.
 * ---------------------------------------------------------------------------
 */

${tokenConstBlock}// Opsional: kosongkan jika Code.gs dipasang dari Extensions → Apps Script pada Spreadsheet.
const GOOGLE_SPREADSHEET_ID = '${escapeSingleQuotedJs(cleanSheetId)}';

function openTargetSpreadsheet_(requestSpreadsheetId) {
  const targetId = String(requestSpreadsheetId || GOOGLE_SPREADSHEET_ID || '').trim();
  if (targetId) {
    return SpreadsheetApp.openById(targetId);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

function cekKoneksiSpreadsheet() {
  const ss = openTargetSpreadsheet_('');
  Logger.log('=== STATUS KONEKSI SISTEM INVENTARIS ASET ===');
  Logger.log('NAMA SPREADSHEET      = ' + (ss ? ss.getName() : '(belum terhubung)'));
  Logger.log('GOOGLE_SPREADSHEET_ID = ' + (ss ? ss.getId() : '(belum terhubung)'));
  Logger.log('MODE KONEKSI          = ${cleanToken ? 'Dengan Token Tambahan' : 'Sederhana (tanpa token tambahan)'}');
}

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
      tokenRequired: ${cleanToken ? 'true' : 'false'},
      message: 'Web App aktif dan siap dihubungkan ke Sistem Inventaris Aset.'
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const body = JSON.parse(raw);

${tokenCheckBlock}    const ss = openTargetSpreadsheet_(body.spreadsheetId);
    if (!ss) {
      return jsonOut({ ok: false, error: 'Google Spreadsheet tidak ditemukan. Pastikan Code.gs dipasang dari Extensions → Apps Script di file Google Sheets Anda.' });
    }

    if (body.action === 'ping') {
      return jsonOut({
        ok: true,
        spreadsheetTitle: ss.getName(),
        spreadsheetId: ss.getId(),
        spreadsheetUrl: ss.getUrl(),
        sheetCount: ss.getSheets().length,
        message: 'Terhubung permanen ke Google Sheets "' + ss.getName() + '".'
      });
    }

    if (body.action === 'loadAll' || body.action === 'loadSheets') {
      const requested = Array.isArray(body.sheetNames) ? body.sheetNames : null;
      const sheetsObj = {};
      ss.getSheets().forEach(function(sh) {
        const name = sh.getName();
        if (requested && requested.indexOf(name) === -1) return;
        const lastRow = sh.getLastRow();
        const lastCol = sh.getLastColumn();
        sheetsObj[name] = (lastRow > 0 && lastCol > 0)
          ? sh.getRange(1, 1, lastRow, lastCol).getDisplayValues()
          : [];
      });
      return jsonOut({
        ok: true,
        spreadsheetTitle: ss.getName(),
        spreadsheetId: ss.getId(),
        spreadsheetUrl: ss.getUrl(),
        sheets: sheetsObj
      });
    }

    if (body.action === 'syncSheets') {
      const updates = Array.isArray(body.updates) ? body.updates : [];
      updates.forEach(function(item) {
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
        const matrix = [headers].concat(rows.map(function(rec) {
          return headers.map(function(h) {
            return rec && rec[h] !== undefined && rec[h] !== null ? String(rec[h]) : '';
          });
        }));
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
        syncedCount: updates.length
      });
    }

    return jsonOut({ ok: false, error: 'Action tidak dikenal: ' + body.action });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}`;
}

interface SettingsViewProps {
  db: DatabaseState;
  role: UserRole;
  activeTab: SettingsTab;
  onTabChange: (tab: SettingsTab) => void;
  currentUserEmail?: string | null;
  integrationSettings: IntegrationSettingsSummary | null;
  isLoadingIntegration: boolean;
  isSavingIntegration: boolean;
  isTestingIntegration: boolean;
  oauthUserEmail?: string | null;
  hasOauthSheetsAccess: boolean;
  oauthConnection: SpreadsheetConnectionInfo | null;
  isLoggingInOauth: boolean;
  isConnectingOauthSheet: boolean;
  recentSpreadsheetId: string;
  onSaveCompanyProfile: (profile: CompanyProfile) => void;
  onSaveRolePermissions: (permissions: RolePermissionsMap) => void;
  onSaveUser: (user: UserRecord, isEdit: boolean, passwordOptions?: UserPasswordOptions) => void;
  onToggleUserActive: (user: UserRecord) => void;
  onAdminResetUserPassword: (payload: {
    userId: string;
    email: string;
    displayName: string;
    tempPassword: string;
  }) => void;
  onSaveIntegrationSettings: (payload: {
    scriptUrl: string;
    scriptToken?: string;
    clearToken?: boolean;
    spreadsheetId?: string;
    connectionMode?: IntegrationConnectionMode;
  }) => Promise<boolean>;
  onTestAndLoadScript: () => Promise<void>;
  onPushAllDataToScript: () => Promise<void>;
  onGoogleOauthConnect: () => Promise<void>;
  onCreateOauthSpreadsheet: (title: string, includeSampleData: boolean) => void;
  onConnectOauthSpreadsheet: (spreadsheetIdOrUrl: string) => Promise<void>;
  onDisconnectOauthSpreadsheet: () => void;
}

const PERMISSION_CATALOG: Array<{
  key: PermissionKey;
  group: string;
  module: string;
  capability: string;
}> = [
  {
    key: 'dashboard_view',
    group: 'Analitik & Monitoring',
    module: 'Dashboard Eksekutif',
    capability: 'Melihat ringkasan nilai aset (IDR), distribusi lokasi/departemen, & grafik kondisi',
  },
  {
    key: 'alerts_view',
    group: 'Analitik & Monitoring',
    module: 'Monitor Jatuh Tempo',
    capability: 'Memantau peringatan dokumen kadaluarsa, jadwal servis APAR, & kalibrasi Lab/QC',
  },
  {
    key: 'history_view',
    group: 'Analitik & Monitoring',
    module: 'Riwayat Audit & Mutasi',
    capability: 'Melihat jejak perubahan aset, perpindahan lokasi, serah terima PIC, & histori status',
  },
  {
    key: 'assets_view',
    group: 'Inventaris & Operasional Aset',
    module: 'Katalog & Detail Aset',
    capability: 'Melihat daftar aset, filter 25 kategori/297 subkategori, & inspeksi spesifikasi 1:1',
  },
  {
    key: 'assets_write',
    group: 'Inventaris & Operasional Aset',
    module: 'Tambah & Edit Aset',
    capability: 'Mendaftarkan aset baru, mengubah atribut utama, & memperbarui spesifikasi teknis',
  },
  {
    key: 'assets_mutate',
    group: 'Inventaris & Operasional Aset',
    module: 'Mutasi Lokasi, PIC & Status',
    capability: 'Melakukan mutasi lokasi, serah terima penanggung jawab, & perubahan status operasional',
  },
  {
    key: 'documents_manage',
    group: 'Inventaris & Operasional Aset',
    module: 'Dokumen Legalitas & Verifikasi',
    capability: 'Menambahkan dokumen aset, memverifikasi keabsahan, & mengarsipkan dokumen',
  },
  {
    key: 'photos_manage',
    group: 'Inventaris & Operasional Aset',
    module: 'Galeri Foto & Foto Utama',
    capability: 'Menambahkan referensi foto aset, menetapkan foto utama (IS_PRIMARY), & menghapus foto',
  },
  {
    key: 'qr_access',
    group: 'Inventaris & Operasional Aset',
    module: 'Label & Scan QR Code',
    capability: 'Mencetak label QR Code massal/satuan dan memindai QR Code di lapangan',
  },
  {
    key: 'master_manage',
    group: 'Master Data & Data Excel',
    module: 'Kelola Master Data',
    capability: 'Menambah & mengelola data Lokasi, Departemen, dan Karyawan/PIC',
  },
  {
    key: 'excel_export',
    group: 'Master Data & Data Excel',
    module: 'Export Excel 41 Sheet',
    capability: 'Mengunduh backup penuh database atau template kosong Excel 41 sheet (.xlsx)',
  },
  {
    key: 'excel_import',
    group: 'Master Data & Data Excel',
    module: 'Import Massal Excel',
    capability: 'Mengimpor dan menimpa data sheet secara massal dari berkas Excel ke Google Sheets',
  },
  {
    key: 'settings_manage',
    group: 'Administrasi Sistem',
    module: 'Profil Perusahaan, Role & User',
    capability: 'Mengubah identitas perusahaan, matriks izin role, serta akun & peran pengguna',
  },
];

function normalizeUserRole(raw?: string): UserRole {
  const upper = (raw || '').trim().toUpperCase();
  if (upper.includes('ADMIN')) return 'ADMIN';
  if (upper.includes('STAFF') || upper.includes('OPERATOR') || upper.includes('EDITOR')) return 'STAFF';
  return 'VIEWER';
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  db,
  role,
  activeTab,
  onTabChange,
  currentUserEmail,
  integrationSettings,
  isLoadingIntegration,
  isSavingIntegration,
  isTestingIntegration,
  oauthUserEmail,
  hasOauthSheetsAccess,
  oauthConnection,
  isLoggingInOauth,
  isConnectingOauthSheet,
  recentSpreadsheetId,
  onSaveCompanyProfile,
  onSaveRolePermissions,
  onSaveUser,
  onToggleUserActive,
  onAdminResetUserPassword,
  onSaveIntegrationSettings,
  onTestAndLoadScript,
  onPushAllDataToScript,
  onGoogleOauthConnect,
  onCreateOauthSpreadsheet,
  onConnectOauthSpreadsheet,
  onDisconnectOauthSpreadsheet,
}) => {
  const tab = activeTab;
  const setTab = onTabChange;
  const isAdmin = role === 'ADMIN';

  // --- Level 1 Admin Token / Script & Connection Form State ---
  const [scriptUrlInput, setScriptUrlInput] = useState(integrationSettings?.scriptUrl || '');
  const [scriptTokenInput, setScriptTokenInput] = useState('');
  const [showTokenInput, setShowTokenInput] = useState(false);
  const [clearStoredToken, setClearStoredToken] = useState(false);
  const [scriptSheetIdInput, setScriptSheetIdInput] = useState(
    integrationSettings?.spreadsheetId || ''
  );
  const [showScriptCode, setShowScriptCode] = useState(false);
  const [showAdvancedScript, setShowAdvancedScript] = useState(false);
  const [showOauthAlternative, setShowOauthAlternative] = useState(false);
  const [copiedScriptCode, setCopiedScriptCode] = useState(false);
  const [copiedEnvSnippet, setCopiedEnvSnippet] = useState(false);
  const [integrationFormError, setIntegrationFormError] = useState<string | null>(null);

  // Optional OAuth Direct Sheets State
  const [oauthNewTitle, setOauthNewTitle] = useState('Database Inventaris Aset Perusahaan');
  const [oauthIncludeSample, setOauthIncludeSample] = useState(true);
  const [oauthSheetInput, setOauthSheetInput] = useState(recentSpreadsheetId || '');

  useEffect(() => {
    if (integrationSettings) {
      setScriptUrlInput(integrationSettings.scriptUrl || '');
      setScriptSheetIdInput(integrationSettings.spreadsheetId || '');
    }
  }, [integrationSettings]);

  const extractedSheetId = useMemo(
    () => extractSpreadsheetIdClient(scriptSheetIdInput),
    [scriptSheetIdInput]
  );

  const generatedAppsScriptCode = useMemo(
    () => buildAppsScriptCode(scriptTokenInput, extractedSheetId),
    [scriptTokenInput, extractedSheetId]
  );

  const envSnippetText = useMemo(() => {
    const urlVal = scriptUrlInput.trim() || 'https://script.google.com/macros/s/ISI_ID_DEPLOY/exec';
    const tokenVal = scriptTokenInput.trim()
      ? scriptTokenInput.trim()
      : integrationSettings?.hasScriptToken
        ? '<GUNAKAN_TOKEN_YANG_SUDAH_ANDA_SIMPAN_DI_CODE_GS>'
        : 'GANTI_DENGAN_TOKEN_RAHASIA_ANDA';
    const sheetVal = extractedSheetId || 'ISI_SPREADSHEET_ID_ANDA';
    return [
      `GOOGLE_APPS_SCRIPT_URL=${urlVal}`,
      `GOOGLE_APPS_SCRIPT_TOKEN=${tokenVal}`,
      `GOOGLE_SPREADSHEET_ID=${sheetVal}`,
    ].join('\n');
  }, [scriptUrlInput, scriptTokenInput, integrationSettings?.hasScriptToken, extractedSheetId]);

  const handleGenerateToken = () => {
    const newToken = generateSecureToken(32);
    setScriptTokenInput(newToken);
    setShowTokenInput(true);
    setClearStoredToken(false);
    setShowScriptCode(true);
  };

  const handleCopyScriptCode = async () => {
    try {
      await navigator.clipboard.writeText(generatedAppsScriptCode);
      setCopiedScriptCode(true);
      window.setTimeout(() => setCopiedScriptCode(false), 2500);
    } catch {
      setCopiedScriptCode(false);
    }
  };

  const handleDownloadScriptCode = () => {
    const blob = new Blob([generatedAppsScriptCode], { type: 'text/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Code.gs';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyEnvSnippet = async () => {
    try {
      await navigator.clipboard.writeText(envSnippetText);
      setCopiedEnvSnippet(true);
      window.setTimeout(() => setCopiedEnvSnippet(false), 2500);
    } catch {
      setCopiedEnvSnippet(false);
    }
  };

  const hasUnsavedIntegrationChanges = useMemo(() => {
    return (
      scriptTokenInput.trim().length > 0 ||
      clearStoredToken ||
      scriptUrlInput.trim() !== (integrationSettings?.scriptUrl || '') ||
      extractedSheetId !== (integrationSettings?.spreadsheetId || '')
    );
  }, [scriptTokenInput, clearStoredToken, scriptUrlInput, extractedSheetId, integrationSettings]);

  const canTestScriptConnection = Boolean(
    integrationSettings?.scriptConfigured || scriptUrlInput.trim().length > 0
  );

  const saveIntegrationNow = async (): Promise<boolean> => {
    if (!isAdmin) return false;
    setIntegrationFormError(null);

    const trimmedUrl = scriptUrlInput.trim();
    if (trimmedUrl && !trimmedUrl.startsWith('https://script.google.com/')) {
      setIntegrationFormError(
        'URL Web App harus diawali https://script.google.com/macros/s/.../exec'
      );
      return false;
    }

    const ok = await onSaveIntegrationSettings({
      scriptUrl: trimmedUrl,
      scriptToken: scriptTokenInput.trim() || undefined,
      clearToken: clearStoredToken,
      spreadsheetId: extractedSheetId,
      connectionMode: trimmedUrl ? 'script' : oauthConnection ? 'oauth' : 'local',
    });

    if (ok) {
      setScriptTokenInput('');
      setShowTokenInput(false);
      setClearStoredToken(false);
    }
    return ok;
  };

  const handleSubmitIntegration = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveIntegrationNow();
  };

  const handleTestWithAutoSave = async () => {
    if (!isAdmin) return;
    if (hasUnsavedIntegrationChanges) {
      const saved = await saveIntegrationNow();
      if (!saved) return;
    }
    await onTestAndLoadScript();
  };

  // --- Company Profile Form State ---
  const [profileForm, setProfileForm] = useState<CompanyProfile>(db.COMPANY_PROFILE);
  const [logoError, setLogoError] = useState<string | null>(null);

  useEffect(() => {
    setProfileForm(db.COMPANY_PROFILE);
  }, [db.COMPANY_PROFILE]);

  // --- Role Permissions Matrix Form State ---
  const [permDraft, setPermDraft] = useState<RolePermissionsMap>(db.ROLE_PERMISSIONS);

  useEffect(() => {
    setPermDraft(db.ROLE_PERMISSIONS);
  }, [db.ROLE_PERMISSIONS]);

  const toggleRolePermission = (targetRole: 'STAFF' | 'VIEWER', key: PermissionKey) => {
    if (!isAdmin) return;
    setPermDraft((prev) => ({
      ...prev,
      [targetRole]: {
        ...prev[targetRole],
        [key]: !prev[targetRole][key],
      },
    }));
  };

  const hasPermChanges = useMemo(() => {
    return ALL_PERMISSION_KEYS.some(
      (k) =>
        permDraft.STAFF[k] !== db.ROLE_PERMISSIONS.STAFF[k] ||
        permDraft.VIEWER[k] !== db.ROLE_PERMISSIONS.VIEWER[k]
    );
  }, [permDraft, db.ROLE_PERMISSIONS]);

  const countEnabledPerms = (r: UserRole) =>
    ALL_PERMISSION_KEYS.filter((k) => permDraft[r]?.[k]).length;

  const updateProfileField = <K extends keyof CompanyProfile>(key: K, value: CompanyProfile[K]) => {
    setProfileForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError(null);

    if (!file.type.startsWith('image/')) {
      setLogoError('Pilih berkas gambar (PNG, JPG, atau WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Resize cleanly to <= 160px so base64 stays compact (< 20KB) for Google Sheets cell limit (50k chars)
        const maxSize = 160;
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/png', 0.9);
        if (dataUrl.length > 45000) {
          const jpgUrl = canvas.toDataURL('image/jpeg', 0.8);
          updateProfileField('LOGO_URL', jpgUrl);
        } else {
          updateProfileField('LOGO_URL', dataUrl);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // --- Users Management State ---
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [showInactiveUsers, setShowInactiveUsers] = useState(true);

  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [usrEmail, setUsrEmail] = useState('');
  const [usrEmpId, setUsrEmpId] = useState('');
  const [usrRole, setUsrRole] = useState<UserRole>('STAFF');
  const [usrActive, setUsrActive] = useState<'True' | 'False'>('True');
  const [usrPassword, setUsrPassword] = useState('');
  const [usrMustChangePwd, setUsrMustChangePwd] = useState(true);
  const [userFormError, setUserFormError] = useState<string | null>(null);

  // Admin inline temp-password reset panel state
  const [resetTargetEmail, setResetTargetEmail] = useState<string | null>(null);
  const [tempPasswordInput, setTempPasswordInput] = useState('');
  const [resetPanelError, setResetPanelError] = useState<string | null>(null);

  const empMap = useMemo(
    () => new Map(db.EMPLOYEES.map((e) => [e.EMPLOYEE_ID, e])),
    [db.EMPLOYEES]
  );

  const credByEmail = useMemo(
    () =>
      new Map(
        (db.USER_CREDENTIALS ?? []).map((c) => [c.EMAIL.trim().toLowerCase(), c])
      ),
    [db.USER_CREDENTIALS]
  );

  const pendingResetRequests = useMemo(
    () =>
      (db.USER_CREDENTIALS ?? []).filter(
        (c) => (c.RESET_STATUS || '').trim().toUpperCase() === 'REQUESTED'
      ),
    [db.USER_CREDENTIALS]
  );

  const roleCounts = useMemo(() => {
    let admin = 0;
    let staff = 0;
    let viewer = 0;
    let inactive = 0;
    db.USERS.forEach((u) => {
      if (!isTruthyString(u.IS_ACTIVE)) {
        inactive += 1;
        return;
      }
      const r = normalizeUserRole(u.USER_STATUS);
      if (r === 'ADMIN') admin += 1;
      else if (r === 'STAFF') staff += 1;
      else viewer += 1;
    });
    return { admin, staff, viewer, inactive, activeTotal: admin + staff + viewer };
  }, [db.USERS]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return db.USERS.filter((u) => {
      const active = isTruthyString(u.IS_ACTIVE);
      if (!showInactiveUsers && !active) return false;
      const r = normalizeUserRole(u.USER_STATUS);
      if (roleFilter !== 'ALL' && r !== roleFilter) return false;
      if (q) {
        const emp = empMap.get(u.EMPLOYEE_ID);
        const hay = `${u.USER_ID} ${u.USERNAME} ${u.USER_STATUS} ${u.EMPLOYEE_ID || ''} ${emp?.EMPLOYEE_NAME || ''} ${emp?.POSITION || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db.USERS, userSearch, roleFilter, showInactiveUsers, empMap]);

  const resetUserForm = () => {
    setEditingUserId(null);
    setUsrEmail('');
    setUsrEmpId('');
    setUsrRole('STAFF');
    setUsrActive('True');
    setUsrPassword('');
    setUsrMustChangePwd(true);
    setUserFormError(null);
  };

  const startEditUser = (u: UserRecord) => {
    setEditingUserId(u.USER_ID);
    setUsrEmail(u.USERNAME);
    setUsrEmpId(u.EMPLOYEE_ID || '');
    setUsrRole(normalizeUserRole(u.USER_STATUS));
    setUsrActive(isTruthyString(u.IS_ACTIVE) ? 'True' : 'False');
    setUsrPassword('');
    setUsrMustChangePwd(true);
    setUserFormError(null);
  };

  const handleSubmitUser = (e: React.FormEvent) => {
    e.preventDefault();
    setUserFormError(null);
    const emailClean = usrEmail.trim().toLowerCase();
    if (!emailClean || emailClean.length < 3 || /\s/.test(emailClean)) {
      setUserFormError('Masukkan username atau email yang valid (minimal 3 karakter, tanpa spasi).');
      return;
    }

    if (usrPassword && usrPassword.length < 8) {
      setUserFormError('Kata sandi login minimal 8 karakter.');
      return;
    }

    const existingById = editingUserId
      ? db.USERS.find((u) => u.USER_ID === editingUserId)
      : undefined;

    // Guard: prevent demoting/deactivating the last active ADMIN
    if (existingById) {
      const wasActiveAdmin =
        isTruthyString(existingById.IS_ACTIVE) &&
        normalizeUserRole(existingById.USER_STATUS) === 'ADMIN';
      const staysActiveAdmin = usrActive === 'True' && usrRole === 'ADMIN';
      if (wasActiveAdmin && !staysActiveAdmin && roleCounts.admin <= 1) {
        setUserFormError(
          'Tidak dapat menurunkan role atau menonaktifkan ADMIN terakhir yang aktif agar sistem tidak terkunci.'
        );
        return;
      }
    }

    const payload: UserRecord = {
      USER_ID: existingById?.USER_ID || generateId('USR'),
      USERNAME: emailClean,
      EMPLOYEE_ID: usrEmpId.trim(),
      USER_STATUS: usrRole,
      IS_ACTIVE: usrActive,
      CREATED_AT: existingById?.CREATED_AT || '',
      CREATED_BY: existingById?.CREATED_BY || '',
      UPDATED_AT: '',
      UPDATED_BY: '',
    };

    onSaveUser(
      payload,
      Boolean(existingById),
      usrPassword
        ? { password: usrPassword, mustChangePassword: usrMustChangePwd }
        : undefined
    );
    resetUserForm();
  };

  const handleSubmitAdminTempPassword = (
    email: string,
    userId: string,
    displayName: string
  ) => {
    setResetPanelError(null);
    if (tempPasswordInput.length < 8) {
      setResetPanelError('Kata sandi sementara minimal 8 karakter.');
      return;
    }
    onAdminResetUserPassword({
      userId,
      email: email.trim().toLowerCase(),
      displayName,
      tempPassword: tempPasswordInput,
    });
    setResetTargetEmail(null);
    setTempPasswordInput('');
  };

  const handleToggleUserStatusClick = (u: UserRecord) => {
    const active = isTruthyString(u.IS_ACTIVE);
    const isThisAdmin = normalizeUserRole(u.USER_STATUS) === 'ADMIN';
    if (active && isThisAdmin && roleCounts.admin <= 1) {
      setUserFormError(
        'Tidak dapat menonaktifkan satu-satunya ADMIN yang aktif. Tambahkan ADMIN lain terlebih dahulu.'
      );
      return;
    }
    setUserFormError(null);
    onToggleUserActive(u);
  };

  return (
    <div className="space-y-5 sm:space-y-6 min-w-0 max-w-full">
      {/* Settings Sub-navigation Tabs */}
      <div className="bg-white border border-slate-200 rounded-lg px-3 sm:px-4 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-4 min-w-0 max-w-full overflow-hidden">
        <div className="flex items-center gap-1 overflow-x-auto min-w-0 max-w-full pb-0.5 md:pb-0">
          {(
            [
              ['company', 'Profil Perusahaan', Building2],
              ['roles', 'Roles & Hak Akses', ShieldCheck],
              ['users', `Manajemen Pengguna (${db.USERS.length})`, Users],
              ...(isAdmin ? ([['integration', 'Koneksi Google Sheets', FileSpreadsheet]] as const) : []),
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === id
                  ? 'bg-[#0F294A] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-500 font-mono shrink-0">
          Level Akses:{' '}
          <span className="font-semibold text-[#0F294A]">
            {role === 'ADMIN'
              ? 'Level 1 — ADMIN'
              : role === 'STAFF'
                ? 'Level 2 — STAFF'
                : 'Level 3 — VIEWER'}
          </span>
        </div>
      </div>

      {/* Read-only notice for non-ADMIN */}
      {!isAdmin && (
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 flex items-center gap-3 text-xs text-slate-600">
          <Lock className="h-4 w-4 text-slate-400 shrink-0" />
          <span>
            Anda masuk dengan peran <strong className="text-slate-900">{role}</strong> (hanya baca). Perubahan Profil Perusahaan, Role, Pengguna, serta pengaturan <strong>Token / Script</strong> hanya dapat dilakukan oleh <strong className="text-slate-900">Level 1 Admin</strong>.
          </span>
        </div>
      )}

      {/* TAB 1: COMPANY PROFILE */}
      {tab === 'company' && (
        <div className="space-y-6">
          {/* Live App & Company Identity Preview */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-5 min-w-0">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              {profileForm.LOGO_URL ? (
                <img
                  src={profileForm.LOGO_URL}
                  alt={profileForm.COMPANY_NAME || profileForm.APP_NAME || 'Logo Aplikasi'}
                  className="h-12 w-12 sm:h-14 sm:w-14 rounded-lg border border-slate-200 object-contain bg-white p-1 shrink-0"
                />
              ) : (
                <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-lg bg-[#0F294A] text-white flex items-center justify-center shrink-0">
                  <Building2 className="h-6 w-6 sm:h-7 sm:w-7" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {profileForm.APP_NAME || 'Sistem Inventaris Aset'}
                </div>
                <div className="text-xs font-medium text-slate-600 truncate">
                  {profileForm.COMPANY_NAME || 'Nama Perusahaan Belum Diisi'}
                  {profileForm.INDUSTRY ? ` · ${profileForm.INDUSTRY}` : ''}
                </div>
                <div className="text-[11px] font-mono text-slate-500 mt-1 break-words">
                  Header Label QR:{' '}
                  <span className="font-semibold text-[#0F294A]">
                    {profileForm.QR_LABEL_HEADER || 'INVENTARIS ASET PERUSAHAAN'}
                  </span>{' '}
                  · Prefix Kode:{' '}
                  <span className="font-semibold text-[#0F294A]">
                    {profileForm.ASSET_CODE_PREFIX || 'INV'}
                  </span>
                </div>
              </div>
            </div>
            {db.COMPANY_PROFILE.UPDATED_AT && (
              <div className="text-left sm:text-right text-[11px] text-slate-500 shrink-0 font-mono tabular-nums pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                <div>Diperbarui: {db.COMPANY_PROFILE.UPDATED_AT}</div>
                <div className="truncate">Oleh: {db.COMPANY_PROFILE.UPDATED_BY}</div>
              </div>
            )}
          </div>

          {/* Company Profile Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!isAdmin) return;
              const cleanAppName = profileForm.APP_NAME.trim() || 'Sistem Inventaris Aset';
              const cleanCompanyName = profileForm.COMPANY_NAME.trim();
              onSaveCompanyProfile({
                ...profileForm,
                APP_NAME: cleanAppName,
                COMPANY_NAME: cleanCompanyName,
                COMPANY_LEGAL_NAME: '',
                QR_LABEL_HEADER:
                  profileForm.QR_LABEL_HEADER.trim() ||
                  cleanCompanyName.toUpperCase() ||
                  cleanAppName.toUpperCase(),
                ASSET_CODE_PREFIX: profileForm.ASSET_CODE_PREFIX.trim().toUpperCase() || 'INV',
              });
            }}
            className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200"
          >
            {/* Section 1: Identitas */}
            <div className="p-4 sm:p-6 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Identitas Aplikasi &amp; Perusahaan</h2>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  Nama aplikasi akan tampil di bagian atas dan nama perusahaan tepat di bawahnya pada halaman masuk, sidebar, serta cetakan label QR.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Aplikasi *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!isAdmin}
                    value={profileForm.APP_NAME || ''}
                    onChange={(e) => updateProfileField('APP_NAME', e.target.value)}
                    placeholder="Contoh: Sistem Inventaris Aset"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Perusahaan *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!isAdmin}
                    value={profileForm.COMPANY_NAME}
                    onChange={(e) => updateProfileField('COMPANY_NAME', e.target.value)}
                    placeholder="Contoh: Kusuka Group"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Bidang Usaha / Industri
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={profileForm.INDUSTRY}
                    onChange={(e) => updateProfileField('INDUSTRY', e.target.value)}
                    placeholder="Contoh: Manufaktur Makanan & Minuman"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    NPWP / Nomor Identitas Pajak
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={profileForm.TAX_ID_NPWP}
                    onChange={(e) => updateProfileField('TAX_ID_NPWP', e.target.value)}
                    placeholder="00.000.000.0-000.000"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Kontak & Alamat */}
            <div className="p-6 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Alamat &amp; Kontak Kantor Pusat</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Informasi resmi perusahaan untuk dokumen laporan aset dan korespondensi audit.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Alamat Lengkap
                  </label>
                  <textarea
                    rows={2}
                    disabled={!isAdmin}
                    value={profileForm.ADDRESS}
                    onChange={(e) => updateProfileField('ADDRESS', e.target.value)}
                    placeholder="Jl. Raya Industri No. ..."
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kota &amp; Provinsi
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={profileForm.CITY_PROVINCE}
                    onChange={(e) => updateProfileField('CITY_PROVINCE', e.target.value)}
                    placeholder="Contoh: Bekasi, Jawa Barat"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nomor Telepon
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={profileForm.PHONE}
                    onChange={(e) => updateProfileField('PHONE', e.target.value)}
                    placeholder="(021) 555-0192"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email Resmi Perusahaan
                  </label>
                  <input
                    type="email"
                    disabled={!isAdmin}
                    value={profileForm.EMAIL}
                    onChange={(e) => updateProfileField('EMAIL', e.target.value)}
                    placeholder="asset@perusahaan.co.id"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Website
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={profileForm.WEBSITE}
                    onChange={(e) => updateProfileField('WEBSITE', e.target.value)}
                    placeholder="https://perusahaan.co.id"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Branding & Standar Inventaris */}
            <div className="p-6 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Logo &amp; Standar Pelabelan Inventaris</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tentukan logo perusahaan, teks header stiker QR Code, dan kode prefiks standar aset.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Teks Header Label QR Code
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={profileForm.QR_LABEL_HEADER}
                    onChange={(e) => updateProfileField('QR_LABEL_HEADER', e.target.value)}
                    placeholder="INVENTARIS ASET PERUSAHAAN"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kode Perusahaan / Prefix Aset
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={profileForm.ASSET_CODE_PREFIX}
                    onChange={(e) => {
                      updateProfileField('ASSET_CODE_PREFIX', e.target.value);
                      updateProfileField('COMPANY_CODE', e.target.value);
                    }}
                    placeholder="INV"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono uppercase text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Zona Waktu Audit Trail
                  </label>
                  <input
                    type="text"
                    disabled
                    value={profileForm.TIMEZONE || 'Asia/Jakarta'}
                    className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono text-slate-600"
                  />
                </div>

                <div className="md:col-span-3 space-y-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Logo Perusahaan (URL Gambar atau Unggah File)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      disabled={!isAdmin}
                      value={profileForm.LOGO_URL}
                      onChange={(e) => updateProfileField('LOGO_URL', e.target.value)}
                      placeholder="https://... atau unggah gambar PNG/JPG di samping"
                      className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                    />
                    {isAdmin && (
                      <div className="flex items-center gap-2 shrink-0">
                        <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap">
                          <Upload className="h-3.5 w-3.5" />
                          <span>Unggah Logo</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleLogoUpload}
                            className="hidden"
                          />
                        </label>
                        {profileForm.LOGO_URL && (
                          <button
                            type="button"
                            onClick={() => updateProfileField('LOGO_URL', '')}
                            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-red-700 border border-red-200 bg-red-50 rounded-md hover:bg-red-100 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {logoError && <p className="text-xs text-red-600">{logoError}</p>}
                </div>
              </div>
            </div>

            {isAdmin && (
              <div className="px-4 sm:px-6 py-4 bg-slate-50 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 rounded-b-lg">
                <button
                  type="button"
                  onClick={() => setProfileForm(db.COMPANY_PROFILE)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  <span>Reset Perubahan</span>
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 text-xs sm:text-sm font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] transition-colors cursor-pointer"
                >
                  <Save className="h-4 w-4 shrink-0" />
                  <span>Simpan Profil Perusahaan</span>
                </button>
              </div>
            )}
          </form>
        </div>
      )}

      {/* TAB 2: ROLES & PERMISSIONS MATRIX */}
      {tab === 'roles' && (
        <div className="space-y-6">
          {/* Role Distribution Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#0F294A]">
                  ADMIN
                </span>
                <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {roleCounts.admin}
                </span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                {countEnabledPerms('ADMIN')} / {ALL_PERMISSION_KEYS.length} izin aktif · Penuh (Terkunci)
              </div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Kendali penuh seluruh sistem, termasuk Profil Perusahaan, konfigurasi Matriks Role, Manajemen Pengguna, &amp; Import Excel.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
                  STAFF
                </span>
                <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {roleCounts.staff}
                </span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                {countEnabledPerms('STAFF')} / {ALL_PERMISSION_KEYS.length} izin aktif · Dapat disesuaikan
              </div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Operasional harian inventaris: input/edit aset, mutasi lokasi, serah terima PIC, dokumen, foto, dan master data.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  VIEWER
                </span>
                <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {roleCounts.viewer}
                </span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                {countEnabledPerms('VIEWER')} / {ALL_PERMISSION_KEYS.length} izin aktif · Dapat disesuaikan
              </div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Akses pemantauan &amp; audit: dashboard eksekutif, katalog aset, peringatan jatuh tempo, scan QR, dan export laporan.
              </p>
            </div>
          </div>

          {/* Interactive RBAC Matrix Table */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Matriks Izin Lengkap (ADMIN, STAFF, VIEWER)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isAdmin
                    ? 'Centang atau hapus centang izin pada kolom STAFF dan VIEWER, lalu simpan ke sheet ROLE_PERMISSIONS di Google Sheets.'
                    : 'Daftar hak akses aktif untuk setiap peran berdasarkan konfigurasi ROLE_PERMISSIONS.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('users')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] border border-blue-200 bg-blue-50/50 rounded-md hover:bg-blue-50 cursor-pointer whitespace-nowrap"
              >
                <Users className="h-3.5 w-3.5" />
                <span>Kelola Pengguna ({db.USERS.length})</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-6">Modul &amp; Kewenangan</th>
                    <th className="py-3 px-4 text-center w-28">ADMIN</th>
                    <th className="py-3 px-4 text-center w-28">STAFF</th>
                    <th className="py-3 px-4 text-center w-28">VIEWER</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {PERMISSION_CATALOG.map((row, idx) => {
                    const showGroupHeader =
                      idx === 0 || PERMISSION_CATALOG[idx - 1].group !== row.group;
                    return (
                      <React.Fragment key={row.key}>
                        {showGroupHeader && (
                          <tr className="bg-slate-50/80 border-y border-slate-200">
                            <td
                              colSpan={4}
                              className="py-2 px-6 text-[11px] font-semibold uppercase tracking-wider text-[#0F294A]"
                            >
                              {row.group}
                            </td>
                          </tr>
                        )}
                        <tr className="hover:bg-slate-50/60">
                          <td className="py-3 px-6">
                            <div className="font-semibold text-slate-900">{row.module}</div>
                            <div className="text-slate-500 mt-0.5">{row.capability}</div>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              title="ADMIN selalu memiliki akses penuh sistem"
                              className="inline-flex items-center justify-center h-5 w-5 rounded bg-[#0F294A]/10 text-[#0F294A]"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            {isAdmin ? (
                              <input
                                type="checkbox"
                                aria-label={`Izin STAFF untuk ${row.module}`}
                                checked={Boolean(permDraft.STAFF[row.key])}
                                onChange={() => toggleRolePermission('STAFF', row.key)}
                                className="h-4 w-4 rounded border-slate-300 text-[#0F294A] focus:ring-[#1D4ED8] cursor-pointer"
                              />
                            ) : permDraft.STAFF[row.key] ? (
                              <Check className="h-4 w-4 text-emerald-600 mx-auto" />
                            ) : (
                              <Minus className="h-4 w-4 text-slate-300 mx-auto" />
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            {isAdmin ? (
                              <input
                                type="checkbox"
                                aria-label={`Izin VIEWER untuk ${row.module}`}
                                checked={Boolean(permDraft.VIEWER[row.key])}
                                onChange={() => toggleRolePermission('VIEWER', row.key)}
                                className="h-4 w-4 rounded border-slate-300 text-[#0F294A] focus:ring-[#1D4ED8] cursor-pointer"
                              />
                            ) : permDraft.VIEWER[row.key] ? (
                              <Check className="h-4 w-4 text-emerald-600 mx-auto" />
                            ) : (
                              <Minus className="h-4 w-4 text-slate-300 mx-auto" />
                            )}
                          </td>
                        </tr>
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {isAdmin && (
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPermDraft(cloneDefaultRolePermissions())}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset ke Standar Default</span>
                  </button>
                  {hasPermChanges && (
                    <span className="text-xs font-medium text-amber-700">
                      Ada perubahan belum disimpan
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onSaveRolePermissions(permDraft)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] transition-colors cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  <span>Simpan Matriks Role ke Google Sheets</span>
                </button>
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5 text-xs text-slate-600 space-y-1.5">
            <div className="font-semibold text-slate-900">Catatan Keamanan Akses Google Sheets</div>
            <p>
              Selain mendaftarkan email pengguna di menu <strong>Manajemen Pengguna</strong>, pastikan file Google Spreadsheet perusahaan juga telah dibagikan (<em>Share</em>) ke email Google pengguna tersebut minimal sebagai <strong>Editor</strong> (untuk role dengan izin ubah data) atau <strong>Viewer</strong> (untuk akses baca).
            </p>
          </div>
        </div>
      )}

      {/* TAB 3: USER MANAGEMENT */}
      {tab === 'users' && (
        <div className="space-y-5">
          {/* Pending Forgot Password Requests Panel (from USER_CREDENTIALS sheet) */}
          {isAdmin && pendingResetRequests.length > 0 && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Permintaan Reset Kata Sandi ({pendingResetRequests.length})
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Pengguna berikut mengajukan <strong>Lupa Password</strong> (tercatat di sheet <code>USER_CREDENTIALS</code>). Setel kata sandi sementara agar mereka dapat masuk kembali dan menggantinya sendiri.
                    </p>
                  </div>
                </div>
              </div>

              {resetPanelError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {resetPanelError}
                </div>
              )}

              <div className="divide-y divide-amber-200/70 border border-amber-200 rounded-md bg-white">
                {pendingResetRequests.map((req) => {
                  const isExpanded = resetTargetEmail === req.EMAIL.toLowerCase();
                  return (
                    <div key={req.EMAIL} className="p-3.5 flex flex-col gap-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="text-xs">
                          <div className="font-semibold text-slate-900">
                            {req.EMAIL}{' '}
                            {req.DISPLAY_NAME ? (
                              <span className="font-normal text-slate-500">({req.DISPLAY_NAME})</span>
                            ) : null}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Diminta pada: {req.RESET_REQUESTED_AT || '-'} · Catatan: {req.RESET_NOTE || '-'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setResetTargetEmail(isExpanded ? null : req.EMAIL.toLowerCase());
                            setTempPasswordInput('');
                            setResetPanelError(null);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#173A66] cursor-pointer self-start sm:self-auto"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          <span>{isExpanded ? 'Tutup' : 'Setel Kata Sandi Sementara'}</span>
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5 pt-2 border-t border-slate-100">
                          <div className="flex-1">
                            <label className="block text-[11px] font-medium text-slate-700 mb-1">
                              Kata Sandi Sementara Baru (Min. 8 Karakter) *
                            </label>
                            <input
                              type="text"
                              minLength={8}
                              value={tempPasswordInput}
                              onChange={(e) => setTempPasswordInput(e.target.value)}
                              placeholder="Contoh: ResetAset#2026"
                              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs font-mono text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleSubmitAdminTempPassword(
                                req.EMAIL,
                                req.USER_ID || generateId('USR'),
                                req.DISPLAY_NAME || req.EMAIL.split('@')[0]
                              )
                            }
                            className="px-4 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] rounded-md hover:bg-blue-700 cursor-pointer"
                          >
                            Simpan &amp; Terapkan Reset
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Add / Edit User Form (Admin Only) */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#0F294A]" />
                <h2 className="text-sm font-semibold text-slate-900">
                  {editingUserId ? 'Ubah Akses Pengguna' : 'Tambah Pengguna Baru'}
                </h2>
              </div>
              {editingUserId && (
                <button
                  type="button"
                  onClick={resetUserForm}
                  className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Batal Edit
                </button>
              )}
            </div>

            {userFormError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {userFormError}
              </div>
            )}

            <form onSubmit={handleSubmitUser} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Username atau Email Login *
                </label>
                <input
                  type="text"
                  required
                  disabled={!isAdmin || Boolean(editingUserId)}
                  value={usrEmail}
                  onChange={(e) => setUsrEmail(e.target.value)}
                  placeholder="Contoh: budi_ga atau budi@perusahaan.co.id"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                />
                {editingUserId && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    Username tidak diubah saat edit agar riwayat audit tetap konsisten.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Karyawan / PIC (Opsional)
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={usrEmpId}
                  onChange={(e) => setUsrEmpId(e.target.value)}
                  placeholder="Ketik nama / NIK / ID karyawan"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Level &amp; Role Akses (USER_STATUS) *
                </label>
                <select
                  disabled={!isAdmin}
                  value={usrRole}
                  onChange={(e) => setUsrRole(e.target.value as UserRole)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                >
                  <option value="ADMIN">Level 1 — ADMIN (Akses Penuh &amp; Token/Script)</option>
                  <option value="STAFF">Level 2 — STAFF (Operasional Aset &amp; Mutasi)</option>
                  <option value="VIEWER">Level 3 — VIEWER (Baca, Dashboard &amp; Laporan)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Status Akun (IS_ACTIVE)
                </label>
                <select
                  disabled={!isAdmin}
                  value={usrActive}
                  onChange={(e) => setUsrActive(e.target.value as 'True' | 'False')}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                >
                  <option value="True">Aktif (True)</option>
                  <option value="False">Nonaktif (False)</option>
                </select>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  {editingUserId
                    ? 'Atur / Reset Kata Sandi Login (Opsional)'
                    : 'Kata Sandi Login (Min. 8 Karakter)'}
                </label>
                <input
                  type="password"
                  disabled={!isAdmin}
                  value={usrPassword}
                  onChange={(e) => setUsrPassword(e.target.value)}
                  placeholder={
                    editingUserId
                      ? 'Kosongkan jika tidak ingin mengubah kata sandi'
                      : 'Isi kata sandi agar pengguna bisa langsung login'
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                />
                {usrPassword.length > 0 && (
                  <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={usrMustChangePwd}
                      onChange={(e) => setUsrMustChangePwd(e.target.checked)}
                      className="rounded border-slate-300 text-[#0F294A]"
                    />
                    <span>Wajibkan pengguna mengganti kata sandi saat login pertama</span>
                  </label>
                )}
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Kata sandi dienkripsi (<em>scrypt hash</em>) dan disimpan di tab <code>USER_CREDENTIALS</code> pada Google Sheets.
                </p>
              </div>

              <button
                type="submit"
                disabled={!isAdmin}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#0F294A] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#163965] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {editingUserId ? <Save className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                <span>{editingUserId ? 'Simpan Perubahan User' : 'Tambahkan Pengguna'}</span>
              </button>
            </form>
          </div>

          {/* Right: Users Table */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Cari email, ID user, atau nama karyawan..."
                  className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-1.5 text-xs text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as 'ALL' | UserRole)}
                  className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-700 bg-white focus:border-[#1D4ED8] focus:outline-none"
                >
                  <option value="ALL">Semua Role</option>
                  <option value="ADMIN">ADMIN</option>
                  <option value="STAFF">STAFF</option>
                  <option value="VIEWER">VIEWER</option>
                </select>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 select-none cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={showInactiveUsers}
                    onChange={(e) => setShowInactiveUsers(e.target.checked)}
                    className="rounded border-slate-300 text-[#0F294A]"
                  />
                  <span>Tampilkan nonaktif</span>
                </label>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Pengguna (Email)</th>
                    <th className="py-3 px-4">Karyawan</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                    {isAdmin && <th className="py-3 px-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 5 : 4} className="py-10 text-center text-slate-500">
                        Belum ada data pengguna yang cocok dengan filter.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const emp = empMap.get(u.EMPLOYEE_ID);
                      const cred = credByEmail.get(u.USERNAME.trim().toLowerCase());
                      const hasPassword = Boolean(cred?.PASSWORD_HASH);
                      const isResetRequested =
                        (cred?.RESET_STATUS || '').trim().toUpperCase() === 'REQUESTED';
                      const mustChangePwd = isTruthyString(cred?.MUST_CHANGE_PASSWORD);
                      const active = isTruthyString(u.IS_ACTIVE);
                      const userRole = normalizeUserRole(u.USER_STATUS);
                      const isSelf =
                        currentUserEmail &&
                        u.USERNAME.trim().toLowerCase() === currentUserEmail.trim().toLowerCase();

                      return (
                        <tr
                          key={u.USER_ID}
                          className={`hover:bg-slate-50/70 ${editingUserId === u.USER_ID ? 'bg-blue-50/40' : ''}`}
                        >
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900 flex items-center gap-1.5">
                              <span>{u.USERNAME}</span>
                              {isSelf && (
                                <span className="text-[10px] font-mono text-[#1D4ED8] font-semibold">
                                  (Anda)
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-[11px] text-slate-400 flex items-center gap-2 flex-wrap">
                              <span>{u.USER_ID}</span>
                              {isResetRequested ? (
                                <span className="font-sans text-[11px] font-medium text-amber-700">
                                  · Minta Reset Sandi
                                </span>
                              ) : mustChangePwd && hasPassword ? (
                                <span className="font-sans text-[11px] font-medium text-blue-700">
                                  · Sandi Sementara
                                </span>
                              ) : hasPassword ? (
                                <span className="font-sans text-[11px] text-emerald-700">
                                  · Login Email Aktif
                                </span>
                              ) : (
                                <span className="font-sans text-[11px] text-slate-400">
                                  · Google Saja
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {emp ? (
                              <div>
                                <div className="text-slate-800 font-medium">{emp.EMPLOYEE_NAME}</div>
                                <div className="text-[11px] text-slate-500">{emp.POSITION || emp.EMPLOYEE_CODE}</div>
                              </div>
                            ) : u.EMPLOYEE_ID ? (
                              <span className="text-slate-800 font-medium">{u.EMPLOYEE_ID}</span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono font-semibold">
                            <span
                              className={
                                userRole === 'ADMIN'
                                  ? 'text-[#0F294A]'
                                  : userRole === 'STAFF'
                                    ? 'text-[#1D4ED8]'
                                    : 'text-slate-600'
                              }
                            >
                              {userRole}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`text-xs font-medium ${
                                active ? 'text-emerald-700' : 'text-slate-400'
                              }`}
                            >
                              {active ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          {isAdmin && (
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => startEditUser(u)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 bg-white rounded hover:bg-slate-50 cursor-pointer"
                                >
                                  <Edit3 className="h-3 w-3" />
                                  <span>Ubah</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleUserStatusClick(u)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border rounded cursor-pointer ${
                                    active
                                      ? 'text-red-700 border-red-200 bg-red-50/70 hover:bg-red-100'
                                      : 'text-emerald-700 border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100'
                                  }`}
                                >
                                  {active ? (
                                    <>
                                      <UserMinus className="h-3 w-3" />
                                      <span>Nonaktifkan</span>
                                    </>
                                  ) : (
                                    <>
                                      <UserCheck className="h-3 w-3" />
                                      <span>Aktifkan</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </td>
                          )}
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
      )}

      {/* TAB 4: KONEKSI GOOGLE SHEETS PERMANEN (LEVEL 1 ADMIN ONLY) */}
      {tab === 'integration' && (
        <div className="space-y-6">
          {!isAdmin ? (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
              <Lock className="h-8 w-8 text-slate-400 mx-auto" />
              <h2 className="text-sm font-semibold text-slate-900">
                Akses Terbatas — Khusus Level 1 Admin
              </h2>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Pengaturan koneksi Google Sheets dikelola sekali oleh <strong>Level 1 Admin</strong>. Anda cukup masuk menggunakan Username &amp; Kata Sandi untuk bekerja sesuai hak akses role Anda.
              </p>
            </div>
          ) : (
            <>
              {/* Active Connection Status Card */}
              <div
                className={`border rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-4 min-w-0 ${
                  integrationSettings?.scriptConfigured || oauthConnection
                    ? 'bg-emerald-50/60 border-emerald-200'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-start sm:items-center gap-2">
                    {integrationSettings?.scriptConfigured || oauthConnection ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
                    ) : (
                      <Database className="h-4 w-4 text-[#0F294A] shrink-0 mt-0.5 sm:mt-0" />
                    )}
                    <h2 className="text-sm font-semibold text-slate-900 break-words">
                      {integrationSettings?.scriptConfigured
                        ? `Terhubung Permanen: ${integrationSettings.spreadsheetTitle || 'Google Sheets Perusahaan'}`
                        : oauthConnection
                          ? `Terhubung via OAuth: ${oauthConnection.title}`
                          : 'Belum Terhubung ke Google Sheets'}
                    </h2>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {integrationSettings?.scriptConfigured
                      ? 'Koneksi ini tersimpan permanen di server. Semua pengguna (Admin, Staff, Viewer) otomatis mengakses Google Sheets ini saat masuk sesuai role masing-masing tanpa perlu mengatur ulang.'
                      : 'Hubungkan 1 file Google Sheets perusahaan sekali saja di bawah ini. Setelah tersambung, semua user cukup masuk dengan Username & Kata Sandi sesuai role.'}
                  </p>
                  {integrationSettings?.spreadsheetId && (
                    <div className="text-[11px] font-mono text-slate-600 pt-0.5 break-all">
                      Spreadsheet ID: <span className="text-slate-900 select-all">{integrationSettings.spreadsheetId}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {(integrationSettings?.spreadsheetUrl || oauthConnection?.spreadsheetUrl) && (
                    <a
                      href={integrationSettings?.spreadsheetUrl || oauthConnection?.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F294A] bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                    >
                      <span>Buka Google Sheets</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  {integrationSettings?.scriptConfigured && (
                    <button
                      type="button"
                      disabled={isTestingIntegration}
                      onClick={() => void handleTestWithAutoSave()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isTestingIntegration ? 'animate-spin' : ''}`} />
                      <span>Sinkron Ulang Sekarang</span>
                    </button>
                  )}
                </div>
              </div>

              {integrationSettings?.envUrlMismatch && integrationSettings.scriptUrl && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-4 sm:px-5 py-4 flex flex-wrap items-center justify-between gap-3 min-w-0">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1 max-w-2xl">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-xs text-amber-950 space-y-1 min-w-0">
                      <div className="font-semibold break-words">
                        Samakan GOOGLE_APPS_SCRIPT_URL di Settings → Secrets agar link Shared App tidak memakai URL lama
                      </div>
                      <p className="text-amber-900/90 leading-relaxed break-words">
                        Variabel <code className="font-mono break-all">GOOGLE_APPS_SCRIPT_URL</code> di <strong>Settings → Secrets</strong> masih menunjuk ke URL lama (yang masih meminta token lama). Salin URL aktif terbaru di bawah, perbarui di <strong>Settings → Secrets</strong>, dan kosongkan <code className="font-mono break-all">GOOGLE_APPS_SCRIPT_TOKEN</code>.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(integrationSettings.scriptUrl);
                      setCopiedEnvSnippet(true);
                      window.setTimeout(() => setCopiedEnvSnippet(false), 2500);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-950 bg-white border border-amber-300 rounded-md hover:bg-amber-100 cursor-pointer whitespace-nowrap"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{copiedEnvSnippet ? 'URL Aktif Tersalin!' : 'Salin URL Aktif untuk Secrets'}</span>
                  </button>
                </div>
              )}

              {/* Simple 2-Step Permanent Google Sheets Connection */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleTestWithAutoSave();
                }}
                className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200"
              >
                {/* STEP 1: Copy & Deploy Code.gs */}
                <div className="p-4 sm:p-6 space-y-4 min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="text-[11px] font-mono font-semibold text-[#1D4ED8] uppercase tracking-wider">
                        Langkah 1 dari 2 (Cukup Dilakukan Sekali)
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Pasang <code>Code.gs</code> Sederhana di File Google Sheets Anda
                      </h3>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Versi sederhana ini <strong>tidak memerlukan token tambahan</strong> sehingga tidak akan pernah muncul error <em>&ldquo;token tidak cocok&rdquo;</em> saat sinkron ulang.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyScriptCode}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] cursor-pointer whitespace-nowrap"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>{copiedScriptCode ? 'Code.gs Tersalin!' : 'Salin Code.gs'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadScriptCode}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Unduh</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowScriptCode((prev) => !prev)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                      >
                        <Code2 className="h-3.5 w-3.5" />
                        <span>{showScriptCode ? 'Sembunyikan Kode' : 'Lihat Kode'}</span>
                      </button>
                    </div>
                  </div>

                  <ol className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-600">
                    <li className="border border-slate-200 rounded-md p-3.5 bg-slate-50/70 space-y-1">
                      <div className="font-mono text-[11px] font-semibold text-[#0F294A]">1. Buka Apps Script</div>
                      <p className="leading-relaxed">
                        Buka <strong>1 file Google Sheets</strong> inventaris Anda → klik menu <strong>Extensions → Apps Script</strong>.
                      </p>
                    </li>
                    <li className="border border-slate-200 rounded-md p-3.5 bg-slate-50/70 space-y-1">
                      <div className="font-mono text-[11px] font-semibold text-[#0F294A]">2. Tempel Code.gs</div>
                      <p className="leading-relaxed">
                        Klik <strong>Salin Code.gs</strong> di atas, hapus isi lama di editor <code>Code.gs</code>, tempel, lalu simpan (<strong>Ctrl+S</strong>).
                      </p>
                    </li>
                    <li className="border border-slate-200 rounded-md p-3.5 bg-slate-50/70 space-y-1">
                      <div className="font-mono text-[11px] font-semibold text-[#0F294A]">3. Deploy Web App</div>
                      <p className="leading-relaxed">
                        Klik <strong>Deploy → New deployment → Web app</strong> (<em>Execute as: Me</em>, <em>Who has access: Anyone</em>). Jika sudah pernah deploy sebelumnya, pilih <strong>Manage deployments → Edit → New version → Deploy</strong>.
                      </p>
                    </li>
                  </ol>

                  {showScriptCode && (
                    <pre className="w-full max-w-full max-h-72 overflow-auto rounded-md border border-slate-200 bg-slate-900 p-3.5 text-[11px] font-mono text-slate-100 leading-relaxed">
                      {generatedAppsScriptCode}
                    </pre>
                  )}
                </div>

                {/* STEP 2: Paste Web App URL & Connect Permanently */}
                <div className="p-4 sm:p-6 space-y-4 min-w-0">
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono font-semibold text-[#1D4ED8] uppercase tracking-wider">
                      Langkah 2 dari 2
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Tempel URL Web App Google Sheets &amp; Simpan Permanen
                    </h3>
                  </div>

                  {integrationFormError && (
                    <div className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                      {integrationFormError}
                    </div>
                  )}

                  {isLoadingIntegration ? (
                    <div className="py-3 text-xs text-slate-500">
                      Memuat status koneksi dari server...
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div>
                        <label
                          htmlFor="admin-script-url"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          URL Web App Google Apps Script *
                        </label>
                        <input
                          id="admin-script-url"
                          type="url"
                          value={scriptUrlInput}
                          onChange={(e) => setScriptUrlInput(e.target.value)}
                          placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                          className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm font-mono text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                        />
                        <p className="text-[11px] text-slate-500 mt-1">
                          Cukup tempel URL <code>/exec</code> dari hasil Deploy di Langkah 1. ID dan nama Google Spreadsheet akan terdeteksi otomatis.
                        </p>
                      </div>

                      {/* Collapsible Advanced Options (Optional Token, Manual Sheet ID, .env) */}
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => setShowAdvancedScript((prev) => !prev)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          {showAdvancedScript ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                          <span>Pengaturan Lanjutan (Opsional: Token Tambahan, ID Sheet Manual &amp; Format .env)</span>
                        </button>

                        {showAdvancedScript && (
                          <div className="mt-3 rounded-md border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <label
                                    htmlFor="admin-script-token"
                                    className="block text-xs font-medium text-slate-700"
                                  >
                                    Token Tambahan — Opsional (<code className="font-mono">GOOGLE_APPS_SCRIPT_TOKEN</code>)
                                  </label>
                                  <button
                                    type="button"
                                    onClick={handleGenerateToken}
                                    className="text-[11px] font-medium text-[#1D4ED8] hover:underline cursor-pointer whitespace-nowrap"
                                  >
                                    Buat Token Acak
                                  </button>
                                </div>
                                <div className="relative">
                                  <input
                                    id="admin-script-token"
                                    type={showTokenInput ? 'text' : 'password'}
                                    autoComplete="new-password"
                                    value={scriptTokenInput}
                                    onChange={(e) => {
                                      setScriptTokenInput(e.target.value);
                                      if (e.target.value) setClearStoredToken(false);
                                    }}
                                    placeholder={
                                      integrationSettings?.hasScriptToken
                                        ? `Token tersimpan (${integrationSettings.maskedToken}) — kosongkan jika tidak diubah`
                                        : 'Kosongkan untuk mode sederhana (direkomendasikan)'
                                    }
                                    className="w-full rounded-md border border-slate-300 bg-white pl-3 pr-9 py-2 text-xs font-mono text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowTokenInput((prev) => !prev)}
                                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                                    aria-label="Tampilkan atau sembunyikan token"
                                  >
                                    {showTokenInput ? (
                                      <EyeOff className="h-3.5 w-3.5" />
                                    ) : (
                                      <Eye className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </div>
                                {integrationSettings?.hasScriptToken && (
                                  <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={clearStoredToken}
                                      onChange={(e) => setClearStoredToken(e.target.checked)}
                                      className="rounded border-slate-300 text-red-600"
                                    />
                                    <span>Nonaktifkan token tambahan (pakai mode sederhana)</span>
                                  </label>
                                )}
                              </div>

                              <div>
                                <label
                                  htmlFor="admin-spreadsheet-id"
                                  className="block text-xs font-medium text-slate-700 mb-1"
                                >
                                  ID / URL Spreadsheet Manual — Opsional (<code className="font-mono">GOOGLE_SPREADSHEET_ID</code>)
                                </label>
                                <input
                                  id="admin-spreadsheet-id"
                                  type="text"
                                  value={scriptSheetIdInput}
                                  onChange={(e) => setScriptSheetIdInput(e.target.value)}
                                  placeholder="Kosongkan — otomatis terdeteksi dari Apps Script"
                                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                                />
                              </div>
                            </div>

                            <div className="pt-3 border-t border-slate-200 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                                  <Terminal className="h-3.5 w-3.5 text-[#0F294A]" />
                                  <span>Format Environment Variables (Settings → Secrets / .env)</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={handleCopyEnvSnippet}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>{copiedEnvSnippet ? 'Tersalin!' : 'Salin Format .env'}</span>
                                </button>
                              </div>
                              <pre className="w-full max-w-full overflow-x-auto rounded border border-slate-200 bg-white p-2.5 text-[11px] font-mono text-slate-800 leading-relaxed select-all">
                                {envSnippetText}
                              </pre>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="px-4 sm:px-6 py-4 bg-slate-50 flex flex-wrap items-center justify-between gap-3 rounded-b-lg">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isTestingIntegration || !integrationSettings?.scriptConfigured}
                      onClick={onPushAllDataToScript}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1D4ED8] bg-white border border-blue-200 rounded-md hover:bg-blue-50 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Kirim Data Awal ke Google Sheets</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {hasUnsavedIntegrationChanges && (
                      <button
                        type="button"
                        disabled={isSavingIntegration}
                        onClick={() => void saveIntegrationNow()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>Simpan Saja</span>
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={isTestingIntegration || isSavingIntegration || !canTestScriptConnection}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className={`h-4 w-4 ${isTestingIntegration || isSavingIntegration ? 'animate-spin' : ''}`} />
                      <span>
                        {isTestingIntegration || isSavingIntegration
                          ? 'Menghubungkan...'
                          : 'Hubungkan & Simpan Permanen'}
                      </span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Collapsible OAuth Alternative (for creating a brand-new 41-sheet Spreadsheet directly) */}
              <div className="bg-white border border-slate-200 rounded-lg">
                <button
                  type="button"
                  onClick={() => setShowOauthAlternative((prev) => !prev)}
                  className="w-full px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 transition-colors cursor-pointer rounded-lg"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Opsi Tambahan: Buat Otomatis File 41 Sheet Baru di Google Drive (via OAuth)
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Gunakan ini hanya jika Anda belum memiliki file Google Sheets template 41 sheet.
                    </div>
                  </div>
                  {showOauthAlternative ? (
                    <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                  )}
                </button>

                {showOauthAlternative && (
                  <div className="px-6 pb-6 pt-2 border-t border-slate-200 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-slate-600">
                        Hubungkan akun Google Admin untuk membuat otomatis 41 sheet terstruktur di Google Drive Anda.
                      </p>
                      {!hasOauthSheetsAccess ? (
                        <button
                          type="button"
                          disabled={isLoggingInOauth}
                          onClick={onGoogleOauthConnect}
                          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          <FileSpreadsheet className="h-3.5 w-3.5" />
                          <span>
                            {isLoggingInOauth ? 'Menghubungkan...' : 'Hubungkan Akun Google (OAuth)'}
                          </span>
                        </button>
                      ) : (
                        <div className="text-xs text-emerald-700 font-medium">
                          OAuth Aktif: {oauthUserEmail || 'Akun Google'}
                        </div>
                      )}
                    </div>

                    {hasOauthSheetsAccess && (
                      <div className="pt-3 border-t border-slate-200 space-y-4">
                        {oauthConnection && (
                          <div className="rounded-md border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div>
                              <div className="font-semibold text-emerald-900">
                                Terhubung ke: {oauthConnection.title}
                              </div>
                              <div className="font-mono text-[11px] text-emerald-800 mt-0.5">
                                ID: {oauthConnection.spreadsheetId}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={onDisconnectOauthSpreadsheet}
                              className="px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded hover:bg-red-50 cursor-pointer"
                            >
                              Putuskan Spreadsheet OAuth
                            </button>
                          </div>
                        )}

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                          <div className="rounded-md border border-slate-200 p-4 space-y-3">
                            <div className="text-xs font-semibold text-slate-900">
                              Buat Otomatis Database 41 Sheet Baru
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-700 mb-1">
                                Nama Google Spreadsheet Baru
                              </label>
                              <input
                                type="text"
                                value={oauthNewTitle}
                                onChange={(e) => setOauthNewTitle(e.target.value)}
                                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900"
                              />
                            </div>
                            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={oauthIncludeSample}
                                onChange={(e) => setOauthIncludeSample(e.target.checked)}
                                className="rounded border-slate-300 text-[#0F294A]"
                              />
                              <span>Sertakan contoh data awal (lokasi, departemen, aset)</span>
                            </label>
                            <button
                              type="button"
                              disabled={isConnectingOauthSheet || !oauthNewTitle.trim()}
                              onClick={() =>
                                onCreateOauthSpreadsheet(oauthNewTitle.trim(), oauthIncludeSample)
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] disabled:opacity-50 cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>
                                {isConnectingOauthSheet ? 'Membuat 41 Sheet...' : 'Buat Database 41 Sheet'}
                              </span>
                            </button>
                          </div>

                          <div className="rounded-md border border-slate-200 p-4 space-y-3">
                            <div className="text-xs font-semibold text-slate-900">
                              Hubungkan Google Spreadsheet yang Ada
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-700 mb-1">
                                URL atau ID Google Spreadsheet
                              </label>
                              <input
                                type="text"
                                value={oauthSheetInput}
                                onChange={(e) => setOauthSheetInput(e.target.value)}
                                placeholder="https://docs.google.com/spreadsheets/d/..."
                                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
                              />
                            </div>
                            <button
                              type="button"
                              disabled={isConnectingOauthSheet || !oauthSheetInput.trim()}
                              onClick={() => onConnectOauthSpreadsheet(oauthSheetInput.trim())}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                            >
                              <Link2 className="h-3.5 w-3.5" />
                              <span>
                                {isConnectingOauthSheet ? 'Memuat...' : 'Hubungkan & Muat Spreadsheet'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
