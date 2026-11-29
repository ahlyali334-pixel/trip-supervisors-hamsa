import { Link } from 'react-router-dom';
import { MapPin, ChevronLeft } from 'lucide-react';
import { Avatar, Badge, Empty } from './ui';
import { fmtDate, fmtDay, fmtTime, relativeDay, TRIP_STATUS, initials } from '../utils/format';

export function WaSummary({ wa, hasSupervisors }) {
  if (!hasSupervisors) return <span className="text-xs text-slate-400">مفيش مشرفين</span>;
  if (!wa || (!wa.sent && !wa.pending && !wa.failed)) return <span className="text-xs text-slate-400">لسه</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {wa.failed > 0 && <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">فشل {wa.failed}</span>}
      {wa.pending > 0 && <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">جاهزة {wa.pending}</span>}
      {wa.sent > 0 && <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">أُرسلت {wa.sent}</span>}
    </div>
  );
}

export default function TripsTable({ trips }) {
  if (!trips.length) return <Empty text="مفيش رحلات" />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px]">
        <thead className="bg-slate-50"><tr>
          {['اسم الرحلة', 'التاريخ', 'الوقت', 'نقطة التجمع', 'المشرفون', 'حالة الرحلة', 'حالة WhatsApp', ''].map((h) => <th key={h} className="th">{h}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-slate-100">
          {trips.map((t) => (
            <tr key={t.id} className="hover:bg-slate-50/70">
              <td className="td"><p className="font-bold text-brand-900">{t.trip_name}</p><p className="text-xs text-slate-400" dir="ltr" style={{ textAlign: 'start' }}>{t.trip_code}</p></td>
              <td className="td whitespace-nowrap"><p>{fmtDate(t.trip_date)}</p><p className="text-xs text-slate-400">{fmtDay(t.trip_date)}{relativeDay(t.trip_date) && ` · ${relativeDay(t.trip_date)}`}</p></td>
              <td className="td whitespace-nowrap font-semibold">{fmtTime(t.trip_time)}</td>
              <td className="td"><span className="inline-flex items-center gap-1 text-slate-600"><MapPin size={13} className="text-slate-400" />{t.meeting_point}</span></td>
              <td className="td">
                {t.supervisors.length ? (
                  <div className="flex items-center gap-1">
                    {t.supervisors.slice(0, 3).map((s) => <span key={s.id} title={`${s.name} ${s.phone}`}><Avatar name={s.name} /></span>)}
                    {t.supervisors.length > 3 && <span className="text-xs text-slate-400">+{t.supervisors.length - 3}</span>}
                  </div>
                ) : <span className="text-xs text-slate-400">مفيش مشرفين</span>}
              </td>
              <td className="td"><Badge map={TRIP_STATUS} value={t.status} /></td>
              <td className="td"><WaSummary wa={t.whatsapp} hasSupervisors={t.supervisors.length > 0} /></td>
              <td className="td"><Link to={`/trips/${t.id}`} className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline">تفاصيل <ChevronLeft size={14} /></Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export { initials };
