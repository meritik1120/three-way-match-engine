'use client';

function keyForDisplayItem(item: any) {
  if (item.skuMaster) {
    const id = item.skuMaster._id || item.skuMaster;
    return `sku:${id}`;
  }
  return `raw:${String(item.itemCode || '').trim().toLowerCase()}`;
}

/**
 * Renders a document's own line items (GRN or Invoice), joining each row
 * against the aggregate match.items (by the same key the backend uses) so
 * mismatched cells can be highlighted consistently with the PO tab.
 */
export default function DocItemGrid({
  items,
  matchItemsByKey,
  showRate,
  showMrp,
  qtyLabel,
}: {
  items: any[];
  matchItemsByKey: Map<string, any>;
  showRate?: boolean;
  showMrp?: boolean;
  qtyLabel: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-xs">
        <thead>
          <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wide">
            <th className="px-3 py-2 text-left">SKU ID</th>
            <th className="px-3 py-2 text-left">Description</th>
            <th className="px-3 py-2 text-left">Mapped SKU Name</th>
            <th className="px-3 py-2 text-left">ERP Code</th>
            <th className="px-3 py-2 text-left">HSN</th>
            <th className="px-3 py-2 text-left">UOM</th>
            <th className="px-3 py-2 text-right">{qtyLabel}</th>
            {showRate && <th className="px-3 py-2 text-right">Unit Price</th>}
            {showMrp && <th className="px-3 py-2 text-right">Unit MRP</th>}
            <th className="px-3 py-2 text-left">Flags</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => {
            const key = keyForDisplayItem(item);
            const agg = matchItemsByKey.get(key);
            const reasons: string[] = agg?.reasons || (item.unmappedReason ? [item.unmappedReason] : []);
            const priceIssue = reasons.includes('price_mismatch');
            const mrpIssue = reasons.includes('mrp_mismatch');
            const qty = item.receivedQuantity ?? item.quantity;
            const qtyIssue = reasons.some((r) => r.includes('qty_exceeds'));

            return (
              <tr key={idx} className="border-t border-slate-100 hover:bg-slate-50/60">
                <td className="px-3 py-2">{item.itemCode}</td>
                <td className="px-3 py-2">{item.description || '—'}</td>
                <td className={`px-3 py-2 ${!item.skuMaster ? 'text-amber-600 italic' : ''}`}>
                  {item.skuMaster?.name || 'Unmapped'}
                </td>
                <td className="px-3 py-2">{item.skuMaster?.skuErpCode || item.itemCode}</td>
                <td className="px-3 py-2">{item.skuMaster?.hsnCode || '—'}</td>
                <td className="px-3 py-2">{item.skuMaster?.uom || '—'}</td>
                <td className={`px-3 py-2 text-right ${qtyIssue ? 'bg-red-50 text-red-700 font-medium' : ''}`}>
                  {qty}
                </td>
                {showRate && (
                  <td className={`px-3 py-2 text-right ${priceIssue ? 'bg-red-50 text-red-700 font-medium' : ''}`}>
                    {item.unitRate != null ? Number(item.unitRate).toFixed(2) : '—'}
                  </td>
                )}
                {showMrp && (
                  <td className={`px-3 py-2 text-right ${mrpIssue ? 'bg-red-50 text-red-700 font-medium' : ''}`}>
                    {item.mrp != null ? Number(item.mrp).toFixed(2) : '—'}
                  </td>
                )}
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-1">
                    {reasons.map((r) => (
                      <span key={r} className="badge bg-red-100 text-red-700" title={r}>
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
              <td colSpan={9} className="px-3 py-6 text-center text-slate-400">
                No line items.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
