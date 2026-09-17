import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Branch, User } from '../types';
import {
  Settings as SettingsIcon,
  Building,
  Users,
  Save,
  Plus,
  Trash2,
  Lock,
  CheckCircle2,
  X,
} from 'lucide-react';

export const Settings: React.FC = () => {
  const [branch, setBranch] = useState<Branch | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Branch form
  const [branchName, setBranchName] = useState('');
  const [address, setAddress] = useState('');
  const [totalSpaces, setTotalSpaces] = useState(100);
  const [savingBranch, setSavingBranch] = useState(false);
  const [branchSuccess, setBranchSuccess] = useState(false);

  // New User modal
  const [showUserModal, setShowUserModal] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState<'ADMIN' | 'OPERATOR'>('OPERATOR');
  const [savingUser, setSavingUser] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [bRes, uRes] = await Promise.all([
        api.get('/settings/branch'),
        api.get('/users'),
      ]);
      if (bRes.data.success) {
        setBranch(bRes.data.data);
        setBranchName(bRes.data.data.name);
        setAddress(bRes.data.data.address);
        setTotalSpaces(bRes.data.data.total_spaces);
      }
      if (uRes.data.success) {
        setUsers(uRes.data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSaveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBranch(true);
    setBranchSuccess(false);
    try {
      await api.put('/settings/branch', {
        name: branchName,
        address,
        total_spaces: Number(totalSpaces),
      });
      setBranchSuccess(true);
      setTimeout(() => setBranchSuccess(false), 3000);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Saqlashda xatolik');
    } finally {
      setSavingBranch(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    try {
      await api.post('/users', {
        username: newUsername,
        password: newPassword,
        full_name: newFullName,
        role: newRole,
      });
      setShowUserModal(false);
      setNewUsername('');
      setNewPassword('');
      setNewFullName('');
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Xatolik');
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (!confirm('Foydalanuvchini o\'chirishni tasdiqlaysizmi?')) return;
    try {
      await api.delete(`/users/${id}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Xatolik');
    }
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--mg-text-primary)]">
          Tizim Sozlamalari & Foydalanuvchilar
        </h1>
        <p className="text-xs text-[var(--mg-text-secondary)] mt-1">
          Avtoturargoh sig'imi, filial manzili va xodimlar kirish huquqlari
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Branch Settings */}
        <div className="mg-card p-6 space-y-5">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--mg-surface-2)] flex items-center justify-center text-[var(--mg-text-primary)]">
              <Building className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-bold text-[var(--mg-text-primary)]">
              Avtoturargoh Filiali Sozlamalari
            </h2>
          </div>

          <form onSubmit={handleSaveBranch} className="space-y-4">
            <div className="mg-form-group">
              <label className="mg-form-label">
                Filial Nomi
              </label>
              <input
                type="text"
                required
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                className="mg-form-input"
              />
            </div>

            <div className="mg-form-group">
              <label className="mg-form-label">
                Filial Manzili
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="mg-form-input"
              />
            </div>

            <div className="mg-form-group">
              <label className="mg-form-label">
                Umumiy Sig'im (To'xtash O'rinlari Soni)
              </label>
              <input
                type="number"
                min="10"
                value={totalSpaces}
                onChange={(e) => setTotalSpaces(Number(e.target.value))}
                className="mg-form-input font-bold"
              />
            </div>

            {branchSuccess && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Sozlamalar muvaffaqiyatli yangilandi!</span>
              </div>
            )}

            <button
              type="submit"
              disabled={savingBranch}
              className="mg-btn mg-btn-primary w-full sm:w-auto text-xs"
            >
              <Save className="w-4 h-4 mr-2" />
              <span>{savingBranch ? 'Saqlanmoqda...' : 'O\'zgarishlarni Saqlash'}</span>
            </button>
          </form>
        </div>

        {/* Users Management */}
        <div className="mg-card p-6 space-y-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-lg bg-[var(--mg-surface-2)] flex items-center justify-center text-[var(--mg-text-primary)]">
                  <Users className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-bold text-[var(--mg-text-primary)]">
                  Foydalanuvchilar & Operatorlar
                </h2>
              </div>

              <button
                onClick={() => setShowUserModal(true)}
                className="mg-btn mg-btn-secondary text-xs"
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                <span>Yangi Foydalanuvchi</span>
              </button>
            </div>

            <div className="space-y-2">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="p-3.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-semibold text-[var(--mg-text-primary)]">
                      {u.full_name || u.username}
                    </div>
                    <div className="text-[11px] text-[var(--mg-text-secondary)] mt-0.5">
                      Login: <span className="font-mono text-[var(--mg-text-primary)]">{u.username}</span> • Rol:{' '}
                      <span className="mg-badge mg-badge-neutral text-[10px] ml-1">{u.role}</span>
                    </div>
                  </div>

                  {u.username !== 'admin' && (
                    <button
                      onClick={() => handleDeleteUser(u.id)}
                      className="p-2 rounded-lg text-[var(--mg-text-muted)] hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                      title="O'chirish"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* USER MODAL */}
      {showUserModal && (
        <div className="mg-modal-overlay">
          <div className="mg-modal max-w-md w-full p-6 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-[var(--mg-border)] pb-3 mb-4">
              <h3 className="text-base font-bold text-[var(--mg-text-primary)]">
                Yangi Foydalanuvchi Qo'shish
              </h3>
              <button
                onClick={() => setShowUserModal(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--mg-text-secondary)] hover:bg-[var(--mg-surface-2)] hover:text-[var(--mg-text-primary)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
              <div className="mg-form-group">
                <label className="mg-form-label">
                  To'liq Ism (F.I.O) *
                </label>
                <input
                  type="text"
                  required
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="Operator Ismi"
                  className="mg-form-input"
                />
              </div>

              <div className="mg-form-group">
                <label className="mg-form-label">
                  Login (Username) *
                </label>
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="operator2"
                  className="mg-form-input"
                />
              </div>

              <div className="mg-form-group">
                <label className="mg-form-label">
                  Parol *
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mg-form-input"
                />
              </div>

              <div className="mg-form-group">
                <label className="mg-form-label">
                  Roli
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as any)}
                  className="mg-form-input"
                >
                  <option value="OPERATOR">Operator (Kassir)</option>
                  <option value="ADMIN">Administrator (To'liq huquq)</option>
                </select>
              </div>

              <div className="pt-3 flex items-center space-x-3">
                <button
                  type="button"
                  onClick={() => setShowUserModal(false)}
                  className="mg-btn mg-btn-secondary flex-1"
                >
                  Bekor Qilish
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="mg-btn mg-btn-primary flex-1"
                >
                  {savingUser ? 'Saqlanmoqda...' : 'Foydalanuvchi Yaratish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
