import React from 'react';
import {
  LayoutDashboard,
  Radio,
  Car,
  Users,
  Receipt,
  Tag,
  Video,
  BarChart3,
  Settings,
  ShieldCheck,
  ScanLine,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS } from '../../utils/roles';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  collapsed?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentTab, onSelectTab }) => {
  const { user, isAdmin } = useAuth();

  const navItems = [
    { id: 'dashboard', label: 'Boshqaruv Paneli', icon: LayoutDashboard },
    { id: 'live', label: 'Jonli Monitor & Shlagbaum', icon: Radio, highlight: true },
    { id: 'sessions', label: 'Mashinalar & Sessiyalar', icon: Car },
    { id: 'clients', label: 'Mijozlar & Chegirmalar', icon: Users },
    { id: 'payments', label: "To'lovlar & Cheklar", icon: Receipt },
    { id: 'tariffs', label: 'Tariflar', icon: Tag },
    { id: 'devices', label: 'Kamera & Shlagbaum', icon: Video },
    // GET /captures is admin-only on the backend.
    ...(isAdmin ? [{ id: 'captures', label: 'Kamera kadrlari', icon: ScanLine }] : []),
    { id: 'reports', label: 'Hisobot & Tahlil', icon: BarChart3 },
    ...(isAdmin ? [{ id: 'settings', label: 'Tizim Sozlamalari', icon: Settings }] : []),
  ];

  return (
    <aside className="w-[260px] min-w-[260px] h-screen flex flex-col bg-[var(--mg-surface)] border-r border-[var(--mg-border)] select-none transition-all z-40 shrink-0">
      {/* Brand Header */}
      <div className="h-[72px] min-h-[72px] px-5 flex items-center justify-between border-b border-[var(--mg-border)]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--mg-accent)] text-[var(--mg-accent-fg)] flex items-center justify-center font-bold shadow-sm shrink-0">
            <Car className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[15px] font-bold tracking-tight text-[var(--mg-text-primary)]">
                Smart Parking
              </span>
              <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-[var(--mg-surface-2)] text-[var(--mg-text-muted)] border border-[var(--mg-border)]">
                PRO
              </span>
            </div>
            <p className="text-[11px] font-medium text-[var(--mg-text-muted)] tracking-wide uppercase">
              MagnitGo Tizimi
            </p>
          </div>
        </div>
      </div>

      {/* Nav List */}
      <div className="flex-1 py-3 px-3 overflow-y-auto space-y-1">
        <div className="text-[11px] font-semibold text-[var(--mg-text-muted)] px-3 pt-2 pb-1.5 uppercase tracking-wider">
          Asosiy Bo'limlar
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all text-left group ${
                isActive
                  ? 'bg-[var(--mg-surface-2)] text-[var(--mg-text-primary)] font-semibold shadow-xs'
                  : 'text-[var(--mg-text-secondary)] hover:text-[var(--mg-text-primary)] hover:bg-[var(--mg-surface-2)] font-medium'
              }`}
            >
              <span
                className={`w-5 flex items-center justify-center transition-colors ${
                  isActive
                    ? 'text-[var(--mg-text-primary)]'
                    : item.highlight
                    ? 'text-[var(--mg-success)]'
                    : 'text-[var(--mg-text-secondary)] group-hover:text-[var(--mg-text-primary)]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
              </span>
              <span className="flex-1 truncate">{item.label}</span>
              {item.highlight && !isActive && (
                <span className="w-2 h-2 rounded-full bg-[var(--mg-success)] animate-pulse" />
              )}
              {isActive && (
                <ChevronRight className="w-3.5 h-3.5 text-[var(--mg-text-muted)]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Footer Profile & Status */}
      <div className="p-3 border-t border-[var(--mg-border)] relative">
        <div className="flex items-center gap-3 p-2 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] text-xs">
          <div className="w-8 h-8 rounded-full bg-[var(--mg-surface)] border border-[var(--mg-border)] flex items-center justify-center font-bold text-[13px] text-[var(--mg-text-primary)] shrink-0">
            {user?.full_name?.charAt(0) || user?.username?.charAt(0) || 'A'}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-semibold text-[var(--mg-text-primary)] truncate">
              {user?.full_name || user?.username || 'Operator'}
            </div>
            <div className="text-[11px] text-[var(--mg-text-secondary)] capitalize truncate flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-[var(--mg-success)]" />
              <span>{user?.role ? ROLE_LABELS[user.role] || user.role : ''}</span>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
