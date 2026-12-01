import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Users, Bus, CalendarClock, Bell, MessageSquare, Settings, LogOut, Menu, X, AlertTriangle, CalendarDays } from 'lucide-react';
import { todayLong } from '../utils/format';
import { WhatsAppProvider, useWhatsApp } from '../components/WhatsApp';
import { Avatar } from '../components/ui';
import { UserCtx, useIsAdmin } from '../components/UserContext';
import { UserCheck } from 'lucide-react';

const NAV = [
  ['/', 'لوحة التحكم', LayoutDashboard, true],
  ['/today', 'النهارده وبكرة', CalendarDays],
  ['/supervisors', 'المشرفين', Users],
  ['/trips', 'الرحلات', Bus],
  ['/upcoming', 'الرحلات القادمة', CalendarClock],
  ['/notifications', 'التنبيهات', Bell],
  ['/logs', 'سجل WhatsApp', MessageSquare],
  ['/settings', 'الإعدادات', Settings],
];

function Banner() {
  const { status } = useWhatsApp();
  const isAdmin = useIsAdmin();
  if (!isAdmin || !status || status.configured) return null;
  return (
    <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
      <AlertTriangle className="mt-0.5 shrink-0 text-amber-500" size={20} />
      <div>
        <p className="text-sm font-bold text-slate-800">الإرسال التلقائي مش مفعّل</p>
        <p className="text-sm text-slate-600">التنبيهات بتتجهز في الميعاد وتظهر "جاهزة للإرسال". دوس زرار <b>إرسال</b> جنب المشرف عشان يفتح واتساب والرسالة جاهزة.</p>
      </div>
    </div>
  );
}

export default function AppLayout({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const items = user.role === 'admin' ? [...NAV.slice(0, 7), ['/users', 'المستخدمين', UserCheck], NAV[7]] : NAV;
  return (
    <UserCtx.Provider value={user}>
    <WhatsAppProvider>
      <div className="min-h-screen lg:flex">
        {open && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={() => setOpen(false)} />}
        <aside className={`fixed inset-y-0 start-0 z-40 flex w-64 flex-col bg-brand-950 text-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${open ? 'translate-x-0' : 'max-lg:translate-x-full'}`}>
          <div className="flex items-center gap-3 p-5">
            <img src={`${import.meta.env.BASE_URL}logo.png`} alt="همسة" className="h-12 w-12 rounded-xl bg-white object-contain" />
            <div className="leading-tight"><p className="font-bold">همسة للسياحة</p><p className="text-xs text-slate-300">إدارة مشرفي الرحلات</p></div>
            <button className="ms-auto lg:hidden" onClick={() => setOpen(false)}><X size={20} /></button>
          </div>
          <nav className="flex-1 space-y-1 px-3">
            {items.map(([to, label, Icon, end]) => (
              <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
                className={({ isActive }) => `flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5'}`}>
                <Icon size={18} /> {label}
              </NavLink>
            ))}
          </nav>
          <button onClick={() => { onLogout(); nav('/login'); }} className="m-3 flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/5">
            <LogOut size={18} /> تسجيل الخروج
          </button>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button className="rounded-lg p-2 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label="القائمة"><Menu size={20} /></button>
              <p className="text-sm text-slate-500">{todayLong()}</p>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-semibold">
              <Avatar name={user.name} /> <span className="hidden sm:inline">{user.name}</span>{user.role !== 'admin' && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-normal text-slate-500">موظف</span>}
            </div>
          </header>
          <main className="mx-auto max-w-6xl p-4 sm:p-6"><Banner /><Outlet /></main>
        </div>
      </div>
    </WhatsAppProvider>
    </UserCtx.Provider>
  );
}
