import { useState } from 'react';
import { Search, RefreshCw, Check, MessageCircle } from 'lucide-react';
import { api } from '../services/api';
import { useAsync, useDebounced } from '../hooks/useAsync';
import { Badge, Spinner, ErrorBox, Empty, PageHeader } from '../components/ui';
import { useWhatsApp } from '../components/WhatsApp';
import { useCanSend } from '../components/UserContext';
import { fmtDateTime, fmtDate, fmtTime, WA_STATUS, hoursLabel } from '../utils/format';

export default function Logs() {
  const [q, setQ] = useState(''); const [status, setStatus] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const dq = useDebounced(q); const wa = useWhatsApp(); const canSend = useCanSend();
  const { data, error, loading, reload } = useAsync(() => api.waLogs({ q: dq, status, from, to }), [dq, status, from, to]);
  return (
    <>
      <PageHeader title="سجل WhatsApp" subtitle={data ? `${data.length} رسالة مسجلة` : ''} />
      <div className="card overflow-hidden">
        <div className="flex flex-wrap gap-2 border-b border-slate-100 p-4">
          <div className="relative min-w-[200px] flex-1"><Search size={16} className="absolute start-3 top-2.5 text-slate-400" /><input className="input ps-9" placeholder="ابحث باسم المشرف أو الرقم أو الرحلة" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <select className="input !w-auto" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">كل الحالات</option>{Object.entries(WA_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
          <input className="input !w-auto" type="date" value={from} onChange={(e) => setFrom(e.target.value)} title="من" />
          <input className="input !w-auto" type="date" value={to} onChange={(e) => setTo(e.target.value)} title="إلى" />
        </div>
        <div className="px-4 pt-3"><ErrorBox msg={error} /></div>
        {loading ? <Spinner /> : !data.length ? <Empty icon={MessageCircle} text="لسه مفيش رسائل" /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[820px]">
            <thead className="bg-slate-50"><tr>{['التاريخ', 'المشرف', 'الرحلة', 'الرقم', 'الطريقة', 'الحالة', ''].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{data.map((n) => (
              <tr key={n.id} className="hover:bg-slate-50/70">
                <td className="td whitespace-nowrap"><p>{fmtDateTime(n.created_at)}</p>{n.hours_before && <p className="text-xs text-slate-400">{hoursLabel(n.hours_before)}</p>}</td>
                <td className="td font-bold text-brand-900">{n.supervisor_name}{n.error_message && <p className="text-xs font-normal text-red-600">{n.error_message}</p>}</td>
                <td className="td"><p>{n.trip_name}</p><p className="text-xs text-slate-400">{fmtDate(n.trip_date)} · {fmtTime(n.trip_time)}</p></td>
                <td className="td font-mono text-xs" dir="ltr" style={{ textAlign: 'start' }}>{n.phone}</td>
                <td className="td text-xs text-slate-500">{n.method === 'cloud_api' ? 'تلقائي (API)' : 'واتساب (زرار)'}</td>
                <td className="td"><Badge map={WA_STATUS} value={n.status} /></td>
                <td className="td">{canSend && <div className="flex gap-1">
                  {n.status === 'pending' && <><button className="btn-green btn-sm" onClick={() => wa.openExisting(n, reload)}><MessageCircle size={13} /> إرسال</button><button className="btn-ghost btn-sm" onClick={() => wa.confirmSent(n, reload)}><Check size={13} /> اتبعتت</button></>}
                  {n.status === 'failed' && <button className="btn-ghost btn-sm" onClick={() => wa.resend(n, reload)}><RefreshCw size={13} /> إعادة إرسال</button>}
                </div>}</td>
              </tr>))}</tbody>
          </table></div>)}
      </div>
    </>
  );
}
