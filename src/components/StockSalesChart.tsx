import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus } from 'lucide-react';
import {
  buildStockVsSalesComparison,
  formatCompactTzs,
  formatTzs,
  type SaleRecord,
  type StockItemRecord,
  type StockSalesDatum,
} from '../utils/inventoryMetrics';

interface StockSalesChartProps {
  stockItems: StockItemRecord[];
  sales: SaleRecord[];
  onSelectStockItem: (stockItemId: number) => void;
  onAddStockItem: () => void;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: StockSalesDatum }>;
}

function StockSalesTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const datum = payload[0].payload;

  return (
    <div className="glass-forest text-white rounded-lg px-3.5 py-2.5 text-xs space-y-1.5 min-w-[235px]">
      <div>
        <p className="font-semibold text-white">{datum.name}</p>
        <p className="text-emerald-100/70">
          {datum.sku} · {datum.category}
        </p>
      </div>
      <div className="pt-1.5 border-t border-white/15 space-y-1 font-mono tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="text-emerald-100/80">Thamani Stoo ({datum.quantityOnHand})</span>
          <span className="text-white">{formatTzs(datum.stockValueTzs)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-emerald-100/80">Mauzo ({datum.unitsSold} zimeuzwa)</span>
          <span className="text-emerald-300 font-medium">
            {formatTzs(datum.realizedSalesTzs)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 border-t border-white/10">
          <span className="text-emerald-100/80">Kasi ya Mauzo</span>
          <span className="text-white">{datum.sellThroughPct}%</span>
        </div>
      </div>
    </div>
  );
}

export function StockSalesChart({
  stockItems,
  sales,
  onSelectStockItem,
  onAddStockItem,
}: StockSalesChartProps) {
  const [scope, setScope] = useState<'in_stock' | 'all'>('in_stock');

  const summary = useMemo(
    () => buildStockVsSalesComparison(stockItems, sales, scope === 'in_stock'),
    [stockItems, sales, scope]
  );

  return (
    <section
      aria-label="Ulinganisho wa thamani ya stoo dhidi ya mauzo halisi"
      className="glass-white rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-emerald-950/10">
        <div>
          <h2 className="text-base font-semibold text-emerald-950">
            Thamani ya Stoo vs. Mauzo Halisi (TZS)
          </h2>
          <p className="text-xs text-emerald-900/65 mt-0.5">
            Linganisha thamani ya bidhaa zilizopo stoo dhidi ya mauzo yaliyokamilika kwa kila bidhaa. Bonyeza nguzo kusasisha stoo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-emerald-950">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-xs bg-[#8EC5B2] border border-[#093828]/40 shrink-0"
                aria-hidden="true"
              />
              <span>Stoo {formatTzs(summary.totalStockValueTzs)}</span>
            </span>
            <span aria-hidden="true" className="text-emerald-900/35">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#093828] shrink-0" aria-hidden="true" />
              <span>
                Mauzo {formatTzs(summary.totalRealizedSalesTzs)} ({summary.overallSellThroughPct}%)
              </span>
            </span>
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-emerald-950/8 rounded-lg"
            role="group"
            aria-label="Chuja bidhaa kwenye chati"
          >
            <button
              type="button"
              onClick={() => setScope('in_stock')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scope === 'in_stock'
                  ? 'bg-[#093828] text-white shadow-xs'
                  : 'text-emerald-950/75 hover:text-emerald-950'
              }`}
            >
              Ipo Stoo
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scope === 'all'
                  ? 'bg-[#093828] text-white shadow-xs'
                  : 'text-emerald-950/75 hover:text-emerald-950'
              }`}
            >
              Bidhaa Zote
            </button>
          </div>
        </div>
      </div>

      {summary.items.length === 0 ? (
        <div className="py-10 text-center space-y-3">
          <p className="text-sm font-medium text-emerald-950">
            {scope === 'in_stock'
              ? 'Hakuna bidhaa zilizopo stoo kwa sasa'
              : 'Hakuna bidhaa zilizorekodiwa bado'}
          </p>
          <p className="text-xs text-emerald-900/65">
            {scope === 'in_stock'
              ? 'Chagua Bidhaa Zote au ongeza idadi ya stoo kuona chati.'
              : 'Ongeza bidhaa yako ya kwanza kuanza kufuatilia stoo na mauzo.'}
          </p>
          <div className="flex items-center justify-center gap-2">
            {scope === 'in_stock' && stockItems.length > 0 && (
              <button
                type="button"
                onClick={() => setScope('all')}
                className="px-3.5 py-1.5 text-xs font-medium text-emerald-950 bg-emerald-950/10 rounded-lg hover:bg-emerald-950/15"
              >
                Onyesha Bidhaa Zote
              </button>
            )}
            <button
              type="button"
              onClick={onAddStockItem}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0D4B36]"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ongeza Bidhaa</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="h-[260px] w-full" data-testid="stock-recharts-container">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={summary.items}
              margin={{ top: 8, right: 16, left: 6, bottom: 4 }}
              barGap={6}
              barCategoryGap="24%"
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(6, 35, 26, 0.1)" />
              <XAxis
                dataKey="shortName"
                tickLine={false}
                axisLine={{ stroke: 'rgba(6, 35, 26, 0.15)' }}
                tick={{ fill: '#12382B', fontSize: 12 }}
                interval={0}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#355449', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                tickFormatter={(value: number) => formatCompactTzs(value)}
                width={58}
              />
              <Tooltip
                cursor={{ fill: 'rgba(9, 56, 40, 0.06)' }}
                content={<StockSalesTooltip />}
              />
              <Bar
                dataKey="stockValueTzs"
                name="Thamani Stoo"
                fill="#8EC5B2"
                stroke="#093828"
                strokeOpacity={0.35}
                radius={[6, 6, 0, 0]}
                maxBarSize={44}
                className="cursor-pointer"
                onClick={(entry) => {
                  const id = (entry as unknown as StockSalesDatum)?.stockItemId;
                  if (typeof id === 'number') {
                    onSelectStockItem(id);
                  }
                }}
              />
              <Bar
                dataKey="realizedSalesTzs"
                name="Mauzo Halisi"
                fill="#093828"
                radius={[6, 6, 0, 0]}
                maxBarSize={44}
                className="cursor-pointer"
                onClick={(entry) => {
                  const id = (entry as unknown as StockSalesDatum)?.stockItemId;
                  if (typeof id === 'number') {
                    onSelectStockItem(id);
                  }
                }}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
