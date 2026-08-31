'use client';

export interface FormField {
  label: string;
  value: string | number | null | undefined;
}

export default function DocumentFormPanel({
  title,
  accentColor = 'border-l-brand-500',
  fields,
}: {
  title: string;
  accentColor?: string;
  fields: FormField[];
}) {
  return (
    <div className={`accent-panel ${accentColor}`}>
      <h3 className="text-sm font-semibold text-slate-700 mb-3">{title}</h3>
      <div className="grid grid-cols-2 gap-x-4 gap-y-3">
        {fields.map((f) => (
          <div key={f.label}>
            <div className="field-label">{f.label}</div>
            <div className="field-value">
              {f.value === null || f.value === undefined || f.value === '' ? (
                <span className="text-slate-300">—</span>
              ) : (
                String(f.value)
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
