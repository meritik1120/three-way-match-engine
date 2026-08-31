'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export default function UploadModal({
  open,
  onClose,
  onUploaded,
}: {
  open: boolean;
  onClose: () => void;
  onUploaded: (poNumber: string) => void;
}) {
  const [documentType, setDocumentType] = useState<'po' | 'grn' | 'invoice'>('po');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => {
      if (!file) throw new Error('Please choose a file');
      return api.uploadDocument(file, documentType);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries();
      setFile(null);
      setError('');
      onUploaded(data.document.poNumber);
      onClose();
    },
    onError: (err: any) => setError(err.message || 'Upload failed'),
  });

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="card w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-800">Upload document</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-lg leading-none">
            ×
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="field-label">Document type</label>
            <div className="flex gap-2 mt-1">
              {(['po', 'grn', 'invoice'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setDocumentType(t)}
                  className={`tab-pill border ${
                    documentType === t
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {t.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="field-label">File (PDF or image)</label>
            <input
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="mt-1 w-full text-sm"
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          {mutation.isPending && (
            <div className="text-sm text-slate-500">Uploading and extracting with Gemini…</div>
          )}

          <button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || !file}
            className="w-full bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-md py-2 disabled:opacity-60"
          >
            {mutation.isPending ? 'Processing…' : 'Upload & Parse'}
          </button>
        </div>
      </div>
    </div>
  );
}
