const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000';

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem('twm_token');
}

export function setToken(token: string) {
  window.localStorage.setItem('twm_token', token);
}

export function clearToken() {
  window.localStorage.removeItem('twm_token');
}

export function isAuthenticated(): boolean {
  return !!getToken();
}

interface RequestOptions extends RequestInit {
  isForm?: boolean;
}

async function request(path: string, options: RequestOptions = {}) {
  const token = getToken();
  const headers: Record<string, string> = { ...(options.headers as any) };

  if (!options.isForm) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (!res.ok) {
    let detail = '';
    try {
      const body = await res.json();
      detail = body.error || body.detail || JSON.stringify(body);
    } catch {
      detail = res.statusText;
    }
    const err = new Error(detail) as any;
    err.status = res.status;
    throw err;
  }

  if (res.status === 204) return null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) return res.json();
  return res;
}

export const api = {
  login: (username: string, password: string) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),

  uploadDocument: (file: File, documentType: 'po' | 'grn' | 'invoice') => {
    const form = new FormData();
    form.append('file', file);
    form.append('documentType', documentType);
    return request('/documents/upload', { method: 'POST', body: form, isForm: true });
  },

  listDocuments: (params: { type?: string; poNumber?: string } = {}) => {
    const qs = new URLSearchParams(params as any).toString();
    return request(`/documents${qs ? `?${qs}` : ''}`);
  },

  getDocument: (id: string) => request(`/documents/${id}`),

  // Uses a `token` query param since <iframe>/<img> can't attach headers.
  fileUrl: (id: string) => {
    const token = getToken();
    return `${API_BASE}/documents/${id}/file${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  },

  getMatch: (poNumber: string) => request(`/match/${encodeURIComponent(poNumber)}`),

  getSummary: (poNumber: string) => request(`/summary/${encodeURIComponent(poNumber)}`),

  listSkuMasters: (q?: string) => request(`/masters/sku${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  getSkuMaster: (id: string) => request(`/masters/sku/${id}`),
  createSkuMaster: (payload: any) =>
    request('/masters/sku', { method: 'POST', body: JSON.stringify(payload) }),
  updateSkuMaster: (id: string, payload: any) =>
    request(`/masters/sku/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteSkuMaster: (id: string) => request(`/masters/sku/${id}`, { method: 'DELETE' }),
};

export { API_BASE };
