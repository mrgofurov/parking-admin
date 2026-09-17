import React from 'react';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { useWebSocket } from '../../context/WebSocketContext';
import { CheckCircle2, AlertCircle, ArrowRightCircle, DollarSign, X } from 'lucide-react';

interface LayoutProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ currentTab, onSelectTab, children }) => {
  const { notifications, dismissNotification } = useWebSocket();

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 antialiased">
      {/* Sidebar */}
      <Sidebar currentTab={currentTab} onSelectTab={onSelectTab} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header />

        <main className="flex-1 overflow-y-auto p-6 md:p-8 relative">
          <div className="max-w-7xl mx-auto space-y-6">
            {children}
          </div>

          {/* Floating Toast Notification Popups (top-right stack) */}
          <div className="fixed bottom-6 right-6 z-50 flex flex-col space-y-2 pointer-events-none">
            {notifications.slice(0, 3).map((n) => (
              <div
                key={n.id}
                className="pointer-events-auto w-80 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl flex items-start space-x-3 animate-in fade-in slide-in-from-bottom-5 duration-300"
              >
                <div className="mt-0.5">
                  {n.type === 'ENTRY' ? (
                    <ArrowRightCircle className="w-5 h-5 text-emerald-500" />
                  ) : n.type === 'EXIT' ? (
                    <CheckCircle2 className="w-5 h-5 text-blue-500" />
                  ) : (
                    <DollarSign className="w-5 h-5 text-amber-500" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">{n.title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{n.message}</div>
                </div>
                <button
                  onClick={() => dismissNotification(n.id)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
};
