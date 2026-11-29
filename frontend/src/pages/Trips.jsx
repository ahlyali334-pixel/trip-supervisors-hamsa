import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { api } from '../services/api';
import { useAsync, useDebounced } from '../hooks/useAsync';
import { PageHeader, Spinner, ErrorBox, Modal, Field } from '../components/ui';
import { useIsAdmin } from '../components/UserContext';
import TripsTable from '../components/TripsTable';

export function TripForm({ initial, onSaved, onClose }) {
  const [f, setF] = useState({ trip_name: '', trip_code: '', trip_date: '', trip_time: '08:00', meeting_point: '', destination: '', trip_type: '', required_supervisors: 1, status: 'scheduled', notes: '', ...initial });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    const body = { ...f, required_supervisors: Number(f.required_supervisors) || 1 };
    delete body.id; delete body.supervisors; delete body.reminders; delete body.whatsapp;
    try { const r = initial?.id ? await api.updateTrip(initial.id, body) : await api.createTrip(body); onSaved(r); }
    catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={initial?.id ? 'تعديل بيانات الرحلة' : 'رحلة جديدة'} onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="اسم الرحلة *"><input className="input" value={f.trip_name} onChange={set('trip_name')} required /></Field>
        <Field label="كود الرحلة *"><input className="input" dir="ltr" placeholder="UMR-106" value={f.trip_code} onChange={set('trip_code')} required /></Field>
        <Field label="التاريخ *"><input className="input" type="date" value={f.trip_date} onChange={set('trip_date')} required /></Field>
        <Field label="الوقت *"><input className="input" type="time" value={f.trip_time} onChange={set('trip_time')} required /></Field>
        <Field label="نقطة التجمع *"><input className="input" value={f.meeting_point} onChange={set('meeting_point')} required /></Field>
        <Field label="مكان الوصول"><input className="input" value={f.destination || ''} onChange={set('destination')} /></Field>
        <Field label="نوع الرحلة"><input className="input" value={f.trip_type || ''} onChange={set('trip_type')} placeholder="عمرة / سياحة داخلية" /></Field>
        <Field label="عدد المشرفين المطلوب"><input className="input" type="number" min="1" value={f.required_supervisors} onChange={set('required_supervisors')} /></Field>
        <Field label="الحالة"><select className="input" value={f.status} onChange={set('status')}><option value="scheduled">مجدولة</option><option value="confirmed">مؤكدة</option><option value="completed">منتهية</option><option value="cancelled">ملغية</option></select></Field>
        <Field label="ملاحظات" className="sm:col-span-2"><textarea className="input" rows={2} value={f.notes || ''} onChange={set('notes')} /></Field>
        <div className="sm:col-span-2"><ErrorBox msg={err} /></div>
        <div className="flex gap-2 sm:col-span-2"><button className="btn-primary" disabled={busy}>حفظ</button><button type="button" className="btn-ghost" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  );
}

export default function Trips({ upcoming }) {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(''); const [status, setStatus] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [sup, setSup] = useState('');
  const dq = useDebounced(q);
  const { data, error, loading, reload } = useAsync(() => api.trips({ q: dq, status, from, to, supervisor_id: sup, upcoming: upcoming ? 'true' : '' }), [dq, status, from, to, sup, upcoming]);
  const sups = useAsync(() => api.supervisors({}), []);
  const [creating, setCreating] = useState(false);
  const isAdmin = useIsAdmin();
  useEffect(() => { if (params.get('new')) { setCreating(true); setParams({}, { replace: true }); } }, [params, setParams]);
  return (
    <>
      <PageHeader title={upcoming ? 'الرحلات القادمة' : 'الرحلات'} subtitle={upcoming ? 'الرحلات المجدولة والمؤكدة من النهارده' : 'إدارة كل الرحلات'}>
        {<button className="btn-primary" onClick={() => setCreating(true)}><Plus size={16} /> رحلة جديدة</button>}
      </PageHeader>
      <div className="card overflow-hidden">
        <div className="flex flex-wrap gap-2 border-b border-slate-100 p-4">
          <div className="relative min-w-[200px] flex-1"><Search size={16} className="absolute start-3 top-2.5 text-slate-400" /><input className="input ps-9" placeholder="ابحث باسم الرحلة أو الكود" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <select className="input !w-auto" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">كل الحالات</option><option value="scheduled">مجدولة</option><option value="confirmed">مؤكدة</option><option value="completed">منتهية</option><option value="cancelled">ملغية</option></select>
          <select className="input !w-auto" value={sup} onChange={(e) => setSup(e.target.value)}><option value="">كل المشرفين</option>{(sups.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <input className="input !w-auto" type="date" value={from} onChange={(e) => setFrom(e.target.value)} title="من تاريخ" />
          <input className="input !w-auto" type="date" value={to} onChange={(e) => setTo(e.target.value)} title="إلى تاريخ" />
        </div>
        <div className="px-4 pt-3"><ErrorBox msg={error} /></div>
        {loading ? <Spinner /> : <TripsTable trips={data} />}
      </div>
      {creating && <TripForm onClose={() => setCreating(false)} onSaved={() => { setCreating(false); reload(); }} />}
    </>
  );
}
