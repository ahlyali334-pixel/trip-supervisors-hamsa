import { Link } from 'react-router-dom';
import { Users, CalendarDays, CalendarClock, Bus, MessageSquare, AlertTriangle, Plus } from 'lucide-react';
import { api } from '../services/api';
import { useAsync } from '../hooks/useAsync';
import { PageHeader, Spinner, ErrorBox } from '../components/ui';
import { useIsAdmin } from '../components/UserContext';
import TripsTable from '../components/TripsTable';

const Card = ({ icon: Icon, label, value, sub, tone }) => (
  <div className="card flex items-center gap-4 p-4">
    <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tone}`}><Icon size={22} /></span>
    <div><p className="text-xs font-semibold text-slate-500">{label}</p><p className="text-2xl font-bold text-brand-900">{value}</p>{sub && <p className="text-xs text-slate-400">{sub}</p>}</div>
  </div>
);

export default function Dashboard() {
  const { data, error, loading } = useAsync(() => api.dashboard(), []);
  const isAdmin = useIsAdmin();
  if (loading) return <Spinner />;
  if (error) return <ErrorBox msg={error} />;
  const s = data.stats;
  return (
    <>
      <PageHeader title="لوحة التحكم" subtitle="نظرة سريعة على الرحلات والمشرفين والرسائل" />
      {isAdmin && s.pending_users > 0 && (
        <Link to="/users" className="mb-5 flex items-center justify-between rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm font-semibold text-blue-800">
          <span>فيه {s.pending_users} طلب حساب جديد مستني موافقتك</span><span className="underline">مراجعة الطلبات</span>
        </Link>
      )}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Card icon={Users} label="إجمالي المشرفين" value={s.supervisors} sub={`${s.active_supervisors} نشط`} tone="bg-brand-50 text-brand-700" />
        <Card icon={CalendarDays} label="رحلات اليوم" value={s.today} tone="bg-amber-50 text-amber-600" />
        <Card icon={CalendarClock} label="رحلات الغد" value={s.tomorrow} tone="bg-slate-100 text-slate-600" />
        <Card icon={Bus} label="الرحلات القادمة" value={s.upcoming} tone="bg-emerald-50 text-emerald-600" />
        <Card icon={MessageSquare} label="الرسائل المرسلة" value={s.sent} sub={s.pending ? `${s.pending} جاهزة للإرسال` : undefined} tone="bg-blue-50 text-blue-600" />
        <Card icon={AlertTriangle} label="الرسائل الفاشلة" value={s.failed} tone="bg-red-50 text-red-500" />
      </div>
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between p-4">
          <div><h2 className="font-bold text-brand-900">الرحلات القادمة</h2><p className="text-xs text-slate-500">أقرب 8 رحلات مرتبة بالتاريخ</p></div>
          <div className="flex gap-2">
            <Link to="/upcoming" className="btn-ghost btn-sm">كل الرحلات القادمة</Link>
            {<Link to="/trips?new=1" className="btn-primary btn-sm"><Plus size={14} /> رحلة جديدة</Link>}
          </div>
        </div>
        <TripsTable trips={data.upcoming_trips} />
      </div>
    </>
  );
}
