import React, { useEffect, useState } from 'react';
import api from '../api/client';
import { DashboardStats } from '../types';
import { PlateBadge } from '../components/common/PlateBadge';
import { useWebSocket } from '../context/WebSocketContext';
import {
  Car,
  DollarSign,
  ParkingSquare,
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  Activity,
  RefreshCw,
  Zap,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';

export const Dashboard: React.FC<{ onNavigateToLive: () => void }> = ({ onNavigateToLive }) => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [revenueTrends, setRevenueTrends] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { lastEvent } = useWebSocket();

  // Virtual quick test state
  const [testPlate, setTestPlate] = useState('01A777AA');
  const [simulating, setSimulating] = useState(false);
  const [simMsg, setSimMsg] = useState<string | null>(null);

  const fetchDashboardData = async () => {
    try {
      const [statsRes, trendsRes] = await Promise.all([
        api.get('/reports/dashboard'),
        api.get('/reports/revenue?days=7'),
      ]);
      if (statsRes.data.success) {
        setStats(statsRes.data.data);
      }
      if (trendsRes.data.success) {
        setRevenueTrends(trendsRes.data.data || []);
      }
    } catch (err) {
      console.error('Error fetching dashboard', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  useEffect(() => {
    if (lastEvent) {
      fetchDashboardData();
    }
  }, [lastEvent]);

  const handleSimulate = async (direction: 'ENTRY' | 'EXIT') => {
    setSimulating(true);
    setSimMsg(null);
    try {
      const res = await api.post('/capture/simulate', {
        plate_number: testPlate,
        direction: direction,
        camera_id: direction === 'ENTRY' ? 'CAM-IN-01' : 'CAM-OUT-01',
      });
      if (res.data.success) {
        setSimMsg(`Muvaffaqiyatli: ${testPlate} uchun ${direction} qayd etildi`);
        fetchDashboardData();
      } else {
        setSimMsg(`Xatolik: ${res.data.message}`);
      }
    } catch (err: any) {
      setSimMsg(`Xatolik: ${err.response?.data?.message || err.message}`);
    } finally {
      setSimulating(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 bg-[var(--mg-surface-2)] rounded-lg animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-[var(--mg-surface)] border border-[var(--mg-border)] rounded-2xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const occupancyPercent = stats
    ? Math.min(100, Math.round((stats.occupied_spaces / Math.max(1, stats.total_spaces)) * 100))
    : 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Page Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--mg-text-primary)]">
            Asosiy Boshqaruv Paneli
          </h1>
          <p className="text-xs text-[var(--mg-text-secondary)] mt-1">
            Real vaqt rejimidagi to'xtash joyi statistikasi va jonli ma'lumotlar
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchDashboardData}
            className="mg-btn mg-btn-secondary"
          >
            <RefreshCw className="w-4 h-4 text-[var(--mg-text-secondary)]" />
            <span>Yangilash</span>
          </button>
          <button
            onClick={onNavigateToLive}
            className="mg-btn mg-btn-primary"
          >
            <Activity className="w-4 h-4" />
            <span>Jonli Monitorga O'tish</span>
          </button>
        </div>
      </div>

      {/* Magnit KPI Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Vehicles Inside */}
        <div className="mg-kpi-card">
          <div className="flex items-center justify-between">
            <span className="mg-kpi-label">Ichkaridagi Mashinalar</span>
            <div className="mg-kpi-icon">
              <Car className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="mg-kpi-value">
              {stats?.vehicles_inside || 0}
            </span>
            <span className="text-xs text-[var(--mg-text-secondary)]">
              umumiy {stats?.total_spaces || 100} ta joydan
            </span>
          </div>
          {/* Progress Bar */}
          <div className="w-full bg-[var(--mg-surface-2)] h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500 bg-[var(--mg-accent)]"
              style={{ width: `${occupancyPercent}%` }}
            />
          </div>
        </div>

        {/* Card 2: Today Revenue (UZS) */}
        <div className="mg-kpi-card">
          <div className="flex items-center justify-between">
            <span className="mg-kpi-label">Bugungi Tushum</span>
            <div className="mg-kpi-icon">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="mg-kpi-value">
              {(stats?.today_revenue || 0).toLocaleString()}{' '}
              <span className="text-xs font-normal text-[var(--mg-text-secondary)]">so'm</span>
            </span>
          </div>
          <div className="mt-2 flex items-center text-[11.5px] text-[var(--mg-success)] font-medium gap-1">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>Naqd, Karta va QR to'lovlar</span>
          </div>
        </div>

        {/* Card 3: Available Spaces */}
        <div className="mg-kpi-card">
          <div className="flex items-center justify-between">
            <span className="mg-kpi-label">Bo'sh Joylar</span>
            <div className="mg-kpi-icon">
              <ParkingSquare className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="mg-kpi-value text-[var(--mg-success)]">
              {stats?.available_spaces || 0}
            </span>
            <span className="mg-badge mg-badge-success">
              {100 - occupancyPercent}% bo'sh
            </span>
          </div>
          <div className="mt-2 text-[11.5px] text-[var(--mg-text-muted)]">
            Jami sig'im: {stats?.total_spaces || 100} avtomobil
          </div>
        </div>

        {/* Card 4: Average Duration */}
        <div className="mg-kpi-card">
          <div className="flex items-center justify-between">
            <span className="mg-kpi-label">O'rtacha To'xtash</span>
            <div className="mg-kpi-icon">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="mg-kpi-value">
              {Math.round(stats?.avg_duration_min || 0)}{' '}
              <span className="text-xs font-normal text-[var(--mg-text-secondary)]">daqiqa</span>
            </span>
            <span className="text-xs text-[var(--mg-text-secondary)]">
              Kirgan: {stats?.today_total_vehicles || 0}
            </span>
          </div>
          <div className="mt-2 text-[11.5px] text-[var(--mg-text-muted)]">
            Standart tarif: 15 daq bepul
          </div>
        </div>
      </div>

      {/* Quick ANPR Simulator & Interactive Test Box */}
      <div className="mg-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[var(--mg-surface-2)] text-[var(--mg-text-primary)] flex items-center justify-center shrink-0 border border-[var(--mg-border)]">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-[14px] font-bold text-[var(--mg-text-primary)]">
                Tezkor ANPR Kamera Simulyatori (Virtual Gate)
              </h3>
              <p className="text-xs text-[var(--mg-text-secondary)]">
                Kameralarsiz tizimni tekshirish uchun istalgan avtomobil raqamini kiritib kirish yoki chiqishni simulyatsiya qiling
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={testPlate}
              onChange={(e) => setTestPlate(e.target.value.toUpperCase())}
              placeholder="01A777AA"
              className="mg-form-input !w-32 font-mono font-bold text-center uppercase"
            />
            <button
              onClick={() => handleSimulate('ENTRY')}
              disabled={simulating}
              className="mg-btn mg-btn-primary"
            >
              <ArrowDownLeft className="w-4 h-4" />
              <span>Kirish (Entry)</span>
            </button>
            <button
              onClick={() => handleSimulate('EXIT')}
              disabled={simulating}
              className="mg-btn mg-btn-secondary"
            >
              <ArrowUpRight className="w-4 h-4" />
              <span>Chiqish (Exit)</span>
            </button>
          </div>
        </div>

        {simMsg && (
          <div className="mt-3 p-3 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] text-xs font-medium text-[var(--mg-text-primary)] flex items-center justify-between">
            <span>{simMsg}</span>
            <button onClick={() => setSimMsg(null)} className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)] cursor-pointer">✕</button>
          </div>
        )}
      </div>

      {/* Charts & Activity Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Trend Chart (2 cols) */}
        <div className="lg:col-span-2 mg-card">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-[14px] font-bold text-[var(--mg-text-primary)]">
                Oxirgi 7 Kunlik Tushum Dinamikasi
              </h3>
              <p className="text-xs text-[var(--mg-text-secondary)] mt-0.5">
                Kunlik daromad grafigi (so'm hisobida)
              </p>
            </div>
            <span className="mg-badge mg-badge-gray">
              UZS
            </span>
          </div>

          <div className="h-64 w-full">
            {revenueTrends.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueTrends}>
                  <defs>
                    <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--mg-chart-series-1)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--mg-chart-series-1)" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--mg-border)" opacity={0.6} />
                  <XAxis dataKey="date" stroke="var(--mg-text-muted)" fontSize={11} />
                  <YAxis
                    stroke="var(--mg-text-muted)"
                    fontSize={11}
                    tickFormatter={(val) => `${(val / 1000).toFixed(0)}k`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--mg-surface)',
                      borderColor: 'var(--mg-border)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: 'var(--mg-text-primary)',
                      boxShadow: 'var(--mg-shadow)',
                    }}
                    formatter={(val: any) => [`${Number(val).toLocaleString()} so'm`, "Tushum"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="var(--mg-chart-series-1)"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorRev)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-[var(--mg-text-muted)]">
                Grafik ma'lumotlari shakllanmoqda...
              </div>
            )}
          </div>
        </div>

        {/* Live Activity Feed (1 col) */}
        <div className="mg-card flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[14px] font-bold text-[var(--mg-text-primary)]">
              Oxirgi Harakatlar
            </h3>
            <span className="w-2 h-2 rounded-full bg-[var(--mg-success)] animate-pulse" />
          </div>

          <div className="space-y-2.5 flex-1 overflow-y-auto max-h-72 pr-1">
            {stats?.recent_activity && stats.recent_activity.length > 0 ? (
              stats.recent_activity.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] flex items-center justify-between transition-all hover:border-[var(--mg-text-muted)]"
                >
                  <div className="space-y-1">
                    <PlateBadge plate={item.plate_number} size="sm" />
                    <div className="text-[10.5px] text-[var(--mg-text-muted)] flex items-center gap-1 mt-1">
                      <Clock className="w-3 h-3" />
                      <span>
                        {new Date(item.entry_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {item.duration_min > 0 && <span>• {item.duration_min} daq</span>}
                    </div>
                  </div>

                  <div className="text-right">
                    <span
                      className={`mg-badge ${
                        item.status === 'ACTIVE'
                          ? 'mg-badge-warning'
                          : 'mg-badge-success'
                      }`}
                    >
                      {item.status === 'ACTIVE' ? 'Ichkarida' : 'Chiqib ketgan'}
                    </span>
                    {item.final_fee > 0 && (
                      <div className="text-xs font-bold text-[var(--mg-text-primary)] mt-1">
                        {item.final_fee.toLocaleString()} so'm
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-10 text-xs text-[var(--mg-text-muted)]">
                Hozircha faoliyat qayd etilmadi
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
