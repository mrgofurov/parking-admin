import React, { useState, useEffect } from 'react';
import api from '../api/client';
import {
  Download,
  Calendar,
  DollarSign,
  Car,
  Clock,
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
    <div className="space-y-6">
      {/* Title & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--mg-text-primary)]">
            Moliyaviy & Harakat Hisoboti
          </h1>
          <p className="text-xs text-[var(--mg-text-secondary)] mt-1">
            To'lovlar tushumi, mashinalar oqimi va davomiylik bo'yicha batafsil tahlil
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center bg-[var(--mg-surface-2)] p-1 rounded-xl border border-[var(--mg-border)]">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  days === d
                    ? 'bg-[var(--mg-surface)] text-[var(--mg-text-primary)] shadow-sm font-bold'
                    : 'text-[var(--mg-text-secondary)] hover:text-[var(--mg-text-primary)]'
                }`}
              >
                {d} kun
              </button>
            ))}
          </div>

          <button
            onClick={handleExportCSV}
            className="mg-btn mg-btn-primary text-xs"
          >
            <Download className="w-4 h-4 mr-1.5" />
            <span>CSV Eksport</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="mg-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--mg-text-secondary)]">Davr Tushumi ({days} kun)</span>
            <div className="w-8 h-8 rounded-lg bg-[var(--mg-surface-2)] flex items-center justify-center text-[var(--mg-text-secondary)]">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[var(--mg-text-primary)] mt-3">
            {totalPeriodRevenue.toLocaleString()} <span className="text-xs font-normal text-[var(--mg-text-secondary)]">so'm</span>
          </div>
          <div className="mt-2">
            <span className="mg-badge mg-badge-success text-[10px]">UZS valyutasida</span>
          </div>
        </div>

        <div className="mg-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--mg-text-secondary)]">To'lagan Avtomobillar</span>
            <div className="w-8 h-8 rounded-lg bg-[var(--mg-surface-2)] flex items-center justify-center text-[var(--mg-text-secondary)]">
              <Car className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[var(--mg-text-primary)] mt-3">
            {totalPeriodVehicles} <span className="text-xs font-normal text-[var(--mg-text-secondary)]">ta mashina</span>
          </div>
          <div className="text-[11px] text-[var(--mg-text-secondary)] mt-2">Muvaffaqiyatli chiqishlar</div>
        </div>

        <div className="mg-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--mg-text-secondary)]">O'rtacha To'xtash Vaqti</span>
            <div className="w-8 h-8 rounded-lg bg-[var(--mg-surface-2)] flex items-center justify-center text-[var(--mg-text-secondary)]">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[var(--mg-text-primary)] mt-3">
            {Math.round(stats?.avg_duration_min || 0)} <span className="text-xs font-normal text-[var(--mg-text-secondary)]">daqiqa</span>
          </div>
          <div className="text-[11px] text-[var(--mg-text-secondary)] mt-2">Umumiy tizim bo'yicha</div>
        </div>
      </div>

      {/* Big Chart */}
      <div className="mg-card p-6">
        <h3 className="text-sm font-bold text-[var(--mg-text-primary)] mb-6">
          Kunlik Daromad Taqsimoti (UZS)
        </h3>

        <div className="h-80 w-full">
          {trends.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--mg-border)" vertical={false} />
                <XAxis dataKey="date" stroke="var(--mg-text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="var(--mg-text-muted)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `${(val / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--mg-surface)',
                    borderColor: 'var(--mg-border)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: 'var(--mg-text-primary)',
                    boxShadow: 'var(--mg-shadow-md)',
                  }}
                  itemStyle={{ color: 'var(--mg-text-primary)' }}
                  labelStyle={{ color: 'var(--mg-text-secondary)', fontWeight: 600 }}
                  formatter={(val: any) => [`${Number(val).toLocaleString()} so'm`, 'Tushum']}
                />
                <Bar dataKey="total" fill="var(--mg-chart-series-1, #2a78d6)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-[var(--mg-text-secondary)]">
              Ma'lumotlar mavjud emas
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

