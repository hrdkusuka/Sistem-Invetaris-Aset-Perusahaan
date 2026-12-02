import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const SHEETS_BASE_URL = 'https://sheets.googleapis.com/v4/spreadsheets';

const USERS_SHEET_NAME = 'USERS';
const USERS_HEADERS = [
  'USER_ID',
  'USERNAME',
  'EMPLOYEE_ID',
  'USER_STATUS',
  'IS_ACTIVE',
  'CREATED_AT',
  'CREATED_BY',
  'UPDATED_AT',
  'UPDATED_BY',
];

const USER_CREDENTIALS_SHEET_NAME = 'USER_CREDENTIALS';
const USER_CREDENTIALS_HEADERS = [
  'USER_ID',
  'EMAIL',
  'DISPLAY_NAME',
  'PASSWORD_HASH',
  'RESET_STATUS',
  'RESET_REQUESTED_AT',
  'RESET_NOTE',
  'MUST_CHANGE_PASSWORD',
  'UPDATED_AT',
  'UPDATED_BY',
];

const ADMIN_ONLY_SHEETS = new Set([
  'USERS',
  'USER_CREDENTIALS',
  'COMPANY_PROFILE',
  'ROLE_PERMISSIONS',
]);

const SPREADSHEET_ID_REGEX = /^[a-zA-Z0-9-_]{10,128}$/;
const USERNAME_REGEX = /^[a-zA-Z0-9._@+-]{3,160}$/;

// Ephemeral fallback ensures no hardcoded secret while keeping HMAC signing secure across requests
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

interface SessionPayload {
  userId: string;
  email: string; // username or email identifier
  displayName: string;
  role: 'ADMIN' | 'STAFF' | 'VIEWER';
  spreadsheetId: string;
  exp: number;
}

interface IntegrationConfigState {
  connectionMode: 'script' | 'oauth' | 'local';
  scriptUrl: string;
  scriptToken: string;
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
}

interface ClaimedAdminState {
  userId: string;
  username: string;
  displayName: string;
  passwordHash: string;
  claimedAt: string;
}

// Server-side SQLite store for salted scrypt hashes & user roster only
// (NEVER stores plaintext passwords, API keys, or GOOGLE_APPS_SCRIPT_TOKEN on disk)
const AUTH_DB_DIR = path.resolve(process.cwd(), '.data');
const AUTH_DB_PATH = path.resolve(AUTH_DB_DIR, 'auth.sqlite');
const WORKSPACE_INTEGRATION_CONFIG_PATH = path.resolve(process.cwd(), 'integration-config.json');

interface WorkspaceIntegrationFile {
  connectionMode?: 'script' | 'oauth' | 'local';
  scriptUrl?: string;
  spreadsheetId?: string;
  spreadsheetTitle?: string;
  spreadsheetUrl?: string;
  appName?: string;
  companyName?: string;
}

function loadWorkspaceIntegrationFile(): WorkspaceIntegrationFile | null {
  try {
    if (!fs.existsSync(WORKSPACE_INTEGRATION_CONFIG_PATH)) return null;
    const raw = fs.readFileSync(WORKSPACE_INTEGRATION_CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw) as WorkspaceIntegrationFile;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch (err) {
    console.warn('Workspace integration config load skipped:', err instanceof Error ? err.message : err);
    return null;
  }
}

function persistWorkspaceIntegrationFile(): void {
  try {
    // Strictly non-secret endpoint metadata & branding only (NEVER writes tokens or credentials)
    const payload: WorkspaceIntegrationFile = {
      connectionMode: integrationConfig.connectionMode,
      scriptUrl: integrationConfig.scriptUrl,
      spreadsheetId: integrationConfig.spreadsheetId,
      spreadsheetTitle: integrationConfig.spreadsheetTitle,
      spreadsheetUrl: integrationConfig.spreadsheetUrl,
      appName: appBranding.appName,
      companyName: appBranding.companyName,
    };
    fs.writeFileSync(WORKSPACE_INTEGRATION_CONFIG_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  } catch {
    // Ignore write failures on read-only deployment filesystems
  }
}

let authDb: DatabaseSync | null = null;
try {
  fs.mkdirSync(AUTH_DB_DIR, { recursive: true, mode: 0o700 });
  authDb = new DatabaseSync(AUTH_DB_PATH);
  authDb.exec(`
    CREATE TABLE IF NOT EXISTS claimed_admin (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      user_id TEXT NOT NULL,
      username TEXT NOT NULL,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      claimed_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS auth_users (
      user_id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      employee_id TEXT NOT NULL,
      user_status TEXT NOT NULL,
      is_active TEXT NOT NULL,
      created_at TEXT NOT NULL,
      created_by TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      updated_by TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS auth_credentials (
      email TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      reset_status TEXT NOT NULL,
      reset_requested_at TEXT NOT NULL,
      reset_note TEXT NOT NULL,
      must_change_password TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      updated_by TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_integration (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      connection_mode TEXT NOT NULL,
      script_url TEXT NOT NULL,
      spreadsheet_id TEXT NOT NULL,
      spreadsheet_title TEXT NOT NULL,
      spreadsheet_url TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      updated_by TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_branding (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      app_name TEXT NOT NULL,
      company_name TEXT NOT NULL,
      logo_url TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  try {
    fs.chmodSync(AUTH_DB_PATH, 0o600);
  } catch {
    // ignore chmod failures on restricted filesystems
  }
} catch (err) {
  console.warn('Auth SQLite initialization skipped:', err instanceof Error ? err.message : err);
  authDb = null;
}

// Runtime state hydrated immediately from SQLite (survives dev server restarts)
let claimedAdmin: ClaimedAdminState | null = null;
let serverUsersMirror: Array<Record<string, string>> = [];
let serverCredentialsMirror: Array<Record<string, string>> = [];
let remoteUsersHydratedOnce = false;
let appBranding: { appName: string; companyName: string; logoUrl: string } = {
  appName: 'Sistem Inventaris Aset',
  companyName: '',
  logoUrl: '',
};

function loadAuthStoreFromDisk(): void {
  if (!authDb) return;
  try {
    const adminRow = authDb
      .prepare(
        'SELECT user_id, username, display_name, password_hash, claimed_at FROM claimed_admin WHERE id = 1'
      )
      .get() as
      | {
          user_id: string;
          username: string;
          display_name: string;
          password_hash: string;
          claimed_at: string;
        }
      | undefined;

    if (adminRow && adminRow.password_hash.startsWith('scrypt$')) {
      claimedAdmin = {
        userId: adminRow.user_id,
        username: adminRow.username,
        displayName: adminRow.display_name,
        passwordHash: adminRow.password_hash,
        claimedAt: adminRow.claimed_at,
      };
    }

    const userRows = authDb
      .prepare(
        'SELECT user_id, username, employee_id, user_status, is_active, created_at, created_by, updated_at, updated_by FROM auth_users'
      )
      .all() as Array<Record<string, string>>;

    serverUsersMirror = userRows.map((r) => ({
      USER_ID: String(r.user_id ?? ''),
      USERNAME: String(r.username ?? ''),
      EMPLOYEE_ID: String(r.employee_id ?? ''),
      USER_STATUS: String(r.user_status ?? ''),
      IS_ACTIVE: String(r.is_active ?? 'True'),
      CREATED_AT: String(r.created_at ?? ''),
      CREATED_BY: String(r.created_by ?? ''),
      UPDATED_AT: String(r.updated_at ?? ''),
      UPDATED_BY: String(r.updated_by ?? ''),
    }));

    const credRows = authDb
      .prepare(
        'SELECT email, user_id, display_name, password_hash, reset_status, reset_requested_at, reset_note, must_change_password, updated_at, updated_by FROM auth_credentials'
      )
      .all() as Array<Record<string, string>>;

    serverCredentialsMirror = credRows.map((r) => ({
      USER_ID: String(r.user_id ?? ''),
      EMAIL: String(r.email ?? ''),
      DISPLAY_NAME: String(r.display_name ?? ''),
      PASSWORD_HASH: String(r.password_hash ?? ''),
      RESET_STATUS: String(r.reset_status ?? 'NONE'),
      RESET_REQUESTED_AT: String(r.reset_requested_at ?? ''),
      RESET_NOTE: String(r.reset_note ?? ''),
      MUST_CHANGE_PASSWORD: String(r.must_change_password ?? 'False'),
      UPDATED_AT: String(r.updated_at ?? ''),
      UPDATED_BY: String(r.updated_by ?? ''),
    }));
  } catch (err) {
    console.warn('Auth SQLite load error:', err instanceof Error ? err.message : err);
  }
}

function loadIntegrationFromDisk(): Partial<IntegrationConfigState> | null {
  if (!authDb) return null;
  try {
    const row = authDb
      .prepare(
        'SELECT connection_mode, script_url, spreadsheet_id, spreadsheet_title, spreadsheet_url FROM app_integration WHERE id = 1'
      )
      .get() as
      | {
          connection_mode: string;
          script_url: string;
          spreadsheet_id: string;
          spreadsheet_title: string;
          spreadsheet_url: string;
        }
      | undefined;
    if (!row) return null;
    const mode =
      row.connection_mode === 'script' || row.connection_mode === 'oauth' || row.connection_mode === 'local'
        ? row.connection_mode
        : row.script_url
          ? 'script'
          : 'local';
    return {
      connectionMode: mode,
      scriptUrl: String(row.script_url || ''),
      spreadsheetId: String(row.spreadsheet_id || ''),
      spreadsheetTitle: String(row.spreadsheet_title || ''),
      spreadsheetUrl: String(row.spreadsheet_url || ''),
    };
  } catch (err) {
    console.warn('Integration SQLite load error:', err instanceof Error ? err.message : err);
    return null;
  }
}

function persistIntegrationStore(updatedBy = 'SYSTEM'): void {
  if (!authDb) return;
  try {
    // Only non-secret endpoint metadata is stored on disk; scriptToken stays strictly in env/memory.
    authDb
      .prepare(
        `INSERT INTO app_integration
         (id, connection_mode, script_url, spreadsheet_id, spreadsheet_title, spreadsheet_url, updated_at, updated_by)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           connection_mode = excluded.connection_mode,
           script_url = excluded.script_url,
           spreadsheet_id = excluded.spreadsheet_id,
           spreadsheet_title = excluded.spreadsheet_title,
           spreadsheet_url = excluded.spreadsheet_url,
           updated_at = excluded.updated_at,
           updated_by = excluded.updated_by`
      )
      .run(
        integrationConfig.connectionMode,
        integrationConfig.scriptUrl,
        integrationConfig.spreadsheetId,
        integrationConfig.spreadsheetTitle,
        integrationConfig.spreadsheetUrl,
        nowJakartaTimestamp(),
        updatedBy
      );
    persistWorkspaceIntegrationFile();
  } catch (err) {
    console.warn('Integration SQLite persist error:', err instanceof Error ? err.message : err);
  }
}

function sanitizeBrandingLogoUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 65000) return '';
  if (trimmed.startsWith('data:image/png;base64,') || trimmed.startsWith('data:image/jpeg;base64,') || trimmed.startsWith('data:image/webp;base64,')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return parsed.toString();
  } catch {
    // ignore invalid URL
  }
  return '';
}

function loadBrandingFromDisk(): void {
  const wsConfig = loadWorkspaceIntegrationFile();
  if (wsConfig) {
    appBranding = {
      appName: String(wsConfig.appName || '').trim() || appBranding.appName || 'Sistem Inventaris Aset',
      companyName: String(wsConfig.companyName || '').trim() || appBranding.companyName,
      logoUrl: appBranding.logoUrl,
    };
  }
  if (!authDb) return;
  try {
    const row = authDb
      .prepare('SELECT app_name, company_name, logo_url FROM app_branding WHERE id = 1')
      .get() as { app_name: string; company_name: string; logo_url: string } | undefined;
    if (row) {
      appBranding = {
        appName: String(row.app_name || '').trim() || appBranding.appName || 'Sistem Inventaris Aset',
        companyName: String(row.company_name || '').trim() || appBranding.companyName,
        logoUrl: sanitizeBrandingLogoUrl(String(row.logo_url || '')),
      };
    }
  } catch (err) {
    console.warn('Branding SQLite load error:', err instanceof Error ? err.message : err);
  }
}

function persistBrandingStore(): void {
  if (authDb) {
    try {
      authDb
        .prepare(
          `INSERT INTO app_branding (id, app_name, company_name, logo_url, updated_at)
           VALUES (1, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             app_name = excluded.app_name,
             company_name = excluded.company_name,
             logo_url = excluded.logo_url,
             updated_at = excluded.updated_at`
        )
        .run(appBranding.appName, appBranding.companyName, appBranding.logoUrl, nowJakartaTimestamp());
    } catch (err) {
      console.warn('Branding SQLite persist error:', err instanceof Error ? err.message : err);
    }
  }
  persistWorkspaceIntegrationFile();
}

function updateBrandingFromProfileRecords(records: Array<Record<string, unknown>>): void {
  const kv = new Map<string, string>();
  for (const r of records) {
    const k = String(r?.SETTING_KEY ?? '').trim();
    if (k) kv.set(k, String(r?.SETTING_VALUE ?? '').trim());
  }
  if (!kv.has('APP_NAME') && !kv.has('COMPANY_NAME') && !kv.has('LOGO_URL')) return;
  const nextApp = kv.get('APP_NAME') || appBranding.appName || 'Sistem Inventaris Aset';
  const nextCompany = kv.has('COMPANY_NAME') ? kv.get('COMPANY_NAME') || '' : appBranding.companyName;
  const nextLogo = kv.has('LOGO_URL') ? sanitizeBrandingLogoUrl(kv.get('LOGO_URL') || '') : appBranding.logoUrl;
  appBranding = {
    appName: nextApp.slice(0, 120),
    companyName: nextCompany.slice(0, 160),
    logoUrl: nextLogo,
  };
  persistBrandingStore();
}

loadBrandingFromDisk();

function persistAuthStore(): void {
  if (!authDb) return;
  try {
    authDb.exec('BEGIN');
    try {
      if (claimedAdmin) {
        authDb
          .prepare(
            `INSERT INTO claimed_admin (id, user_id, username, display_name, password_hash, claimed_at)
             VALUES (1, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET
               user_id = excluded.user_id,
               username = excluded.username,
               display_name = excluded.display_name,
               password_hash = excluded.password_hash,
               claimed_at = excluded.claimed_at`
          )
          .run(
            claimedAdmin.userId,
            claimedAdmin.username,
            claimedAdmin.displayName,
            claimedAdmin.passwordHash,
            claimedAdmin.claimedAt
          );
      }

      authDb.prepare('DELETE FROM auth_users').run();
      const insertUser = authDb.prepare(
        `INSERT OR REPLACE INTO auth_users
         (user_id, username, employee_id, user_status, is_active, created_at, created_by, updated_at, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const u of serverUsersMirror) {
        if (!u.USER_ID && !u.USERNAME) continue;
        insertUser.run(
          String(u.USER_ID || u.USERNAME),
          String(u.USERNAME || ''),
          String(u.EMPLOYEE_ID || ''),
          String(u.USER_STATUS || 'VIEWER'),
          String(u.IS_ACTIVE || 'True'),
          String(u.CREATED_AT || ''),
          String(u.CREATED_BY || ''),
          String(u.UPDATED_AT || ''),
          String(u.UPDATED_BY || '')
        );
      }

      authDb.prepare('DELETE FROM auth_credentials').run();
      const insertCred = authDb.prepare(
        `INSERT OR REPLACE INTO auth_credentials
         (email, user_id, display_name, password_hash, reset_status, reset_requested_at, reset_note, must_change_password, updated_at, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const c of serverCredentialsMirror) {
        const emailKey = String(c.EMAIL || '').trim().toLowerCase();
        if (!emailKey) continue;
        insertCred.run(
          emailKey,
          String(c.USER_ID || ''),
          String(c.DISPLAY_NAME || ''),
          String(c.PASSWORD_HASH || ''),
          String(c.RESET_STATUS || 'NONE'),
          String(c.RESET_REQUESTED_AT || ''),
          String(c.RESET_NOTE || ''),
          String(c.MUST_CHANGE_PASSWORD || 'False'),
          String(c.UPDATED_AT || ''),
          String(c.UPDATED_BY || '')
        );
      }

      authDb.exec('COMMIT');
    } catch (innerErr) {
      authDb.exec('ROLLBACK');
      throw innerErr;
    }
  } catch (err) {
    console.warn('Auth SQLite persist error:', err instanceof Error ? err.message : err);
  }
}

loadAuthStoreFromDisk();

function normalizeConfigValue(raw: string): string {
  const trimmed = raw.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith("'") && trimmed.endsWith("'")) ||
      (trimmed.startsWith('"') && trimmed.endsWith('"')))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

const persistedIntegration = loadIntegrationFromDisk();
const workspaceIntegration = loadWorkspaceIntegrationFile();
const envScriptUrl = normalizeConfigValue(process.env.GOOGLE_APPS_SCRIPT_URL || '');
const initialScriptUrl =
  normalizeConfigValue(persistedIntegration?.scriptUrl || '') ||
  normalizeConfigValue(workspaceIntegration?.scriptUrl || '') ||
  envScriptUrl;
const initialSpreadsheetId =
  extractSpreadsheetIdSafe(normalizeConfigValue(persistedIntegration?.spreadsheetId || '')) ||
  extractSpreadsheetIdSafe(normalizeConfigValue(workspaceIntegration?.spreadsheetId || '')) ||
  extractSpreadsheetIdSafe(normalizeConfigValue(process.env.GOOGLE_SPREADSHEET_ID || ''));
const usingEnvScriptUrl = Boolean(envScriptUrl && initialScriptUrl === envScriptUrl);

const integrationConfig: IntegrationConfigState = {
  connectionMode: initialScriptUrl
    ? 'script'
    : persistedIntegration?.connectionMode || workspaceIntegration?.connectionMode || 'local',
  scriptUrl: initialScriptUrl,
  scriptToken: usingEnvScriptUrl
    ? normalizeConfigValue(process.env.GOOGLE_APPS_SCRIPT_TOKEN || '')
    : '',
  spreadsheetId: initialSpreadsheetId,
  spreadsheetTitle:
    persistedIntegration?.spreadsheetTitle || workspaceIntegration?.spreadsheetTitle || '',
  spreadsheetUrl:
    persistedIntegration?.spreadsheetUrl || workspaceIntegration?.spreadsheetUrl || '',
};

function hasEnvAdminCredentials(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length >= 6);
}

function getEnvAdminUsername(): string {
  return (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
}

function hasConfiguredPasswordAccount(): boolean {
  return serverCredentialsMirror.some(
    (c) => typeof c.PASSWORD_HASH === 'string' && c.PASSWORD_HASH.startsWith('scrypt$')
  );
}

function requiresFirstRunBootstrap(): boolean {
  return !hasEnvAdminCredentials() && !claimedAdmin && !hasConfiguredPasswordAccount();
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function maskSecret(secret: string): string {
  if (!secret) return '';
  if (secret.length <= 4) return '••••';
  return `••••••••${secret.slice(-4)}`;
}

function isScriptConfigured(): boolean {
  return Boolean(integrationConfig.scriptUrl);
}

function getPublicIntegrationSummary() {
  return {
    connectionMode: isScriptConfigured()
      ? 'script'
      : integrationConfig.connectionMode === 'oauth'
        ? 'oauth'
        : 'local',
    scriptConfigured: isScriptConfigured(),
    spreadsheetIdConfigured: Boolean(integrationConfig.spreadsheetId),
  };
}

function getAdminIntegrationSummary() {
  const envUrl = normalizeConfigValue(process.env.GOOGLE_APPS_SCRIPT_URL || '');
  return {
    connectionMode: isScriptConfigured() ? 'script' : integrationConfig.connectionMode,
    scriptUrl: integrationConfig.scriptUrl,
    hasScriptToken: Boolean(integrationConfig.scriptToken),
    maskedToken: maskSecret(integrationConfig.scriptToken),
    spreadsheetId: integrationConfig.spreadsheetId,
    spreadsheetTitle: integrationConfig.spreadsheetTitle || '',
    spreadsheetUrl: integrationConfig.spreadsheetUrl || '',
    scriptConfigured: isScriptConfigured(),
    envManaged: Boolean(envUrl),
    envUrlMismatch: Boolean(envUrl && integrationConfig.scriptUrl && envUrl !== integrationConfig.scriptUrl),
  };
}

/**
 * Strict SSRF guard: only allow official HTTPS Google Apps Script Web App URLs.
 */
function validateAppsScriptUrl(rawUrl: string): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { ok: true, url: '' };
  if (trimmed.length > 512) {
    return { ok: false, error: 'URL Google Apps Script terlalu panjang.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Format URL Google Apps Script tidak valid.' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'URL Google Apps Script wajib menggunakan protokol HTTPS.' };
  }
  if (parsed.username || parsed.password || parsed.port) {
    return { ok: false, error: 'URL tidak boleh menyertakan kredensial atau port khusus.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== 'script.google.com') {
    return {
      ok: false,
      error:
        'Hanya domain resmi https://script.google.com/macros/s/.../exec yang diizinkan demi keamanan server.',
    };
  }
  if (!parsed.pathname.startsWith('/macros/s/') && !parsed.pathname.startsWith('/a/macros/')) {
    return {
      ok: false,
      error: 'Path URL harus berupa Web App Google Apps Script (/macros/s/.../exec).',
    };
  }

  return { ok: true, url: parsed.toString() };
}

function extractSpreadsheetIdSafe(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const match = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/.exec(trimmed);
  return match?.[1] || trimmed;
}

function sanitizeSpreadsheetUrl(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  try {
    const parsed = new URL(raw.trim());
    if (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === 'docs.google.com' &&
      parsed.pathname.startsWith('/spreadsheets/')
    ) {
      return parsed.toString();
    }
  } catch {
    // ignore malformed URL
  }
  return '';
}

function nowJakartaTimestamp(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}:${get('second')}`;
}

function generateUserId(): string {
  return `USR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function isTruthyString(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  const s = String(val ?? '').trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'yes' || s === 'ya';
}

function normalizeRole(status: string): 'ADMIN' | 'STAFF' | 'VIEWER' {
  const upper = (status || '').trim().toUpperCase();
  if (upper.includes('ADMIN') || upper.includes('LEVEL 1') || upper === '1') return 'ADMIN';
  if (
    upper.includes('STAFF') ||
    upper.includes('OPERATOR') ||
    upper.includes('EDITOR') ||
    upper.includes('LEVEL 2') ||
    upper === '2'
  ) {
    return 'STAFF';
  }
  return 'VIEWER';
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    if (!parsed.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

function requireAppSession(req: Request, res: Response): SessionPayload | null {
  const bearer = extractBearerToken(req);
  const headerToken = typeof req.headers['x-session-token'] === 'string' ? req.headers['x-session-token'].trim() : '';
  const candidate = bearer || headerToken;
  if (!candidate) {
    res.status(401).json({ error: 'Sesi login tidak ditemukan. Silakan masuk kembali.' });
    return null;
  }
  const session = verifySessionToken(candidate);
  if (!session) {
    res.status(401).json({ error: 'Sesi login tidak valid atau telah berakhir. Silakan masuk ulang.' });
    return null;
  }
  return session;
}

function requireAdminSession(req: Request, res: Response): SessionPayload | null {
  const session = requireAppSession(req, res);
  if (!session) return null;
  if (session.role !== 'ADMIN') {
    res.status(403).json({
      error: 'Akses ditolak. Hanya Level 1 Admin (ADMIN) yang dapat melihat atau mengubah pengaturan ini.',
    });
    return null;
  }
  return session;
}

function escapeTabForA1(tabName: string): string {
  return `'${tabName.replace(/'/g, "''")}'`;
}

function rowsToMatrix(headers: string[], records: Array<Record<string, string>>): string[][] {
  const matrix: string[][] = [headers];
  for (const rec of records) {
    matrix.push(headers.map((h) => (rec[h] === undefined || rec[h] === null ? '' : String(rec[h]))));
  }
  return matrix;
}

function matrixToObjects(headers: string[], values?: string[][]): Array<Record<string, string>> {
  if (!values || values.length <= 1) return [];
  const actualHeaders = values[0].map((h) => String(h).trim());
  const headerIdx = new Map<string, number>();
  actualHeaders.forEach((h, i) => headerIdx.set(h, i));

  const result: Array<Record<string, string>> = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    if (!row || row.every((cell) => !String(cell ?? '').trim())) continue;
    const obj: Record<string, string> = {};
    for (const h of headers) {
      const idx = headerIdx.get(h);
      obj[h] = idx !== undefined && row[idx] !== undefined ? String(row[idx]) : '';
    }
    result.push(obj);
  }
  return result;
}

async function callConfiguredAppsScript<T>(payload: Record<string, unknown>): Promise<T> {
  if (!isScriptConfigured()) {
    throw new Error('URL atau Token Google Apps Script belum dikonfigurasi oleh Level 1 Admin.');
  }
  const urlCheck = validateAppsScriptUrl(integrationConfig.scriptUrl);
  if (!urlCheck.ok) {
    throw new Error(urlCheck.error);
  }

  const res = await fetch(urlCheck.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    redirect: 'follow',
    body: JSON.stringify({
      ...payload,
      token: integrationConfig.scriptToken || undefined,
      spreadsheetId: integrationConfig.spreadsheetId || undefined,
    }),
  });

  const text = await res.text();
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(
      `Respons Google Apps Script bukan JSON valid (HTTP ${res.status}). Pastikan Web App di-deploy dengan akses "Anyone" dan mengembalikan ContentService JSON.`
    );
  }

  if (!res.ok || parsed.ok === false) {
    throw new Error(
      typeof parsed.error === 'string' && parsed.error
        ? parsed.error
        : `Google Apps Script mengembalikan error (HTTP ${res.status}).`
    );
  }

  return parsed as T;
}

async function googleSheetsRequest<T>(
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
      const errJson = (await res.json()) as { error?: { message?: string } };
      errDetail = errJson?.error?.message || errDetail;
    } catch {
      // ignore JSON parse failure
    }
    throw new Error(`Google Sheets API error: ${errDetail}`);
  }

  return (await res.json()) as T;
}

async function fetchUsersAndCredentials(
  accessToken: string,
  spreadsheetId: string
): Promise<{
  hasUsersTab: boolean;
  hasCredentialsTab: boolean;
  users: Array<Record<string, string>>;
  credentials: Array<Record<string, string>>;
}> {
  const meta = await googleSheetsRequest<{
    sheets?: Array<{ properties?: { title?: string } }>;
  }>(`${SHEETS_BASE_URL}/${spreadsheetId}?fields=sheets.properties.title`, accessToken);

  const titles = new Set((meta.sheets ?? []).map((s) => s.properties?.title || ''));
  const hasUsersTab = titles.has(USERS_SHEET_NAME);
  const hasCredentialsTab = titles.has(USER_CREDENTIALS_SHEET_NAME);

  const tabsToRead: string[] = [];
  if (hasUsersTab) tabsToRead.push(USERS_SHEET_NAME);
  if (hasCredentialsTab) tabsToRead.push(USER_CREDENTIALS_SHEET_NAME);

  if (tabsToRead.length === 0) {
    return { hasUsersTab, hasCredentialsTab, users: [], credentials: [] };
  }

  const rangeParams = tabsToRead
    .map((t) => `ranges=${encodeURIComponent(escapeTabForA1(t))}`)
    .join('&');

  const batchRes = await googleSheetsRequest<{
    valueRanges?: Array<{ values?: string[][] }>;
  }>(`${SHEETS_BASE_URL}/${spreadsheetId}/values:batchGet?${rangeParams}`, accessToken);

  let users: Array<Record<string, string>> = [];
  let credentials: Array<Record<string, string>> = [];

  tabsToRead.forEach((tab, idx) => {
    const vals = batchRes.valueRanges?.[idx]?.values;
    if (tab === USERS_SHEET_NAME) {
      users = matrixToObjects(USERS_HEADERS, vals);
    } else if (tab === USER_CREDENTIALS_SHEET_NAME) {
      credentials = matrixToObjects(USER_CREDENTIALS_HEADERS, vals);
    }
  });

  return { hasUsersTab, hasCredentialsTab, users, credentials };
}

async function ensureTabExists(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  columnCount: number
): Promise<void> {
  const addRes = await googleSheetsRequest<{
    replies?: Array<{ addSheet?: { properties?: { sheetId?: number } } }>;
  }>(`${SHEETS_BASE_URL}/${spreadsheetId}:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          addSheet: {
            properties: {
              title: tabName,
              gridProperties: {
                frozenRowCount: 1,
                rowCount: 1000,
                columnCount: Math.max(12, columnCount + 2),
              },
            },
          },
        },
      ],
    }),
  });

  const sheetId = addRes.replies?.[0]?.addSheet?.properties?.sheetId;
  if (typeof sheetId === 'number') {
    await googleSheetsRequest(`${SHEETS_BASE_URL}/${spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            repeatCell: {
              range: {
                sheetId,
                startRowIndex: 0,
                endRowIndex: 1,
                startColumnIndex: 0,
                endColumnIndex: columnCount,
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
}

async function writeSheetsData(
  accessToken: string,
  spreadsheetId: string,
  updates: Array<{ tabName: string; headers: string[]; rows: Array<Record<string, string>> }>
): Promise<void> {
  if (updates.length === 0) return;

  const clearRanges = updates.map((u) => escapeTabForA1(u.tabName));
  const data = updates.map((u) => ({
    range: `${escapeTabForA1(u.tabName)}!A1`,
    values: rowsToMatrix(u.headers, u.rows),
  }));

  await googleSheetsRequest(`${SHEETS_BASE_URL}/${spreadsheetId}/values:batchClear`, accessToken, {
    method: 'POST',
    body: JSON.stringify({ ranges: clearRanges }),
  });

  await googleSheetsRequest(`${SHEETS_BASE_URL}/${spreadsheetId}/values:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data,
    }),
  });
}

function sendRouteError(res: Response, err: unknown, fallback: string): void {
  const msg = err instanceof Error ? err.message : fallback;
  if (msg === 'TOKEN_EXPIRED') {
    res.status(401).json({ error: 'TOKEN_EXPIRED' });
    return;
  }
  res.status(500).json({ error: msg || fallback });
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // ============================================================================
  // A. SIMPLE USERNAME & PASSWORD AUTHENTICATION (First-Run Level 1 Admin + Users)
  // ============================================================================

  async function hydrateUsersFromScriptIfNeeded(): Promise<void> {
    if (remoteUsersHydratedOnce || !isScriptConfigured()) return;
    remoteUsersHydratedOnce = true;
    try {
      const remote = await callConfiguredAppsScript<{
        ok: boolean;
        sheets?: Record<string, string[][]>;
      }>({
        action: 'loadSheets',
        sheetNames: [USERS_SHEET_NAME, USER_CREDENTIALS_SHEET_NAME, 'COMPANY_PROFILE'],
      });
      let changed = false;
      if (remote.sheets?.[USERS_SHEET_NAME]) {
        const remoteUsers = matrixToObjects(USERS_HEADERS, remote.sheets[USERS_SHEET_NAME]);
        if (remoteUsers.length > 0) {
          serverUsersMirror = remoteUsers;
          changed = true;
        }
      }
      if (remote.sheets?.[USER_CREDENTIALS_SHEET_NAME]) {
        const remoteCreds = matrixToObjects(
          USER_CREDENTIALS_HEADERS,
          remote.sheets[USER_CREDENTIALS_SHEET_NAME]
        );
        if (remoteCreds.length > 0) {
          serverCredentialsMirror = remoteCreds;
          changed = true;
        }
      }
      if (remote.sheets?.COMPANY_PROFILE) {
        const profileRows = matrixToObjects(
          ['SETTING_KEY', 'SETTING_VALUE', 'UPDATED_AT', 'UPDATED_BY'],
          remote.sheets.COMPANY_PROFILE
        );
        updateBrandingFromProfileRecords(profileRows);
      }
      if (changed) {
        persistAuthStore();
      }
    } catch (err) {
      remoteUsersHydratedOnce = false;
      console.warn('Initial Apps Script user hydration skipped:', err instanceof Error ? err.message : err);
    }
  }

  // Check whether first-run Level 1 Admin activation is needed + public integration status
  app.get('/api/auth/status', async (_req: Request, res: Response) => {
    await hydrateUsersFromScriptIfNeeded();
    const firstAdminUser = serverUsersMirror.find(
      (u) => normalizeRole(u.USER_STATUS || '') === 'ADMIN' && isTruthyString(u.IS_ACTIVE)
    );
    res.json({
      requiresBootstrap: requiresFirstRunBootstrap(),
      defaultAdminUsername: hasEnvAdminCredentials()
        ? getEnvAdminUsername()
        : claimedAdmin?.username || firstAdminUser?.USERNAME?.trim().toLowerCase() || 'admin',
      branding: appBranding,
      integration: getPublicIntegrationSummary(),
    });
  });

  // One-time Level 1 Admin setup (locks immediately after first claim or if ADMIN_PASSWORD env is set)
  app.post('/api/auth/bootstrap-admin', async (req: Request, res: Response) => {
    await hydrateUsersFromScriptIfNeeded();
    if (!requiresFirstRunBootstrap()) {
      res.status(409).json({
        error: 'Akun Level 1 Admin sudah diaktifkan. Silakan masuk menggunakan Username dan Kata Sandi.',
      });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!USERNAME_REGEX.test(username)) {
      res.status(400).json({
        error: 'Username minimal 3 karakter (hanya huruf, angka, titik, garis bawah, atau format email).',
      });
      return;
    }
    if (!displayName || displayName.length > 120) {
      res.status(400).json({ error: 'Nama lengkap Admin wajib diisi.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Kata sandi Admin minimal 8 karakter.' });
      return;
    }

    const ts = nowJakartaTimestamp();
    const userId = 'USR-001';
    const passwordHash = hashPassword(password);

    claimedAdmin = {
      userId,
      username,
      displayName,
      passwordHash,
      claimedAt: ts,
    };

    // Seed local mirror so Admin appears immediately in Manajemen Pengguna
    serverUsersMirror = [
      {
        USER_ID: userId,
        USERNAME: username,
        EMPLOYEE_ID: displayName,
        USER_STATUS: 'ADMIN',
        IS_ACTIVE: 'True',
        CREATED_AT: ts,
        CREATED_BY: userId,
        UPDATED_AT: ts,
        UPDATED_BY: userId,
      },
    ];
    serverCredentialsMirror = [
      {
        USER_ID: userId,
        EMAIL: username,
        DISPLAY_NAME: displayName,
        PASSWORD_HASH: passwordHash,
        RESET_STATUS: 'NONE',
        RESET_REQUESTED_AT: '',
        RESET_NOTE: '',
        MUST_CHANGE_PASSWORD: 'False',
        UPDATED_AT: ts,
        UPDATED_BY: userId,
      },
    ];

    persistAuthStore();

    if (isScriptConfigured()) {
      try {
        await callConfiguredAppsScript({
          action: 'syncSheets',
          updates: [
            { tabName: USERS_SHEET_NAME, headers: USERS_HEADERS, rows: serverUsersMirror },
            {
              tabName: USER_CREDENTIALS_SHEET_NAME,
              headers: USER_CREDENTIALS_HEADERS,
              rows: serverCredentialsMirror,
            },
          ],
        });
      } catch (err) {
        console.warn('Apps Script bootstrap sync skipped:', err instanceof Error ? err.message : err);
      }
    }

    const sessionToken = signSessionToken({
      userId,
      email: username,
      displayName,
      role: 'ADMIN',
      spreadsheetId: integrationConfig.spreadsheetId || 'LOCAL',
    });

    res.json({
      sessionToken,
      user: {
        userId,
        email: username,
        displayName,
        role: 'ADMIN',
        mustChangePassword: false,
      },
      users: serverUsersMirror,
      credentials: serverCredentialsMirror,
      integration: getPublicIntegrationSummary(),
    });
  });

  // Simple Username / Email & Password Login
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    if (requiresFirstRunBootstrap()) {
      res.status(400).json({
        error: 'Silakan selesaikan aktivasi awal akun Level 1 Admin terlebih dahulu.',
      });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!USERNAME_REGEX.test(username) || !password || password.length > 128) {
      res.status(400).json({ error: 'Username atau kata sandi tidak valid.' });
      return;
    }

    // 1. Check process.env Level 1 Admin first (always overrides fallback hash)
    if (hasEnvAdminCredentials()) {
      const envUser = getEnvAdminUsername();
      const envPass = process.env.ADMIN_PASSWORD!.trim();
      if (username === envUser && constantTimeStringEqual(password, envPass)) {
        const userId = 'USR-001';
        const displayName = 'Administrator Level 1';
        const sessionToken = signSessionToken({
          userId,
          email: username,
          displayName,
          role: 'ADMIN',
          spreadsheetId: integrationConfig.spreadsheetId || 'LOCAL',
        });
        res.json({
          sessionToken,
          user: {
            userId,
            email: username,
            displayName,
            role: 'ADMIN',
            mustChangePassword: false,
          },
          users: serverUsersMirror,
          credentials: serverCredentialsMirror,
          integration: getPublicIntegrationSummary(),
        });
        return;
      }
    }

    // 2. If Apps Script is configured, refresh live USERS & USER_CREDENTIALS from Google Sheets
    if (isScriptConfigured()) {
      try {
        const remote = await callConfiguredAppsScript<{
          ok: boolean;
          spreadsheetTitle?: string;
          spreadsheetId?: string;
          spreadsheetUrl?: string;
          sheets?: Record<string, string[][]>;
        }>({
          action: 'loadSheets',
          sheetNames: [USERS_SHEET_NAME, USER_CREDENTIALS_SHEET_NAME],
        });
        let metaUpdated = false;
        if (remote.spreadsheetTitle && remote.spreadsheetTitle !== integrationConfig.spreadsheetTitle) {
          integrationConfig.spreadsheetTitle = remote.spreadsheetTitle;
          metaUpdated = true;
        }
        const safeRemoteUrl = sanitizeSpreadsheetUrl(remote.spreadsheetUrl);
        if (safeRemoteUrl && safeRemoteUrl !== integrationConfig.spreadsheetUrl) {
          integrationConfig.spreadsheetUrl = safeRemoteUrl;
          metaUpdated = true;
        }
        if (
          remote.spreadsheetId &&
          SPREADSHEET_ID_REGEX.test(remote.spreadsheetId) &&
          remote.spreadsheetId !== integrationConfig.spreadsheetId
        ) {
          integrationConfig.spreadsheetId = remote.spreadsheetId;
          metaUpdated = true;
        }
        if (metaUpdated) {
          persistIntegrationStore('LOGIN_SYNC');
        }
        let usersChanged = false;
        if (remote.sheets?.[USERS_SHEET_NAME]) {
          const remoteUsers = matrixToObjects(USERS_HEADERS, remote.sheets[USERS_SHEET_NAME]);
          if (remoteUsers.length > 0) {
            serverUsersMirror = remoteUsers;
            usersChanged = true;
          }
        }
        if (remote.sheets?.[USER_CREDENTIALS_SHEET_NAME]) {
          const remoteCreds = matrixToObjects(
            USER_CREDENTIALS_HEADERS,
            remote.sheets[USER_CREDENTIALS_SHEET_NAME]
          );
          if (remoteCreds.length > 0) {
            serverCredentialsMirror = remoteCreds;
            usersChanged = true;
          }
        }
        if (usersChanged) {
          persistAuthStore();
        }
      } catch (err) {
        console.warn('Apps Script user sync during login skipped:', err instanceof Error ? err.message : err);
      }
    }

    // 3. Check user credentials mirror (synced from Google Sheets or created in Pengaturan)
    const matchedCred = serverCredentialsMirror.find(
      (c) => (c.EMAIL || '').trim().toLowerCase() === username
    );
    const matchedUser = serverUsersMirror.find(
      (u) => (u.USERNAME || '').trim().toLowerCase() === username
    );

    if (matchedCred && matchedCred.PASSWORD_HASH && verifyPassword(password, matchedCred.PASSWORD_HASH)) {
      if (matchedUser && !isTruthyString(matchedUser.IS_ACTIVE)) {
        res.status(403).json({
          error: 'Akun pengguna ini sedang dinonaktifkan oleh Level 1 Admin.',
        });
        return;
      }
      const role = matchedUser ? normalizeRole(matchedUser.USER_STATUS) : 'VIEWER';
      const userId = matchedUser?.USER_ID || matchedCred.USER_ID || username;
      const displayName = matchedCred.DISPLAY_NAME || matchedUser?.EMPLOYEE_ID || username;
      const mustChangePassword = isTruthyString(matchedCred.MUST_CHANGE_PASSWORD);

      const sessionToken = signSessionToken({
        userId,
        email: username,
        displayName,
        role,
        spreadsheetId: integrationConfig.spreadsheetId || 'LOCAL',
      });

      res.json({
        sessionToken,
        user: {
          userId,
          email: username,
          displayName,
          role,
          mustChangePassword,
        },
        users: serverUsersMirror,
        credentials: serverCredentialsMirror,
        integration: getPublicIntegrationSummary(),
      });
      return;
    }

    // 4. Fallback check claimed Level 1 Admin (in case remote sheet doesn't list claimed admin yet)
    if (
      claimedAdmin &&
      username === claimedAdmin.username &&
      verifyPassword(password, claimedAdmin.passwordHash)
    ) {
      const sessionToken = signSessionToken({
        userId: claimedAdmin.userId,
        email: claimedAdmin.username,
        displayName: claimedAdmin.displayName,
        role: 'ADMIN',
        spreadsheetId: integrationConfig.spreadsheetId || 'LOCAL',
      });

      res.json({
        sessionToken,
        user: {
          userId: claimedAdmin.userId,
          email: claimedAdmin.username,
          displayName: claimedAdmin.displayName,
          role: 'ADMIN',
          mustChangePassword: false,
        },
        users: serverUsersMirror,
        credentials: serverCredentialsMirror,
        integration: getPublicIntegrationSummary(),
      });
      return;
    }

    // Neutral error prevents username enumeration
    res.status(401).json({
      error: 'Username atau kata sandi tidak sesuai. Hubungi Level 1 Admin jika lupa akses.',
    });
  });

  // Simple Forgot Password Request (works both locally and via configured Apps Script)
  app.post('/api/auth/forgot-password', async (req: Request, res: Response) => {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 240) : '';

    if (!USERNAME_REGEX.test(username)) {
      res.status(400).json({ error: 'Masukkan username atau email yang valid.' });
      return;
    }

    const neutralMessage =
      'Permintaan reset kata sandi telah diterima. Jika akun terdaftar, Level 1 Admin akan melihat permintaan Anda di Pengaturan → Manajemen Pengguna untuk menyetel kata sandi sementara.';

    const matchedUser = serverUsersMirror.find(
      (u) => (u.USERNAME || '').trim().toLowerCase() === username
    );
    const matchedCred = serverCredentialsMirror.find(
      (c) => (c.EMAIL || '').trim().toLowerCase() === username
    );

    if (matchedUser || matchedCred) {
      const ts = nowJakartaTimestamp();
      const userId = matchedUser?.USER_ID || matchedCred?.USER_ID || generateUserId();
      const updatedRow: Record<string, string> = {
        USER_ID: userId,
        EMAIL: username,
        DISPLAY_NAME: matchedCred?.DISPLAY_NAME || matchedUser?.EMPLOYEE_ID || username,
        PASSWORD_HASH: matchedCred?.PASSWORD_HASH || '',
        RESET_STATUS: 'REQUESTED',
        RESET_REQUESTED_AT: ts,
        RESET_NOTE: note || 'Permintaan reset dari halaman Login',
        MUST_CHANGE_PASSWORD: matchedCred?.MUST_CHANGE_PASSWORD || 'False',
        UPDATED_AT: ts,
        UPDATED_BY: userId,
      };

      serverCredentialsMirror = matchedCred
        ? serverCredentialsMirror.map((c) =>
            (c.EMAIL || '').trim().toLowerCase() === username ? updatedRow : c
          )
        : [...serverCredentialsMirror, updatedRow];

      persistAuthStore();

      if (isScriptConfigured()) {
        try {
          await callConfiguredAppsScript({
            action: 'syncSheets',
            updates: [
              {
                tabName: USER_CREDENTIALS_SHEET_NAME,
                headers: USER_CREDENTIALS_HEADERS,
                rows: serverCredentialsMirror,
              },
            ],
          });
        } catch (err) {
          console.warn('Apps Script forgot-password sync skipped:', err instanceof Error ? err.message : err);
        }
      }
    }

    res.json({ ok: true, message: neutralMessage });
  });

  // Change Password for authenticated session user
  app.post('/api/auth/change-password', async (req: Request, res: Response) => {
    const session = requireAppSession(req, res);
    if (!session) return;

    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'Kata sandi baru minimal 8 karakter.' });
      return;
    }

    if (hasEnvAdminCredentials() && session.email === getEnvAdminUsername()) {
      res.status(400).json({
        error: 'Akun Admin utama dikonfigurasi via variabel lingkungan (ADMIN_PASSWORD). Ubah melalui menu Secrets.',
      });
      return;
    }

    const matchedCred = serverCredentialsMirror.find(
      (c) => (c.EMAIL || '').trim().toLowerCase() === session.email
    );
    const isClaimedAdminUser = Boolean(claimedAdmin && claimedAdmin.username === session.email);
    const currentHash = matchedCred?.PASSWORD_HASH || (isClaimedAdminUser ? claimedAdmin!.passwordHash : '');
    const mustChange = isTruthyString(matchedCred?.MUST_CHANGE_PASSWORD);

    if (!mustChange) {
      if (!currentPassword || !currentHash || !verifyPassword(currentPassword, currentHash)) {
        res.status(401).json({ error: 'Kata sandi saat ini tidak sesuai.' });
        return;
      }
    }

    const newHash = hashPassword(newPassword);
    const ts = nowJakartaTimestamp();

    if (isClaimedAdminUser && claimedAdmin) {
      claimedAdmin.passwordHash = newHash;
    }

    const updatedRow: Record<string, string> = {
      USER_ID: matchedCred?.USER_ID || session.userId,
      EMAIL: session.email,
      DISPLAY_NAME: matchedCred?.DISPLAY_NAME || session.displayName,
      PASSWORD_HASH: newHash,
      RESET_STATUS: 'NONE',
      RESET_REQUESTED_AT: '',
      RESET_NOTE: '',
      MUST_CHANGE_PASSWORD: 'False',
      UPDATED_AT: ts,
      UPDATED_BY: session.userId,
    };

    serverCredentialsMirror = matchedCred
      ? serverCredentialsMirror.map((c) =>
          (c.EMAIL || '').trim().toLowerCase() === session.email ? updatedRow : c
        )
      : [...serverCredentialsMirror, updatedRow];

    persistAuthStore();

    if (isScriptConfigured()) {
      try {
        await callConfiguredAppsScript({
          action: 'syncSheets',
          updates: [
            {
              tabName: USER_CREDENTIALS_SHEET_NAME,
              headers: USER_CREDENTIALS_HEADERS,
              rows: serverCredentialsMirror,
            },
          ],
        });
      } catch (err) {
        sendRouteError(res, err, 'Gagal menyimpan kata sandi baru ke Google Apps Script.');
        return;
      }
    }

    res.json({ ok: true, credentials: serverCredentialsMirror });
  });

  // Admin syncs USERS & USER_CREDENTIALS mirror to server store (allows immediate login for new users)
  app.post('/api/auth/admin/sync-users', (req: Request, res: Response) => {
    const session = requireAdminSession(req, res);
    if (!session) return;

    const users = Array.isArray(req.body?.users) ? req.body.users : null;
    const credentials = Array.isArray(req.body?.credentials) ? req.body.credentials : null;
    if (users) {
      serverUsersMirror = users.map((u: Record<string, unknown>) => {
        const clean: Record<string, string> = {};
        for (const h of USERS_HEADERS) clean[h] = String(u?.[h] ?? '');
        return clean;
      });
    }
    if (credentials) {
      serverCredentialsMirror = credentials.map((c: Record<string, unknown>) => {
        const clean: Record<string, string> = {};
        for (const h of USER_CREDENTIALS_HEADERS) clean[h] = String(c?.[h] ?? '');
        return clean;
      });
    }
    persistAuthStore();
    res.json({ ok: true });
  });

  // ============================================================================
  // B. LEVEL 1 ADMIN ONLY: TOKEN / SCRIPT & KONEKSI GOOGLE SHEETS SETTINGS
  // ============================================================================

  app.get('/api/settings/integration', (req: Request, res: Response) => {
    const session = requireAdminSession(req, res);
    if (!session) return;
    res.json(getAdminIntegrationSummary());
  });

  app.put('/api/settings/integration', (req: Request, res: Response) => {
    const session = requireAdminSession(req, res);
    if (!session) return;

    const rawScriptUrl =
      typeof req.body?.scriptUrl === 'string' ? normalizeConfigValue(req.body.scriptUrl) : '';
    const rawScriptToken =
      typeof req.body?.scriptToken === 'string' ? normalizeConfigValue(req.body.scriptToken) : '';
    const clearToken = Boolean(req.body?.clearToken);
    const rawSpreadsheetId =
      typeof req.body?.spreadsheetId === 'string'
        ? normalizeConfigValue(req.body.spreadsheetId)
        : '';
    const requestedMode = req.body?.connectionMode;

    const urlValidation = validateAppsScriptUrl(rawScriptUrl);
    if (!urlValidation.ok) {
      res.status(400).json({ error: urlValidation.error });
      return;
    }

    const extractedSheetId = extractSpreadsheetIdSafe(rawSpreadsheetId);
    if (extractedSheetId && !SPREADSHEET_ID_REGEX.test(extractedSheetId)) {
      res.status(400).json({ error: 'Format ID atau URL Google Spreadsheet tidak valid.' });
      return;
    }

    if (rawScriptToken.length > 256) {
      res.status(400).json({ error: 'Token script maksimal 256 karakter.' });
      return;
    }

    integrationConfig.scriptUrl = urlValidation.url;
    if (clearToken) {
      integrationConfig.scriptToken = '';
    } else if (rawScriptToken.length > 0) {
      integrationConfig.scriptToken = rawScriptToken;
    }
    integrationConfig.spreadsheetId = extractedSheetId;
    if (!urlValidation.url) {
      integrationConfig.spreadsheetTitle = '';
      integrationConfig.spreadsheetUrl = '';
    }

    if (requestedMode === 'script' || requestedMode === 'oauth' || requestedMode === 'local') {
      integrationConfig.connectionMode = requestedMode;
    } else if (isScriptConfigured()) {
      integrationConfig.connectionMode = 'script';
    } else {
      integrationConfig.connectionMode = 'local';
    }

    persistIntegrationStore(session.userId || session.email);
    remoteUsersHydratedOnce = false;

    res.json({
      ok: true,
      settings: getAdminIntegrationSummary(),
    });
  });

  app.post('/api/settings/integration/test', async (req: Request, res: Response) => {
    const session = requireAdminSession(req, res);
    if (!session) return;

    if (!isScriptConfigured()) {
      res.status(400).json({
        error: 'Tempel URL Web App Google Apps Script (/exec) terlebih dahulu sebelum menghubungkan.',
      });
      return;
    }

    try {
      const result = await callConfiguredAppsScript<{
        ok: boolean;
        spreadsheetTitle?: string;
        spreadsheetId?: string;
        spreadsheetUrl?: string;
        sheetCount?: number;
        message?: string;
      }>({ action: 'ping' });

      if (result.spreadsheetId && SPREADSHEET_ID_REGEX.test(result.spreadsheetId)) {
        integrationConfig.spreadsheetId = result.spreadsheetId;
      }
      if (result.spreadsheetTitle) {
        integrationConfig.spreadsheetTitle = result.spreadsheetTitle;
      }
      const safeTestUrl = sanitizeSpreadsheetUrl(result.spreadsheetUrl);
      if (safeTestUrl) {
        integrationConfig.spreadsheetUrl = safeTestUrl;
      }
      integrationConfig.connectionMode = 'script';
      persistIntegrationStore(session.userId || session.email);

      res.json({
        ok: true,
        spreadsheetTitle: result.spreadsheetTitle || 'Google Spreadsheet',
        spreadsheetId: result.spreadsheetId || integrationConfig.spreadsheetId,
        spreadsheetUrl: safeTestUrl || integrationConfig.spreadsheetUrl || '',
        sheetCount: result.sheetCount ?? 0,
        message:
          result.message ||
          `Terhubung permanen ke Google Sheets "${result.spreadsheetTitle || 'Spreadsheet'}".`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungi URL Google Apps Script.';
      if (/tidak cocok|tidak valid|belum diatur/i.test(msg)) {
        res.status(400).json({
          error: `${msg} Agar paling sederhana dan tidak pernah muncul "token tidak cocok", salin ulang Code.gs terbaru dari menu ini (biarkan GOOGLE_APPS_SCRIPT_TOKEN = ''), tempel ke Apps Script, lalu klik Deploy → Manage deployments → Edit (ikon pensil) → Version: New version → Deploy.`,
        });
        return;
      }
      sendRouteError(res, err, 'Gagal menghubungi URL Google Apps Script.');
    }
  });

  // ============================================================================
  // C. AUTHENTICATED APPS SCRIPT PROXY (Read/Write Google Sheets Using Server Token)
  // ============================================================================

  app.post('/api/sheets-script/load', async (req: Request, res: Response) => {
    const session = requireAppSession(req, res);
    if (!session) return;

    if (!isScriptConfigured()) {
      res.status(400).json({
        error: 'Koneksi Google Apps Script belum dikonfigurasi oleh Level 1 Admin.',
      });
      return;
    }

    try {
      const result = await callConfiguredAppsScript<{
        ok: boolean;
        spreadsheetTitle?: string;
        spreadsheetId?: string;
        spreadsheetUrl?: string;
        sheets?: Record<string, string[][]>;
      }>({ action: 'loadAll' });

      const sheets = result.sheets ?? {};
      let metaUpdated = false;
      if (result.spreadsheetTitle && result.spreadsheetTitle !== integrationConfig.spreadsheetTitle) {
        integrationConfig.spreadsheetTitle = result.spreadsheetTitle;
        metaUpdated = true;
      }
      const safeLoadUrl = sanitizeSpreadsheetUrl(result.spreadsheetUrl);
      if (safeLoadUrl && safeLoadUrl !== integrationConfig.spreadsheetUrl) {
        integrationConfig.spreadsheetUrl = safeLoadUrl;
        metaUpdated = true;
      }
      if (
        result.spreadsheetId &&
        SPREADSHEET_ID_REGEX.test(result.spreadsheetId) &&
        result.spreadsheetId !== integrationConfig.spreadsheetId
      ) {
        integrationConfig.spreadsheetId = result.spreadsheetId;
        metaUpdated = true;
      }
      if (metaUpdated) {
        persistIntegrationStore(session.userId || session.email);
      }

      let usersChanged = false;
      if (sheets[USERS_SHEET_NAME]) {
        const remoteUsers = matrixToObjects(USERS_HEADERS, sheets[USERS_SHEET_NAME]);
        if (remoteUsers.length > 0) {
          serverUsersMirror = remoteUsers;
          usersChanged = true;
        }
      }
      if (sheets[USER_CREDENTIALS_SHEET_NAME]) {
        const remoteCreds = matrixToObjects(
          USER_CREDENTIALS_HEADERS,
          sheets[USER_CREDENTIALS_SHEET_NAME]
        );
        if (remoteCreds.length > 0) {
          serverCredentialsMirror = remoteCreds;
          usersChanged = true;
        }
      }
      if (sheets.COMPANY_PROFILE) {
        const profileRows = matrixToObjects(
          ['SETTING_KEY', 'SETTING_VALUE', 'UPDATED_AT', 'UPDATED_BY'],
          sheets.COMPANY_PROFILE
        );
        updateBrandingFromProfileRecords(profileRows);
      }
      if (usersChanged) {
        persistAuthStore();
      }

      const isAdminSession = session.role === 'ADMIN';
      res.json({
        ok: true,
        spreadsheetTitle: isAdminSession
          ? result.spreadsheetTitle || integrationConfig.spreadsheetTitle || 'Database Google Sheets'
          : '',
        spreadsheetId: isAdminSession
          ? result.spreadsheetId || integrationConfig.spreadsheetId
          : '',
        spreadsheetUrl: isAdminSession
          ? result.spreadsheetUrl || integrationConfig.spreadsheetUrl || ''
          : '',
        sheets,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat database dari Google Apps Script.';
      if (session.role !== 'ADMIN') {
        res.status(502).json({
          error: 'Koneksi database sedang bermasalah. Silakan hubungi Level 1 Admin.',
        });
        return;
      }
      if (/tidak cocok|tidak valid|belum diatur/i.test(msg)) {
        res.status(400).json({
          error: `${msg} URL Apps Script yang sedang aktif masih menjalankan versi Code.gs lama yang meminta token. Perbarui deployment di Apps Script (Deploy → Manage deployments → Edit → Version: New version → Deploy) atau samakan GOOGLE_APPS_SCRIPT_URL di Pengaturan → Koneksi Google Sheets & Settings → Secrets dengan URL deployment terbaru.`,
        });
        return;
      }
      sendRouteError(res, err, 'Gagal memuat database dari Google Apps Script.');
    }
  });

  app.post('/api/sheets-script/sync', async (req: Request, res: Response) => {
    const session = requireAppSession(req, res);
    if (!session) return;

    if (!isScriptConfigured()) {
      res.status(400).json({
        error: 'Koneksi Google Apps Script belum dikonfigurasi oleh Level 1 Admin.',
      });
      return;
    }

    const updates = Array.isArray(req.body?.updates)
      ? (req.body.updates as Array<{
          tabName: string;
          headers: string[];
          rows: Array<Record<string, unknown>>;
        }>)
      : [];

    if (updates.length === 0) {
      res.status(400).json({ error: 'Tidak ada data sheet untuk disinkronkan.' });
      return;
    }

    // Server-side RBAC check: VIEWER cannot write; Admin-only tabs require Level 1 Admin
    if (session.role === 'VIEWER') {
      res.status(403).json({ error: 'Role VIEWER hanya memiliki akses baca.' });
      return;
    }
    for (const u of updates) {
      const tabUpper = String(u?.tabName || '').trim().toUpperCase();
      if (ADMIN_ONLY_SHEETS.has(tabUpper) && session.role !== 'ADMIN') {
        res.status(403).json({
          error: `Hanya Level 1 Admin yang diperbolehkan mengubah tab ${tabUpper}.`,
        });
        return;
      }
    }

    try {
      await callConfiguredAppsScript({
        action: 'syncSheets',
        updates,
      });

      // Keep server auth mirror fresh when USERS or USER_CREDENTIALS are synced
      for (const u of updates) {
        const tabUpper = String(u.tabName || '').trim().toUpperCase();
        if (tabUpper === USERS_SHEET_NAME && Array.isArray(u.rows)) {
          serverUsersMirror = u.rows.map((r) => {
            const clean: Record<string, string> = {};
            for (const h of USERS_HEADERS) clean[h] = String(r?.[h] ?? '');
            return clean;
          });
        } else if (tabUpper === USER_CREDENTIALS_SHEET_NAME && Array.isArray(u.rows)) {
          serverCredentialsMirror = u.rows.map((r) => {
            const clean: Record<string, string> = {};
            for (const h of USER_CREDENTIALS_HEADERS) clean[h] = String(r?.[h] ?? '');
            return clean;
          });
        } else if (tabUpper === 'COMPANY_PROFILE' && Array.isArray(u.rows)) {
          updateBrandingFromProfileRecords(u.rows);
        }
      }

      res.json({ ok: true });
    } catch (err) {
      sendRouteError(res, err, 'Gagal menyinkronkan data ke Google Apps Script.');
    }
  });

  // ============================================================================
  // D. PASSWORD HASHING & DIRECT OAUTH SHEETS AUTH ENDPOINTS
  // ============================================================================

  // 1. Hash password server-side (verified via Level 1 Admin session token OR Google OAuth Bearer)
  app.post('/api/auth/hash-password', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'TOKEN_EXPIRED' });
      return;
    }

    const session = verifySessionToken(token);
    if (session && session.role !== 'ADMIN') {
      res.status(403).json({ error: 'Hanya Level 1 Admin yang dapat membuat hash kata sandi pengguna.' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Kata sandi harus terdiri dari 8 hingga 128 karakter.' });
      return;
    }

    const passwordHash = hashPassword(password);
    res.json({ passwordHash });
  });

  // 2. Direct OAuth Sheets Email/Username Login (used when Admin connects direct OAuth Spreadsheet)
  app.post('/api/auth/sheets-login', async (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'TOKEN_EXPIRED' });
      return;
    }

    const spreadsheetId = typeof req.body?.spreadsheetId === 'string' ? req.body.spreadsheetId.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!SPREADSHEET_ID_REGEX.test(spreadsheetId)) {
      res.status(400).json({ error: 'ID Google Spreadsheet tidak valid.' });
      return;
    }
    if (!USERNAME_REGEX.test(email) || !password || password.length > 128) {
      res.status(400).json({ error: 'Username atau kata sandi tidak valid.' });
      return;
    }

    try {
      const { users, credentials } = await fetchUsersAndCredentials(token, spreadsheetId);
      const matchedCred = credentials.find((c) => (c.EMAIL || '').trim().toLowerCase() === email);
      const matchedUser = users.find((u) => (u.USERNAME || '').trim().toLowerCase() === email);

      if (!matchedCred || !matchedCred.PASSWORD_HASH || !verifyPassword(password, matchedCred.PASSWORD_HASH)) {
        res.status(401).json({
          error: 'Username atau kata sandi tidak sesuai, atau akun belum terdaftar di sheet USER_CREDENTIALS.',
        });
        return;
      }

      if (matchedUser && !isTruthyString(matchedUser.IS_ACTIVE)) {
        res.status(403).json({
          error: 'Akun pengguna ini sedang dinonaktifkan oleh Administrator pada sheet USERS.',
        });
        return;
      }

      const role = matchedUser
        ? normalizeRole(matchedUser.USER_STATUS)
        : users.length === 0
          ? 'ADMIN'
          : 'VIEWER';

      const userId = matchedUser?.USER_ID || matchedCred.USER_ID || email;
      const displayName = matchedCred.DISPLAY_NAME || email.split('@')[0];
      const mustChangePassword = isTruthyString(matchedCred.MUST_CHANGE_PASSWORD);

      const sessionToken = signSessionToken({
        userId,
        email,
        displayName,
        role,
        spreadsheetId,
      });

      res.json({
        sessionToken,
        user: {
          userId,
          email,
          displayName,
          role,
          mustChangePassword,
        },
        users,
        credentials,
      });
    } catch (err) {
      sendRouteError(res, err, 'Gagal memverifikasi login pada Google Sheets.');
    }
  });

  // 3. Direct OAuth Sheets Register
  app.post('/api/auth/sheets-register', async (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'TOKEN_EXPIRED' });
      return;
    }

    const spreadsheetId = typeof req.body?.spreadsheetId === 'string' ? req.body.spreadsheetId.trim() : '';
    const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!SPREADSHEET_ID_REGEX.test(spreadsheetId)) {
      res.status(400).json({ error: 'ID Google Spreadsheet tidak valid.' });
      return;
    }
    if (!displayName || displayName.length > 120) {
      res.status(400).json({ error: 'Nama lengkap wajib diisi (maks. 120 karakter).' });
      return;
    }
    if (!USERNAME_REGEX.test(email)) {
      res.status(400).json({ error: 'Format username atau email tidak valid.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Kata sandi minimal 8 karakter.' });
      return;
    }

    try {
      const { hasUsersTab, hasCredentialsTab, users, credentials } = await fetchUsersAndCredentials(
        token,
        spreadsheetId
      );

      const existingCred = credentials.find((c) => (c.EMAIL || '').trim().toLowerCase() === email);
      if (existingCred && existingCred.PASSWORD_HASH) {
        res.status(409).json({
          error: 'Username/email ini sudah memiliki kata sandi terdaftar. Silakan masuk atau gunakan Lupa Password.',
        });
        return;
      }

      const existingUser = users.find((u) => (u.USERNAME || '').trim().toLowerCase() === email);
      if (existingUser && !isTruthyString(existingUser.IS_ACTIVE)) {
        res.status(403).json({
          error: 'Akun ini berstatus nonaktif di sheet USERS. Hubungi Administrator.',
        });
        return;
      }

      if (!hasUsersTab) {
        await ensureTabExists(token, spreadsheetId, USERS_SHEET_NAME, USERS_HEADERS.length);
      }
      if (!hasCredentialsTab) {
        await ensureTabExists(
          token,
          spreadsheetId,
          USER_CREDENTIALS_SHEET_NAME,
          USER_CREDENTIALS_HEADERS.length
        );
      }

      const ts = nowJakartaTimestamp();
      const userId = existingUser?.USER_ID || existingCred?.USER_ID || generateUserId();
      const assignedRole: 'ADMIN' | 'STAFF' | 'VIEWER' = existingUser
        ? normalizeRole(existingUser.USER_STATUS)
        : users.length === 0
          ? 'ADMIN'
          : 'VIEWER';

      const nextUsers = existingUser
        ? users
        : [
            ...users,
            {
              USER_ID: userId,
              USERNAME: email,
              EMPLOYEE_ID: displayName,
              USER_STATUS: assignedRole,
              IS_ACTIVE: 'True',
              CREATED_AT: ts,
              CREATED_BY: userId,
              UPDATED_AT: ts,
              UPDATED_BY: userId,
            },
          ];

      const newCredRow: Record<string, string> = {
        USER_ID: userId,
        EMAIL: email,
        DISPLAY_NAME: displayName,
        PASSWORD_HASH: hashPassword(password),
        RESET_STATUS: 'NONE',
        RESET_REQUESTED_AT: '',
        RESET_NOTE: '',
        MUST_CHANGE_PASSWORD: 'False',
        UPDATED_AT: ts,
        UPDATED_BY: userId,
      };

      const nextCredentials = existingCred
        ? credentials.map((c) =>
            (c.EMAIL || '').trim().toLowerCase() === email ? newCredRow : c
          )
        : [...credentials, newCredRow];

      const updates: Array<{
        tabName: string;
        headers: string[];
        rows: Array<Record<string, string>>;
      }> = [
        {
          tabName: USER_CREDENTIALS_SHEET_NAME,
          headers: USER_CREDENTIALS_HEADERS,
          rows: nextCredentials,
        },
      ];
      if (!existingUser) {
        updates.push({
          tabName: USERS_SHEET_NAME,
          headers: USERS_HEADERS,
          rows: nextUsers,
        });
      }

      await writeSheetsData(token, spreadsheetId, updates);

      const sessionToken = signSessionToken({
        userId,
        email,
        displayName,
        role: assignedRole,
        spreadsheetId,
      });

      res.json({
        sessionToken,
        user: {
          userId,
          email,
          displayName,
          role: assignedRole,
          mustChangePassword: false,
        },
        users: nextUsers,
        credentials: nextCredentials,
      });
    } catch (err) {
      sendRouteError(res, err, 'Gagal mendaftarkan akun baru ke Google Sheets.');
    }
  });

  // 4. Direct OAuth Sheets Forgot Password
  app.post('/api/auth/sheets-forgot-password', async (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'TOKEN_EXPIRED' });
      return;
    }

    const spreadsheetId = typeof req.body?.spreadsheetId === 'string' ? req.body.spreadsheetId.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const rawNote = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
    const note = rawNote.slice(0, 240);

    if (!SPREADSHEET_ID_REGEX.test(spreadsheetId)) {
      res.status(400).json({ error: 'ID Google Spreadsheet tidak valid.' });
      return;
    }
    if (!USERNAME_REGEX.test(email)) {
      res.status(400).json({ error: 'Masukkan username atau email yang valid.' });
      return;
    }

    const neutralMessage =
      'Permintaan reset kata sandi telah diproses. Jika akun terdaftar pada database perusahaan, Level 1 Admin akan melihat permintaan Anda di Pengaturan → Manajemen Pengguna.';

    try {
      const { hasCredentialsTab, users, credentials } = await fetchUsersAndCredentials(
        token,
        spreadsheetId
      );

      const matchedUser = users.find((u) => (u.USERNAME || '').trim().toLowerCase() === email);
      const matchedCred = credentials.find((c) => (c.EMAIL || '').trim().toLowerCase() === email);

      if (!matchedUser && !matchedCred) {
        res.json({ ok: true, message: neutralMessage, credentials });
        return;
      }

      if (!hasCredentialsTab) {
        await ensureTabExists(
          token,
          spreadsheetId,
          USER_CREDENTIALS_SHEET_NAME,
          USER_CREDENTIALS_HEADERS.length
        );
      }

      const ts = nowJakartaTimestamp();
      const userId = matchedUser?.USER_ID || matchedCred?.USER_ID || generateUserId();
      const updatedRow: Record<string, string> = {
        USER_ID: userId,
        EMAIL: email,
        DISPLAY_NAME: matchedCred?.DISPLAY_NAME || matchedUser?.EMPLOYEE_ID || email.split('@')[0],
        PASSWORD_HASH: matchedCred?.PASSWORD_HASH || '',
        RESET_STATUS: 'REQUESTED',
        RESET_REQUESTED_AT: ts,
        RESET_NOTE: note || 'Permintaan reset dari formulir Lupa Password',
        MUST_CHANGE_PASSWORD: matchedCred?.MUST_CHANGE_PASSWORD || 'False',
        UPDATED_AT: ts,
        UPDATED_BY: userId,
      };

      const nextCredentials = matchedCred
        ? credentials.map((c) =>
            (c.EMAIL || '').trim().toLowerCase() === email ? updatedRow : c
          )
        : [...credentials, updatedRow];

      await writeSheetsData(token, spreadsheetId, [
        {
          tabName: USER_CREDENTIALS_SHEET_NAME,
          headers: USER_CREDENTIALS_HEADERS,
          rows: nextCredentials,
        },
      ]);

      res.json({ ok: true, message: neutralMessage, credentials: nextCredentials });
    } catch (err) {
      sendRouteError(res, err, 'Gagal mencatat permintaan reset kata sandi ke Google Sheets.');
    }
  });

  // 5. Direct OAuth Change Password
  app.post('/api/auth/sheets-change-password', async (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'TOKEN_EXPIRED' });
      return;
    }

    const sessionHeader = req.headers['x-session-token'];
    const sessionToken = typeof sessionHeader === 'string' ? sessionHeader.trim() : '';
    const session = verifySessionToken(sessionToken);
    if (!session) {
      res.status(401).json({ error: 'Sesi pengguna tidak valid atau sudah berakhir. Silakan login ulang.' });
      return;
    }

    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'Kata sandi baru minimal 8 karakter.' });
      return;
    }

    try {
      const { hasCredentialsTab, credentials } = await fetchUsersAndCredentials(
        token,
        session.spreadsheetId
      );

      const matchedCred = credentials.find(
        (c) => (c.EMAIL || '').trim().toLowerCase() === session.email
      );
      if (!matchedCred) {
        res.status(404).json({ error: 'Data kredensial pengguna tidak ditemukan di Google Sheets.' });
        return;
      }

      const mustChange = isTruthyString(matchedCred.MUST_CHANGE_PASSWORD);
      if (!mustChange) {
        if (!currentPassword || !verifyPassword(currentPassword, matchedCred.PASSWORD_HASH)) {
          res.status(401).json({ error: 'Kata sandi saat ini tidak sesuai.' });
          return;
        }
      }

      if (!hasCredentialsTab) {
        await ensureTabExists(
          token,
          session.spreadsheetId,
          USER_CREDENTIALS_SHEET_NAME,
          USER_CREDENTIALS_HEADERS.length
        );
      }

      const ts = nowJakartaTimestamp();
      const nextCredentials = credentials.map((c) =>
        (c.EMAIL || '').trim().toLowerCase() === session.email
          ? {
              ...c,
              PASSWORD_HASH: hashPassword(newPassword),
              RESET_STATUS: 'NONE',
              RESET_REQUESTED_AT: '',
              RESET_NOTE: '',
              MUST_CHANGE_PASSWORD: 'False',
              UPDATED_AT: ts,
              UPDATED_BY: session.userId,
            }
          : c
      );

      await writeSheetsData(token, session.spreadsheetId, [
        {
          tabName: USER_CREDENTIALS_SHEET_NAME,
          headers: USER_CREDENTIALS_HEADERS,
          rows: nextCredentials,
        },
      ]);

      res.json({ ok: true, credentials: nextCredentials });
    } catch (err) {
      sendRouteError(res, err, 'Gagal memperbarui kata sandi pada Google Sheets.');
    }
  });

  // ============================================================================
  // E. INDONESIAN ADMINISTRATIVE REGIONS PROXY (Cached, SSRF-Safe)
  // ============================================================================

  const wilayahCache = new Map<string, Array<{ code: string; name: string }>>();

  function toIndonesianTitleCase(input: string): string {
    const UPPER_WORDS = new Set(['DKI', 'DI', 'DIY', 'NAD', 'NTB', 'NTT', 'RI']);
    return input
      .toLowerCase()
      .split(/\s+/)
      .map((word) => {
        if (!word) return '';
        const up = word.toUpperCase();
        if (UPPER_WORDS.has(up)) return up;
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(' ')
      .trim();
  }

  async function fetchWilayahList(
    cacheKey: string,
    primaryUrl: string,
    fallbackUrl: string
  ): Promise<Array<{ code: string; name: string }>> {
    const cached = wilayahCache.get(cacheKey);
    if (cached && cached.length > 0) return cached;

    try {
      const res = await fetch(primaryUrl, { signal: AbortSignal.timeout(6000) });
      if (res.ok) {
        const json = (await res.json()) as { data?: Array<{ code?: string; name?: string }> };
        if (Array.isArray(json?.data) && json.data.length > 0) {
          const normalized = json.data
            .filter((item) => item && typeof item.code === 'string' && typeof item.name === 'string')
            .map((item) => ({
              code: String(item.code).trim(),
              name: String(item.name).trim(),
            }))
            .sort((a, b) => a.name.localeCompare(b.name, 'id'));
          wilayahCache.set(cacheKey, normalized);
          return normalized;
        }
      }
    } catch {
      // Fall through to secondary mirror
    }

    const fbRes = await fetch(fallbackUrl, { signal: AbortSignal.timeout(6000) });
    if (!fbRes.ok) {
      throw new Error(`Layanan data wilayah tidak tersedia (HTTP ${fbRes.status}).`);
    }
    const fbJson = (await fbRes.json()) as Array<{ id?: string; name?: string }>;
    if (!Array.isArray(fbJson)) {
      throw new Error('Format respons layanan wilayah tidak valid.');
    }
    const normalized = fbJson
      .filter((item) => item && item.id && item.name)
      .map((item) => ({
        code: String(item.id).trim(),
        name: toIndonesianTitleCase(String(item.name).trim()),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
    wilayahCache.set(cacheKey, normalized);
    return normalized;
  }

  app.get('/api/wilayah/provinces', async (_req: Request, res: Response) => {
    try {
      const data = await fetchWilayahList(
        'provinces',
        'https://wilayah.id/api/provinces.json',
        'https://www.emsifa.com/api-wilayah-indonesia/api/provinces.json'
      );
      res.json({ ok: true, data });
    } catch (err) {
      sendRouteError(res, err, 'Gagal memuat daftar provinsi Indonesia.');
    }
  });

  app.get('/api/wilayah/regencies/:provinceCode', async (req: Request, res: Response) => {
    const code = String(req.params.provinceCode || '').trim();
    if (!/^\d{2}$/.test(code)) {
      res.status(400).json({ error: 'Kode provinsi tidak valid.' });
      return;
    }
    try {
      const data = await fetchWilayahList(
        `regencies:${code}`,
        `https://wilayah.id/api/regencies/${code}.json`,
        `https://www.emsifa.com/api-wilayah-indonesia/api/regencies/${code}.json`
      );
      res.json({ ok: true, data });
    } catch (err) {
      sendRouteError(res, err, 'Gagal memuat daftar kota/kabupaten.');
    }
  });

  app.get('/api/wilayah/districts/:regencyCode', async (req: Request, res: Response) => {
    const code = String(req.params.regencyCode || '').trim();
    if (!/^\d{2}\.\d{2}$|^\d{4}$/.test(code)) {
      res.status(400).json({ error: 'Kode kota/kabupaten tidak valid.' });
      return;
    }
    const dottedCode = code.includes('.') ? code : `${code.slice(0, 2)}.${code.slice(2)}`;
    const compactCode = code.replace(/\./g, '');
    try {
      const data = await fetchWilayahList(
        `districts:${dottedCode}`,
        `https://wilayah.id/api/districts/${dottedCode}.json`,
        `https://www.emsifa.com/api-wilayah-indonesia/api/districts/${compactCode}.json`
      );
      res.json({ ok: true, data });
    } catch (err) {
      sendRouteError(res, err, 'Gagal memuat daftar kecamatan.');
    }
  });

  app.get('/api/wilayah/villages/:districtCode', async (req: Request, res: Response) => {
    const code = String(req.params.districtCode || '').trim();
    if (!/^\d{2}\.\d{2}\.\d{2}$|^\d{6,7}$/.test(code)) {
      res.status(400).json({ error: 'Kode kecamatan tidak valid.' });
      return;
    }
    const dottedCode = code.includes('.')
      ? code
      : `${code.slice(0, 2)}.${code.slice(2, 4)}.${code.slice(4, 6)}`;
    const compactCode = code.replace(/\./g, '');
    try {
      const data = await fetchWilayahList(
        `villages:${dottedCode}`,
        `https://wilayah.id/api/villages/${dottedCode}.json`,
        `https://www.emsifa.com/api-wilayah-indonesia/api/villages/${compactCode}.json`
      );
      res.json({ ok: true, data });
    } catch (err) {
      sendRouteError(res, err, 'Gagal memuat daftar kelurahan/desa.');
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AsetKu Enterprise server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
