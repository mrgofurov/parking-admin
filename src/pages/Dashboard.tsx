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

  // Auto update when live websocket event arrives
  useEffect(() => {
    if (lastEvent) {
      fetchDashboardData();
    }
  }, [lastEvent]);

  const handleSimulate = async (direction: 'ENTRY' | 'EXIT') => {
    setSimulating(true);
    setSimMsg(null);
    try {
      const res = await api.post('/anpr/simulate', {
        plate_number: testPlate,
        direction,
      });
      setSimMsg(res.data.message);
      fetchDashboardData();
    } catch (err: any) {
      setSimMsg(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setSimulating(false);
    }
  };

  if (loading && !stats) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded-lg w-1/4"></div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-slate-200 dark:bg-slate-800 rounded-2xl"></div>
          ))}
        </div>
      </div>
    );
  }

  const occupancyPercent = stats
    ? Math.min(100, Math.round((stats.occupied_spaces / Math.max(1, stats.total_spaces)) * 100))
    : 0;

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Page Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Asosiy Boshqaruv Paneli
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Real vaqt rejimidagi to'xtash joyi statistikasi va jonli ma'lumotlar
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={fetchDashboardData}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1.5 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Yangilash</span>
          </button>
          <button
            onClick={onNavigateToLive}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 flex items-center space-x-1.5 transition-all"
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Jonli Monitorga O'tish</span>
          </button>
        </div>
      </div>

      {/* KPI Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Vehicles Inside */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Ichkaridagi Mashinalar</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Car className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-2xl font-black text-slate-900 dark:text-white">
              {stats?.vehicles_inside || 0}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              umumiy {stats?.total_spaces || 100} ta joydan
            </span>
          </div>
          {/* Progress Bar */}
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                occupancyPercent > 85 ? 'bg-rose-500' : occupancyPercent > 60 ? 'bg-amber-500' : 'bg-indigo-600'
              }`}
              style={{ width: `${occupancyPercent}%` }}
            ></div>
          </div>
        </div>

        {/* Card 2: Today Revenue (UZS) */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Bugungi Tushum (UZS)</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-2xl font-black text-slate-900 dark:text-white">
              {(stats?.today_revenue || 0).toLocaleString()} <span className="text-xs font-normal text-slate-500">so'm</span>
            </span>
          </div>
          <div className="mt-3 flex items-center text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold space-x-1">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>Naqd, Karta va QR to'lovlar</span>
          </div>
        </div>

        {/* Card 3: Available Spaces */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Bo'sh Joylar</span>
            <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <ParkingSquare className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {stats?.available_spaces || 0}
            </span>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
              {100 - occupancyPercent}% bo'sh
            </span>
          </div>
          <div className="mt-3 text-[11px] text-slate-400">
            Jami sig'im: {stats?.total_spaces || 100} avtomobil
          </div>
        </div>

        {/* Card 4: Average Duration */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">O'rtacha To'xtash Vaqti</span>
            <div className="w-9 h-9 rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-2xl font-black text-slate-900 dark:text-white">
              {Math.round(stats?.avg_duration_min || 0)} <span className="text-xs font-normal text-slate-500">daqiqa</span>
            </span>
            <span className="text-xs text-slate-400">
              Bugun kirgan: {stats?.today_total_vehicles || 0}
            </span>
          </div>
          <div className="mt-3 text-[11px] text-slate-400">
            Standart tarif: 15 daq bepul
          </div>
        </div>
      </div>

      {/* Quick ANPR Simulator & Interactive Test Box */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-indigo-900/40 via-purple-900/30 to-slate-900/60 border border-indigo-500/20 backdrop-blur-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Tezkor ANPR Kamera Simulyatori (Virtual Gate)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Kameralarsiz tizimni tekshirish uchun istalgan avtomobil raqamini kiritib kirish yoki chiqishni simulyatsiya qiling
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <input
              type="text"
              value={testPlate}
              onChange={(e) => setTestPlate(e.target.value.toUpperCase())}
              placeholder="01A777AA"
              className="w-36 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-xs font-bold tracking-wider text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              onClick={() => handleSimulate('ENTRY')}
              disabled={simulating}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/20 flex items-center space-x-1 transition-all disabled:opacity-50"
            >
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>Kirish (Entry)</span>
            </button>
            <button
              onClick={() => handleSimulate('EXIT')}
              disabled={simulating}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-600/20 flex items-center space-x-1 transition-all disabled:opacity-50"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>Chiqish (Exit)</span>
            </button>
          </div>
        </div>

        {simMsg && (
          <div className="mt-3 p-2.5 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 text-xs font-medium flex items-center justify-between">
            <span>{simMsg}</span>
            <button onClick={() => setSimMsg(null)} className="text-slate-400 hover:text-white">✕</button>
          </div>
        )}
      </div>

      {/* Charts & Activity Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Trend Chart (2 cols) */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Oxirgi 7 Kunlik Tushum Dinamikasi</h3>
              <p className="text-xs text-slate-400">Kunlik daromad grafigi (so'm hisobida)</p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
              UZS
            </span>
          </div>

          <div className="h-64 w-full">
            {revenueTrends.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueTrends}>
                  <defs>
                    <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={11}
                    tickFormatter={(val) => `${(val / 1000).toFixed(0)}k`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#fff',
                    }}
                    formatter={(val: any) => [`${Number(val).toLocaleString()} so'm`, "Tushum"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorRev)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Grafik ma'lumotlari shakllanmoqda...
              </div>
            )}
          </div>
        </div>

        {/* Live Activity Feed (1 col) */}
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Oxirgi Harakatlar</h3>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto max-h-72 pr-1">
            {stats?.recent_activity && stats.recent_activity.length > 0 ? (
              stats.recent_activity.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50 flex items-center justify-between transition-all hover:border-slate-300 dark:hover:border-slate-600"
                >
                  <div className="space-y-1">
                    <PlateBadge plate={item.plate_number} size="sm" />
                    <div className="text-[10px] text-slate-400 flex items-center space-x-1">
                      <Clock className="w-3 h-3" />
                      <span>
                        {new Date(item.entry_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {item.duration_min > 0 && <span>• {item.duration_min} daq</span>}
                    </div>
                  </div>

                  <div className="text-right">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        item.status === 'ACTIVE'
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                      }`}
                    >
                      {item.status === 'ACTIVE' ? 'Ichkarida' : 'Chiqib ketgan'}
                    </span>
                    {item.final_fee > 0 && (
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1">
                        {item.final_fee.toLocaleString()} so'm
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-10 text-xs text-slate-400">
                Hozircha faoliyat qayd etilmadi
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
