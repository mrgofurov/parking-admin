import React, { useState, useEffect, useRef } from 'react';
import api from '../api/client';
import { ParkingSession } from '../types';
import { useWebSocket } from '../context/WebSocketContext';
import { PlateBadge } from '../components/common/PlateBadge';
import {
  Search,
  Eye,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { formatDateTime } from '../utils/time';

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

  const { lastEvent } = useWebSocket();
  // The list on screen; a live refresh repeats it, not a half-typed search.
  const shownUrl = useRef('');

  const loadSessions = async (url: string) => {
    const res = await api.get(url);
    // The operator may have moved to another page or filter meanwhile.
    if (res.data.success && url === shownUrl.current) {
      setSessions(res.data.data.items || []);
      setTotal(res.data.data.total || 0);
    }
  };

  const fetchSessions = async () => {
    setLoading(true);
    try {
      let url = `/sessions?page=${page}&limit=15`;
      if (searchPlate) url += `&plate=${encodeURIComponent(searchPlate)}`;
      if (statusFilter) url += `&status=${encodeURIComponent(statusFilter)}`;

      shownUrl.current = url;
      await loadSessions(url);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, [page, statusFilter]);

  // A car came in or left: show it at once, without the loading row.
  useEffect(() => {
    if (shownUrl.current && (lastEvent?.type === 'VEHICLE_ENTRY' || lastEvent?.type === 'VEHICLE_EXIT')) {
      loadSessions(shownUrl.current).catch(console.error);
    }
  }, [lastEvent]);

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
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--mg-text-primary)]">
            Mashinalar & Sessiyalar Tarixi
          </h1>
          <p className="text-xs text-[var(--mg-text-secondary)] mt-1">
            Barcha faol va yakunlangan to'xtash sessiyalari jurnali
          </p>
        </div>

        <button
          onClick={fetchSessions}
          className="mg-btn mg-btn-secondary self-start sm:self-auto"
        >
          <RefreshCw className="w-4 h-4 text-[var(--mg-text-secondary)]" />
          <span>Yangilash</span>
        </button>
      </div>

      {/* Sessions Table Card */}
      <div className="mg-table-card">
        {/* Table Toolbar */}
        <div className="mg-table-toolbar">
          <form onSubmit={handleSearch} className="flex-1 min-w-[260px] max-w-md">
            <div className="mg-table-search">
              <Search className="w-4 h-4 text-[var(--mg-text-muted)]" />
              <input
                type="text"
                value={searchPlate}
                onChange={(e) => setSearchPlate(e.target.value)}
                placeholder="Davlat raqami bo'yicha qidirish (masalan 01A777AA)..."
              />
            </div>
          </form>

          {/* Status Tabs */}
          <div className="flex items-center gap-1.5">
            {[
              { id: '', label: 'Barchasi' },
              { id: 'ACTIVE', label: 'Ichkarida' },
              { id: 'COMPLETED', label: 'Tugatilgan' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setStatusFilter(item.id);
                  setPage(1);
                }}
                className={`mg-btn !h-8 !px-3 !text-xs ${
                  statusFilter === item.id
                    ? 'mg-btn-primary'
                    : 'mg-btn-secondary'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Table View */}
        <div className="mg-table-wrap">
          <table className="mg-table">
            <thead>
              <tr>
                <th>Avtomobil Raqami</th>
                <th>Sessiya Kodi</th>
                <th>Kirish Vaqti</th>
                <th>Chiqish Vaqti</th>
                <th>Davomiyligi</th>
                <th>To'lov Summasi</th>
                <th>Holati</th>
                <th className="text-right">Amallar</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[var(--mg-text-muted)]">
                    Yuklanmoqda...
                  </td>
                </tr>
              ) : sessions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[var(--mg-text-muted)]">
                    Sessiyalar topilmadi
                  </td>
                </tr>
              ) : (
                sessions.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <PlateBadge plate={s.plate_number} size="sm" />
                    </td>
                    <td className="font-mono text-[11px] text-[var(--mg-text-secondary)]">
                      {s.session_code}
                    </td>
                    <td>
                      {formatDateTime(s.entry_time)}
                    </td>
                    <td>
                      {s.exit_time ? formatDateTime(s.exit_time) : '—'}
                    </td>
                    <td className="font-medium text-[var(--mg-text-primary)]">
                      {s.duration_min > 0 ? `${s.duration_min} daq` : '—'}
                    </td>
                    <td>
                      {s.final_fee > 0 ? (
                        <span className="font-bold text-[var(--mg-text-primary)]">
                          {s.final_fee.toLocaleString()} so'm
                        </span>
                      ) : (
                        <span className="text-[var(--mg-success)] font-medium">0 so'm (bepul)</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`mg-badge ${
                          s.status === 'ACTIVE'
                            ? 'mg-badge-warning'
                            : 'mg-badge-success'
                        }`}
                      >
                        {s.status === 'ACTIVE' ? 'Faol (Ichkarida)' : 'Tugatilgan'}
                      </span>
                    </td>
                    <td className="text-right">
                      <button
                        onClick={() => setSelectedSession(s)}
                        className="mg-btn mg-btn-ghost mg-btn-icon !w-8 !h-8"
                        title="Tafsilotlar"
                      >
                        <Eye className="w-4 h-4 text-[var(--mg-text-secondary)]" />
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
          <span>Jami: {total} ta yozuv</span>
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

      {/* SESSION DETAILS MODAL */}
      {selectedSession && (
        <div className="mg-modal-overlay animate-in fade-in duration-150">
          <div className="mg-modal w-full max-w-lg">
            <div className="mg-modal-header">
              <div>
                <h3 className="mg-modal-title">
                  Sessiya Ma'lumotlari
                </h3>
                <p className="text-xs text-[var(--mg-text-secondary)] mt-0.5">Kod: {selectedSession.session_code}</p>
              </div>
              <div className="flex items-center gap-3">
                <PlateBadge plate={selectedSession.plate_number} size="md" />
                <button
                  onClick={() => setSelectedSession(null)}
                  className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="mg-modal-body space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-[var(--mg-border)]">
                <span className="text-[var(--mg-text-secondary)]">Kirish Vaqti:</span>
                <span className="font-semibold text-[var(--mg-text-primary)]">
                  {formatDateTime(selectedSession.entry_time)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-[var(--mg-border)]">
                <span className="text-[var(--mg-text-secondary)]">Chiqish Vaqti:</span>
                <span className="font-semibold text-[var(--mg-text-primary)]">
                  {selectedSession.exit_time ? formatDateTime(selectedSession.exit_time) : 'Hali ichkarida'}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-[var(--mg-border)]">
                <span className="text-[var(--mg-text-secondary)]">Turish Davomiyligi:</span>
                <span className="font-semibold text-[var(--mg-text-primary)]">
                  {selectedSession.duration_min} daqiqa
                </span>
              </div>

              {selectedSession.client && (
                <div className="flex justify-between py-2 border-b border-[var(--mg-border)]">
                  <span className="text-[var(--mg-text-secondary)]">Biriktirilgan Mijoz:</span>
                  <span className="font-semibold text-[var(--mg-info)]">
                    {selectedSession.client.full_name} ({selectedSession.client.discount_type})
                  </span>
                </div>
              )}

              <div className="flex justify-between py-2 border-b border-[var(--mg-border)]">
                <span className="text-[var(--mg-text-secondary)]">Hisoblangan Asosiy Summa:</span>
                <span className="font-semibold text-[var(--mg-text-primary)]">
                  {selectedSession.calculated_fee.toLocaleString()} so'm
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-[var(--mg-border)]">
                <span className="text-[var(--mg-text-secondary)]">Chegirma:</span>
                <span className="font-semibold text-[var(--mg-warning)]">
                  -{selectedSession.discount_amount.toLocaleString()} so'm
                </span>
              </div>
              <div className="flex justify-between py-2.5 bg-[var(--mg-surface-2)] px-3.5 rounded-xl border border-[var(--mg-border)]">
                <span className="font-bold text-[var(--mg-text-primary)]">Yakuniy To'lov:</span>
                <span className="font-black text-[var(--mg-success)] text-sm">
                  {selectedSession.final_fee.toLocaleString()} so'm
                </span>
              </div>

              {/* If Session is ACTIVE, Operator can manually close */}
              {selectedSession.status === 'ACTIVE' && (
                <div className="space-y-3 pt-3 border-t border-[var(--mg-border)]">
                  <div className="text-xs font-semibold text-[var(--mg-text-primary)]">
                    Operator Amallari (Qo'lda Boshqarish)
                  </div>
                  <div>
                    <button
                      onClick={handleRecalculate}
                      disabled={actionLoading}
                      className="mg-btn mg-btn-secondary !h-8 !text-xs mb-2"
                    >
                      Summani Qayta Hisoblash
                    </button>
                  </div>

                  <div className="space-y-2">
                    <input
                      type="text"
                      value={manualCloseReason}
                      onChange={(e) => setManualCloseReason(e.target.value)}
                      placeholder="Qo'lda yopish sababi (masalan: tizim sinovi)..."
                      className="mg-form-input"
                    />
                    <button
                      onClick={handleManualClose}
                      disabled={actionLoading}
                      className="mg-btn mg-btn-danger w-full font-bold"
                    >
                      Sessiyani Qo'lda Yakunlash (Yopish)
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="mg-modal-footer">
              <button
                onClick={() => setSelectedSession(null)}
                className="mg-btn mg-btn-secondary w-full"
              >
                Yopish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
