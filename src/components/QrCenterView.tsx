import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  CheckSquare,
  Download,
  FileText,
  Info,
  Printer,
  QrCode,
  ScanLine,
  Search,
  Upload,
} from 'lucide-react';
import { AssetRecord, DatabaseState } from '../types/inventory';
import { isTruthyString } from '../utils/formatters';

interface QrCenterViewProps {
  db: DatabaseState;
  preselectedAssetIds: string[];
  onSelectAsset: (assetId: string) => void;
}

type LabelLayoutMode = 'a4-2col' | 'a4-3col' | 'thermal-1col';

function escapeHtml(text: string): string {
  return text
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

export const QrCenterView: React.FC<QrCenterViewProps> = ({
  db,
  preselectedAssetIds,
  onSelectAsset,
}) => {
  const [mode, setMode] = useState<'print' | 'scan'>('print');
  const [layoutMode, setLayoutMode] = useState<LabelLayoutMode>('a4-2col');
  const [isExporting, setIsExporting] = useState(false);
  const [printNotice, setPrintNotice] = useState<string | null>(null);
  const userClearedSelectionRef = useRef(false);

  const defaultQrHeader =
    db.COMPANY_PROFILE?.QR_LABEL_HEADER ||
    db.COMPANY_PROFILE?.COMPANY_NAME?.toUpperCase() ||
    'INVENTARIS ASET PERUSAHAAN';
  const [companyLabel, setCompanyLabel] = useState(defaultQrHeader);

  useEffect(() => {
    setCompanyLabel(defaultQrHeader);
  }, [defaultQrHeader]);

  const activeAssets = useMemo(
    () => db.ASSETS.filter((a) => isTruthyString(a.IS_ACTIVE)),
    [db.ASSETS]
  );

  const [searchPrint, setSearchPrint] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => {
    if (preselectedAssetIds.length > 0) return new Set(preselectedAssetIds);
    return new Set(
      db.ASSETS.filter((a) => isTruthyString(a.IS_ACTIVE))
        .slice(0, 6)
        .map((a) => a.ASSET_ID)
    );
  });
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  // Scanner state (permission-free: image upload + USB/manual lookup)
  const [manualCode, setManualCode] = useState('');
  const [scanResultMsg, setScanResultMsg] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedAssetIds.length > 0) {
      userClearedSelectionRef.current = false;
      setSelectedIds(new Set(preselectedAssetIds));
      setMode('print');
    }
  }, [preselectedAssetIds]);

  // Auto-select up to 6 active assets if data arrives after mount and user hasn't explicitly cleared
  useEffect(() => {
    if (
      !userClearedSelectionRef.current &&
      selectedIds.size === 0 &&
      activeAssets.length > 0 &&
      preselectedAssetIds.length === 0
    ) {
      setSelectedIds(new Set(activeAssets.slice(0, 6).map((a) => a.ASSET_ID)));
    }
  }, [activeAssets, selectedIds.size, preselectedAssetIds.length]);

  const catMap = useMemo(
    () => new Map(db.ASSET_CATEGORIES.map((c) => [c.CATEGORY_ID, c.CATEGORY_NAME])),
    [db.ASSET_CATEGORIES]
  );
  const locMap = useMemo(
    () => new Map(db.ASSET_LOCATIONS.map((l) => [l.LOCATION_ID, l.LOCATION_NAME])),
    [db.ASSET_LOCATIONS]
  );

  const filteredList = useMemo(() => {
    const q = searchPrint.trim().toLowerCase();
    if (!q) return activeAssets;
    return activeAssets.filter(
      (a) =>
        a.ASSET_CODE.toLowerCase().includes(q) ||
        a.ASSET_NAME.toLowerCase().includes(q) ||
        (locMap.get(a.LOCATION_ID) ?? '').toLowerCase().includes(q)
    );
  }, [activeAssets, searchPrint, locMap]);

  const selectedAssets = useMemo(
    () => activeAssets.filter((a) => selectedIds.has(a.ASSET_ID)),
    [activeAssets, selectedIds]
  );

  // Ensure QR data URLs exist for a list of assets
  const ensureQrDataUrls = async (assets: AssetRecord[]): Promise<Record<string, string>> => {
    const resolved: Record<string, string> = { ...qrMap };
    let added = false;
    for (const asset of assets) {
      if (resolved[asset.ASSET_ID]) continue;
      try {
        const payload = JSON.stringify({ code: asset.ASSET_CODE, id: asset.ASSET_ID });
        resolved[asset.ASSET_ID] = await QRCode.toDataURL(payload, {
          width: 240,
          margin: 1,
          color: { dark: '#0F294A', light: '#FFFFFF' },
        });
        added = true;
      } catch {
        // ignore individual generation failure
      }
    }
    if (added) {
      setQrMap((prev) => ({ ...prev, ...resolved }));
    }
    return resolved;
  };

  // Generate QR data URLs for preview
  useEffect(() => {
    let cancelled = false;
    const generate = async () => {
      const next: Record<string, string> = {};
      for (const asset of selectedAssets) {
        if (qrMap[asset.ASSET_ID]) {
          next[asset.ASSET_ID] = qrMap[asset.ASSET_ID];
          continue;
        }
        try {
          const payload = JSON.stringify({ code: asset.ASSET_CODE, id: asset.ASSET_ID });
          next[asset.ASSET_ID] = await QRCode.toDataURL(payload, {
            width: 240,
            margin: 1,
            color: { dark: '#0F294A', light: '#FFFFFF' },
          });
        } catch {
          // ignore
        }
      }
      if (!cancelled && Object.keys(next).length > 0) {
        setQrMap((prev) => ({ ...prev, ...next }));
      }
    };
    generate();
    return () => {
      cancelled = true;
    };
  }, [selectedAssets]);

  // Build self-contained printable HTML document for both iframe print & HTML download
  const buildPrintableHtml = (assets: AssetRecord[], qrData: Record<string, string>): string => {
    const cols = layoutMode === 'a4-3col' ? 3 : layoutMode === 'thermal-1col' ? 1 : 2;
    const pageRule =
      layoutMode === 'thermal-1col'
        ? '@page { size: 80mm auto; margin: 4mm; }'
        : '@page { size: A4 portrait; margin: 10mm; }';

    const cardsHtml = assets
      .map((asset) => {
        const qrSrc = qrData[asset.ASSET_ID] || '';
        const catName = catMap.get(asset.CATEGORY_ID) ?? asset.CATEGORY_ID;
        const locName = locMap.get(asset.LOCATION_ID) ?? '-';
        return `
          <div class="label-card">
            <div class="qr-box">
              ${qrSrc ? `<img src="${qrSrc}" alt="QR ${escapeHtml(asset.ASSET_CODE)}" />` : ''}
            </div>
            <div class="meta">
              <div class="header">${escapeHtml(companyLabel)}</div>
              <div class="code">${escapeHtml(asset.ASSET_CODE)}</div>
              <div class="name">${escapeHtml(asset.ASSET_NAME)}</div>
              <div class="sub">${escapeHtml(catName)} &middot; ${escapeHtml(locName)}</div>
            </div>
          </div>
        `;
      })
      .join('\n');

    return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Label QR Aset - ${escapeHtml(companyLabel)}</title>
  <style>
    ${pageRule}
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 16px;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      background: #ffffff;
      color: #0f172a;
    }
    .toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      margin-bottom: 16px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-size: 13px;
    }
    .toolbar button {
      background: #0f294a;
      color: #ffffff;
      border: none;
      border-radius: 6px;
      padding: 8px 16px;
      font-weight: 600;
      cursor: pointer;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(${cols}, minmax(0, 1fr));
      gap: 10px;
      ${layoutMode === 'thermal-1col' ? 'max-width: 76mm; margin: 0 auto;' : ''}
    }
    .label-card {
      border: 1.25px solid #0f294a;
      border-radius: 6px;
      padding: 10px;
      display: flex;
      align-items: center;
      gap: 10px;
      background: #ffffff;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .qr-box {
      width: ${cols === 3 ? '72px' : '84px'};
      height: ${cols === 3 ? '72px' : '84px'};
      flex-shrink: 0;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      padding: 3px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .qr-box img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    .meta {
      min-width: 0;
      flex: 1;
    }
    .header {
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #0f294a;
      margin-bottom: 3px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: ${cols === 3 ? '11px' : '13px'};
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 3px;
      word-break: break-all;
    }
    .name {
      font-size: ${cols === 3 ? '10px' : '11px'};
      font-weight: 600;
      color: #1e293b;
      line-height: 1.3;
      margin-bottom: 3px;
    }
    .sub {
      font-size: 9.5px;
      color: #475569;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    @media print {
      body { padding: 0; }
      .toolbar { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div><strong>${escapeHtml(companyLabel)}</strong> &mdash; ${assets.length} Label QR Aset siap cetak</div>
    <button type="button" onclick="window.print()">Cetak Sekarang</button>
  </div>
  <div class="grid">
    ${cardsHtml}
  </div>
</body>
</html>`;
  };

  // Trigger Print cleanly using a dedicated hidden iframe (avoids printing sidebar/chrome and detects sandbox blocks)
  const handlePrintLabels = async () => {
    if (selectedAssets.length === 0) return;
    setIsExporting(true);
    setPrintNotice(null);

    try {
      const qrData = await ensureQrDataUrls(selectedAssets);
      const html = buildPrintableHtml(selectedAssets, qrData);

      const iframe = document.createElement('iframe');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '1px';
      iframe.style.height = '1px';
      iframe.style.opacity = '0';
      iframe.style.pointerEvents = 'none';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      let printEventFired = false;
      const cleanup = () => {
        window.setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 1200);
      };

      iframe.onload = () => {
        const win = iframe.contentWindow;
        if (!win) {
          cleanup();
          setPrintNotice(
            'Dialog cetak browser tidak tersedia di jendela pratinjau ini. Gunakan tombol "Unduh PNG" atau "Unduh HTML Cetak" di sebelah kanan untuk mencetak.'
          );
          setIsExporting(false);
          return;
        }

        win.addEventListener('beforeprint', () => {
          printEventFired = true;
        });

        const imgs = Array.from(win.document.images);
        Promise.all(
          imgs.map((img) =>
            img.complete
              ? Promise.resolve()
              : new Promise<void>((res) => {
                  img.onload = () => res();
                  img.onerror = () => res();
                })
          )
        ).then(() => {
          try {
            win.focus();
            win.print();
          } catch {
            try {
              window.print();
            } catch {
              // handled below
            }
          }

          window.setTimeout(() => {
            if (!printEventFired && window.self !== window.top) {
              setPrintNotice(
                'Jika dialog printer tidak muncul karena pembatasan iframe browser, klik "Unduh HTML Cetak" (lalu buka berkasnya untuk langsung Print A4/Thermal) atau "Unduh PNG".'
              );
            }
            cleanup();
            setIsExporting(false);
          }, 500);
        });
      };

      const doc = iframe.contentDocument;
      if (doc) {
        doc.open();
        doc.write(html);
        doc.close();
      } else {
        iframe.srcdoc = html;
      }
    } catch {
      setPrintNotice(
        'Gagal membuka dialog cetak langsung. Silakan klik "Unduh HTML Cetak" atau "Unduh PNG" untuk mencetak label.'
      );
      setIsExporting(false);
    }
  };

  // Download standalone printable HTML file (100% works inside any sandboxed iframe!)
  const handleDownloadPrintableHtml = async () => {
    if (selectedAssets.length === 0) return;
    setIsExporting(true);
    try {
      const qrData = await ensureQrDataUrls(selectedAssets);
      const html = buildPrintableHtml(selectedAssets, qrData);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Label-QR-Aset-${getDateStamp()}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setPrintNotice(
        `Berkas Label-QR-Aset-${getDateStamp()}.html berhasil diunduh. Buka berkas tersebut di browser lalu klik "Cetak Sekarang".`
      );
    } finally {
      setIsExporting(false);
    }
  };

  // Download crisp high-resolution PNG sheet of all selected QR labels
  const handleDownloadPngSheet = async () => {
    if (selectedAssets.length === 0) return;
    setIsExporting(true);
    try {
      const qrData = await ensureQrDataUrls(selectedAssets);
      const cols = layoutMode === 'a4-3col' ? 3 : layoutMode === 'thermal-1col' ? 1 : 2;
      const rows = Math.ceil(selectedAssets.length / cols);

      const cardW = cols === 3 ? 520 : cols === 1 ? 620 : 680;
      const cardH = 210;
      const gap = 24;
      const pad = 36;

      const canvas = document.createElement('canvas');
      canvas.width = pad * 2 + cols * cardW + (cols - 1) * gap;
      canvas.height = pad * 2 + rows * cardH + (rows - 1) * gap;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const loadImg = (src: string) =>
        new Promise<HTMLImageElement | null>((resolve) => {
          if (!src) {
            resolve(null);
            return;
          }
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = src;
        });

      const drawTruncatedText = (text: string, x: number, y: number, maxWidth: number) => {
        let str = text;
        while (str.length > 1 && ctx.measureText(str).width > maxWidth) {
          str = `${str.slice(0, -2)}…`;
        }
        ctx.fillText(str, x, y);
      };

      for (let i = 0; i < selectedAssets.length; i++) {
        const asset = selectedAssets[i];
        const colIdx = i % cols;
        const rowIdx = Math.floor(i / cols);
        const x = pad + colIdx * (cardW + gap);
        const y = pad + rowIdx * (cardH + gap);

        // Card background & crisp navy border
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(x, y, cardW, cardH);
        ctx.strokeStyle = '#0F294A';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x, y, cardW, cardH);

        // QR image
        const qrSize = 164;
        const qrX = x + 22;
        const qrY = y + (cardH - qrSize) / 2;
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(qrX - 4, qrY - 4, qrSize + 8, qrSize + 8);

        const qrImg = await loadImg(qrData[asset.ASSET_ID] || '');
        if (qrImg) {
          ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
        }

        // Metadata text column
        const textX = qrX + qrSize + 24;
        const maxTextW = cardW - (textX - x) - 20;

        ctx.fillStyle = '#0F294A';
        ctx.font = '700 17px system-ui, -apple-system, sans-serif';
        drawTruncatedText(companyLabel.toUpperCase(), textX, y + 48, maxTextW);

        ctx.fillStyle = '#0F172A';
        ctx.font = '700 24px ui-monospace, SFMono-Regular, Menlo, monospace';
        drawTruncatedText(asset.ASSET_CODE, textX, y + 88, maxTextW);

        ctx.fillStyle = '#1E293B';
        ctx.font = '600 20px system-ui, -apple-system, sans-serif';
        drawTruncatedText(asset.ASSET_NAME, textX, y + 126, maxTextW);

        const subText = `${catMap.get(asset.CATEGORY_ID) ?? asset.CATEGORY_ID} · ${
          locMap.get(asset.LOCATION_ID) ?? '-'
        }`;
        ctx.fillStyle = '#475569';
        ctx.font = '500 16px system-ui, -apple-system, sans-serif';
        drawTruncatedText(subText, textX, y + 162, maxTextW);
      }

      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `Label-QR-Aset-${getDateStamp()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setPrintNotice(
        `Gambar lembar label HD (Label-QR-Aset-${getDateStamp()}.png) berisi ${selectedAssets.length} label berhasil diunduh.`
      );
    } finally {
      setIsExporting(false);
    }
  };

  const resolveScannedPayload = (rawText: string) => {
    const cleaned = rawText.trim();
    if (!cleaned) return;

    let searchCode = cleaned;
    let searchId = cleaned;
    try {
      const parsed = JSON.parse(cleaned) as { code?: string; id?: string };
      if (parsed.code) searchCode = parsed.code;
      if (parsed.id) searchId = parsed.id;
    } catch {
      // Plain text code
    }

    const found: AssetRecord | undefined = db.ASSETS.find(
      (a) =>
        a.ASSET_ID.toLowerCase() === searchId.toLowerCase() ||
        a.ASSET_CODE.toLowerCase() === searchCode.toLowerCase()
    );

    if (found) {
      setScanResultMsg(`Ditemukan: ${found.ASSET_CODE} — ${found.ASSET_NAME}`);
      onSelectAsset(found.ASSET_ID);
    } else {
      setScanResultMsg(`Aset dengan kode "${searchCode}" tidak ditemukan di database.`);
    }
  };

  const handleImageUploadScan = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanResultMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imgData.data, imgData.width, imgData.height);
        if (decoded?.data) {
          resolveScannedPayload(decoded.data);
        } else {
          setScanResultMsg(
            'QR Code tidak terbaca pada gambar yang diunggah. Pastikan gambar fokus dan jelas.'
          );
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const toggleAsset = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    userClearedSelectionRef.current = next.size === 0;
    setSelectedIds(next);
  };

  const previewGridCols =
    layoutMode === 'a4-3col'
      ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
      : layoutMode === 'thermal-1col'
        ? 'grid-cols-1 max-w-sm'
        : 'grid-cols-1 sm:grid-cols-2';

  return (
    <div className="space-y-5">
      {/* Mode Switcher & Print/Export Actions */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-5 py-3.5">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          <button
            type="button"
            onClick={() => setMode('print')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              mode === 'print'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Cetak Label QR ({selectedAssets.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('scan')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              mode === 'scan'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ScanLine className="h-3.5 w-3.5" />
            <span>Scan QR Code Lapangan</span>
          </button>
        </div>

        {mode === 'print' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={selectedAssets.length === 0 || isExporting}
              onClick={handleDownloadPngSheet}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh PNG</span>
            </button>
            <button
              type="button"
              disabled={selectedAssets.length === 0 || isExporting}
              onClick={handleDownloadPrintableHtml}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1D4ED8] bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Unduh HTML Cetak</span>
            </button>
            <button
              type="button"
              disabled={selectedAssets.length === 0 || isExporting}
              onClick={handlePrintLabels}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>
                {isExporting
                  ? 'Menyiapkan Label...'
                  : `Cetak ${selectedAssets.length} Label Sekarang`}
              </span>
            </button>
          </div>
        )}
      </div>

      {printNotice && mode === 'print' && (
        <div className="no-print rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900 flex items-start gap-2.5">
          <Info className="h-4 w-4 text-[#1D4ED8] shrink-0 mt-0.5" />
          <span>{printNotice}</span>
        </div>
      )}

      {mode === 'print' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Selection Column */}
          <div className="no-print lg:col-span-4 bg-white border border-slate-200 rounded-lg p-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Judul Header Label Stiker
              </label>
              <input
                type="text"
                value={companyLabel}
                onChange={(e) => setCompanyLabel(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Format Lembar Cetak
              </label>
              <select
                value={layoutMode}
                onChange={(e) => setLayoutMode(e.target.value as LabelLayoutMode)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
              >
                <option value="a4-2col">Kertas A4 — 2 Kolom (Standar)</option>
                <option value="a4-3col">Kertas A4 — 3 Kolom (Kompak)</option>
                <option value="thermal-1col">Stiker Thermal — 1 Kolom (58/80mm)</option>
              </select>
            </div>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchPrint}
                onChange={(e) => setSearchPrint(e.target.value)}
                placeholder="Cari aset untuk dicetak..."
                className="w-full rounded-md border border-slate-300 pl-8 pr-3 py-1.5 text-xs"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-600">
              <button
                type="button"
                onClick={() => {
                  userClearedSelectionRef.current = false;
                  setSelectedIds(new Set(filteredList.map((a) => a.ASSET_ID)));
                }}
                className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-medium cursor-pointer"
              >
                <CheckSquare className="h-3.5 w-3.5" />
                <span>Pilih Semua ({filteredList.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  userClearedSelectionRef.current = true;
                  setSelectedIds(new Set());
                }}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Kosongkan
              </button>
            </div>

            <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-md">
              {filteredList.map((asset) => (
                <label
                  key={asset.ASSET_ID}
                  className="flex items-start gap-2.5 p-2.5 hover:bg-slate-50 cursor-pointer text-xs"
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.has(asset.ASSET_ID)}
                    onChange={() => toggleAsset(asset.ASSET_ID)}
                    className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-[#0F294A]"
                  />
                  <div className="min-w-0">
                    <div className="font-mono font-medium text-[#0F294A]">{asset.ASSET_CODE}</div>
                    <div className="text-slate-700 truncate">{asset.ASSET_NAME}</div>
                  </div>
                </label>
              ))}
              {filteredList.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-400">Tidak ada aset aktif.</div>
              )}
            </div>
          </div>

          {/* Right Print Sheet Preview */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-4 sm:p-6 min-w-0">
            <div className="no-print flex items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-200">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900">
                  Pratinjau Lembar Label QR Code (Format A4 / Thermal)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Setiap QR Code menyimpan identitas ASSET_CODE &amp; ASSET_ID untuk pemindaian instan.
                </p>
              </div>
              <QrCode className="h-5 w-5 text-[#0F294A] shrink-0" />
            </div>

            {selectedAssets.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-500">
                Pilih minimal satu aset di panel kiri untuk menampilkan pratinjau label QR Code.
              </div>
            ) : (
              <div className={`grid ${previewGridCols} gap-3 sm:gap-4`}>
                {selectedAssets.map((asset) => (
                  <div
                    key={asset.ASSET_ID}
                    className="print-label-card border border-slate-300 rounded-md p-3 sm:p-3.5 flex items-center gap-3 sm:gap-3.5 bg-white min-w-0"
                  >
                    <div className="h-20 w-20 sm:h-24 sm:w-24 shrink-0 flex items-center justify-center border border-slate-200 rounded bg-white p-1">
                      {qrMap[asset.ASSET_ID] ? (
                        <img
                          src={qrMap[asset.ASSET_ID]}
                          alt={`QR ${asset.ASSET_CODE}`}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <QrCode className="h-10 w-10 text-slate-300" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-[10px] font-bold tracking-wider text-[#0F294A] uppercase truncate">
                        {companyLabel}
                      </div>
                      <div className="font-mono text-sm font-bold text-slate-900 break-all">
                        {asset.ASSET_CODE}
                      </div>
                      <div className="text-xs font-medium text-slate-800 line-clamp-2 leading-snug">
                        {asset.ASSET_NAME}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {catMap.get(asset.CATEGORY_ID) ?? asset.CATEGORY_ID} ·{' '}
                        {locMap.get(asset.LOCATION_ID) ?? '-'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* SCANNER MODE (Permission-free: USB/Manual Lookup + QR Image Upload) */
        <div className="space-y-4">
          {scanResultMsg && (
            <div className="rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
              {scanResultMsg}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Manual / Hardware Barcode Scanner Lookup */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Pencarian Cepat / Barcode Scanner USB
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Ketik atau pindai langsung dengan alat scanner USB/Bluetooth kode{' '}
                  <span className="font-mono">ASSET_CODE</span> atau{' '}
                  <span className="font-mono">ASSET_ID</span> lalu tekan Enter.
                </p>
              </div>
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  resolveScannedPayload(manualCode);
                }}
              >
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Kode Aset (ASSET_CODE) atau ID Aset (ASSET_ID)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={manualCode}
                      onChange={(e) => setManualCode(e.target.value)}
                      placeholder="Contoh: INV-APAR-001-001-001"
                      className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#163965] whitespace-nowrap cursor-pointer"
                    >
                      Cari Aset
                    </button>
                  </div>
                </div>
              </form>
            </div>

            {/* Upload QR Photo */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Pindai dari Gambar / Foto QR Code
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Unggah gambar atau foto stiker QR Code dari perangkat untuk mendekode identitas aset secara otomatis tanpa memerlukan izin kamera browser.
                </p>
              </div>
              <label className="flex flex-col items-center justify-center gap-2 border border-dashed border-slate-300 rounded-md p-8 cursor-pointer hover:bg-slate-50 transition-colors text-xs text-slate-600">
                <Upload className="h-6 w-6 text-[#0F294A]" />
                <span className="font-medium text-slate-800">
                  Pilih berkas gambar QR (.png / .jpg / .webp)
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUploadScan}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
