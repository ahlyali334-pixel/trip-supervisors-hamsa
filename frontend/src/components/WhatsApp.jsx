import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { MessageCircle, CheckCircle2, ExternalLink } from 'lucide-react';
import { api } from '../services/api';
import { Modal, ErrorBox } from './ui';

const Ctx = createContext(null);
export const useWhatsApp = () => useContext(Ctx);

// Handles both modes:
//  - Cloud API configured: the server sends, we only show the result.
//  - Not configured: the server prepares a wa.me link; the person taps send in WhatsApp and then confirms here.
export function WhatsAppProvider({ children }) {
  const [status, setStatus] = useState(null);
  const [pending, setPending] = useState(null); // { id, url, text, name }
  const [toast, setToast] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [onDone, setOnDone] = useState(null);

  useEffect(() => { api.waStatus().then(setStatus).catch(() => {}); }, []);
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(null), 4000); return () => clearTimeout(t); } }, [toast]);

  const handle = useCallback((r, name, refresh) => {
    if (r.mode === 'cloud_api') {
      setToast(r.ok ? { ok: true, text: `تم إرسال الرسالة إلى ${name}` } : { ok: false, text: `فشل الإرسال: ${r.error}` });
      refresh && refresh();
    } else {
      setError(''); setOnDone(() => refresh || null);
      setPending({ id: r.id, url: r.url, text: r.text, name });
      window.open(r.url, '_blank', 'noopener');
      refresh && refresh();
    }
  }, []);

  const sendOne = useCallback(async (tripId, supervisor, refresh) => {
    try { handle(await api.waSend(tripId, supervisor.id), supervisor.name, refresh); }
    catch (e) { setToast({ ok: false, text: e.message }); }
  }, [handle]);

  const openExisting = useCallback(async (notification, refresh) => {
    try { handle(await api.waLink(notification.id), notification.supervisor_name || notification.name, refresh); }
    catch (e) { setToast({ ok: false, text: e.message }); }
  }, [handle]);

  const resend = useCallback(async (notification, refresh) => {
    try { handle(await api.waResend(notification.id), notification.supervisor_name || notification.name, refresh); }
    catch (e) { setToast({ ok: false, text: e.message }); }
  }, [handle]);

  const confirm = async () => {
    setBusy(true); setError('');
    try { await api.waConfirm(pending.id); setToast({ ok: true, text: 'تم تسجيل الرسالة كمرسلة' }); setPending(null); onDone && onDone(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <Ctx.Provider value={{ status, sendOne, openExisting, resend, confirmSent: async (n, refresh) => { try { await api.waConfirm(n.id); setToast({ ok: true, text: 'تم تسجيل الرسالة كمرسلة' }); refresh && refresh(); } catch (e) { setToast({ ok: false, text: e.message }); } }, setToast }}>
      {children}
      {pending && (
        <Modal title={`إرسال إلى ${pending.name} عبر واتساب`} onClose={() => setPending(null)}>
          <div className="space-y-4">
            <p className="text-sm text-slate-600">اتفتحت نافذة واتساب والرسالة جاهزة. دوس <b>إرسال</b> جوه واتساب، وبعدين ارجع هنا وأكّد.</p>
            <pre className="max-h-44 overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm font-sans text-slate-700">{pending.text}</pre>
            <a href={pending.url} target="_blank" rel="noopener noreferrer" className="btn-green w-full"><ExternalLink size={16} /> لو النافذة ما اتفتحتش، افتح واتساب من هنا</a>
            <ErrorBox msg={error} />
            <div className="flex gap-2">
              <button className="btn-primary flex-1" disabled={busy} onClick={confirm}><CheckCircle2 size={16} /> أيوه، بعتّها</button>
              <button className="btn-ghost flex-1" onClick={() => setPending(null)}>لسه، هبعتها بعدين</button>
            </div>
            <p className="text-xs text-slate-400">لو دوست "لسه" الرسالة هتفضل "جاهزة للإرسال" في سجل WhatsApp لحد ما تأكدها.</p>
          </div>
        </Modal>
      )}
      {toast && (
        <div className={`fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg ${toast.ok ? 'bg-emerald-600' : 'bg-red-600'}`}>{toast.text}</div>
      )}
    </Ctx.Provider>
  );
}

export function SendButton({ onClick, label = 'إرسال', className = '', disabled }) {
  return <button disabled={disabled} onClick={onClick} className={`btn-green btn-sm ${className}`}><MessageCircle size={14} /> {label}</button>;
}
