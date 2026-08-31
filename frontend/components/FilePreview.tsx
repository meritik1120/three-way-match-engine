'use client';

import { useState } from 'react';
import { api } from '@/lib/api';

export default function FilePreview({
  documentId,
  mimeType,
}: {
  documentId: string | null;
  mimeType?: string | null;
}) {
  const [zoom, setZoom] = useState(100);

  if (!documentId) {
    return (
      <div className="card flex items-center justify-center h-full min-h-[300px] text-sm text-slate-400">
        No file available for preview.
      </div>
    );
  }

  const url = api.fileUrl(documentId);
  const isImage = mimeType?.startsWith('image/');

  return (
    <div className="card flex flex-col h-full">
      <div className="flex items-center justify-end gap-2 border-b border-slate-200 px-3 py-2">
        <button
          className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 text-sm"
          onClick={() => setZoom((z) => Math.max(50, z - 10))}
        >
          −
        </button>
        <span className="text-xs text-slate-500 w-10 text-center">{zoom}%</span>
        <button
          className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 text-sm"
          onClick={() => setZoom((z) => Math.min(200, z + 10))}
        >
          +
        </button>
      </div>
      <div className="flex-1 overflow-auto bg-slate-50">
        <div
          style={{
            width: `${zoom}%`,
            transition: 'width 0.15s ease',
          }}
        >
          {isImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="Document preview" className="w-full h-auto" />
          ) : (
            <iframe src={url} title="Document preview" className="w-full" style={{ height: '80vh', border: 0 }} />
          )}
        </div>
      </div>
    </div>
  );
}
