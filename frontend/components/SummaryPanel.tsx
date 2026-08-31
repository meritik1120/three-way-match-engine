'use client';

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-4 flex-1">
      <div className="field-label">{label}</div>
      <div className="text-xl font-semibold text-slate-800 mt-1">{value}</div>
    </div>
  );
}

function fmt(n: number | undefined | null) {
  if (n === undefined || n === null) return '—';
  return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function fmtDate(d: string | null) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN');
}

export default function SummaryPanel({ summary }: { summary: any }) {
  if (!summary || summary.status === 'insufficient_documents') {
    return (
      <div className="card p-8 text-center text-sm text-slate-400">
        Upload the PO, at least one GRN, and at least one Invoice to see the summary.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        <StatCard label="PO Amount" value={`₹ ${fmt(summary.stats.poAmount)}`} />
        <StatCard label="Total Invoiced" value={`₹ ${fmt(summary.stats.totalInvoiced)}`} />
        <StatCard label="Total Received" value={fmt(summary.stats.totalReceived)} />
      </div>

      <div className="card overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-700">Associated Invoice &amp; GRN</h3>
        </div>
        <table className="min-w-full text-xs">
          <thead>
            <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wide">
              <th className="px-3 py-2 text-left">Type</th>
              <th className="px-3 py-2 text-left">Document No.</th>
              <th className="px-3 py-2 text-left">Date</th>
              <th className="px-3 py-2 text-right">Quantity</th>
              <th className="px-3 py-2 text-right">Amount</th>
              <th className="px-3 py-2 text-left">Notes</th>
            </tr>
          </thead>
          <tbody>
            {summary.rows.map((row: any, i: number) => {
              const isCurrentStatus = row.type === 'Current Status';
              return (
                <tr
                  key={i}
                  className={`border-t border-slate-100 ${isCurrentStatus ? 'bg-slate-50 font-medium' : ''}`}
                >
                  <td className="px-3 py-2">{row.type}</td>
                  <td className="px-3 py-2">{row.documentNumber}</td>
                  <td className="px-3 py-2">{fmtDate(row.date)}</td>
                  <td className="px-3 py-2 text-right">
                    {isCurrentStatus
                      ? `Invoiced: ${fmt(row.cumulativeInvoicedQty)} / Received: ${fmt(row.cumulativeReceivedQty)}`
                      : fmt(row.quantity)}
                  </td>
                  <td className="px-3 py-2 text-right">{row.amount != null ? `₹ ${fmt(row.amount)}` : '—'}</td>
                  <td className="px-3 py-2">
                    {row.isDuplicate && <span className="badge bg-red-100 text-red-700">duplicate</span>}
                    {isCurrentStatus && (
                      <span className="text-slate-500">
                        Pending delivery: {fmt(row.pendingDelivery)} · Status: {row.status}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
