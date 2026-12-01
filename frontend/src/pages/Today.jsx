import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, MapPin, Check } from 'lucide-react';
import { api } from '../services/api';
import { useAsync } from '../hooks/useAsync';
import { Avatar, Badge, Spinner, ErrorBox, Empty, PageHeader } from '../components/ui';
import { SendButton, useWhatsApp } from '../components/WhatsApp';
import { useCanSend } from '../components/UserContext';
import { fmtDate, fmtDay, fmtTime, WA_STATUS, CONFIRM } from '../utils/format';

const isDone = (s) => ['sent', 'delivered', 'read'].includes(s.wa_status);

function SupRow({ trip, s, reload, mode }) {
  const wa = useWhatsApp(); const canSend = useCanSend();
  const [err, setErr] = useState('');
  const setConf = async (v) => { setErr(''); try { await api.setConfirmation(trip.id, s.id, v); reload(); } catch (e) { setErr(e.message); } };
  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-3">
      <Avatar name={s.name} />
      <div className="min-w-[120px] flex-1"><p className="text-sm font-bold text-brand-900">{s.name}</p><p className="text-xs text-slate-400" dir="ltr" style={{ textAlign: 'start' }}>{s.whatsapp_number || s.phone}</p></div>
      <select value={s.confirmation_status} onChange={(e) => setConf(e.target.value)} className={`rounded-full border px-2 py-1 text-xs font-semibold ${CONFIRM[s.confirmation_status].cls}`}>
        {Object.keys(CONFIRM).map((k) => <option key={k} value={k}>{CONFIRM[k].label}</option>)}
      </select>
      <div className="min-w-[96px]">{s.wa_status ? <Badge map={WA_STATUS} value={s.wa_status} /> : <span className="text-xs text-slate-400">لم تُرسل</span>}</div>
      {canSend && (mode === 'tomorrow' || !isDone(s)) && s.is_active && (
        <div className="flex items-center gap-1">
          {s.wa_status === 'pending' && s.wa_method === 'wa_me' && <button className="btn-ghost btn-sm !text-emerald-700" onClick={() => wa.confirmSent({ id: s.notification_id }, reload)}><Check size={14} /> اتبعتت</button>}
          <SendButton label={s.wa_status === 'pending' ? 'افتح واتساب' : isDone(s) ? 'إعادة إرسال' : 'إرسال'} onClick={() => (s.wa_status === 'pending' && s.wa_method === 'wa_me' ? wa.openExisting({ id: s.notification_id, name: s.name }, reload) : wa.sendOne(trip.id, s, reload))} />
        </div>)}
      {!s.is_active && <span className="text-xs text-red-500">المشرف غير نشط</span>}
      {err && <p className="w-full text-xs text-red-600">{err}</p>}
    </div>
  );
}

function TripCard({ t, reload, mode }) {
  const done = t.supervisors.filter(isDone).length; const conf = t.supervisors.filter((s) => s.confirmation_status === 'confirmed').length;
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
        <div>
          <Link to={`/trips/${t.id}`} className="font-bold text-brand-900 hover:underline">{t.trip_name}</Link>
          <p className="mt-0.5 flex flex-wrap gap-3 text-xs text-slate-500"><span className="inline-flex items-center gap-1"><Clock size={12} />{fmtTime(t.trip_time)}</span><span className="inline-flex items-center gap-1"><MapPin size={12} />{t.meeting_point}</span></p>
        </div>
        <p className="text-xs font-semibold text-slate-500">{mode === 'tomorrow' ? `اتبعت لـ ${done} من ${t.supervisors.length}` : `أكّد ${conf} من ${t.supervisors.length}`}</p>
      </div>
      {!t.supervisors.length ? <p className="p-4 text-sm text-amber-700">مفيش مشرفين معينين على الرحلة دي</p>
        : <div className="divide-y divide-slate-100">{t.supervisors.map((s) => <SupRow key={s.id} trip={t} s={s} reload={reload} mode={mode} />)}</div>}
    </div>
  );
}

export default function Today() {
  const [day, setDay] = useState('today');
  const { data, error, loading, reload } = useAsync(() => api.briefing(day), [day]);
  const total = data ? data.trips.reduce((n, t) => n + t.supervisors.length, 0) : 0;
  const left = data ? data.trips.reduce((n, t) => n + t.supervisors.filter((s) => s.is_active && !isDone(s)).length, 0) : 0;
  const tab = (k, label) => <button onClick={() => setDay(k)} className={`rounded-xl px-4 py-2 text-sm font-bold ${day === k ? 'bg-brand-900 text-white' : 'bg-white text-slate-600 border border-slate-200'}`}>{label}</button>;
  return (
    <>
      <PageHeader title="النهارده وبكرة" subtitle={day === 'today' ? 'رحلات النهارده وحالة تأكيد كل مشرف' : 'مين لازم تبعتله النهارده قبل رحلات بكرة'} />
      <div className="mb-4 flex gap-2">{tab('today', 'النهارده')}{tab('tomorrow', 'بكرة (مين أبعتله)')}</div>
      {data && <p className="mb-3 text-sm text-slate-500">{fmtDay(data.date)} · {fmtDate(data.date)}{day === 'tomorrow' && total > 0 && <span className="ms-3 font-bold text-brand-900">{left ? `فاضل ${left} رسالة` : 'كل الرسايل اتبعتت ✅'}</span>}</p>}
      {loading ? <Spinner /> : error ? <ErrorBox msg={error} /> : !data.trips.length ? <Empty text={day === 'today' ? 'مفيش رحلات النهارده' : 'مفيش رحلات بكرة'} /> : (
        <div className="space-y-4">{data.trips.map((t) => <TripCard key={t.id} t={t} reload={reload} mode={day} />)}</div>)}
    </>
  );
}
