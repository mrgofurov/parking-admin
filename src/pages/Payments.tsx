import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { TestQRModal } from '../components/common/TestQRModal';
import { Payment, ReceiptData } from '../types';
import {
  Printer,
  DollarSign,
  CreditCard,
  QrCode,
  RefreshCw,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { formatDateTime, formatTime } from '../utils/time';

export const Payments: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Thermal Receipt Modal
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptData | null>(null);
  const { isSuperAdmin } = useAuth();
  const [testQROpen, setTestQROpen] = useState(false);

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/payments?page=${page}&limit=15`);
      if (res.data.success) {
        setPayments(res.data.data.items || []);
        setTotal(res.data.data.total || 0);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, [page]);

  const handleViewReceipt = async (paymentId: string) => {
    try {
      const res = await api.get(`/payments/${paymentId}/receipt`);
      if (res.data.success) {
        setSelectedReceipt(res.data.data);
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Chek ma\'lumotini olishda xatolik');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--mg-text-primary)]">
            To'lovlar & Kassa Kvitansiyalari
          </h1>
          <p className="text-xs text-[var(--mg-text-secondary)] mt-1">
            Qabul qilingan barcha to'lovlar va chop etish uchun termal cheklar
          </p>
        </div>

        <div className="flex gap-2 self-start sm:self-auto">
          {isSuperAdmin && (
            <button onClick={() => setTestQROpen(true)} className="mg-btn mg-btn-secondary">
              <QrCode className="w-4 h-4 text-[var(--mg-text-secondary)]" />
              <span>Sinov QR</span>
            </button>
          )}
          <button onClick={fetchPayments} className="mg-btn mg-btn-secondary">
            <RefreshCw className="w-4 h-4 text-[var(--mg-text-secondary)]" />
            <span>Yangilash</span>
          </button>
        </div>
      </div>

      {testQROpen && <TestQRModal onClose={() => setTestQROpen(false)} onPaid={fetchPayments} />}

      {/* Payments Table Card */}
      <div className="mg-table-card">
        <div className="mg-table-toolbar">
          <span className="text-xs font-semibold text-[var(--mg-text-primary)]">
            Barcha Kassa To'lovlari
          </span>
          <span className="text-xs text-[var(--mg-text-secondary)]">
            Jami: {total} ta to'lov
          </span>
        </div>

        <div className="mg-table-wrap">
          <table className="mg-table">
            <thead>
              <tr>
                <th>Kvitansiya Raqami</th>
                <th>Summa (UZS)</th>
                <th>To'lov Usuli</th>
                <th>Kassir / Operator</th>
                <th>To'langan Sana & Vaqt</th>
                <th className="text-right">Chek Ko'rish</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[var(--mg-text-muted)]">
                    Yuklanmoqda...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[var(--mg-text-muted)]">
                    To'lovlar topilmadi
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono font-bold text-[var(--mg-text-primary)]">
                      {p.receipt_number}
                    </td>
                    <td>
                      <span className="font-bold text-[var(--mg-success)] text-sm">
                        {p.amount.toLocaleString()} so'm
                      </span>
                    </td>
                    <td>
                      <span className="mg-badge mg-badge-gray">
                        {p.payment_method === 'CASH' ? (
                          <>
                            <DollarSign className="w-3 h-3 text-[var(--mg-success)]" />
                            <span>Naqd</span>
                          </>
                        ) : p.payment_method === 'CARD' ? (
                          <>
                            <CreditCard className="w-3 h-3 text-[var(--mg-info)]" />
                            <span>Karta (Terminal)</span>
                          </>
                        ) : (
                          <>
                            <QrCode className="w-3 h-3 text-[var(--mg-purple)]" />
                            <span>QR To'lov</span>
                          </>
                        )}
                      </span>
                    </td>
                    <td className="text-[var(--mg-text-primary)] font-medium">
                      {p.operator_name || 'Avtomatik'}
                    </td>
                    <td className="text-[var(--mg-text-secondary)] font-mono text-[11.5px]">
                      {formatDateTime(p.paid_at)}
                    </td>
                    <td className="text-right">
                      <button
                        onClick={() => handleViewReceipt(p.id)}
                        className="mg-btn mg-btn-secondary !h-8 !px-3 !text-xs"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Kvitansiya</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-3.5 border-t border-[var(--mg-border)] flex items-center justify-between text-xs text-[var(--mg-text-secondary)] bg-[var(--mg-surface)]">
          <span>Jami: {total} ta to'lov</span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="mg-btn mg-btn-secondary !h-8 !w-8 !p-0 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-medium">Sahifa {page}</span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page * 15 >= total}
              className="mg-btn mg-btn-secondary !h-8 !w-8 !p-0 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 80mm THERMAL RECEIPT MODAL */}
      {selectedReceipt && (
        <div className="mg-modal-overlay animate-in fade-in duration-150">
          <div className="mg-modal w-full max-w-md">
            <div className="mg-modal-header">
              <h3 className="mg-modal-title flex items-center gap-2">
                <Printer className="w-4 h-4 text-[var(--mg-text-primary)]" />
                <span>Termal Kassa Cheki (80mm)</span>
              </h3>
              <button onClick={() => setSelectedReceipt(null)} className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thermal Slip Content */}
            <div className="mg-modal-body">
              <div
                id="thermal-receipt"
                className="bg-[var(--mg-surface-2)] border border-[var(--mg-border)] rounded-2xl p-5 text-[var(--mg-text-primary)] font-mono text-xs space-y-3"
              >
                <div className="text-center border-b border-dashed border-[var(--mg-border)] pb-3">
                  <div className="font-bold text-base tracking-wider uppercase">{selectedReceipt.parking_name}</div>
                  <div className="text-[11px] text-[var(--mg-text-secondary)]">{selectedReceipt.address}</div>
                  <div className="text-[10px] text-[var(--mg-text-muted)] mt-1">To'xtash Joyi To'lov Cheki</div>
                </div>

                <div className="space-y-1.5 text-xs py-1">
                  <div className="flex justify-between">
                    <span>Chek №:</span>
                    <span className="font-bold">{selectedReceipt.receipt_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Avtomobil:</span>
                    <span className="font-bold">{selectedReceipt.plate_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Sessiya:</span>
                    <span>{selectedReceipt.session_code}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Kirgan:</span>
                    <span>{formatTime(selectedReceipt.entry_time)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Chiqqan:</span>
                    <span>{formatTime(selectedReceipt.exit_time)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Davomiylik:</span>
                    <span className="font-bold">{selectedReceipt.duration_min} daqiqa</span>
                  </div>
                </div>

                <div className="border-t border-dashed border-[var(--mg-border)] pt-2 space-y-1">
                  <div className="flex justify-between">
                    <span>Hisoblangan summa:</span>
                    <span>{selectedReceipt.calculated_fee.toLocaleString()} so'm</span>
                  </div>
                  {selectedReceipt.discount_amount > 0 && (
                    <div className="flex justify-between text-[var(--mg-warning)]">
                      <span>Chegirma:</span>
                      <span>-{selectedReceipt.discount_amount.toLocaleString()} so'm</span>
                    </div>
                  )}
                  <div className="flex justify-between font-black text-sm pt-1 border-t border-[var(--mg-border)]">
                    <span>TO'LANDI:</span>
                    <span className="text-[var(--mg-success)]">{selectedReceipt.paid_amount.toLocaleString()} so'm</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-[var(--mg-text-muted)] pt-1">
                    <span>Usul:</span>
                    <span>{selectedReceipt.payment_method}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-[var(--mg-text-muted)]">
                    <span>Operator:</span>
                    <span>{selectedReceipt.operator_name || 'Tizim'}</span>
                  </div>
                </div>

                <div className="text-center pt-2 border-t border-dashed border-[var(--mg-border)] text-[10px] text-[var(--mg-text-muted)]">
                  <div>Xizmat uchun rahmat!</div>
                </div>
              </div>
            </div>

            {/* Modal Buttons */}
            <div className="mg-modal-footer">
              <button
                onClick={() => setSelectedReceipt(null)}
                className="mg-btn mg-btn-secondary"
              >
                Yopish
              </button>
              <button
                onClick={handlePrint}
                className="mg-btn mg-btn-primary"
              >
                <Printer className="w-4 h-4" />
                <span>Chop Etish (Print)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
