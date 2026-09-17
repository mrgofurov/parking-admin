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
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentTab, onSelectTab }) => {
  const { isAdmin } = useAuth();

  const navItems = [
    { id: 'dashboard', label: 'Boshqaruv Paneli', icon: LayoutDashboard },
    { id: 'live', label: 'Jonli Monitor & Shlagbaum', icon: Radio, highlight: true },
    { id: 'sessions', label: 'Mashinalar & Sessiyalar', icon: Car },
    { id: 'clients', label: 'Mijozlar & Chegirmalar', icon: Users },
    { id: 'payments', label: "To'lovlar & Cheklar", icon: Receipt },
    { id: 'tariffs', label: 'Tariflar', icon: Tag },
    { id: 'devices', label: 'Kamera & Shlagbaum', icon: Video },
    { id: 'reports', label: 'Hisobot & Tahlil', icon: BarChart3 },
    ...(isAdmin ? [{ id: 'settings', label: 'Tizim Sozlamalari', icon: Settings }] : []),
  ];

  return (
    <aside className="w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col h-screen select-none transition-colors shrink-0">
      {/* Brand Header */}
      <div className="h-16 flex items-center px-6 border-b border-slate-200 dark:border-slate-800 space-x-3">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
          <Car className="w-5 h-5" />
        </div>
        <div>
          <div className="font-bold text-sm tracking-tight text-slate-900 dark:text-white flex items-center space-x-1.5">
            <span>Smart Parking</span>
            <span className="text-[10px] uppercase font-bold bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded">
              PRO
            </span>
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">ANPR Boshqaruv Tizimi</p>
        </div>
      </div>

      {/* Nav List */}
      <div className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
          Asosiy Bo'limlar
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl font-medium text-xs transition-all ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-white' : item.highlight ? 'text-emerald-500' : 'text-slate-400'}`} />
              <span className="flex-1 text-left">{item.label}</span>
              {item.highlight && !isActive && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              )}
            </button>
          );
        })}
      </div>

      {/* Operator status card in sidebar footer */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700/40 text-xs">
          <div className="flex items-center space-x-2 text-slate-700 dark:text-slate-300 font-semibold mb-1">
            <ShieldCheck className="w-4 h-4 text-indigo-500" />
            <span>Valyuta: UZS (So'm)</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Avtomatlashtirilgan to'lov va shlagbaum nazorati
          </p>
        </div>
      </div>
    </aside>
  );
};
