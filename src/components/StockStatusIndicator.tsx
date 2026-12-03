import { AlertTriangle, CheckCircle2, Clock, PackageX, ShoppingBag } from 'lucide-react';
import type { InvoiceStatus, PaymentStatus, StockStatus } from '../utils/inventoryMetrics';

export function StockStatusIndicator({ status }: { status: StockStatus }) {
  if (status === 'in_stock') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B4F37] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 text-[#12704D] shrink-0" aria-hidden="true" />
        <span>Ipo Stoo</span>
      </span>
    );
  }
  if (status === 'low_stock') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
        <span>Inakaribia Kuisha</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
      <PackageX className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
      <span>Imeisha</span>
    </span>
  );
}

export function InvoiceStatusIndicator({ status }: { status: InvoiceStatus }) {
  if (status === 'open') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-900 whitespace-nowrap">
        <ShoppingBag className="w-3.5 h-3.5 text-sky-700 shrink-0" aria-hidden="true" />
        <span>Bado Ananunua</span>
      </span>
    );
  }
  if (status === 'paid') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B4F37] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 text-[#12704D] shrink-0" aria-hidden="true" />
        <span>Imelipwa</span>
      </span>
    );
  }
  if (status === 'partial') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
        <span>Amelipa Sehemu</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-900 whitespace-nowrap">
      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
      <span>Inasubiri Malipo</span>
    </span>
  );
}

export function SalePaymentIndicator({ status }: { status: PaymentStatus }) {
  if (status === 'paid') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B4F37] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 text-[#12704D] shrink-0" aria-hidden="true" />
        <span>Imelipwa</span>
      </span>
    );
  }
  if (status === 'partial') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
        <span>Amelipa Sehemu</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-900 whitespace-nowrap">
      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
      <span>Mkopo / Inasubiri</span>
    </span>
  );
}
