import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Branch, User, UserRole } from '../types';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS, assignableRoles, canManageRole } from '../utils/roles';
import { useBranch } from '../context/BranchContext';
import {
  Settings as SettingsIcon,
  Building2,
  Users,
  Save,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  X,
  MapPin,
  Car,
  Phone,
  Shield,
  Crown,
} from 'lucide-react';

export const Settings: React.FC = () => {
  const { branches, refreshBranches } = useBranch();
  const { user: me } = useAuth();
  const roleOptions = assignableRoles(me?.role);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // -- Branch modals --
  const [showAddBranchModal, setShowAddBranchModal] = useState(false);
  const [showEditBranchModal, setShowEditBranchModal] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [branchForm, setBranchForm] = useState({ name: '', address: '', total_spaces: 100, operator_phone: '' });
  const [savingBranch, setSavingBranch] = useState(false);
  const [branchSuccess, setBranchSuccess] = useState('');

  // -- User modals --
  const [showUserModal, setShowUserModal] = useState(false);
  const [showEditUserModal, setShowEditUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('OPERATOR');
  const [newUserBranchId, setNewUserBranchId] = useState<string>('');
  const [savingUser, setSavingUser] = useState(false);

  // Edit user state
  const [editFullName, setEditFullName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('OPERATOR');
  const [editBranchId, setEditBranchId] = useState<string>('');
  const [editPassword, setEditPassword] = useState('');
  const [editActive, setEditActive] = useState(true);

  const fetchUsers = async () => {
    try {
      const uRes = await api.get('/users');
      if (uRes.data.success) {
        setUsers(uRes.data.data || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    await Promise.all([refreshBranches(), fetchUsers()]);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  // ---- BRANCH CRUD ----
  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBranch(true);
    try {
      await api.post('/branches', {
        name: branchForm.name,
        address: branchForm.address,
        total_spaces: Number(branchForm.total_spaces),
        operator_phone: branchForm.operator_phone.trim(),
      });
      setBranchSuccess('Filial muvaffaqiyatli qo\'shildi!');
      setShowAddBranchModal(false);
      setBranchForm({ name: '', address: '', total_spaces: 100, operator_phone: '' });
      await refreshBranches();
      setTimeout(() => setBranchSuccess(''), 3000);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Filial qo\'shishda xatolik');
    } finally {
      setSavingBranch(false);
    }
  };

  const handleEditBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBranch) return;
    setSavingBranch(true);
    try {
      await api.put(`/branches/${editingBranch.id}`, {
        name: branchForm.name,
        address: branchForm.address,
        total_spaces: Number(branchForm.total_spaces),
        operator_phone: branchForm.operator_phone.trim(),
      });
      setBranchSuccess('Filial yangilandi!');
      setShowEditBranchModal(false);
      setEditingBranch(null);
      await refreshBranches();
      setTimeout(() => setBranchSuccess(''), 3000);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Xatolik');
    } finally {
      setSavingBranch(false);
    }
  };

  const handleDeleteBranch = async (b: Branch) => {
    if (!confirm(`"${b.name}" filialini o'chirishni tasdiqlaysizmi? Unga biriktirilgan ma'lumotlar saqlanib qoladi.`)) return;
    try {
      await api.delete(`/branches/${b.id}`);
      await refreshBranches();
    } catch (err: any) {
      alert(err.response?.data?.message || 'O\'chirishda xatolik');
    }
  };

  const openEditBranch = (b: Branch) => {
    setEditingBranch(b);
    setBranchForm({ name: b.name, address: b.address, total_spaces: b.total_spaces, operator_phone: b.operator_phone || '' });
    setShowEditBranchModal(true);
  };

  // ---- USER CRUD ----
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    try {
      await api.post('/users', {
        username: newUsername,
        password: newPassword,
        full_name: newFullName,
        role: newRole,
        branch_id: newUserBranchId || null,
      });
      setShowUserModal(false);
      setNewUsername(''); setNewPassword(''); setNewFullName('');
      setNewRole('OPERATOR'); setNewUserBranchId('');
      await fetchUsers();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Xatolik');
    } finally {
      setSavingUser(false);
    }
  };

  const openEditUser = (u: User) => {
    setEditingUser(u);
    setEditFullName(u.full_name);
    setEditRole(u.role);
    setEditBranchId(u.branch_id || '');
    setEditPassword('');
    setEditActive(u.active);
    setShowEditUserModal(true);
  };

  const handleEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingUser(true);
    try {
      const payload: any = {
        full_name: editFullName,
        role: editRole,
        branch_id: editBranchId || null,
        active: editActive,
      };
      if (editPassword) payload.password = editPassword;
      await api.put(`/users/${editingUser.id}`, payload);
      setShowEditUserModal(false);
      setEditingUser(null);
      await fetchUsers();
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
      fetchUsers();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Xatolik');
    }
  };

  const getBranchName = (branchId?: string) => {
    if (!branchId) return null;
    return branches.find((b) => b.id === branchId)?.name || null;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="w-6 h-6 border-2 border-[var(--mg-accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--mg-text-primary)]">
          Tizim Sozlamalari
        </h1>
        <p className="text-xs text-[var(--mg-text-secondary)] mt-1">
          Filiallar boshqaruvi, xodimlar va kirish huquqlari
        </p>
      </div>

      {branchSuccess && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{branchSuccess}</span>
        </div>
      )}

      {/* ========================== BRANCHES ========================== */}
      <div className="mg-card p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--mg-surface-2)] flex items-center justify-center text-[var(--mg-accent)]">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[var(--mg-text-primary)]">Filiallar Boshqaruvi</h2>
              <p className="text-[11px] text-[var(--mg-text-muted)]">{branches.length} ta filial mavjud</p>
            </div>
          </div>
          <button
            onClick={() => { setBranchForm({ name: '', address: '', total_spaces: 100, operator_phone: '' }); setShowAddBranchModal(true); }}
            className="mg-btn mg-btn-primary text-xs"
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" />
            Yangi Filial
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {branches.map((b) => (
            <div
              key={b.id}
              className="p-4 rounded-2xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] hover:border-[var(--mg-accent)]/40 transition-all"
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <p className="text-sm font-bold text-[var(--mg-text-primary)]">{b.name}</p>
                  {b.address && (
                    <div className="flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-[var(--mg-text-muted)]" />
                      <p className="text-[11px] text-[var(--mg-text-secondary)] truncate max-w-[160px]">{b.address}</p>
                    </div>
                  )}
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => openEditBranch(b)}
                    className="p-1.5 rounded-lg text-[var(--mg-text-muted)] hover:text-[var(--mg-accent)] hover:bg-[var(--mg-accent)]/10 transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  {branches.length > 1 && (
                    <button
                      onClick={() => handleDeleteBranch(b)}
                      className="p-1.5 rounded-lg text-[var(--mg-text-muted)] hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
                <div className="flex items-center gap-1 text-[var(--mg-text-secondary)]">
                  <Car className="w-3 h-3" />
                  <span>{b.total_spaces} joy</span>
                </div>
                {b.operator_phone && (
                  <div className="flex items-center gap-1 text-[var(--mg-text-secondary)] whitespace-nowrap">
                    <Phone className="w-3 h-3" />
                    <span>{b.operator_phone}</span>
                  </div>
                )}
                <div className="flex items-center gap-1">
                  <span className="text-[var(--mg-text-muted)]">Band:</span>
                  <span className="font-semibold text-[var(--mg-text-primary)]">{b.occupied_spaces}</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[var(--mg-text-muted)]">Bo'sh:</span>
                  <span className="font-semibold text-emerald-500">{b.total_spaces - b.occupied_spaces}</span>
                </div>
              </div>

              {/* occupancy bar */}
              <div className="mt-3 h-1.5 bg-[var(--mg-border)] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[var(--mg-accent)] to-purple-500 rounded-full transition-all"
                  style={{ width: `${Math.min((b.occupied_spaces / (b.total_spaces || 1)) * 100, 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ========================== USERS ========================== */}
      <div className="mg-card p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--mg-surface-2)] flex items-center justify-center text-[var(--mg-text-primary)]">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[var(--mg-text-primary)]">Foydalanuvchilar & Operatorlar</h2>
              <p className="text-[11px] text-[var(--mg-text-muted)]">{users.length} ta xodim</p>
            </div>
          </div>
          <button
            onClick={() => { setNewRole('OPERATOR'); setShowUserModal(true); }}
            className="mg-btn mg-btn-secondary text-xs"
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            Yangi Foydalanuvchi
          </button>
        </div>

        <div className="space-y-2">
          {users.map((u) => {
            const bName = getBranchName(u.branch_id);
            return (
              <div
                key={u.id}
                className="p-3.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[var(--mg-surface)] border border-[var(--mg-border)] flex items-center justify-center font-bold text-sm text-[var(--mg-text-primary)] shrink-0">
                    {(u.full_name || u.username).charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--mg-text-primary)] truncate">
                      {u.full_name || u.username}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      <span className="text-[var(--mg-text-muted)] font-mono text-[10px]">@{u.username}</span>
                      <span className={`mg-badge text-[10px] ${u.role === 'OPERATOR' ? 'mg-badge-neutral' : 'mg-badge-primary'}`}>
                        {u.role === 'SUPERADMIN' && <Crown className="w-2.5 h-2.5 mr-0.5" />}
                        {u.role === 'ADMIN' && <Shield className="w-2.5 h-2.5 mr-0.5" />}
                        {ROLE_LABELS[u.role] || u.role}
                      </span>
                      {u.id === me?.id && (
                        <span className="mg-badge mg-badge-neutral text-[10px]">Siz</span>
                      )}
                      {bName && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-[var(--mg-accent)]/10 text-[var(--mg-accent)]">
                          <Building2 className="w-2.5 h-2.5" />
                          {bName}
                        </span>
                      )}
                      {!u.active && (
                        <span className="mg-badge mg-badge-danger text-[10px]">Bloklangan</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {u.role === 'SUPERADMIN' && (
                    <span className="text-[10px] text-[var(--mg-text-muted)] pr-1" title="Login va parol backend .env faylida">
                      .env orqali
                    </span>
                  )}
                  {u.role !== 'SUPERADMIN' && (canManageRole(me?.role, u.role) || u.id === me?.id) && (
                    <button
                      onClick={() => openEditUser(u)}
                      className="p-2 rounded-lg text-[var(--mg-text-muted)] hover:text-[var(--mg-accent)] hover:bg-[var(--mg-accent)]/10 transition-colors"
                      title="Tahrirlash"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}
                  {canManageRole(me?.role, u.role) && u.id !== me?.id && (
                    <button
                      onClick={() => handleDeleteUser(u.id)}
                      className="p-2 rounded-lg text-[var(--mg-text-muted)] hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                      title="O'chirish"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ===================== ADD BRANCH MODAL ===================== */}
      {showAddBranchModal && (
        <div className="mg-modal-overlay">
          <div className="mg-modal max-w-md w-full p-6 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-[var(--mg-border)] pb-3 mb-4">
              <h3 className="text-base font-bold text-[var(--mg-text-primary)]">Yangi Filial Qo'shish</h3>
              <button onClick={() => setShowAddBranchModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--mg-text-secondary)] hover:bg-[var(--mg-surface-2)]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateBranch} className="space-y-4 text-xs">
              <div className="mg-form-group">
                <label className="mg-form-label">Filial Nomi *</label>
                <input type="text" required value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} placeholder="Chilonzor Filiali" className="mg-form-input" />
              </div>
              <div className="mg-form-group">
                <label className="mg-form-label">Manzili</label>
                <input type="text" value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} placeholder="Toshkent sh., Chilonzor t." className="mg-form-input" />
              </div>
              <div className="mg-form-group">
                <label className="mg-form-label">Umumiy To'xtash O'rinlari</label>
                <input type="number" min="1" value={branchForm.total_spaces} onChange={(e) => setBranchForm({ ...branchForm, total_spaces: Number(e.target.value) })} className="mg-form-input font-bold" />
              </div>
              <div className="mg-form-group">
                <label className="mg-form-label">Operator telefoni</label>
                <input type="tel" maxLength={32} value={branchForm.operator_phone} onChange={(e) => setBranchForm({ ...branchForm, operator_phone: e.target.value })} placeholder="+998 90 123 45 67" className="mg-form-input" />
                <p className="mt-1 text-[11px] text-[var(--mg-text-secondary)]">Chiqish monitorida "Kirish qayd etilmagan" yozuvi tagida ko'rsatiladi. Bo'sh qoldirilsa ko'rsatilmaydi.</p>
              </div>
              <div className="pt-3 flex gap-3">
                <button type="button" onClick={() => setShowAddBranchModal(false)} className="mg-btn mg-btn-secondary flex-1">Bekor Qilish</button>
                <button type="submit" disabled={savingBranch} className="mg-btn mg-btn-primary flex-1">
                  {savingBranch ? 'Saqlanmoqda...' : 'Filial Yaratish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== EDIT BRANCH MODAL ===================== */}
      {showEditBranchModal && editingBranch && (
        <div className="mg-modal-overlay">
          <div className="mg-modal max-w-md w-full p-6 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-[var(--mg-border)] pb-3 mb-4">
              <h3 className="text-base font-bold text-[var(--mg-text-primary)]">Filialni Tahrirlash</h3>
              <button onClick={() => setShowEditBranchModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--mg-text-secondary)] hover:bg-[var(--mg-surface-2)]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleEditBranch} className="space-y-4 text-xs">
              <div className="mg-form-group">
                <label className="mg-form-label">Filial Nomi *</label>
                <input type="text" required value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} className="mg-form-input" />
              </div>
              <div className="mg-form-group">
                <label className="mg-form-label">Manzili</label>
                <input type="text" value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} className="mg-form-input" />
              </div>
              <div className="mg-form-group">
                <label className="mg-form-label">Umumiy To'xtash O'rinlari</label>
                <input type="number" min="1" value={branchForm.total_spaces} onChange={(e) => setBranchForm({ ...branchForm, total_spaces: Number(e.target.value) })} className="mg-form-input font-bold" />
              </div>
              <div className="mg-form-group">
                <label className="mg-form-label">Operator telefoni</label>
                <input type="tel" maxLength={32} value={branchForm.operator_phone} onChange={(e) => setBranchForm({ ...branchForm, operator_phone: e.target.value })} placeholder="+998 90 123 45 67" className="mg-form-input" />
                <p className="mt-1 text-[11px] text-[var(--mg-text-secondary)]">Chiqish monitorida "Kirish qayd etilmagan" yozuvi tagida ko'rsatiladi. Bo'sh qoldirilsa ko'rsatilmaydi.</p>
              </div>
              <div className="pt-3 flex gap-3">
                <button type="button" onClick={() => setShowEditBranchModal(false)} className="mg-btn mg-btn-secondary flex-1">Bekor Qilish</button>
                <button type="submit" disabled={savingBranch} className="mg-btn mg-btn-primary flex-1">
                  <Save className="w-3.5 h-3.5 mr-1.5" />
                  {savingBranch ? 'Saqlanmoqda...' : 'Saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== ADD USER MODAL ===================== */}
      {showUserModal && (
        <div className="mg-modal-overlay">
          <div className="mg-modal max-w-md w-full p-6 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-[var(--mg-border)] pb-3 mb-4">
              <h3 className="text-base font-bold text-[var(--mg-text-primary)]">Yangi Foydalanuvchi Qo'shish</h3>
              <button onClick={() => setShowUserModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--mg-text-secondary)] hover:bg-[var(--mg-surface-2)]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
              <div className="mg-form-group">
                <label className="mg-form-label">To'liq Ism (F.I.O) *</label>
                <input type="text" required value={newFullName} onChange={(e) => setNewFullName(e.target.value)} placeholder="Operator Ismi" className="mg-form-input" />
              </div>
              <div className="mg-form-group">
                <label className="mg-form-label">Login (Username) *</label>
                <input type="text" required value={newUsername} onChange={(e) => setNewUsername(e.target.value)} placeholder="operator2" className="mg-form-input" />
              </div>
              <div className="mg-form-group">
                <label className="mg-form-label">Parol *</label>
                <input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Kamida 6 ta belgi" className="mg-form-input" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="mg-form-group">
                  <label className="mg-form-label">Roli</label>
                  <select value={newRole} onChange={(e) => setNewRole(e.target.value as UserRole)} className="mg-form-input" disabled={roleOptions.length < 2}>
                    {roleOptions.map((r) => (
                      <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                    ))}
                  </select>
                </div>
                <div className="mg-form-group">
                  <label className="mg-form-label">Filial</label>
                  <select value={newUserBranchId} onChange={(e) => setNewUserBranchId(e.target.value)} className="mg-form-input">
                    <option value="">Belgilanmagan</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="pt-3 flex gap-3">
                <button type="button" onClick={() => setShowUserModal(false)} className="mg-btn mg-btn-secondary flex-1">Bekor Qilish</button>
                <button type="submit" disabled={savingUser} className="mg-btn mg-btn-primary flex-1">
                  {savingUser ? 'Saqlanmoqda...' : 'Foydalanuvchi Yaratish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== EDIT USER MODAL ===================== */}
      {showEditUserModal && editingUser && (
        <div className="mg-modal-overlay">
          <div className="mg-modal max-w-md w-full p-6 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-[var(--mg-border)] pb-3 mb-4">
              <h3 className="text-base font-bold text-[var(--mg-text-primary)]">Foydalanuvchini Tahrirlash</h3>
              <button onClick={() => setShowEditUserModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--mg-text-secondary)] hover:bg-[var(--mg-surface-2)]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mb-4 p-3 rounded-xl bg-[var(--mg-surface-2)] text-xs text-[var(--mg-text-secondary)]">
              <span className="font-mono text-[var(--mg-text-primary)]">@{editingUser.username}</span>
            </div>
            <form onSubmit={handleEditUser} className="space-y-4 text-xs">
              <div className="mg-form-group">
                <label className="mg-form-label">To'liq Ism (F.I.O)</label>
                <input type="text" value={editFullName} onChange={(e) => setEditFullName(e.target.value)} className="mg-form-input" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="mg-form-group">
                  <label className="mg-form-label">Roli</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    className="mg-form-input"
                    disabled={editingUser.id === me?.id || roleOptions.length < 2}
                  >
                    {(roleOptions.includes(editRole) ? roleOptions : [editRole, ...roleOptions]).map((r) => (
                      <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                    ))}
                  </select>
                </div>
                <div className="mg-form-group">
                  <label className="mg-form-label">Filial</label>
                  <select value={editBranchId} onChange={(e) => setEditBranchId(e.target.value)} className="mg-form-input">
                    <option value="">Belgilanmagan</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="mg-form-group">
                <label className="mg-form-label">Yangi Parol (bo'sh qoldirsangiz o'zgarmaydi)</label>
                <input type="password" minLength={6} value={editPassword} onChange={(e) => setEditPassword(e.target.value)} placeholder="••••••••" className="mg-form-input" />
              </div>
              <div className="flex items-center gap-2 py-1">
                <input
                  id="edit-active"
                  type="checkbox"
                  checked={editActive}
                  onChange={(e) => setEditActive(e.target.checked)}
                  className="w-4 h-4 rounded cursor-pointer accent-[var(--mg-accent)]"
                  disabled={editingUser.id === me?.id}
                />
                <label htmlFor="edit-active" className="text-xs text-[var(--mg-text-secondary)] cursor-pointer">
                  Aktiv (tizimga kira oladi)
                </label>
              </div>
              <div className="pt-3 flex gap-3">
                <button type="button" onClick={() => setShowEditUserModal(false)} className="mg-btn mg-btn-secondary flex-1">Bekor Qilish</button>
                <button type="submit" disabled={savingUser} className="mg-btn mg-btn-primary flex-1">
                  <Save className="w-3.5 h-3.5 mr-1.5" />
                  {savingUser ? 'Saqlanmoqda...' : 'Saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
