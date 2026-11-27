import React from 'react';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { useWebSocket, TOAST_TTL_MS } from '../../context/WebSocketContext';
import { CheckCircle2, ArrowRightCircle, DollarSign, X } from 'lucide-react';

interface LayoutProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  children: React.ReactNode;
}

const TAB_LABELS: Record<string, string> = {
  dashboard: 'Boshqaruv Paneli',
  live: 'Jonli Monitor & Shlagbaum',
  sessions: 'Mashinalar & Sessiyalar',
  clients: 'Mijozlar & Chegirmalar',
  payments: "To'lovlar & Cheklar",
  tariffs: 'Tariflar',
  devices: 'Kamera & Shlagbaum',
  reports: 'Hisobot & Tahlil',
  settings: 'Tizim Sozlamalari',
};

export const Layout: React.FC<LayoutProps> = ({ currentTab, onSelectTab, children }) => {
  const { toasts, dismissAllToasts } = useWebSocket();

  return (
    <div className="mg-layout">
      {/* Sidebar */}
      <Sidebar currentTab={currentTab} onSelectTab={onSelectTab} />

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-[var(--mg-bg)]">
        <Header currentTab={currentTab} tabLabel={TAB_LABELS[currentTab] || currentTab} />

        <main className="flex-1 overflow-y-auto px-6 py-6 md:px-8 md:py-8 relative">
          <div className="max-w-7xl mx-auto space-y-6">
            {children}
          </div>

          {/* Floating toasts: hide by themselves after 5 s; any X closes all of them */}
          <div className="fixed bottom-6 right-6 z-50 flex flex-col space-y-2 pointer-events-none">
            {toasts.map((n) => (
              <div
                key={n.id}
                className="pointer-events-auto w-84 rounded-2xl bg-[var(--mg-surface)] border border-[var(--mg-border)] shadow-xl overflow-hidden animate-in fade-in slide-in-from-right-4 duration-200"
              >
                <div className="p-4 flex items-start space-x-3">
                  <div className="mt-0.5">
                    {n.type === 'ENTRY' ? (
                      <ArrowRightCircle className="w-5 h-5 text-[var(--mg-success)]" />
                    ) : n.type === 'EXIT' ? (
                      <CheckCircle2 className="w-5 h-5 text-[var(--mg-info)]" />
                    ) : (
                      <DollarSign className="w-5 h-5 text-[var(--mg-warning)]" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--mg-text-primary)]">{n.title}</span>
                      <span className="text-[11px] font-mono text-[var(--mg-text-muted)] tabular-nums">
                        {new Date(n.timestamp).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--mg-text-secondary)] mt-0.5">{n.message}</div>
                  </div>
                  <button
                    onClick={dismissAllToasts}
                    title="Barcha bildirishnomalarni yopish"
                    className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {/* time left until it hides itself */}
                <div
                  className="h-0.5 bg-[var(--mg-text-muted)] opacity-40 origin-left"
                  style={{ animation: `mg-toast-countdown ${TOAST_TTL_MS}ms linear forwards` }}
                />
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
};
