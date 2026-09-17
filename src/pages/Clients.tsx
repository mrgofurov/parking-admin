import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Client, DiscountType } from '../types';
import { PlateBadge } from '../components/common/PlateBadge';
import {
  UserPlus,
  Search,
  Edit2,
  Trash2,
  X,
  Gift,
} from 'lucide-react';

export const Clients: React.FC = () => {
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  // Form
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('FREE_1H');
  const [discountValue, setDiscountValue] = useState(0);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchClients = async () => {
    setLoading(true);
    try {
      const res = await api.get('/clients');
      if (res.data.success) {
        setClients(res.data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClients();
  }, []);

  const handleOpenAdd = () => {
    setEditingClient(null);
    setFullName('');
    setPhone('+998');
    setPlateNumber('');
    setDiscountType('FREE_1H');
    setDiscountValue(0);
    setNotes('');
    setShowModal(true);
  };

  const handleOpenEdit = (c: Client) => {
    setEditingClient(c);
    setFullName(c.full_name);
    setPhone(c.phone);
    setPlateNumber(c.plate_number);
    setDiscountType(c.discount_type);
    setDiscountValue(c.discount_value);
    setNotes(c.notes);
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Mijozni o'chirishni tasdiqlaysizmi?")) return;
    try {
      await api.delete(`/clients/${id}`);
      fetchClients();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Xatolik yuz berdi');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        full_name: fullName,
        phone,
        plate_number: plateNumber.toUpperCase().replace(/\s/g, ''),
        discount_type: discountType,
        discount_value: Number(discountValue),
        notes,
        active: true,
      };

      if (editingClient) {
        await api.put(`/clients/${editingClient.id}`, payload);
      } else {
        await api.post('/clients', payload);
      }

      setShowModal(false);
      fetchClients();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Saqlashda xatolik');
    } finally {
      setSaving(false);
    }
  };

  const filteredClients = clients.filter(
    (c) =>
      c.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      c.plate_number?.toLowerCase().includes(search.toLowerCase()) ||
      c.phone?.includes(search)
  );

  const getDiscountBadge = (type: DiscountType, val: number) => {
    switch (type) {
      case 'FREE_100':
        return { label: '100% Bepul (VIP / Rahbar)', cls: 'mg-badge-success' };
      case 'FREE_1H':
        return { label: '1 Soat Bepul', cls: 'mg-badge-info' };
      case 'FREE_3H':
        return { label: '3 Soat Bepul', cls: 'mg-badge-purple' };
      case 'PERCENT':
        return { label: `${val}% Chegirma`, cls: 'mg-badge-warning' };
      default:
        return { label: 'Chegirma yo\'q', cls: 'mg-badge-gray' };
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--mg-text-primary)]">
            Doimiy Mijozlar & Chegirmalar
          </h1>
          <p className="text-xs text-[var(--mg-text-secondary)] mt-1">
            Avtomobil raqamiga biriktirilgan maxsus chegirmalar va VIP mijozlar ro'yxati
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="mg-btn mg-btn-primary self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          <span>Yangi Mijoz Qo'shish</span>
        </button>
      </div>

      {/* Clients Table Card */}
      <div className="mg-table-card">
        {/* Table Toolbar */}
        <div className="mg-table-toolbar">
          <div className="mg-table-search flex-1 max-w-md">
            <Search className="w-4 h-4 text-[var(--mg-text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Mijoz ismi, telefon raqami yoki avtomobil raqami bo'yicha qidirish..."
            />
          </div>
          <span className="text-xs text-[var(--mg-text-secondary)] font-medium">
            Jami: {filteredClients.length} ta mijoz
          </span>
        </div>

        {/* Table */}
        <div className="mg-table-wrap">
          <table className="mg-table">
            <thead>
              <tr>
                <th>Avtomobil Raqami</th>
                <th>Mijoz Ismi</th>
                <th>Telefon</th>
                <th>Chegirma / Imtiyoz</th>
                <th>Izoh</th>
                <th className="text-right">Amallar</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[var(--mg-text-muted)]">
                    Yuklanmoqda...
                  </td>
                </tr>
              ) : filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[var(--mg-text-muted)]">
                    Mijozlar topilmadi
                  </td>
                </tr>
              ) : (
                filteredClients.map((c) => {
                  const badge = getDiscountBadge(c.discount_type, c.discount_value);
                  return (
                    <tr key={c.id}>
                      <td>
                        <PlateBadge plate={c.plate_number} size="sm" />
                      </td>
                      <td className="font-bold text-[var(--mg-text-primary)]">
                        {c.full_name}
                      </td>
                      <td className="text-[var(--mg-text-secondary)] font-mono text-xs">
                        {c.phone || '—'}
                      </td>
                      <td>
                        <span className={`mg-badge ${badge.cls}`}>
                          <Gift className="w-3 h-3" />
                          <span>{badge.label}</span>
                        </span>
                      </td>
                      <td className="text-[var(--mg-text-muted)] text-[12px]">
                        {c.notes || '—'}
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleOpenEdit(c)}
                            className="mg-btn mg-btn-ghost mg-btn-icon !w-8 !h-8"
                            title="Tahrirlash"
                          >
                            <Edit2 className="w-4 h-4 text-[var(--mg-text-secondary)]" />
                          </button>
                          <button
                            onClick={() => handleDelete(c.id)}
                            className="mg-btn mg-btn-ghost mg-btn-icon !w-8 !h-8 hover:text-[var(--mg-danger)]"
                            title="O'chirish"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD / EDIT CLIENT MODAL */}
      {showModal && (
        <div className="mg-modal-overlay animate-in fade-in duration-150">
          <div className="mg-modal w-full max-w-md">
            <div className="mg-modal-header">
              <h3 className="mg-modal-title">
                {editingClient ? 'Mijoz Ma\'lumotlarini Tahrirlash' : 'Yangi Mijoz & Avtomobil Biriktirish'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="mg-modal-body space-y-4 text-xs">
                <div className="mg-form-group">
                  <label className="mg-form-label">
                    Mijoz To'liq Ismi (F.I.O) <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Masalan: Sardor Aliyev"
                    className="mg-form-input"
                  />
                </div>

                <div className="mg-form-group">
                  <label className="mg-form-label">
                    Avtomobil Davlat Raqami <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                    placeholder="01A777AA"
                    className="mg-form-input font-mono font-bold uppercase text-center"
                  />
                </div>

                <div className="mg-form-group">
                  <label className="mg-form-label">
                    Telefon Raqami
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+998 90 123 45 67"
                    className="mg-form-input"
                  />
                </div>

                <div className="mg-form-group">
                  <label className="mg-form-label">
                    Chegirma / Imtiyoz Turi
                  </label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as DiscountType)}
                    className="mg-form-input"
                  >
                    <option value="FREE_1H">1 Soat Bepul (+60 daqiqa bepul vaqt)</option>
                    <option value="FREE_3H">3 Soat Bepul (+180 daqiqa bepul vaqt)</option>
                    <option value="FREE_100">100% Bepul (VIP / Xodim / Rahbariyat)</option>
                    <option value="PERCENT">Foizli Chegirma (%)</option>
                    <option value="NONE">Chegirma yo'q</option>
                  </select>
                </div>

                {discountType === 'PERCENT' && (
                  <div className="mg-form-group">
                    <label className="mg-form-label">
                      Chegirma Foizi (%)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(Number(e.target.value))}
                      className="mg-form-input"
                    />
                  </div>
                )}

                <div className="mg-form-group">
                  <label className="mg-form-label">
                    Izoh yoki Lavozim
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Masalan: Bino ijarachisi, bosh muhandis..."
                    className="mg-form-input"
                  />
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
