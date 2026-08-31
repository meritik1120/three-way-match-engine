'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import AuthGuard from '@/components/AuthGuard';
import IconRail from '@/components/IconRail';
import MismatchBanner from '@/components/MismatchBanner';
import DocumentFormPanel from '@/components/DocumentFormPanel';
import FilePreview from '@/components/FilePreview';
import ItemGrid from '@/components/ItemGrid';
import DocItemGrid from '@/components/DocItemGrid';
import SummaryPanel from '@/components/SummaryPanel';
import UploadModal from '@/components/UploadModal';
import { api } from '@/lib/api';

type TopTab = 'po' | 'fulfillment' | 'delivery' | 'summary';

function fmtDate(d: string | null | undefined) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN');
}

export default function DashboardPage() {
  const [poNumber, setPoNumber] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [topTab, setTopTab] = useState<TopTab>('po');
  const [activeInvoiceId, setActiveInvoiceId] = useState<string | null>(null);
  const [activeGrnId, setActiveGrnId] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const poListQuery = useQuery({
    queryKey: ['poList'],
    queryFn: () => api.listDocuments({ type: 'po' }),
  });

  const matchQuery = useQuery({
    queryKey: ['match', poNumber],
    queryFn: () => api.getMatch(poNumber),
    enabled: !!poNumber,
  });

  const summaryQuery = useQuery({
    queryKey: ['summary', poNumber],
    queryFn: () => api.getSummary(poNumber),
    enabled: !!poNumber && topTab === 'summary',
  });

  const match = matchQuery.data;
  const documents = match?.documents;
  const invoices = documents?.invoices || [];
  const grns = documents?.grns || [];
  const primaryPo = useMemo(() => {
    if (!documents?.purchaseOrders?.length) return null;
    return documents.purchaseOrders.find((p: any) => !p.isDuplicate) || documents.purchaseOrders[0];
  }, [documents]);

  const matchItemsByKey = useMemo(() => {
    const m = new Map();
    (match?.items || []).forEach((it: any) => m.set(it.key, it));
    return m;
  }, [match]);

  const activeInvoice = invoices.find((i: any) => i._id === activeInvoiceId) || invoices[0];
  const activeGrn = grns.find((g: any) => g._id === activeGrnId) || grns[0];

  function selectPo(value: string) {
    setPoNumber(value);
    setTopTab('po');
    setActiveInvoiceId(null);
    setActiveGrnId(null);
  }

  return (
    <AuthGuard>
      <div className="flex h-screen">
        <IconRail />

        <div className="flex-1 overflow-y-auto">
          <div className="max-w-7xl mx-auto p-6 space-y-4">
            {/* PO selector + upload */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <input
                  className="border border-slate-300 rounded-md px-3 py-2 text-sm w-64"
                  placeholder="Enter or select a PO number…"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchInput.trim()) selectPo(searchInput.trim());
                  }}
                />
                <button
                  className="bg-slate-800 text-white text-sm rounded-md px-3 py-2"
                  onClick={() => searchInput.trim() && selectPo(searchInput.trim())}
                >
                  Load
                </button>
                {poListQuery.data?.po?.length > 0 && (
                  <select
                    className="border border-slate-300 rounded-md px-2 py-2 text-sm"
                    value=""
                    onChange={(e) => e.target.value && selectPo(e.target.value)}
                  >
                    <option value="">Known POs…</option>
                    {poListQuery.data.po.map((p: any) => (
                      <option key={p._id} value={p.poNumber}>
                        {p.poNumber}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <button
                className="bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-md px-4 py-2"
                onClick={() => setUploadOpen(true)}
              >
                + Upload Document
              </button>
            </div>

            {!poNumber && (
              <div className="card p-10 text-center text-sm text-slate-400">
                Enter a PO number above (or upload a document) to get started.
              </div>
            )}

            {poNumber && matchQuery.isLoading && (
              <div className="card p-10 text-center text-sm text-slate-400">Loading match result…</div>
            )}

            {poNumber && match && (
              <>
                {/* Top tabs */}
                <div className="flex items-center gap-2 border-b border-slate-200">
                  <button
                    className={`tab-pill ${topTab === 'po' ? 'bg-white border border-b-0 border-slate-200 -mb-px text-brand-700' : 'text-slate-500'}`}
                    onClick={() => setTopTab('po')}
                  >
                    Purchase Order ({match.docCounts.po})
                  </button>
                  <button
                    className={`tab-pill ${topTab === 'fulfillment' ? 'bg-white border border-b-0 border-slate-200 -mb-px text-brand-700' : 'text-slate-500'}`}
                    onClick={() => setTopTab('fulfillment')}
                  >
                    Fulfillment ({match.docCounts.invoice})
                  </button>
                  <button
                    className={`tab-pill ${topTab === 'delivery' ? 'bg-white border border-b-0 border-slate-200 -mb-px text-brand-700' : 'text-slate-500'}`}
                    onClick={() => setTopTab('delivery')}
                  >
                    Delivery ({match.docCounts.grn})
                  </button>
                  <button
                    className={`tab-pill ${topTab === 'summary' ? 'bg-white border border-b-0 border-slate-200 -mb-px text-brand-700' : 'text-slate-500'}`}
                    onClick={() => setTopTab('summary')}
                  >
                    Summary
                  </button>
                </div>

                {match.status === 'insufficient_documents' && topTab !== 'summary' && (
                  <MismatchBanner status={match.status} reasons={[]} />
                )}

                {/* Purchase Order tab */}
                {topTab === 'po' && primaryPo && (
                  <div className="space-y-4">
                    <MismatchBanner status={match.status} reasons={match.reasons} />
                    <div className="grid grid-cols-2 gap-4">
                      <DocumentFormPanel
                        title="Purchase Order Details"
                        accentColor="border-l-brand-500"
                        fields={[
                          { label: 'PO Number', value: primaryPo.poNumber },
                          { label: 'PO Date', value: fmtDate(primaryPo.poDate) },
                          { label: 'Vendor Name', value: primaryPo.vendorName },
                          { label: 'Line Items', value: primaryPo.items?.length },
                        ]}
                      />
                      <FilePreview documentId={primaryPo._id} mimeType={primaryPo.mimeType} />
                    </div>
                    <div className="card">
                      <div className="px-4 py-3 border-b border-slate-200">
                        <h3 className="text-sm font-semibold text-slate-700">Items</h3>
                      </div>
                      <ItemGrid items={match.items} />
                    </div>
                  </div>
                )}

                {/* Fulfillment (Invoice) tab */}
                {topTab === 'fulfillment' && (
                  <div className="space-y-4">
                    {invoices.length === 0 ? (
                      <div className="card p-8 text-center text-sm text-slate-400">
                        No invoices uploaded for this PO yet.
                      </div>
                    ) : (
                      <>
                        <div className="flex gap-2 flex-wrap">
                          {invoices.map((inv: any) => (
                            <button
                              key={inv._id}
                              className={`tab-pill border ${
                                (activeInvoice?._id || invoices[0]._id) === inv._id
                                  ? 'bg-brand-600 border-brand-600 text-white'
                                  : 'bg-white border-slate-200 text-slate-600'
                              }`}
                              onClick={() => setActiveInvoiceId(inv._id)}
                            >
                              Invoice: {inv.invoiceNumber} {inv.isDuplicate ? '(Duplicate)' : ''}
                            </button>
                          ))}
                        </div>
                        {activeInvoice && (
                          <>
                            {activeInvoice.isDuplicate && (
                              <MismatchBanner
                                status="mismatch"
                                reasons={[{ code: 'duplicate_document', message: 'This invoice number was already uploaded for this PO.' }]}
                              />
                            )}
                            <div className="grid grid-cols-2 gap-4">
                              <DocumentFormPanel
                                title="Invoice Details"
                                accentColor="border-l-sky-500"
                                fields={[
                                  { label: 'Invoice Number', value: activeInvoice.invoiceNumber },
                                  { label: 'PO Number', value: activeInvoice.poNumber },
                                  { label: 'Invoice Date', value: fmtDate(activeInvoice.invoiceDate) },
                                  { label: 'Line Items', value: activeInvoice.items?.length },
                                ]}
                              />
                              <FilePreview documentId={activeInvoice._id} mimeType={activeInvoice.mimeType} />
                            </div>
                            <div className="card">
                              <div className="px-4 py-3 border-b border-slate-200">
                                <h3 className="text-sm font-semibold text-slate-700">Items</h3>
                              </div>
                              <DocItemGrid
                                items={activeInvoice.items}
                                matchItemsByKey={matchItemsByKey}
                                showRate
                                showMrp
                                qtyLabel="Invoice Qty"
                              />
                            </div>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Delivery (GRN) tab */}
                {topTab === 'delivery' && (
                  <div className="space-y-4">
                    {grns.length === 0 ? (
                      <div className="card p-8 text-center text-sm text-slate-400">
                        No GRNs uploaded for this PO yet.
                      </div>
                    ) : (
                      <>
                        <div className="flex gap-2 flex-wrap">
                          {grns.map((g: any) => (
                            <button
                              key={g._id}
                              className={`tab-pill border ${
                                (activeGrn?._id || grns[0]._id) === g._id
                                  ? 'bg-brand-600 border-brand-600 text-white'
                                  : 'bg-white border-slate-200 text-slate-600'
                              }`}
                              onClick={() => setActiveGrnId(g._id)}
                            >
                              GRN: {g.grnNumber} {g.isDuplicate ? '(Duplicate)' : ''}
                            </button>
                          ))}
                        </div>
                        {activeGrn && (
                          <>
                            {activeGrn.isDuplicate && (
                              <MismatchBanner
                                status="mismatch"
                                reasons={[{ code: 'duplicate_document', message: 'This GRN number was already uploaded for this PO.' }]}
                              />
                            )}
                            <div className="grid grid-cols-2 gap-4">
                              <DocumentFormPanel
                                title="GRN Details"
                                accentColor="border-l-violet-500"
                                fields={[
                                  { label: 'GRN Number', value: activeGrn.grnNumber },
                                  { label: 'PO Number', value: activeGrn.poNumber },
                                  { label: 'GRN Date', value: fmtDate(activeGrn.grnDate) },
                                  { label: 'Line Items', value: activeGrn.items?.length },
                                ]}
                              />
                              <FilePreview documentId={activeGrn._id} mimeType={activeGrn.mimeType} />
                            </div>
                            <div className="card">
                              <div className="px-4 py-3 border-b border-slate-200">
                                <h3 className="text-sm font-semibold text-slate-700">Items</h3>
                              </div>
                              <DocItemGrid
                                items={activeGrn.items}
                                matchItemsByKey={matchItemsByKey}
                                showMrp
                                qtyLabel="Received Qty"
                              />
                            </div>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Summary tab */}
                {topTab === 'summary' && <SummaryPanel summary={summaryQuery.data} />}
              </>
            )}
          </div>
        </div>
      </div>

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={(uploadedPoNumber) => selectPo(uploadedPoNumber)}
      />
    </AuthGuard>
  );
}
