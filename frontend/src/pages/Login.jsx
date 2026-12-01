import { useState } from 'react';
import { api } from '../services/api';
import { ErrorBox } from '../components/ui';

const I = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', className: 'h-5 w-5' };
const MailIcon = () => <svg viewBox="0 0 24 24" {...I}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>;
const LockIcon = () => <svg viewBox="0 0 24 24" {...I}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>;
const UserIcon = () => <svg viewBox="0 0 24 24" {...I}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>;
const EyeIcon = ({ off }) => <svg viewBox="0 0 24 24" {...I}><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{off && <path d="M4 4l16 16" />}</svg>;
const Plane = ({ cls = 'h-5 w-5' }) => <svg viewBox="0 0 24 24" className={cls} fill="currentColor"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5Z" /></svg>;
const Rule = ({ icon }) => (
  <div className="my-2 flex items-center gap-3 text-gold-500">
    <span className="h-px flex-1 bg-gradient-to-l from-gold-500/70 to-transparent" />
    {icon ? <Plane /> : <span className="h-1.5 w-1.5 rotate-45 bg-gold-500" />}
    <span className="h-px flex-1 bg-gradient-to-r from-gold-500/70 to-transparent" />
  </div>
);

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [done, setDone] = useState('');
  const [show, setShow] = useState(false);
  const base = import.meta.env.BASE_URL;

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      if (mode === 'signup') { const r = await api.signup({ name, email, password }); setDone(r.message); setPassword(''); setMode('login'); }
      else { const r = await api.login({ email, password }); onLogin(r.user, r.token); }
    }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const field = 'w-full rounded-full border border-brand-100/70 bg-[#eef3fc] py-3 pe-4 ps-12 text-sm text-slate-800 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-100';
  const icon = 'pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-brand-700';

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-brand-950 to-brand-700 lg:bg-none lg:bg-[#e4ebfb]">
      <div className="absolute inset-y-0 left-0 hidden w-[58%] bg-cover bg-right bg-no-repeat lg:block" style={{ backgroundImage: `url(${base}login-hero.jpeg)` }} role="img" aria-label="همسة للسياحة" />
      <div className="relative flex min-h-screen items-center justify-center p-4 lg:ml-auto lg:w-[42%]">
        <form onSubmit={submit} className="w-full max-w-md rounded-[2rem] bg-white px-7 pb-6 pt-7 shadow-[0_20px_60px_rgba(20,40,74,0.25)]">
          <div className="text-center">
            <img src={`${base}logo-t.jpeg`} alt="همسة للسياحة" className="mx-auto h-24 object-contain" />
            <Rule />
            <h1 className="text-3xl font-extrabold text-brand-900">{mode === 'signup' ? 'طلب حساب جديد' : 'تسجيل الدخول'}</h1>
            <p className="mt-1 text-sm font-semibold text-brand-700">{mode === 'signup' ? 'يحتاج موافقة المدير قبل ما يشتغل' : 'قم بتسجيل الدخول للوصول إلى لوحة التحكم'}</p>
            <Rule icon />
          </div>
          <div className="mt-3 space-y-3">
            {mode === 'signup' && (
              <div><label className="label">الاسم</label>
                <div className="relative"><span className={icon}><UserIcon /></span><input className={field} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} /></div></div>
            )}
            <div><label className="label">الإيميل</label>
              <div className="relative"><span className={icon}><MailIcon /></span><input className={field} dir="ltr" style={{ textAlign: 'left' }} placeholder="name@company.com" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></div></div>
            <div><label className="label">كلمة المرور</label>
              <div className="relative"><span className={icon}><LockIcon /></span>
                <input className={field + ' pe-12'} dir="ltr" style={{ textAlign: 'left' }} type={show ? 'text' : 'password'} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={mode === 'signup' ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required />
                <button type="button" onClick={() => setShow(!show)} aria-label="إظهار/إخفاء كلمة المرور" className="absolute end-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-brand-700"><EyeIcon off={show} /></button></div></div>
          </div>
          {mode === 'signup' && <p className="mt-2 text-xs text-slate-500">كلمة المرور 8 حروف على الأقل. حسابك مش هيشتغل إلا بعد ما المدير يوافق عليه.</p>}
          {done && <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{done}</p>}
          <div className="mt-3"><ErrorBox msg={error} /></div>
          <button disabled={busy} className="mt-4 flex w-full items-center justify-between rounded-full bg-gradient-to-l from-gold-400 to-gold-500 py-2.5 pe-6 ps-2.5 text-lg font-extrabold text-brand-950 shadow-[0_8px_20px_rgba(245,184,28,0.45)] transition hover:brightness-105 disabled:opacity-60">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-900 text-gold-400">←</span>
            <span>{busy ? 'استنى...' : mode === 'signup' ? 'إرسال الطلب' : 'دخول'}</span>
            <span className="w-10" />
          </button>
          <button type="button" className="mt-4 w-full text-sm font-bold text-brand-800 hover:underline" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); setDone(''); }}>{mode === 'login' ? 'ماعندكش حساب؟ اطلب حساب جديد' : 'عندي حساب، تسجيل الدخول'}</button>
          <Rule icon />
          <p className="text-center text-xs text-slate-500">© همسة للسياحة - جميع الحقوق محفوظة</p>
        </form>
      </div>
    </div>
  );
}
