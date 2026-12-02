import React, { useMemo, useState } from 'react';
import { History, Search } from 'lucide-react';
import { DatabaseState } from '../types/inventory';

interface HistoryAuditViewProps {
  db: DatabaseState;
  onSelectAsset: (assetId: string) => void;
}

type HistoryTab = 'all' | 'general' | 'location' | 'assignment' | 'status';

export const HistoryAuditView: React.FC<HistoryAuditViewProps> = ({ db, onSelectAsset }) => {
  const [tab, setTab] = useState<HistoryTab>('all');
  const [query, setQuery] = useState('');

  const assetMap = useMemo(() => new Map(db.ASSETS.map((a) => [a.ASSET_ID, a])), [db.ASSETS]);
  const locMap = useMemo(() => new Map(db.ASSET_LOCATIONS.map((l) => [l.LOCATION_ID, l.LOCATION_NAME])), [db.ASSET_LOCATIONS]);
  const deptMap = useMemo(() => new Map(db.DEPARTMENTS.map((d) => [d.DEPARTMENT_ID, d.DEPARTMENT_NAME])), [db.DEPARTMENTS]);
  const empMap = useMemo(() => new Map(db.EMPLOYEES.map((e) => [e.EMPLOYEE_ID, e.EMPLOYEE_NAME])), [db.EMPLOYEES]);

  const rows = useMemo(() => {
    const items: Array<{
      id: string;
      source: Exclude<HistoryTab, 'all'>;
      sheetLabel: string;
      assetId: string;
      assetCode: string;
      assetName: string;
      detail: string;
      reason: string;
      timestamp: string;
      actor: string;
    }> = [];

    const getAssetMeta = (assetId: string) => {
      const a = assetMap.get(assetId);
      return {
        assetCode: a?.ASSET_CODE || assetId,
        assetName: a?.ASSET_NAME || 'Aset',
      };
    };

    db.ASSET_HISTORY.forEach((h) => {
      const m = getAssetMeta(h.ASSET_ID);
      items.push({
        id: `gen-${h.HISTORY_ID}`,
        source: 'general',
        sheetLabel: `ASSET_HISTORY · ${h.ACTION_TYPE}`,
        assetId: h.ASSET_ID,
        ...m,
        detail: `${h.FIELD_NAME}: ${h.OLD_VALUE || '-'} → ${h.NEW_VALUE || '-'}`,
        reason: h.CHANGE_REASON,
        timestamp: h.CHANGED_AT,
        actor: h.CHANGED_BY,
      });
    });

    db.ASSET_LOCATION_HISTORY.forEach((h) => {
      const m = getAssetMeta(h.ASSET_ID);
      items.push({
        id: `loc-${h.LOCATION_HISTORY_ID}`,
        source: 'location',
        sheetLabel: 'ASSET_LOCATION_HISTORY',
        assetId: h.ASSET_ID,
        ...m,
        detail: `${locMap.get(h.FROM_LOCATION_ID) || h.FROM_LOCATION_ID || '-'} → ${locMap.get(h.TO_LOCATION_ID) || h.TO_LOCATION_ID}`,
        reason: h.CHANGE_REASON,
        timestamp: h.CREATED_AT || h.EFFECTIVE_DATE,
        actor: h.CREATED_BY,
      });
    });

    db.ASSET_ASSIGNMENT_HISTORY.forEach((h) => {
      const m = getAssetMeta(h.ASSET_ID);
      items.push({
        id: `asg-${h.ASSIGNMENT_HISTORY_ID}`,
        source: 'assignment',
        sheetLabel: 'ASSET_ASSIGNMENT_HISTORY',
        assetId: h.ASSET_ID,
        ...m,
        detail: `${empMap.get(h.FROM_EMPLOYEE_ID) || 'Tanpa PIC'} (${deptMap.get(h.FROM_DEPARTMENT_ID) || '-'}) → ${empMap.get(h.TO_EMPLOYEE_ID) || 'Tanpa PIC'} (${deptMap.get(h.TO_DEPARTMENT_ID) || '-'})`,
        reason: h.CHANGE_REASON,
        timestamp: h.CREATED_AT || h.EFFECTIVE_DATE,
        actor: h.CREATED_BY,
      });
    });

    db.ASSET_STATUS_HISTORY.forEach((h) => {
      const m = getAssetMeta(h.ASSET_ID);
      items.push({
        id: `sts-${h.STATUS_HISTORY_ID}`,
        source: 'status',
        sheetLabel: 'ASSET_STATUS_HISTORY',
        assetId: h.ASSET_ID,
        ...m,
        detail: `${h.OLD_STATUS || '-'} → ${h.NEW_STATUS}`,
        reason: h.CHANGE_REASON,
        timestamp: h.CREATED_AT || h.EFFECTIVE_DATE,
        actor: h.CREATED_BY,
      });
    });

    const q = query.trim().toLowerCase();
    return items
      .filter((item) => {
        if (tab !== 'all' && item.source !== tab) return false;
        if (!q) return true;
        return [item.assetCode, item.assetName, item.detail, item.reason, item.actor, item.sheetLabel]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .reverse();
  }, [db, tab, query, assetMap, locMap, deptMap, empMap]);

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden min-w-0 max-w-full">
      <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 min-w-0">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto min-w-0 max-w-full w-full md:w-auto">
          {(
            [
              ['all', 'Semua Riwayat'],
              ['general', `Umum (${db.ASSET_HISTORY.length})`],
              ['location', `Lokasi (${db.ASSET_LOCATION_HISTORY.length})`],
              ['assignment', `Serah Terima (${db.ASSET_ASSIGNMENT_HISTORY.length})`],
              ['status', `Status (${db.ASSET_STATUS_HISTORY.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                tab === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64 shrink-0">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari kode aset, alasan, pelaku..."
            className="w-full rounded-md border border-slate-300 pl-8 pr-3 py-1.5 text-xs"
          />
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="py-14 text-center space-y-2">
          <History className="h-7 w-7 text-slate-300 mx-auto" />
          <div className="text-sm font-medium text-slate-700">Belum ada catatan histori audit</div>
          <p className="text-xs text-slate-500">
            Setiap penambahan aset, mutasi lokasi, serah-terima PIC, dan perubahan status dicatat otomatis di sini.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="py-3 px-4">Waktu (WIB)</th>
                <th className="py-3 px-4">Sheet Audit</th>
                <th className="py-3 px-4">Aset</th>
                <th className="py-3 px-4">Perubahan</th>
                <th className="py-3 px-4">Alasan</th>
                <th className="py-3 px-4">Oleh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                    {r.timestamp || '-'}
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-[#0F294A] whitespace-nowrap">
                    {r.sheetLabel}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onSelectAsset(r.assetId)}
                      className="text-left hover:underline"
                    >
                      <span className="font-mono font-medium text-slate-900">{r.assetCode}</span>
                      <span className="text-slate-500"> · {r.assetName}</span>
                    </button>
                  </td>
                  <td className="py-3 px-4 text-slate-800">{r.detail}</td>
                  <td className="py-3 px-4 text-slate-600">{r.reason || '—'}</td>
                  <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                    {r.actor || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
