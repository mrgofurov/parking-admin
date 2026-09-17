import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Payment, ReceiptData } from '../types';
import { PlateBadge } from '../components/common/PlateBadge';
import {
  Receipt,
  Printer,
  DollarSign,
  CreditCard,
  QrCode,
  Search,
  Eye,
  RefreshCw,
  X,
  CheckCircle2,
} from 'lucide-react';

export const Payments: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Thermal Receipt Modal
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptData | null>(null);
  const [fetchingReceipt, setFetchingReceipt] = useState(false);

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
    setFetchingReceipt(true);
    try {
      const res = await api.get(`/payments/${paymentId}/receipt`);
      if (res.data.success) {
        setSelectedReceipt(res.data.data);
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Chek ma\'lumotini olishda xatolik');
    } finally {
      setFetchingReceipt(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            To'lovlar & Kassa Kvitansiyalari
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Qabul qilingan barcha to'lovlar va chop etish uchun termal cheklar
          </p>
        </div>

        <button
          onClick={fetchPayments}
          className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1.5 transition-colors self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Yangilash</span>
        </button>
      </div>

      {/* Payments Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-4">Kvitansiya Raqami</th>
                <th className="py-3 px-4">Summa (UZS)</th>
                <th className="py-3 px-4">To'lov Usuli</th>
                <th className="py-3 px-4">Kassir / Operator</th>
                <th className="py-3 px-4">To'langan Sana & Vaqt</th>
                <th className="py-3 px-4 text-right">Chek Ko'rish</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Yuklanmoqda...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    To'lovlar topilmadi
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-white">
                      {p.receipt_number}
                    </td>
                    <td className="py-3.5 px-4 font-black text-emerald-500 text-sm">
                      {p.amount.toLocaleString()} so'm
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {p.payment_method === 'CASH' ? (
                          <>
                            <DollarSign className="w-3 h-3 text-emerald-500" />
                            <span>Naqd</span>
                          </>
                        ) : p.payment_method === 'CARD' ? (
                          <>
                            <CreditCard className="w-3 h-3 text-blue-500" />
                            <span>Karta (Terminal)</span>
                          </>
                        ) : (
                          <>
                            <QrCode className="w-3 h-3 text-violet-500" />
                            <span>QR To'lov</span>
                          </>
                        )}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 font-medium">
                      {p.operator_name || 'Avtomatik'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 font-mono text-[11px]">
                      {new Date(p.paid_at).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleViewReceipt(p.id)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 font-bold text-xs inline-flex items-center space-x-1.5 transition-colors"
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
      </div>

      {/* 80mm THERMAL RECEIPT MODAL */}
      {selectedReceipt && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <Printer className="w-4 h-4 text-indigo-500" />
                <span>Termal Kassa Cheki (80mm)</span>
              </h3>
              <button onClick={() => setSelectedReceipt(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thermal Slip Content (Printable) */}
            <div
              id="thermal-receipt"
              className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 text-slate-900 dark:text-slate-100 font-mono text-xs space-y-3"
            >
              <div className="text-center border-b border-dashed border-slate-300 dark:border-slate-700 pb-3">
                <div className="font-bold text-base tracking-wider uppercase">{selectedReceipt.parking_name}</div>
                <div className="text-[11px] text-slate-500">{selectedReceipt.address}</div>
                <div className="text-[10px] text-slate-400 mt-1">To'xtash Joyi To'lov Cheki</div>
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
                  <span>{new Date(selectedReceipt.entry_time).toLocaleTimeString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Chiqqan:</span>
                  <span>{new Date(selectedReceipt.exit_time).toLocaleTimeString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Davomiylik:</span>
                  <span className="font-bold">{selectedReceipt.duration_min} daqiqa</span>
                </div>
              </div>

              <div className="border-t border-dashed border-slate-300 dark:border-slate-700 pt-2 space-y-1">
                <div className="flex justify-between">
                  <span>Hisoblangan summa:</span>
                  <span>{selectedReceipt.calculated_fee.toLocaleString()} so'm</span>
                </div>
                {selectedReceipt.discount_amount > 0 && (
                  <div className="flex justify-between text-amber-500">
                    <span>Chegirma:</span>
                    <span>-{selectedReceipt.discount_amount.toLocaleString()} so'm</span>
                  </div>
                )}
                <div className="flex justify-between font-black text-sm pt-1 border-t border-slate-300 dark:border-slate-700">
                  <span>TO'LANDI:</span>
                  <span className="text-emerald-500">{selectedReceipt.paid_amount.toLocaleString()} so'm</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-400 pt-1">
                  <span>Usul:</span>
                  <span>{selectedReceipt.payment_method}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Operator:</span>
                  <span>{selectedReceipt.operator_name || 'Tizim'}</span>
                </div>
              </div>

              <div className="text-center pt-2 border-t border-dashed border-slate-300 dark:border-slate-700 text-[10px] text-slate-400">
                <div>Keltirilgan xizmat uchun rahmat!</div>
                <div className="font-mono text-[9px] mt-1 break-all text-slate-500">
                  {selectedReceipt.qr_data}
                </div>
              </div>
            </div>

            {/* Modal Buttons */}
            <div className="mt-5 flex items-center space-x-3">
              <button
                onClick={() => setSelectedReceipt(null)}
                className="flex-1 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Yopish
              </button>
              <button
                onClick={handlePrint}
                className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/25 flex items-center justify-center space-x-2 transition-all"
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
