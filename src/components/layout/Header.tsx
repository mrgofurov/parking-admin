import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { useBranch } from '../../context/BranchContext';
import { Sun, Moon, LogOut, Bell, ChevronRight, X, Building2, ChevronDown, Check } from 'lucide-react';

interface HeaderProps {
  currentTab?: string;
  tabLabel?: string;
}

export const Header: React.FC<HeaderProps> = ({ tabLabel }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { isConnected, notifications, dismissNotification } = useWebSocket();
  const { branches, currentBranch, selectBranch } = useBranch();
  const [showNotifications, setShowNotifications] = React.useState(false);
  const [showBranchMenu, setShowBranchMenu] = React.useState(false);
  const branchRef = React.useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  React.useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (branchRef.current && !branchRef.current.contains(e.target as Node)) {
        setShowBranchMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const isOperator = user?.role === 'OPERATOR';

  return (
    <header className="h-[72px] min-h-[72px] bg-transparent border-b border-[var(--mg-border)] px-7 flex items-center justify-between sticky top-0 z-30 transition-colors bg-[var(--mg-surface)]/80 backdrop-blur-md">
      {/* Left: Magnit Breadcrumb & Status */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 text-[13px] text-[var(--mg-text-secondary)] truncate font-medium">
          <span>Bosh sahifa</span>
          <ChevronRight className="w-3.5 h-3.5 text-[var(--mg-text-muted)]" />
          <span className="text-[var(--mg-text-primary)] font-semibold">
            {tabLabel || 'Boshqaruv Paneli'}
          </span>
        </div>

        {/* Live Status Pill */}
        <div
          className={`ml-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all ${
            isConnected
              ? 'bg-[var(--mg-success-light)] text-[var(--mg-success)]'
              : 'bg-[var(--mg-danger-light)] text-[var(--mg-danger)]'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isConnected ? 'bg-[var(--mg-success)] animate-pulse' : 'bg-[var(--mg-danger)]'
            }`}
          />
          <span>{isConnected ? 'Jonli Aloqa' : 'Ulanmoqda'}</span>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2.5">

        {/* Branch Switcher */}
        {branches.length > 0 && (
          <div className="relative" ref={branchRef}>
            <button
              onClick={() => !isOperator && setShowBranchMenu(!showBranchMenu)}
              disabled={isOperator}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                isOperator
                  ? 'cursor-not-allowed opacity-80 border-[var(--mg-border)] bg-[var(--mg-surface-2)] text-[var(--mg-text-secondary)]'
                  : 'cursor-pointer border-[var(--mg-border)] bg-[var(--mg-surface)] hover:bg-[var(--mg-surface-2)] text-[var(--mg-text-primary)] hover:border-[var(--mg-accent)]'
              }`}
              title={isOperator ? "Operator faqat o'z filialida ishlaydi" : 'Filial tanlash'}
            >
              <Building2 className="w-3.5 h-3.5 text-[var(--mg-accent)]" />
              <span className="max-w-[140px] truncate">
                {currentBranch ? currentBranch.name : 'Filial tanlang'}
              </span>
              {!isOperator && (
                <ChevronDown
                  className={`w-3 h-3 text-[var(--mg-text-muted)] transition-transform ${showBranchMenu ? 'rotate-180' : ''}`}
                />
              )}
            </button>

            {showBranchMenu && !isOperator && (
              <div className="absolute right-0 mt-2 min-w-[220px] bg-[var(--mg-surface)] border border-[var(--mg-border)] rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <p className="text-[10px] text-[var(--mg-text-muted)] uppercase tracking-wider font-semibold px-3 pt-1 pb-2">
                  Filial tanlash
                </p>

                {/* All Branches option for admin */}
                <button
                  onClick={() => {
                    selectBranch(null);
                    setShowBranchMenu(false);
                    // Clear X-Branch-ID
                    localStorage.removeItem('parking_branch_id');
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                    !currentBranch
                      ? 'bg-[var(--mg-accent)]/10 text-[var(--mg-accent)]'
                      : 'text-[var(--mg-text-secondary)] hover:bg-[var(--mg-surface-2)] hover:text-[var(--mg-text-primary)]'
                  }`}
                >
                  <span>🏢 Barcha Filiallar</span>
                  {!currentBranch && <Check className="w-3.5 h-3.5" />}
                </button>

                <div className="h-px bg-[var(--mg-border)] my-1.5 mx-2" />

                {branches.map((branch) => (
                  <button
                    key={branch.id}
                    onClick={() => {
                      selectBranch(branch);
                      setShowBranchMenu(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                      currentBranch?.id === branch.id
                        ? 'bg-[var(--mg-accent)]/10 text-[var(--mg-accent)]'
                        : 'text-[var(--mg-text-secondary)] hover:bg-[var(--mg-surface-2)] hover:text-[var(--mg-text-primary)]'
                    }`}
                  >
                    <span className="truncate">{branch.name}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] text-[var(--mg-text-muted)]">
                        {branch.total_spaces} joy
                      </span>
                      {currentBranch?.id === branch.id && (
                        <Check className="w-3.5 h-3.5" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Notifications Popover */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--mg-text-secondary)] hover:text-[var(--mg-text-primary)] bg-[var(--mg-surface)] hover:bg-[var(--mg-surface-2)] border border-[var(--mg-border)] transition-all relative cursor-pointer"
            title="Jonli bildirishnomalar"
          >
            <Bell className="w-4 h-4" />
            {notifications.length > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[var(--mg-danger)] animate-pulse" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-[var(--mg-surface)] border border-[var(--mg-border)] rounded-2xl shadow-xl p-4 z-50 animate-in fade-in duration-150">
              <div className="flex items-center justify-between mb-3 border-b border-[var(--mg-border)] pb-2.5">
                <h4 className="text-xs font-bold text-[var(--mg-text-primary)]">
                  Bildirishnomalar ({notifications.length})
                </h4>
                <button
                  onClick={() => setShowNotifications(false)}
                  className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {notifications.length === 0 ? (
                <p className="text-xs text-[var(--mg-text-muted)] py-4 text-center">
                  Hozircha yangi bildirishnoma yo'q
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => dismissNotification(n.id)}
                      className="p-2.5 rounded-xl bg-[var(--mg-surface-2)] hover:bg-[var(--mg-border)]/50 cursor-pointer text-left transition-all border border-[var(--mg-border)]"
                    >
                      <div className="flex justify-between items-center text-xs font-medium text-[var(--mg-text-primary)]">
                        <span>{n.title}</span>
                        <span className="text-[10px] text-[var(--mg-text-muted)]">
                          {new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--mg-text-secondary)] mt-1">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Theme Toggle Button */}
        <button
          onClick={toggleTheme}
          className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--mg-text-secondary)] hover:text-[var(--mg-text-primary)] bg-[var(--mg-surface)] hover:bg-[var(--mg-surface-2)] border border-[var(--mg-border)] transition-all cursor-pointer"
          title={theme === 'dark' ? "Yorug' rejim" : "Qorong'i rejim"}
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-[var(--mg-warning)]" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>

        {/* User Badge Chip */}
        <div className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full border border-[var(--mg-border)] bg-[var(--mg-surface)]">
          <div className="w-7 h-7 rounded-full bg-[var(--mg-surface-2)] text-[var(--mg-text-primary)] border border-[var(--mg-border)] flex items-center justify-center font-bold text-xs">
            {user?.full_name?.charAt(0) || user?.username?.charAt(0) || 'A'}
          </div>
          <span className="text-xs font-semibold text-[var(--mg-text-primary)] max-w-[120px] truncate">
            {user?.full_name || user?.username || 'Operator'}
          </span>
        </div>

        {/* Logout Button */}
        <button
          onClick={logout}
          className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--mg-text-secondary)] hover:text-[var(--mg-danger)] bg-[var(--mg-surface)] hover:bg-[var(--mg-danger-light)] border border-[var(--mg-border)] transition-all cursor-pointer"
          title="Tizimdan chiqish"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
