import { useState } from 'react';
import { api } from '../services/api';
import { PageHeader, Field, ErrorBox } from '../components/ui';
import { useWhatsApp } from '../components/WhatsApp';

export default function Settings({ user }) {
  const [cur, setCur] = useState(''); const [nw, setNw] = useState(''); const [err, setErr] = useState(''); const [ok, setOk] = useState(false);
  const { status } = useWhatsApp();
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setOk(false);
    try { await api.changePassword({ current_password: cur, new_password: nw }); setOk(true); setCur(''); setNw(''); } catch (x) { setErr(x.message); }
  };
  return (
    <>
      <PageHeader title="الإعدادات" subtitle="حسابك وحالة الربط" />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card p-5"><h2 className="mb-3 font-bold text-brand-900">الحساب</h2><p className="text-sm">{user.name}</p><p className="text-sm text-slate-500" dir="ltr" style={{ textAlign: 'start' }}>{user.email}</p>
          <form onSubmit={submit} className="mt-5 space-y-3"><h3 className="text-sm font-bold">تغيير كلمة المرور</h3>
            <Field label="كلمة المرور الحالية"><input className="input" dir="ltr" type="password" value={cur} onChange={(e) => setCur(e.target.value)} required /></Field>
            <Field label="كلمة المرور الجديدة (8 حروف على الأقل)"><input className="input" dir="ltr" type="password" minLength={8} value={nw} onChange={(e) => setNw(e.target.value)} required /></Field>
            <ErrorBox msg={err} />{ok && <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">اتغيرت كلمة المرور</p>}
            <button className="btn-primary">حفظ</button></form></div>
        <div className="card p-5 text-sm"><h2 className="mb-3 font-bold text-brand-900">حالة WhatsApp</h2>
          <p>{status?.configured ? 'Cloud API مضبوط (الإرسال التلقائي ممكن).' : 'Cloud API غير مضبوط. النظام شغال بزرار الإرسال عبر واتساب.'}</p>
          <p className="mt-2 text-xs text-slate-500">لتفعيل الإرسال التلقائي لاحقًا: ضيف WHATSAPP_ACCESS_TOKEN و WHATSAPP_PHONE_NUMBER_ID في Script properties جوه Apps Script. (تفاصيل في README)</p></div>
      </div>
    </>
  );
}
