import React, { useEffect, useState } from 'react';
import { QrCode, X, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import api from '../../api/client';
import { Camera, PaymentRequest } from '../../types';
import { formatTime } from '../../utils/time';

// SUPERADMIN tool: put a real UzQR for a small sum on an exit lane's monitor
// to try the whole chain on production (scan → pay → session closed →
// barrier opens). Backed by a throwaway "SINOV" session on the server.

const STATUS_TEXT: Record<PaymentRequest['status'], string> = {
  PENDING: "To'lov kutilmoqda…",
  PAID: "To'lov muvaffaqiyatli amalga oshirildi",
  EXPIRED: 'QR muddati tugadi',
  CANCELLED: 'Bekor qilindi',
  FAILED: "To'lov summasi mos kelmadi",
};

export const TestQRModal: React.FC<{ onClose: () => void; onPaid?: () => void }> = ({ onClose, onPaid }) => {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [cameraId, setCameraId] = useState('');
  const [amount, setAmount] = useState(1000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [mode, setMode] = useState('');
  const [canVerify, setCanVerify] = useState(true);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    api
      .get('/cameras')
      .then((res) => {
        const exits = ((res.data.data || []) as Camera[]).filter((c) => c.direction === 'EXIT');
        setCameras(exits);
        if (exits.length) setCameraId(exits[0].id);
      })
      .catch(() => setError("Kameralar ro'yxatini olib bo'lmadi"));
  }, []);

  // Follow the request (the server polls Munis; this only reads the result,
  // including the reason when a check fails).
  useEffect(() => {
    if (!request || request.status !== 'PENDING') return;
    const t = setInterval(async () => {
      try {
        const res = await api.get('/payment-requests?limit=30');
        setCanVerify(res.data.data?.can_verify !== false);
        const found = ((res.data.data?.items || []) as PaymentRequest[]).find((p) => p.id === request.id);
        if (found) {
          setRequest(found);
          if (found.status === 'PAID') onPaid?.();
        }
      } catch {
        /* keep polling */
      }
    }, 3000);
    return () => clearInterval(t);
  }, [request, onPaid]);

  // Ask Munis right now; also settles a QR that was paid after it expired.
  const checkNow = async () => {
    if (!request) return;
    setChecking(true);
    try {
      const res = await api.post(`/payment-requests/${request.id}/check`);
      const pr = res.data.data as PaymentRequest;
      setRequest(pr);
      if (pr.status === 'PAID') onPaid?.();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Tekshirib bo\'lmadi');
    } finally {
      setChecking(false);
    }
  };

  const issue = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.post('/payment-requests/test', { camera_id: cameraId, amount });
      setRequest(res.data.data.payment_request);
      setMode(res.data.data.mode);
      setCanVerify(res.data.data.can_verify !== false);
    } catch (err: any) {
      setError(err.response?.data?.message || 'QR chiqarib bo\'lmadi');
    } finally {
      setBusy(false);
    }
  };

  const status = request?.status;
  return (
    <div className="mg-modal-overlay animate-in fade-in duration-150">
      <div className="mg-modal w-full max-w-md">
        <div className="mg-modal-header">
          <h3 className="mg-modal-title flex items-center gap-2">
            <QrCode className="w-4 h-4" />
            <span>Sinov QR (UzQR)</span>
          </h3>
          <button onClick={onClose} className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mg-modal-body space-y-4">
          <p className="text-xs text-[var(--mg-text-secondary)] leading-relaxed">
            Tanlangan chiqish monitoriga haqiqiy UzQR chiqadi. To'langanda pul haqiqatan yechiladi, to'lov
            <b> SINOV</b> raqami bilan ro'yxatga yoziladi va chiqish shlagbaumi ochiladi.
          </p>

          <div>
            <label className="mg-form-label">Chiqish monitori</label>
            <select value={cameraId} onChange={(e) => setCameraId(e.target.value)} className="mg-form-input">
              {cameras.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mg-form-label">Summa (so'm)</label>
            <input
              type="number"
              min={100}
              max={100000}
              step={100}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="mg-form-input"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 text-sm text-[var(--mg-danger)]">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {request && (
            <div className="rounded-xl border border-[var(--mg-border)] bg-[var(--mg-surface-2)] p-4 space-y-1.5 text-sm">
              <div className="flex items-center gap-2 font-semibold">
                {status === 'PENDING' && <Loader2 className="w-4 h-4 animate-spin" />}
                {status === 'PAID' && <CheckCircle2 className="w-4 h-4 text-[var(--mg-success)]" />}
                {status && status !== 'PENDING' && status !== 'PAID' && (
                  <AlertTriangle className="w-4 h-4 text-[var(--mg-warning)]" />
                )}
                <span>{status ? STATUS_TEXT[status] : ''}</span>
              </div>
              <div className="flex justify-between text-[var(--mg-text-secondary)]">
                <span>Chek (bill) №</span>
                <span className="font-mono">{request.bill_number}</span>
              </div>
              <div className="flex justify-between text-[var(--mg-text-secondary)]">
                <span>Summa</span>
                <span>{request.amount.toLocaleString()} so'm</span>
              </div>
              <div className="flex justify-between text-[var(--mg-text-secondary)]">
                <span>Amal qiladi</span>
                <span>{formatTime(request.expires_at)} gacha</span>
              </div>
              {mode !== 'live' && (
                <div className="text-[var(--mg-warning)] text-xs pt-1">
                  Server UzQR'ni "{mode}" rejimida ishlatyapti: bu haqiqiy to'lov emas.
                </div>
              )}
              {request.last_checked_at && (
                <div className="flex justify-between text-[var(--mg-text-secondary)]">
                  <span>Oxirgi tekshiruv</span>
                  <span>{formatTime(request.last_checked_at)}</span>
                </div>
              )}
              {mode === 'live' && !canVerify && (
                <div className="text-[var(--mg-danger)] text-xs pt-1">
                  Serverda to'lovni tekshirish sozlanmagan (MUNIS_API_USERNAME / MUNIS_API_PASSWORD). To'lov
                  bo'lsa ham shlagbaum ochilmaydi.
                </div>
              )}
              {request.last_error && <div className="text-[var(--mg-danger)] text-xs pt-1">{request.last_error}</div>}
            </div>
          )}
        </div>

        <div className="mg-modal-footer">
          <button onClick={onClose} className="mg-btn mg-btn-secondary">
            Yopish
          </button>
          {request && request.provider === 'MUNIS' && (request.status === 'PENDING' || request.status === 'EXPIRED') && (
            <button onClick={checkNow} disabled={checking} className="mg-btn mg-btn-secondary">
              {checking && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Tekshirish</span>
            </button>
          )}
          <button
            onClick={issue}
            disabled={busy || !cameraId || amount < 100 || amount > 100000}
            className="mg-btn mg-btn-primary"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <QrCode className="w-4 h-4" />}
            <span>{request ? 'Monitorga qayta chiqarish' : 'Monitorga chiqarish'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
