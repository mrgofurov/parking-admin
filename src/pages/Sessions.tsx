import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { ParkingSession, SessionStatus } from '../types';
import { PlateBadge } from '../components/common/PlateBadge';
import {
  Search,
  Filter,
  Clock,
  CheckCircle2,
  AlertCircle,
  Eye,
  XCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

export const Sessions: React.FC = () => {
  const [sessions, setSessions] = useState<ParkingSession[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [searchPlate, setSearchPlate] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);

  // Selected session modal
  const [selectedSession, setSelectedSession] = useState<ParkingSession | null>(null);
  const [manualCloseReason, setManualCloseReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const fetchSessions = async () => {
    setLoading(true);
    try {
      let url = `/sessions?page=${page}&limit=15`;
      if (searchPlate) url += `&plate=${encodeURIComponent(searchPlate)}`;
      if (statusFilter) url += `&status=${encodeURIComponent(statusFilter)}`;

      const res = await api.get(url);
      if (res.data.success) {
        setSessions(res.data.data.items || []);
        setTotal(res.data.data.total || 0);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, [page, statusFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchSessions();
  };

  const handleManualClose = async () => {
    if (!selectedSession) return;
    setActionLoading(true);
    try {
      await api.post(`/sessions/${selectedSession.id}/close`, {
        reason: manualCloseReason || 'Operator tomonidan yopildi',
      });
      setSelectedSession(null);
      setManualCloseReason('');
      fetchSessions();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRecalculate = async () => {
    if (!selectedSession) return;
    setActionLoading(true);
    try {
      const res = await api.post(`/sessions/${selectedSession.id}/recalculate`);
      if (res.data.success) {
        setSelectedSession(res.data.data);
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Mashinalar & Sessiyalar Tarixi
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Barcha faol va yakunlangan to'xtash sessiyalari jurnali
          </p>
        </div>

        <button
          onClick={fetchSessions}
          className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1.5 transition-colors self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Yangilash</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        <form onSubmit={handleSearch} className="flex-1 w-full flex items-center space-x-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchPlate}
              onChange={(e) => setSearchPlate(e.target.value)}
              placeholder="Davlat raqami bo'yicha qidirish (masalan 01A777AA)..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
          >
            Qidirish
          </button>
        </form>

        {/* Status Pills */}
        <div className="flex items-center space-x-1.5 self-end md:self-auto">
          {[
            { id: '', label: 'Hammasi' },
            { id: 'ACTIVE', label: 'Ichkarida' },
            { id: 'COMPLETED', label: 'Tugatilgan' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setStatusFilter(item.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                statusFilter === item.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sessions Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-4">Avtomobil Raqami</th>
                <th className="py-3 px-4">Sessiya Kodi</th>
                <th className="py-3 px-4">Kirish Vaqti</th>
                <th className="py-3 px-4">Chiqish Vaqti</th>
                <th className="py-3 px-4">Davomiyligi</th>
                <th className="py-3 px-4">To'lov Summasi</th>
                <th className="py-3 px-4">Holati</th>
                <th className="py-3 px-4 text-right">Amallar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Yuklanmoqda...
                  </td>
                </tr>
              ) : sessions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Sessiyalar topilmadi
                  </td>
                </tr>
              ) : (
                sessions.map((s) => (
                  <tr
                    key={s.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <PlateBadge plate={s.plate_number} size="sm" />
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500">
                      {s.session_code}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                      {new Date(s.entry_time).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                      {s.exit_time ? new Date(s.exit_time).toLocaleString() : '—'}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-700 dark:text-slate-200">
                      {s.duration_min > 0 ? `${s.duration_min} daq` : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      {s.final_fee > 0 ? (
                        <span className="font-bold text-slate-900 dark:text-white">
                          {s.final_fee.toLocaleString()} so'm
                        </span>
                      ) : (
                        <span className="text-emerald-500 font-semibold">0 so'm (bepul)</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          s.status === 'ACTIVE'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                        }`}
                      >
                        {s.status === 'ACTIVE' ? 'Faol (Ichkarida)' : 'Tugatilgan'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => setSelectedSession(s)}
                        className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
                        title="Tafsilotlar"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <span>Jami: {total} ta yozuv</span>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2">Sahifa {page}</span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page * 15 >= total}
              className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* SESSION DETAILS MODAL */}
      {selectedSession && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Sessiya Ma'lumotlari
                </h3>
                <p className="text-xs text-slate-400">Kod: {selectedSession.session_code}</p>
              </div>
              <PlateBadge plate={selectedSession.plate_number} size="md" />
            </div>

            <div className="space-y-3 text-xs mb-6">
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Kirish Vaqti:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {new Date(selectedSession.entry_time).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Chiqish Vaqti:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {selectedSession.exit_time ? new Date(selectedSession.exit_time).toLocaleString() : 'Hali ichkarida'}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Turish Davomiyligi:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {selectedSession.duration_min} daqiqa
                </span>
              </div>

              {selectedSession.client && (
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400">Biriktirilgan Mijoz:</span>
                  <span className="font-semibold text-indigo-400">
                    {selectedSession.client.full_name} ({selectedSession.client.discount_type})
                  </span>
                </div>
              )}

              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Hisoblangan Asosiy Summa:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {selectedSession.calculated_fee.toLocaleString()} so'm
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Chegirma:</span>
                <span className="font-semibold text-amber-500">
                  -{selectedSession.discount_amount.toLocaleString()} so'm
                </span>
              </div>
              <div className="flex justify-between py-2 bg-slate-50 dark:bg-slate-800/60 px-3 rounded-xl">
                <span className="font-bold text-slate-700 dark:text-slate-300">Yakuniy To'lov:</span>
                <span className="font-black text-emerald-500 text-sm">
                  {selectedSession.final_fee.toLocaleString()} so'm
                </span>
              </div>
            </div>

            {/* If Session is ACTIVE, Operator can manually close */}
            {selectedSession.status === 'ACTIVE' && (
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 mb-6">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Operator Amallari (Qo'lda Boshqarish)
                </div>
                <div className="flex space-x-2">
                  <button
                    onClick={handleRecalculate}
                    disabled={actionLoading}
                    className="py-2 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold transition-colors"
                  >
                    Summani Qayta Hisoblash
                  </button>
                </div>

                <div className="pt-2">
                  <input
                    type="text"
                    value={manualCloseReason}
                    onChange={(e) => setManualCloseReason(e.target.value)}
                    placeholder="Qo'lda yopish sababi (masalan: tizim sinovi)..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs mb-2 text-slate-900 dark:text-white"
                  />
                  <button
                    onClick={handleManualClose}
                    disabled={actionLoading}
                    className="w-full py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-colors disabled:opacity-50"
                  >
                    Sessiyani Qo'lda Yakunlash (Yopish)
                  </button>
                </div>
              </div>
            )}

            <button
              onClick={() => setSelectedSession(null)}
              className="w-full py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Yopish
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
