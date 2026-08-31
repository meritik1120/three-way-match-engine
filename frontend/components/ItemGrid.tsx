'use client';

export interface MatchItemRow {
  key: string;
  itemCodes: string[];
  description: string;
  skuMaster: any;
  poQty: number;
  grnQty: number;
  invoiceQty: number;
  avgInvoiceRate: number | null;
  reasons: string[];
}

function cellClass(hasIssue: boolean) {
  return hasIssue ? 'bg-red-50 text-red-700 font-medium' : '';
}

export default function ItemGrid({ items }: { items: MatchItemRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-xs">
        <thead>
          <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wide">
            <th className="px-3 py-2 text-left">SKU Name</th>
            <th className="px-3 py-2 text-left">Mapped SKU Name</th>
            <th className="px-3 py-2 text-left">ERP Code</th>
            <th className="px-3 py-2 text-left">EAN</th>
            <th className="px-3 py-2 text-left">HSN</th>
            <th className="px-3 py-2 text-left">UOM</th>
            <th className="px-3 py-2 text-right">PO Qty</th>
            <th className="px-3 py-2 text-right">GRN Qty</th>
            <th className="px-3 py-2 text-right">Invoice Qty</th>
            <th className="px-3 py-2 text-right">Unit Price</th>
            <th className="px-3 py-2 text-right">Unit MRP</th>
            <th className="px-3 py-2 text-right">Gross Amount</th>
            <th className="px-3 py-2 text-left">Flags</th>
          </tr>
        </thead>
        <tbody>
          {items.map((row) => {
            const unmapped = !row.skuMaster;
            const qtyIssue = row.reasons.some((r) => r.includes('qty_exceeds') || r === 'item_missing_in_po');
            const priceIssue = row.reasons.includes('price_mismatch');
            const mrpIssue = row.reasons.includes('mrp_mismatch');
            const gross = row.avgInvoiceRate ? row.avgInvoiceRate * row.invoiceQty : null;

            return (
              <tr key={row.key} className="border-t border-slate-100 hover:bg-slate-50/60">
                <td className="px-3 py-2">
                  {row.description || <span className="text-slate-400 italic">—</span>}
                </td>
                <td className={`px-3 py-2 ${unmapped ? 'text-amber-600 italic' : ''}`}>
                  {row.skuMaster?.name || 'Unmapped'}
                </td>
                <td className="px-3 py-2">{row.itemCodes.join(', ')}</td>
                <td className="px-3 py-2">{row.skuMaster?.eanCode || '—'}</td>
                <td className="px-3 py-2">{row.skuMaster?.hsnCode || '—'}</td>
                <td className="px-3 py-2">{row.skuMaster?.uom || '—'}</td>
                <td className="px-3 py-2 text-right">{row.poQty}</td>
                <td className={`px-3 py-2 text-right ${cellClass(qtyIssue)}`}>{row.grnQty}</td>
                <td className={`px-3 py-2 text-right ${cellClass(qtyIssue)}`}>{row.invoiceQty}</td>
                <td className={`px-3 py-2 text-right ${cellClass(priceIssue)}`}>
                  {row.avgInvoiceRate != null ? row.avgInvoiceRate.toFixed(2) : '—'}
                </td>
                <td className={`px-3 py-2 text-right ${cellClass(mrpIssue)}`}>
                  {row.skuMaster?.mrp != null ? row.skuMaster.mrp.toFixed(2) : '—'}
                </td>
                <td className="px-3 py-2 text-right">{gross != null ? gross.toFixed(2) : '—'}</td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-1">
                    {row.reasons.map((r) => (
                      <span
                        key={r}
                        className="badge bg-red-100 text-red-700"
                        title={r}
                      >
                        {r.replace(/_/g, ' ')}
                      </span>
                    ))}
                  </div>
                </td>
              </tr>
            );
          })}
          {items.length === 0 && (
            <tr>
              <td colSpan={13} className="px-3 py-6 text-center text-slate-400">
                No items to display yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
