import { useEffect, useRef, useState } from 'react';
import { Save } from 'lucide-react';
import { api } from '../services/api';
import { useAsync } from '../hooks/useAsync';
import { PageHeader, Spinner, ErrorBox } from '../components/ui';
import { useWhatsApp } from '../components/WhatsApp';
import { useIsAdmin } from '../components/UserContext';

const VAR_LABELS = { supervisor_name: 'اسم المشرف', trip_name: 'اسم الرحلة', trip_date: 'التاريخ', trip_time: 'الوقت', meeting_point: 'نقطة التجمع', destination: 'الوجهة', trip_code: 'كود الرحلة' };

export default function Notifications() {
  const { data, loading, error } = useAsync(() => api.waSettings(), []);
  const wa = useWhatsApp(); const isAdmin = useIsAdmin();
  const [text, setText] = useState(''); const [auto, setAuto] = useState(true); const [preview, setPreview] = useState('');
  const [err, setErr] = useState(''); const [saved, setSaved] = useState(false); const ta = useRef(null);
  useEffect(() => { if (data) { setText(data.message_template); setAuto(data.auto_send); } }, [data]);
  useEffect(() => { if (!text) return; const t = setTimeout(() => api.waPreview(text).then((r) => setPreview(r.text)).catch(() => {}), 250); return () => clearTimeout(t); }, [text]);
  if (loading) return <Spinner />;
  const insert = (v) => { const el = ta.current; const a = el.selectionStart, b = el.selectionEnd; const ins = `{{${v}}}`; setText(text.slice(0, a) + ins + text.slice(b)); setTimeout(() => { el.focus(); el.selectionStart = el.selectionEnd = a + ins.length; }, 0); };
  const save = async () => { setErr(''); setSaved(false); try { await api.saveWaSettings({ message_template: text, auto_send: auto }); setSaved(true); } catch (e) { setErr(e.message); } };
  const st = wa.status;
  return (
    <>
      <PageHeader title="التنبيهات" subtitle="نص رسالة التذكير وطريقة الإرسال">{isAdmin && <button className="btn-primary" onClick={save}><Save size={16} /> حفظ</button>}</PageHeader>
      <div className="mb-3"><ErrorBox msg={error || err} />{saved && <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">اتحفظ</p>}</div>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <div className="card p-5">
            <h2 className="font-bold text-brand-900">نص رسالة WhatsApp</h2><p className="mb-3 text-xs text-slate-500">ده النص اللي بيتبعت لكل مشرف قبل الرحلة</p>
            <textarea ref={ta} readOnly={!isAdmin} className="input min-h-[300px] leading-7" value={text} onChange={(e) => setText(e.target.value)} />
            <p className="my-2 text-xs text-slate-500">دوس على متغير عشان يتضاف مكان المؤشر، والنظام هيبدله بالبيانات الحقيقية.</p>
            {isAdmin && <div className="flex flex-wrap gap-2">{data.variables.map((v) => <button key={v} type="button" onClick={() => insert(v)} className="btn-ghost btn-sm">{VAR_LABELS[v] || v}</button>)}</div>}
          </div>
          <div className="card p-5">
            <h2 className="mb-3 font-bold text-brand-900">معاينة الرسالة</h2>
            <div className="rounded-2xl bg-[#e5ddd5] p-4"><div className="max-w-md whitespace-pre-wrap rounded-xl rounded-tr-sm bg-white p-3 text-sm leading-7 shadow">{preview}</div></div>
            <p className="mt-2 text-xs text-slate-400">بيانات تجريبية للمعاينة فقط.</p>
          </div>
        </div>
        <div className="space-y-5">
          <div className="card p-5">
            <h2 className="mb-3 font-bold text-brand-900">طريقة الإرسال</h2>
            <div className={`mb-3 rounded-xl border p-3 text-sm ${st?.configured ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
              {st?.configured ? <><b>WhatsApp Cloud API مفعّل.</b> النظام يقدر يبعت تلقائيًا.</> : <><b>بالزرار (wa.me).</b> النظام بيجهز الرسالة ويفتح واتساب، وأنت بس تدوس إرسال.</>}
            </div>
            <label className={`flex items-center gap-2 text-sm font-semibold ${st?.configured ? '' : 'opacity-50'}`}><input type="checkbox" className="h-4 w-4" disabled={!isAdmin || !st?.configured} checked={auto} onChange={(e) => setAuto(e.target.checked)} /> تشغيل الإرسال التلقائي</label>
            {st?.configured && <dl className="mt-3 space-y-1 text-xs text-slate-500"><div className="flex justify-between"><dt>Template</dt><dd className="font-mono">{st.templateName}</dd></div><div className="flex justify-between"><dt>اللغة</dt><dd className="font-mono">{st.language}</dd></div><div className="flex justify-between"><dt>API</dt><dd className="font-mono">{st.apiVersion}</dd></div></dl>}
          </div>
          <div className="card p-5 text-sm leading-7 text-slate-600">
            <h2 className="mb-2 font-bold text-brand-900">إزاي التنبيهات بتشتغل؟</h2>
            <p>النظام بيفحص الرحلات كل دقيقة. لما يحين وقت تنبيه (مثلًا 24 ساعة قبل الرحلة) بيجهز رسالة لكل مشرف على الرحلة، <b>مرة واحدة بس</b> لكل تنبيه. الرسائل بتظهر في "سجل WhatsApp" بحالة "جاهزة للإرسال".</p>
            <p className="mt-2">الإرسال التلقائي الكامل محتاج حساب WhatsApp Cloud API من ميتا (اختياري). التفاصيل في ملف README.</p>
          </div>
        </div>
      </div>
    </>
  );
}
