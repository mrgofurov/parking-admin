import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Tariff } from '../types';
import { Tag, Plus, Edit2, Trash2, CheckCircle2, ShieldCheck, X } from 'lucide-react';

export const Tariffs: React.FC = () => {
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [editingTariff, setEditingTariff] = useState<Tariff | null>(null);

  // Form
  const [name, setName] = useState('');
  const [freeMinutes, setFreeMinutes] = useState(15);
  const [hourlyPrice, setHourlyPrice] = useState(5000);
  const [dailyMaxPrice, setDailyMaxPrice] = useState(60000);
  const [isDefault, setIsDefault] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchTariffs = async () => {
    setLoading(true);
    try {
      const res = await api.get('/tariffs');
      if (res.data.success) {
        setTariffs(res.data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTariffs();
  }, []);

  const handleOpenAdd = () => {
    setEditingTariff(null);
    setName('Yangi Standart Tarif');
    setFreeMinutes(15);
    setHourlyPrice(5000);
    setDailyMaxPrice(60000);
    setIsDefault(false);
    setShowModal(true);
  };

  const handleOpenEdit = (t: Tariff) => {
    setEditingTariff(t);
    setName(t.name);
    setFreeMinutes(t.free_minutes);
    setHourlyPrice(t.hourly_price);
    setDailyMaxPrice(t.daily_max_price);
    setIsDefault(t.is_default);
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Tarifni o\'chirishni tasdiqlaysizmi?')) return;
    try {
      await api.delete(`/tariffs/${id}`);
      fetchTariffs();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Xatolik');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        free_minutes: Number(freeMinutes),
        hourly_price: Number(hourlyPrice),
        daily_max_price: Number(dailyMaxPrice),
        is_default: isDefault,
      };

      if (editingTariff) {
        await api.put(`/tariffs/${editingTariff.id}`, payload);
      } else {
        await api.post('/tariffs', payload);
      }

      setShowModal(false);
      fetchTariffs();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Saqlashda xatolik');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Tariflar & Narxlar Tizimi
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            To'xtash vaqti uchun UZS (so'm) valyutasida soatlik va kunlik narx qoidalari
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-indigo-600/25 flex items-center space-x-2 transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Yangi Tarif Yaratish</span>
        </button>
      </div>

      {/* Tariffs Grid Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {tariffs.map((t) => (
          <div
            key={t.id}
            className={`p-6 rounded-3xl bg-white dark:bg-slate-900 border transition-all flex flex-col justify-between relative shadow-sm ${
              t.is_default
                ? 'border-indigo-500 ring-2 ring-indigo-500/20 shadow-indigo-500/10'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            {t.is_default && (
              <span className="absolute top-4 right-4 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-100 text-indigo-600 dark:bg-indigo-900/50 dark:text-indigo-400">
                Asosiy Tarif
              </span>
            )}

            <div>
              <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
                <Tag className="w-5 h-5" />
              </div>

              <h3 className="font-bold text-base text-slate-900 dark:text-white mb-2">{t.name}</h3>

              <div className="space-y-2 text-xs py-2 text-slate-600 dark:text-slate-300">
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400">Bepul vaqt:</span>
                  <span className="font-bold text-emerald-500">{t.free_minutes} daqiqa</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400">Soatlik narx:</span>
                  <span className="font-black text-slate-900 dark:text-white">
                    {t.hourly_price.toLocaleString()} so'm/soat
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-400">Kunlik maksimal chegara:</span>
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    {t.daily_max_price.toLocaleString()} so'm
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end space-x-2">
              <button
                onClick={() => handleOpenEdit(t)}
                className="p-2 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Tahrirlash"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              {!t.is_default && (
                <button
                  onClick={() => handleDelete(t.id)}
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                  title="O'chirish"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* CREATE / EDIT TARIFF MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingTariff ? 'Tarifni Tahrirlash' : 'Yangi Tarif Qo\'shish'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tarif Nomi *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Standart Tarif"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Dastlabki Bepul Daqiqalar (Free Minutes)
                </label>
                <input
                  type="number"
                  min="0"
                  value={freeMinutes}
                  onChange={(e) => setFreeMinutes(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                />
                <p className="text-[11px] text-slate-400 mt-1">Ushbu vaqt oralig'ida chiqsa to'lov olinmaydi</p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Soatlik Narx (UZS / soat)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={hourlyPrice}
                  onChange={(e) => setHourlyPrice(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Kunlik Maksimal Chegara (UZS)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={dailyMaxPrice}
                  onChange={(e) => setDailyMaxPrice(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-bold"
                />
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <input
                  type="checkbox"
                  id="isDefault"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                />
                <label htmlFor="isDefault" className="text-xs text-slate-700 dark:text-slate-300 font-semibold cursor-pointer">
                  Standart (Asosiy) tarif sifatida belgilash
                </label>
              </div>

              <div className="pt-3 flex items-center space-x-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-3 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Bekor Qilish
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg shadow-indigo-600/25 transition-all disabled:opacity-50"
                >
                  {saving ? 'Saqlanmoqda...' : 'Saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
