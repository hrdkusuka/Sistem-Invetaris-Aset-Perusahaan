import React, { useMemo, useState } from 'react';
import { AlertCircle, CalendarClock, CheckCircle2, FileWarning, Flame, FlaskConical, ShieldAlert } from 'lucide-react';
import { AlertSeverity, AlertSourceType, ComplianceAlert } from '../types/inventory';

interface AlertsViewProps {
  alerts: ComplianceAlert[];
  onSelectAsset: (assetId: string) => void;
}

const SOURCE_LABELS: Record<AlertSourceType, string> = {
  DOCUMENT_EXPIRY: 'Dokumen Legalitas',
  APAR_SERVICE: 'Servis / Refill APAR',
  LAB_CALIBRATION: 'Kalibrasi Lab & QC',
};

export const AlertsView: React.FC<AlertsViewProps> = ({ alerts, onSelectAsset }) => {
  const [severityFilter, setSeverityFilter] = useState<'ALL' | AlertSeverity>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | AlertSourceType>('ALL');

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (severityFilter !== 'ALL' && a.severity !== severityFilter) return false;
      if (sourceFilter !== 'ALL' && a.sourceType !== sourceFilter) return false;
      return true;
    });
  }, [alerts, severityFilter, sourceFilter]);

  const counts = useMemo(
    () => ({
      overdue: alerts.filter((a) => a.severity === 'OVERDUE').length,
      urgent: alerts.filter((a) => a.severity === 'URGENT_30').length,
      upcoming: alerts.filter((a) => a.severity === 'UPCOMING_60').length,
    }),
    [alerts]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-red-700">
            <ShieldAlert className="h-4 w-4" />
            <span>Lewat Jatuh Tempo (Overdue)</span>
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-red-700 tabular-nums">
            {counts.overdue}
          </div>
          <div className="mt-1 text-xs text-slate-500">Perlu tindakan perpanjangan segera</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-amber-700">
            <AlertCircle className="h-4 w-4" />
            <span>Kritis ≤ 30 Hari</span>
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
            {counts.urgent}
          </div>
          <div className="mt-1 text-xs text-slate-500">Jadwalkan pembaruan bulan ini</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-[#0F294A]">
            <CalendarClock className="h-4 w-4" />
            <span>Mendatang 31–60 Hari</span>
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {counts.upcoming}
          </div>
          <div className="mt-1 text-xs text-slate-500">Persiapan dokumen &amp; anggaran servis</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-lg">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(
              [
                ['ALL', `Semua (${alerts.length})`],
                ['OVERDUE', `Overdue (${counts.overdue})`],
                ['URGENT_30', `≤ 30 Hari (${counts.urgent})`],
                ['UPCOMING_60', `31–60 Hari (${counts.upcoming})`],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setSeverityFilter(val)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  severityFilter === val
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="alert-source-filter" className="text-xs text-slate-500">
              Sumber:
            </label>
            <select
              id="alert-source-filter"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as 'ALL' | AlertSourceType)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="ALL">Semua Sumber Peringatan</option>
              <option value="DOCUMENT_EXPIRY">Dokumen (ASSET_DOCUMENTS)</option>
              <option value="APAR_SERVICE">Servis APAR (ASSET_APAR)</option>
              <option value="LAB_CALIBRATION">Kalibrasi Lab/QC (ASSET_LAB_QC)</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
            <div className="text-sm font-medium text-slate-900">
              Tidak ada peringatan pada filter ini
            </div>
            <p className="text-xs text-slate-500">
              Sistem memantau otomatis kolom EXPIRY_DATE dokumen, NEXT_SERVICE_DATE APAR, dan interval kalibrasi Lab/QC.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-4">Sumber</th>
                  <th className="py-3 px-4">Kode &amp; Nama Aset</th>
                  <th className="py-3 px-4">Detail Peringatan</th>
                  <th className="py-3 px-4">Lokasi</th>
                  <th className="py-3 px-4 text-right">Jatuh Tempo</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => {
                  const Icon =
                    item.sourceType === 'APAR_SERVICE'
                      ? Flame
                      : item.sourceType === 'LAB_CALIBRATION'
                      ? FlaskConical
                      : FileWarning;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-5 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold tabular-nums ${
                            item.severity === 'OVERDUE'
                              ? 'text-red-700'
                              : item.severity === 'URGENT_30'
                              ? 'text-amber-700'
                              : 'text-blue-700'
                          }`}
                        >
                          {item.severity === 'OVERDUE'
                            ? `Overdue (${Math.abs(item.daysRemaining)} hr)`
                            : item.daysRemaining === 0
                            ? 'Jatuh Tempo Hari Ini'
                            : `Sisa ${item.daysRemaining} hari`}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                          <Icon className="h-3.5 w-3.5 text-slate-500" />
                          <span>{SOURCE_LABELS[item.sourceType]}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono text-xs font-medium text-[#0F294A]">
                          {item.assetCode}
                        </div>
                        <div className="text-xs text-slate-700 truncate max-w-[220px]">
                          {item.assetName}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-xs font-medium text-slate-900">{item.title}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{item.subtitle}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {item.locationName}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                        {item.dueDateStr}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectAsset(item.assetId)}
                          className="text-xs font-medium text-[#1D4ED8] hover:underline"
                        >
                          Buka Aset
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
