import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  ArrowRight,
  Download,
  Eye,
  FileBarChart2,
  FileSpreadsheet,
  Info,
  Printer,
  QrCode,
  RotateCcw,
  Search,
} from 'lucide-react';
import { AssetRecord, CategoryRecord, DatabaseState } from '../types/inventory';
import {
  formatIDR,
  isTruthyString,
  nowJakartaTimestamp,
  parseNumericValue,
} from '../utils/formatters';

interface CategoryReportViewProps {
  db: DatabaseState;
  currentUserName: string;
  onSelectAsset: (assetId: string) => void;
  onPrintQrAssets: (assetIds: string[]) => void;
}

type ReportTab = 'summary' | 'detail';
type SummarySortKey = 'value_desc' | 'count_desc' | 'qty_desc' | 'name_asc';

interface CategoryGroupRow {
  categoryId: string;
  categoryCode: string;
  categoryName: string;
  subcategoryCount: number;
  assetCount: number;
  totalQuantity: number;
  totalValue: number;
  baikCount: number;
  attentionCount: number;
  activeCount: number;
  assets: AssetRecord[];
}

function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getDateStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function isAttentionCondition(cond: string): boolean {
  const upper = (cond || '').trim().toUpperCase();
  return (
    upper.includes('RUSAK') ||
    upper.includes('TIDAK_LAYAK') ||
    upper.includes('TIDAK LAYAK') ||
    upper.includes('PERBAIKAN')
  );
}

function getConditionTextClass(cond: string): string {
  const upper = (cond || '').trim().toUpperCase();
  if (upper === 'BAIK') return 'text-emerald-700';
  if (upper.includes('RINGAN')) return 'text-amber-700';
  if (upper.includes('BERAT') || upper.includes('TIDAK')) return 'text-red-700';
  return 'text-slate-600';
}

function getStatusTextClass(status: string): string {
  const upper = (status || '').trim().toUpperCase();
  if (upper === 'AKTIF') return 'text-emerald-700';
  if (upper === 'PERBAIKAN' || upper === 'DIPINJAM') return 'text-amber-700';
  if (upper === 'NONAKTIF' || upper === 'DIHAPUSBUKUKAN') return 'text-red-700';
  return 'text-slate-600';
}

export const CategoryReportView: React.FC<CategoryReportViewProps> = ({
  db,
  currentUserName,
  onSelectAsset,
  onPrintQrAssets,
}) => {
  const [reportTab, setReportTab] = useState<ReportTab>('summary');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [selectedLocationId, setSelectedLocationId] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedCondition, setSelectedCondition] = useState<string>('ALL');
  const [includeInactive, setIncludeInactive] = useState<boolean>(false);
  const [showEmptyCategories, setShowEmptyCategories] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SummarySortKey>('value_desc');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const catMap = useMemo(
    () => new Map<string, CategoryRecord>(db.ASSET_CATEGORIES.map((c) => [c.CATEGORY_ID, c])),
    [db.ASSET_CATEGORIES]
  );
  const subMap = useMemo(
    () => new Map(db.ASSET_SUBCATEGORIES.map((s) => [s.SUBCATEGORY_ID, s.SUBCATEGORY_NAME])),
    [db.ASSET_SUBCATEGORIES]
  );
  const locMap = useMemo(
    () => new Map(db.ASSET_LOCATIONS.map((l) => [l.LOCATION_ID, l.LOCATION_NAME])),
    [db.ASSET_LOCATIONS]
  );
  const deptMap = useMemo(
    () => new Map(db.DEPARTMENTS.map((d) => [d.DEPARTMENT_ID, d.DEPARTMENT_NAME])),
    [db.DEPARTMENTS]
  );
  const empMap = useMemo(
    () => new Map(db.EMPLOYEES.map((e) => [e.EMPLOYEE_ID, e.EMPLOYEE_NAME])),
    [db.EMPLOYEES]
  );
  const statusNameMap = useMemo(
    () =>
      new Map(
        db.ASSET_STATUSES.map((s) => [s.STATUS_CODE.trim().toUpperCase(), s.STATUS_NAME])
      ),
    [db.ASSET_STATUSES]
  );
  const conditionNameMap = useMemo(
    () =>
      new Map(
        db.ASSET_CONDITIONS.map((c) => [c.CONDITION_CODE.trim().toUpperCase(), c.CONDITION_NAME])
      ),
    [db.ASSET_CONDITIONS]
  );

  const formatStatusLabel = (code: string): string => {
    const clean = (code || '').trim();
    if (!clean) return '-';
    return statusNameMap.get(clean.toUpperCase()) || clean.replace(/_/g, ' ');
  };

  const formatConditionLabel = (code: string): string => {
    const clean = (code || '').trim();
    if (!clean) return '-';
    return conditionNameMap.get(clean.toUpperCase()) || clean.replace(/_/g, ' ');
  };

  const statusOptions = useMemo(() => {
    const map = new Map<string, string>();
    db.ASSET_STATUSES.forEach((s) => {
      if (s.STATUS_CODE) map.set(s.STATUS_CODE.trim().toUpperCase(), s.STATUS_NAME || s.STATUS_CODE);
    });
    db.ASSETS.forEach((a) => {
      const code = (a.ASSET_STATUS || '').trim().toUpperCase();
      if (code && !map.has(code)) map.set(code, code.replace(/_/g, ' '));
    });
    return Array.from(map.entries());
  }, [db.ASSET_STATUSES, db.ASSETS]);

  const conditionOptions = useMemo(() => {
    const map = new Map<string, string>();
    db.ASSET_CONDITIONS.forEach((c) => {
      if (c.CONDITION_CODE) {
        map.set(c.CONDITION_CODE.trim().toUpperCase(), c.CONDITION_NAME || c.CONDITION_CODE);
      }
    });
    db.ASSETS.forEach((a) => {
      const code = (a.ASSET_CONDITION || '').trim().toUpperCase();
      if (code && !map.has(code)) map.set(code, code.replace(/_/g, ' '));
    });
    return Array.from(map.entries());
  }, [db.ASSET_CONDITIONS, db.ASSETS]);

  const sortedCategories = useMemo(
    () =>
      [...db.ASSET_CATEGORIES].sort((a, b) => {
        const ao = parseNumericValue(a.SORT_ORDER);
        const bo = parseNumericValue(b.SORT_ORDER);
        if (ao !== bo) return ao - bo;
        return a.CATEGORY_NAME.localeCompare(b.CATEGORY_NAME, 'id');
      }),
    [db.ASSET_CATEGORIES]
  );

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.ASSETS.filter((a) => {
      if (!includeInactive && !isTruthyString(a.IS_ACTIVE)) return false;
      if (selectedCategoryId !== 'ALL' && a.CATEGORY_ID !== selectedCategoryId) return false;
      if (selectedLocationId !== 'ALL' && a.LOCATION_ID !== selectedLocationId) return false;
      if (
        selectedStatus !== 'ALL' &&
        (a.ASSET_STATUS || '').trim().toUpperCase() !== selectedStatus
      ) {
        return false;
      }
      if (
        selectedCondition !== 'ALL' &&
        (a.ASSET_CONDITION || '').trim().toUpperCase() !== selectedCondition
      ) {
        return false;
      }
      if (!q) return true;
      const cat = catMap.get(a.CATEGORY_ID);
      const haystack = [
        a.ASSET_CODE,
        a.ASSET_NAME,
        cat?.CATEGORY_CODE || '',
        cat?.CATEGORY_NAME || a.CATEGORY_ID,
        subMap.get(a.SUBCATEGORY_ID) || '',
        locMap.get(a.LOCATION_ID) || '',
        deptMap.get(a.DEPARTMENT_ID) || '',
        empMap.get(a.EMPLOYEE_ID) || '',
        a.ASSET_STATUS,
        a.ASSET_CONDITION,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [
    db.ASSETS,
    includeInactive,
    selectedCategoryId,
    selectedLocationId,
    selectedStatus,
    selectedCondition,
    searchQuery,
    catMap,
    subMap,
    locMap,
    deptMap,
    empMap,
  ]);

  const categoryGroups = useMemo<CategoryGroupRow[]>(() => {
    const groupedMap = new Map<string, AssetRecord[]>();

    for (const asset of filteredAssets) {
      const key = asset.CATEGORY_ID || 'UNCATEGORIZED';
      const list = groupedMap.get(key) ?? [];
      list.push(asset);
      groupedMap.set(key, list);
    }

    const candidateCategoryIds = new Set<string>(groupedMap.keys());
    if (showEmptyCategories) {
      if (selectedCategoryId !== 'ALL') {
        candidateCategoryIds.add(selectedCategoryId);
      } else {
        sortedCategories
          .filter((c) => isTruthyString(c.IS_ACTIVE))
          .forEach((c) => candidateCategoryIds.add(c.CATEGORY_ID));
      }
    }

    const rows: CategoryGroupRow[] = [];
    for (const catId of candidateCategoryIds) {
      const cat = catMap.get(catId);
      const assets = [...(groupedMap.get(catId) ?? [])].sort((a, b) =>
        a.ASSET_CODE.localeCompare(b.ASSET_CODE, 'id')
      );
      const subSet = new Set(assets.map((a) => a.SUBCATEGORY_ID).filter(Boolean));
      let totalQuantity = 0;
      let totalValue = 0;
      let baikCount = 0;
      let attentionCount = 0;
      let activeCount = 0;

      for (const a of assets) {
        totalQuantity += parseNumericValue(a.QUANTITY) || 1;
        totalValue += parseNumericValue(a.ACQUISITION_PRICE);
        const condUpper = (a.ASSET_CONDITION || '').trim().toUpperCase();
        if (condUpper === 'BAIK') baikCount += 1;
        else if (isAttentionCondition(condUpper)) attentionCount += 1;
        if ((a.ASSET_STATUS || '').trim().toUpperCase() === 'AKTIF') activeCount += 1;
      }

      rows.push({
        categoryId: catId,
        categoryCode: cat?.CATEGORY_CODE || catId,
        categoryName: cat?.CATEGORY_NAME || 'Kategori Belum Terdaftar',
        subcategoryCount: subSet.size,
        assetCount: assets.length,
        totalQuantity,
        totalValue,
        baikCount,
        attentionCount,
        activeCount,
        assets,
      });
    }

    rows.sort((a, b) => {
      if (sortBy === 'value_desc') return b.totalValue - a.totalValue || b.assetCount - a.assetCount;
      if (sortBy === 'count_desc') return b.assetCount - a.assetCount || b.totalValue - a.totalValue;
      if (sortBy === 'qty_desc') return b.totalQuantity - a.totalQuantity || b.totalValue - a.totalValue;
      return a.categoryName.localeCompare(b.categoryName, 'id');
    });

    return rows;
  }, [filteredAssets, showEmptyCategories, selectedCategoryId, sortedCategories, catMap, sortBy]);

  const totals = useMemo(() => {
    let totalRecords = 0;
    let totalQuantity = 0;
    let totalValue = 0;
    let totalBaik = 0;
    let totalAttention = 0;
    let populatedCategoryCount = 0;

    for (const g of categoryGroups) {
      if (g.assetCount > 0) populatedCategoryCount += 1;
      totalRecords += g.assetCount;
      totalQuantity += g.totalQuantity;
      totalValue += g.totalValue;
      totalBaik += g.baikCount;
      totalAttention += g.attentionCount;
    }

    return {
      populatedCategoryCount,
      totalMasterCategories: db.ASSET_CATEGORIES.filter((c) => isTruthyString(c.IS_ACTIVE)).length,
      totalRecords,
      totalQuantity,
      totalValue,
      totalBaik,
      totalAttention,
      attentionPct: totalRecords > 0 ? Math.round((totalAttention / totalRecords) * 100) : 0,
    };
  }, [categoryGroups, db.ASSET_CATEGORIES]);

  const hasActiveFilters =
    selectedCategoryId !== 'ALL' ||
    selectedLocationId !== 'ALL' ||
    selectedStatus !== 'ALL' ||
    selectedCondition !== 'ALL' ||
    includeInactive ||
    searchQuery.trim() !== '';

  const resetFilters = () => {
    setSelectedCategoryId('ALL');
    setSelectedLocationId('ALL');
    setSelectedStatus('ALL');
    setSelectedCondition('ALL');
    setIncludeInactive(false);
    setSearchQuery('');
    setActionNotice(null);
  };

  const activeFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (selectedCategoryId !== 'ALL') {
      const cat = catMap.get(selectedCategoryId);
      parts.push(`Kategori: ${cat ? `${cat.CATEGORY_CODE} - ${cat.CATEGORY_NAME}` : selectedCategoryId}`);
    } else {
      parts.push('Kategori: Semua Kategori');
    }
    if (selectedLocationId !== 'ALL') {
      parts.push(`Lokasi: ${locMap.get(selectedLocationId) || selectedLocationId}`);
    }
    if (selectedStatus !== 'ALL') {
      parts.push(`Status: ${formatStatusLabel(selectedStatus)}`);
    }
    if (selectedCondition !== 'ALL') {
      parts.push(`Kondisi: ${formatConditionLabel(selectedCondition)}`);
    }
    parts.push(includeInactive ? 'Cakupan: Aktif & Nonaktif' : 'Cakupan: Aset Aktif');
    if (searchQuery.trim()) {
      parts.push(`Kata Kunci: "${searchQuery.trim()}"`);
    }
    return parts.join(' · ');
  }, [
    selectedCategoryId,
    selectedLocationId,
    selectedStatus,
    selectedCondition,
    includeInactive,
    searchQuery,
    catMap,
    locMap,
  ]);

  const handleDrillDownCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setReportTab('detail');
    setActionNotice(null);
  };

  const handleExportExcel = () => {
    try {
      const wb = XLSX.utils.book_new();

      const summaryRows = categoryGroups.map((g, index) => ({
        No: index + 1,
        'Kode Kategori': g.categoryCode,
        'Nama Kategori': g.categoryName,
        'Jumlah Subkategori Terisi': g.subcategoryCount,
        'Jumlah Record Aset': g.assetCount,
        'Total Kuantitas': g.totalQuantity,
        'Kondisi Baik': g.baikCount,
        'Perlu Perhatian (Rusak/Tdk Layak)': g.attentionCount,
        'Total Nilai Perolehan (IDR)': g.totalValue,
        'Porsi Nilai (%)':
          totals.totalValue > 0 ? Number(((g.totalValue / totals.totalValue) * 100).toFixed(2)) : 0,
      }));

      summaryRows.push({
        No: categoryGroups.length + 1,
        'Kode Kategori': 'TOTAL',
        'Nama Kategori': 'TOTAL KESELURUHAN',
        'Jumlah Subkategori Terisi': categoryGroups.reduce((s, g) => s + g.subcategoryCount, 0),
        'Jumlah Record Aset': totals.totalRecords,
        'Total Kuantitas': totals.totalQuantity,
        'Kondisi Baik': totals.totalBaik,
        'Perlu Perhatian (Rusak/Tdk Layak)': totals.totalAttention,
        'Total Nilai Perolehan (IDR)': totals.totalValue,
        'Porsi Nilai (%)': totals.totalValue > 0 ? 100 : 0,
      });

      const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
      wsSummary['!cols'] = [
        { wch: 6 },
        { wch: 16 },
        { wch: 32 },
        { wch: 24 },
        { wch: 18 },
        { wch: 16 },
        { wch: 14 },
        { wch: 28 },
        { wch: 24 },
        { wch: 16 },
      ];
      XLSX.utils.book_append_sheet(wb, wsSummary, 'Rekapitulasi_Kategori');

      const detailRows: Array<Record<string, string | number>> = [];
      let rowNum = 1;
      for (const g of categoryGroups) {
        for (const a of g.assets) {
          detailRows.push({
            No: rowNum++,
            'Kode Kategori': g.categoryCode,
            'Nama Kategori': g.categoryName,
            Subkategori: subMap.get(a.SUBCATEGORY_ID) || '-',
            'Kode Aset': a.ASSET_CODE,
            'Nama Aset': a.ASSET_NAME,
            'Metode Tracking': a.TRACKING_METHOD,
            Kuantitas: parseNumericValue(a.QUANTITY) || 1,
            Satuan: a.UNIT || 'Unit',
            Lokasi: locMap.get(a.LOCATION_ID) || '-',
            Departemen: deptMap.get(a.DEPARTMENT_ID) || '-',
            'PIC / Karyawan': empMap.get(a.EMPLOYEE_ID) || '-',
            'Tanggal Perolehan': a.ACQUISITION_DATE || '-',
            'Nilai Perolehan (IDR)': parseNumericValue(a.ACQUISITION_PRICE),
            'Status Operasional': formatStatusLabel(a.ASSET_STATUS),
            'Kondisi Fisik': formatConditionLabel(a.ASSET_CONDITION),
            Catatan: a.NOTES || '',
          });
        }
      }

      const wsDetail = XLSX.utils.json_to_sheet(
        detailRows.length > 0
          ? detailRows
          : [{ Keterangan: 'Tidak ada data aset sesuai filter yang dipilih.' }]
      );
      wsDetail['!cols'] = [
        { wch: 6 },
        { wch: 15 },
        { wch: 28 },
        { wch: 24 },
        { wch: 22 },
        { wch: 32 },
        { wch: 16 },
        { wch: 11 },
        { wch: 10 },
        { wch: 24 },
        { wch: 22 },
        { wch: 22 },
        { wch: 16 },
        { wch: 22 },
        { wch: 18 },
        { wch: 18 },
        { wch: 28 },
      ];
      XLSX.utils.book_append_sheet(wb, wsDetail, 'Rincian_Aset_Kategori');

      const fileName = `Laporan-Aset-Per-Kategori-${getDateStamp()}.xlsx`;
      XLSX.writeFile(wb, fileName);
      setActionNotice(
        `File Excel ${fileName} berhasil diunduh (${categoryGroups.length} kategori, ${totals.totalRecords} aset).`
      );
    } catch (err) {
      console.error('Export Excel report error:', err);
      setActionNotice('Gagal mengekspor laporan Excel. Silakan coba lagi.');
    }
  };

  const buildPrintableReportHtml = (): string => {
    const companyName =
      db.COMPANY_PROFILE?.COMPANY_NAME ||
      db.COMPANY_PROFILE?.APP_NAME ||
      'Sistem Inventaris Aset';
    const companyAddress = [db.COMPANY_PROFILE?.ADDRESS, db.COMPANY_PROFILE?.CITY_PROVINCE]
      .filter(Boolean)
      .join(', ');
    const printedAt = nowJakartaTimestamp();

    const summaryRowsHtml = categoryGroups
      .map((g, idx) => {
        const pct = totals.totalValue > 0 ? ((g.totalValue / totals.totalValue) * 100).toFixed(1) : '0.0';
        return `
          <tr>
            <td class="num">${idx + 1}</td>
            <td class="mono">${escapeHtml(g.categoryCode)}</td>
            <td><strong>${escapeHtml(g.categoryName)}</strong></td>
            <td class="num">${g.subcategoryCount}</td>
            <td class="num">${g.assetCount}</td>
            <td class="num">${g.totalQuantity.toLocaleString('id-ID')}</td>
            <td class="num">${g.baikCount} / ${g.attentionCount}</td>
            <td class="num mono">${escapeHtml(formatIDR(g.totalValue))}</td>
            <td class="num mono">${pct}%</td>
          </tr>`;
      })
      .join('');

    const detailSectionsHtml = categoryGroups
      .filter((g) => g.assets.length > 0)
      .map((g) => {
        const rowsHtml = g.assets
          .map(
            (a, idx) => `
            <tr>
              <td class="num">${idx + 1}</td>
              <td class="mono">${escapeHtml(a.ASSET_CODE)}</td>
              <td>
                <strong>${escapeHtml(a.ASSET_NAME)}</strong>
                <div class="sub">${escapeHtml(subMap.get(a.SUBCATEGORY_ID) || '-')}</div>
              </td>
              <td class="num">${escapeHtml(String(parseNumericValue(a.QUANTITY) || 1))} ${escapeHtml(a.UNIT || 'Unit')}</td>
              <td>
                ${escapeHtml(locMap.get(a.LOCATION_ID) || '-')}
                <div class="sub">${escapeHtml(deptMap.get(a.DEPARTMENT_ID) || '-')}</div>
              </td>
              <td>${escapeHtml(empMap.get(a.EMPLOYEE_ID) || '-')}</td>
              <td class="mono">${escapeHtml(a.ACQUISITION_DATE || '-')}</td>
              <td>${escapeHtml(formatStatusLabel(a.ASSET_STATUS))} · ${escapeHtml(formatConditionLabel(a.ASSET_CONDITION))}</td>
              <td class="num mono">${escapeHtml(formatIDR(parseNumericValue(a.ACQUISITION_PRICE)))}</td>
            </tr>`
          )
          .join('');

        return `
          <div class="cat-block">
            <div class="cat-head">
              <div><strong>${escapeHtml(g.categoryCode)} — ${escapeHtml(g.categoryName)}</strong></div>
              <div class="mono">${g.assetCount} aset · ${g.totalQuantity.toLocaleString('id-ID')} unit · ${escapeHtml(formatIDR(g.totalValue))}</div>
            </div>
            <table>
              <thead>
                <tr>
                  <th style="width:32px;">No</th>
                  <th style="width:140px;">Kode Aset</th>
                  <th>Nama Aset &amp; Subkategori</th>
                  <th class="num" style="width:76px;">Kuantitas</th>
                  <th>Lokasi &amp; Departemen</th>
                  <th>PIC</th>
                  <th style="width:84px;">Perolehan</th>
                  <th style="width:130px;">Status &amp; Kondisi</th>
                  <th class="num" style="width:120px;">Nilai Perolehan</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>`;
      })
      .join('');

    return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Aset per Kategori - ${escapeHtml(companyName)}</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 18px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 11px;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 14px;
      margin-bottom: 16px;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
    }
    .toolbar button {
      background: #0F294A;
      color: #fff;
      border: none;
      border-radius: 5px;
      padding: 8px 16px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .report-header {
      border-bottom: 2px solid #0F294A;
      padding-bottom: 10px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }
    .company-name { font-size: 16px; font-weight: 700; color: #0F294A; }
    .report-title { font-size: 13px; font-weight: 600; margin-top: 2px; }
    .meta { font-size: 10px; color: #475569; margin-top: 3px; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 16px;
    }
    .kpi {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px 10px;
    }
    .kpi-label { font-size: 10px; color: #64748b; }
    .kpi-val { font-size: 14px; font-weight: 700; color: #0F294A; margin-top: 2px; font-variant-numeric: tabular-nums; }
    h2 {
      font-size: 12px;
      font-weight: 700;
      color: #0F294A;
      margin: 16px 0 8px 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
      font-size: 10px;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 5px 7px;
      vertical-align: top;
      text-align: left;
    }
    th { background: #f8fafc; color: #334155; font-weight: 600; }
    tfoot td { background: #f1f5f9; font-weight: 700; }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
    .sub { font-size: 9px; color: #64748b; margin-top: 1px; }
    .cat-block { break-inside: avoid-page; margin-bottom: 14px; }
    .cat-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 6px 8px;
      background: #0F294A;
      color: #ffffff;
      font-size: 10.5px;
      border-radius: 4px 4px 0 0;
    }
    .signatures {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 24px;
      margin-top: 24px;
      break-inside: avoid;
      text-align: center;
      font-size: 10.5px;
    }
    .sig-line { margin-top: 48px; border-top: 1px solid #64748b; padding-top: 4px; font-weight: 600; }
    @media print {
      body { padding: 0; }
      .toolbar { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div><strong>Laporan Aset per Kategori</strong> &mdash; ${escapeHtml(companyName)} (${totals.totalRecords} aset)</div>
    <button type="button" onclick="window.print()">Cetak Sekarang</button>
  </div>

  <div class="report-header">
    <div>
      <div class="company-name">${escapeHtml(companyName)}</div>
      <div class="report-title">LAPORAN INVENTARIS ASET PER KATEGORI</div>
      ${companyAddress ? `<div class="meta">${escapeHtml(companyAddress)}</div>` : ''}
      <div class="meta">Filter: ${escapeHtml(activeFilterSummary)}</div>
    </div>
    <div style="text-align:right;">
      <div class="meta">Tanggal Cetak (WIB): <span class="mono">${escapeHtml(printedAt)}</span></div>
      <div class="meta">Dicetak Oleh: ${escapeHtml(currentUserName || '-')}</div>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi">
      <div class="kpi-label">Kategori Terisi</div>
      <div class="kpi-val">${totals.populatedCategoryCount} / ${totals.totalMasterCategories}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Total Record &amp; Kuantitas</div>
      <div class="kpi-val">${totals.totalRecords.toLocaleString('id-ID')} Aset (${totals.totalQuantity.toLocaleString('id-ID')} Unit)</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Total Nilai Perolehan</div>
      <div class="kpi-val">${escapeHtml(formatIDR(totals.totalValue))}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Kondisi Baik / Perlu Perhatian</div>
      <div class="kpi-val">${totals.totalBaik} Baik · ${totals.totalAttention} Perhatian</div>
    </div>
  </div>

  <h2>1. Rekapitulasi Aset per Kategori</h2>
  <table>
    <thead>
      <tr>
        <th style="width:32px;">No</th>
        <th style="width:110px;">Kode</th>
        <th>Nama Kategori</th>
        <th class="num" style="width:85px;">Subkategori</th>
        <th class="num" style="width:80px;">Jml Aset</th>
        <th class="num" style="width:90px;">Kuantitas</th>
        <th class="num" style="width:110px;">Baik / Perhatian</th>
        <th class="num" style="width:135px;">Total Nilai Perolehan</th>
        <th class="num" style="width:70px;">Porsi</th>
      </tr>
    </thead>
    <tbody>${summaryRowsHtml}</tbody>
    <tfoot>
      <tr>
        <td colspan="4">TOTAL KESELURUHAN</td>
        <td class="num">${totals.totalRecords.toLocaleString('id-ID')}</td>
        <td class="num">${totals.totalQuantity.toLocaleString('id-ID')}</td>
        <td class="num">${totals.totalBaik} / ${totals.totalAttention}</td>
        <td class="num mono">${escapeHtml(formatIDR(totals.totalValue))}</td>
        <td class="num mono">${totals.totalValue > 0 ? '100.0%' : '0.0%'}</td>
      </tr>
    </tfoot>
  </table>

  <h2>2. Rincian Daftar Aset per Kategori</h2>
  ${detailSectionsHtml || '<p>Tidak ada rincian aset untuk ditampilkan.</p>'}

  <div class="signatures">
    <div>
      <div>Dibuat Oleh,</div>
      <div class="sig-line">${escapeHtml(currentUserName || 'Staff Inventaris')}</div>
    </div>
    <div>
      <div>Diperiksa Oleh,</div>
      <div class="sig-line">Kepala Bagian / GA</div>
    </div>
    <div>
      <div>Disetujui Oleh,</div>
      <div class="sig-line">Manajemen / Direktur</div>
    </div>
  </div>
</body>
</html>`;
  };

  const handlePrintReport = () => {
    setActionNotice(null);
    try {
      const html = buildPrintableReportHtml();
      const iframe = document.createElement('iframe');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      const frameWin = iframe.contentWindow;
      const frameDoc = iframe.contentDocument || frameWin?.document;
      if (!frameWin || !frameDoc) {
        iframe.remove();
        setActionNotice(
          'Dialog cetak tidak tersedia di jendela pratinjau ini. Gunakan tombol "Unduh HTML Cetak" atau "Export Excel".'
        );
        return;
      }

      frameDoc.open();
      frameDoc.write(html);
      frameDoc.close();

      let beforePrintFired = false;
      const onBeforePrint = () => {
        beforePrintFired = true;
      };
      frameWin.addEventListener('beforeprint', onBeforePrint);

      window.setTimeout(() => {
        try {
          frameWin.focus();
          frameWin.print();
        } catch {
          try {
            window.print();
          } catch {
            // fallback notice below
          }
        }

        window.setTimeout(() => {
          frameWin.removeEventListener('beforeprint', onBeforePrint);
          if (iframe.parentNode) iframe.remove();
          if (!beforePrintFired && window.self !== window.top) {
            setActionNotice(
              'Jika dialog printer tidak muncul karena pembatasan iframe pratinjau, klik "Unduh HTML Cetak" (lalu buka berkas untuk langsung Print A4) atau "Export Excel".'
            );
          }
        }, 1200);
      }, 250);
    } catch (err) {
      console.error('Print category report error:', err);
      setActionNotice(
        'Gagal membuka dialog cetak langsung. Silakan gunakan tombol "Unduh HTML Cetak" atau "Export Excel".'
      );
    }
  };

  const handleDownloadPrintableHtml = () => {
    try {
      const html = buildPrintableReportHtml();
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const fileName = `Laporan-Aset-Per-Kategori-${getDateStamp()}.html`;
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setActionNotice(
        `Berkas ${fileName} berhasil diunduh. Buka berkas tersebut di browser lalu klik "Cetak Sekarang" untuk mencetak format A4 Landscape.`
      );
    } catch (err) {
      console.error('Download printable HTML error:', err);
      setActionNotice('Gagal mengunduh berkas cetak HTML.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Action Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              Laporan Inventaris Aset per Kategori
            </h2>
            <p className="text-xs text-slate-500">
              Rekapitulasi jumlah, kuantitas, kondisi fisik, dan total nilai perolehan aset yang dikelompokkan berdasarkan kategori resmi perusahaan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={categoryGroups.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 disabled:opacity-40 whitespace-nowrap cursor-pointer transition-colors"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Export Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPrintableHtml}
              disabled={categoryGroups.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh HTML Cetak</span>
            </button>
            <button
              type="button"
              onClick={handlePrintReport}
              disabled={categoryGroups.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] disabled:opacity-40 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak Laporan</span>
            </button>
          </div>
        </div>

        {actionNotice && (
          <div className="flex items-start gap-2 rounded-md border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
            <Info className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
            <span className="flex-1">{actionNotice}</span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="text-blue-700 hover:underline font-medium shrink-0 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Filter Controls with Explicit Field Titles */}
        <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Kategori Aset
            </label>
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
            >
              <option value="ALL">Semua Kategori ({sortedCategories.length})</option>
              {sortedCategories.map((c) => (
                <option key={c.CATEGORY_ID} value={c.CATEGORY_ID}>
                  {c.CATEGORY_CODE} — {c.CATEGORY_NAME}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Lokasi Aset
            </label>
            <select
              value={selectedLocationId}
              onChange={(e) => setSelectedLocationId(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
            >
              <option value="ALL">Semua Lokasi</option>
              {db.ASSET_LOCATIONS.map((l) => (
                <option key={l.LOCATION_ID} value={l.LOCATION_ID}>
                  {l.LOCATION_NAME}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Status Operasional
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
            >
              <option value="ALL">Semua Status</option>
              {statusOptions.map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Kondisi Fisik
            </label>
            <select
              value={selectedCondition}
              onChange={(e) => setSelectedCondition(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
            >
              <option value="ALL">Semua Kondisi</option>
              {conditionOptions.map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Cari Kode / Nama Aset
            </label>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Kode, nama, PIC..."
                className="w-full rounded-md border border-slate-300 pl-8 pr-2.5 py-2 text-xs text-slate-900"
              />
            </div>
          </div>
        </div>

        {/* Secondary Filter Options */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeInactive}
                onChange={(e) => setIncludeInactive(e.target.checked)}
                className="rounded border-slate-300 text-[#0F294A]"
              />
              <span>Sertakan aset nonaktif / dihapusbukukan</span>
            </label>

            {reportTab === 'summary' && (
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showEmptyCategories}
                  onChange={(e) => setShowEmptyCategories(e.target.checked)}
                  className="rounded border-slate-300 text-[#0F294A]"
                />
                <span>Tampilkan kategori yang belum memiliki aset</span>
              </label>
            )}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Filter</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-Column Flat KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs text-slate-500">Kategori Terisi</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {totals.populatedCategoryCount}
            <span className="text-sm font-normal text-slate-400">
              {' '}
              / {totals.totalMasterCategories}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Kategori aktif memiliki data aset
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">Total Record &amp; Kuantitas</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {totals.totalRecords.toLocaleString('id-ID')}
            <span className="text-sm font-normal text-slate-500"> aset</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {totals.totalQuantity.toLocaleString('id-ID')} total unit / kuantitas
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">Total Nilai Perolehan</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#0F294A] tabular-nums truncate">
            {formatIDR(totals.totalValue)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Akumulasi harga perolehan terfilter
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">Kondisi Fisik Aset</div>
          <div className="mt-1 flex items-baseline gap-2 font-mono text-2xl font-semibold tabular-nums">
            <span className="text-emerald-700">{totals.totalBaik}</span>
            <span className="text-xs font-sans font-normal text-slate-400">Baik</span>
            <span className="text-slate-300 font-sans text-base">·</span>
            <span className={totals.totalAttention > 0 ? 'text-red-700' : 'text-slate-700'}>
              {totals.totalAttention}
            </span>
            <span className="text-xs font-sans font-normal text-slate-400">Perhatian</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {totals.attentionPct}% rusak ringan / berat / tidak layak
          </div>
        </div>
      </div>

      {/* Report Mode Switcher & Sort Bar */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setReportTab('summary')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                reportTab === 'summary'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rekapitulasi per Kategori ({categoryGroups.length})
            </button>
            <button
              type="button"
              onClick={() => setReportTab('detail')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                reportTab === 'detail'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rincian Aset per Kategori ({totals.totalRecords})
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="sort-category-report" className="text-slate-500 whitespace-nowrap">
              Urutkan Kategori:
            </label>
            <select
              id="sort-category-report"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SummarySortKey)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="value_desc">Nilai Perolehan Tertinggi</option>
              <option value="count_desc">Jumlah Record Terbanyak</option>
              <option value="qty_desc">Total Kuantitas Terbanyak</option>
              <option value="name_asc">Nama Kategori (A–Z)</option>
            </select>
          </div>
        </div>

        {/* Empty State */}
        {categoryGroups.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-2.5">
            <FileBarChart2 className="h-8 w-8 text-slate-300 mx-auto" />
            <div className="text-sm font-medium text-slate-800">
              Tidak ada data aset untuk ditampilkan
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Belum ada aset yang cocok dengan filter yang dipilih. Ubah kriteria filter atau tambahkan aset baru melalui menu Penambahan Aset.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Tampilkan Semua Kategori</span>
              </button>
            )}
          </div>
        ) : reportTab === 'summary' ? (
          /* VIEW 1: REKAPITULASI PER KATEGORI */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="py-3 px-4 font-semibold w-10">No</th>
                  <th className="py-3 px-4 font-semibold">Kategori Aset</th>
                  <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Subkategori</th>
                  <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Jml Aset</th>
                  <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Kuantitas</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Kondisi Fisik</th>
                  <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Total Nilai Perolehan</th>
                  <th className="py-3 px-4 font-semibold w-40">Porsi Nilai</th>
                  <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categoryGroups.map((g, idx) => {
                  const pct =
                    totals.totalValue > 0 ? (g.totalValue / totals.totalValue) * 100 : 0;
                  return (
                    <tr key={g.categoryId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleDrillDownCategory(g.categoryId)}
                          className="text-left group cursor-pointer"
                        >
                          <div className="font-medium text-slate-900 group-hover:text-[#1D4ED8] group-hover:underline">
                            {g.categoryName}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {g.categoryCode}
                          </div>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700 tabular-nums">
                        {g.subcategoryCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {g.assetCount.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700 tabular-nums">
                        {g.totalQuantity.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-mono tabular-nums text-emerald-700 font-medium">
                          {g.baikCount} Baik
                        </span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span
                          className={`font-mono tabular-nums ${
                            g.attentionCount > 0
                              ? 'text-red-700 font-medium'
                              : 'text-slate-400'
                          }`}
                        >
                          {g.attentionCount} Perhatian
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {formatIDR(g.totalValue)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#1D4ED8] rounded-full"
                              style={{ width: `${Math.min(100, Math.max(pct > 0 ? 2 : 0, pct))}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] text-slate-600 tabular-nums w-11 text-right">
                            {pct.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleDrillDownCategory(g.categoryId)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          <span>Rincian</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
                  <td colSpan={3} className="py-3.5 px-4">
                    TOTAL KESELURUHAN ({categoryGroups.length} Kategori)
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                    {totals.totalRecords.toLocaleString('id-ID')}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                    {totals.totalQuantity.toLocaleString('id-ID')}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap font-mono tabular-nums">
                    <span className="text-emerald-700">{totals.totalBaik} Baik</span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className={totals.totalAttention > 0 ? 'text-red-700' : 'text-slate-500'}>
                      {totals.totalAttention} Perhatian
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-[#0F294A] tabular-nums whitespace-nowrap">
                    {formatIDR(totals.totalValue)}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-right tabular-nums">
                    {totals.totalValue > 0 ? '100.0%' : '0.0%'}
                  </td>
                  <td className="py-3.5 px-4" />
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          /* VIEW 2: RINCIAN ASET DIKELOMPOKKAN PER KATEGORI */
          <div className="divide-y divide-slate-200">
            {categoryGroups
              .filter((g) => g.assets.length > 0)
              .map((g) => (
                <div key={g.categoryId}>
                  {/* Category Group Header */}
                  <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-mono text-xs font-semibold text-[#0F294A]">
                        {g.categoryCode}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {g.categoryName}
                      </span>
                      <span className="text-xs text-slate-500 font-mono tabular-nums">
                        · {g.assetCount} aset · {g.totalQuantity.toLocaleString('id-ID')} unit
                      </span>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="font-mono text-xs font-semibold text-[#0F294A] tabular-nums">
                        Subtotal: {formatIDR(g.totalValue)}
                      </div>
                      <button
                        type="button"
                        onClick={() => onPrintQrAssets(g.assets.map((a) => a.ASSET_ID))}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        <span>Cetak QR Kategori</span>
                      </button>
                    </div>
                  </div>

                  {/* Assets Table for This Category */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-500">
                          <th className="py-2.5 px-4 font-medium w-10">No</th>
                          <th className="py-2.5 px-4 font-medium whitespace-nowrap">Kode Aset</th>
                          <th className="py-2.5 px-4 font-medium">Nama Aset &amp; Subkategori</th>
                          <th className="py-2.5 px-4 font-medium text-right whitespace-nowrap">Kuantitas</th>
                          <th className="py-2.5 px-4 font-medium">Lokasi &amp; Departemen</th>
                          <th className="py-2.5 px-4 font-medium">PIC / Karyawan</th>
                          <th className="py-2.5 px-4 font-medium whitespace-nowrap">Perolehan</th>
                          <th className="py-2.5 px-4 font-medium whitespace-nowrap">Status &amp; Kondisi</th>
                          <th className="py-2.5 px-4 font-medium text-right whitespace-nowrap">Nilai Perolehan</th>
                          <th className="py-2.5 px-4 font-medium text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {g.assets.map((asset, idx) => (
                          <tr key={asset.ASSET_ID} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4 font-mono text-slate-400 tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-4 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onSelectAsset(asset.ASSET_ID)}
                                className="font-mono font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                              >
                                {asset.ASSET_CODE}
                              </button>
                            </td>
                            <td className="py-2.5 px-4">
                              <div className="font-medium text-slate-900">{asset.ASSET_NAME}</div>
                              <div className="text-[11px] text-slate-500">
                                {subMap.get(asset.SUBCATEGORY_ID) || 'Tanpa subkategori'}
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                              {parseNumericValue(asset.QUANTITY) || 1} {asset.UNIT || 'Unit'}
                            </td>
                            <td className="py-2.5 px-4">
                              <div className="text-slate-800">
                                {locMap.get(asset.LOCATION_ID) || '-'}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {deptMap.get(asset.DEPARTMENT_ID) || '-'}
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-slate-700">
                              {empMap.get(asset.EMPLOYEE_ID) || '-'}
                            </td>
                            <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                              {asset.ACQUISITION_DATE || '-'}
                            </td>
                            <td className="py-2.5 px-4 whitespace-nowrap">
                              <span
                                className={`font-medium ${getStatusTextClass(asset.ASSET_STATUS)}`}
                              >
                                {formatStatusLabel(asset.ASSET_STATUS)}
                              </span>
                              <span className="mx-1.5 text-slate-300">·</span>
                              <span className={getConditionTextClass(asset.ASSET_CONDITION)}>
                                {formatConditionLabel(asset.ASSET_CONDITION)}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                              {formatIDR(parseNumericValue(asset.ACQUISITION_PRICE))}
                            </td>
                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onSelectAsset(asset.ASSET_ID)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#0F294A] cursor-pointer"
                                title="Lihat Detail Aset"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Detail</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}

            {/* Grand Total Footer in Detail View */}
            <div className="px-5 py-3.5 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-slate-900">
              <div>
                TOTAL KESELURUHAN: {totals.populatedCategoryCount} Kategori ·{' '}
                {totals.totalRecords.toLocaleString('id-ID')} Aset ·{' '}
                {totals.totalQuantity.toLocaleString('id-ID')} Unit
              </div>
              <div className="font-mono text-sm text-[#0F294A] tabular-nums">
                {formatIDR(totals.totalValue)}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
