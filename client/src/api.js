const BASE = '/api';

async function request(url, options = {}) {
  let res;
  try {
    res = await fetch(BASE + url, { headers: { 'Content-Type': 'application/json' }, ...options });
  } catch {
    throw new Error('Cannot reach the server. Is the API running (npm run dev)?');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  list: () => request('/reports'),
  save: (doc) => request(`/reports/${doc.date}`, { method: 'PUT', body: JSON.stringify(doc) }),
  remove: (date) => request(`/reports/${date}`, { method: 'DELETE' }),
  bulk: (docs) => request('/reports/bulk', { method: 'POST', body: JSON.stringify(docs) }),
  clearSample: () => request('/reports?sample=true', { method: 'DELETE' }),
  config: () => request('/import/config'),
  screenshot: (image, mediaType) => request('/import/screenshot', { method: 'POST', body: JSON.stringify({ image, mediaType }) }),
};
