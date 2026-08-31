'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AuthGuard from '@/components/AuthGuard';
import IconRail from '@/components/IconRail';
import { api } from '@/lib/api';

const EMPTY_FORM = {
  skuErpCode: '',
  name: '',
  eanCode: '',
  hsnCode: '',
  uom: '',
  agreedRate: '',
  mrp: '',
  priceTolerance: '0.05',
};

export default function SkuMasterPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<any>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const listQuery = useQuery({
    queryKey: ['skuMasters'],
    queryFn: () => api.listSkuMasters(),
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        skuErpCode: form.skuErpCode.trim(),
        name: form.name.trim(),
        eanCode: form.eanCode.trim() || null,
        hsnCode: form.hsnCode.trim() || null,
        uom: form.uom.trim() || null,
        agreedRate: form.agreedRate === '' ? null : Number(form.agreedRate),
        mrp: form.mrp === '' ? null : Number(form.mrp),
        priceTolerance: form.priceTolerance === '' ? 0.05 : Number(form.priceTolerance),
      };
      return editingId ? api.updateSkuMaster(editingId, payload) : api.createSkuMaster(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['skuMasters'] });
      setForm(EMPTY_FORM);
      setEditingId(null);
      setError('');
    },
    onError: (err: any) => setError(err.message || 'Save failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteSkuMaster(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['skuMasters'] }),
  });

  function startEdit(item: any) {
    setEditingId(item._id);
    setForm({
      skuErpCode: item.skuErpCode || '',
      name: item.name || '',
      eanCode: item.eanCode || '',
      hsnCode: item.hsnCode || '',
      uom: item.uom || '',
      agreedRate: item.agreedRate ?? '',
      mrp: item.mrp ?? '',
      priceTolerance: item.priceTolerance ?? '0.05',
    });
  }

  return (
    <AuthGuard>
      <div className="flex h-screen">
        <IconRail />
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-5xl mx-auto p-6 space-y-6">
            <h1 className="text-lg font-semibold text-slate-800">SKU Master</h1>

            <div className="card p-4">
              <h2 className="text-sm font-semibold text-slate-700 mb-3">
                {editingId ? 'Edit SKU Master' : 'Create SKU Master'}
              </h2>
              <div className="grid grid-cols-4 gap-3">
                <input
                  className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
                  placeholder="ERP Code *"
                  value={form.skuErpCode}
                  onChange={(e) => setForm({ ...form, skuErpCode: e.target.value })}
                />
                <input
                  className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
                  placeholder="Name *"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
                <input
                  className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
                  placeholder="EAN Code"
                  value={form.eanCode}
                  onChange={(e) => setForm({ ...form, eanCode: e.target.value })}
                />
                <input
                  className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
                  placeholder="HSN Code"
                  value={form.hsnCode}
                  onChange={(e) => setForm({ ...form, hsnCode: e.target.value })}
                />
                <input
                  className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
                  placeholder="UOM"
                  value={form.uom}
                  onChange={(e) => setForm({ ...form, uom: e.target.value })}
                />
                <input
                  className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
                  placeholder="Agreed Rate"
                  type="number"
                  value={form.agreedRate}
                  onChange={(e) => setForm({ ...form, agreedRate: e.target.value })}
                />
                <input
                  className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
                  placeholder="MRP"
                  type="number"
                  value={form.mrp}
                  onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                />
                <input
                  className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
                  placeholder="Price Tolerance (e.g. 0.05)"
                  type="number"
                  step="0.01"
                  value={form.priceTolerance}
                  onChange={(e) => setForm({ ...form, priceTolerance: e.target.value })}
                />
              </div>
              {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
              <div className="flex gap-2 mt-3">
                <button
                  className="bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-md px-4 py-2"
                  disabled={!form.skuErpCode || !form.name || saveMutation.isPending}
                  onClick={() => saveMutation.mutate()}
                >
                  {editingId ? 'Update' : 'Create'}
                </button>
                {editingId && (
                  <button
                    className="text-sm text-slate-500 px-4 py-2"
                    onClick={() => {
                      setEditingId(null);
                      setForm(EMPTY_FORM);
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>

            <div className="card overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wide">
                    <th className="px-3 py-2 text-left">ERP Code</th>
                    <th className="px-3 py-2 text-left">Name</th>
                    <th className="px-3 py-2 text-left">EAN</th>
                    <th className="px-3 py-2 text-left">HSN</th>
                    <th className="px-3 py-2 text-left">UOM</th>
                    <th className="px-3 py-2 text-right">Agreed Rate</th>
                    <th className="px-3 py-2 text-right">MRP</th>
                    <th className="px-3 py-2 text-right">Tolerance</th>
                    <th className="px-3 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(listQuery.data || []).map((item: any) => (
                    <tr key={item._id} className="border-t border-slate-100">
                      <td className="px-3 py-2">{item.skuErpCode}</td>
                      <td className="px-3 py-2">{item.name}</td>
                      <td className="px-3 py-2">{item.eanCode || '—'}</td>
                      <td className="px-3 py-2">{item.hsnCode || '—'}</td>
                      <td className="px-3 py-2">{item.uom || '—'}</td>
                      <td className="px-3 py-2 text-right">{item.agreedRate ?? '—'}</td>
                      <td className="px-3 py-2 text-right">{item.mrp ?? '—'}</td>
                      <td className="px-3 py-2 text-right">{item.priceTolerance}</td>
                      <td className="px-3 py-2 text-right space-x-2">
                        <button className="text-brand-700 hover:underline" onClick={() => startEdit(item)}>
                          Edit
                        </button>
                        <button
                          className="text-red-600 hover:underline"
                          onClick={() => deleteMutation.mutate(item._id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {(listQuery.data || []).length === 0 && (
                    <tr>
                      <td colSpan={9} className="px-3 py-6 text-center text-slate-400">
                        No SKU Masters yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </AuthGuard>
  );
}
