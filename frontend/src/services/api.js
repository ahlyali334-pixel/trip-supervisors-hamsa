const TOKEN_KEY = 'hemsa_token';
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

// كل الطلبات بتروح لرابط Google Apps Script (متحط في public/config.js).
// بنبعت JSON كـ text/plain عشان المتصفح ما يعملش preflight (Apps Script مش بيدعمه).
const apiUrl = () => (typeof window !== 'undefined' && window.HEMSA_API_URL) || '';

async function request(method, url, body) {
  const base = apiUrl();
  if (!base || base.includes('PASTE_YOUR')) throw new Error('لسه ما حطيتش رابط Apps Script في ملف config.js (شوف README).');
  let res;
  try {
    res = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ method, path: url, token: getToken(), body }),
    });
  } catch {
    throw new Error('مش قادر أوصل للسيرفر. اتأكد من النت ومن رابط Apps Script.');
  }
  const data = await res.json().catch(() => null);
  if (!data) throw new Error('الرد من السيرفر مش مفهوم. اتأكد إن رابط Apps Script صح وإن النشر على "Anyone".');
  if (data.status === 401 && !url.startsWith('/auth/login')) {
    setToken(null);
    window.dispatchEvent(new Event('hemsa-logout'));
  }
  if (!data.ok) throw new Error(data.error || 'حصل خطأ');
  return data.data;
}
const qs = (o) => {
  const p = new URLSearchParams();
  Object.entries(o || {}).forEach(([k, v]) => v !== '' && v !== undefined && v !== null && p.set(k, v));
  const s = p.toString();
  return s ? '?' + s : '';
};

export const api = {
  login: (b) => request('POST', '/auth/login', b),
  signup: (b) => request('POST', '/auth/signup', b),
  users: () => request('GET', '/users'),
  approveUser: (id) => request('POST', `/users/${id}/approve`),
  rejectUser: (id) => request('POST', `/users/${id}/reject`),
  setUserCanSend: (id, can_send) => request('PATCH', `/users/${id}/can-send`, { can_send }),
  setUserRole: (id, role) => request('PATCH', `/users/${id}/role`, { role }),
  deleteUser: (id) => request('DELETE', `/users/${id}`),
  me: () => request('GET', '/auth/me'),
  changePassword: (b) => request('POST', '/auth/change-password', b),
  dashboard: () => request('GET', '/dashboard'),
  briefing: (day) => request('GET', '/briefing?day=' + day),
  supervisors: (f) => request('GET', '/supervisors' + qs(f)),
  createSupervisor: (b) => request('POST', '/supervisors', b),
  updateSupervisor: (id, b) => request('PUT', `/supervisors/${id}`, b),
  deleteSupervisor: (id) => request('DELETE', `/supervisors/${id}`),
  trips: (f) => request('GET', '/trips' + qs(f)),
  trip: (id) => request('GET', `/trips/${id}`),
  createTrip: (b) => request('POST', '/trips', b),
  updateTrip: (id, b) => request('PUT', `/trips/${id}`, b),
  deleteTrip: (id) => request('DELETE', `/trips/${id}`),
  assign: (tripId, ids) => request('POST', `/trips/${tripId}/supervisors`, { supervisor_ids: ids }),
  unassign: (tripId, sid) => request('DELETE', `/trips/${tripId}/supervisors/${sid}`),
  setConfirmation: (tripId, sid, v) => request('PATCH', `/trips/${tripId}/supervisors/${sid}`, { confirmation_status: v }),
  addReminder: (tripId, h) => request('POST', `/trips/${tripId}/reminders`, { hours_before: h }),
  toggleReminder: (tripId, rid, enabled) => request('PATCH', `/trips/${tripId}/reminders/${rid}`, { enabled }),
  deleteReminder: (tripId, rid) => request('DELETE', `/trips/${tripId}/reminders/${rid}`),
  waStatus: () => request('GET', '/whatsapp/status'),
  waLogs: (f) => request('GET', '/whatsapp/logs' + qs(f)),
  waSettings: () => request('GET', '/whatsapp/settings'),
  saveWaSettings: (b) => request('PUT', '/whatsapp/settings', b),
  waPreview: (message_template) => request('POST', '/whatsapp/preview', { message_template }),
  waSend: (trip_id, supervisor_id) => request('POST', '/whatsapp/send', { trip_id, supervisor_id }),
  waSendAll: (trip_id) => request('POST', '/whatsapp/send-all', { trip_id }),
  waLink: (id) => request('GET', `/whatsapp/link/${id}`),
  waResend: (id) => request('POST', `/whatsapp/resend/${id}`),
  waConfirm: (id) => request('POST', `/whatsapp/confirm/${id}`),
};
