import { useEffect, useState } from 'react';
import { FileDown, FileText, Trash2, X } from 'lucide-react';
import {
  formatTzs,
  type BusinessProfile,
  type SaleRecord,
} from '../utils/inventoryMetrics';
import { SalePaymentIndicator } from './StockStatusIndicator';

interface SaleDetailDrawerProps {
  sale: SaleRecord | null;
  businessProfile: BusinessProfile;
  onClose: () => void;
  onDownloadReceiptPdf: (sale: SaleRecord) => void;
  onDownloadReceiptDocx: (sale: SaleRecord) => Promise<void>;
  onDeleteSale: (saleId: number) => Promise<void>;
}

export function SaleDetailDrawer({
  sale,
  businessProfile,
  onClose,
  onDownloadReceiptPdf,
  onDownloadReceiptDocx,
  onDeleteSale,
}: SaleDetailDrawerProps) {
  const [isExportingDocx, setIsExportingDocx] = useState(false);

  useEffect(() => {
    if (!sale) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sale, onClose]);

  if (!sale) return null;

  const balanceTzs = Math.max(0, sale.totalTzs - sale.amountPaidTzs);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#031610]/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sale-drawer-title"
    >
      <div className="w-full max-w-xl bg-white/96 backdrop-blur-2xl h-full border-l border-white/80 shadow-[-16px_0_48px_rgba(2,18,12,0.35)] flex flex-col animate-glass-drawer">
        <div className="flex items-start justify-between gap-4 px-6 py-5 bg-[#07291E] text-white border-b border-white/15">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-emerald-100/75 mb-1 font-mono">
              <span>{sale.receiptNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{sale.saleDate}</span>
            </div>
            <h2 id="sale-drawer-title" className="text-lg font-semibold text-white truncate">
              {sale.customerName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Funga risiti ya mauzo"
            className="p-2 text-emerald-100/80 hover:text-white rounded-md hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-emerald-950/10">
            <div className="flex items-center gap-3">
              <SalePaymentIndicator status={sale.paymentStatus} />
              <span className="text-xs text-emerald-900/75 font-mono">· {sale.paymentMethod}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onDownloadReceiptPdf(sale)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0D4B36] transition-colors whitespace-nowrap"
              >
                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pakua Risiti PDF</span>
              </button>
              <button
                type="button"
                disabled={isExportingDocx}
                onClick={async () => {
                  setIsExportingDocx(true);
                  try {
                    await onDownloadReceiptDocx(sale);
                  } finally {
                    setIsExportingDocx(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#093828] bg-white border border-emerald-900/25 rounded-lg hover:bg-emerald-50 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isExportingDocx ? 'Inatengeneza...' : 'Pakua Risiti DOCX'}</span>
              </button>
            </div>
          </div>

          <div className="border border-emerald-950/12 rounded-xl bg-white p-5 space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:justify-between gap-4 pb-4 border-b border-emerald-950/10">
              <div>
                <p className="text-xs font-semibold text-emerald-900/60">Muuzaji</p>
                <p className="text-sm font-semibold text-emerald-950 mt-0.5">{businessProfile.name}</p>
                {businessProfile.address && (
                  <p className="text-xs text-emerald-900/70">{businessProfile.address}</p>
                )}
                {businessProfile.tin && (
                  <p className="text-xs text-emerald-900/70 font-mono">TIN: {businessProfile.tin}</p>
                )}
              </div>
              <div className="sm:text-right">
                <p className="text-xs font-semibold text-emerald-900/60">Mnunuzi</p>
                <p className="text-sm font-semibold text-emerald-950 mt-0.5">{sale.customerName}</p>
                {sale.customerPhone && (
                  <p className="text-xs text-emerald-900/70">{sale.customerPhone}</p>
                )}
                {sale.customerAddress && (
                  <p className="text-xs text-emerald-900/70">{sale.customerAddress}</p>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-emerald-950/15 text-emerald-900/70">
                    <th className="py-2 pr-2 font-medium">Bidhaa</th>
                    <th className="py-2 px-2 text-right font-medium">Idadi</th>
                    <th className="py-2 px-2 text-right font-medium">Bei</th>
                    <th className="py-2 pl-2 text-right font-medium">Jumla</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/8">
                  {sale.items.map((line, index) => (
                    <tr key={line.id ?? `${line.itemName}-${index}`}>
                      <td className="py-2.5 pr-2">
                        <p className="font-medium text-emerald-950">{line.itemName}</p>
                        {line.sku && (
                          <p className="text-[11px] font-mono text-emerald-900/55">{line.sku}</p>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-950">
                        {line.quantity}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-900/75">
                        {formatTzs(line.unitPriceTzs)}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono tabular-nums font-medium text-emerald-950">
                        {formatTzs(line.lineTotalTzs)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-emerald-950/10 space-y-1.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between text-sm font-semibold text-[#093828]">
                <span>Jumla ya Mauzo</span>
                <span>{formatTzs(sale.totalTzs)}</span>
              </div>
              <div className="flex justify-between text-emerald-900/80">
                <span>Kilicholipwa ({sale.paymentMethod})</span>
                <span>{formatTzs(sale.amountPaidTzs)}</span>
              </div>
              {balanceTzs > 0 && (
                <div className="flex justify-between font-semibold text-amber-800">
                  <span>Salio</span>
                  <span>{formatTzs(balanceTzs)}</span>
                </div>
              )}
            </div>

            {sale.notes && (
              <div className="pt-3 border-t border-emerald-950/10 text-xs text-emerald-900/75">
                <p className="font-semibold text-emerald-950 mb-0.5">Maelezo</p>
                <p>{sale.notes}</p>
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-emerald-950/10 flex items-center justify-between bg-white/80">
          <button
            type="button"
            onClick={() => onDeleteSale(sale.id)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Futa Mauzo</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-emerald-950 bg-emerald-950/10 rounded-lg hover:bg-emerald-950/15 transition-colors whitespace-nowrap"
          >
            Funga
          </button>
        </div>
      </div>
    </div>
  );
}
