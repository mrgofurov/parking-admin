import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Tariff } from '../types';
import { Tag, Plus, Edit2, Trash2, X } from 'lucide-react';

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
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--mg-text-primary)]">
            Tariflar & Narxlar Tizimi
          </h1>
          <p className="text-xs text-[var(--mg-text-secondary)] mt-1">
            To'xtash vaqti uchun UZS (so'm) valyutasida soatlik va kunlik narx qoidalari
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="mg-btn mg-btn-primary self-start sm:self-auto"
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
            className={`mg-card flex flex-col justify-between relative ${
              t.is_default ? 'ring-2 ring-[var(--mg-accent)]' : ''
            }`}
          >
            {t.is_default && (
              <span className="absolute top-4 right-4 mg-badge mg-badge-purple uppercase tracking-wider font-bold">
                Asosiy Tarif
              </span>
            )}

            <div>
              <div className="w-10 h-10 rounded-xl bg-[var(--mg-surface-2)] text-[var(--mg-text-primary)] border border-[var(--mg-border)] flex items-center justify-center mb-4">
                <Tag className="w-5 h-5" />
              </div>

              <h3 className="font-bold text-base text-[var(--mg-text-primary)] mb-2">{t.name}</h3>

              <div className="space-y-2 text-xs py-2 text-[var(--mg-text-secondary)]">
                <div className="flex justify-between py-1.5 border-b border-[var(--mg-border)]">
                  <span>Bepul vaqt:</span>
                  <span className="font-bold text-[var(--mg-success)]">{t.free_minutes} daqiqa</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[var(--mg-border)]">
                  <span>Soatlik narx:</span>
                  <span className="font-bold text-[var(--mg-text-primary)]">
                    {t.hourly_price.toLocaleString()} so'm/soat
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span>Kunlik maksimal chegara:</span>
                  <span className="font-bold text-[var(--mg-text-primary)]">
                    {t.daily_max_price.toLocaleString()} so'm
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3 mt-3 border-t border-[var(--mg-border)] flex items-center justify-end gap-1">
              <button
                onClick={() => handleOpenEdit(t)}
                className="mg-btn mg-btn-ghost mg-btn-icon !w-8 !h-8"
                title="Tahrirlash"
              >
                <Edit2 className="w-4 h-4 text-[var(--mg-text-secondary)]" />
              </button>
              {!t.is_default && (
                <button
                  onClick={() => handleDelete(t.id)}
                  className="mg-btn mg-btn-ghost mg-btn-icon !w-8 !h-8 hover:text-[var(--mg-danger)]"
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
        <div className="mg-modal-overlay animate-in fade-in duration-150">
          <div className="mg-modal w-full max-w-md">
            <div className="mg-modal-header">
              <h3 className="mg-modal-title">
                {editingTariff ? 'Tarifni Tahrirlash' : 'Yangi Tarif Qo\'shish'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="mg-modal-body space-y-4 text-xs">
                <div className="mg-form-group">
                  <label className="mg-form-label">
                    Tarif Nomi <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Standart Tarif"
                    className="mg-form-input"
                  />
                </div>

                <div className="mg-form-group">
                  <label className="mg-form-label">
                    Dastlabki Bepul Daqiqalar (Free Minutes)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={freeMinutes}
                    onChange={(e) => setFreeMinutes(Number(e.target.value))}
                    className="mg-form-input font-bold"
                  />
                  <p className="text-[11px] text-[var(--mg-text-muted)] mt-0.5">Ushbu vaqt oralig'ida chiqsa to'lov olinmaydi</p>
                </div>

                <div className="mg-form-group">
                  <label className="mg-form-label">
                    Soatlik Narx (UZS / soat)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={hourlyPrice}
                    onChange={(e) => setHourlyPrice(Number(e.target.value))}
                    className="mg-form-input font-bold"
                  />
                </div>

                <div className="mg-form-group">
                  <label className="mg-form-label">
                    Kunlik Maksimal Chegara (UZS)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={dailyMaxPrice}
                    onChange={(e) => setDailyMaxPrice(Number(e.target.value))}
                    className="mg-form-input font-bold"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="isDefault"
                    checked={isDefault}
                    onChange={(e) => setIsDefault(e.target.checked)}
                    className="rounded border-[var(--mg-border)] text-[var(--mg-accent)] w-4 h-4 cursor-pointer"
                  />
                  <label htmlFor="isDefault" className="text-xs text-[var(--mg-text-primary)] font-medium cursor-pointer">
                    Standart (Asosiy) tarif sifatida belgilash
                  </label>
                </div>
              </div>

              <div className="mg-modal-footer">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="mg-btn mg-btn-secondary"
                >
                  Bekor Qilish
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="mg-btn mg-btn-primary"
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
