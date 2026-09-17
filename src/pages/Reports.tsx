import React, { useState, useEffect } from 'react';
import api from '../api/client';
import {
  BarChart3,
  Download,
  Calendar,
  DollarSign,
  Car,
  Clock,
  TrendingUp,
  RefreshCw,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';

export const Reports: React.FC = () => {
  const [days, setDays] = useState(7);
  const [trends, setTrends] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const [tRes, sRes] = await Promise.all([
        api.get(`/reports/revenue?days=${days}`),
        api.get('/reports/dashboard'),
      ]);
      if (tRes.data.success) setTrends(tRes.data.data || []);
      if (sRes.data.success) setStats(sRes.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [days]);

  const handleExportCSV = () => {
    if (trends.length === 0) return;
    let csvContent = 'data:text/csv;charset=utf-8,Sana,Daromad (UZS),Mashinalar Soni\n';
    trends.forEach((row) => {
      csvContent += `${row.date},${row.total},${row.count}\n`;
    });
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `smart_parking_hisobot_${days}kun.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const totalPeriodRevenue = trends.reduce((acc, curr) => acc + (curr.total || 0), 0);
  const totalPeriodVehicles = trends.reduce((acc, curr) => acc + (curr.count || 0), 0);

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Moliyaviy & Harakat Hisoboti
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            To'lovlar tushumi, mashinalar oqimi va davomiylik bo'yicha batafsil tahlil
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <div className="flex items-center bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-1">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  days === d
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {d} kun
              </button>
            ))}
          </div>

          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-indigo-600/20 flex items-center space-x-1.5 transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV Eksport</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs font-semibold text-slate-400 mb-1">Davr Tushumi ({days} kun)</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {totalPeriodRevenue.toLocaleString()} <span className="text-xs font-normal text-slate-500">so'm</span>
          </div>
          <div className="text-[11px] text-emerald-500 font-semibold mt-2">UZS valyutasida</div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs font-semibold text-slate-400 mb-1">To'lagan Avtomobillar</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {totalPeriodVehicles} <span className="text-xs font-normal text-slate-500">ta mashina</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-2">Muvaffaqiyatli chiqishlar</div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs font-semibold text-slate-400 mb-1">O'rtacha To'xtash Vaqti</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {Math.round(stats?.avg_duration_min || 0)} <span className="text-xs font-normal text-slate-500">daqiqa</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-2">Umumiy tizim bo'yicha</div>
        </div>
      </div>

      {/* Big Chart */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-6">
          Kunlik Daromad Taqsimoti (UZS)
        </h3>

        <div className="h-80 w-full">
          {trends.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trends}>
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
                  formatter={(val: any) => [`${Number(val).toLocaleString()} so'm`, 'Tushum']}
                />
                <Bar dataKey="total" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              Ma'lumotlar mavjud emas
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
