import { ComplianceAlert, DatabaseState } from '../types/inventory';

/**
 * Formats current date/time in Asia/Jakarta timezone as dd/MM/yyyy HH:mm:ss
 */
export function nowJakartaTimestamp(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}:${get('second')}`;
}

export function todayJakartaDate(): string {
  return nowJakartaTimestamp().split(' ')[0];
}

/**
 * Parses dd/MM/yyyy or yyyy-MM-dd into a local midnight Date object
 */
export function parseDateFlexible(input?: string | null): Date | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed || trimmed === '—' || trimmed === '-') return null;

  // dd/MM/yyyy (possibly followed by time)
  const datePart = trimmed.split(' ')[0];
  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(datePart);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(year, month - 1, day);
    }
  }

  // yyyy-MM-dd
  const ymdMatch = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(datePart);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    return new Date(year, month - 1, day);
  }

  return null;
}

export function formatToInputDate(ddmmyyyy?: string): string {
  const d = parseDateFlexible(ddmmyyyy);
  if (!d) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatFromInputDate(isoDate?: string): string {
  if (!isoDate) return '';
  const d = parseDateFlexible(isoDate);
  if (!d) return isoDate;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatDateDisplay(d: Date): string {
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function parseNumericValue(val?: string | number | null): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (!val) return 0;
  const cleaned = String(val).replace(/[^\d.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export function formatIDR(amount: number | string): string {
  const num = parseNumericValue(amount);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatCompactIDR(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `Rp ${(amount / 1_000_000_000).toFixed(2)} M`;
  }
  if (amount >= 1_000_000) {
    return `Rp ${(amount / 1_000_000).toFixed(1)} Jt`;
  }
  return formatIDR(amount);
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  const ts = Date.now().toString().slice(-5);
  return `${prefix}-${ts}${rand}`;
}

/**
 * Generates a unique automatic ASSET_CODE based on Company Prefix, Category Code,
 * Subcategory Code, and an auto-incrementing 3-digit sequence number.
 * Example: INV-IT-017-002-001 or INV-APAR-001-001-002
 */
export function generateNextAssetCode(
  db: DatabaseState,
  categoryId: string,
  subcategoryId: string,
  excludeAssetId?: string
): string {
  const sanitizeSeg = (raw: string, fallback: string): string => {
    const cleaned = raw
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    return cleaned || fallback;
  };

  const prefixSeg = sanitizeSeg(db.COMPANY_PROFILE?.ASSET_CODE_PREFIX || '', 'INV');
  const cat = db.ASSET_CATEGORIES.find((c) => c.CATEGORY_ID === categoryId);
  const sub = db.ASSET_SUBCATEGORIES.find((s) => s.SUBCATEGORY_ID === subcategoryId);

  const catSeg = sanitizeSeg(cat?.CATEGORY_CODE || cat?.CATEGORY_ID || '', 'AST');
  const rawSubCode = (sub?.SUBCATEGORY_CODE || '').trim();
  const subSeg = rawSubCode ? sanitizeSeg(rawSubCode, '') : '';

  const basePrefix = subSeg ? `${prefixSeg}-${catSeg}-${subSeg}` : `${prefixSeg}-${catSeg}`;

  const existingCodes = new Set(
    db.ASSETS.filter((a) => a.ASSET_ID !== excludeAssetId).map((a) =>
      a.ASSET_CODE.trim().toUpperCase()
    )
  );

  const escapedBase = basePrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const seqRegex = new RegExp(`^${escapedBase}-(\\d+)$`);
  let maxSeq = 0;

  for (const a of db.ASSETS) {
    if (a.ASSET_ID === excludeAssetId) continue;
    const code = a.ASSET_CODE.trim().toUpperCase();
    const match = seqRegex.exec(code);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }

  let nextSeq = maxSeq + 1;
  let candidate = `${basePrefix}-${String(nextSeq).padStart(3, '0')}`;
  while (existingCodes.has(candidate)) {
    nextSeq += 1;
    candidate = `${basePrefix}-${String(nextSeq).padStart(3, '0')}`;
  }
  return candidate;
}

export function isTruthyString(val?: string | boolean | null): boolean {
  if (typeof val === 'boolean') return val;
  if (!val) return false;
  const normalized = String(val).trim().toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'ya';
}

export function daysUntil(target: Date): number {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function computeComplianceAlerts(db: DatabaseState): ComplianceAlert[] {
  const alerts: ComplianceAlert[] = [];
  const assetMap = new Map(db.ASSETS.map((a) => [a.ASSET_ID, a]));
  const catMap = new Map(db.ASSET_CATEGORIES.map((c) => [c.CATEGORY_ID, c.CATEGORY_NAME]));
  const locMap = new Map(db.ASSET_LOCATIONS.map((l) => [l.LOCATION_ID, l.LOCATION_NAME]));

  const pushIfAlertable = (
    id: string,
    assetId: string,
    sourceType: ComplianceAlert['sourceType'],
    title: string,
    subtitle: string,
    dueDate: Date
  ) => {
    const asset = assetMap.get(assetId);
    if (!asset || !isTruthyString(asset.IS_ACTIVE)) return;
    const days = daysUntil(dueDate);
    if (days > 60) return;

    const severity: ComplianceAlert['severity'] =
      days < 0 ? 'OVERDUE' : days <= 30 ? 'URGENT_30' : 'UPCOMING_60';

    alerts.push({
      id,
      assetId,
      assetCode: asset.ASSET_CODE,
      assetName: asset.ASSET_NAME,
      categoryName: catMap.get(asset.CATEGORY_ID) ?? asset.CATEGORY_ID,
      locationName: locMap.get(asset.LOCATION_ID) ?? 'Belum ditentukan',
      sourceType,
      title,
      subtitle,
      dueDateStr: formatDateDisplay(dueDate),
      daysRemaining: days,
      severity,
    });
  };

  // 1. Document Expiry (ASSET_DOCUMENTS.EXPIRY_DATE)
  for (const doc of db.ASSET_DOCUMENTS) {
    if (!isTruthyString(doc.IS_ACTIVE)) continue;
    const exp = parseDateFlexible(doc.EXPIRY_DATE);
    if (!exp) continue;
    pushIfAlertable(
      `doc-${doc.DOCUMENT_ID}`,
      doc.ASSET_ID,
      'DOCUMENT_EXPIRY',
      `${doc.DOCUMENT_TYPE || 'Dokumen'}: ${doc.DOCUMENT_NAME}`,
      `No. ${doc.DOCUMENT_NUMBER || '-'} · Status Verifikasi: ${doc.VERIFICATION_STATUS || 'Belum diverifikasi'}`,
      exp
    );
  }

  // 2. APAR Service Schedule (ASSET_APAR.NEXT_SERVICE_DATE)
  const aparRows = db.specs['ASSET_APAR'] ?? [];
  for (const row of aparRows) {
    const nextService = parseDateFlexible(row.NEXT_SERVICE_DATE);
    if (!nextService) continue;
    pushIfAlertable(
      `apar-${row.ASSET_ID}`,
      row.ASSET_ID,
      'APAR_SERVICE',
      `Jadwal Servis / Refill APAR (${row.APAR_TYPE || row.EXTINGUISHING_AGENT || 'APAR'})`,
      `SN: ${row.SERIAL_NUMBER || '-'} · Kapasitas: ${row.CAPACITY_VALUE || '-'} ${row.CAPACITY_UNIT || ''}`,
      nextService
    );
  }

  // 3. Lab / QC Calibration Schedule (ASSET_LAB_QC_EQUIPMENT)
  const labRows = db.specs['ASSET_LAB_QC_EQUIPMENT'] ?? [];
  for (const row of labRows) {
    if (!isTruthyString(row.CALIBRATION_REQUIRED)) continue;
    const intervalVal = parseNumericValue(row.CALIBRATION_INTERVAL_VALUE);
    if (intervalVal <= 0) continue;

    // Look for latest calibration document for this asset, fallback to INSTALLATION_DATE
    const calDocs = db.ASSET_DOCUMENTS.filter(
      (d) =>
        d.ASSET_ID === row.ASSET_ID &&
        isTruthyString(d.IS_ACTIVE) &&
        /kalibrasi|calibration/i.test(`${d.DOCUMENT_TYPE} ${d.DOCUMENT_NAME}`)
    );

    let baseDate: Date | null = null;
    for (const d of calDocs) {
      const exp = parseDateFlexible(d.EXPIRY_DATE);
      if (exp) {
        // Already tracked in document expiry if EXPIRY_DATE is set, skip duplicate
        baseDate = null;
        break;
      }
      const iss = parseDateFlexible(d.ISSUE_DATE);
      if (iss && (!baseDate || iss > baseDate)) baseDate = iss;
    }

    // If no calibration doc with expiry, compute next due from latest issue date or installation date
    const hasCalDocWithExpiry = calDocs.some((d) => parseDateFlexible(d.EXPIRY_DATE) !== null);
    if (hasCalDocWithExpiry) continue;

    if (!baseDate) {
      baseDate = parseDateFlexible(row.INSTALLATION_DATE);
    }
    if (!baseDate) continue;

    const nextCal = new Date(baseDate.getTime());
    const unit = (row.CALIBRATION_INTERVAL_UNIT || 'Bulan').toLowerCase();
    if (unit.includes('tahun') || unit.includes('year')) {
      nextCal.setFullYear(nextCal.getFullYear() + intervalVal);
    } else if (unit.includes('hari') || unit.includes('day')) {
      nextCal.setDate(nextCal.getDate() + intervalVal);
    } else {
      nextCal.setMonth(nextCal.getMonth() + intervalVal);
    }

    pushIfAlertable(
      `lab-${row.ASSET_ID}`,
      row.ASSET_ID,
      'LAB_CALIBRATION',
      `Kalibrasi Berkala Alat Lab/QC (${row.EQUIPMENT_TYPE || row.MODEL || 'Instrumen'})`,
      `Interval: ${intervalVal} ${row.CALIBRATION_INTERVAL_UNIT || 'Bulan'} · Parameter: ${row.MEASUREMENT_PARAMETER || '-'}`,
      nextCal
    );
  }

  // 4. Vehicle STNK Due Date (ASSET_VEHICLES.STNK_EXPIRY_DATE)
  const vehicleRows = db.specs['ASSET_VEHICLES'] ?? [];
  for (const row of vehicleRows) {
    const stnkExp = parseDateFlexible(row.STNK_EXPIRY_DATE);
    if (!stnkExp) continue;
    const hasStnkDocWithExpiry = db.ASSET_DOCUMENTS.some(
      (d) =>
        d.ASSET_ID === row.ASSET_ID &&
        isTruthyString(d.IS_ACTIVE) &&
        /stnk/i.test(`${d.DOCUMENT_TYPE} ${d.DOCUMENT_NAME}`) &&
        parseDateFlexible(d.EXPIRY_DATE) !== null
    );
    if (hasStnkDocWithExpiry) continue;
    pushIfAlertable(
      `veh-stnk-${row.ASSET_ID}`,
      row.ASSET_ID,
      'DOCUMENT_EXPIRY',
      `Jatuh Tempo STNK (${row.LICENSE_PLATE || row.MODEL || 'Kendaraan'})`,
      `${[row.BRAND, row.MODEL].filter(Boolean).join(' ') || 'Kendaraan Perusahaan'} · No. Polisi: ${row.LICENSE_PLATE || '-'}`,
      stnkExp
    );
  }

  return alerts.sort((a, b) => a.daysRemaining - b.daysRemaining);
}
