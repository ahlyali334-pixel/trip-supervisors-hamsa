import { useState } from 'react';
import { api } from '../services/api';
import { ErrorBox } from '../components/ui';

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [done, setDone] = useState('');

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      if (mode === 'signup') { const r = await api.signup({ name, email, password }); setDone(r.message); setPassword(''); setMode('login'); }
      else { const r = await api.login({ email, password }); onLogin(r.user, r.token); }
    }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-950 to-brand-700 p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-7 shadow-2xl">
        <div className="text-center">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="همسة للسياحة" className="mx-auto h-24 w-24 object-contain" />
          <h1 className="mt-2 text-xl font-bold text-brand-900">إدارة مشرفي الرحلات</h1>
          <p className="text-sm text-slate-500">{mode === 'signup' ? 'إنشاء حساب جديد (يحتاج موافقة المدير)' : 'سجل الدخول للمتابعة'}</p>
        </div>
        {mode === 'signup' && <div><label className="label">الاسم</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} /></div>}
        <div><label className="label">الإيميل</label><input className="input" dir="ltr" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <div><label className="label">كلمة المرور</label><input className="input" dir="ltr" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={mode === 'signup' ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
        {mode === 'signup' && <p className="text-xs text-slate-500">كلمة المرور 8 حروف على الأقل. حسابك مش هيشتغل إلا بعد ما المدير يوافق عليه.</p>}
        {done && <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{done}</p>}
        <ErrorBox msg={error} />
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'استنى...' : mode === 'signup' ? 'إرسال الطلب' : 'دخول'}</button>
        <button type="button" className="w-full text-sm font-semibold text-brand-700 hover:underline" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); setDone(''); }}>{mode === 'login' ? 'ماعندكش حساب؟ اطلب حساب جديد' : 'عندي حساب، تسجيل الدخول'}</button>
      </form>
    </div>
  );
}
