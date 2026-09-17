import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';
import { Car, Lock, User, ShieldAlert, ArrowRight } from 'lucide-react';

export const Login: React.FC = () => {
  const { login } = useAuth();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await api.post('/auth/login', { username, password });
      if (res.data.success) {
        login(res.data.data.token, res.data.data.user);
      } else {
        setError(res.data.message || 'Login yoki parol xato');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Server bilan aloqa xatoligi');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
  };

  return (
    <div className="min-h-screen bg-[var(--mg-bg)] flex items-center justify-center p-4">
      <div className="max-w-[440px] w-full">
        {/* Card */}
        <div className="bg-[var(--mg-surface)] border border-[var(--mg-border)] rounded-2xl p-8 sm:p-10 shadow-[var(--mg-shadow-lg)]">
          {/* Logo & Header */}
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-xl bg-[var(--mg-accent)] flex items-center justify-center text-[var(--mg-accent-fg)] shadow-sm">
              <Car className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-[var(--mg-text-primary)]">
                  Smart Parking
                </h1>
                <span className="mg-badge mg-badge-neutral text-[10px] uppercase font-bold tracking-wider">
                  Admin
                </span>
              </div>
              <p className="text-xs text-[var(--mg-text-secondary)]">
                Avtomatlashtirilgan ANPR Tizimi
              </p>
            </div>
          </div>

          <div className="mb-6">
            <h2 className="text-lg font-bold text-[var(--mg-text-primary)]">Tizimga Kirish</h2>
            <p className="text-xs text-[var(--mg-text-secondary)] mt-1">
              Boshqaruv paneliga kirish uchun ma'lumotlaringizni kiriting
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center space-x-2 text-rose-500 text-xs animate-in fade-in">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="mg-form-group">
              <label className="mg-form-label">
                Foydalanuvchi nomi
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[var(--mg-text-muted)] absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin yoki operator"
                  className="mg-form-input pl-10"
                />
              </div>
            </div>

            <div className="mg-form-group">
              <label className="mg-form-label">
                Parol
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--mg-text-muted)] absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mg-form-input pl-10"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mg-btn mg-btn-primary w-full h-12 text-sm font-semibold mt-2 flex items-center justify-center gap-2"
            >
              <span>{loading ? 'Tekshirilmoqda...' : 'Kirish'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Demo Credentials Quick-Fill */}
          <div className="mt-8 pt-6 border-t border-[var(--mg-border)]">
            <div className="text-[11px] font-semibold text-[var(--mg-text-secondary)] uppercase tracking-wider mb-2.5 text-center">
              Tezkor Sinov Kirishlari:
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleQuickFill('admin', 'admin123')}
                className="p-2.5 rounded-xl bg-[var(--mg-surface-2)] hover:bg-[var(--mg-border)] border border-[var(--mg-border)] text-left text-xs transition-colors"
              >
                <div className="font-bold text-[var(--mg-text-primary)]">Admin</div>
                <div className="text-[11px] text-[var(--mg-text-secondary)]">admin / admin123</div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickFill('operator', 'operator123')}
                className="p-2.5 rounded-xl bg-[var(--mg-surface-2)] hover:bg-[var(--mg-border)] border border-[var(--mg-border)] text-left text-xs transition-colors"
              >
                <div className="font-bold text-[var(--mg-text-primary)]">Operator</div>
                <div className="text-[11px] text-[var(--mg-text-secondary)]">operator / operator123</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

