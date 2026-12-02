/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Activity,
  AlertCircle,
  ArrowRightLeft,
  BellRing,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileBarChart2,
  FileDown,
  FileSpreadsheet,
  FolderTree,
  History,
  Info,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PackageMinus,
  PackagePlus,
  Plus,
  QrCode,
  RefreshCw,
  Repeat,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AlertsView } from './components/AlertsView';
import { AssetDetailDrawer } from './components/AssetDetailDrawer';
import { AssetFormModal } from './components/AssetFormModal';
import {
  AddAssetQuantityPayload,
  AssetAdditionView,
  AssetReductionView,
  AssetTransferView,
  ReduceAssetPayload,
  TransferAssetsLocationPayload,
  UpdateAdditionHistoryPayload,
} from './components/AssetTransactionViews';
import { AuthGate } from './components/AuthGate';
import { CategoryReportView } from './components/CategoryReportView';
import { ConfirmModal } from './components/ConfirmModal';
import { DashboardView } from './components/DashboardView';
import { ExcelSyncView } from './components/ExcelSyncView';
import { ExportTemplateView } from './components/ExportTemplateView';
import { HistoryAuditView } from './components/HistoryAuditView';
import { MasterDataView, MasterTab } from './components/MasterDataView';
import { QrCenterView } from './components/QrCenterView';
import { SettingsTab, SettingsView, UserPasswordOptions } from './components/SettingsView';
import { AccountSwitcherModal, ChangePasswordModal } from './components/SheetsAccountModal';
import {
  ALL_SHEET_NAMES_ORDERED,
  ASSET_CONDITIONS_SHEET_NAME,
  ASSET_STATUSES_SHEET_NAME,
  COMPANY_PROFILE_SHEET_NAME,
  ROLE_PERMISSIONS_SHEET_NAME,
  SPEC_SHEET_HEADERS,
  USER_CREDENTIALS_SHEET_NAME,
} from './data/sheetSchemas';
import {
  bootstrapAdminAccount,
  changeAccountPassword,
  clearAccessToken,
  getAccessToken,
  getAppAuthStatus,
  getIntegrationSettings,
  googleSignIn,
  hashPasswordOnServer,
  initAuth,
  loadDatabaseViaScript,
  loginWithUsernamePassword,
  logout,
  requestForgotPassword,
  saveIntegrationSettings,
  sheetsChangePassword,
  syncServerUsersMirror,
  syncSheetsViaScript,
  testIntegrationScript,
} from './services/authService';
import { ExcelImportPreview } from './services/excelService';
import {
  buildScriptUpdatesForSheets,
  buildStarterData,
  createEmptyDatabaseState,
  createInventorySpreadsheet,
  loadSpreadsheetDatabase,
  parseSheetsRawMapToDatabaseState,
  resolveUserRole,
  saveCompanionTabToGoogle,
  saveCompanyProfileToGoogle,
  saveRolePermissionsToGoogle,
  saveUserCredentialsToGoogle,
  SpreadsheetConnectionInfo,
  syncSheetsToGoogle,
} from './services/googleSheetsService';
import {
  ActiveAppSession,
  ActiveNavSection,
  AssetConditionRecord,
  AssetDocumentRecord,
  AssetHistoryRecord,
  AssetLocationHistoryRecord,
  AssetPhotoRecord,
  AssetRecord,
  AssetRelationRecord,
  AssetStatusHistoryRecord,
  AssetStatusRecord,
  AssetAssignmentHistoryRecord,
  CategoryRecord,
  CompanyProfile,
  ConfirmActionConfig,
  DatabaseState,
  DepartmentRecord,
  EmployeeRecord,
  IntegrationConnectionMode,
  IntegrationSettingsSummary,
  LocationRecord,
  RolePermissionsMap,
  SpecRecord,
  SubcategoryRecord,
  ToastMessage,
  UserCredentialRecord,
  UserRecord,
} from './types/inventory';
import {
  computeComplianceAlerts,
  generateId,
  isTruthyString,
  nowJakartaTimestamp,
  parseNumericValue,
  todayJakartaDate,
} from './utils/formatters';

const LAST_SPREADSHEET_STORAGE_KEY = 'asetku_last_spreadsheet_id';

type NavItemDef = {
  id: ActiveNavSection;
  label: string;
  breadcrumb: string;
  icon: React.ComponentType<{ className?: string }>;
};

const OVERVIEW_NAV_ITEMS: NavItemDef[] = [
  { id: 'dashboard', label: 'Dashboard', breadcrumb: 'Dashboard Eksekutif', icon: LayoutDashboard },
  { id: 'alerts', label: 'Peringatan Jatuh Tempo', breadcrumb: 'Monitor Jatuh Tempo & Kepatuhan', icon: BellRing },
];

const MASTER_DATA_NAV_ITEMS: NavItemDef[] = [
  { id: 'master_categories', label: 'Kategori Aset', breadcrumb: 'Master Data · Kategori Aset', icon: FolderTree },
  { id: 'master_subcategories', label: 'Subkategori Aset', breadcrumb: 'Master Data · Subkategori Aset', icon: Layers },
  { id: 'master_locations', label: 'Lokasi', breadcrumb: 'Master Data · Lokasi Aset', icon: MapPin },
  { id: 'master_departments', label: 'Departemen', breadcrumb: 'Master Data · Departemen', icon: Building2 },
  { id: 'master_statuses', label: 'Status Operasional Aset', breadcrumb: 'Master Data · Status Operasional Aset', icon: Activity },
  { id: 'master_conditions', label: 'Kondisi Fisik Aset', breadcrumb: 'Master Data · Kondisi Fisik Aset', icon: ShieldCheck },
  { id: 'master_employees', label: 'Karyawan / PIC', breadcrumb: 'Master Data · Karyawan / PIC', icon: UserCheck },
];

const TRANSACTION_NAV_ITEMS: NavItemDef[] = [
  { id: 'tx_add', label: 'Penambahan Aset', breadcrumb: 'Transaksi Aset · Penambahan Aset', icon: PackagePlus },
  { id: 'tx_reduce', label: 'Pengurangan Aset', breadcrumb: 'Transaksi Aset · Pengurangan & Penghapusan', icon: PackageMinus },
  { id: 'tx_transfer', label: 'Perpindahan Lokasi', breadcrumb: 'Transaksi Aset · Perpindahan Antar Lokasi', icon: ArrowRightLeft },
];

const UTILITY_NAV_ITEMS: NavItemDef[] = [
  {
    id: 'report_category',
    label: 'Laporan per Kategori',
    breadcrumb: 'Operasional & Data · Laporan Aset per Kategori',
    icon: FileBarChart2,
  },
  { id: 'qr', label: 'Label & Scan QR', breadcrumb: 'Pusat Label QR & Pemindai Lapangan', icon: QrCode },
  { id: 'history', label: 'Riwayat Audit', breadcrumb: 'Log Mutasi & Jejak Audit', icon: History },
  {
    id: 'export_template',
    label: 'Export Template Excel',
    breadcrumb: 'Operasional & Data · Export Template Penambahan Aset',
    icon: FileDown,
  },
  { id: 'excel', label: 'Import / Export Excel', breadcrumb: 'Import & Export 41 Sheet Excel', icon: FileSpreadsheet },
];

const SETTINGS_NAV_ITEMS: NavItemDef[] = [
  { id: 'settings_company', label: 'Profil Perusahaan', breadcrumb: 'Pengaturan · Profil Perusahaan', icon: Building2 },
  { id: 'settings_roles', label: 'Roles & Hak Akses', breadcrumb: 'Pengaturan · Roles & Hak Akses', icon: ShieldCheck },
  { id: 'settings_users', label: 'Manajemen Pengguna', breadcrumb: 'Pengaturan · Manajemen Pengguna', icon: Users },
  { id: 'settings_integration', label: 'Koneksi Google Sheets', breadcrumb: 'Pengaturan · Koneksi Google Sheets', icon: FileSpreadsheet },
];

const ALL_NAV_ITEMS: NavItemDef[] = [
  ...OVERVIEW_NAV_ITEMS,
  ...MASTER_DATA_NAV_ITEMS,
  ...TRANSACTION_NAV_ITEMS,
  ...UTILITY_NAV_ITEMS,
  ...SETTINGS_NAV_ITEMS,
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [hasSheetsAccess, setHasSheetsAccess] = useState<boolean>(false);
  const [activeSession, setActiveSession] = useState<ActiveAppSession | null>(null);

  const [isCheckingAuthStatus, setIsCheckingAuthStatus] = useState<boolean>(true);
  const [requiresBootstrap, setRequiresBootstrap] = useState<boolean>(false);
  const [defaultAdminUsername, setDefaultAdminUsername] = useState<string>('admin');

  const [integrationSettings, setIntegrationSettings] = useState<IntegrationSettingsSummary | null>(null);
  const [scriptActive, setScriptActive] = useState<boolean>(false);
  const [serverBranding, setServerBranding] = useState<{
    appName: string;
    companyName: string;
    logoUrl: string;
  }>({
    appName: 'Sistem Inventaris Aset',
    companyName: '',
    logoUrl: '',
  });
  const [scriptMeta, setScriptMeta] = useState<{
    title: string;
    spreadsheetId: string;
    spreadsheetUrl: string;
  } | null>(null);
  const [isLoadingIntegration, setIsLoadingIntegration] = useState<boolean>(false);
  const [isSavingIntegration, setIsSavingIntegration] = useState<boolean>(false);
  const [isTestingIntegration, setIsTestingIntegration] = useState<boolean>(false);

  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [isConnectingSheet, setIsConnectingSheet] = useState<boolean>(false);
  const [isSubmittingAccount, setIsSubmittingAccount] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [showAccountModal, setShowAccountModal] = useState<boolean>(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState<boolean>(false);

  const [recentSpreadsheetId, setRecentSpreadsheetId] = useState<string>(() => {
    try {
      return localStorage.getItem(LAST_SPREADSHEET_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [connection, setConnection] = useState<SpreadsheetConnectionInfo | null>(null);
  const [newlyCreatedBanner, setNewlyCreatedBanner] = useState<boolean>(false);
  const [db, setDb] = useState<DatabaseState>(() => createEmptyDatabaseState());

  const [activeSection, setActiveSection] = useState<ActiveNavSection>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [showAssetForm, setShowAssetForm] = useState<boolean>(false);
  const [editingAsset, setEditingAsset] = useState<AssetRecord | null>(null);

  const [qrPreselectIds, setQrPreselectIds] = useState<string[]>([]);

  const [confirmConfig, setConfirmConfig] = useState<ConfirmActionConfig | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = generateId('TST');
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const handleApiError = useCallback(
    (err: unknown, fallbackMessage: string) => {
      const msg = err instanceof Error ? err.message : fallbackMessage;
      if (msg === 'TOKEN_EXPIRED') {
        clearAccessToken();
        setHasSheetsAccess(false);
        setAuthError('Sesi akses Google Sheets (OAuth) telah berakhir. Silakan hubungkan ulang di menu Pengaturan.');
        addToast('error', 'Sesi OAuth Google Sheets berakhir. Hubungkan ulang di Pengaturan.');
        return;
      }
      setAuthError(msg);
      addToast('error', msg);
    },
    [addToast]
  );

  const refreshAuthStatus = useCallback(async () => {
    setIsCheckingAuthStatus(true);
    try {
      const status = await getAppAuthStatus();
      setRequiresBootstrap(status.requiresBootstrap);
      setDefaultAdminUsername(status.defaultAdminUsername || 'admin');
      setScriptActive(Boolean(status.integration?.scriptConfigured));
      if (status.branding) {
        setServerBranding({
          appName: status.branding.appName || 'Sistem Inventaris Aset',
          companyName: status.branding.companyName || '',
          logoUrl: status.branding.logoUrl || '',
        });
      }
    } catch {
      // fallback safely so UI remains usable
    } finally {
      setIsCheckingAuthStatus(false);
    }
  }, []);

  useEffect(() => {
    const activeAppName =
      db.COMPANY_PROFILE.APP_NAME?.trim() || serverBranding.appName || 'Sistem Inventaris Aset';
    const activeCompanyName =
      db.COMPANY_PROFILE.COMPANY_NAME?.trim() || serverBranding.companyName || '';
    document.title = activeCompanyName
      ? `${activeAppName} — ${activeCompanyName}`
      : activeAppName;
  }, [db.COMPANY_PROFILE.APP_NAME, db.COMPANY_PROFILE.COMPANY_NAME, serverBranding]);

  useEffect(() => {
    void refreshAuthStatus();
  }, [refreshAuthStatus]);

  useEffect(() => {
    const unsubscribe = initAuth(({ user: authenticatedUser, hasSheetsToken }) => {
      setUser(authenticatedUser);
      setHasSheetsAccess(hasSheetsToken);
      if (authenticatedUser && hasSheetsToken) {
        setAuthError(null);
      }
    });
    return () => unsubscribe();
  }, []);

  const refreshIntegrationSettings = useCallback(async (sessionToken: string) => {
    setIsLoadingIntegration(true);
    try {
      const settings = await getIntegrationSettings(sessionToken);
      setIntegrationSettings(settings);
      setScriptActive(Boolean(settings.scriptConfigured));
    } catch {
      // non-admin or unavailable
    } finally {
      setIsLoadingIntegration(false);
    }
  }, []);

  const loadRemoteViaScript = useCallback(
    async (
      sessionToken: string,
      fallbackUsers?: UserRecord[],
      fallbackCredentials?: UserCredentialRecord[],
      syncMissingUsersIfAdmin?: { isAdmin: boolean; actorId: string }
    ): Promise<boolean> => {
      const res = await loadDatabaseViaScript(sessionToken);
      const parsedState = parseSheetsRawMapToDatabaseState(res.sheets || {});
      const remoteHadNoUsers = parsedState.USERS.length === 0;
      const remoteHadNoCreds = parsedState.USER_CREDENTIALS.length === 0;

      if (remoteHadNoUsers && fallbackUsers && fallbackUsers.length > 0) {
        parsedState.USERS = fallbackUsers;
      }
      if (remoteHadNoCreds && fallbackCredentials && fallbackCredentials.length > 0) {
        parsedState.USER_CREDENTIALS = fallbackCredentials;
      }

      // If Level 1 Admin connected a fresh Google Sheet with empty USERS/USER_CREDENTIALS,
      // automatically push the current user roster so all roles can immediately sign in against Google Sheets.
      if (
        syncMissingUsersIfAdmin?.isAdmin &&
        ((remoteHadNoUsers && parsedState.USERS.length > 0) ||
          (remoteHadNoCreds && parsedState.USER_CREDENTIALS.length > 0))
      ) {
        const tabsToSeed: string[] = [];
        if (remoteHadNoUsers && parsedState.USERS.length > 0) tabsToSeed.push('USERS');
        if (remoteHadNoCreds && parsedState.USER_CREDENTIALS.length > 0) {
          tabsToSeed.push(USER_CREDENTIALS_SHEET_NAME);
        }
        try {
          const seedUpdates = buildScriptUpdatesForSheets(
            parsedState,
            tabsToSeed,
            syncMissingUsersIfAdmin.actorId
          );
          if (seedUpdates.length > 0) {
            await syncSheetsViaScript(sessionToken, seedUpdates);
          }
        } catch {
          // non-blocking
        }
      }

      setDb(parsedState);
      setScriptActive(true);
      if (res.spreadsheetTitle || res.spreadsheetUrl || res.spreadsheetId) {
        setScriptMeta({
          title: res.spreadsheetTitle || 'Google Sheets Perusahaan',
          spreadsheetId: res.spreadsheetId || '',
          spreadsheetUrl: res.spreadsheetUrl || '',
        });
      } else {
        setScriptMeta(null);
      }
      return true;
    },
    []
  );

  const handleBootstrapAdmin = async (
    username: string,
    displayName: string,
    password: string
  ): Promise<boolean> => {
    setIsSubmittingAccount(true);
    setAuthError(null);
    try {
      const res = await bootstrapAdminAccount(username, displayName, password);
      setRequiresBootstrap(false);

      const starter = buildStarterData(res.user.userId, res.user.email, res.user.displayName);
      setDb({
        ...starter,
        USERS: res.users.length > 0 ? res.users : starter.USERS,
        USER_CREDENTIALS: res.credentials,
      });

      setActiveSession({
        authType: 'local_password',
        userId: res.user.userId,
        email: res.user.email,
        displayName: res.user.displayName,
        role: res.user.role,
        mustChangePassword: false,
        sessionToken: res.sessionToken,
      });

      await refreshIntegrationSettings(res.sessionToken);
      addToast(
        'success',
        `Akun Level 1 Admin (${res.user.email}) aktif. Anda dapat mengatur Token / Script di menu Pengaturan.`
      );
      return true;
    } catch (err) {
      handleApiError(err, 'Gagal mengaktifkan akun Level 1 Admin.');
      return false;
    } finally {
      setIsSubmittingAccount(false);
    }
  };

  const handleSimpleLogin = async (username: string, password: string): Promise<boolean> => {
    setIsSubmittingAccount(true);
    setAuthError(null);
    try {
      const res = await loginWithUsernamePassword(username, password);
      const isScriptConfigured = Boolean(res.integration?.scriptConfigured);
      setScriptActive(isScriptConfigured);

      setActiveSession({
        authType: 'local_password',
        userId: res.user.userId,
        email: res.user.email,
        displayName: res.user.displayName,
        role: res.user.role,
        mustChangePassword: res.user.mustChangePassword,
        sessionToken: res.sessionToken,
      });

      if (isScriptConfigured) {
        try {
          await loadRemoteViaScript(res.sessionToken, res.users, res.credentials, {
            isAdmin: res.user.role === 'ADMIN',
            actorId: res.user.userId,
          });
        } catch (scriptErr) {
          const msg =
            scriptErr instanceof Error ? scriptErr.message : 'Gagal memuat data dari Google Sheets.';
          addToast('info', `Login berhasil, namun sinkronisasi Google Sheets perlu diperiksa: ${msg}`);
          setDb((prev) => {
            if (prev.ASSETS.length === 0 && prev.ASSET_LOCATIONS.length === 0) {
              const starter = buildStarterData(res.user.userId, res.user.email, res.user.displayName);
              return {
                ...starter,
                USERS: res.users.length > 0 ? res.users : starter.USERS,
                USER_CREDENTIALS: res.credentials,
              };
            }
            return {
              ...prev,
              USERS: res.users.length > 0 ? res.users : prev.USERS,
              USER_CREDENTIALS: res.credentials.length > 0 ? res.credentials : prev.USER_CREDENTIALS,
            };
          });
        }
      } else {
        setDb((prev) => {
          if (prev.ASSETS.length === 0 && prev.ASSET_LOCATIONS.length === 0) {
            const starter = buildStarterData(res.user.userId, res.user.email, res.user.displayName);
            return {
              ...starter,
              USERS: res.users.length > 0 ? res.users : starter.USERS,
              USER_CREDENTIALS: res.credentials,
            };
          }
          return {
            ...prev,
            USERS: res.users.length > 0 ? res.users : prev.USERS,
            USER_CREDENTIALS: res.credentials.length > 0 ? res.credentials : prev.USER_CREDENTIALS,
          };
        });
      }

      if (res.user.role === 'ADMIN') {
        await refreshIntegrationSettings(res.sessionToken);
      } else {
        setIntegrationSettings(null);
        setScriptMeta(null);
        setConnection(null);
        setNewlyCreatedBanner(false);
        setActiveSection((prev) => (prev === 'settings_integration' ? 'dashboard' : prev));
      }

      if (res.user.mustChangePassword) {
        setShowChangePasswordModal(true);
      }

      addToast('success', `Selamat datang, ${res.user.displayName || res.user.email} (${res.user.role}).`);
      return true;
    } catch (err) {
      handleApiError(err, 'Username atau kata sandi tidak cocok.');
      return false;
    } finally {
      setIsSubmittingAccount(false);
    }
  };

  const handleSimpleForgotPassword = async (username: string, note: string): Promise<string | null> => {
    setIsSubmittingAccount(true);
    setAuthError(null);
    try {
      const res = await requestForgotPassword(username, note);
      addToast('info', 'Permintaan reset kata sandi telah dicatat untuk Level 1 Admin.');
      return res.message;
    } catch (err) {
      handleApiError(err, 'Gagal mengirim permintaan reset kata sandi.');
      return null;
    } finally {
      setIsSubmittingAccount(false);
    }
  };

  const handleSimpleChangePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<boolean> => {
    if (!activeSession?.sessionToken) {
      addToast('error', 'Sesi login tidak ditemukan. Silakan masuk ulang.');
      return false;
    }
    setIsSubmittingAccount(true);
    setAuthError(null);
    try {
      const res =
        activeSession.authType === 'sheets_email' && getAccessToken()
          ? await sheetsChangePassword(activeSession.sessionToken, currentPassword, newPassword)
          : await changeAccountPassword(activeSession.sessionToken, currentPassword, newPassword);
      setDb((prev) => ({
        ...prev,
        USER_CREDENTIALS: res.credentials.length > 0 ? res.credentials : prev.USER_CREDENTIALS,
      }));
      setActiveSession((prev) => (prev ? { ...prev, mustChangePassword: false } : prev));
      addToast('success', 'Kata sandi Anda berhasil diperbarui.');
      return true;
    } catch (err) {
      handleApiError(err, 'Gagal mengubah kata sandi.');
      return false;
    } finally {
      setIsSubmittingAccount(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (currentRole !== 'ADMIN') {
      addToast('error', 'Hanya Level 1 Admin yang dapat menghubungkan Google Sheets.');
      return;
    }
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const { user: signedInUser } = await googleSignIn();
      setUser(signedInUser);
      setHasSheetsAccess(true);
      addToast('success', `Koneksi OAuth Google Sheets aktif (${signedInUser.email || signedInUser.displayName}).`);
    } catch (err) {
      handleApiError(err, 'Gagal menghubungkan Google Sheets dengan akun Google.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setHasSheetsAccess(false);
    setActiveSession(null);
    setConnection(null);
    setScriptMeta(null);
    setIntegrationSettings(null);
    setDb(createEmptyDatabaseState());
    setSelectedAssetId(null);
    setShowAssetForm(false);
    setEditingAsset(null);
    setShowAccountModal(false);
    setShowChangePasswordModal(false);
    setActiveSection('dashboard');
    void refreshAuthStatus();
    addToast('info', 'Anda telah keluar dari sesi.');
  };

  const requireAccessToken = (): string | null => {
    const token = getAccessToken();
    if (!token) {
      setHasSheetsAccess(false);
      setAuthError('Token akses OAuth Google Sheets belum aktif. Hubungkan akun Google di Pengaturan → Token / Script & Koneksi.');
      addToast('error', 'Hubungkan OAuth Google Sheets terlebih dahulu di menu Pengaturan.');
      return null;
    }
    return token;
  };

  const activeEmail = activeSession?.email || user?.email || '';

  // Resolved RBAC role & current user ID: prioritize sheet USERS match, fallback to authenticated session role
  const { role: currentRole, userId: currentUserId } = useMemo(() => {
    const resolved = resolveUserRole(activeEmail, db.USERS);
    if (resolved.matchedRecord) {
      return { role: resolved.role, userId: resolved.userId };
    }
    if (activeSession?.role) {
      return {
        role: activeSession.role,
        userId: activeSession.userId || resolved.userId,
      };
    }
    return { role: resolved.role, userId: resolved.userId };
  }, [activeEmail, db.USERS, activeSession]);

  const effectivePermissions = db.ROLE_PERMISSIONS[currentRole];
  const canWrite = Boolean(effectivePermissions?.assets_write);
  const canMutate = Boolean(effectivePermissions?.assets_mutate);
  const canManageMaster = Boolean(effectivePermissions?.master_manage);

  const pendingPasswordResetCount = useMemo(
    () =>
      (db.USER_CREDENTIALS ?? []).filter(
        (c) => (c.RESET_STATUS || '').trim().toUpperCase() === 'REQUESTED'
      ).length,
    [db.USER_CREDENTIALS]
  );

  // Compliance alerts across documents, APAR, and Lab/QC calibration
  const alerts = useMemo(() => computeComplianceAlerts(db), [db]);
  const overdueAndUrgentCount = useMemo(
    () => alerts.filter((a) => a.severity === 'OVERDUE' || a.severity === 'URGENT_30').length,
    [alerts]
  );

  // Level 1 Admin: Save Token / Script & Koneksi Settings
  const handleSaveIntegrationSettings = async (payload: {
    scriptUrl: string;
    scriptToken?: string;
    clearToken?: boolean;
    spreadsheetId?: string;
    connectionMode?: IntegrationConnectionMode;
  }): Promise<boolean> => {
    if (currentRole !== 'ADMIN' || !activeSession?.sessionToken) {
      addToast('error', 'Hanya Level 1 Admin yang dapat mengubah pengaturan Token / Script.');
      return false;
    }
    setIsSavingIntegration(true);
    try {
      const res = await saveIntegrationSettings(activeSession.sessionToken, payload);
      setIntegrationSettings(res.settings);
      setScriptActive(Boolean(res.settings.scriptConfigured));
      addToast('success', 'Pengaturan Token / Script & Koneksi berhasil disimpan di server.');
      return true;
    } catch (err) {
      handleApiError(err, 'Gagal menyimpan pengaturan Token / Script.');
      return false;
    } finally {
      setIsSavingIntegration(false);
    }
  };

  // Level 1 Admin: Test Apps Script connection & load data from Google Sheets
  const handleTestAndLoadScript = async (): Promise<void> => {
    if (currentRole !== 'ADMIN' || !activeSession?.sessionToken) {
      addToast('error', 'Hanya Level 1 Admin yang dapat mengatur koneksi Google Sheets.');
      return;
    }
    setIsTestingIntegration(true);
    try {
      const ping = await testIntegrationScript(activeSession.sessionToken);
      addToast('success', ping.message || `Terhubung permanen ke "${ping.spreadsheetTitle}".`);
      await loadRemoteViaScript(activeSession.sessionToken, db.USERS, db.USER_CREDENTIALS, {
        isAdmin: true,
        actorId: currentUserId,
      });
      await refreshIntegrationSettings(activeSession.sessionToken);
    } catch (err) {
      handleApiError(err, 'Gagal menghubungkan ke Google Sheets.');
    } finally {
      setIsTestingIntegration(false);
    }
  };

  // Level 1 Admin: Push all current workspace sheets (41 standard + 5 companion tabs) to Apps Script
  const handlePushAllDataToScript = async (): Promise<void> => {
    if (currentRole !== 'ADMIN' || !activeSession?.sessionToken) {
      addToast('error', 'Hanya Level 1 Admin yang dapat mengirim seluruh data ke Google Sheets.');
      return;
    }
    setIsTestingIntegration(true);
    try {
      const allSheets = [
        ...ALL_SHEET_NAMES_ORDERED,
        COMPANY_PROFILE_SHEET_NAME,
        ROLE_PERMISSIONS_SHEET_NAME,
        USER_CREDENTIALS_SHEET_NAME,
        ASSET_STATUSES_SHEET_NAME,
        ASSET_CONDITIONS_SHEET_NAME,
      ];
      const updates = buildScriptUpdatesForSheets(db, allSheets, currentUserId);
      await syncSheetsViaScript(activeSession.sessionToken, updates);
      addToast('success', `${updates.length} sheet inventaris berhasil dikirim ke Google Sheets melalui Apps Script.`);
    } catch (err) {
      handleApiError(err, 'Gagal mengirim data ke Google Sheets melalui Apps Script.');
    } finally {
      setIsTestingIntegration(false);
    }
  };

  // Create a new 41-sheet Google Spreadsheet (OAuth mode inside Admin Settings)
  const handleCreateNewSpreadsheet = (title: string, includeSampleData: boolean) => {
    if (currentRole !== 'ADMIN') {
      addToast('error', 'Hanya Level 1 Admin yang dapat membuat database Google Sheets baru.');
      return;
    }
    const token = requireAccessToken();
    if (!token) return;

    setConfirmConfig({
      title: 'Buat Database 41 Sheet di Google Sheets?',
      description:
        'Sistem akan membuat berkas Google Spreadsheet baru pada Google Drive Anda dengan 41 tab terstruktur.',
      affectedSheets: ['41 Sheet Database Inventaris (PETUNJUK s.d. FIELD_DICTIONARY)'],
      details: [
        `Nama Spreadsheet: ${title}`,
        'Pre-seed 25 Kategori Aset & 297 Subkategori Aset standar',
        `Akun Admin (${activeEmail || user?.email || 'admin'}) tetap aktif sebagai Level 1 Admin`,
        includeSampleData
          ? 'Termasuk data awal (4 lokasi, 5 departemen, 7 aset & dokumen pengingat)'
          : 'Hanya struktur kosong dan referensi kategori/subkategori',
      ],
      confirmLabel: 'Buat & Sinkronkan Spreadsheet',
      onConfirm: async () => {
        const freshToken = requireAccessToken();
        if (!freshToken) return;
        setIsConnectingSheet(true);
        setAuthError(null);
        try {
          const result = await createInventorySpreadsheet(
            freshToken,
            title,
            activeEmail || user?.email || 'admin',
            activeSession?.displayName || user?.displayName || 'Administrator Aset',
            includeSampleData
          );
          setConnection(result.connection);
          setNewlyCreatedBanner(true);
          setDb(result.state);
          setRecentSpreadsheetId(result.connection.spreadsheetId);
          try {
            localStorage.setItem(LAST_SPREADSHEET_STORAGE_KEY, result.connection.spreadsheetId);
          } catch {
            // ignore storage errors
          }
          addToast('success', `Spreadsheet "${result.connection.title}" (41 sheet) berhasil dibuat.`);
        } catch (err) {
          handleApiError(err, 'Gagal membuat Google Spreadsheet baru.');
        } finally {
          setIsConnectingSheet(false);
        }
      },
    });
  };

  // Connect to an existing Google Spreadsheet (OAuth mode inside Admin Settings)
  const handleConnectSpreadsheet = async (rawSpreadsheetIdOrUrl: string) => {
    if (currentRole !== 'ADMIN') {
      addToast('error', 'Hanya Level 1 Admin yang dapat menghubungkan Google Spreadsheet.');
      return;
    }
    const token = requireAccessToken();
    if (!token) return;

    setIsConnectingSheet(true);
    setAuthError(null);
    try {
      const result = await loadSpreadsheetDatabase(token, rawSpreadsheetIdOrUrl);
      setConnection(result.connection);
      setDb(result.state);
      setRecentSpreadsheetId(result.connection.spreadsheetId);
      try {
        localStorage.setItem(LAST_SPREADSHEET_STORAGE_KEY, result.connection.spreadsheetId);
      } catch {
        // ignore storage errors
      }
      if (result.createdMissingTabs.length > 0) {
        addToast(
          'info',
          `Terhubung ke "${result.connection.title}". ${result.createdMissingTabs.length} tab baru ditambahkan otomatis.`
        );
      } else {
        addToast('success', `Terhubung ke Google Sheets "${result.connection.title}".`);
      }
    } catch (err) {
      handleApiError(err, 'Gagal menghubungkan ke Google Spreadsheet. Periksa ID/URL dan izin akses Anda.');
    } finally {
      setIsConnectingSheet(false);
    }
  };

  // Reload live data from connected Google Sheets (Apps Script OR OAuth)
  const handleReloadFromSheets = async () => {
    if (scriptActive && activeSession?.sessionToken) {
      setIsSyncing(true);
      try {
        await loadRemoteViaScript(activeSession.sessionToken, db.USERS, db.USER_CREDENTIALS);
        addToast('success', 'Data berhasil disinkronkan ulang melalui Google Apps Script.');
      } catch (err) {
        handleApiError(err, 'Gagal memuat ulang data dari Google Apps Script.');
      } finally {
        setIsSyncing(false);
      }
      return;
    }

    if (connection && getAccessToken()) {
      const token = requireAccessToken();
      if (!token) return;
      setIsSyncing(true);
      try {
        const result = await loadSpreadsheetDatabase(token, connection.spreadsheetId);
        setConnection(result.connection);
        setDb(result.state);
        addToast('success', 'Data berhasil disinkronkan ulang dari Google Sheets.');
      } catch (err) {
        handleApiError(err, 'Gagal memuat ulang data dari Google Sheets.');
      } finally {
        setIsSyncing(false);
      }
      return;
    }

    addToast(
      'info',
      'Workspace berjalan dalam mode lokal. Level 1 Admin dapat mengatur Token / Script di Pengaturan untuk sinkronisasi Google Sheets.'
    );
  };

  // Helper to commit a set of updated sheets (Apps Script -> OAuth -> Local Workspace)
  const commitSheetsUpdate = async (
    nextDb: DatabaseState,
    sheetNamesToSync: string[],
    successMessage: string
  ) => {
    const uniqueSheets = Array.from(new Set(sheetNamesToSync));

    // Mode 1: Google Apps Script + Secret Token (configured by Level 1 Admin)
    if (scriptActive && activeSession?.sessionToken) {
      setIsSyncing(true);
      try {
        const scriptUpdates = buildScriptUpdatesForSheets(nextDb, uniqueSheets, currentUserId);
        await syncSheetsViaScript(activeSession.sessionToken, scriptUpdates);
        if (
          currentRole === 'ADMIN' &&
          (uniqueSheets.includes('USERS') || uniqueSheets.includes(USER_CREDENTIALS_SHEET_NAME))
        ) {
          await syncServerUsersMirror(
            activeSession.sessionToken,
            nextDb.USERS,
            nextDb.USER_CREDENTIALS
          ).catch(() => {});
        }
        setDb(nextDb);
        addToast('success', successMessage);
      } catch (err) {
        handleApiError(err, 'Gagal menyimpan perubahan melalui Google Apps Script.');
        throw err;
      } finally {
        setIsSyncing(false);
      }
      return;
    }

    // Mode 2: Direct Google Sheets OAuth API (optional Admin OAuth mode)
    const oauthToken = getAccessToken();
    if (connection && oauthToken) {
      const updates = uniqueSheets.map((logicalName) => {
        if (logicalName in SPEC_SHEET_HEADERS) {
          return {
            logicalName,
            rows: (nextDb.specs[logicalName] ?? []) as Array<Record<string, unknown>>,
          };
        }
        const key = logicalName as keyof Omit<DatabaseState, 'specs'>;
        return {
          logicalName,
          rows: (nextDb[key] ?? []) as unknown as Array<Record<string, unknown>>,
        };
      });

      setIsSyncing(true);
      try {
        await syncSheetsToGoogle(oauthToken, connection.spreadsheetId, connection.tabMap, updates);
        if (
          currentRole === 'ADMIN' &&
          activeSession?.sessionToken &&
          (uniqueSheets.includes('USERS') || uniqueSheets.includes(USER_CREDENTIALS_SHEET_NAME))
        ) {
          await syncServerUsersMirror(
            activeSession.sessionToken,
            nextDb.USERS,
            nextDb.USER_CREDENTIALS
          ).catch(() => {});
        }
        setDb(nextDb);
        addToast('success', successMessage);
      } catch (err) {
        handleApiError(err, 'Gagal menyimpan perubahan ke Google Sheets.');
        throw err;
      } finally {
        setIsSyncing(false);
      }
      return;
    }

    // Mode 3: Local workspace mode (immediate update + sync user mirror to server for login)
    setDb(nextDb);
    if (
      currentRole === 'ADMIN' &&
      activeSession?.sessionToken &&
      (uniqueSheets.includes('USERS') || uniqueSheets.includes(USER_CREDENTIALS_SHEET_NAME))
    ) {
      try {
        await syncServerUsersMirror(
          activeSession.sessionToken,
          nextDb.USERS,
          nextDb.USER_CREDENTIALS
        );
      } catch {
        // non-blocking
      }
    }
    addToast('success', successMessage);
  };

  // 1. Create or Edit Asset + 1:1 Specification Sheet + Automatic History Logging
  const handleSaveAsset = (payload: {
    asset: AssetRecord;
    specSheetName: string;
    specRecord: SpecRecord;
    changeReason: string;
    isEdit: boolean;
  }) => {
    const { asset, specSheetName, specRecord, changeReason, isEdit } = payload;
    const prevAsset = isEdit ? db.ASSETS.find((a) => a.ASSET_ID === asset.ASSET_ID) : undefined;
    const prevCat = prevAsset
      ? db.ASSET_CATEGORIES.find((c) => c.CATEGORY_ID === prevAsset.CATEGORY_ID)
      : undefined;
    const prevSpecSheet = prevCat?.SPEC_SHEET_NAME;
    const categoryChanged = Boolean(isEdit && prevSpecSheet && prevSpecSheet !== specSheetName);

    const affectedSheets = ['ASSETS', specSheetName, 'ASSET_HISTORY'];
    if (categoryChanged && prevSpecSheet) affectedSheets.push(prevSpecSheet);
    if (isEdit && prevAsset) {
      if (prevAsset.LOCATION_ID !== asset.LOCATION_ID) affectedSheets.push('ASSET_LOCATION_HISTORY');
      if (
        prevAsset.EMPLOYEE_ID !== asset.EMPLOYEE_ID ||
        prevAsset.DEPARTMENT_ID !== asset.DEPARTMENT_ID
      ) {
        affectedSheets.push('ASSET_ASSIGNMENT_HISTORY');
      }
      if (prevAsset.ASSET_STATUS !== asset.ASSET_STATUS) affectedSheets.push('ASSET_STATUS_HISTORY');
    }

    setConfirmConfig({
      title: isEdit
        ? `Simpan Perubahan Aset ${asset.ASSET_CODE}?`
        : `Daftarkan Aset Baru ${asset.ASSET_CODE}?`,
      description: isEdit
        ? 'Perubahan data utama, spesifikasi kategori (1:1), dan log riwayat akan langsung ditulis ke Google Sheets.'
        : 'Aset baru beserta spesifikasi teknis dan catatan audit awal akan ditambahkan ke Google Sheets.',
      affectedSheets,
      details: [
        `Kode & Nama: ${asset.ASSET_CODE} — ${asset.ASSET_NAME}`,
        `Metode Tracking: ${asset.TRACKING_METHOD} (${asset.QUANTITY} ${asset.UNIT})`,
        `Alasan Pencatatan: ${changeReason}`,
      ],
      confirmLabel: isEdit ? 'Simpan ke Google Sheets' : 'Tambahkan ke Google Sheets',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const today = todayJakartaDate();

        const finalAsset: AssetRecord = {
          ...asset,
          CREATED_AT: isEdit && prevAsset?.CREATED_AT ? prevAsset.CREATED_AT : ts,
          CREATED_BY: isEdit && prevAsset?.CREATED_BY ? prevAsset.CREATED_BY : currentUserId,
          UPDATED_AT: ts,
          UPDATED_BY: currentUserId,
        };

        const existingSpecRow = (db.specs[specSheetName] ?? []).find(
          (r) => r.ASSET_ID === finalAsset.ASSET_ID
        );
        const finalSpecRow: SpecRecord = {
          ...specRecord,
          ASSET_ID: finalAsset.ASSET_ID,
          CREATED_AT: existingSpecRow?.CREATED_AT || ts,
          CREATED_BY: existingSpecRow?.CREATED_BY || currentUserId,
          UPDATED_AT: ts,
          UPDATED_BY: currentUserId,
        };

        const nextAssets = isEdit
          ? db.ASSETS.map((a) => (a.ASSET_ID === finalAsset.ASSET_ID ? finalAsset : a))
          : [...db.ASSETS, finalAsset];

        const nextSpecs = { ...db.specs };
        if (categoryChanged && prevSpecSheet) {
          nextSpecs[prevSpecSheet] = (nextSpecs[prevSpecSheet] ?? []).filter(
            (r) => r.ASSET_ID !== finalAsset.ASSET_ID
          );
        }
        const currentTargetSpecs = nextSpecs[specSheetName] ?? [];
        const hasSpec = currentTargetSpecs.some((r) => r.ASSET_ID === finalAsset.ASSET_ID);
        nextSpecs[specSheetName] = hasSpec
          ? currentTargetSpecs.map((r) => (r.ASSET_ID === finalAsset.ASSET_ID ? finalSpecRow : r))
          : [...currentTargetSpecs, finalSpecRow];

        const newGeneralHistory: AssetHistoryRecord[] = [];
        const nextLocHistory = [...db.ASSET_LOCATION_HISTORY];
        const nextAssignHistory = [...db.ASSET_ASSIGNMENT_HISTORY];
        const nextStatusHistory = [...db.ASSET_STATUS_HISTORY];

        if (!isEdit) {
          newGeneralHistory.push({
            HISTORY_ID: generateId('HIS'),
            ASSET_ID: finalAsset.ASSET_ID,
            ACTION_TYPE: 'CREATE',
            FIELD_NAME: 'ALL',
            OLD_VALUE: '',
            NEW_VALUE: `${finalAsset.ASSET_CODE} (${finalAsset.ASSET_NAME})`,
            CHANGE_REASON: changeReason,
            CHANGED_AT: ts,
            CHANGED_BY: currentUserId,
          });
        } else if (prevAsset) {
          const trackedFields: Array<keyof AssetRecord> = [
            'ASSET_CODE',
            'ASSET_NAME',
            'CATEGORY_ID',
            'SUBCATEGORY_ID',
            'TRACKING_METHOD',
            'QUANTITY',
            'ACQUISITION_PRICE',
            'LOCATION_ID',
            'DEPARTMENT_ID',
            'EMPLOYEE_ID',
            'ASSET_CONDITION',
            'ASSET_STATUS',
            'IS_ACTIVE',
          ];
          trackedFields.forEach((field) => {
            if (prevAsset[field] !== finalAsset[field]) {
              newGeneralHistory.push({
                HISTORY_ID: generateId('HIS'),
                ASSET_ID: finalAsset.ASSET_ID,
                ACTION_TYPE: 'UPDATE',
                FIELD_NAME: field,
                OLD_VALUE: prevAsset[field] || '',
                NEW_VALUE: finalAsset[field] || '',
                CHANGE_REASON: changeReason,
                CHANGED_AT: ts,
                CHANGED_BY: currentUserId,
              });
            }
          });
          if (newGeneralHistory.length === 0) {
            newGeneralHistory.push({
              HISTORY_ID: generateId('HIS'),
              ASSET_ID: finalAsset.ASSET_ID,
              ACTION_TYPE: 'UPDATE_SPEC',
              FIELD_NAME: specSheetName,
              OLD_VALUE: '',
              NEW_VALUE: 'Pembaruan spesifikasi teknis',
              CHANGE_REASON: changeReason,
              CHANGED_AT: ts,
              CHANGED_BY: currentUserId,
            });
          }

          if (prevAsset.LOCATION_ID !== finalAsset.LOCATION_ID) {
            nextLocHistory.push({
              LOCATION_HISTORY_ID: generateId('LH'),
              ASSET_ID: finalAsset.ASSET_ID,
              FROM_LOCATION_ID: prevAsset.LOCATION_ID,
              TO_LOCATION_ID: finalAsset.LOCATION_ID,
              EFFECTIVE_DATE: today,
              END_DATE: '',
              CHANGE_REASON: changeReason,
              NOTES: 'Dicatat otomatis melalui form edit aset',
              CREATED_AT: ts,
              CREATED_BY: currentUserId,
            });
          }

          if (
            prevAsset.EMPLOYEE_ID !== finalAsset.EMPLOYEE_ID ||
            prevAsset.DEPARTMENT_ID !== finalAsset.DEPARTMENT_ID
          ) {
            nextAssignHistory.push({
              ASSIGNMENT_HISTORY_ID: generateId('AH'),
              ASSET_ID: finalAsset.ASSET_ID,
              FROM_EMPLOYEE_ID: prevAsset.EMPLOYEE_ID,
              TO_EMPLOYEE_ID: finalAsset.EMPLOYEE_ID,
              FROM_DEPARTMENT_ID: prevAsset.DEPARTMENT_ID,
              TO_DEPARTMENT_ID: finalAsset.DEPARTMENT_ID,
              EFFECTIVE_DATE: today,
              END_DATE: '',
              CHANGE_REASON: changeReason,
              NOTES: 'Dicatat otomatis melalui form edit aset',
              CREATED_AT: ts,
              CREATED_BY: currentUserId,
            });
          }

          if (prevAsset.ASSET_STATUS !== finalAsset.ASSET_STATUS) {
            nextStatusHistory.push({
              STATUS_HISTORY_ID: generateId('SH'),
              ASSET_ID: finalAsset.ASSET_ID,
              OLD_STATUS: prevAsset.ASSET_STATUS,
              NEW_STATUS: finalAsset.ASSET_STATUS,
              EFFECTIVE_DATE: today,
              CHANGE_REASON: changeReason,
              NOTES: 'Dicatat otomatis melalui form edit aset',
              CREATED_AT: ts,
              CREATED_BY: currentUserId,
            });
          }
        }

        const baseHistory = isEdit
          ? db.ASSET_HISTORY.map((h) =>
              h.ASSET_ID === finalAsset.ASSET_ID && h.ACTION_TYPE === 'CREATE'
                ? { ...h, NEW_VALUE: `${finalAsset.ASSET_CODE} (${finalAsset.ASSET_NAME})` }
                : h
            )
          : db.ASSET_HISTORY;

        const nextDb: DatabaseState = {
          ...db,
          ASSETS: nextAssets,
          ASSET_HISTORY: [...baseHistory, ...newGeneralHistory],
          ASSET_LOCATION_HISTORY: nextLocHistory,
          ASSET_ASSIGNMENT_HISTORY: nextAssignHistory,
          ASSET_STATUS_HISTORY: nextStatusHistory,
          specs: nextSpecs,
        };

        await commitSheetsUpdate(
          nextDb,
          affectedSheets,
          isEdit
            ? `Aset ${finalAsset.ASSET_CODE} berhasil diperbarui di Google Sheets.`
            : `Aset baru ${finalAsset.ASSET_CODE} berhasil disimpan ke Google Sheets.`
        );
        setShowAssetForm(false);
        setEditingAsset(null);
        setSelectedAssetId(finalAsset.ASSET_ID);
      },
    });
  };

  // 1b. Transaction: Add Quantity to Existing Bulk Asset
  const handleAddAssetQuantity = (payload: AddAssetQuantityPayload) => {
    const currentQty = parseNumericValue(payload.asset.QUANTITY);
    const nextQty = currentQty + payload.addQuantity;
    const reasonText = payload.referenceNo
      ? `[${payload.referenceNo}] ${payload.reason}`
      : payload.reason;

    setConfirmConfig({
      title: `Tambah Kuantitas Aset ${payload.asset.ASSET_CODE}?`,
      description:
        'Jumlah unit aset Bulk akan ditambah pada sheet ASSETS dan dicatat ke log transaksi ASSET_HISTORY di Google Sheets.',
      affectedSheets: ['ASSETS', 'ASSET_HISTORY'],
      details: [
        `Aset: ${payload.asset.ASSET_CODE} — ${payload.asset.ASSET_NAME}`,
        `Perubahan Kuantitas: ${currentQty} → ${nextQty} ${payload.asset.UNIT || 'Unit'} (+${payload.addQuantity})`,
        `Tanggal Efektif: ${payload.effectiveDate}`,
        `Alasan: ${reasonText}`,
      ],
      confirmLabel: 'Konfirmasi Tambah Kuantitas',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const nextAssets = db.ASSETS.map((a) =>
          a.ASSET_ID === payload.asset.ASSET_ID
            ? {
                ...a,
                QUANTITY: String(nextQty),
                UPDATED_AT: ts,
                UPDATED_BY: currentUserId,
              }
            : a
        );
        const hist: AssetHistoryRecord = {
          HISTORY_ID: generateId('HIS'),
          ASSET_ID: payload.asset.ASSET_ID,
          ACTION_TYPE: 'ADD_QUANTITY',
          FIELD_NAME: 'QUANTITY',
          OLD_VALUE: String(currentQty),
          NEW_VALUE: String(nextQty),
          CHANGE_REASON: payload.notes ? `${reasonText} (${payload.notes})` : reasonText,
          CHANGED_AT: ts,
          CHANGED_BY: currentUserId,
        };
        const nextDb: DatabaseState = {
          ...db,
          ASSETS: nextAssets,
          ASSET_HISTORY: [...db.ASSET_HISTORY, hist],
        };
        await commitSheetsUpdate(
          nextDb,
          ['ASSETS', 'ASSET_HISTORY'],
          `Penambahan +${payload.addQuantity} ${payload.asset.UNIT || 'Unit'} pada ${payload.asset.ASSET_CODE} berhasil disimpan.`
        );
      },
    });
  };

  // 1b-edit. Edit an existing Bulk quantity addition transaction
  const handleUpdateAdditionHistory = (payload: UpdateAdditionHistoryPayload) => {
    const targetAsset = db.ASSETS.find((a) => a.ASSET_ID === payload.history.ASSET_ID);
    const oldStart = parseNumericValue(payload.history.OLD_VALUE);
    const oldEnd = parseNumericValue(payload.history.NEW_VALUE);
    const prevAdded = Math.max(0, oldEnd - oldStart);
    const delta = payload.newAddQuantity - prevAdded;
    const currentAssetQty = targetAsset ? parseNumericValue(targetAsset.QUANTITY) : oldEnd;
    const updatedAssetQty = Math.max(1, currentAssetQty + delta);
    const updatedHistoryNewValue = oldStart + payload.newAddQuantity;

    setConfirmConfig({
      title: `Simpan Perubahan Penambahan Kuantitas${targetAsset ? ` ${targetAsset.ASSET_CODE}` : ''}?`,
      description:
        'Perubahan jumlah penambahan kuantitas dan alasan akan diperbarui pada sheet ASSETS dan ASSET_HISTORY di Google Sheets.',
      affectedSheets: ['ASSETS', 'ASSET_HISTORY'],
      details: [
        `Aset: ${targetAsset ? `${targetAsset.ASSET_CODE} — ${targetAsset.ASSET_NAME}` : payload.history.ASSET_ID}`,
        `Jumlah Penambahan: +${prevAdded} → +${payload.newAddQuantity} ${targetAsset?.UNIT || 'Unit'}`,
        `Total Kuantitas Aset: ${currentAssetQty} → ${updatedAssetQty} ${targetAsset?.UNIT || 'Unit'}`,
        `Alasan: ${payload.reason}`,
      ],
      confirmLabel: 'Simpan Perubahan',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const nextAssets = targetAsset
          ? db.ASSETS.map((a) =>
              a.ASSET_ID === targetAsset.ASSET_ID
                ? {
                    ...a,
                    QUANTITY: String(updatedAssetQty),
                    UPDATED_AT: ts,
                    UPDATED_BY: currentUserId,
                  }
                : a
            )
          : db.ASSETS;
        const nextHistory = db.ASSET_HISTORY.map((h) =>
          h.HISTORY_ID === payload.history.HISTORY_ID
            ? {
                ...h,
                NEW_VALUE: String(updatedHistoryNewValue),
                CHANGE_REASON: payload.reason,
              }
            : h
        );
        const nextDb: DatabaseState = {
          ...db,
          ASSETS: nextAssets,
          ASSET_HISTORY: nextHistory,
        };
        await commitSheetsUpdate(
          nextDb,
          ['ASSETS', 'ASSET_HISTORY'],
          `Perubahan transaksi penambahan kuantitas ${payload.history.HISTORY_ID} berhasil disimpan.`
        );
      },
    });
  };

  // 1c. Transaction: Reduce Quantity or Dispose / Deactivate Asset
  const handleReduceAsset = (payload: ReduceAssetPayload) => {
    const currentQty = parseNumericValue(payload.asset.QUANTITY || '1') || 1;
    const isFullDisposal = payload.mode === 'FULL_DISPOSAL' || payload.reduceQuantity >= currentQty;
    const nextQty = isFullDisposal ? 0 : Math.max(0, currentQty - payload.reduceQuantity);
    const reasonText = payload.referenceNo
      ? `[${payload.referenceNo}] ${payload.reason}`
      : payload.reason;

    const affectedSheets = isFullDisposal
      ? ['ASSETS', 'ASSET_STATUS_HISTORY', 'ASSET_HISTORY']
      : ['ASSETS', 'ASSET_HISTORY'];

    setConfirmConfig({
      title: isFullDisposal
        ? `Hapus / Nonaktifkan Aset ${payload.asset.ASSET_CODE}?`
        : `Kurangi Kuantitas Aset ${payload.asset.ASSET_CODE}?`,
      description: isFullDisposal
        ? 'Aset akan ditandai tidak aktif (IS_ACTIVE = False) dengan status akhir baru dan dicatat permanen pada riwayat audit Google Sheets.'
        : 'Kuantitas aset Bulk akan dikurangi pada sheet ASSETS dan direkam ke ASSET_HISTORY.',
      affectedSheets,
      details: [
        `Aset: ${payload.asset.ASSET_CODE} — ${payload.asset.ASSET_NAME}`,
        isFullDisposal
          ? `Status Akhir: ${payload.newStatus} (IS_ACTIVE = False, Kondisi: ${payload.newCondition})`
          : `Pengurangan Stok: ${currentQty} → ${nextQty} ${payload.asset.UNIT || 'Unit'} (-${payload.reduceQuantity})`,
        `Tanggal Efektif: ${payload.effectiveDate}`,
        `Alasan: ${reasonText}`,
      ],
      isDestructive: true,
      confirmLabel: isFullDisposal ? 'Konfirmasi Penghapusan Aset' : 'Konfirmasi Pengurangan Stok',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const nextAssets = db.ASSETS.map((a) =>
          a.ASSET_ID === payload.asset.ASSET_ID
            ? {
                ...a,
                QUANTITY: isFullDisposal ? a.QUANTITY : String(nextQty),
                ASSET_STATUS: isFullDisposal ? payload.newStatus : a.ASSET_STATUS,
                ASSET_CONDITION: isFullDisposal ? payload.newCondition : a.ASSET_CONDITION,
                IS_ACTIVE: isFullDisposal ? 'False' : a.IS_ACTIVE,
                UPDATED_AT: ts,
                UPDATED_BY: currentUserId,
              }
            : a
        );

        const histEntry: AssetHistoryRecord = {
          HISTORY_ID: generateId('HIS'),
          ASSET_ID: payload.asset.ASSET_ID,
          ACTION_TYPE: isFullDisposal ? 'DISPOSAL' : 'REDUCE_QUANTITY',
          FIELD_NAME: isFullDisposal ? 'ASSET_STATUS' : 'QUANTITY',
          OLD_VALUE: isFullDisposal ? payload.asset.ASSET_STATUS : String(currentQty),
          NEW_VALUE: isFullDisposal ? `${payload.newStatus} (Nonaktif)` : String(nextQty),
          CHANGE_REASON: payload.notes ? `${reasonText} (${payload.notes})` : reasonText,
          CHANGED_AT: ts,
          CHANGED_BY: currentUserId,
        };

        const nextStatusHistory = isFullDisposal
          ? [
              ...db.ASSET_STATUS_HISTORY,
              {
                STATUS_HISTORY_ID: generateId('SH'),
                ASSET_ID: payload.asset.ASSET_ID,
                OLD_STATUS: payload.asset.ASSET_STATUS,
                NEW_STATUS: payload.newStatus,
                EFFECTIVE_DATE: payload.effectiveDate || todayJakartaDate(),
                CHANGE_REASON: reasonText,
                NOTES: payload.notes || `Pengurangan / penghapusan aset (${payload.newCondition})`,
                CREATED_AT: ts,
                CREATED_BY: currentUserId,
              },
            ]
          : db.ASSET_STATUS_HISTORY;

        const nextDb: DatabaseState = {
          ...db,
          ASSETS: nextAssets,
          ASSET_STATUS_HISTORY: nextStatusHistory,
          ASSET_HISTORY: [...db.ASSET_HISTORY, histEntry],
        };

        await commitSheetsUpdate(
          nextDb,
          affectedSheets,
          isFullDisposal
            ? `Aset ${payload.asset.ASSET_CODE} berhasil dihapuskan (${payload.newStatus}).`
            : `Kuantitas ${payload.asset.ASSET_CODE} berhasil dikurangi menjadi ${nextQty} ${payload.asset.UNIT || 'Unit'}.`
        );
      },
    });
  };

  // 1d. Transaction: Transfer 1 or Multiple Assets to a Different Location
  const handleTransferAssetsLocation = (payload: TransferAssetsLocationPayload) => {
    const toLocName =
      db.ASSET_LOCATIONS.find((l) => l.LOCATION_ID === payload.toLocationId)?.LOCATION_NAME ||
      payload.toLocationId;
    const reasonText = payload.referenceNo
      ? `[${payload.referenceNo}] ${payload.reason}`
      : payload.reason;

    const hasAssignmentChange = Boolean(
      payload.updateAssignment && (payload.toDepartmentId || payload.toEmployeeId)
    );
    const affectedSheets = hasAssignmentChange
      ? ['ASSETS', 'ASSET_LOCATION_HISTORY', 'ASSET_ASSIGNMENT_HISTORY', 'ASSET_HISTORY']
      : ['ASSETS', 'ASSET_LOCATION_HISTORY', 'ASSET_HISTORY'];

    setConfirmConfig({
      title: `Pindahkan ${payload.assets.length} Aset ke ${toLocName}?`,
      description:
        'Lokasi aktif aset yang dipilih akan diperbarui pada sheet ASSETS dan setiap perpindahan direkam ke ASSET_LOCATION_HISTORY serta ASSET_HISTORY di Google Sheets.',
      affectedSheets,
      details: [
        `Jumlah Aset Dipindahkan: ${payload.assets.length} aset (${payload.assets
          .slice(0, 3)
          .map((a) => a.ASSET_CODE)
          .join(', ')}${payload.assets.length > 3 ? ', ...' : ''})`,
        `Lokasi Tujuan: ${toLocName}`,
        `Tanggal Efektif: ${payload.effectiveDate}`,
        `Alasan: ${reasonText}`,
      ],
      confirmLabel: 'Konfirmasi Perpindahan Lokasi',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const effDate = payload.effectiveDate || todayJakartaDate();
        const targetIds = new Set(payload.assets.map((a) => a.ASSET_ID));

        const nextAssets = db.ASSETS.map((a) => {
          if (!targetIds.has(a.ASSET_ID)) return a;
          return {
            ...a,
            LOCATION_ID: payload.toLocationId,
            DEPARTMENT_ID:
              payload.updateAssignment && payload.toDepartmentId
                ? payload.toDepartmentId
                : a.DEPARTMENT_ID,
            EMPLOYEE_ID:
              payload.updateAssignment && payload.toEmployeeId
                ? payload.toEmployeeId
                : a.EMPLOYEE_ID,
            UPDATED_AT: ts,
            UPDATED_BY: currentUserId,
          };
        });

        const newLocHistories: AssetLocationHistoryRecord[] = [];
        const newAssignHistories: AssetAssignmentHistoryRecord[] = [];
        const newGenHistories: AssetHistoryRecord[] = [];

        payload.assets.forEach((asset) => {
          newLocHistories.push({
            LOCATION_HISTORY_ID: generateId('LH'),
            ASSET_ID: asset.ASSET_ID,
            FROM_LOCATION_ID: asset.LOCATION_ID,
            TO_LOCATION_ID: payload.toLocationId,
            EFFECTIVE_DATE: effDate,
            END_DATE: '',
            CHANGE_REASON: reasonText,
            NOTES: payload.notes,
            CREATED_AT: ts,
            CREATED_BY: currentUserId,
          });

          newGenHistories.push({
            HISTORY_ID: generateId('HIS'),
            ASSET_ID: asset.ASSET_ID,
            ACTION_TYPE: 'TRANSFER_LOCATION',
            FIELD_NAME: 'LOCATION_ID',
            OLD_VALUE: asset.LOCATION_ID,
            NEW_VALUE: payload.toLocationId,
            CHANGE_REASON: reasonText,
            CHANGED_AT: ts,
            CHANGED_BY: currentUserId,
          });

          if (hasAssignmentChange) {
            const nextDept = payload.toDepartmentId || asset.DEPARTMENT_ID;
            const nextEmp = payload.toEmployeeId || asset.EMPLOYEE_ID;
            if (nextDept !== asset.DEPARTMENT_ID || nextEmp !== asset.EMPLOYEE_ID) {
              newAssignHistories.push({
                ASSIGNMENT_HISTORY_ID: generateId('AH'),
                ASSET_ID: asset.ASSET_ID,
                FROM_EMPLOYEE_ID: asset.EMPLOYEE_ID,
                TO_EMPLOYEE_ID: nextEmp,
                FROM_DEPARTMENT_ID: asset.DEPARTMENT_ID,
                TO_DEPARTMENT_ID: nextDept,
                EFFECTIVE_DATE: effDate,
                END_DATE: '',
                CHANGE_REASON: reasonText,
                NOTES: payload.notes || 'Serah terima bersamaan transaksi perpindahan lokasi',
                CREATED_AT: ts,
                CREATED_BY: currentUserId,
              });
            }
          }
        });

        const nextDb: DatabaseState = {
          ...db,
          ASSETS: nextAssets,
          ASSET_LOCATION_HISTORY: [...db.ASSET_LOCATION_HISTORY, ...newLocHistories],
          ASSET_ASSIGNMENT_HISTORY: [...db.ASSET_ASSIGNMENT_HISTORY, ...newAssignHistories],
          ASSET_HISTORY: [...db.ASSET_HISTORY, ...newGenHistories],
        };

        await commitSheetsUpdate(
          nextDb,
          affectedSheets,
          `${payload.assets.length} aset berhasil dipindahkan ke ${toLocName}.`
        );
      },
    });
  };

  // 1e. Delete transaction history record (Penambahan / Pengurangan Aset)
  const handleDeleteAssetHistoryEntry = (record: AssetHistoryRecord) => {
    const asset = db.ASSETS.find((a) => a.ASSET_ID === record.ASSET_ID);
    const assetLabel = asset ? `${asset.ASSET_CODE} — ${asset.ASSET_NAME}` : record.ASSET_ID;
    const isDisposal = record.ACTION_TYPE === 'DISPOSAL';
    const affectedSheets = isDisposal ? ['ASSET_HISTORY', 'ASSET_STATUS_HISTORY'] : ['ASSET_HISTORY'];

    setConfirmConfig({
      title: 'Hapus Riwayat Transaksi Aset?',
      description:
        'Baris riwayat transaksi ini akan dihapus dari daftar transaksi dan disinkronkan ke Google Sheets.',
      affectedSheets,
      details: [
        `ID Riwayat: ${record.HISTORY_ID}`,
        `Aset: ${assetLabel}`,
        `Jenis: ${record.ACTION_TYPE} (${record.NEW_VALUE || '-'})`,
        `Alasan: ${record.CHANGE_REASON || '-'}`,
      ],
      isDestructive: true,
      confirmLabel: 'Hapus Riwayat Transaksi',
      onConfirm: async () => {
        const nextHistory = db.ASSET_HISTORY.filter((h) => h.HISTORY_ID !== record.HISTORY_ID);
        const nextStatusHistory = isDisposal
          ? db.ASSET_STATUS_HISTORY.filter(
              (s) => !(s.ASSET_ID === record.ASSET_ID && s.CREATED_AT === record.CHANGED_AT)
            )
          : db.ASSET_STATUS_HISTORY;
        const nextDb: DatabaseState = {
          ...db,
          ASSET_HISTORY: nextHistory,
          ASSET_STATUS_HISTORY: nextStatusHistory,
        };
        await commitSheetsUpdate(
          nextDb,
          affectedSheets,
          `Riwayat transaksi ${record.HISTORY_ID} berhasil dihapus.`
        );
      },
    });
  };

  // 1f. Delete location transfer history record (Perpindahan Lokasi)
  const handleDeleteLocationTransferEntry = (record: AssetLocationHistoryRecord) => {
    const asset = db.ASSETS.find((a) => a.ASSET_ID === record.ASSET_ID);
    const assetLabel = asset ? `${asset.ASSET_CODE} — ${asset.ASSET_NAME}` : record.ASSET_ID;
    const affectedSheets = ['ASSET_LOCATION_HISTORY', 'ASSET_HISTORY'];

    setConfirmConfig({
      title: 'Hapus Riwayat Perpindahan Lokasi?',
      description:
        'Baris riwayat perpindahan lokasi ini akan dihapus dari daftar transaksi dan disinkronkan ke Google Sheets.',
      affectedSheets,
      details: [
        `ID Mutasi: ${record.LOCATION_HISTORY_ID}`,
        `Aset: ${assetLabel}`,
        `Tanggal Efektif: ${record.EFFECTIVE_DATE || '-'}`,
        `Alasan: ${record.CHANGE_REASON || '-'}`,
      ],
      isDestructive: true,
      confirmLabel: 'Hapus Riwayat Perpindahan',
      onConfirm: async () => {
        const nextLocHistory = db.ASSET_LOCATION_HISTORY.filter(
          (h) => h.LOCATION_HISTORY_ID !== record.LOCATION_HISTORY_ID
        );
        const nextGeneralHistory = db.ASSET_HISTORY.filter(
          (h) =>
            !(
              h.ASSET_ID === record.ASSET_ID &&
              h.ACTION_TYPE === 'TRANSFER_LOCATION' &&
              h.CHANGED_AT === record.CREATED_AT
            )
        );
        const nextDb: DatabaseState = {
          ...db,
          ASSET_LOCATION_HISTORY: nextLocHistory,
          ASSET_HISTORY: nextGeneralHistory,
        };
        await commitSheetsUpdate(
          nextDb,
          affectedSheets,
          `Riwayat perpindahan lokasi ${record.LOCATION_HISTORY_ID} berhasil dihapus.`
        );
      },
    });
  };

  // 1g. Permanently delete a temporary / unwanted asset and its linked records
  const handleDeleteAsset = (asset: AssetRecord) => {
    const specSheetName =
      db.ASSET_CATEGORIES.find((c) => c.CATEGORY_ID === asset.CATEGORY_ID)?.SPEC_SHEET_NAME || '';
    const affectedSheets = ['ASSETS'];
    if (specSheetName && db.specs[specSheetName]?.some((r) => r.ASSET_ID === asset.ASSET_ID)) {
      affectedSheets.push(specSheetName);
    }
    if (db.ASSET_DOCUMENTS.some((d) => d.ASSET_ID === asset.ASSET_ID)) {
      affectedSheets.push('ASSET_DOCUMENTS');
    }
    if (db.ASSET_PHOTOS.some((p) => p.ASSET_ID === asset.ASSET_ID)) {
      affectedSheets.push('ASSET_PHOTOS');
    }
    if (
      db.ASSET_RELATIONS.some(
        (r) => r.PARENT_ASSET_ID === asset.ASSET_ID || r.CHILD_ASSET_ID === asset.ASSET_ID
      )
    ) {
      affectedSheets.push('ASSET_RELATIONS');
    }
    if (db.ASSET_HISTORY.some((h) => h.ASSET_ID === asset.ASSET_ID)) {
      affectedSheets.push('ASSET_HISTORY');
    }
    if (db.ASSET_LOCATION_HISTORY.some((h) => h.ASSET_ID === asset.ASSET_ID)) {
      affectedSheets.push('ASSET_LOCATION_HISTORY');
    }
    if (db.ASSET_ASSIGNMENT_HISTORY.some((h) => h.ASSET_ID === asset.ASSET_ID)) {
      affectedSheets.push('ASSET_ASSIGNMENT_HISTORY');
    }
    if (db.ASSET_STATUS_HISTORY.some((h) => h.ASSET_ID === asset.ASSET_ID)) {
      affectedSheets.push('ASSET_STATUS_HISTORY');
    }

    setConfirmConfig({
      title: `Hapus Data Aset ${asset.ASSET_CODE}?`,
      description:
        'Aset ini beserta data spesifikasi, dokumen, dan riwayat terkaitnya akan dihapus permanen dari aplikasi dan Google Sheets.',
      affectedSheets,
      details: [
        `Kode Aset: ${asset.ASSET_CODE}`,
        `Nama Aset: ${asset.ASSET_NAME}`,
        `Kuantitas: ${asset.QUANTITY || '1'} ${asset.UNIT || 'Unit'}`,
      ],
      isDestructive: true,
      confirmLabel: 'Hapus Aset Permanen',
      onConfirm: async () => {
        const nextSpecs = { ...db.specs };
        if (specSheetName && nextSpecs[specSheetName]) {
          nextSpecs[specSheetName] = nextSpecs[specSheetName].filter(
            (r) => r.ASSET_ID !== asset.ASSET_ID
          );
        }
        const nextDb: DatabaseState = {
          ...db,
          ASSETS: db.ASSETS.filter((a) => a.ASSET_ID !== asset.ASSET_ID),
          ASSET_DOCUMENTS: db.ASSET_DOCUMENTS.filter((d) => d.ASSET_ID !== asset.ASSET_ID),
          ASSET_PHOTOS: db.ASSET_PHOTOS.filter((p) => p.ASSET_ID !== asset.ASSET_ID),
          ASSET_RELATIONS: db.ASSET_RELATIONS.filter(
            (r) => r.PARENT_ASSET_ID !== asset.ASSET_ID && r.CHILD_ASSET_ID !== asset.ASSET_ID
          ),
          ASSET_HISTORY: db.ASSET_HISTORY.filter((h) => h.ASSET_ID !== asset.ASSET_ID),
          ASSET_LOCATION_HISTORY: db.ASSET_LOCATION_HISTORY.filter(
            (h) => h.ASSET_ID !== asset.ASSET_ID
          ),
          ASSET_ASSIGNMENT_HISTORY: db.ASSET_ASSIGNMENT_HISTORY.filter(
            (h) => h.ASSET_ID !== asset.ASSET_ID
          ),
          ASSET_STATUS_HISTORY: db.ASSET_STATUS_HISTORY.filter(
            (h) => h.ASSET_ID !== asset.ASSET_ID
          ),
          specs: nextSpecs,
        };
        if (selectedAssetId === asset.ASSET_ID) {
          setSelectedAssetId(null);
        }
        await commitSheetsUpdate(
          nextDb,
          affectedSheets,
          `Data aset ${asset.ASSET_CODE} berhasil dihapus.`
        );
      },
    });
  };

  // 2. Quick Mutate Location
  const handleQuickMutateLocation = (
    asset: AssetRecord,
    toLocationId: string,
    reason: string,
    notes: string
  ) => {
    const fromLocName =
      db.ASSET_LOCATIONS.find((l) => l.LOCATION_ID === asset.LOCATION_ID)?.LOCATION_NAME ||
      asset.LOCATION_ID ||
      'Belum ditentukan';
    const toLocName =
      db.ASSET_LOCATIONS.find((l) => l.LOCATION_ID === toLocationId)?.LOCATION_NAME || toLocationId;

    setConfirmConfig({
      title: `Mutasi Lokasi Aset ${asset.ASSET_CODE}?`,
      description:
        'Lokasi aktif aset akan diperbarui dan riwayat perpindahan lokasi akan direkam ke Google Sheets.',
      affectedSheets: ['ASSETS', 'ASSET_LOCATION_HISTORY', 'ASSET_HISTORY'],
      details: [
        `Dari Lokasi: ${fromLocName}`,
        `Ke Lokasi: ${toLocName}`,
        `Alasan: ${reason}`,
      ],
      confirmLabel: 'Konfirmasi Mutasi Lokasi',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const today = todayJakartaDate();

        const nextAssets = db.ASSETS.map((a) =>
          a.ASSET_ID === asset.ASSET_ID
            ? { ...a, LOCATION_ID: toLocationId, UPDATED_AT: ts, UPDATED_BY: currentUserId }
            : a
        );
        const locHist: AssetLocationHistoryRecord = {
          LOCATION_HISTORY_ID: generateId('LH'),
          ASSET_ID: asset.ASSET_ID,
          FROM_LOCATION_ID: asset.LOCATION_ID,
          TO_LOCATION_ID: toLocationId,
          EFFECTIVE_DATE: today,
          END_DATE: '',
          CHANGE_REASON: reason,
          NOTES: notes,
          CREATED_AT: ts,
          CREATED_BY: currentUserId,
        };
        const genHist: AssetHistoryRecord = {
          HISTORY_ID: generateId('HIS'),
          ASSET_ID: asset.ASSET_ID,
          ACTION_TYPE: 'MUTATE_LOCATION',
          FIELD_NAME: 'LOCATION_ID',
          OLD_VALUE: asset.LOCATION_ID,
          NEW_VALUE: toLocationId,
          CHANGE_REASON: reason,
          CHANGED_AT: ts,
          CHANGED_BY: currentUserId,
        };

        const nextDb: DatabaseState = {
          ...db,
          ASSETS: nextAssets,
          ASSET_LOCATION_HISTORY: [...db.ASSET_LOCATION_HISTORY, locHist],
          ASSET_HISTORY: [...db.ASSET_HISTORY, genHist],
        };

        await commitSheetsUpdate(
          nextDb,
          ['ASSETS', 'ASSET_LOCATION_HISTORY', 'ASSET_HISTORY'],
          `Mutasi lokasi ${asset.ASSET_CODE} berhasil disimpan.`
        );
      },
    });
  };

  // 3. Quick Mutate Assignment (Handover Employee / Department)
  const handleQuickMutateAssignment = (
    asset: AssetRecord,
    toEmployeeId: string,
    toDepartmentId: string,
    reason: string,
    notes: string
  ) => {
    const toEmpName =
      db.EMPLOYEES.find((e) => e.EMPLOYEE_ID === toEmployeeId)?.EMPLOYEE_NAME || 'Belum ditugaskan';
    const toDeptName =
      db.DEPARTMENTS.find((d) => d.DEPARTMENT_ID === toDepartmentId)?.DEPARTMENT_NAME ||
      toDepartmentId;

    setConfirmConfig({
      title: `Serah Terima PIC Aset ${asset.ASSET_CODE}?`,
      description:
        'Penanggung jawab & departemen aset akan diperbarui dan riwayat serah terima akan dicatat di Google Sheets.',
      affectedSheets: ['ASSETS', 'ASSET_ASSIGNMENT_HISTORY', 'ASSET_HISTORY'],
      details: [
        `PIC Baru: ${toEmpName}`,
        `Departemen Baru: ${toDeptName}`,
        `Alasan: ${reason}`,
      ],
      confirmLabel: 'Konfirmasi Serah Terima',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const today = todayJakartaDate();

        const nextAssets = db.ASSETS.map((a) =>
          a.ASSET_ID === asset.ASSET_ID
            ? {
                ...a,
                EMPLOYEE_ID: toEmployeeId,
                DEPARTMENT_ID: toDepartmentId,
                UPDATED_AT: ts,
                UPDATED_BY: currentUserId,
              }
            : a
        );
        const assignHist: AssetAssignmentHistoryRecord = {
          ASSIGNMENT_HISTORY_ID: generateId('AH'),
          ASSET_ID: asset.ASSET_ID,
          FROM_EMPLOYEE_ID: asset.EMPLOYEE_ID,
          TO_EMPLOYEE_ID: toEmployeeId,
          FROM_DEPARTMENT_ID: asset.DEPARTMENT_ID,
          TO_DEPARTMENT_ID: toDepartmentId,
          EFFECTIVE_DATE: today,
          END_DATE: '',
          CHANGE_REASON: reason,
          NOTES: notes,
          CREATED_AT: ts,
          CREATED_BY: currentUserId,
        };
        const genHist: AssetHistoryRecord = {
          HISTORY_ID: generateId('HIS'),
          ASSET_ID: asset.ASSET_ID,
          ACTION_TYPE: 'HANDOVER',
          FIELD_NAME: 'EMPLOYEE_ID/DEPARTMENT_ID',
          OLD_VALUE: `${asset.EMPLOYEE_ID || '-'} / ${asset.DEPARTMENT_ID || '-'}`,
          NEW_VALUE: `${toEmployeeId || '-'} / ${toDepartmentId || '-'}`,
          CHANGE_REASON: reason,
          CHANGED_AT: ts,
          CHANGED_BY: currentUserId,
        };

        const nextDb: DatabaseState = {
          ...db,
          ASSETS: nextAssets,
          ASSET_ASSIGNMENT_HISTORY: [...db.ASSET_ASSIGNMENT_HISTORY, assignHist],
          ASSET_HISTORY: [...db.ASSET_HISTORY, genHist],
        };

        await commitSheetsUpdate(
          nextDb,
          ['ASSETS', 'ASSET_ASSIGNMENT_HISTORY', 'ASSET_HISTORY'],
          `Serah terima PIC ${asset.ASSET_CODE} berhasil disimpan.`
        );
      },
    });
  };

  // 4. Quick Mutate Status
  const handleQuickMutateStatus = (
    asset: AssetRecord,
    newStatus: string,
    reason: string,
    notes: string
  ) => {
    setConfirmConfig({
      title: `Ubah Status Aset ${asset.ASSET_CODE}?`,
      description:
        'Status operasional aset akan diperbarui dan dicatat pada log status di Google Sheets.',
      affectedSheets: ['ASSETS', 'ASSET_STATUS_HISTORY', 'ASSET_HISTORY'],
      details: [
        `Status Lama: ${asset.ASSET_STATUS}`,
        `Status Baru: ${newStatus}`,
        `Alasan: ${reason}`,
      ],
      isDestructive: newStatus === 'DIHAPUSBUKUKAN' || newStatus === 'NONAKTIF',
      confirmLabel: 'Konfirmasi Perubahan Status',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const today = todayJakartaDate();

        const nextAssets = db.ASSETS.map((a) =>
          a.ASSET_ID === asset.ASSET_ID
            ? { ...a, ASSET_STATUS: newStatus, UPDATED_AT: ts, UPDATED_BY: currentUserId }
            : a
        );
        const statusHist: AssetStatusHistoryRecord = {
          STATUS_HISTORY_ID: generateId('SH'),
          ASSET_ID: asset.ASSET_ID,
          OLD_STATUS: asset.ASSET_STATUS,
          NEW_STATUS: newStatus,
          EFFECTIVE_DATE: today,
          CHANGE_REASON: reason,
          NOTES: notes,
          CREATED_AT: ts,
          CREATED_BY: currentUserId,
        };
        const genHist: AssetHistoryRecord = {
          HISTORY_ID: generateId('HIS'),
          ASSET_ID: asset.ASSET_ID,
          ACTION_TYPE: 'CHANGE_STATUS',
          FIELD_NAME: 'ASSET_STATUS',
          OLD_VALUE: asset.ASSET_STATUS,
          NEW_VALUE: newStatus,
          CHANGE_REASON: reason,
          CHANGED_AT: ts,
          CHANGED_BY: currentUserId,
        };

        const nextDb: DatabaseState = {
          ...db,
          ASSETS: nextAssets,
          ASSET_STATUS_HISTORY: [...db.ASSET_STATUS_HISTORY, statusHist],
          ASSET_HISTORY: [...db.ASSET_HISTORY, genHist],
        };

        await commitSheetsUpdate(
          nextDb,
          ['ASSETS', 'ASSET_STATUS_HISTORY', 'ASSET_HISTORY'],
          `Status aset ${asset.ASSET_CODE} diubah menjadi ${newStatus}.`
        );
      },
    });
  };

  // 5. Relations (ASSET_RELATIONS)
  const handleAddRelation = (
    rel: Omit<AssetRelationRecord, 'CREATED_AT' | 'CREATED_BY' | 'UPDATED_AT' | 'UPDATED_BY'>
  ) => {
    if (rel.PARENT_ASSET_ID === rel.CHILD_ASSET_ID) {
      addToast('error', 'PARENT_ASSET_ID tidak boleh sama dengan CHILD_ASSET_ID.');
      return;
    }
    setConfirmConfig({
      title: 'Simpan Relasi Aset?',
      description: 'Hubungan induk-anak antar aset akan ditambahkan ke sheet ASSET_RELATIONS.',
      affectedSheets: ['ASSET_RELATIONS'],
      details: [
        `Induk: ${rel.PARENT_ASSET_ID}`,
        `Anak: ${rel.CHILD_ASSET_ID}`,
        `Tipe Relasi: ${rel.RELATION_TYPE} (Qty: ${rel.QUANTITY})`,
      ],
      confirmLabel: 'Simpan Relasi',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const fullRel: AssetRelationRecord = {
          ...rel,
          CREATED_AT: ts,
          CREATED_BY: currentUserId,
          UPDATED_AT: ts,
          UPDATED_BY: currentUserId,
        };
        const nextDb: DatabaseState = {
          ...db,
          ASSET_RELATIONS: [...db.ASSET_RELATIONS, fullRel],
        };
        await commitSheetsUpdate(nextDb, ['ASSET_RELATIONS'], 'Relasi aset berhasil ditambahkan.');
      },
    });
  };

  const handleRemoveRelation = (relationId: string) => {
    setConfirmConfig({
      title: 'Nonaktifkan Relasi Aset?',
      description: 'Status relasi aset akan ditandai NONAKTIF pada sheet ASSET_RELATIONS.',
      affectedSheets: ['ASSET_RELATIONS'],
      isDestructive: true,
      confirmLabel: 'Nonaktifkan Relasi',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const today = todayJakartaDate();
        const nextDb: DatabaseState = {
          ...db,
          ASSET_RELATIONS: db.ASSET_RELATIONS.map((r) =>
            r.RELATION_ID === relationId
              ? {
                  ...r,
                  RELATION_STATUS: 'NONAKTIF',
                  END_DATE: today,
                  UPDATED_AT: ts,
                  UPDATED_BY: currentUserId,
                }
              : r
          ),
        };
        await commitSheetsUpdate(nextDb, ['ASSET_RELATIONS'], 'Relasi aset dinonaktifkan.');
      },
    });
  };

  // 6. Documents (ASSET_DOCUMENTS)
  const handleAddDocument = (
    doc: Omit<AssetDocumentRecord, 'CREATED_AT' | 'CREATED_BY' | 'UPDATED_AT' | 'UPDATED_BY'>
  ) => {
    setConfirmConfig({
      title: 'Tambahkan Dokumen Aset?',
      description: 'Data legalitas atau sertifikat aset akan disimpan ke sheet ASSET_DOCUMENTS.',
      affectedSheets: ['ASSET_DOCUMENTS'],
      details: [
        `Dokumen: ${doc.DOCUMENT_TYPE} — ${doc.DOCUMENT_NAME}`,
        `Nomor: ${doc.DOCUMENT_NUMBER || '-'}`,
        `Jatuh Tempo: ${doc.EXPIRY_DATE || 'Tidak ada'}`,
      ],
      confirmLabel: 'Simpan Dokumen',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const fullDoc: AssetDocumentRecord = {
          ...doc,
          CREATED_AT: ts,
          CREATED_BY: currentUserId,
          UPDATED_AT: ts,
          UPDATED_BY: currentUserId,
        };
        const nextDb: DatabaseState = {
          ...db,
          ASSET_DOCUMENTS: [...db.ASSET_DOCUMENTS, fullDoc],
        };
        await commitSheetsUpdate(nextDb, ['ASSET_DOCUMENTS'], 'Dokumen aset berhasil ditambahkan.');
      },
    });
  };

  const handleToggleVerifyDocument = (docId: string, newStatus: string) => {
    const doc = db.ASSET_DOCUMENTS.find((d) => d.DOCUMENT_ID === docId);
    setConfirmConfig({
      title: 'Ubah Status Verifikasi Dokumen?',
      description:
        'Status verifikasi dokumen (terpisah dari status masa berlaku) akan diperbarui di Google Sheets.',
      affectedSheets: ['ASSET_DOCUMENTS'],
      details: [
        `Dokumen: ${doc?.DOCUMENT_NAME || docId}`,
        `Status Baru: ${newStatus}`,
      ],
      confirmLabel: 'Perbarui Verifikasi',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const nextDb: DatabaseState = {
          ...db,
          ASSET_DOCUMENTS: db.ASSET_DOCUMENTS.map((d) =>
            d.DOCUMENT_ID === docId
              ? {
                  ...d,
                  VERIFICATION_STATUS: newStatus,
                  UPDATED_AT: ts,
                  UPDATED_BY: currentUserId,
                }
              : d
          ),
        };
        await commitSheetsUpdate(
          nextDb,
          ['ASSET_DOCUMENTS'],
          `Status verifikasi dokumen diubah menjadi ${newStatus}.`
        );
      },
    });
  };

  const handleDeactivateDocument = (docId: string) => {
    setConfirmConfig({
      title: 'Arsipkan Dokumen Aset?',
      description: 'Dokumen akan ditandai tidak aktif (IS_ACTIVE = False) di Google Sheets.',
      affectedSheets: ['ASSET_DOCUMENTS'],
      isDestructive: true,
      confirmLabel: 'Arsipkan Dokumen',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const nextDb: DatabaseState = {
          ...db,
          ASSET_DOCUMENTS: db.ASSET_DOCUMENTS.map((d) =>
            d.DOCUMENT_ID === docId
              ? { ...d, IS_ACTIVE: 'False', UPDATED_AT: ts, UPDATED_BY: currentUserId }
              : d
          ),
        };
        await commitSheetsUpdate(nextDb, ['ASSET_DOCUMENTS'], 'Dokumen berhasil diarsipkan.');
      },
    });
  };

  // 7. Photos (ASSET_PHOTOS — strictly enforces max 1 active IS_PRIMARY per ASSET_ID)
  const handleAddPhoto = (photo: Omit<AssetPhotoRecord, 'UPLOAD_DATE' | 'UPLOADED_BY'>) => {
    setConfirmConfig({
      title: 'Tambahkan Foto Aset?',
      description: 'Referensi foto aset akan ditambahkan ke sheet ASSET_PHOTOS.',
      affectedSheets: ['ASSET_PHOTOS'],
      details: [
        `Jenis Foto: ${photo.PHOTO_TYPE}`,
        `Foto Utama: ${isTruthyString(photo.IS_PRIMARY) ? 'Ya (menggantikan foto utama sebelumnya)' : 'Tidak'}`,
      ],
      confirmLabel: 'Simpan Foto',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const makePrimary = isTruthyString(photo.IS_PRIMARY);
        const fullPhoto: AssetPhotoRecord = {
          ...photo,
          UPLOAD_DATE: ts,
          UPLOADED_BY: currentUserId,
        };
        const updatedExisting = makePrimary
          ? db.ASSET_PHOTOS.map((p) =>
              p.ASSET_ID === photo.ASSET_ID && isTruthyString(p.IS_ACTIVE)
                ? { ...p, IS_PRIMARY: 'False' }
                : p
            )
          : db.ASSET_PHOTOS;

        const nextDb: DatabaseState = {
          ...db,
          ASSET_PHOTOS: [...updatedExisting, fullPhoto],
        };
        await commitSheetsUpdate(nextDb, ['ASSET_PHOTOS'], 'Foto aset berhasil disimpan.');
      },
    });
  };

  const handleSetPrimaryPhoto = (assetId: string, photoId: string) => {
    setConfirmConfig({
      title: 'Jadikan Foto Utama Aset?',
      description:
        'Aturan database: maksimal 1 foto aktif bertanda IS_PRIMARY per aset. Foto utama sebelumnya akan dinormalisasi.',
      affectedSheets: ['ASSET_PHOTOS'],
      confirmLabel: 'Tetapkan Foto Utama',
      onConfirm: async () => {
        const nextDb: DatabaseState = {
          ...db,
          ASSET_PHOTOS: db.ASSET_PHOTOS.map((p) => {
            if (p.ASSET_ID !== assetId) return p;
            return { ...p, IS_PRIMARY: p.PHOTO_ID === photoId ? 'True' : 'False' };
          }),
        };
        await commitSheetsUpdate(nextDb, ['ASSET_PHOTOS'], 'Foto utama aset diperbarui.');
      },
    });
  };

  const handleDeactivatePhoto = (photoId: string) => {
    setConfirmConfig({
      title: 'Hapus Foto dari Galeri Aktif?',
      description: 'Foto akan ditandai IS_ACTIVE = False dan IS_PRIMARY = False pada sheet ASSET_PHOTOS.',
      affectedSheets: ['ASSET_PHOTOS'],
      isDestructive: true,
      confirmLabel: 'Nonaktifkan Foto',
      onConfirm: async () => {
        const nextDb: DatabaseState = {
          ...db,
          ASSET_PHOTOS: db.ASSET_PHOTOS.map((p) =>
            p.PHOTO_ID === photoId ? { ...p, IS_ACTIVE: 'False', IS_PRIMARY: 'False' } : p
          ),
        };
        await commitSheetsUpdate(nextDb, ['ASSET_PHOTOS'], 'Foto dinonaktifkan dari galeri.');
      },
    });
  };

  // 8. Master Data CRUD (Categories, Subcategories, Locations, Departments, Employees)
  const handleSaveCategory = (cat: CategoryRecord, isEdit: boolean) => {
    if (!canManageMaster) {
      addToast('error', 'Role Anda tidak memiliki izin mengelola data master.');
      return;
    }
    setConfirmConfig({
      title: isEdit
        ? `Perbarui Kategori ${cat.CATEGORY_CODE}?`
        : `Simpan Kategori ${cat.CATEGORY_CODE}?`,
      description: isEdit
        ? 'Perubahan data kategori aset akan diperbarui pada sheet ASSET_CATEGORIES.'
        : 'Kategori aset baru akan ditambahkan ke sheet ASSET_CATEGORIES di Google Sheets.',
      affectedSheets: ['ASSET_CATEGORIES'],
      details: [
        `Kode: ${cat.CATEGORY_CODE}`,
        `Nama Kategori: ${cat.CATEGORY_NAME}`,
        `Sheet Spesifikasi: ${cat.SPEC_SHEET_NAME}`,
        `Status: ${isTruthyString(cat.IS_ACTIVE) ? 'Aktif' : 'Nonaktif'}`,
      ],
      confirmLabel: isEdit ? 'Perbarui Kategori' : 'Simpan Kategori',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const nextCategories = isEdit
          ? db.ASSET_CATEGORIES.map((c) =>
              c.CATEGORY_ID === cat.CATEGORY_ID
                ? {
                    ...cat,
                    CREATED_AT: c.CREATED_AT || ts,
                    CREATED_BY: c.CREATED_BY || currentUserId,
                    UPDATED_AT: ts,
                    UPDATED_BY: currentUserId,
                  }
                : c
            )
          : [
              ...db.ASSET_CATEGORIES,
              {
                ...cat,
                CREATED_AT: ts,
                CREATED_BY: currentUserId,
                UPDATED_AT: ts,
                UPDATED_BY: currentUserId,
              },
            ];
        const nextDb: DatabaseState = { ...db, ASSET_CATEGORIES: nextCategories };
        await commitSheetsUpdate(
          nextDb,
          ['ASSET_CATEGORIES'],
          isEdit
            ? `Kategori ${cat.CATEGORY_NAME} diperbarui.`
            : `Kategori ${cat.CATEGORY_NAME} disimpan.`
        );
      },
    });
  };

  const handleDeleteCategory = (cat: CategoryRecord) => {
    if (!canManageMaster) {
      addToast('error', 'Role Anda tidak memiliki izin menghapus data master.');
      return;
    }
    if (db.ASSET_CATEGORIES.length <= 1) {
      addToast('error', 'Minimal 1 kategori aset harus tersedia di database.');
      return;
    }
    const usedAssets = db.ASSETS.filter((a) => a.CATEGORY_ID === cat.CATEGORY_ID).length;
    const childSubs = db.ASSET_SUBCATEGORIES.filter((s) => s.CATEGORY_ID === cat.CATEGORY_ID).length;

    setConfirmConfig({
      title: `Hapus Kategori ${cat.CATEGORY_CODE}?`,
      description:
        'Baris kategori ini akan dihapus dari sheet ASSET_CATEGORIES di Google Sheets.',
      affectedSheets: ['ASSET_CATEGORIES'],
      isDestructive: true,
      details: [
        `Kategori: ${cat.CATEGORY_CODE} — ${cat.CATEGORY_NAME}`,
        `Subkategori terkait: ${childSubs} data`,
        `Aset menggunakan kategori ini: ${usedAssets} aset`,
        ...(usedAssets > 0 || childSubs > 0
          ? ['Peringatan: Data aset/subkategori yang merujuk ID kategori ini tidak dihapus otomatis.']
          : []),
      ],
      confirmLabel: 'Hapus Kategori',
      onConfirm: async () => {
        const nextDb: DatabaseState = {
          ...db,
          ASSET_CATEGORIES: db.ASSET_CATEGORIES.filter((c) => c.CATEGORY_ID !== cat.CATEGORY_ID),
        };
        await commitSheetsUpdate(
          nextDb,
          ['ASSET_CATEGORIES'],
          `Kategori ${cat.CATEGORY_NAME} berhasil dihapus.`
        );
      },
    });
  };

  const handleSaveSubcategory = (sub: SubcategoryRecord, isEdit: boolean) => {
    if (!canManageMaster) {
      addToast('error', 'Role Anda tidak memiliki izin mengelola data master.');
      return;
    }
    const parentCat = db.ASSET_CATEGORIES.find((c) => c.CATEGORY_ID === sub.CATEGORY_ID);
    setConfirmConfig({
      title: isEdit
        ? `Perbarui Subkategori ${sub.SUBCATEGORY_CODE}?`
        : `Simpan Subkategori ${sub.SUBCATEGORY_CODE}?`,
      description: isEdit
        ? 'Perubahan data subkategori akan diperbarui pada sheet ASSET_SUBCATEGORIES.'
        : 'Subkategori aset baru akan ditambahkan ke sheet ASSET_SUBCATEGORIES di Google Sheets.',
      affectedSheets: ['ASSET_SUBCATEGORIES'],
      details: [
        `Kategori Induk: ${parentCat ? `${parentCat.CATEGORY_CODE} — ${parentCat.CATEGORY_NAME}` : sub.CATEGORY_ID}`,
        `Kode: ${sub.SUBCATEGORY_CODE}`,
        `Nama Subkategori: ${sub.SUBCATEGORY_NAME}`,
        `Status: ${isTruthyString(sub.IS_ACTIVE) ? 'Aktif' : 'Nonaktif'}`,
      ],
      confirmLabel: isEdit ? 'Perbarui Subkategori' : 'Simpan Subkategori',
      onConfirm: async () => {
        const nextSubcategories = isEdit
          ? db.ASSET_SUBCATEGORIES.map((s) =>
              s.SUBCATEGORY_ID === sub.SUBCATEGORY_ID ? { ...s, ...sub } : s
            )
          : [...db.ASSET_SUBCATEGORIES, sub];
        const nextDb: DatabaseState = { ...db, ASSET_SUBCATEGORIES: nextSubcategories };
        await commitSheetsUpdate(
          nextDb,
          ['ASSET_SUBCATEGORIES'],
          isEdit
            ? `Subkategori ${sub.SUBCATEGORY_NAME} diperbarui.`
            : `Subkategori ${sub.SUBCATEGORY_NAME} disimpan.`
        );
      },
    });
  };

  const handleDeleteSubcategory = (sub: SubcategoryRecord) => {
    if (!canManageMaster) {
      addToast('error', 'Role Anda tidak memiliki izin menghapus data master.');
      return;
    }
    if (db.ASSET_SUBCATEGORIES.length <= 1) {
      addToast('error', 'Minimal 1 subkategori aset harus tersedia di database.');
      return;
    }
    const usedAssets = db.ASSETS.filter((a) => a.SUBCATEGORY_ID === sub.SUBCATEGORY_ID).length;
    setConfirmConfig({
      title: `Hapus Subkategori ${sub.SUBCATEGORY_CODE}?`,
      description:
        'Baris subkategori ini akan dihapus dari sheet ASSET_SUBCATEGORIES di Google Sheets.',
      affectedSheets: ['ASSET_SUBCATEGORIES'],
      isDestructive: true,
      details: [
        `Subkategori: ${sub.SUBCATEGORY_CODE} — ${sub.SUBCATEGORY_NAME}`,
        `Aset menggunakan subkategori ini: ${usedAssets} aset`,
        ...(usedAssets > 0
          ? ['Peringatan: Aset yang sudah menggunakan subkategori ini tetap tersimpan di sheet ASSETS.']
          : []),
      ],
      confirmLabel: 'Hapus Subkategori',
      onConfirm: async () => {
        const nextDb: DatabaseState = {
          ...db,
          ASSET_SUBCATEGORIES: db.ASSET_SUBCATEGORIES.filter(
            (s) => s.SUBCATEGORY_ID !== sub.SUBCATEGORY_ID
          ),
        };
        await commitSheetsUpdate(
          nextDb,
          ['ASSET_SUBCATEGORIES'],
          `Subkategori ${sub.SUBCATEGORY_NAME} berhasil dihapus.`
        );
      },
    });
  };

  const handleSaveLocation = (loc: LocationRecord, isEdit: boolean) => {
    if (!canManageMaster) {
      addToast('error', 'Role Anda tidak memiliki izin mengelola data master.');
      return;
    }
    setConfirmConfig({
      title: isEdit
        ? `Perbarui Lokasi ${loc.LOCATION_CODE}?`
        : `Simpan Lokasi ${loc.LOCATION_CODE}?`,
      description: isEdit
        ? 'Perubahan data lokasi akan diperbarui pada sheet ASSET_LOCATIONS.'
        : 'Data master lokasi akan ditambahkan ke sheet ASSET_LOCATIONS.',
      affectedSheets: ['ASSET_LOCATIONS'],
      details: [
        `Kode: ${loc.LOCATION_CODE}`,
        `Nama: ${loc.LOCATION_NAME}`,
        `Tipe: ${loc.LOCATION_TYPE}`,
        `Status: ${isTruthyString(loc.IS_ACTIVE) ? 'Aktif' : 'Nonaktif'}`,
      ],
      confirmLabel: isEdit ? 'Perbarui Lokasi' : 'Simpan Lokasi',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const nextLocations = isEdit
          ? db.ASSET_LOCATIONS.map((l) =>
              l.LOCATION_ID === loc.LOCATION_ID
                ? {
                    ...loc,
                    CREATED_AT: l.CREATED_AT || ts,
                    CREATED_BY: l.CREATED_BY || currentUserId,
                    UPDATED_AT: ts,
                    UPDATED_BY: currentUserId,
                  }
                : l
            )
          : [
              ...db.ASSET_LOCATIONS,
              {
                ...loc,
                CREATED_AT: ts,
                CREATED_BY: currentUserId,
                UPDATED_AT: ts,
                UPDATED_BY: currentUserId,
              },
            ];
        const nextDb: DatabaseState = {
          ...db,
          ASSET_LOCATIONS: nextLocations,
        };
        await commitSheetsUpdate(
          nextDb,
          ['ASSET_LOCATIONS'],
          isEdit
            ? `Lokasi ${loc.LOCATION_NAME} diperbarui.`
            : `Lokasi ${loc.LOCATION_NAME} disimpan.`
        );
      },
    });
  };

  const handleDeleteLocation = (loc: LocationRecord) => {
    if (!canManageMaster) {
      addToast('error', 'Role Anda tidak memiliki izin menghapus data master.');
      return;
    }
    const usedAssets = db.ASSETS.filter((a) => a.LOCATION_ID === loc.LOCATION_ID).length;
    const childLocs = db.ASSET_LOCATIONS.filter(
      (l) => l.PARENT_LOCATION_ID === loc.LOCATION_ID
    ).length;

    setConfirmConfig({
      title: `Hapus Lokasi ${loc.LOCATION_CODE}?`,
      description: 'Baris lokasi ini akan dihapus dari sheet ASSET_LOCATIONS di Google Sheets.',
      affectedSheets: ['ASSET_LOCATIONS'],
      isDestructive: true,
      details: [
        `Lokasi: ${loc.LOCATION_CODE} — ${loc.LOCATION_NAME}`,
        `Aset di lokasi ini: ${usedAssets} aset`,
        `Sub-lokasi terkait: ${childLocs} lokasi`,
        ...(usedAssets > 0 || childLocs > 0
          ? ['Peringatan: Data aset atau sub-lokasi yang merujuk lokasi ini perlu disesuaikan secara terpisah.']
          : []),
      ],
      confirmLabel: 'Hapus Lokasi',
      onConfirm: async () => {
        const nextDb: DatabaseState = {
          ...db,
          ASSET_LOCATIONS: db.ASSET_LOCATIONS.filter((l) => l.LOCATION_ID !== loc.LOCATION_ID),
        };
        await commitSheetsUpdate(
          nextDb,
          ['ASSET_LOCATIONS'],
          `Lokasi ${loc.LOCATION_NAME} berhasil dihapus.`
        );
      },
    });
  };

  const handleSaveDepartment = (dept: DepartmentRecord, isEdit: boolean) => {
    if (!canManageMaster) {
      addToast('error', 'Role Anda tidak memiliki izin mengelola data master.');
      return;
    }
    setConfirmConfig({
      title: isEdit
        ? `Perbarui Departemen ${dept.DEPARTMENT_CODE}?`
        : `Simpan Departemen ${dept.DEPARTMENT_CODE}?`,
      description: isEdit
        ? 'Perubahan data departemen akan diperbarui pada sheet DEPARTMENTS.'
        : 'Data departemen baru akan ditambahkan ke sheet DEPARTMENTS.',
      affectedSheets: ['DEPARTMENTS'],
      details: [
        `Kode: ${dept.DEPARTMENT_CODE}`,
        `Nama: ${dept.DEPARTMENT_NAME}`,
        `Status: ${isTruthyString(dept.IS_ACTIVE) ? 'Aktif' : 'Nonaktif'}`,
      ],
      confirmLabel: isEdit ? 'Perbarui Departemen' : 'Simpan Departemen',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const nextDepartments = isEdit
          ? db.DEPARTMENTS.map((d) =>
              d.DEPARTMENT_ID === dept.DEPARTMENT_ID
                ? {
                    ...dept,
                    CREATED_AT: d.CREATED_AT || ts,
                    CREATED_BY: d.CREATED_BY || currentUserId,
                    UPDATED_AT: ts,
                    UPDATED_BY: currentUserId,
                  }
                : d
            )
          : [
              ...db.DEPARTMENTS,
              {
                ...dept,
                CREATED_AT: ts,
                CREATED_BY: currentUserId,
                UPDATED_AT: ts,
                UPDATED_BY: currentUserId,
              },
            ];
        const nextDb: DatabaseState = {
          ...db,
          DEPARTMENTS: nextDepartments,
        };
        await commitSheetsUpdate(
          nextDb,
          ['DEPARTMENTS'],
          isEdit
            ? `Departemen ${dept.DEPARTMENT_NAME} diperbarui.`
            : `Departemen ${dept.DEPARTMENT_NAME} disimpan.`
        );
      },
    });
  };

  const handleDeleteDepartment = (dept: DepartmentRecord) => {
    if (!canManageMaster) {
      addToast('error', 'Role Anda tidak memiliki izin menghapus data master.');
      return;
    }
    const usedAssets = db.ASSETS.filter((a) => a.DEPARTMENT_ID === dept.DEPARTMENT_ID).length;
    const usedEmployees = db.EMPLOYEES.filter(
      (e) => e.DEPARTMENT_ID === dept.DEPARTMENT_ID
    ).length;

    setConfirmConfig({
      title: `Hapus Departemen ${dept.DEPARTMENT_CODE}?`,
      description: 'Baris departemen ini akan dihapus dari sheet DEPARTMENTS di Google Sheets.',
      affectedSheets: ['DEPARTMENTS'],
      isDestructive: true,
      details: [
        `Departemen: ${dept.DEPARTMENT_CODE} — ${dept.DEPARTMENT_NAME}`,
        `Aset terkait: ${usedAssets} aset`,
        `Karyawan terkait: ${usedEmployees} orang`,
        ...(usedAssets > 0 || usedEmployees > 0
          ? ['Peringatan: Aset atau karyawan yang masih merujuk departemen ini tidak ikut terhapus.']
          : []),
      ],
      confirmLabel: 'Hapus Departemen',
      onConfirm: async () => {
        const nextDb: DatabaseState = {
          ...db,
          DEPARTMENTS: db.DEPARTMENTS.filter((d) => d.DEPARTMENT_ID !== dept.DEPARTMENT_ID),
        };
        await commitSheetsUpdate(
          nextDb,
          ['DEPARTMENTS'],
          `Departemen ${dept.DEPARTMENT_NAME} berhasil dihapus.`
        );
      },
    });
  };

  const handleSaveEmployee = (emp: EmployeeRecord, isEdit: boolean) => {
    if (!canManageMaster) {
      addToast('error', 'Role Anda tidak memiliki izin mengelola data master.');
      return;
    }
    setConfirmConfig({
      title: isEdit
        ? `Perbarui Karyawan ${emp.EMPLOYEE_NAME}?`
        : `Simpan Karyawan ${emp.EMPLOYEE_NAME}?`,
      description: isEdit
        ? 'Perubahan data karyawan/PIC akan diperbarui pada sheet EMPLOYEES.'
        : 'Data karyawan/PIC baru akan ditambahkan ke sheet EMPLOYEES.',
      affectedSheets: ['EMPLOYEES'],
      details: [
        `Kode: ${emp.EMPLOYEE_CODE}`,
        `Nama: ${emp.EMPLOYEE_NAME}`,
        `Jabatan: ${emp.POSITION || '-'}`,
        `Status: ${isTruthyString(emp.IS_ACTIVE) ? 'Aktif' : 'Nonaktif'}`,
      ],
      confirmLabel: isEdit ? 'Perbarui Karyawan' : 'Simpan Karyawan',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const nextEmployees = isEdit
          ? db.EMPLOYEES.map((e) =>
              e.EMPLOYEE_ID === emp.EMPLOYEE_ID
                ? {
                    ...emp,
                    CREATED_AT: e.CREATED_AT || ts,
                    CREATED_BY: e.CREATED_BY || currentUserId,
                    UPDATED_AT: ts,
                    UPDATED_BY: currentUserId,
                  }
                : e
            )
          : [
              ...db.EMPLOYEES,
              {
                ...emp,
                CREATED_AT: ts,
                CREATED_BY: currentUserId,
                UPDATED_AT: ts,
                UPDATED_BY: currentUserId,
              },
            ];
        const nextDb: DatabaseState = {
          ...db,
          EMPLOYEES: nextEmployees,
        };
        await commitSheetsUpdate(
          nextDb,
          ['EMPLOYEES'],
          isEdit
            ? `Karyawan ${emp.EMPLOYEE_NAME} diperbarui.`
            : `Karyawan ${emp.EMPLOYEE_NAME} disimpan.`
        );
      },
    });
  };

  const handleDeleteEmployee = (emp: EmployeeRecord) => {
    if (!canManageMaster) {
      addToast('error', 'Role Anda tidak memiliki izin menghapus data master.');
      return;
    }
    const usedAssets = db.ASSETS.filter((a) => a.EMPLOYEE_ID === emp.EMPLOYEE_ID).length;
    setConfirmConfig({
      title: `Hapus Karyawan ${emp.EMPLOYEE_NAME}?`,
      description: 'Baris karyawan/PIC ini akan dihapus dari sheet EMPLOYEES di Google Sheets.',
      affectedSheets: ['EMPLOYEES'],
      isDestructive: true,
      details: [
        `Karyawan: ${emp.EMPLOYEE_CODE} — ${emp.EMPLOYEE_NAME}`,
        `Aset dipegang sebagai PIC: ${usedAssets} aset`,
        ...(usedAssets > 0
          ? ['Peringatan: Aset yang masih dipegang PIC ini tetap tersimpan di sheet ASSETS.']
          : []),
      ],
      confirmLabel: 'Hapus Karyawan',
      onConfirm: async () => {
        const nextDb: DatabaseState = {
          ...db,
          EMPLOYEES: db.EMPLOYEES.filter((e) => e.EMPLOYEE_ID !== emp.EMPLOYEE_ID),
        };
        await commitSheetsUpdate(
          nextDb,
          ['EMPLOYEES'],
          `Karyawan ${emp.EMPLOYEE_NAME} berhasil dihapus.`
        );
      },
    });
  };

  const handleSaveAssetStatus = (sts: AssetStatusRecord, isEdit: boolean) => {
    if (!canManageMaster) {
      addToast('error', 'Role Anda tidak memiliki izin mengelola data master.');
      return;
    }
    setConfirmConfig({
      title: isEdit
        ? `Perbarui Status Operasional ${sts.STATUS_CODE}?`
        : `Simpan Status Operasional ${sts.STATUS_CODE}?`,
      description: isEdit
        ? 'Perubahan data status operasional aset akan diperbarui pada sheet ASSET_STATUSES di Google Sheets.'
        : 'Status operasional aset baru akan ditambahkan ke sheet ASSET_STATUSES di Google Sheets.',
      affectedSheets: [ASSET_STATUSES_SHEET_NAME],
      details: [
        `Kode: ${sts.STATUS_CODE}`,
        `Nama Status: ${sts.STATUS_NAME}`,
        `Status Master: ${isTruthyString(sts.IS_ACTIVE) ? 'Aktif' : 'Nonaktif'}`,
      ],
      confirmLabel: isEdit ? 'Perbarui Status' : 'Simpan Status',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const nextStatuses = isEdit
          ? (db.ASSET_STATUSES ?? []).map((s) =>
              s.STATUS_ID === sts.STATUS_ID
                ? {
                    ...sts,
                    CREATED_AT: s.CREATED_AT || ts,
                    CREATED_BY: s.CREATED_BY || currentUserId,
                    UPDATED_AT: ts,
                    UPDATED_BY: currentUserId,
                  }
                : s
            )
          : [
              ...(db.ASSET_STATUSES ?? []),
              {
                ...sts,
                CREATED_AT: ts,
                CREATED_BY: currentUserId,
                UPDATED_AT: ts,
                UPDATED_BY: currentUserId,
              },
            ];
        const nextDb: DatabaseState = { ...db, ASSET_STATUSES: nextStatuses };
        const msg = isEdit
          ? `Status Operasional ${sts.STATUS_NAME} diperbarui.`
          : `Status Operasional ${sts.STATUS_NAME} disimpan.`;

        if (scriptActive && activeSession?.sessionToken) {
          await commitSheetsUpdate(nextDb, [ASSET_STATUSES_SHEET_NAME], msg);
          return;
        }
        const oauthToken = getAccessToken();
        if (connection && oauthToken) {
          setIsSyncing(true);
          try {
            const { updatedTabMap } = await saveCompanionTabToGoogle(
              oauthToken,
              connection,
              ASSET_STATUSES_SHEET_NAME,
              nextStatuses as unknown as Array<Record<string, unknown>>
            );
            setConnection((prev) => (prev ? { ...prev, tabMap: updatedTabMap } : prev));
            setDb(nextDb);
            addToast('success', msg);
          } catch (err) {
            handleApiError(err, 'Gagal menyimpan Status Operasional Aset ke Google Sheets.');
            throw err;
          } finally {
            setIsSyncing(false);
          }
          return;
        }
        setDb(nextDb);
        addToast('success', msg);
      },
    });
  };

  const handleDeleteAssetStatus = (sts: AssetStatusRecord) => {
    if (!canManageMaster) {
      addToast('error', 'Role Anda tidak memiliki izin menghapus data master.');
      return;
    }
    if ((db.ASSET_STATUSES ?? []).length <= 1) {
      addToast('error', 'Minimal 1 status operasional aset harus tersedia di database.');
      return;
    }
    const usedAssets = db.ASSETS.filter(
      (a) => (a.ASSET_STATUS || '').trim().toUpperCase() === sts.STATUS_CODE.trim().toUpperCase()
    ).length;

    setConfirmConfig({
      title: `Hapus Status Operasional ${sts.STATUS_CODE}?`,
      description: 'Baris status ini akan dihapus dari sheet ASSET_STATUSES.',
      affectedSheets: [ASSET_STATUSES_SHEET_NAME],
      isDestructive: true,
      details: [
        `Status: ${sts.STATUS_CODE} — ${sts.STATUS_NAME}`,
        `Aset menggunakan status ini: ${usedAssets} aset`,
        ...(usedAssets > 0
          ? ['Peringatan: Data aset yang sudah memakai status ini tetap tersimpan di sheet ASSETS.']
          : []),
      ],
      confirmLabel: 'Hapus Status',
      onConfirm: async () => {
        const nextStatuses = (db.ASSET_STATUSES ?? []).filter((s) => s.STATUS_ID !== sts.STATUS_ID);
        const nextDb: DatabaseState = { ...db, ASSET_STATUSES: nextStatuses };
        const msg = `Status Operasional ${sts.STATUS_NAME} berhasil dihapus.`;

        if (scriptActive && activeSession?.sessionToken) {
          await commitSheetsUpdate(nextDb, [ASSET_STATUSES_SHEET_NAME], msg);
          return;
        }
        const oauthToken = getAccessToken();
        if (connection && oauthToken) {
          setIsSyncing(true);
          try {
            const { updatedTabMap } = await saveCompanionTabToGoogle(
              oauthToken,
              connection,
              ASSET_STATUSES_SHEET_NAME,
              nextStatuses as unknown as Array<Record<string, unknown>>
            );
            setConnection((prev) => (prev ? { ...prev, tabMap: updatedTabMap } : prev));
            setDb(nextDb);
            addToast('success', msg);
          } catch (err) {
            handleApiError(err, 'Gagal menghapus Status Operasional Aset di Google Sheets.');
            throw err;
          } finally {
            setIsSyncing(false);
          }
          return;
        }
        setDb(nextDb);
        addToast('success', msg);
      },
    });
  };

  const handleSaveAssetCondition = (cnd: AssetConditionRecord, isEdit: boolean) => {
    if (!canManageMaster) {
      addToast('error', 'Role Anda tidak memiliki izin mengelola data master.');
      return;
    }
    setConfirmConfig({
      title: isEdit
        ? `Perbarui Kondisi Fisik ${cnd.CONDITION_CODE}?`
        : `Simpan Kondisi Fisik ${cnd.CONDITION_CODE}?`,
      description: isEdit
        ? 'Perubahan data kondisi fisik aset akan diperbarui pada sheet ASSET_CONDITIONS.'
        : 'Kondisi fisik aset baru akan ditambahkan ke sheet ASSET_CONDITIONS.',
      affectedSheets: [ASSET_CONDITIONS_SHEET_NAME],
      details: [
        `Kode: ${cnd.CONDITION_CODE}`,
        `Nama Kondisi: ${cnd.CONDITION_NAME}`,
        `Status Master: ${isTruthyString(cnd.IS_ACTIVE) ? 'Aktif' : 'Nonaktif'}`,
      ],
      confirmLabel: isEdit ? 'Perbarui Kondisi' : 'Simpan Kondisi',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const nextConditions = isEdit
          ? (db.ASSET_CONDITIONS ?? []).map((c) =>
              c.CONDITION_ID === cnd.CONDITION_ID
                ? {
                    ...cnd,
                    CREATED_AT: c.CREATED_AT || ts,
                    CREATED_BY: c.CREATED_BY || currentUserId,
                    UPDATED_AT: ts,
                    UPDATED_BY: currentUserId,
                  }
                : c
            )
          : [
              ...(db.ASSET_CONDITIONS ?? []),
              {
                ...cnd,
                CREATED_AT: ts,
                CREATED_BY: currentUserId,
                UPDATED_AT: ts,
                UPDATED_BY: currentUserId,
              },
            ];
        const nextDb: DatabaseState = { ...db, ASSET_CONDITIONS: nextConditions };
        const msg = isEdit
          ? `Kondisi Fisik ${cnd.CONDITION_NAME} diperbarui.`
          : `Kondisi Fisik ${cnd.CONDITION_NAME} disimpan.`;

        if (scriptActive && activeSession?.sessionToken) {
          await commitSheetsUpdate(nextDb, [ASSET_CONDITIONS_SHEET_NAME], msg);
          return;
        }
        const oauthToken = getAccessToken();
        if (connection && oauthToken) {
          setIsSyncing(true);
          try {
            const { updatedTabMap } = await saveCompanionTabToGoogle(
              oauthToken,
              connection,
              ASSET_CONDITIONS_SHEET_NAME,
              nextConditions as unknown as Array<Record<string, unknown>>
            );
            setConnection((prev) => (prev ? { ...prev, tabMap: updatedTabMap } : prev));
            setDb(nextDb);
            addToast('success', msg);
          } catch (err) {
            handleApiError(err, 'Gagal menyimpan Kondisi Fisik Aset ke Google Sheets.');
            throw err;
          } finally {
            setIsSyncing(false);
          }
          return;
        }
        setDb(nextDb);
        addToast('success', msg);
      },
    });
  };

  const handleDeleteAssetCondition = (cnd: AssetConditionRecord) => {
    if (!canManageMaster) {
      addToast('error', 'Role Anda tidak memiliki izin menghapus data master.');
      return;
    }
    if ((db.ASSET_CONDITIONS ?? []).length <= 1) {
      addToast('error', 'Minimal 1 kondisi fisik aset harus tersedia di database.');
      return;
    }
    const usedAssets = db.ASSETS.filter(
      (a) =>
        (a.ASSET_CONDITION || '').trim().toUpperCase() === cnd.CONDITION_CODE.trim().toUpperCase()
    ).length;

    setConfirmConfig({
      title: `Hapus Kondisi Fisik ${cnd.CONDITION_CODE}?`,
      description: 'Baris kondisi ini akan dihapus dari sheet ASSET_CONDITIONS.',
      affectedSheets: [ASSET_CONDITIONS_SHEET_NAME],
      isDestructive: true,
      details: [
        `Kondisi: ${cnd.CONDITION_CODE} — ${cnd.CONDITION_NAME}`,
        `Aset dengan kondisi ini: ${usedAssets} aset`,
        ...(usedAssets > 0
          ? ['Peringatan: Data aset yang sudah memakai kondisi ini tetap tersimpan di sheet ASSETS.']
          : []),
      ],
      confirmLabel: 'Hapus Kondisi',
      onConfirm: async () => {
        const nextConditions = (db.ASSET_CONDITIONS ?? []).filter(
          (c) => c.CONDITION_ID !== cnd.CONDITION_ID
        );
        const nextDb: DatabaseState = { ...db, ASSET_CONDITIONS: nextConditions };
        const msg = `Kondisi Fisik ${cnd.CONDITION_NAME} berhasil dihapus.`;

        if (scriptActive && activeSession?.sessionToken) {
          await commitSheetsUpdate(nextDb, [ASSET_CONDITIONS_SHEET_NAME], msg);
          return;
        }
        const oauthToken = getAccessToken();
        if (connection && oauthToken) {
          setIsSyncing(true);
          try {
            const { updatedTabMap } = await saveCompanionTabToGoogle(
              oauthToken,
              connection,
              ASSET_CONDITIONS_SHEET_NAME,
              nextConditions as unknown as Array<Record<string, unknown>>
            );
            setConnection((prev) => (prev ? { ...prev, tabMap: updatedTabMap } : prev));
            setDb(nextDb);
            addToast('success', msg);
          } catch (err) {
            handleApiError(err, 'Gagal menghapus Kondisi Fisik Aset di Google Sheets.');
            throw err;
          } finally {
            setIsSyncing(false);
          }
          return;
        }
        setDb(nextDb);
        addToast('success', msg);
      },
    });
  };

  const handleSaveUser = (
    usr: UserRecord,
    explicitEdit = false,
    passwordOptions?: UserPasswordOptions
  ) => {
    if (currentRole !== 'ADMIN') {
      addToast('error', 'Hanya Level 1 Admin yang dapat mengelola hak akses pengguna.');
      return;
    }
    const cleanUsername = usr.USERNAME.trim().toLowerCase();
    const existing = db.USERS.find(
      (u) =>
        (explicitEdit && u.USER_ID === usr.USER_ID) ||
        u.USERNAME.trim().toLowerCase() === cleanUsername
    );
    const hasPasswordUpdate = Boolean(passwordOptions?.password && passwordOptions.password.length >= 8);
    const affectedSheets = hasPasswordUpdate ? ['USERS', USER_CREDENTIALS_SHEET_NAME] : ['USERS'];

    setConfirmConfig({
      title: existing
        ? `Perbarui Akses Pengguna ${cleanUsername}?`
        : `Daftarkan Pengguna ${cleanUsername}?`,
      description: hasPasswordUpdate
        ? 'Hak akses pengguna akan disimpan ke sheet USERS dan kata sandi terenkripsi (scrypt) akan disimpan ke tab USER_CREDENTIALS.'
        : 'Hak akses pengguna akan disimpan ke sheet USERS.',
      affectedSheets,
      details: [
        `Username / Email: ${cleanUsername}`,
        `Role (USER_STATUS): ${usr.USER_STATUS}`,
        `Status Akun: ${isTruthyString(usr.IS_ACTIVE) ? 'Aktif' : 'Nonaktif'}`,
        ...(hasPasswordUpdate
          ? [
              `Kata Sandi Login: Diatur & dienkripsi (${
                passwordOptions?.mustChangePassword ? 'Wajib ganti saat login pertama' : 'Langsung aktif'
              })`,
            ]
          : []),
      ],
      confirmLabel: 'Simpan Pengguna',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const targetUserId = existing?.USER_ID || usr.USER_ID;
        const nextUsers = existing
          ? db.USERS.map((u) =>
              u.USER_ID === existing.USER_ID
                ? {
                    ...u,
                    EMPLOYEE_ID: usr.EMPLOYEE_ID,
                    USER_STATUS: usr.USER_STATUS,
                    IS_ACTIVE: usr.IS_ACTIVE,
                    UPDATED_AT: ts,
                    UPDATED_BY: currentUserId,
                  }
                : u
            )
          : [
              ...db.USERS,
              {
                ...usr,
                USERNAME: cleanUsername,
                CREATED_AT: ts,
                CREATED_BY: currentUserId,
                UPDATED_AT: ts,
                UPDATED_BY: currentUserId,
              },
            ];

        let nextCredentials = db.USER_CREDENTIALS;
        if (hasPasswordUpdate && passwordOptions?.password) {
          const passwordHash = await hashPasswordOnServer(
            passwordOptions.password,
            activeSession?.sessionToken
          );
          const existingCred = db.USER_CREDENTIALS.find(
            (c) => c.EMAIL.trim().toLowerCase() === cleanUsername
          );
          const credRow: UserCredentialRecord = {
            USER_ID: targetUserId,
            EMAIL: cleanUsername,
            DISPLAY_NAME: usr.EMPLOYEE_ID || existingCred?.DISPLAY_NAME || cleanUsername.split('@')[0],
            PASSWORD_HASH: passwordHash,
            RESET_STATUS: passwordOptions.mustChangePassword ? 'TEMP_ISSUED' : 'NONE',
            RESET_REQUESTED_AT: '',
            RESET_NOTE: '',
            MUST_CHANGE_PASSWORD: passwordOptions.mustChangePassword ? 'True' : 'False',
            UPDATED_AT: ts,
            UPDATED_BY: currentUserId,
          };
          nextCredentials = existingCred
            ? db.USER_CREDENTIALS.map((c) =>
                c.EMAIL.trim().toLowerCase() === cleanUsername ? credRow : c
              )
            : [...db.USER_CREDENTIALS, credRow];

          const oauthToken = getAccessToken();
          if (!scriptActive && connection && oauthToken) {
            const credRes = await saveUserCredentialsToGoogle(oauthToken, connection, nextCredentials);
            setConnection((prev) => (prev ? { ...prev, tabMap: credRes.updatedTabMap } : prev));
          }
        }

        const nextDb: DatabaseState = {
          ...db,
          USERS: nextUsers,
          USER_CREDENTIALS: nextCredentials,
        };
        const syncTargets = hasPasswordUpdate
          ? ['USERS', USER_CREDENTIALS_SHEET_NAME]
          : ['USERS'];
        await commitSheetsUpdate(
          nextDb,
          syncTargets,
          hasPasswordUpdate
            ? `Akses & kata sandi login untuk ${cleanUsername} berhasil disimpan.`
            : `Akses pengguna ${cleanUsername} berhasil disimpan.`
        );
      },
    });
  };

  const handleAdminResetUserPassword = (payload: {
    userId: string;
    email: string;
    displayName: string;
    tempPassword: string;
  }) => {
    if (currentRole !== 'ADMIN') {
      addToast('error', 'Hanya Level 1 Admin yang dapat menyetel ulang kata sandi pengguna.');
      return;
    }
    const cleanUsername = payload.email.trim().toLowerCase();

    setConfirmConfig({
      title: `Setel Kata Sandi Sementara untuk ${cleanUsername}?`,
      description:
        'Kata sandi sementara akan dienkripsi di server (scrypt) lalu disimpan ke tab USER_CREDENTIALS. Pengguna akan diminta mengganti kata sandi saat login berikutnya.',
      affectedSheets: [USER_CREDENTIALS_SHEET_NAME],
      details: [
        `Username / Email: ${cleanUsername}`,
        'Status Reset: TEMP_ISSUED (Permintaan Lupa Password selesai)',
        'Wajib Ganti Sandi Saat Login: Ya (True)',
      ],
      confirmLabel: 'Simpan Kata Sandi Sementara',
      onConfirm: async () => {
        setIsSyncing(true);
        try {
          const passwordHash = await hashPasswordOnServer(
            payload.tempPassword,
            activeSession?.sessionToken
          );
          const ts = nowJakartaTimestamp();
          const existingCred = db.USER_CREDENTIALS.find(
            (c) => c.EMAIL.trim().toLowerCase() === cleanUsername
          );
          const updatedRow: UserCredentialRecord = {
            USER_ID: payload.userId || existingCred?.USER_ID || generateId('USR'),
            EMAIL: cleanUsername,
            DISPLAY_NAME: payload.displayName || existingCred?.DISPLAY_NAME || cleanUsername.split('@')[0],
            PASSWORD_HASH: passwordHash,
            RESET_STATUS: 'TEMP_ISSUED',
            RESET_REQUESTED_AT: '',
            RESET_NOTE: '',
            MUST_CHANGE_PASSWORD: 'True',
            UPDATED_AT: ts,
            UPDATED_BY: currentUserId,
          };
          const nextCredentials = existingCred
            ? db.USER_CREDENTIALS.map((c) =>
                c.EMAIL.trim().toLowerCase() === cleanUsername ? updatedRow : c
              )
            : [...db.USER_CREDENTIALS, updatedRow];

          const nextDb: DatabaseState = { ...db, USER_CREDENTIALS: nextCredentials };
          const successMsg = `Kata sandi sementara untuk ${cleanUsername} berhasil disimpan. Berikan kata sandi tersebut ke pengguna.`;

          if (scriptActive && activeSession?.sessionToken) {
            await commitSheetsUpdate(nextDb, [USER_CREDENTIALS_SHEET_NAME], successMsg);
            return;
          }

          const oauthToken = getAccessToken();
          if (connection && oauthToken) {
            const { updatedTabMap, savedCredentials } = await saveUserCredentialsToGoogle(
              oauthToken,
              connection,
              nextCredentials
            );
            setConnection((prev) => (prev ? { ...prev, tabMap: updatedTabMap } : prev));
            setDb((prev) => ({ ...prev, USER_CREDENTIALS: savedCredentials }));
            if (activeSession?.sessionToken) {
              await syncServerUsersMirror(
                activeSession.sessionToken,
                db.USERS,
                savedCredentials
              ).catch(() => {});
            }
            addToast('success', successMsg);
            return;
          }

          setDb(nextDb);
          if (activeSession?.sessionToken) {
            await syncServerUsersMirror(
              activeSession.sessionToken,
              db.USERS,
              nextCredentials
            ).catch(() => {});
          }
          addToast('success', successMsg);
        } catch (err) {
          handleApiError(err, 'Gagal menyimpan kata sandi sementara.');
          throw err;
        } finally {
          setIsSyncing(false);
        }
      },
    });
  };

  const handleToggleUserActive = (targetUser: UserRecord) => {
    if (currentRole !== 'ADMIN') {
      addToast('error', 'Hanya Level 1 Admin yang dapat mengubah status pengguna.');
      return;
    }
    const nextActive = isTruthyString(targetUser.IS_ACTIVE) ? 'False' : 'True';
    setConfirmConfig({
      title:
        nextActive === 'False'
          ? `Nonaktifkan Pengguna ${targetUser.USERNAME}?`
          : `Aktifkan Kembali Pengguna ${targetUser.USERNAME}?`,
      description:
        nextActive === 'False'
          ? 'Pengguna tidak lagi memiliki peran aktif pada sistem inventaris hingga diaktifkan kembali.'
          : 'Pengguna akan kembali aktif sesuai peran yang ditetapkan pada sheet USERS.',
      affectedSheets: ['USERS'],
      details: [
        `Username / Email: ${targetUser.USERNAME}`,
        `Role: ${targetUser.USER_STATUS}`,
        `Status Baru: ${nextActive === 'True' ? 'Aktif (True)' : 'Nonaktif (False)'}`,
      ],
      isDestructive: nextActive === 'False',
      confirmLabel: nextActive === 'False' ? 'Nonaktifkan Pengguna' : 'Aktifkan Pengguna',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const nextUsers = db.USERS.map((u) =>
          u.USER_ID === targetUser.USER_ID
            ? { ...u, IS_ACTIVE: nextActive, UPDATED_AT: ts, UPDATED_BY: currentUserId }
            : u
        );
        const nextDb: DatabaseState = { ...db, USERS: nextUsers };
        await commitSheetsUpdate(
          nextDb,
          ['USERS'],
          `Status pengguna ${targetUser.USERNAME} diubah menjadi ${nextActive === 'True' ? 'Aktif' : 'Nonaktif'}.`
        );
      },
    });
  };

  // 8b. Company Profile Settings (COMPANY_PROFILE tab)
  const handleSaveCompanyProfile = (profile: CompanyProfile) => {
    if (currentRole !== 'ADMIN') {
      addToast('error', 'Hanya Level 1 Admin yang dapat mengubah Profil Perusahaan.');
      return;
    }

    setConfirmConfig({
      title: 'Simpan Profil Perusahaan?',
      description:
        'Pengaturan identitas perusahaan, logo, dan standar header QR Code akan disimpan ke tab COMPANY_PROFILE.',
      affectedSheets: [COMPANY_PROFILE_SHEET_NAME],
      details: [
        `Nama Aplikasi: ${profile.APP_NAME || 'Sistem Inventaris Aset'}`,
        `Nama Perusahaan: ${profile.COMPANY_NAME || '—'}`,
        `Header Label QR: ${profile.QR_LABEL_HEADER}`,
      ],
      confirmLabel: 'Simpan Profil Perusahaan',
      onConfirm: async () => {
        const ts = nowJakartaTimestamp();
        const savedProfile: CompanyProfile = {
          ...profile,
          COMPANY_LEGAL_NAME: '',
          UPDATED_AT: ts,
          UPDATED_BY: currentUserId,
        };
        setServerBranding({
          appName: savedProfile.APP_NAME || 'Sistem Inventaris Aset',
          companyName: savedProfile.COMPANY_NAME || '',
          logoUrl: savedProfile.LOGO_URL || '',
        });
        const nextDb: DatabaseState = { ...db, COMPANY_PROFILE: savedProfile };

        if (scriptActive && activeSession?.sessionToken) {
          await commitSheetsUpdate(
            nextDb,
            [COMPANY_PROFILE_SHEET_NAME],
            'Profil Perusahaan berhasil disimpan ke Google Sheets.'
          );
          return;
        }

        const oauthToken = getAccessToken();
        if (connection && oauthToken) {
          setIsSyncing(true);
          try {
            const { updatedTabMap, savedProfile: remoteSaved } = await saveCompanyProfileToGoogle(
              oauthToken,
              connection,
              profile,
              currentUserId
            );
            setConnection((prev) => (prev ? { ...prev, tabMap: updatedTabMap } : prev));
            setDb((prev) => ({ ...prev, COMPANY_PROFILE: remoteSaved }));
            addToast('success', 'Profil Perusahaan berhasil disimpan ke Google Sheets.');
          } catch (err) {
            handleApiError(err, 'Gagal menyimpan Profil Perusahaan ke Google Sheets.');
            throw err;
          } finally {
            setIsSyncing(false);
          }
          return;
        }

        setDb(nextDb);
        addToast('success', 'Profil Perusahaan berhasil disimpan.');
      },
    });
  };

  // 8c. Role Permissions Matrix (ROLE_PERMISSIONS tab)
  const handleSaveRolePermissions = (permissions: RolePermissionsMap) => {
    if (currentRole !== 'ADMIN') {
      addToast('error', 'Hanya Level 1 Admin yang dapat mengubah Matriks Role & Hak Akses.');
      return;
    }

    const staffCount = Object.values(permissions.STAFF).filter(Boolean).length;
    const viewerCount = Object.values(permissions.VIEWER).filter(Boolean).length;

    setConfirmConfig({
      title: 'Simpan Matriks Role & Hak Akses?',
      description:
        'Konfigurasi izin lengkap untuk peran ADMIN, STAFF, dan VIEWER akan disimpan ke tab ROLE_PERMISSIONS.',
      affectedSheets: [ROLE_PERMISSIONS_SHEET_NAME],
      details: [
        'ADMIN (Level 1): Akses penuh sistem (terkunci)',
        `STAFF (Level 2): ${staffCount} izin aktif`,
        `VIEWER (Level 3): ${viewerCount} izin aktif`,
      ],
      confirmLabel: 'Simpan Matriks Role',
      onConfirm: async () => {
        const nextDb: DatabaseState = { ...db, ROLE_PERMISSIONS: permissions };

        if (scriptActive && activeSession?.sessionToken) {
          await commitSheetsUpdate(
            nextDb,
            [ROLE_PERMISSIONS_SHEET_NAME],
            'Matriks Role & Hak Akses berhasil disimpan ke Google Sheets.'
          );
          return;
        }

        const oauthToken = getAccessToken();
        if (connection && oauthToken) {
          setIsSyncing(true);
          try {
            const { updatedTabMap, savedPermissions } = await saveRolePermissionsToGoogle(
              oauthToken,
              connection,
              permissions,
              currentUserId
            );
            setConnection((prev) => (prev ? { ...prev, tabMap: updatedTabMap } : prev));
            setDb((prev) => ({ ...prev, ROLE_PERMISSIONS: savedPermissions }));
            addToast('success', 'Matriks Role & Hak Akses berhasil disimpan ke Google Sheets.');
          } catch (err) {
            handleApiError(err, 'Gagal menyimpan Matriks Role ke Google Sheets.');
            throw err;
          } finally {
            setIsSyncing(false);
          }
          return;
        }

        setDb(nextDb);
        addToast('success', 'Matriks Role & Hak Akses berhasil disimpan.');
      },
    });
  };

  // 9. Batch Excel Import into Google Sheets
  const handleCommitExcelImport = (preview: ExcelImportPreview) => {
    if (currentRole !== 'ADMIN') {
      addToast('error', 'Hanya ADMIN yang dapat melakukan import massal Excel.');
      return;
    }
    const sheetsToUpdate = preview.parsedUpdates.map((u) => u.logicalName);
    const totalRows = preview.parsedUpdates.reduce((sum, u) => sum + u.rows.length, 0);

    setConfirmConfig({
      title: `Import ${sheetsToUpdate.length} Sheet dari "${preview.fileName}"?`,
      description:
        'Data pada sheet yang cocok akan disinkronkan dan menggantikan isi sheet terkait di Google Sheets.',
      affectedSheets: sheetsToUpdate,
      details: [
        `Total Baris Data: ${totalRows} baris`,
        preview.warnings.length > 0
          ? `Terdapat ${preview.warnings.length} peringatan validasi (periksa pratinjau sebelum lanjut)`
          : 'Semua validasi struktur header & relasi lolos',
      ],
      isDestructive: true,
      confirmLabel: 'Import & Sinkronkan ke Google Sheets',
      onConfirm: async () => {
        const nextDb: DatabaseState = {
          ...db,
          specs: { ...db.specs },
        };

        for (const item of preview.parsedUpdates) {
          if (item.logicalName in SPEC_SHEET_HEADERS) {
            nextDb.specs[item.logicalName] = item.rows;
          } else {
            (nextDb as unknown as Record<string, unknown>)[item.logicalName] = item.rows;
          }
        }

        await commitSheetsUpdate(
          nextDb,
          sheetsToUpdate,
          `Import Excel selesai (${sheetsToUpdate.length} sheet disinkronkan ke Google Sheets).`
        );
      },
    });
  };

  // Cross-view navigation helpers
  const handleSendToQrPrint = (assetIds: string[]) => {
    setQrPreselectIds(assetIds);
    setActiveSection('qr');
  };

  const currentNavMeta = ALL_NAV_ITEMS.find((n) => n.id === activeSection) ?? ALL_NAV_ITEMS[0];

  return (
    <>
      {!activeSession ? (
        <AuthGate
          isCheckingStatus={isCheckingAuthStatus}
          requiresBootstrap={requiresBootstrap}
          defaultAdminUsername={defaultAdminUsername}
          appName={serverBranding.appName}
          companyName={serverBranding.companyName}
          logoUrl={serverBranding.logoUrl}
          connectedSheetTitle={scriptMeta?.title || ''}
          isSubmitting={isSubmittingAccount}
          errorMessage={authError}
          onClearError={() => setAuthError(null)}
          onBootstrapAdmin={handleBootstrapAdmin}
          onLogin={handleSimpleLogin}
          onForgotPassword={handleSimpleForgotPassword}
        />
      ) : (
        <div className="min-h-screen w-full max-w-full overflow-x-clip flex bg-[#F8FAFC] text-slate-900">
          {/* Mobile sidebar backdrop */}
          {mobileNavOpen && (
            <div
              className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden no-print"
              onClick={() => setMobileNavOpen(false)}
            />
          )}

          {/* Left Navigation Sidebar (256px Enterprise Light) */}
          <aside
            className={`no-print fixed inset-y-0 left-0 z-40 w-64 max-w-[85vw] bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
              mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            {/* Brand Header */}
            <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                {db.COMPANY_PROFILE.LOGO_URL ? (
                  <img
                    src={db.COMPANY_PROFILE.LOGO_URL}
                    alt={db.COMPANY_PROFILE.COMPANY_NAME || 'Logo'}
                    className="h-8 w-8 rounded-md border border-slate-200 object-contain bg-white p-0.5 shrink-0"
                  />
                ) : (
                  <div className="h-8 w-8 rounded-md bg-[#0F294A] flex items-center justify-center shrink-0">
                    <Building2 className="h-4 w-4 text-white" />
                  </div>
                )}
                <div className="min-w-0">
                  <div
                    className="text-sm font-semibold text-[#0F294A] tracking-tight truncate"
                    title={db.COMPANY_PROFILE.APP_NAME || serverBranding.appName || 'Sistem Inventaris Aset'}
                  >
                    {db.COMPANY_PROFILE.APP_NAME || serverBranding.appName || 'Sistem Inventaris Aset'}
                  </div>
                  <div
                    className="text-[11px] text-slate-500 truncate"
                    title={db.COMPANY_PROFILE.COMPANY_NAME || serverBranding.companyName || 'Inventaris Aset Perusahaan'}
                  >
                    {db.COMPANY_PROFILE.COMPANY_NAME || serverBranding.companyName || 'Inventaris Aset Perusahaan'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="lg:hidden p-1 text-slate-400 hover:text-slate-700"
                aria-label="Tutup menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Primary Navigation — Grouped into Ringkasan, Master Data, Transaksi Aset, Operasional & Pengaturan */}
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
              {(
                [
                  { title: null, items: OVERVIEW_NAV_ITEMS },
                  { title: 'Master Data', items: MASTER_DATA_NAV_ITEMS },
                  { title: 'Transaksi Aset', items: TRANSACTION_NAV_ITEMS },
                  { title: 'Operasional & Data', items: UTILITY_NAV_ITEMS },
                  {
                    title: 'Pengaturan',
                    items:
                      currentRole === 'ADMIN'
                        ? SETTINGS_NAV_ITEMS
                        : SETTINGS_NAV_ITEMS.filter((i) => i.id !== 'settings_integration'),
                  },
                ] as Array<{ title: string | null; items: NavItemDef[] }>
              ).map((group, groupIdx) => (
                <div
                  key={group.title ?? 'overview'}
                  className={groupIdx > 0 ? 'pt-3 border-t border-slate-200 space-y-1' : 'space-y-1'}
                >
                  {group.title && (
                    <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      {group.title}
                    </div>
                  )}
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveSection(item.id);
                          setMobileNavOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#0F294A] text-white'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.id === 'alerts' && overdueAndUrgentCount > 0 && (
                          <span
                            className={`font-mono text-xs px-1.5 py-0.5 rounded tabular-nums ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-red-100 text-red-700 font-semibold'
                            }`}
                          >
                            {overdueAndUrgentCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>

            {/* Connected Storage / Script Info — Strictly Level 1 Admin Only */}
            {currentRole === 'ADMIN' && (
              <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 space-y-1.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Koneksi Google Sheets (Admin)
                </div>
                {scriptActive ? (
                  <>
                    <div
                      className="text-xs font-semibold text-slate-800 truncate"
                      title={scriptMeta?.title || integrationSettings?.spreadsheetTitle || 'Google Sheets Terhubung'}
                    >
                      {scriptMeta?.title || integrationSettings?.spreadsheetTitle || 'Google Sheets Terhubung'}
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      {(scriptMeta?.spreadsheetUrl || integrationSettings?.spreadsheetUrl) && (
                        <a
                          href={scriptMeta?.spreadsheetUrl || integrationSettings?.spreadsheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-medium"
                        >
                          Buka Sheet
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveSection('settings_integration')}
                        className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        <FileSpreadsheet className="h-3 w-3" />
                        Atur Koneksi
                      </button>
                    </div>
                  </>
                ) : connection ? (
                  <>
                    <div className="text-xs font-semibold text-slate-800 truncate" title={connection.title}>
                      {connection.title}
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <a
                        href={connection.spreadsheetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-medium"
                      >
                        Buka Sheet
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setActiveSection('settings_integration')}
                        className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        <Repeat className="h-3 w-3" />
                        Atur
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-xs font-semibold text-slate-700 truncate">
                      Belum Terhubung
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSection('settings_integration')}
                      className="inline-flex items-center gap-1 text-xs text-[#1D4ED8] hover:underline font-medium cursor-pointer"
                    >
                      <FileSpreadsheet className="h-3 w-3" />
                      Hubungkan Google Sheets
                    </button>
                  </>
                )}
              </div>
            )}

            {/* User Profile, Role & Account Switcher Footer */}
            <div className="p-4 border-t border-slate-200 space-y-2.5 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {activeSession.photoURL ? (
                    <img
                      src={activeSession.photoURL}
                      alt={activeSession.displayName || 'User'}
                      className="h-8 w-8 rounded-full border border-slate-200 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="h-8 w-8 rounded-full bg-[#0F294A] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                      {(activeSession.displayName || activeSession.email || 'U').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {activeSession.displayName || activeSession.email || 'Pengguna'}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 truncate">
                      Role:{' '}
                      <span className="font-semibold text-[#0F294A]">
                        {currentRole === 'ADMIN' ? 'ADMIN (Lv 1)' : currentRole}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Keluar"
                  className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setShowAccountModal(true);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <Users className="h-3 w-3" />
                  <span>Ganti Akun</span>
                </button>
                {(activeSession.authType === 'local_password' ||
                  activeSession.authType === 'sheets_email') && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setShowChangePasswordModal(true);
                    }}
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Ubah Kata Sandi"
                  >
                    <KeyRound className="h-3 w-3" />
                    <span>Sandi</span>
                  </button>
                )}
              </div>
              {currentRole === 'ADMIN' && pendingPasswordResetCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveSection('settings_users')}
                  className="w-full text-left px-2.5 py-1.5 rounded bg-amber-50 border border-amber-200 text-[11px] font-medium text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
                >
                  {pendingPasswordResetCount} permintaan reset kata sandi menunggu
                </button>
              )}
            </div>
          </aside>

          {/* Main Workspace Area */}
          <div className="flex-1 flex flex-col min-w-0 w-full max-w-full">
            {/* Single-row Contextual Top Bar */}
            <header className="no-print h-14 sm:h-16 bg-white border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-20 shrink-0 min-w-0">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 shrink-0"
                  aria-label="Buka menu navigasi"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <h1 className="text-sm sm:text-base lg:text-lg font-semibold text-slate-900 tracking-tight truncate">
                    {currentNavMeta.breadcrumb}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleReloadFromSheets}
                  disabled={isSyncing}
                  title="Sinkron Ulang"
                  aria-label="Sinkron Ulang"
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 min-h-[38px] text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`h-4 w-4 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span className="hidden md:inline">Sinkron Ulang</span>
                </button>

                {canWrite && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAsset(null);
                      setShowAssetForm(true);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 min-h-[38px] text-xs sm:text-sm font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#173A66] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-4 w-4 shrink-0" />
                    <span className="sm:hidden">Aset</span>
                    <span className="hidden sm:inline">Penambahan Aset</span>
                  </button>
                )}
              </div>
            </header>

            {/* Active Workspace View */}
            <main className="flex-1 p-3 sm:p-5 lg:p-6 max-w-[1600px] w-full mx-auto min-w-0">
              {currentRole === 'ADMIN' && newlyCreatedBanner && connection && (
                <div className="no-print mb-5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs text-slate-800 min-w-0">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900">
                        Database Google Sheets (41 Sheet) berhasil dibuat otomatis di akun Anda.
                      </div>
                      <div className="text-slate-600 mt-0.5 break-all">
                        Spreadsheet ID:{' '}
                        <span className="font-mono text-slate-800 select-all">
                          {connection.spreadsheetId}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={connection.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0F294A] text-white text-xs font-medium hover:bg-[#173A66] transition-colors whitespace-nowrap"
                    >
                      <span>Buka di Google Sheets</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setNewlyCreatedBanner(false)}
                      className="p-1 text-slate-500 hover:text-slate-800"
                      aria-label="Tutup pemberitahuan"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {activeSection === 'dashboard' && (
                <DashboardView
                  db={db}
                  alerts={alerts}
                  canWrite={canWrite}
                  onSelectAsset={(id) => setSelectedAssetId(id)}
                  onEditAsset={(asset) => {
                    setEditingAsset(asset);
                    setShowAssetForm(true);
                  }}
                  onSendToQrPrint={handleSendToQrPrint}
                  onNavigateAlerts={() => setActiveSection('alerts')}
                />
              )}

              {activeSection === 'tx_add' && (
                <AssetAdditionView
                  db={db}
                  canWrite={canWrite}
                  onOpenNewAssetModal={() => {
                    setEditingAsset(null);
                    setShowAssetForm(true);
                  }}
                  onAddQuantity={handleAddAssetQuantity}
                  onSelectAsset={(id) => setSelectedAssetId(id)}
                  onEditAsset={(asset) => {
                    setEditingAsset(asset);
                    setShowAssetForm(true);
                  }}
                  onUpdateAdditionHistory={handleUpdateAdditionHistory}
                  onDeleteHistory={handleDeleteAssetHistoryEntry}
                />
              )}

              {activeSection === 'tx_reduce' && (
                <AssetReductionView
                  db={db}
                  canWrite={canWrite}
                  onReduceAsset={handleReduceAsset}
                  onSelectAsset={(id) => setSelectedAssetId(id)}
                  onDeleteHistory={handleDeleteAssetHistoryEntry}
                />
              )}

              {activeSection === 'tx_transfer' && (
                <AssetTransferView
                  db={db}
                  canMutate={canMutate}
                  canWrite={canWrite}
                  onTransferAssets={handleTransferAssetsLocation}
                  onSelectAsset={(id) => setSelectedAssetId(id)}
                  onDeleteAsset={handleDeleteAsset}
                  onDeleteHistory={handleDeleteLocationTransferEntry}
                />
              )}

              {activeSection === 'alerts' && (
                <AlertsView
                  alerts={alerts}
                  onSelectAsset={(id) => setSelectedAssetId(id)}
                />
              )}

              {activeSection === 'report_category' && (
                <CategoryReportView
                  db={db}
                  currentUserName={activeSession.displayName || activeSession.email}
                  onSelectAsset={(id) => setSelectedAssetId(id)}
                  onPrintQrAssets={handleSendToQrPrint}
                />
              )}

              {activeSection === 'qr' && (
                <QrCenterView
                  db={db}
                  preselectedAssetIds={qrPreselectIds}
                  onSelectAsset={(id) => setSelectedAssetId(id)}
                />
              )}

              {(activeSection === 'master_categories' ||
                activeSection === 'master_subcategories' ||
                activeSection === 'master_locations' ||
                activeSection === 'master_departments' ||
                activeSection === 'master_statuses' ||
                activeSection === 'master_conditions' ||
                activeSection === 'master_employees') && (
                <MasterDataView
                  db={db}
                  role={currentRole}
                  canManageMaster={canManageMaster}
                  activeTab={
                    activeSection === 'master_subcategories'
                      ? 'subcategories'
                      : activeSection === 'master_locations'
                        ? 'locations'
                        : activeSection === 'master_departments'
                          ? 'departments'
                          : activeSection === 'master_statuses'
                            ? 'statuses'
                            : activeSection === 'master_conditions'
                              ? 'conditions'
                              : activeSection === 'master_employees'
                                ? 'employees'
                                : 'categories'
                  }
                  onTabChange={(nextTab: MasterTab) => {
                    if (nextTab === 'subcategories') setActiveSection('master_subcategories');
                    else if (nextTab === 'locations') setActiveSection('master_locations');
                    else if (nextTab === 'departments') setActiveSection('master_departments');
                    else if (nextTab === 'statuses') setActiveSection('master_statuses');
                    else if (nextTab === 'conditions') setActiveSection('master_conditions');
                    else if (nextTab === 'employees') setActiveSection('master_employees');
                    else setActiveSection('master_categories');
                  }}
                  onSaveCategory={handleSaveCategory}
                  onDeleteCategory={handleDeleteCategory}
                  onSaveSubcategory={handleSaveSubcategory}
                  onDeleteSubcategory={handleDeleteSubcategory}
                  onSaveLocation={handleSaveLocation}
                  onDeleteLocation={handleDeleteLocation}
                  onSaveDepartment={handleSaveDepartment}
                  onDeleteDepartment={handleDeleteDepartment}
                  onSaveAssetStatus={handleSaveAssetStatus}
                  onDeleteAssetStatus={handleDeleteAssetStatus}
                  onSaveAssetCondition={handleSaveAssetCondition}
                  onDeleteAssetCondition={handleDeleteAssetCondition}
                  onSaveEmployee={handleSaveEmployee}
                  onDeleteEmployee={handleDeleteEmployee}
                />
              )}

              {activeSection === 'history' && (
                <HistoryAuditView
                  db={db}
                  onSelectAsset={(id) => setSelectedAssetId(id)}
                />
              )}

              {activeSection === 'export_template' && (
                <ExportTemplateView
                  db={db}
                  onExportSuccess={(msg) => addToast('success', msg)}
                />
              )}

              {activeSection === 'excel' && (
                <ExcelSyncView
                  db={db}
                  role={currentRole}
                  onCommitImport={handleCommitExcelImport}
                  onOpenExportTemplate={() => setActiveSection('export_template')}
                />
              )}

              {(activeSection === 'settings_company' ||
                activeSection === 'settings_roles' ||
                activeSection === 'settings_users' ||
                activeSection === 'settings_integration') && (
                <SettingsView
                  db={db}
                  role={currentRole}
                  activeTab={
                    activeSection === 'settings_roles'
                      ? 'roles'
                      : activeSection === 'settings_users'
                        ? 'users'
                        : activeSection === 'settings_integration' && currentRole === 'ADMIN'
                          ? 'integration'
                          : 'company'
                  }
                  onTabChange={(nextTab: SettingsTab) => {
                    if (nextTab === 'roles') setActiveSection('settings_roles');
                    else if (nextTab === 'users') setActiveSection('settings_users');
                    else if (nextTab === 'integration' && currentRole === 'ADMIN')
                      setActiveSection('settings_integration');
                    else setActiveSection('settings_company');
                  }}
                  currentUserEmail={activeSession.email}
                  integrationSettings={currentRole === 'ADMIN' ? integrationSettings : null}
                  isLoadingIntegration={isLoadingIntegration}
                  isSavingIntegration={isSavingIntegration}
                  isTestingIntegration={isTestingIntegration}
                  oauthUserEmail={currentRole === 'ADMIN' ? user?.email || null : null}
                  hasOauthSheetsAccess={currentRole === 'ADMIN' ? hasSheetsAccess : false}
                  oauthConnection={currentRole === 'ADMIN' ? connection : null}
                  isLoggingInOauth={isLoggingIn}
                  isConnectingOauthSheet={isConnectingSheet}
                  recentSpreadsheetId={recentSpreadsheetId}
                  onSaveCompanyProfile={handleSaveCompanyProfile}
                  onSaveRolePermissions={handleSaveRolePermissions}
                  onSaveUser={handleSaveUser}
                  onToggleUserActive={handleToggleUserActive}
                  onAdminResetUserPassword={handleAdminResetUserPassword}
                  onSaveIntegrationSettings={handleSaveIntegrationSettings}
                  onTestAndLoadScript={handleTestAndLoadScript}
                  onPushAllDataToScript={handlePushAllDataToScript}
                  onGoogleOauthConnect={handleGoogleLogin}
                  onCreateOauthSpreadsheet={handleCreateNewSpreadsheet}
                  onConnectOauthSpreadsheet={handleConnectSpreadsheet}
                  onDisconnectOauthSpreadsheet={() => {
                    setConnection(null);
                    setNewlyCreatedBanner(false);
                    addToast('info', 'Koneksi OAuth Google Spreadsheet diputus.');
                  }}
                />
              )}
            </main>
          </div>

          {/* Create / Edit Dynamic 25-Category Asset Modal */}
          {showAssetForm && (
            <AssetFormModal
              db={db}
              editingAsset={editingAsset}
              onClose={() => {
                setShowAssetForm(false);
                setEditingAsset(null);
              }}
              onSubmit={handleSaveAsset}
            />
          )}

          {/* 6-Tab Asset Inspector Drawer */}
          <AssetDetailDrawer
            assetId={selectedAssetId}
            db={db}
            role={currentRole}
            onClose={() => setSelectedAssetId(null)}
            onEditAsset={(asset) => {
              setEditingAsset(asset);
              setShowAssetForm(true);
            }}
            onQuickMutateLocation={handleQuickMutateLocation}
            onQuickMutateAssignment={handleQuickMutateAssignment}
            onQuickMutateStatus={handleQuickMutateStatus}
            onAddRelation={handleAddRelation}
            onRemoveRelation={handleRemoveRelation}
            onAddDocument={handleAddDocument}
            onToggleVerifyDocument={handleToggleVerifyDocument}
            onDeactivateDocument={handleDeactivateDocument}
            onAddPhoto={handleAddPhoto}
            onSetPrimaryPhoto={handleSetPrimaryPhoto}
            onDeactivatePhoto={handleDeactivatePhoto}
            onPrintSingleQr={(id) => {
              setSelectedAssetId(null);
              handleSendToQrPrint([id]);
            }}
          />
        </div>
      )}

      {/* Account Switcher & Change Password Modals */}
      {activeSession && (
        <AccountSwitcherModal
          isOpen={showAccountModal}
          activeSession={activeSession}
          users={db.USERS}
          isSubmitting={isSubmittingAccount}
          errorMessage={authError}
          onClearError={() => setAuthError(null)}
          onClose={() => setShowAccountModal(false)}
          onLogin={handleSimpleLogin}
          onForgotPassword={handleSimpleForgotPassword}
        />
      )}

      {activeSession &&
        (activeSession.authType === 'local_password' ||
          activeSession.authType === 'sheets_email') && (
          <ChangePasswordModal
            isOpen={showChangePasswordModal || Boolean(activeSession.mustChangePassword)}
            email={activeSession.email}
            forceChange={Boolean(activeSession.mustChangePassword)}
            isSubmitting={isSubmittingAccount}
            errorMessage={authError}
            onClearError={() => setAuthError(null)}
            onClose={() => setShowChangePasswordModal(false)}
            onSubmit={handleSimpleChangePassword}
          />
        )}

      {/* Mandatory Confirmation Modal before any Google Sheets write/mutation */}
      <ConfirmModal config={confirmConfig} onClose={() => setConfirmConfig(null)} />

      {/* Non-blocking Toast Notifications */}
      {toasts.length > 0 && (
        <div className="no-print fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-md border px-4 py-3 text-sm shadow-lg bg-white ${
                toast.type === 'error'
                  ? 'border-red-200 text-red-800'
                  : toast.type === 'success'
                    ? 'border-emerald-200 text-slate-800'
                    : 'border-slate-200 text-slate-800'
              }`}
            >
              {toast.type === 'error' ? (
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
              ) : toast.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <Info className="h-4 w-4 text-[#1D4ED8] shrink-0 mt-0.5" />
              )}
              <span className="flex-1 text-xs leading-relaxed">{toast.message}</span>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
