import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Calendar, Clock, MapPin, Bus, Users, UserPlus, Trash2, Send, Pencil, CheckCircle2, Plus, Check } from 'lucide-react';
import { api } from '../services/api';
import { useAsync } from '../hooks/useAsync';
import { Avatar, Badge, Spinner, ErrorBox, Modal, Empty } from '../components/ui';
import { SendButton, useWhatsApp } from '../components/WhatsApp';
import { TripForm } from './Trips';
import { useIsAdmin, useCanSend } from '../components/UserContext';
import { fmtDate, fmtDay, fmtTime, relativeDay, TRIP_STATUS, WA_STATUS, CONFIRM, hoursLabel } from '../utils/format';

function AssignModal({ trip, onClose, onDone }) {
  const { data } = useAsync(() => api.supervisors({ active: 'true' }), []);
  const [sel, setSel] = useState([]); const [err, setErr] = useState('');
  const assigned = new Set(trip.supervisors.map((s) => s.id));
  const free = (data || []).filter((s) => !assigned.has(s.id));
  const toggle = (id) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  const save = async () => { try { await api.assign(trip.id, sel); onDone(); } catch (e) { setErr(e.message); } };
  return (
    <Modal title="تعيين مشرفين للرحلة" onClose={onClose}>
      {!data ? <Spinner /> : !free.length ? <Empty text="كل المشرفين النشطين معينين على الرحلة دي" /> : (
        <div className="space-y-2">
          {free.map((s) => (
            <label key={s.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
              <input type="checkbox" className="h-4 w-4" checked={sel.includes(s.id)} onChange={() => toggle(s.id)} />
              <Avatar name={s.name} /><div className="flex-1"><p className="text-sm font-bold">{s.name}</p><p className="text-xs text-slate-400" dir="ltr" style={{ textAlign: 'start' }}>{s.phone}</p></div>
              <span className="text-xs text-slate-400">{s.governorate}</span>
            </label>))}
          <ErrorBox msg={err} />
          <button className="btn-primary w-full" disabled={!sel.length} onClick={save}>تعيين ({sel.length})</button>
        </div>)}
    </Modal>
  );
}

export default function TripDetails() {
  const { id } = useParams(); const nav = useNavigate();
  const { data: t, error, loading, reload } = useAsync(() => api.trip(id), [id]);
  const wa = useWhatsApp(); const isAdmin = useIsAdmin(); const canSend = useCanSend();
  const [assign, setAssign] = useState(false); const [edit, setEdit] = useState(false); const [msg, setMsg] = useState('');
  const [custom, setCustom] = useState('');
  if (loading) return <Spinner />;
  if (error) return <ErrorBox msg={error} />;
  const act = async (fn) => { setMsg(''); try { await fn(); reload(); } catch (e) { setMsg(e.message); } };
  const sendAll = async () => {
    const active = t.supervisors.filter((s) => s.is_active);
    if (!active.length) return setMsg('مفيش مشرفين نشطين');
    if (wa.status?.configured) { try { const r = await api.waSendAll(t.id); const bad = r.results.filter((x) => !x.ok).length; wa.setToast({ ok: !bad, text: bad ? `فشل ${bad} من ${r.results.length}` : `تم إرسال ${r.results.length} رسالة` }); reload(); } catch (e) { setMsg(e.message); } return; }
    wa.sendOne(t.id, active[0], reload);
    if (active.length > 1) wa.setToast({ ok: true, text: `ابعت لكل مشرف لوحده بالزرار اللي جنبه (${active.length} مشرفين)` });
  };
  const del = async () => { if (window.confirm('حذف الرحلة نهائيًا؟')) { await api.deleteTrip(t.id); nav('/trips'); } };
  const Info = ({ icon: Icon, label, value }) => (<div><p className="mb-1 flex items-center gap-1 text-xs text-slate-400"><Icon size={13} />{label}</p><p className="text-sm font-bold text-brand-900">{value || '-'}</p></div>);

  return (
    <>
      <Link to="/trips" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-700"><ArrowRight size={14} /> رجوع للرحلات</Link>
      <div className="card mb-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-brand-950 p-5 text-white">
          <div>
            <div className="flex flex-wrap items-center gap-2"><h1 className="text-xl font-bold">{t.trip_name}</h1><span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs" dir="ltr">{t.trip_code}</span><Badge map={TRIP_STATUS} value={t.status} /></div>
            <p className="mt-2 flex flex-wrap gap-4 text-sm text-slate-200"><span className="inline-flex items-center gap-1"><Calendar size={14} className="text-gold-400" />{fmtDate(t.trip_date)} · {fmtDay(t.trip_date)}{relativeDay(t.trip_date) && ` · ${relativeDay(t.trip_date)}`}</span><span className="inline-flex items-center gap-1"><Clock size={14} className="text-gold-400" />{fmtTime(t.trip_time)}</span></p>
          </div>
          {<div className="flex gap-2">
            {canSend && <button className="btn-gold btn-sm" onClick={sendAll}><Send size={14} /> {wa.status?.configured ? 'إرسال للكل' : 'إرسال للمشرفين'}</button>}
            <button className="btn-ghost btn-sm !bg-white/10 !text-white !border-white/20" onClick={() => setEdit(true)}><Pencil size={14} /> تعديل</button>
            {isAdmin && <button className="btn-ghost btn-sm !bg-white/10 !text-white !border-white/20" onClick={del}><Trash2 size={14} /></button>}
          </div>}
        </div>
        <div className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <Info icon={MapPin} label="نقطة التجمع" value={t.meeting_point} /><Info icon={Bus} label="الوجهة" value={t.destination} />
          <Info icon={Bus} label="نوع الرحلة" value={t.trip_type} /><Info icon={Users} label="المشرفون" value={`${t.supervisors.length} من ${t.required_supervisors}`} />
          {t.notes && <div className="sm:col-span-2 lg:col-span-4"><p className="mb-1 text-xs text-slate-400">ملاحظات</p><p className="rounded-xl bg-slate-50 p-3 text-sm">{t.notes}</p></div>}
        </div>
      </div>
      <div className="mb-3"><ErrorBox msg={msg} /></div>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between p-4"><div><h2 className="font-bold text-brand-900">المشرفون</h2><p className="text-xs text-slate-500">اربط المشرفين بالرحلة وابعتلهم تذكير</p></div>{<button className="btn-primary btn-sm" onClick={() => setAssign(true)}><UserPlus size={14} /> تعيين مشرفين</button>}</div>
          {!t.supervisors.length ? <Empty icon={Users} text="لسه مفيش مشرفين على الرحلة" /> : (
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {t.supervisors.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center gap-3 p-4">
                  <Avatar name={s.name} />
                  <div className="min-w-[140px] flex-1"><p className="text-sm font-bold text-brand-900">{s.name}{!s.is_active && <span className="ms-2 text-xs font-normal text-red-500">غير نشط</span>}</p><p className="font-mono text-xs text-slate-400" dir="ltr" style={{ textAlign: 'start' }}>{s.whatsapp_number}</p></div>
                  <select value={s.confirmation_status} onChange={(e) => act(() => api.setConfirmation(t.id, s.id, e.target.value))} className={`rounded-full border px-2 py-1 text-xs font-semibold ${CONFIRM[s.confirmation_status].cls}`}>
                    {Object.entries(CONFIRM).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                  <div className="min-w-[96px]">{s.wa_status ? <Badge map={WA_STATUS} value={s.wa_status} /> : <span className="text-xs text-slate-400">لم تُرسل</span>}</div>
                  {<div className="flex items-center gap-1">
                    {canSend && s.wa_status === 'pending' && s.wa_method === 'wa_me' && (
                      <button className="btn-ghost btn-sm !text-emerald-700" title="سجّل إنها اتبعتت" onClick={() => wa.confirmSent({ id: s.notification_id }, reload)}><Check size={14} /> اتبعتت</button>)}
                    {canSend && <SendButton label={s.wa_status === 'pending' ? 'افتح واتساب' : s.wa_status ? 'إعادة إرسال' : 'إرسال'} disabled={!s.is_active} onClick={() => (s.wa_status === 'pending' && s.wa_method === 'wa_me' ? wa.openExisting({ id: s.notification_id, name: s.name }, reload) : wa.sendOne(t.id, s, reload))} />}
                    <button className="rounded-lg p-1.5 text-red-500 hover:bg-red-50" aria-label="إزالة" onClick={() => window.confirm(`إزالة ${s.name} من الرحلة؟`) && act(() => api.unassign(t.id, s.id))}><Trash2 size={15} /></button>
                  </div>}
                  {s.error_message && <p className="w-full text-xs text-red-600">{s.error_message}</p>}
                </div>))}
            </div>)}
        </div>
        <div className="card h-fit overflow-hidden">
          <div className="p-4"><h2 className="font-bold text-brand-900">أوقات التنبيه</h2><p className="text-xs text-slate-500">النظام يجهز الرسالة لكل مشرف في الأوقات المفعّلة</p></div>
          <div className="space-y-2 px-4 pb-4">
            {t.reminders.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
                <div><p className="text-sm font-semibold">{hoursLabel(r.hours_before)}</p></div>
                <div className="flex items-center gap-2">
                  {![48, 24, 12, 6, 2].includes(r.hours_before) && <button className="text-slate-300 hover:text-red-500" onClick={() => act(() => api.deleteReminder(t.id, r.id))} aria-label="حذف"><Trash2 size={14} /></button>}
                  <button role="switch" aria-checked={r.enabled} onClick={() => act(() => api.toggleReminder(t.id, r.id, !r.enabled))} className={`relative h-6 w-11 rounded-full transition ${r.enabled ? 'bg-brand-700' : 'bg-slate-300'}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${r.enabled ? 'end-0.5' : 'start-0.5'}`} /></button>
                </div>
              </div>))}
            {<form className="flex gap-2 pt-1" onSubmit={(e) => { e.preventDefault(); if (custom) act(async () => { await api.addReminder(t.id, Number(custom)); setCustom(''); }); }}>
              <input className="input" type="number" step="0.25" min="0.25" placeholder="وقت مخصص (ساعات)" value={custom} onChange={(e) => setCustom(e.target.value)} />
              <button className="btn-ghost btn-sm"><Plus size={14} /></button>
            </form>}
          </div>
        </div>
      </div>
      {assign && <AssignModal trip={t} onClose={() => setAssign(false)} onDone={() => { setAssign(false); reload(); }} />}
      {edit && <TripForm initial={t} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); reload(); }} />}
    </>
  );
}
export { CheckCircle2 };
