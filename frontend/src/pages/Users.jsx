import { useState } from 'react';
import { Check, X, Trash2, UserCheck } from 'lucide-react';
import { api } from '../services/api';
import { useAsync } from '../hooks/useAsync';
import { PageHeader, Spinner, ErrorBox, Empty, Avatar, Badge } from '../components/ui';
import { fmtDateTime } from '../utils/format';

const STATUS = {
  pending: { label: 'مستني الموافقة', cls: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  active: { label: 'مفعّل', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  rejected: { label: 'مرفوض', cls: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500' },
};

export default function Users() {
  const { data, error, loading, reload } = useAsync(() => api.users(), []);
  const [msg, setMsg] = useState('');
  const act = async (fn) => { setMsg(''); try { await fn(); reload(); } catch (e) { setMsg(e.message); } };
  const pending = (data || []).filter((u) => u.status === 'pending').length;
  return (
    <>
      <PageHeader title="المستخدمين" subtitle={pending ? `${pending} طلب مستني موافقتك` : 'الحسابات والصلاحيات'} />
      <div className="mb-3 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-500">الموظفين اللي بيسجلوا بنفسهم بيظهروا هنا "مستني الموافقة". الموظف (staff) يضيف ويعدل المشرفين والرحلات ويعين المشرفين. إرسال رسائل واتساب بيشتغل بس لو فعّلت له "إرسال واتساب". المدير (admin) كمان بيحذف ويدير المستخدمين والإعدادات.</div>
      <ErrorBox msg={error || msg} />
      <div className="card mt-3 overflow-hidden">
        {loading ? <Spinner /> : !data.length ? <Empty icon={UserCheck} text="مفيش مستخدمين" /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[720px]">
            <thead className="bg-slate-50"><tr>{['المستخدم', 'الإيميل', 'الصلاحية', 'إرسال واتساب', 'الحالة', 'تاريخ الطلب', ''].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{data.map((u) => (
              <tr key={u.id}>
                <td className="td"><div className="flex items-center gap-2"><Avatar name={u.name} /><span className="font-bold text-brand-900">{u.name}</span></div></td>
                <td className="td font-mono text-xs" dir="ltr" style={{ textAlign: 'start' }}>{u.email}</td>
                <td className="td">{u.status === 'active' ? (
                  <select className="rounded-lg border border-slate-200 px-2 py-1 text-xs" value={u.role} onChange={(e) => act(() => api.setUserRole(u.id, e.target.value))}>
                    <option value="staff">موظف</option><option value="admin">مدير</option></select>) : <span className="text-xs text-slate-500">{u.role === 'admin' ? 'مدير' : 'موظف'}</span>}</td>
                <td className="td">{u.role === 'admin' ? <span className="text-xs text-slate-500">دايمًا</span> : <label className="flex items-center gap-1 text-xs"><input type="checkbox" className="h-4 w-4" checked={!!u.can_send} onChange={(e) => act(() => api.setUserCanSend(u.id, e.target.checked))} /> {u.can_send ? 'مسموح' : 'ممنوع'}</label>}</td>
                <td className="td"><Badge map={STATUS} value={u.status} /></td>
                <td className="td whitespace-nowrap text-xs text-slate-500">{fmtDateTime(u.created_at)}</td>
                <td className="td"><div className="flex gap-1">
                  {u.status !== 'active' && <button className="btn-green btn-sm" onClick={() => act(() => api.approveUser(u.id))}><Check size={14} /> موافقة</button>}
                  {u.status === 'pending' && <button className="btn-ghost btn-sm" onClick={() => act(() => api.rejectUser(u.id))}><X size={14} /> رفض</button>}
                  {u.status === 'active' && <button className="btn-ghost btn-sm" onClick={() => window.confirm(`إيقاف حساب ${u.name}؟`) && act(() => api.rejectUser(u.id))}>إيقاف</button>}
                  <button className="rounded-lg p-1.5 text-red-500 hover:bg-red-50" aria-label="حذف" onClick={() => window.confirm(`حذف ${u.name} نهائيًا؟`) && act(() => api.deleteUser(u.id))}><Trash2 size={15} /></button>
                </div></td>
              </tr>))}</tbody>
          </table></div>)}
      </div>
    </>
  );
}
