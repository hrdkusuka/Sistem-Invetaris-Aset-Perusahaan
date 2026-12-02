export interface WilayahItem {
  code: string;
  name: string;
}

const clientCache = new Map<string, WilayahItem[]>();

async function requestWilayah(endpoint: string): Promise<WilayahItem[]> {
  const cached = clientCache.get(endpoint);
  if (cached) return cached;

  const res = await fetch(endpoint);
  if (!res.ok) {
    throw new Error(`Gagal memuat data wilayah (HTTP ${res.status})`);
  }
  const json = (await res.json()) as { ok?: boolean; data?: WilayahItem[]; error?: string };
  if (!json.ok || !Array.isArray(json.data)) {
    throw new Error(json.error || 'Data wilayah tidak valid.');
  }
  clientCache.set(endpoint, json.data);
  return json.data;
}

export function fetchWilayahProvinces(): Promise<WilayahItem[]> {
  return requestWilayah('/api/wilayah/provinces');
}

export function fetchWilayahRegencies(provinceCode: string): Promise<WilayahItem[]> {
  if (!provinceCode) return Promise.resolve([]);
  return requestWilayah(`/api/wilayah/regencies/${encodeURIComponent(provinceCode)}`);
}

export function fetchWilayahDistricts(regencyCode: string): Promise<WilayahItem[]> {
  if (!regencyCode) return Promise.resolve([]);
  return requestWilayah(`/api/wilayah/districts/${encodeURIComponent(regencyCode)}`);
}

export function fetchWilayahVillages(districtCode: string): Promise<WilayahItem[]> {
  if (!districtCode) return Promise.resolve([]);
  return requestWilayah(`/api/wilayah/villages/${encodeURIComponent(districtCode)}`);
}

function normalizeWilayahText(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(kota administrasi|kabupaten administrasi|kabupaten|kota|kab\.|provinsi|prov\.|kecamatan|kec\.|kelurahan|kel\.|desa)\b/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Matches a stored location region string (e.g. "Jakarta Selatan" or "DKI Jakarta")
 * against official wilayah list items for smooth cascading pre-selection on edit.
 */
export function findMatchingWilayah(
  list: WilayahItem[],
  targetName: string
): WilayahItem | undefined {
  const raw = (targetName || '').trim().toLowerCase();
  if (!raw) return undefined;

  const exact = list.find((item) => item.name.toLowerCase() === raw);
  if (exact) return exact;

  const normTarget = normalizeWilayahText(targetName);
  if (!normTarget) return undefined;

  const normExact = list.find((item) => normalizeWilayahText(item.name) === normTarget);
  if (normExact) return normExact;

  return list.find((item) => {
    const normItem = normalizeWilayahText(item.name);
    return normItem.includes(normTarget) || normTarget.includes(normItem);
  });
}
