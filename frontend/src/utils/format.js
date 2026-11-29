const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const parse = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };

export const fmtDate = (s) => { const d = parse(s); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
export const fmtDay = (s) => DAYS[parse(s).getDay()];
export const fmtTime = (t) => { let [h, m] = String(t).split(':').map(Number); const x = h >= 12 ? 'م' : 'ص'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${x}`; };
export const fmtDateTime = (iso) => {
  if (!iso) return '-';
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} - ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
export function relativeDay(s) {
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const diff = Math.round((parse(s) - t) / 86400000);
  if (diff === 0) return 'اليوم';
  if (diff === 1) return 'غدًا';
  if (diff === 2) return 'بعد يومين';
  if (diff > 2 && diff <= 10) return `بعد ${diff} أيام`;
  if (diff > 10) return `بعد ${diff} يوم`;
  if (diff === -1) return 'أمس';
  return '';
}
export const todayLong = () => { const d = new Date(); return `${DAYS[d.getDay()]}، ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
export const hoursLabel = (h) => {
  if (h === 2) return 'ساعتين قبل الرحلة';
  if (h < 1) return `${Math.round(h * 60)} دقيقة قبل الرحلة`;
  if (h >= 3 && h <= 10) return `${h} ساعات قبل الرحلة`;
  return `${h} ساعة قبل الرحلة`;
};
export const TRIP_STATUS = {
  scheduled: { label: 'مجدولة', cls: 'bg-blue-50 text-blue-700 border-blue-200', dot: 'bg-blue-500' },
  confirmed: { label: 'مؤكدة', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  completed: { label: 'منتهية', cls: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-400' },
  cancelled: { label: 'ملغية', cls: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500' },
};
export const WA_STATUS = {
  pending: { label: 'جاهزة للإرسال', cls: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  sent: { label: 'تم الإرسال', cls: 'bg-blue-50 text-blue-700 border-blue-200', dot: 'bg-blue-500' },
  delivered: { label: 'وصلت', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  read: { label: 'اتقرأت', cls: 'bg-teal-50 text-teal-700 border-teal-200', dot: 'bg-teal-500' },
  failed: { label: 'فشلت', cls: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500' },
};
export const CONFIRM = {
  pending: { label: 'لم يؤكد', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  confirmed: { label: 'أكّد', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  declined: { label: 'اعتذر', cls: 'bg-red-50 text-red-700 border-red-200' },
};
export const initials = (name) => String(name || '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('');
