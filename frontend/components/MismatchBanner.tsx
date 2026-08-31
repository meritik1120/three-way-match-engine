'use client';

const STATUS_STYLES: Record<string, string> = {
  matched: 'bg-emerald-50 border-emerald-300 text-emerald-800',
  partially_matched: 'bg-amber-50 border-amber-300 text-amber-800',
  mismatch: 'bg-red-50 border-red-300 text-red-800',
  insufficient_documents: 'bg-slate-50 border-slate-300 text-slate-600',
};

const STATUS_LABEL: Record<string, string> = {
  matched: 'Matched',
  partially_matched: 'Partially Matched',
  mismatch: 'Mismatch',
  insufficient_documents: 'Insufficient Documents',
};

export default function MismatchBanner({
  status,
  reasons,
}: {
  status: string;
  reasons: { code: string; message: string }[];
}) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.insufficient_documents;

  return (
    <div className={`rounded-md border px-4 py-3 ${style}`}>
      <div className="font-semibold text-sm">{STATUS_LABEL[status] || status}</div>
      {reasons.length > 0 && (
        <ul className="mt-1 text-xs space-y-0.5 list-disc list-inside">
          {reasons.map((r, i) => (
            <li key={i}>{r.message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
