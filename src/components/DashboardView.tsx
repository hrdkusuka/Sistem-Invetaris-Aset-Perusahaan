import React, { useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Edit3,
  Eye,
  QrCode,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { AssetRecord, ComplianceAlert, DatabaseState } from '../types/inventory';
import {
  formatCompactIDR,
  formatIDR,
  isTruthyString,
  parseNumericValue,
} from '../utils/formatters';

interface DashboardViewProps {
  db: DatabaseState;
  alerts: ComplianceAlert[];
  canWrite: boolean;
  onSelectAsset: (assetId: string) => void;
  onEditAsset: (asset: AssetRecord) => void;
  onSendToQrPrint: (assetIds: string[]) => void;
  onNavigateAlerts: () => void;
}

const CONDITION_COLORS: Record<string, string> = {
  BAIK: '#16A34A',
  RUSAK_RINGAN: '#D97706',
  RUSAK_BERAT: '#DC2626',
  TIDAK_LAYAK: '#64748B',
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  db,
  alerts,
  canWrite,
  onSelectAsset,
  onEditAsset,
  onSendToQrPrint,
  onNavigateAlerts,
}) => {
  const assetListRef = useRef<HTMLElement | null>(null);
  const [assetSearch, setAssetSearch] = useState('');
  const [filterCatId, setFilterCatId] = useState('');
  const [filterLocId, setFilterLocId] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterCondition, setFilterCondition] = useState('');

  const handleFilterCategoryInline = (categoryId: string) => {
    setFilterCatId(categoryId);
    setFilterLocId('');
    assetListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleFilterLocationInline = (locationId: string) => {
    setFilterLocId(locationId);
    setFilterCatId('');
    assetListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const catNameMap = useMemo(
    () => new Map(db.ASSET_CATEGORIES.map((c) => [c.CATEGORY_ID, c.CATEGORY_NAME])),
    [db.ASSET_CATEGORIES]
  );
  const locNameMap = useMemo(
    () => new Map(db.ASSET_LOCATIONS.map((l) => [l.LOCATION_ID, l.LOCATION_NAME])),
    [db.ASSET_LOCATIONS]
  );

  const filteredAssetRows = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    return db.ASSETS.filter((a) => {
      if (filterCatId && a.CATEGORY_ID !== filterCatId) return false;
      if (filterLocId && a.LOCATION_ID !== filterLocId) return false;
      if (filterStatus && (a.ASSET_STATUS || '').toUpperCase() !== filterStatus.toUpperCase()) return false;
      if (filterCondition && (a.ASSET_CONDITION || '').toUpperCase() !== filterCondition.toUpperCase()) return false;
      if (!q) return true;
      const cat = catNameMap.get(a.CATEGORY_ID) || '';
      const loc = locNameMap.get(a.LOCATION_ID) || '';
      return `${a.ASSET_CODE} ${a.ASSET_NAME} ${cat} ${loc} ${a.ASSET_STATUS} ${a.ASSET_CONDITION}`
        .toLowerCase()
        .includes(q);
    });
  }, [db.ASSETS, assetSearch, filterCatId, filterLocId, filterStatus, filterCondition, catNameMap, locNameMap]);
  const analytics = useMemo(() => {
    const activeAssets = db.ASSETS.filter((a) => isTruthyString(a.IS_ACTIVE));
    const totalValue = activeAssets.reduce(
      (sum, a) => sum + parseNumericValue(a.ACQUISITION_PRICE),
      0
    );
    const totalUnits = activeAssets.reduce(
      (sum, a) => sum + Math.max(1, parseNumericValue(a.QUANTITY)),
      0
    );

    // Count spec completeness
    const specAssetIds = new Set<string>();
    Object.values(db.specs).forEach((rows) => {
      rows.forEach((r) => {
        if (r.ASSET_ID) specAssetIds.add(r.ASSET_ID);
      });
    });
    const withSpecCount = activeAssets.filter((a) => specAssetIds.has(a.ASSET_ID)).length;
    const specCoveragePct =
      activeAssets.length > 0 ? Math.round((withSpecCount / activeAssets.length) * 100) : 0;

    // By Location
    const locMap = new Map(db.ASSET_LOCATIONS.map((l) => [l.LOCATION_ID, l.LOCATION_NAME]));
    const byLocMap = new Map<string, { id: string; name: string; value: number; count: number }>();
    for (const a of activeAssets) {
      const id = a.LOCATION_ID || 'UNASSIGNED';
      const name = locMap.get(id) || 'Belum Ditentukan';
      const curr = byLocMap.get(id) || { id, name, value: 0, count: 0 };
      curr.value += parseNumericValue(a.ACQUISITION_PRICE);
      curr.count += 1;
      byLocMap.set(id, curr);
    }
    const byLocation = Array.from(byLocMap.values()).sort((a, b) => b.value - a.value);

    // By Department
    const deptMap = new Map(db.DEPARTMENTS.map((d) => [d.DEPARTMENT_ID, d.DEPARTMENT_NAME]));
    const byDeptMap = new Map<string, { id: string; name: string; value: number; count: number }>();
    for (const a of activeAssets) {
      const id = a.DEPARTMENT_ID || 'UNASSIGNED';
      const name = deptMap.get(id) || 'Tanpa Departemen';
      const curr = byDeptMap.get(id) || { id, name, value: 0, count: 0 };
      curr.value += parseNumericValue(a.ACQUISITION_PRICE);
      curr.count += 1;
      byDeptMap.set(id, curr);
    }
    const byDepartment = Array.from(byDeptMap.values()).sort((a, b) => b.value - a.value);

    // By Category (Top 8 by value)
    const catMap = new Map(db.ASSET_CATEGORIES.map((c) => [c.CATEGORY_ID, c.CATEGORY_NAME]));
    const byCatMap = new Map<string, { id: string; name: string; value: number; count: number }>();
    for (const a of activeAssets) {
      const id = a.CATEGORY_ID || 'OTHER';
      const name = catMap.get(id) || id;
      const curr = byCatMap.get(id) || { id, name, value: 0, count: 0 };
      curr.value += parseNumericValue(a.ACQUISITION_PRICE);
      curr.count += 1;
      byCatMap.set(id, curr);
    }
    const byCategory = Array.from(byCatMap.values())
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);

    // Condition Breakdown
    const condCounts = new Map<string, number>();
    for (const a of activeAssets) {
      const c = (a.ASSET_CONDITION || 'BAIK').toUpperCase();
      condCounts.set(c, (condCounts.get(c) ?? 0) + 1);
    }
    const byCondition = Array.from(condCounts.entries()).map(([key, value]) => ({
      key,
      name: key.replace(/_/g, ' '),
      value,
      color: CONDITION_COLORS[key] || '#1D4ED8',
    }));

    return {
      activeCount: activeAssets.length,
      totalUnits,
      totalValue,
      specCoveragePct,
      withSpecCount,
      byLocation,
      byDepartment,
      byCategory,
      byCondition,
    };
  }, [db]);

  const overdueCount = alerts.filter((a) => a.severity === 'OVERDUE').length;
  const urgentCount = alerts.filter((a) => a.severity === 'URGENT_30').length;

  return (
    <div className="space-y-6">
      {/* KPI Strip — Single-elevation flat bordered metric grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Total Aset Aktif</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {analytics.activeCount.toLocaleString('id-ID')}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {analytics.totalUnits.toLocaleString('id-ID')} total unit · {analytics.byCategory.length} kategori aktif
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Total Nilai Perolehan</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#0F294A] tabular-nums">
            {formatCompactIDR(analytics.totalValue)}
          </div>
          <div className="mt-1.5 font-mono text-xs text-slate-500 tabular-nums truncate" title={formatIDR(analytics.totalValue)}>
            {formatIDR(analytics.totalValue)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between">
            <div className="text-xs font-medium text-slate-500">Peringatan Jatuh Tempo</div>
            <button
              type="button"
              onClick={onNavigateAlerts}
              className="text-xs font-medium text-[#1D4ED8] hover:underline inline-flex items-center gap-0.5 whitespace-nowrap"
            >
              Lihat semua
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {alerts.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-600 tabular-nums flex items-center gap-2">
            <span className={overdueCount > 0 ? 'text-red-600 font-medium' : 'text-slate-500'}>
              {overdueCount} lewat batas
            </span>
            <span aria-hidden="true">·</span>
            <span className={urgentCount > 0 ? 'text-amber-700 font-medium' : 'text-slate-500'}>
              {urgentCount} dalam 30 hari
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Kelengkapan Spesifikasi 1:1</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {analytics.specCoveragePct}%
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {analytics.withSpecCount} dari {analytics.activeCount} aset terisi detail teknis
          </div>
        </div>
      </section>

      {/* Primary Charts Row: Value by Location & Department */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Nilai Aset per Lokasi
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Akumulasi nilai perolehan (IDR) berdasarkan master ASSET_LOCATIONS
              </p>
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {analytics.byLocation.length} lokasi
            </span>
          </div>

          {analytics.byLocation.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              Belum ada data aset untuk ditampilkan.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.byLocation}
                  margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => formatCompactIDR(Number(v))}
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                    width={76}
                  />
                  <Tooltip
                    formatter={(val: unknown) => [formatIDR(Number(val)), 'Nilai Aset']}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#CBD5E1',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="value"
                    fill="#0F294A"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={48}
                    cursor="pointer"
                    onClick={(data) => {
                      if (data && typeof data.id === 'string' && data.id !== 'UNASSIGNED') {
                        handleFilterLocationInline(data.id);
                      }
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Nilai Aset per Departemen
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Distribusi alokasi aset per unit kerja
              </p>
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {analytics.byDepartment.length} dept
            </span>
          </div>

          {analytics.byDepartment.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              Belum ada alokasi departemen.
            </div>
          ) : (
            <div className="space-y-3.5 max-h-64 overflow-y-auto pr-1">
              {analytics.byDepartment.map((dept) => {
                const pct =
                  analytics.totalValue > 0
                    ? Math.round((dept.value / analytics.totalValue) * 100)
                    : 0;
                return (
                  <div key={dept.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 truncate pr-2">{dept.name}</span>
                      <span className="font-mono text-slate-700 tabular-nums shrink-0">
                        {formatCompactIDR(dept.value)} · {dept.count} aset
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-[#1D4ED8] rounded-sm transition-all duration-300"
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Secondary Row: Compliance Alerts + Condition & Top Categories */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upcoming & Overdue Compliance Alerts */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Peringatan Jatuh Tempo Prioritas
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Dokumen legalitas, jadwal refill/servis APAR, dan kalibrasi Lab/QC
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateAlerts}
              className="px-3 py-1.5 text-xs font-medium text-[#0F294A] border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Kelola Peringatan
            </button>
          </div>

          {alerts.length === 0 ? (
            <div className="px-5 py-10 text-center space-y-2">
              <CheckCircle2 className="h-7 w-7 text-emerald-600 mx-auto" />
              <div className="text-sm font-medium text-slate-800">
                Semua dokumen, servis APAR, dan kalibrasi dalam kondisi aman
              </div>
              <p className="text-xs text-slate-500">
                Tidak ditemukan item yang melewati atau mendekati jatuh tempo 60 hari ke depan.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {alerts.slice(0, 6).map((alert) => {
                const isOverdue = alert.severity === 'OVERDUE';
                const isUrgent = alert.severity === 'URGENT_30';
                return (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => onSelectAsset(alert.assetId)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors flex items-start justify-between gap-4"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {isOverdue ? (
                        <ShieldAlert className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                      ) : isUrgent ? (
                        <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                      ) : (
                        <CalendarClock className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {alert.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 truncate">
                          <span className="font-mono text-slate-700">{alert.assetCode}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{alert.assetName}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{alert.locationName}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-xs font-semibold tabular-nums ${
                          isOverdue
                            ? 'text-red-600'
                            : isUrgent
                            ? 'text-amber-700'
                            : 'text-slate-700'
                        }`}
                      >
                        {isOverdue
                          ? `Lewat ${Math.abs(alert.daysRemaining)} hari`
                          : alert.daysRemaining === 0
                          ? 'Hari ini'
                          : `${alert.daysRemaining} hari lagi`}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                        {alert.dueDateStr}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Condition Breakdown + Top Categories */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Kondisi Fisik &amp; Kategori Terbesar
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ringkasan kondisi aset aktif dan nilai per kategori
            </p>
          </div>

          {analytics.byCondition.length > 0 ? (
            <div className="grid grid-cols-12 items-center gap-4">
              <div className="col-span-5 h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.byCondition}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={32}
                      outerRadius={54}
                      paddingAngle={2}
                    >
                      {analytics.byCondition.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="col-span-7 space-y-2">
                {analytics.byCondition.map((item) => (
                  <div key={item.key} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span
                        className="h-2.5 w-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="capitalize">{item.name.toLowerCase()}</span>
                    </span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-slate-400">
              Belum ada data kondisi aset.
            </div>
          )}

          <div className="border-t border-slate-100 pt-4">
            <div className="text-xs font-medium text-slate-500 mb-2.5">
              Kategori Berdasarkan Nilai Tertinggi
            </div>
            <div className="divide-y divide-slate-100">
              {analytics.byCategory.slice(0, 5).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleFilterCategoryInline(cat.id)}
                  className="w-full py-2 flex items-center justify-between text-xs hover:bg-slate-50 px-1.5 rounded transition-colors cursor-pointer"
                >
                  <span className="text-slate-700 truncate pr-3">{cat.name}</span>
                  <span className="font-mono text-slate-900 tabular-nums shrink-0">
                    {formatCompactIDR(cat.value)} · {cat.count}
                  </span>
                </button>
              ))}
              {analytics.byCategory.length === 0 && (
                <div className="py-3 text-xs text-slate-400">Belum ada aset tercatat.</div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Daftar Aset Terdaftar (Inline Searchable Inventory Table) */}
      <section
        ref={assetListRef}
        className="bg-white border border-slate-200 rounded-lg overflow-hidden scroll-mt-20"
      >
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#0F294A]">
              Daftar Aset Perusahaan ({filteredAssetRows.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik baris aset untuk membuka detail lengkap, mutasi, dokumen, atau cetak label QR.
            </p>
          </div>
          <div className="w-full lg:w-auto grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2">
            <div className="relative w-full sm:col-span-2 lg:w-52 lg:col-span-1">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={assetSearch}
                onChange={(e) => setAssetSearch(e.target.value)}
                placeholder="Cari kode / nama aset..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <select
              value={filterCatId}
              onChange={(e) => setFilterCatId(e.target.value)}
              aria-label="Filter Kategori"
              className="w-full lg:w-auto px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-700 lg:max-w-[170px]"
            >
              <option value="">Semua Kategori</option>
              {db.ASSET_CATEGORIES.map((c) => (
                <option key={c.CATEGORY_ID} value={c.CATEGORY_ID}>
                  {c.CATEGORY_NAME}
                </option>
              ))}
            </select>
            <select
              value={filterLocId}
              onChange={(e) => setFilterLocId(e.target.value)}
              aria-label="Filter Lokasi"
              className="w-full lg:w-auto px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-700 lg:max-w-[160px]"
            >
              <option value="">Semua Lokasi</option>
              {db.ASSET_LOCATIONS.map((l) => (
                <option key={l.LOCATION_ID} value={l.LOCATION_ID}>
                  {l.LOCATION_NAME}
                </option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              aria-label="Filter Status"
              className="w-full lg:w-auto px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-700"
            >
              <option value="">Semua Status</option>
              {(db.ASSET_STATUSES ?? []).map((s) => (
                <option key={s.STATUS_ID} value={s.STATUS_CODE}>
                  {s.STATUS_CODE}
                </option>
              ))}
            </select>
            <select
              value={filterCondition}
              onChange={(e) => setFilterCondition(e.target.value)}
              aria-label="Filter Kondisi"
              className="w-full lg:w-auto px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-700"
            >
              <option value="">Semua Kondisi</option>
              {(db.ASSET_CONDITIONS ?? []).map((c) => (
                <option key={c.CONDITION_ID} value={c.CONDITION_CODE}>
                  {c.CONDITION_CODE}
                </option>
              ))}
            </select>
            {(assetSearch || filterCatId || filterLocId || filterStatus || filterCondition) && (
              <button
                type="button"
                onClick={() => {
                  setAssetSearch('');
                  setFilterCatId('');
                  setFilterLocId('');
                  setFilterStatus('');
                  setFilterCondition('');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
              >
                <X className="h-3 w-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4">Kode Aset</th>
                <th className="py-2.5 px-4">Nama Aset</th>
                <th className="py-2.5 px-4">Kategori</th>
                <th className="py-2.5 px-4">Lokasi</th>
                <th className="py-2.5 px-4">Kondisi</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Nilai</th>
                <th className="py-2.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAssetRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    Tidak ada aset yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                filteredAssetRows.slice(0, 50).map((asset) => (
                  <tr key={asset.ASSET_ID} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-4 font-mono font-semibold text-[#0F294A] whitespace-nowrap">
                      {asset.ASSET_CODE}
                    </td>
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectAsset(asset.ASSET_ID)}
                        className="font-medium text-slate-900 hover:text-[#1D4ED8] text-left cursor-pointer"
                      >
                        {asset.ASSET_NAME}
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {catNameMap.get(asset.CATEGORY_ID) || asset.CATEGORY_ID}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {locNameMap.get(asset.LOCATION_ID) || '-'}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-700">
                      {asset.ASSET_CONDITION || '-'}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-700">
                      {asset.ASSET_STATUS || '-'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {formatIDR(asset.ACQUISITION_PRICE)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectAsset(asset.ASSET_ID)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
                        >
                          <Eye className="h-3 w-3" />
                          <span>Lihat</span>
                        </button>
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => onEditAsset(asset)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#1D4ED8] bg-blue-50/70 border border-blue-200 hover:bg-blue-100 rounded cursor-pointer"
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onSendToQrPrint([asset.ASSET_ID])}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
                          title="Cetak Label QR"
                        >
                          <QrCode className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {filteredAssetRows.length > 50 && (
          <div className="px-5 py-2.5 border-t border-slate-100 bg-slate-50 text-[11px] text-slate-500">
            Menampilkan 50 dari {filteredAssetRows.length} aset. Gunakan kolom pencarian atau filter di atas untuk mempersempit hasil.
          </div>
        )}
      </section>
    </div>
  );
};
