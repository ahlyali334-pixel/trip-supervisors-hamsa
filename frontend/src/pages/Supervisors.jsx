import { useState } from 'react';
import { Plus, Search, Pencil, Trash2, Users } from 'lucide-react';
import { api } from '../services/api';
import { useAsync, useDebounced } from '../hooks/useAsync';
import { PageHeader, Spinner, ErrorBox, Modal, Field, Avatar, Empty } from '../components/ui';
import { useIsAdmin } from '../components/UserContext';

const EMPTY = { name: '', phone: '', whatsapp_number: '', governorate: '', area: '', job_title: '', notes: '', is_active: true };

function SupervisorForm({ initial, onSaved, onClose }) {
  const [f, setF] = useState({ ...EMPTY, ...initial, whatsapp_number: initial?.whatsapp_number && initial.whatsapp_number !== initial.phone ? initial.whatsapp_number : '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    const body = { name: f.name, phone: f.phone, whatsapp_number: f.whatsapp_number || null, governorate: f.governorate, area: f.area, job_title: f.job_title, notes: f.notes, is_active: f.is_active };
    try { initial?.id ? await api.updateSupervisor(initial.id, body) : await api.createSupervisor(body); onSaved(); }
    catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={initial?.id ? 'تعديل مشرف' : 'إضافة مشرف'} onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="الاسم الكامل *" className="sm:col-span-2"><input className="input" value={f.name} onChange={set('name')} required /></Field>
        <Field label="رقم الهاتف *"><input className="input" dir="ltr" placeholder="+201012345678" value={f.phone} onChange={set('phone')} required /></Field>
        <Field label="رقم WhatsApp (لو مختلف)"><input className="input" dir="ltr" placeholder="نفس رقم الهاتف" value={f.whatsapp_number} onChange={set('whatsapp_number')} /></Field>
        <Field label="المحافظة"><input className="input" value={f.governorate || ''} onChange={set('governorate')} /></Field>
        <Field label="المنطقة"><input className="input" value={f.area || ''} onChange={set('area')} /></Field>
        <Field label="الوظيفة"><input className="input" value={f.job_title || ''} onChange={set('job_title')} /></Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold"><input type="checkbox" checked={f.is_active} onChange={set('is_active')} className="h-4 w-4" /> نشط</label>
        <Field label="ملاحظات" className="sm:col-span-2"><textarea className="input" rows={2} value={f.notes || ''} onChange={set('notes')} /></Field>
        <div className="sm:col-span-2"><ErrorBox msg={err} /></div>
        <div className="flex gap-2 sm:col-span-2"><button className="btn-primary" disabled={busy}>حفظ</button><button type="button" className="btn-ghost" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  );
}

export default function Supervisors() {
  const [q, setQ] = useState(''); const [gov, setGov] = useState(''); const [active, setActive] = useState('');
  const dq = useDebounced(q);
  const { data, error, loading, reload } = useAsync(() => api.supervisors({ q: dq, governorate: gov, active }), [dq, gov, active]);
  const [edit, setEdit] = useState(null); const [msg, setMsg] = useState('');
  const isAdmin = useIsAdmin();
  const govs = [...new Set((data || []).map((s) => s.governorate).filter(Boolean))];
  const del = async (s) => {
    if (!window.confirm(`حذف المشرف ${s.name}؟ هيتشال من كل الرحلات.`)) return;
    try { await api.deleteSupervisor(s.id); reload(); } catch (e) { setMsg(e.message); }
  };
  return (
    <>
      <PageHeader title="المشرفين" subtitle="إدارة بيانات مشرفي الرحلات">{<button className="btn-primary" onClick={() => setEdit({})}><Plus size={16} /> إضافة مشرف</button>}</PageHeader>
      <div className="card overflow-hidden">
        <div className="flex flex-wrap gap-2 border-b border-slate-100 p-4">
          <div className="relative min-w-[200px] flex-1"><Search size={16} className="absolute start-3 top-2.5 text-slate-400" /><input className="input ps-9" placeholder="ابحث بالاسم أو الرقم أو المنطقة" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <select className="input !w-auto" value={gov} onChange={(e) => setGov(e.target.value)}><option value="">كل المحافظات</option>{govs.map((g) => <option key={g}>{g}</option>)}</select>
          <select className="input !w-auto" value={active} onChange={(e) => setActive(e.target.value)}><option value="">نشط وغير نشط</option><option value="true">نشط</option><option value="false">غير نشط</option></select>
        </div>
        <div className="px-4 pt-3"><ErrorBox msg={error || msg} /></div>
        {loading ? <Spinner /> : !data.length ? <Empty icon={Users} text="مفيش مشرفين مطابقين" /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[760px]">
            <thead className="bg-slate-50"><tr>{['المشرف', 'رقم الهاتف', 'WhatsApp', 'المحافظة / المنطقة', 'الوظيفة', 'الرحلات', 'الحالة', ''].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{data.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50/70">
                <td className="td"><div className="flex items-center gap-2"><Avatar name={s.name} /><span className="font-bold text-brand-900">{s.name}</span></div></td>
                <td className="td font-mono text-xs" dir="ltr" style={{ textAlign: 'start' }}>{s.phone}</td>
                <td className="td font-mono text-xs" dir="ltr" style={{ textAlign: 'start' }}>{s.whatsapp_number}</td>
                <td className="td text-slate-600">{[s.governorate, s.area].filter(Boolean).join(' - ') || '-'}</td>
                <td className="td text-slate-600">{s.job_title || '-'}</td>
                <td className="td">{s.trips_count}</td>
                <td className="td"><span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${s.is_active ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-100 text-slate-500'}`}>{s.is_active ? 'نشط' : 'غير نشط'}</span></td>
                <td className="td">{<div className="flex gap-1">
                  <button className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" onClick={() => setEdit(s)} aria-label="تعديل"><Pencil size={15} /></button>
                  {isAdmin && <button className="rounded-lg p-1.5 text-red-500 hover:bg-red-50" onClick={() => del(s)} aria-label="حذف"><Trash2 size={15} /></button>}
                </div>}</td>
              </tr>))}</tbody>
          </table></div>
        )}
      </div>
      {edit && <SupervisorForm initial={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </>
  );
}
