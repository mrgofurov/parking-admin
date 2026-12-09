import React, { useState, useEffect, useRef } from 'react';
import api from '../api/client';
import { ParkingSession, SessionStatus } from '../types';
import { useWebSocket } from '../context/WebSocketContext';
import { PlateBadge } from '../components/common/PlateBadge';
import { Pagination } from '../components/common/Pagination';
import { DateRangeInput } from '../components/common/DateRangeInput';
import {
  Search,
  Eye,
  RefreshCw,
  X,
} from 'lucide-react';
import { formatDateTime } from '../utils/time';

// YYYY-MM-DD of the local day (the backend reads ?from/?to as server-local days).
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const STATUS_TABS: { id: '' | SessionStatus; label: string }[] = [
  { id: '', label: 'Barchasi' },
  { id: 'ACTIVE', label: 'Ichkarida' },
  { id: 'PAID', label: "To'langan" },
  { id: 'COMPLETED', label: 'Tugatilgan' },
  { id: 'CANCELLED', label: 'Bekor qilingan' },
];

const STATUS_BADGE: Record<SessionStatus, { cls: string; label: string }> = {
  ACTIVE: { cls: 'mg-badge-warning', label: 'Faol (Ichkarida)' },
  PAID: { cls: 'mg-badge-info', label: "To'langan" },
  COMPLETED: { cls: 'mg-badge-success', label: 'Tugatilgan' },
  CANCELLED: { cls: 'mg-badge-gray', label: 'Bekor qilingan' },
};

export const Sessions: React.FC = () => {
  const [sessions, setSessions] = useState<ParkingSession[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [searchPlate, setSearchPlate] = useState('');
  // The plate actually queried: follows the input after a short pause.
  const [plate, setPlate] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  // Today by default: the operator mostly looks at today's cars. The date
  // picker's "Tozalash" shows every day.
  const [dateFrom, setDateFrom] = useState(todayISO);
  const [dateTo, setDateTo] = useState(todayISO);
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
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (plate) params.set('plate', plate);
      if (statusFilter) params.set('status', statusFilter);
      if (dateFrom) params.set('from', dateFrom);
      if (dateTo) params.set('to', dateTo);
      const url = `/sessions?${params.toString()}`;

      shownUrl.current = url;
      await loadSessions(url);
    } catch (err: any) {
      console.error(err);
      if (err.response?.status === 400) {
        alert(err.response?.data?.message || "Filtr noto'g'ri");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, [page, limit, plate, statusFilter, dateFrom, dateTo]);

  // Search as the operator types, once they pause.
  useEffect(() => {
    const t = setTimeout(() => {
      const next = searchPlate.trim();
      if (next !== plate) {
        setPlate(next);
        setPage(1);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [searchPlate, plate]);

  const setDates = (from: string, to: string) => {
    setDateFrom(from);
    setDateTo(to);
    setPage(1);
  };

  const today = todayISO();
  const hasFilters = !!(plate || statusFilter || dateFrom !== today || dateTo !== today);
  const resetFilters = () => {
    setSearchPlate('');
    setPlate('');
    setStatusFilter('');
    setDates(today, today);
  };

  // A car came in or left: show it at once, without the loading row.
  useEffect(() => {
    if (shownUrl.current && (lastEvent?.type === 'VEHICLE_ENTRY' || lastEvent?.type === 'VEHICLE_EXIT')) {
      loadSessions(shownUrl.current).catch(console.error);
    }
  }, [lastEvent]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const next = searchPlate.trim();
    if (next !== plate || page !== 1) {
      setPlate(next);
      setPage(1);
    } else {
      fetchSessions();
    }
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
          <div className="flex items-center gap-2.5 flex-wrap flex-1">
          <form onSubmit={handleSearch} className="flex-1 min-w-[220px] max-w-xs">
            <div className="mg-table-search !h-10">
              <Search className="w-4 h-4 text-[var(--mg-text-muted)]" />
              <input
                type="text"
                value={searchPlate}
                onChange={(e) => setSearchPlate(e.target.value)}
                placeholder="Davlat raqami bo'yicha qidirish (masalan 01A777AA)..."
              />
            </div>
          </form>

          <DateRangeInput from={dateFrom} to={dateTo} onChange={setDates} placeholderLabel="Kirish sanasi" />

          </div>

          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {STATUS_TABS.map((item) => (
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
            {hasFilters && (
              <button
                onClick={resetFilters}
                className="mg-btn mg-btn-ghost !h-8 !px-2.5 !text-xs text-[var(--mg-text-secondary)]"
                title="Barcha filtrlarni tozalash"
              >
                <X className="w-3.5 h-3.5" />
                <span>Tozalash</span>
              </button>
            )}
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
                    <td className="whitespace-nowrap">
                      <PlateBadge plate={s.plate_number} size="sm" />
                    </td>
                    <td className="font-mono text-[11px] text-[var(--mg-text-secondary)]">
                      {s.session_code}
                    </td>
                    <td className="whitespace-nowrap">
                      {formatDateTime(s.entry_time)}
                    </td>
                    <td className="whitespace-nowrap">
                      {s.exit_time ? formatDateTime(s.exit_time) : '—'}
                    </td>
                    <td className="font-medium text-[var(--mg-text-primary)]">
                      {s.duration_min > 0 ? `${s.duration_min} daq` : '—'}
                    </td>
                    <td className="whitespace-nowrap">
                      {s.status === 'CANCELLED' ? (
                        <span className="text-[var(--mg-text-muted)]">—</span>
                      ) : s.final_fee > 0 ? (
                        <span className="font-bold text-[var(--mg-text-primary)]">
                          {s.final_fee.toLocaleString()} so'm
                        </span>
                      ) : (
                        <span className="text-[var(--mg-success)] font-medium">0 so'm (bepul)</span>
                      )}
                    </td>
                    <td>
                      <span className={`mg-badge ${STATUS_BADGE[s.status]?.cls ?? 'mg-badge-gray'}`}>
                        {STATUS_BADGE[s.status]?.label ?? s.status}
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

        <Pagination
          page={page}
          limit={limit}
          total={total}
          onPageChange={setPage}
          onLimitChange={(n) => {
            setLimit(n);
            setPage(1);
          }}
        />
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
