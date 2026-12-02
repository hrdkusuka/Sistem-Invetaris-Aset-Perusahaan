import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  IntegrationConnectionMode,
  IntegrationSettingsSummary,
  UserCredentialRecord,
  UserRecord,
  UserRole,
} from '../types/inventory';

const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Strictly kept in JS memory only — NEVER stored in localStorage/sessionStorage
let inMemoryAccessToken: string | null = null;

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function clearAccessToken(): void {
  inMemoryAccessToken = null;
}

function buildGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.addScope(SHEETS_SCOPE);
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

/**
 * Optional Google OAuth sign-in triggered ONLY by Level 1 Admin inside Pengaturan
 * when using direct Google Sheets API mode.
 */
export async function googleSignIn(): Promise<{ user: User; accessToken: string }> {
  const provider = buildGoogleProvider();
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken;

  if (!accessToken) {
    throw new Error(
      'Token akses Google Sheets tidak diperoleh. Pastikan izin akses Google Sheets disetujui.'
    );
  }

  inMemoryAccessToken = accessToken;
  return { user: result.user, accessToken };
}

export async function logout(): Promise<void> {
  inMemoryAccessToken = null;
  try {
    await signOut(auth);
  } catch {
    // ignore if firebase auth was not used
  }
}

export function initAuth(
  callback: (payload: { user: User | null; hasSheetsToken: boolean }) => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    callback({ user, hasSheetsToken: Boolean(inMemoryAccessToken) });
  });
}

// ============================================================================
// Simple Username & Password Auth + Level 1 Admin Token/Script Settings API
// ============================================================================

export interface AppAuthStatusResponse {
  requiresBootstrap: boolean;
  defaultAdminUsername: string;
  branding?: {
    appName: string;
    companyName: string;
    logoUrl: string;
  };
  integration: {
    connectionMode: IntegrationConnectionMode;
    scriptConfigured: boolean;
    spreadsheetIdConfigured: boolean;
    spreadsheetTitle?: string;
    spreadsheetUrl?: string;
  };
}

export interface SheetsAuthUserResponse {
  sessionToken: string;
  user: {
    userId: string;
    email: string;
    displayName: string;
    role: UserRole;
    mustChangePassword: boolean;
  };
  users: UserRecord[];
  credentials: UserCredentialRecord[];
  integration?: {
    connectionMode: IntegrationConnectionMode;
    scriptConfigured: boolean;
    spreadsheetIdConfigured: boolean;
    spreadsheetTitle?: string;
    spreadsheetUrl?: string;
  };
}

async function serverApiFetch<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT';
    body?: Record<string, unknown>;
    bearerToken?: string | null;
    sessionToken?: string | null;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.bearerToken) {
    headers.Authorization = `Bearer ${options.bearerToken}`;
  }
  if (options.sessionToken) {
    headers['X-Session-Token'] = options.sessionToken;
  }

  const res = await fetch(path, {
    method: options.method ?? 'POST',
    headers,
    body: options.method === 'GET' ? undefined : JSON.stringify(options.body ?? {}),
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;

  if (res.status === 401 && data.error === 'TOKEN_EXPIRED') {
    throw new Error('TOKEN_EXPIRED');
  }

  if (!res.ok) {
    throw new Error(
      typeof data.error === 'string' && data.error
        ? data.error
        : `Terjadi kesalahan server (HTTP ${res.status}).`
    );
  }

  return data as T;
}

export async function getAppAuthStatus(): Promise<AppAuthStatusResponse> {
  return serverApiFetch<AppAuthStatusResponse>('/api/auth/status', { method: 'GET' });
}

export async function bootstrapAdminAccount(
  username: string,
  displayName: string,
  password: string
): Promise<SheetsAuthUserResponse> {
  return serverApiFetch<SheetsAuthUserResponse>('/api/auth/bootstrap-admin', {
    method: 'POST',
    body: { username, displayName, password },
  });
}

export async function loginWithUsernamePassword(
  username: string,
  password: string
): Promise<SheetsAuthUserResponse> {
  return serverApiFetch<SheetsAuthUserResponse>('/api/auth/login', {
    method: 'POST',
    body: { username, password },
  });
}

export async function requestForgotPassword(
  username: string,
  note?: string
): Promise<{ ok: boolean; message: string }> {
  return serverApiFetch<{ ok: boolean; message: string }>('/api/auth/forgot-password', {
    method: 'POST',
    body: { username, note: note ?? '' },
  });
}

export async function changeAccountPassword(
  sessionToken: string,
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; credentials: UserCredentialRecord[] }> {
  return serverApiFetch<{ ok: boolean; credentials: UserCredentialRecord[] }>(
    '/api/auth/change-password',
    {
      method: 'POST',
      bearerToken: sessionToken,
      body: { currentPassword, newPassword },
    }
  );
}

export async function syncServerUsersMirror(
  sessionToken: string,
  users: UserRecord[],
  credentials: UserCredentialRecord[]
): Promise<{ ok: boolean }> {
  return serverApiFetch<{ ok: boolean }>('/api/auth/admin/sync-users', {
    method: 'POST',
    bearerToken: sessionToken,
    body: { users, credentials },
  });
}

export async function hashPasswordOnServer(
  password: string,
  sessionToken?: string | null
): Promise<string> {
  const bearer = sessionToken || getAccessToken();
  if (!bearer) {
    throw new Error('Sesi tidak ditemukan. Silakan masuk ulang.');
  }
  const res = await serverApiFetch<{ passwordHash: string }>('/api/auth/hash-password', {
    method: 'POST',
    bearerToken: bearer,
    body: { password },
  });
  return res.passwordHash;
}

// ============================================================================
// Level 1 Admin Only: Token / Script & Connection Settings API
// ============================================================================

export async function getIntegrationSettings(
  sessionToken: string
): Promise<IntegrationSettingsSummary> {
  return serverApiFetch<IntegrationSettingsSummary>('/api/settings/integration', {
    method: 'GET',
    bearerToken: sessionToken,
  });
}

export async function saveIntegrationSettings(
  sessionToken: string,
  payload: {
    scriptUrl: string;
    scriptToken?: string;
    clearToken?: boolean;
    spreadsheetId?: string;
    connectionMode?: IntegrationConnectionMode;
  }
): Promise<{ ok: boolean; settings: IntegrationSettingsSummary }> {
  return serverApiFetch<{ ok: boolean; settings: IntegrationSettingsSummary }>(
    '/api/settings/integration',
    {
      method: 'PUT',
      bearerToken: sessionToken,
      body: payload,
    }
  );
}

export async function testIntegrationScript(sessionToken: string): Promise<{
  ok: boolean;
  spreadsheetTitle: string;
  spreadsheetId: string;
  spreadsheetUrl: string;
  sheetCount: number;
  message: string;
}> {
  return serverApiFetch('/api/settings/integration/test', {
    method: 'POST',
    bearerToken: sessionToken,
    body: {},
  });
}

export async function loadDatabaseViaScript(sessionToken: string): Promise<{
  ok: boolean;
  spreadsheetTitle: string;
  spreadsheetId: string;
  spreadsheetUrl: string;
  sheets: Record<string, string[][]>;
}> {
  return serverApiFetch('/api/sheets-script/load', {
    method: 'POST',
    bearerToken: sessionToken,
    body: {},
  });
}

export async function syncSheetsViaScript(
  sessionToken: string,
  updates: Array<{ tabName: string; headers: string[]; rows: Array<Record<string, unknown>> }>
): Promise<{ ok: boolean }> {
  return serverApiFetch('/api/sheets-script/sync', {
    method: 'POST',
    bearerToken: sessionToken,
    body: { updates },
  });
}

// ============================================================================
// Direct OAuth Google Sheets Auth Helpers (kept for optional OAuth Admin mode)
// ============================================================================

async function oauthSheetsApiFetch<T>(
  path: string,
  body: Record<string, unknown>,
  sessionToken?: string
): Promise<T> {
  const accessToken = getAccessToken();
  if (!accessToken) {
    throw new Error('TOKEN_EXPIRED');
  }
  return serverApiFetch<T>(path, {
    method: 'POST',
    bearerToken: accessToken,
    sessionToken,
    body,
  });
}

export async function sheetsEmailLogin(
  spreadsheetId: string,
  email: string,
  password: string
): Promise<SheetsAuthUserResponse> {
  return oauthSheetsApiFetch<SheetsAuthUserResponse>('/api/auth/sheets-login', {
    spreadsheetId,
    email,
    password,
  });
}

export async function sheetsEmailRegister(
  spreadsheetId: string,
  displayName: string,
  email: string,
  password: string
): Promise<SheetsAuthUserResponse> {
  return oauthSheetsApiFetch<SheetsAuthUserResponse>('/api/auth/sheets-register', {
    spreadsheetId,
    displayName,
    email,
    password,
  });
}

export async function sheetsForgotPassword(
  spreadsheetId: string,
  email: string,
  note?: string
): Promise<{ ok: boolean; message: string; credentials: UserCredentialRecord[] }> {
  return oauthSheetsApiFetch<{ ok: boolean; message: string; credentials: UserCredentialRecord[] }>(
    '/api/auth/sheets-forgot-password',
    {
      spreadsheetId,
      email,
      note: note ?? '',
    }
  );
}

export async function sheetsChangePassword(
  sessionToken: string,
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; credentials: UserCredentialRecord[] }> {
  return oauthSheetsApiFetch<{ ok: boolean; credentials: UserCredentialRecord[] }>(
    '/api/auth/sheets-change-password',
    {
      currentPassword,
      newPassword,
    },
    sessionToken
  );
}
