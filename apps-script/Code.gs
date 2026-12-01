/**
 * Trip Supervisors Management System (همسة للسياحة)
 * Backend on Google Apps Script + Google Sheets.
 *
 * ملف واحد بس: الصقه كله في Code.gs جوه Apps Script (التفاصيل في README.md).
 * One file only: paste it all into Code.gs inside Apps Script (see README.md).
 */

/* ============================ الإعدادات / Config ============================ */
const TZ = 'Africa/Cairo';
const PBKDF_ITERATIONS = 1000;            // لو تسجيل الدخول بطيء قلّلها (الباسوردات القديمة بتفضل شغالة)
const TOKEN_TTL_MS = 12 * 3600 * 1000;    // الجلسة 12 ساعة
const SCHEDULER_EVERY_MINUTES = 5;        // كل كام دقيقة يفحص التنبيهات (1 أو 5 أو 10 أو 15 أو 30)
const MAX_LOGIN_FAILS = 8;                // محاولات دخول غلط لكل إيميل كل 15 دقيقة
const MAX_SIGNUPS_PER_HOUR = 10;

// نوع كل عمود: int / num / bool / str / ? في الآخر معناها "ممكن تبقى فاضية"
const SCHEMA = {
  users: { id: 'int', name: 'str', email: 'str', password_hash: 'str', role: 'str', status: 'str', can_send: 'bool', created_at: 'str', approved_at: 'str?' },
  supervisors: { id: 'int', name: 'str', phone: 'str', whatsapp_number: 'str', governorate: 'str?', area: 'str?', job_title: 'str?', notes: 'str?', is_active: 'bool', created_at: 'str', updated_at: 'str' },
  trips: { id: 'int', trip_name: 'str', trip_code: 'str', trip_date: 'str', trip_time: 'str', meeting_point: 'str', destination: 'str?', trip_type: 'str?', required_supervisors: 'int', status: 'str', notes: 'str?', created_at: 'str', updated_at: 'str' },
  trip_supervisors: { id: 'int', trip_id: 'int', supervisor_id: 'int', confirmation_status: 'str', created_at: 'str' },
  notification_settings: { id: 'int', trip_id: 'int', hours_before: 'num', enabled: 'bool', created_at: 'str' },
  whatsapp_notifications: { id: 'int', trip_id: 'int', supervisor_id: 'int', notification_setting_id: 'int?', method: 'str', phone: 'str?', message_id: 'str?', status: 'str', scheduled_for: 'str?', sent_at: 'str?', delivered_at: 'str?', read_at: 'str?', error_message: 'str?', created_at: 'str' },
  app_settings: { id: 'int', key: 'str', value: 'str', updated_at: 'str' },
};

const DEFAULT_TEMPLATE = 'السلام عليكم ورحمة الله وبركاته {{supervisor_name}}،\n\nمع حضرتك أستاذ علي، إن شاء الله هكون المسؤول عن المتابعة مع حضرتك بخصوص برنامج رفيق. تشرفت بحضرتك.\n\nالرحلة: {{trip_name}}\nالميعاد: يوم {{trip_date}} الساعة {{trip_time}}\nنقطة التجمع: {{meeting_point}}\nالوجهة: {{destination}}\n\nحضرتك بتعمل التأكيد من على البرنامج وبتبعتلي الأسكرين.';
const VARS = ['supervisor_name', 'trip_name', 'trip_code', 'trip_date', 'trip_time', 'meeting_point', 'destination'];
const PRESET_REMINDERS = [48, 24, 12, 6, 2];
const DEFAULT_ON = [24, 2];

/* ============================ طبقة الشيت / Sheets layer ============================ */
let _ss = null;
const _sheets = {};
const _maxId = {};

function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k) || ''; }

function ss_() {
  if (!_ss) {
    const id = prop_('SHEET_ID');
    if (!id) throw new Error('SHEET_ID missing. Run setup() first.');
    _ss = SpreadsheetApp.openById(id);
  }
  return _ss;
}
function sheet_(name) {
  if (!_sheets[name]) {
    const sh = ss_().getSheetByName(name);
    if (!sh) throw new Error('Sheet "' + name + '" is missing. Run setup().');
    _sheets[name] = sh;
  }
  return _sheets[name];
}
function fromCell_(v, type) {
  const nullable = type.slice(-1) === '?';
  const t = nullable ? type.slice(0, -1) : type;
  if (v === '' || v === null || v === undefined) return nullable ? null : (t === 'str' ? '' : (t === 'bool' ? false : 0));
  if (t === 'int') return Math.trunc(Number(v));
  if (t === 'num') return Number(v);
  if (t === 'bool') return v === true || String(v).toUpperCase() === 'TRUE';
  return String(v);
}
function toCell_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  return String(v);
}

function T_(name) {
  const schema = SCHEMA[name];
  const cols = Object.keys(schema);
  const rowToObj = (r) => { const o = {}; cols.forEach((c, i) => { o[c] = fromCell_(r[i], schema[c]); }); return o; };
  const readRaw = () => {
    const sh = sheet_(name); const last = sh.getLastRow();
    return last < 2 ? [] : sh.getRange(2, 1, last - 1, cols.length).getValues();
  };
  return {
    all() { return readRaw().map(rowToObj).filter((o) => o.id); },
    find(id) { return this.all().find((o) => o.id === Number(id)) || null; },
    insert(obj) {
      if (_maxId[name] === undefined) _maxId[name] = this.all().reduce((m, o) => Math.max(m, o.id), 0);
      const id = ++_maxId[name];
      const rec = {};
      cols.forEach((c) => { rec[c] = c === 'id' ? id : (obj[c] === undefined ? null : obj[c]); });
      const sh = sheet_(name);
      sh.getRange(sh.getLastRow() + 1, 1, 1, cols.length).setValues([cols.map((c) => toCell_(rec[c]))]);
      return rec;
    },
    update(id, patch) {
      const vals = readRaw();
      const idx = vals.findIndex((r) => String(r[0]) === String(id));
      if (idx < 0) return null;
      cols.forEach((c, i) => { if (c in patch && c !== 'id') vals[idx][i] = toCell_(patch[c]); });
      sheet_(name).getRange(idx + 2, 1, 1, cols.length).setValues([vals[idx]]);
      return rowToObj(vals[idx]);
    },
    removeWhere(pred) {
      const vals = readRaw(); const sh = sheet_(name); let n = 0;
      for (let i = vals.length - 1; i >= 0; i--) {
        if (pred(rowToObj(vals[i]))) { sh.deleteRow(i + 2); n++; }
      }
      return n;
    },
  };
}

/* ============================ أدوات عامة / Helpers ============================ */
function fail_(status, msg, code) { const e = new Error(msg); e.http = { status: status, msg: msg, code: code }; throw e; }
const nowIso_ = () => new Date().toISOString();
const str_ = (v) => (v === undefined || v === null ? '' : String(v));
const cairoDate_ = (d) => Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
const today_ = () => cairoDate_(new Date());

function normalizePhone_(input) {
  let s = str_(input).trim().replace(/[\s\-()]/g, '');
  s = s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  if (s.indexOf('00') === 0) s = '+' + s.slice(2);
  if (/^01\d{9}$/.test(s)) s = '+2' + s;
  if (/^\d{8,15}$/.test(s)) s = '+' + s;
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}
const waDigits_ = (p) => str_(p).replace(/\D/g, '');

function isRealDate_(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
function arDate_(dateStr) {
  const [y, m, d] = str_(dateStr).slice(0, 10).split('-').map(Number);
  return AR_DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ' ' + d + ' ' + AR_MONTHS[m - 1] + ' ' + y;
}
function arTime_(timeStr) {
  let [h, m] = str_(timeStr).split(':').map(Number);
  const suffix = h >= 12 ? 'م' : 'ص'; h = h % 12 || 12;
  return h + ':' + String(m || 0).padStart(2, '0') + ' ' + suffix;
}
function tripDateTime_(dateStr, timeStr) { return Utilities.parseDate(dateStr + ' ' + timeStr, TZ, 'yyyy-MM-dd HH:mm'); }

function parseQuery_(qs) {
  const o = {};
  if (!qs) return o;
  qs.split('&').forEach((p) => {
    if (!p) return;
    const i = p.indexOf('=');
    const k = decodeURIComponent((i < 0 ? p : p.slice(0, i)).replace(/\+/g, ' '));
    o[k] = i < 0 ? '' : decodeURIComponent(p.slice(i + 1).replace(/\+/g, ' '));
  });
  return o;
}
function limit_(key, max, seconds, increment) {
  const cache = CacheService.getScriptCache();
  const n = Number(cache.get(key) || 0);
  if (n >= max) return false;
  if (increment) cache.put(key, String(n + 1), seconds);
  return true;
}

/* ============================ الباسورد والتوكن / Passwords & tokens ============================ */
function hex_(bytes) { return bytes.map((b) => ((b < 0 ? b + 256 : b)).toString(16).padStart(2, '0')).join(''); }
function pbkdf_(password, salt, iterations) {
  const key = Utilities.newBlob(password + salt).getBytes();
  let h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + password, Utilities.Charset.UTF_8);
  for (let i = 0; i < iterations; i++) h = Utilities.computeHmacSha256Signature(h, key);
  return hex_(h);
}
function hashPassword_(password) {
  const salt = Utilities.getUuid().replace(/-/g, '');
  return 'h1$' + PBKDF_ITERATIONS + '$' + salt + '$' + pbkdf_(password, salt, PBKDF_ITERATIONS);
}
const DUMMY_HASH = 'h1$' + PBKDF_ITERATIONS + '$' + '0'.repeat(32) + '$' + '0'.repeat(64);
function verifyPassword_(password, stored) {
  const p = str_(stored).split('$');
  if (p.length !== 4 || p[0] !== 'h1') return false;
  const calc = pbkdf_(password, p[2], Number(p[1]));
  let diff = calc.length ^ p[3].length;
  for (let i = 0; i < calc.length; i++) diff |= calc.charCodeAt(i) ^ (p[3].charCodeAt(i) || 0);
  return diff === 0;
}
function b64_(x) {
  const s = typeof x === 'string' ? Utilities.base64EncodeWebSafe(x, Utilities.Charset.UTF_8) : Utilities.base64EncodeWebSafe(x);
  return s.replace(/=+$/, '');
}
function unb64_(s) {
  while (s.length % 4) s += '=';
  return Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString('UTF-8');
}
function secret_() {
  const s = prop_('JWT_SECRET');
  if (s.length < 24) throw new Error('JWT_SECRET missing. Run setup().');
  return s;
}
function makeToken_(u) {
  const body = b64_(JSON.stringify({ id: u.id, exp: Date.now() + TOKEN_TTL_MS }));
  return body + '.' + b64_(Utilities.computeHmacSha256Signature(body, secret_()));
}
// بيتحقق من التوكن وبيقرأ المستخدم من الشيت (فلو اتمسح أو اترفض بيتقفل فورًا)
function authUser_(token) {
  if (!token) fail_(401, 'لازم تسجل الدخول الأول');
  const parts = str_(token).split('.');
  let payload = null;
  if (parts.length === 2) {
    const expected = b64_(Utilities.computeHmacSha256Signature(parts[0], secret_()));
    let diff = expected.length ^ parts[1].length;
    for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ (parts[1].charCodeAt(i) || 0);
    if (diff === 0) { try { payload = JSON.parse(unb64_(parts[0])); } catch (e) { payload = null; } }
  }
  if (!payload || !payload.exp || payload.exp < Date.now()) fail_(401, 'الجلسة انتهت، سجل الدخول تاني');
  const u = T_('users').find(payload.id);
  if (!u || u.status !== 'active') fail_(401, 'الحساب غير مفعّل');
  return u;
}
const publicUser_ = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, can_send: u.role === 'admin' || !!u.can_send });

/* ============================ الإعدادات المخزنة / App settings ============================ */
function settingsGetAll_() {
  const rows = T_('app_settings').all(); const out = { message_template: DEFAULT_TEMPLATE, auto_send: 'true' };
  rows.forEach((r) => { out[r.key] = r.value; });
  return { message_template: out.message_template, auto_send: out.auto_send === 'true' };
}
function settingsSet_(key, value) {
  const t = T_('app_settings'); const row = t.all().find((r) => r.key === key);
  if (row) t.update(row.id, { value: String(value), updated_at: nowIso_() });
  else t.insert({ key: key, value: String(value), updated_at: nowIso_() });
}

/* ============================ الرسائل / Messages ============================ */
function valuesFor_(trip, sup) {
  return { supervisor_name: sup.name, trip_name: trip.trip_name, trip_code: trip.trip_code, trip_date: arDate_(trip.trip_date), trip_time: arTime_(trip.trip_time), meeting_point: trip.meeting_point, destination: trip.destination || '-' };
}
function renderTemplate_(tpl, trip, sup) {
  const v = valuesFor_(trip, sup);
  return String(tpl).replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (k in v ? v[k] : m));
}
function templateParams_(trip, sup) {
  const v = valuesFor_(trip, sup);
  return [v.supervisor_name, v.trip_name, v.trip_date, v.trip_time, v.meeting_point, v.destination];
}
function waConfig_() {
  return { token: prop_('WHATSAPP_ACCESS_TOKEN'), phoneNumberId: prop_('WHATSAPP_PHONE_NUMBER_ID'), apiVersion: prop_('WHATSAPP_API_VERSION') || 'v21.0', templateName: prop_('WHATSAPP_TEMPLATE_NAME') || 'trip_reminder', templateLang: prop_('WHATSAPP_TEMPLATE_LANG') || 'ar' };
}
// الإرسال التلقائي (Cloud API) واقف: مش بيشتغل إلا لو الخاصية WHATSAPP_AUTOSEND = on، حتى لو التوكن موجود.
function waConfigured_() { const c = waConfig_(); return prop_('WHATSAPP_AUTOSEND') === 'on' && !!(c.token && c.phoneNumberId); }

function waSendTemplate_(phone, params) {
  const c = waConfig_();
  if (!c.token || !c.phoneNumberId) throw new Error('WhatsApp Cloud API is not configured');
  const res = UrlFetchApp.fetch('https://graph.facebook.com/' + c.apiVersion + '/' + c.phoneNumberId + '/messages', {
    method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + c.token }, muteHttpExceptions: true,
    payload: JSON.stringify({ messaging_product: 'whatsapp', to: waDigits_(phone), type: 'template', template: { name: c.templateName, language: { code: c.templateLang }, components: [{ type: 'body', parameters: params.map((t) => ({ type: 'text', text: String(t) })) }] } }),
  });
  let data = {}; try { data = JSON.parse(res.getContentText()); } catch (e) { data = {}; }
  if (res.getResponseCode() >= 300) { const e = data.error || {}; throw new Error((e.message || 'WhatsApp API error') + (e.code ? ' (code ' + e.code + ')' : '')); }
  return { messageId: data.messages && data.messages[0] && data.messages[0].id };
}

const tripBrief_ = (t) => ({ id: t.id, trip_name: t.trip_name, trip_code: t.trip_code, trip_date: t.trip_date, trip_time: t.trip_time, meeting_point: t.meeting_point, destination: t.destination, status: t.status });

function loadTripSup_(tripId, supId) { return { trip: T_('trips').find(tripId), sup: T_('supervisors').find(supId) }; }
function buildLink_(trip, sup) {
  const text = renderTemplate_(settingsGetAll_().message_template, trip, sup);
  return { text: text, url: 'https://wa.me/' + waDigits_(sup.whatsapp_number || sup.phone) + '?text=' + encodeURIComponent(text) };
}
function deliverViaCloud_(notifId, trip, sup) {
  const t = T_('whatsapp_notifications');
  try {
    const r = waSendTemplate_(sup.whatsapp_number || sup.phone, templateParams_(trip, sup));
    t.update(notifId, { method: 'cloud_api', status: 'sent', message_id: r.messageId || null, sent_at: nowIso_(), error_message: null });
    return { ok: true };
  } catch (e) {
    t.update(notifId, { method: 'cloud_api', status: 'failed', error_message: String(e.message).slice(0, 500) });
    return { ok: false, error: e.message };
  }
}
function createManual_(tripId, supId, forceLink) {
  const x = loadTripSup_(tripId, supId);
  if (!x.trip || !x.sup) return null;
  const n = T_('whatsapp_notifications').insert({ trip_id: x.trip.id, supervisor_id: x.sup.id, notification_setting_id: null, method: 'wa_me', phone: x.sup.whatsapp_number || x.sup.phone, status: 'pending', scheduled_for: nowIso_(), created_at: nowIso_() });
  if (waConfigured_() && !forceLink) { const r = deliverViaCloud_(n.id, x.trip, x.sup); return { id: n.id, mode: 'cloud_api', ok: r.ok, error: r.error }; }
  const l = buildLink_(x.trip, x.sup);
  return { id: n.id, mode: 'wa_me', ok: true, url: l.url, text: l.text };
}
function linkForNotification_(id) {
  const n = T_('whatsapp_notifications').find(id); if (!n) return null;
  const x = loadTripSup_(n.trip_id, n.supervisor_id); if (!x.trip || !x.sup) return null;
  const l = buildLink_(x.trip, x.sup);
  return { id: n.id, mode: 'wa_me', ok: true, url: l.url, text: l.text };
}

/* ============================ التحقق من المدخلات / Validation ============================ */
const optStr_ = (v, max, label) => { const s = str_(v).trim(); if (s.length > max) fail_(400, label + ' طويل'); return s || null; };

function validateSupervisor_(b) {
  b = b || {};
  const name = str_(b.name).trim();
  if (name.length < 2) fail_(400, 'اكتب الاسم الكامل');
  if (name.length > 150) fail_(400, 'الاسم طويل');
  if (!str_(b.phone).trim()) fail_(400, 'اكتب رقم الهاتف');
  const phone = normalizePhone_(b.phone);
  if (!phone) fail_(400, 'رقم الهاتف غير صحيح (مثال: +201012345678)');
  let wa = phone;
  if (str_(b.whatsapp_number).trim()) { wa = normalizePhone_(b.whatsapp_number); if (!wa) fail_(400, 'رقم الواتساب غير صحيح (مثال: +201012345678)'); }
  if (b.is_active !== undefined && typeof b.is_active !== 'boolean') fail_(400, 'قيمة النشاط غير صحيحة');
  return { name: name, phone: phone, whatsapp_number: wa, governorate: optStr_(b.governorate, 250, 'المحافظة'), area: optStr_(b.area, 250, 'المنطقة'), job_title: optStr_(b.job_title, 250, 'الوظيفة'), notes: optStr_(b.notes, 2000, 'الملاحظات'), is_active: b.is_active === undefined ? true : b.is_active };
}
function validateTrip_(b) {
  b = b || {};
  const trip_name = str_(b.trip_name).trim(); if (trip_name.length < 2) fail_(400, 'اكتب اسم الرحلة'); if (trip_name.length > 200) fail_(400, 'اسم الرحلة طويل');
  const trip_code = str_(b.trip_code).trim(); if (trip_code.length < 2) fail_(400, 'اكتب كود الرحلة'); if (trip_code.length > 40) fail_(400, 'كود الرحلة طويل');
  const trip_date = str_(b.trip_date); if (!isRealDate_(trip_date)) fail_(400, 'اختار تاريخ الرحلة');
  const tm = str_(b.trip_time); if (!/^\d{2}:\d{2}(:\d{2})?$/.test(tm)) fail_(400, 'اختار وقت الرحلة');
  const [hh, mm] = tm.split(':').map(Number); if (hh > 23 || mm > 59) fail_(400, 'اختار وقت الرحلة');
  const meeting_point = str_(b.meeting_point).trim(); if (meeting_point.length < 2) fail_(400, 'اكتب نقطة التجمع'); if (meeting_point.length > 250) fail_(400, 'نقطة التجمع طويلة');
  let req = b.required_supervisors === undefined || b.required_supervisors === '' || b.required_supervisors === null ? 1 : Number(b.required_supervisors);
  if (!Number.isInteger(req) || req < 1 || req > 100) fail_(400, 'عدد المشرفين المطلوب لازم يكون من 1 لـ 100');
  const status = b.status === undefined ? 'scheduled' : b.status;
  if (['scheduled', 'confirmed', 'completed', 'cancelled'].indexOf(status) < 0) fail_(400, 'حالة الرحلة غير صحيحة');
  let ids;
  if (b.supervisor_ids !== undefined && b.supervisor_ids !== null) {
    if (!Array.isArray(b.supervisor_ids) || b.supervisor_ids.some((x) => !Number.isInteger(x))) fail_(400, 'قائمة المشرفين غير صحيحة');
    ids = b.supervisor_ids;
  }
  return { trip_name: trip_name, trip_code: trip_code, trip_date: trip_date, trip_time: tm.slice(0, 5), meeting_point: meeting_point, destination: optStr_(b.destination, 250, 'الوجهة'), trip_type: optStr_(b.trip_type, 60, 'نوع الرحلة'), required_supervisors: req, status: status, notes: optStr_(b.notes, 2000, 'الملاحظات'), supervisor_ids: ids };
}

/* ============================ الدخول والحسابات / Auth & users ============================ */
function login_(c) {
  const b = c.body || {};
  const email = str_(b.email).trim().toLowerCase(); const password = str_(b.password);
  if (!email) fail_(400, 'اكتب الإيميل');
  if (!password) fail_(400, 'اكتب كلمة المرور');
  const key = 'login:' + email;
  if (!limit_(key, MAX_LOGIN_FAILS, 900, false)) fail_(429, 'محاولات كتير، استنى شوية وجرب تاني');
  const u = T_('users').all().find((x) => x.email.toLowerCase() === email);
  const ok = verifyPassword_(password, u ? u.password_hash : DUMMY_HASH);
  if (!u || !ok) { limit_(key, MAX_LOGIN_FAILS, 900, true); fail_(401, 'الإيميل أو كلمة المرور غلط'); }
  if (u.status === 'pending') fail_(403, 'حسابك لسه مستني موافقة المدير', 'pending');
  if (u.status === 'rejected') fail_(403, 'تم رفض طلب الحساب. كلم المدير.', 'rejected');
  CacheService.getScriptCache().remove(key);
  return { token: makeToken_(u), user: publicUser_(u) };
}
function signup_(c) {
  const b = c.body || {};
  const name = str_(b.name).trim(); const email = str_(b.email).trim(); const password = str_(b.password);
  if (name.length < 2) fail_(400, 'اكتب الاسم'); if (name.length > 120) fail_(400, 'الاسم طويل');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190) fail_(400, 'الإيميل غير صحيح');
  if (password.length < 8) fail_(400, 'كلمة المرور لازم 8 حروف على الأقل'); if (password.length > 100) fail_(400, 'كلمة المرور طويلة');
  if (!limit_('signup:all', MAX_SIGNUPS_PER_HOUR, 3600, true)) fail_(429, 'طلبات كتير، جرب بعد ساعة');
  const t = T_('users');
  // نفس الرد سواء الإيميل موجود أو لا، عشان النموذج ما يكشفش مين عنده حساب
  if (!t.all().some((u) => u.email.toLowerCase() === email.toLowerCase())) {
    t.insert({ name: name, email: email.toLowerCase(), password_hash: hashPassword_(password), role: 'staff', status: 'pending', can_send: false, created_at: nowIso_() });
  }
  return { status: 202, data: { ok: true, message: 'وصل طلبك. هتقدر تدخل بعد ما المدير يوافق.' } };
}
function register_(c) {
  const b = c.body || {};
  const name = str_(b.name).trim(); const email = str_(b.email).trim().toLowerCase(); const role = b.role === undefined ? 'staff' : b.role;
  if (name.length < 2) fail_(400, 'الاسم قصير');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail_(400, 'الإيميل غير صحيح');
  if (str_(b.password).length < 8) fail_(400, 'كلمة المرور لازم 8 حروف على الأقل');
  if (['admin', 'staff'].indexOf(role) < 0) fail_(400, 'الصلاحية غير صحيحة');
  const t = T_('users');
  if (t.all().some((u) => u.email.toLowerCase() === email)) fail_(409, 'القيمة دي موجودة قبل كده (مكررة)');
  const u = t.insert({ name: name, email: email, password_hash: hashPassword_(b.password), role: role, status: 'active', can_send: false, created_at: nowIso_(), approved_at: nowIso_() });
  return { status: 201, data: { id: u.id, name: u.name, email: u.email, role: u.role, status: u.status } };
}
function changePassword_(c) {
  const b = c.body || {};
  if (!str_(b.current_password)) fail_(400, 'اكتب كلمة المرور الحالية');
  if (str_(b.new_password).length < 8) fail_(400, 'كلمة المرور الجديدة لازم 8 حروف على الأقل');
  if (!verifyPassword_(b.current_password, c.user.password_hash)) fail_(400, 'كلمة المرور الحالية غلط');
  T_('users').update(c.user.id, { password_hash: hashPassword_(b.new_password) });
  return { ok: true };
}
function usersList_() {
  const order = { pending: 0, active: 1, rejected: 2 };
  return T_('users').all().map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, status: u.status, can_send: u.can_send, created_at: u.created_at, approved_at: u.approved_at }))
    .sort((a, b) => (order[a.status] - order[b.status]) || (a.created_at < b.created_at ? 1 : -1));
}
function userSetStatus_(c, status) {
  if (Number(c.params.id) === c.user.id) fail_(400, 'مينفعش تغير حالة حسابك');
  const patch = { status: status }; if (status === 'active') patch.approved_at = nowIso_();
  if (!T_('users').update(c.params.id, patch)) fail_(404, 'المستخدم غير موجود');
  return { ok: true };
}
function userSetRole_(c) {
  if (Number(c.params.id) === c.user.id) fail_(400, 'مينفعش تغير صلاحية حسابك');
  const role = (c.body || {}).role; if (['admin', 'staff'].indexOf(role) < 0) fail_(400, 'الصلاحية غير صحيحة');
  const u = T_('users').find(c.params.id);
  if (!u || u.status !== 'active') fail_(404, 'المستخدم غير موجود أو غير مفعّل');
  T_('users').update(u.id, { role: role });
  return { ok: true };
}
function userSetCanSend_(c) {
  const v = (c.body || {}).can_send; if (typeof v !== 'boolean') fail_(400, 'القيمة غير صحيحة');
  if (!T_('users').update(c.params.id, { can_send: v })) fail_(404, 'المستخدم غير موجود');
  return { ok: true };
}
function userDelete_(c) {
  if (Number(c.params.id) === c.user.id) fail_(400, 'مينفعش تمسح حسابك');
  if (!T_('users').removeWhere((u) => u.id === Number(c.params.id))) fail_(404, 'المستخدم غير موجود');
  return { ok: true };
}

/* ============================ المشرفين / Supervisors ============================ */
function supervisorsList_(c) {
  const q = str_(c.query.q).toLowerCase(); const gov = c.query.governorate; const active = c.query.active;
  const counts = {}; T_('trip_supervisors').all().forEach((x) => { counts[x.supervisor_id] = (counts[x.supervisor_id] || 0) + 1; });
  return T_('supervisors').all()
    .filter((s) => !q || [s.name, s.phone, s.whatsapp_number, s.area].some((v) => str_(v).toLowerCase().indexOf(q) >= 0))
    .filter((s) => !gov || s.governorate === gov)
    .filter((s) => (active === 'true' ? s.is_active : active === 'false' ? !s.is_active : true))
    .sort((a, b) => a.name.localeCompare(b.name, 'ar'))
    .map((s) => Object.assign({}, s, { trips_count: counts[s.id] || 0 }));
}
function supervisorGet_(c) {
  const s = T_('supervisors').find(c.params.id); if (!s) fail_(404, 'المشرف غير موجود');
  const tripsAll = T_('trips').all();
  const trips = T_('trip_supervisors').all().filter((x) => x.supervisor_id === s.id).map((x) => tripsAll.find((t) => t.id === x.trip_id)).filter(Boolean)
    .sort((a, b) => (a.trip_date < b.trip_date ? 1 : a.trip_date > b.trip_date ? -1 : 0)).slice(0, 20)
    .map((t) => ({ id: t.id, trip_name: t.trip_name, trip_date: t.trip_date, trip_time: t.trip_time, status: t.status }));
  return Object.assign({}, s, { trips: trips });
}
function supervisorCreate_(c) {
  const d = validateSupervisor_(c.body); const now = nowIso_();
  d.created_at = now; d.updated_at = now;
  return { status: 201, data: T_('supervisors').insert(d) };
}
function supervisorUpdate_(c) {
  const d = validateSupervisor_(c.body); d.updated_at = nowIso_();
  const r = T_('supervisors').update(c.params.id, d); if (!r) fail_(404, 'المشرف غير موجود');
  return r;
}
function supervisorDelete_(c) {
  const id = Number(c.params.id);
  if (!T_('supervisors').removeWhere((s) => s.id === id)) fail_(404, 'المشرف غير موجود');
  T_('trip_supervisors').removeWhere((x) => x.supervisor_id === id);
  T_('whatsapp_notifications').removeWhere((x) => x.supervisor_id === id);
  return { ok: true };
}

/* ============================ الرحلات / Trips ============================ */
function attach_(trips) {
  if (!trips.length) return trips;
  const sups = T_('supervisors').all(); const ts = T_('trip_supervisors').all(); const wa = T_('whatsapp_notifications').all();
  trips.forEach((t) => {
    t.supervisors = ts.filter((x) => x.trip_id === t.id).map((x) => sups.find((s) => s.id === x.supervisor_id)).filter(Boolean)
      .map((s) => ({ trip_id: t.id, id: s.id, name: s.name, phone: s.phone, whatsapp_number: s.whatsapp_number }));
    const w = { sent: 0, pending: 0, failed: 0 };
    wa.filter((n) => n.trip_id === t.id).forEach((n) => { if (n.status === 'failed') w.failed++; else if (n.status === 'pending') w.pending++; else w.sent++; });
    t.whatsapp = w;
  });
  return trips;
}
const cmpTrip_ = (a, b) => { const x = a.trip_date + ' ' + a.trip_time; const y = b.trip_date + ' ' + b.trip_time; return x < y ? -1 : x > y ? 1 : 0; };
function tripsList_(c) {
  const q = str_(c.query.q).toLowerCase(); const qy = c.query; const up = qy.upcoming === 'true'; const today = today_();
  let supTrips = null;
  if (/^\d+$/.test(str_(qy.supervisor_id))) supTrips = T_('trip_supervisors').all().filter((x) => x.supervisor_id === Number(qy.supervisor_id)).map((x) => x.trip_id);
  let rows = T_('trips').all()
    .filter((t) => !q || [t.trip_name, t.trip_code, t.meeting_point].some((v) => str_(v).toLowerCase().indexOf(q) >= 0))
    .filter((t) => !qy.status || t.status === qy.status)
    .filter((t) => !/^\d{4}-\d{2}-\d{2}$/.test(str_(qy.from)) || t.trip_date >= qy.from)
    .filter((t) => !/^\d{4}-\d{2}-\d{2}$/.test(str_(qy.to)) || t.trip_date <= qy.to)
    .filter((t) => !supTrips || supTrips.indexOf(t.id) >= 0)
    .filter((t) => !up || (t.trip_date >= today && (t.status === 'scheduled' || t.status === 'confirmed')));
  rows.sort((a, b) => (up ? 1 : -1) * cmpTrip_(a, b));
  rows = rows.slice(0, 500).map((t) => Object.assign(tripBrief_(t), { trip_type: t.trip_type, required_supervisors: t.required_supervisors, notes: t.notes }));
  return attach_(rows);
}
function tripGet_(c) {
  const t = T_('trips').find(c.params.id); if (!t) fail_(404, 'الرحلة غير موجودة');
  const sups = T_('supervisors').all(); const nots = T_('whatsapp_notifications').all().filter((n) => n.trip_id === t.id);
  const out = Object.assign(tripBrief_(t), { trip_type: t.trip_type, required_supervisors: t.required_supervisors, notes: t.notes });
  out.supervisors = T_('trip_supervisors').all().filter((x) => x.trip_id === t.id).map((x) => {
    const s = sups.find((y) => y.id === x.supervisor_id); if (!s) return null;
    const last = nots.filter((n) => n.supervisor_id === s.id).sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : b.id - a.id))[0];
    return { id: s.id, name: s.name, phone: s.phone, whatsapp_number: s.whatsapp_number, is_active: s.is_active, confirmation_status: x.confirmation_status,
      notification_id: last ? last.id : null, wa_status: last ? last.status : null, wa_method: last ? last.method : null, sent_at: last ? last.sent_at : null, error_message: last ? last.error_message : null };
  }).filter(Boolean);
  out.reminders = T_('notification_settings').all().filter((r) => r.trip_id === t.id).sort((a, b) => b.hours_before - a.hours_before).map((r) => ({ id: r.id, hours_before: r.hours_before, enabled: r.enabled }));
  return out;
}
function assertCodeFree_(code, exceptId) {
  if (T_('trips').all().some((t) => t.trip_code === code && t.id !== exceptId)) fail_(409, 'القيمة دي موجودة قبل كده (مكررة)');
}
function setAssignments_(tripId, ids) {
  const sups = T_('supervisors').all(); const t = T_('trip_supervisors'); const have = t.all().filter((x) => x.trip_id === tripId).map((x) => x.supervisor_id);
  ids.forEach((sid) => { if (!sups.some((s) => s.id === sid)) fail_(409, 'البيانات مرتبطة بسجل تاني'); });
  ids.forEach((sid) => { if (have.indexOf(sid) < 0) { t.insert({ trip_id: tripId, supervisor_id: sid, confirmation_status: 'pending', created_at: nowIso_() }); have.push(sid); } });
}
function ensureDefaultReminders_(tripId) {
  const t = T_('notification_settings'); const have = t.all().filter((r) => r.trip_id === tripId).map((r) => r.hours_before);
  PRESET_REMINDERS.forEach((h) => { if (have.indexOf(h) < 0) t.insert({ trip_id: tripId, hours_before: h, enabled: DEFAULT_ON.indexOf(h) >= 0, created_at: nowIso_() }); });
}
function tripCreate_(c) {
  const d = validateTrip_(c.body); assertCodeFree_(d.trip_code, -1);
  const ids = d.supervisor_ids; delete d.supervisor_ids;
  if (ids) { const sups = T_('supervisors').all(); ids.forEach((sid) => { if (!sups.some((s) => s.id === sid)) fail_(409, 'البيانات مرتبطة بسجل تاني'); }); }
  d.created_at = nowIso_(); d.updated_at = d.created_at;
  const t = T_('trips').insert(d);
  ensureDefaultReminders_(t.id);
  if (ids && ids.length) setAssignments_(t.id, ids);
  return { status: 201, data: { id: t.id } };
}
function tripUpdate_(c) {
  const d = validateTrip_(c.body); const id = Number(c.params.id);
  if (!T_('trips').find(id)) fail_(404, 'الرحلة غير موجودة');
  assertCodeFree_(d.trip_code, id); delete d.supervisor_ids; d.updated_at = nowIso_();
  T_('trips').update(id, d);
  return { id: id };
}
function tripDelete_(c) {
  const id = Number(c.params.id);
  if (!T_('trips').removeWhere((t) => t.id === id)) fail_(404, 'الرحلة غير موجودة');
  T_('trip_supervisors').removeWhere((x) => x.trip_id === id);
  T_('notification_settings').removeWhere((x) => x.trip_id === id);
  T_('whatsapp_notifications').removeWhere((x) => x.trip_id === id);
  return { ok: true };
}
function tripAssign_(c) {
  const ids = (c.body || {}).supervisor_ids;
  if (!Array.isArray(ids) || !ids.length || ids.some((x) => !Number.isInteger(x))) fail_(400, 'اختار مشرف واحد على الأقل');
  const id = Number(c.params.tripId); if (!T_('trips').find(id)) fail_(404, 'الرحلة غير موجودة');
  setAssignments_(id, ids);
  return { status: 201, data: { ok: true } };
}
function tripUnassign_(c) {
  const tid = Number(c.params.tripId); const sid = Number(c.params.supervisorId);
  if (!T_('trip_supervisors').removeWhere((x) => x.trip_id === tid && x.supervisor_id === sid)) fail_(404, 'المشرف مش مرتبط بالرحلة دي');
  return { ok: true };
}
function tripSetConfirmation_(c) {
  const v = (c.body || {}).confirmation_status; if (['pending', 'confirmed', 'declined'].indexOf(v) < 0) fail_(400, 'حالة التأكيد غير صحيحة');
  const tid = Number(c.params.tripId); const sid = Number(c.params.supervisorId);
  const row = T_('trip_supervisors').all().find((x) => x.trip_id === tid && x.supervisor_id === sid);
  if (!row) fail_(404, 'المشرف مش مرتبط بالرحلة دي');
  T_('trip_supervisors').update(row.id, { confirmation_status: v });
  return { ok: true };
}
function reminderAdd_(c) {
  const h = Number((c.body || {}).hours_before);
  if (!isFinite(h)) fail_(400, 'اكتب عدد الساعات');
  if (h < 0.25) fail_(400, 'أقل وقت 15 دقيقة'); if (h > 240) fail_(400, 'أقصى وقت 240 ساعة (10 أيام)');
  const hours = Math.round(h * 100) / 100; const tid = Number(c.params.id);
  if (!T_('trips').find(tid)) fail_(404, 'الرحلة غير موجودة');
  const t = T_('notification_settings'); const ex = t.all().find((r) => r.trip_id === tid && r.hours_before === hours);
  if (ex) { t.update(ex.id, { enabled: true }); return { status: 201, data: { id: ex.id } }; }
  return { status: 201, data: { id: t.insert({ trip_id: tid, hours_before: hours, enabled: true, created_at: nowIso_() }).id } };
}
function reminderToggle_(c) {
  const v = (c.body || {}).enabled; if (typeof v !== 'boolean') fail_(400, 'القيمة غير صحيحة');
  const r = T_('notification_settings').find(c.params.rid);
  if (!r || r.trip_id !== Number(c.params.id)) fail_(404, 'التنبيه غير موجود');
  T_('notification_settings').update(r.id, { enabled: v });
  return { ok: true };
}
function reminderDelete_(c) {
  const r = T_('notification_settings').find(c.params.rid);
  if (!r || r.trip_id !== Number(c.params.id)) fail_(404, 'التنبيه غير موجود');
  T_('notification_settings').removeWhere((x) => x.id === r.id);
  const n = T_('whatsapp_notifications'); n.all().filter((x) => x.notification_setting_id === r.id).forEach((x) => n.update(x.id, { notification_setting_id: null }));
  return { ok: true };
}

/* ============================ لوحة التحكم / Dashboard ============================ */
function dashboard_(c) {
  const today = today_(); const tomorrow = cairoDate_(new Date(Date.now() + 86400000));
  const sups = T_('supervisors').all(); const trips = T_('trips').all(); const wa = T_('whatsapp_notifications').all();
  const notCancelled = (d) => trips.filter((t) => t.trip_date === d && t.status !== 'cancelled').length;
  const upcoming = trips.filter((t) => t.trip_date >= today && (t.status === 'scheduled' || t.status === 'confirmed')).sort(cmpTrip_);
  const waN = (f) => wa.filter(f).length;
  return {
    stats: {
      pending_users: c.user.role === 'admin' ? T_('users').all().filter((u) => u.status === 'pending').length : 0,
      supervisors: sups.length, active_supervisors: sups.filter((s) => s.is_active).length,
      today: notCancelled(today), tomorrow: notCancelled(tomorrow), upcoming: upcoming.length,
      sent: waN((n) => ['sent', 'delivered', 'read'].indexOf(n.status) >= 0), failed: waN((n) => n.status === 'failed'), pending: waN((n) => n.status === 'pending'),
    },
    upcoming_trips: attach_(upcoming.slice(0, 8).map((t) => Object.assign(tripBrief_(t), { trip_type: t.trip_type }))),
  };
}

// شاشة "اليوم" و"بكرة": رحلات اليوم (أو بكرة) ومعاها كل مشرف وحالة تأكيده وآخر رسالة اتبعتتله
function briefing_(c) {
  const tomorrow = c.query.day === 'tomorrow';
  const day = tomorrow ? cairoDate_(new Date(Date.now() + 86400000)) : today_();
  const trips = T_('trips').all().filter((t) => t.trip_date === day && t.status !== 'cancelled').sort(cmpTrip_);
  return { day: tomorrow ? 'tomorrow' : 'today', date: day, trips: trips.map((t) => tripGet_({ params: { id: t.id } })) };
}

/* ============================ واتساب / WhatsApp ============================ */
function waStatus_() {
  const cfg = waConfig_(); const ok = waConfigured_();
  return { configured: ok, templateName: cfg.templateName, language: cfg.templateLang, apiVersion: cfg.apiVersion, mode: ok ? 'cloud_api' : 'wa_me' };
}
function waSend_(c) {
  const b = c.body || {}; if (!Number.isInteger(b.trip_id) || !Number.isInteger(b.supervisor_id)) fail_(400, 'بيانات غير صحيحة');
  const r = createManual_(b.trip_id, b.supervisor_id, b.force_link === true);
  if (!r) fail_(404, 'الرحلة أو المشرف غير موجود');
  return { status: 201, data: r };
}
function waSendAll_(c) {
  const b = c.body || {}; if (!Number.isInteger(b.trip_id)) fail_(400, 'بيانات غير صحيحة');
  const sups = T_('supervisors').all();
  const active = T_('trip_supervisors').all().filter((x) => x.trip_id === b.trip_id).map((x) => sups.find((s) => s.id === x.supervisor_id)).filter((s) => s && s.is_active);
  if (!active.length) fail_(400, 'مفيش مشرفين نشطين على الرحلة دي');
  const out = active.map((s) => createManual_(b.trip_id, s.id, false));
  return { status: 201, data: { mode: waConfigured_() ? 'cloud_api' : 'wa_me', results: out } };
}
function waLink_(c) { const r = linkForNotification_(c.params.id); if (!r) fail_(404, 'الرسالة غير موجودة'); return r; }
function waResend_(c) {
  const n = T_('whatsapp_notifications').find(c.params.id); if (!n) fail_(404, 'الرسالة غير موجودة');
  if (waConfigured_()) {
    const x = loadTripSup_(n.trip_id, n.supervisor_id); if (!x.trip || !x.sup) fail_(404, 'الرسالة غير موجودة');
    const r = deliverViaCloud_(n.id, x.trip, x.sup); return { id: n.id, mode: 'cloud_api', ok: r.ok, error: r.error };
  }
  T_('whatsapp_notifications').update(n.id, { status: 'pending', method: 'wa_me', error_message: null });
  return linkForNotification_(n.id);
}
function waConfirm_(c) {
  const n = T_('whatsapp_notifications').find(c.params.id);
  if (!n || ['pending', 'failed'].indexOf(n.status) < 0) fail_(400, 'الرسالة دي اتسجلت قبل كده أو مش موجودة');
  T_('whatsapp_notifications').update(n.id, { status: 'sent', method: 'wa_me', sent_at: n.sent_at || nowIso_(), error_message: null });
  return { ok: true };
}
function waLogs_(c) {
  const qy = c.query; const q = str_(qy.q).toLowerCase();
  const sups = T_('supervisors').all(); const trips = T_('trips').all(); const sets = T_('notification_settings').all();
  const rows = [];
  T_('whatsapp_notifications').all().forEach((n) => {
    const s = sups.find((x) => x.id === n.supervisor_id); const t = trips.find((x) => x.id === n.trip_id); if (!s || !t) return;
    const day = cairoDate_(new Date(n.created_at));
    if (q && [s.name, n.phone, t.trip_name].every((v) => str_(v).toLowerCase().indexOf(q) < 0)) return;
    if (['pending', 'sent', 'delivered', 'read', 'failed'].indexOf(qy.status) >= 0 && n.status !== qy.status) return;
    if (/^\d{4}-\d{2}-\d{2}$/.test(str_(qy.from)) && day < qy.from) return;
    if (/^\d{4}-\d{2}-\d{2}$/.test(str_(qy.to)) && day > qy.to) return;
    if (/^\d+$/.test(str_(qy.trip_id)) && n.trip_id !== Number(qy.trip_id)) return;
    const ns = sets.find((x) => x.id === n.notification_setting_id);
    rows.push({ id: n.id, trip_id: n.trip_id, supervisor_id: n.supervisor_id, method: n.method, phone: n.phone, status: n.status, message_id: n.message_id, error_message: n.error_message, created_at: n.created_at, sent_at: n.sent_at, scheduled_for: n.scheduled_for,
      supervisor_name: s.name, trip_name: t.trip_name, trip_date: t.trip_date, trip_time: t.trip_time, hours_before: ns ? ns.hours_before : null });
  });
  rows.sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : b.id - a.id));
  return rows.slice(0, 500);
}
function waGetSettings_() { return Object.assign({}, settingsGetAll_(), { variables: VARS }); }
function waPutSettings_(c) {
  const b = c.body || {};
  if (b.message_template !== undefined) {
    const tpl = str_(b.message_template).trim();
    if (tpl.length < 10) fail_(400, 'نص الرسالة قصير'); if (tpl.length > 1500) fail_(400, 'نص الرسالة طويل');
    const bad = []; tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => { if (VARS.indexOf(k) < 0 && bad.indexOf(k) < 0) bad.push(k); return m; });
    if (bad.length) fail_(400, 'متغير غير معروف: ' + bad.join(', '));
    settingsSet_('message_template', tpl);
  }
  if (b.auto_send !== undefined) { if (typeof b.auto_send !== 'boolean') fail_(400, 'القيمة غير صحيحة'); settingsSet_('auto_send', b.auto_send); }
  return settingsGetAll_();
}
function waPreview_(c) {
  const tpl = typeof (c.body || {}).message_template === 'string' ? c.body.message_template : settingsGetAll_().message_template;
  return { text: renderTemplate_(tpl, { trip_name: 'رحلة عمرة', trip_code: 'UMR-101', trip_date: '2026-12-15', trip_time: '08:00', meeting_point: 'مسجد القائد إبراهيم', destination: 'مكة المكرمة' }, { name: 'أحمد محمد' }) };
}

/* ============================ الراوتر / Router ============================ */
const ROUTES = [];
function route_(method, pattern, auth, fn) {
  const names = []; const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (m, n) => { names.push(n); return '(\\d{1,9})'; }) + '$');
  ROUTES.push({ method: method, re: re, names: names, auth: auth, fn: fn });
}
route_('POST', '/auth/login', 'public', login_);
route_('POST', '/auth/signup', 'public', signup_);
route_('POST', '/auth/register', 'admin', register_);
route_('GET', '/auth/me', 'user', (c) => publicUser_(c.user));
route_('POST', '/auth/change-password', 'user', changePassword_);
route_('GET', '/dashboard', 'user', dashboard_);
route_('GET', '/supervisors', 'user', supervisorsList_);
route_('GET', '/supervisors/:id', 'user', supervisorGet_);
route_('POST', '/supervisors', 'user', supervisorCreate_);
route_('PUT', '/supervisors/:id', 'user', supervisorUpdate_);
route_('DELETE', '/supervisors/:id', 'admin', supervisorDelete_);
route_('GET', '/trips', 'user', tripsList_);
route_('GET', '/trips/:id', 'user', tripGet_);
route_('POST', '/trips', 'user', tripCreate_);
route_('PUT', '/trips/:id', 'user', tripUpdate_);
route_('DELETE', '/trips/:id', 'admin', tripDelete_);
route_('POST', '/trips/:tripId/supervisors', 'user', tripAssign_);
route_('DELETE', '/trips/:tripId/supervisors/:supervisorId', 'user', tripUnassign_);
route_('PATCH', '/trips/:tripId/supervisors/:supervisorId', 'user', tripSetConfirmation_);
route_('POST', '/trips/:id/reminders', 'user', reminderAdd_);
route_('PATCH', '/trips/:id/reminders/:rid', 'user', reminderToggle_);
route_('DELETE', '/trips/:id/reminders/:rid', 'user', reminderDelete_);
route_('GET', '/users', 'admin', usersList_);
route_('POST', '/users/:id/approve', 'admin', (c) => userSetStatus_(c, 'active'));
route_('POST', '/users/:id/reject', 'admin', (c) => userSetStatus_(c, 'rejected'));
route_('PATCH', '/users/:id/role', 'admin', userSetRole_);
route_('PATCH', '/users/:id/can-send', 'admin', userSetCanSend_);
route_('DELETE', '/users/:id', 'admin', userDelete_);
route_('GET', '/briefing', 'user', briefing_);
route_('GET', '/whatsapp/status', 'user', waStatus_);
route_('GET', '/whatsapp/logs', 'user', waLogs_);
route_('GET', '/whatsapp/settings', 'user', waGetSettings_);
route_('PUT', '/whatsapp/settings', 'admin', waPutSettings_);
route_('POST', '/whatsapp/preview', 'user', waPreview_);
route_('POST', '/whatsapp/send', 'send', waSend_);
route_('POST', '/whatsapp/send-all', 'send', waSendAll_);
route_('GET', '/whatsapp/link/:id', 'send', waLink_);
route_('POST', '/whatsapp/resend/:id', 'send', waResend_);
route_('POST', '/whatsapp/confirm/:id', 'send', waConfirm_);

function handle_(req) {
  const method = str_(req.method || 'GET').toUpperCase();
  const full = str_(req.path); const qi = full.indexOf('?');
  const path = qi < 0 ? full : full.slice(0, qi);
  let query = {}; try { query = parseQuery_(qi < 0 ? '' : full.slice(qi + 1)); } catch (e) { fail_(400, 'رابط غير صحيح'); }
  let r = null; let params = {};
  for (const x of ROUTES) {
    if (x.method !== method) continue;
    const m = x.re.exec(path); if (!m) continue;
    r = x; x.names.forEach((n, i) => { params[n] = m[i + 1]; }); break;
  }
  if (!r) fail_(404, 'غير موجود');
  const lock = method === 'GET' ? null : LockService.getScriptLock();
  if (lock) lock.waitLock(25000);
  try {
    const ctx = { params: params, query: query, body: req.body };
    if (r.auth !== 'public') {
      ctx.user = authUser_(req.token);
      if (r.auth === 'admin' && ctx.user.role !== 'admin') fail_(403, 'الصلاحية للمدير فقط');
      if (r.auth === 'send' && !(ctx.user.role === 'admin' || ctx.user.can_send)) fail_(403, 'مفيش عندك صلاحية إرسال الرسائل. كلم المدير.');
    }
    const out = r.fn(ctx);
    if (out && out.status && out.data !== undefined && Object.keys(out).length === 2) return { ok: true, status: out.status, data: out.data };
    return { ok: true, status: 200, data: out };
  } finally {
    if (lock) lock.releaseLock();
  }
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doPost(e) {
  let out;
  try {
    const req = JSON.parse((e.postData && e.postData.contents) || '{}');
    if (req && req.object === 'whatsapp_business_account') { handleWebhook_(req); out = { ok: true, status: 200, data: {} }; }
    else out = handle_(req);
  } catch (err) {
    if (err && err.http) out = { ok: false, status: err.http.status, error: err.http.msg, code: err.http.code };
    else { console.error(err && err.stack ? err.stack : err); out = { ok: false, status: 500, error: 'حصل خطأ في السيرفر' }; }
  }
  return json_(out);
}
function doGet(e) {
  const p = (e && e.parameter) || {};
  const vt = prop_('WHATSAPP_WEBHOOK_VERIFY_TOKEN');
  if (p['hub.mode'] === 'subscribe' && vt && p['hub.verify_token'] === vt) return ContentService.createTextOutput(String(p['hub.challenge']));
  return json_({ ok: true, message: 'Hemsa API is running' });
}

// تجريبي: Meta ممكن ما تقبلش تحويل (redirect) بتاع Apps Script، فتحديثات "وصلت/اتقرأت" مش مضمونة
function handleWebhook_(req) {
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const t = T_('whatsapp_notifications');
    (req.entry || []).forEach((en) => (en.changes || []).forEach((ch) => ((ch.value && ch.value.statuses) || []).forEach((st) => {
      if (!st.id) return;
      const n = t.all().find((x) => x.message_id === st.id); if (!n) return;
      if (st.status === 'delivered' && ['sent', 'pending'].indexOf(n.status) >= 0) t.update(n.id, { status: 'delivered', delivered_at: nowIso_() });
      else if (st.status === 'read' && ['sent', 'delivered', 'pending'].indexOf(n.status) >= 0) t.update(n.id, { status: 'read', read_at: nowIso_(), delivered_at: n.delivered_at || nowIso_() });
      else if (st.status === 'failed') t.update(n.id, { status: 'failed', error_message: String((st.errors && st.errors[0] && st.errors[0].title) || 'failed').slice(0, 300) });
    })));
  } finally { lock.releaseLock(); }
}

/* ============================ المجدول / Scheduler (بيشتغل بترايجر) ============================ */
// بيفحص التنبيهات اللي معادها جه. كل (رحلة، مشرف، تنبيه) بيتسجل مرة واحدة بس فمفيش تكرار.
function runScheduler() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { created: 0, skipped: true };
  let created = 0;
  try {
    const now = new Date(); const today = cairoDate_(now);
    const auto = settingsGetAll_().auto_send;
    const trips = T_('trips').all().filter((t) => (t.status === 'scheduled' || t.status === 'confirmed'));
    const lo = cairoDate_(new Date(now.getTime() - 86400000)); const hi = cairoDate_(new Date(now.getTime() + 11 * 86400000));
    const near = trips.filter((t) => t.trip_date >= lo && t.trip_date <= hi);
    if (!near.length) return { created: 0 };
    const settings = T_('notification_settings').all().filter((s) => s.enabled);
    const best = {};
    settings.forEach((s) => {
      const t = near.find((x) => x.id === s.trip_id); if (!t) return;
      const tripAt = tripDateTime_(t.trip_date, t.trip_time);
      const sendAt = new Date(tripAt.getTime() - s.hours_before * 3600 * 1000);
      if (now < sendAt || now >= tripAt) return;
      if (!best[t.id] || s.hours_before < best[t.id].s.hours_before) best[t.id] = { s: s, t: t, sendAt: sendAt };
    });
    const sups = T_('supervisors').all(); const links = T_('trip_supervisors').all(); const nt = T_('whatsapp_notifications');
    let existing = nt.all();
    Object.keys(best).forEach((tid) => {
      const b = best[tid];
      links.filter((l) => l.trip_id === b.t.id).map((l) => sups.find((s) => s.id === l.supervisor_id)).filter((s) => s && s.is_active).forEach((s) => {
        if (existing.some((n) => n.trip_id === b.t.id && n.supervisor_id === s.id && n.notification_setting_id === b.s.id)) return;
        const row = nt.insert({ trip_id: b.t.id, supervisor_id: s.id, notification_setting_id: b.s.id, method: 'wa_me', phone: s.whatsapp_number || s.phone, status: 'pending', scheduled_for: b.sendAt.toISOString(), created_at: nowIso_() });
        existing.push(row); created++;
        if (waConfigured_() && auto) deliverViaCloud_(row.id, b.t, s);
      });
    });
  } finally { lock.releaseLock(); }
  return { created: created };
}

/* ============================ التجهيز الأول / One-time setup ============================ */
// شغّل setup() مرة واحدة من المحرر (التفاصيل في README.md)
function setup() {
  const props = PropertiesService.getScriptProperties();
  const active = SpreadsheetApp.getActive();
  if (!active) throw new Error('افتح Apps Script من جوه الشيت (Extensions > Apps Script).');
  props.setProperty('SHEET_ID', active.getId());
  _ss = null;
  Object.keys(SCHEMA).forEach((name) => {
    const cols = Object.keys(SCHEMA[name]);
    let sh = active.getSheetByName(name) || active.insertSheet(name);
    sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@'); // نص عادي: يمنع تحويل التواريخ والأرقام
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
  });
  const first = active.getSheetByName('Sheet1') || active.getSheetByName('ورقة1');
  if (first && active.getSheets().length > 1 && first.getLastRow() === 0) active.deleteSheet(first);
  if (prop_('JWT_SECRET').length < 24) props.setProperty('JWT_SECRET', Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid());
  Object.keys(_sheets).forEach((k) => delete _sheets[k]);

  let msg = 'تم تجهيز الشيتات.';
  const users = T_('users');
  const email = prop_('ADMIN_EMAIL').trim().toLowerCase(); const pass = prop_('ADMIN_PASSWORD');
  if (!users.all().length) {
    if (email && pass.length >= 8) {
      users.insert({ name: prop_('ADMIN_NAME') || 'مدير النظام', email: email, password_hash: hashPassword_(pass), role: 'admin', status: 'active', can_send: true, created_at: nowIso_(), approved_at: nowIso_() });
      props.deleteProperty('ADMIN_PASSWORD'); // ما نسيبش الباسورد متخزن
      msg += ' تم إنشاء حساب المدير: ' + email;
    } else msg += ' تنبيه: ما اتعملش حساب مدير (ضيف ADMIN_EMAIL و ADMIN_PASSWORD 8 حروف على الأقل في Script properties وشغّل setup تاني).';
  }
  installTrigger();
  console.log(msg);
  return msg;
}
function installTrigger() {
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'runScheduler').forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('runScheduler').timeBased().everyMinutes(SCHEDULER_EVERY_MINUTES).create();
}

// اختياري: بيانات تجريبية عشان تشوف شكل النظام (مش بتشتغل لو فيه مشرفين أو رحلات)
function seedDemo() {
  if (T_('supervisors').all().length || T_('trips').all().length) return 'فيه بيانات بالفعل، تم الإلغاء.';
  const day = (n) => cairoDate_(new Date(Date.now() + n * 86400000));
  const sups = [['أحمد محمد', '+201012345671', 'القاهرة', 'مدينة نصر', 'مشرف رحلات'], ['محمد علي', '+201012345672', 'الجيزة', 'الدقي', 'مشرف أول'], ['محمود حسن', '+201012345673', 'الإسكندرية', 'سموحة', 'مشرف رحلات']]
    .map((s) => T_('supervisors').insert({ name: s[0], phone: s[1], whatsapp_number: s[1], governorate: s[2], area: s[3], job_title: s[4], is_active: true, created_at: nowIso_(), updated_at: nowIso_() }));
  [['رحلة عمرة', 'UMR-101', day(1), '08:00', 'مسجد القائد إبراهيم', 'مكة المكرمة', 'عمرة', 2, [0, 1]], ['رحلة الإسكندرية', 'ALX-102', day(3), '14:30', 'ميدان التحرير', 'الإسكندرية', 'رحلة يوم واحد', 1, [2]]].forEach((t) => {
    const r = T_('trips').insert({ trip_name: t[0], trip_code: t[1], trip_date: t[2], trip_time: t[3], meeting_point: t[4], destination: t[5], trip_type: t[6], required_supervisors: t[7], status: 'scheduled', created_at: nowIso_(), updated_at: nowIso_() });
    ensureDefaultReminders_(r.id); setAssignments_(r.id, t[8].map((i) => sups[i].id));
  });
  return 'تمت إضافة بيانات تجريبية.';
}
