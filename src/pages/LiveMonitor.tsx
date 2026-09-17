import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Barrier, ParkingSession } from '../types';
import { PlateBadge } from '../components/common/PlateBadge';
import { useWebSocket } from '../context/WebSocketContext';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ShieldAlert,
  CheckCircle2,
  Lock,
  Unlock,
  CreditCard,
  Zap,
  RefreshCw,
  Camera,
  AlertTriangle,
} from 'lucide-react';
import confetti from 'canvas-confetti';

export const LiveMonitor: React.FC = () => {
  const [barriers, setBarriers] = useState<Barrier[]>([]);
  const [entrySession, setEntrySession] = useState<ParkingSession | null>(null);
  const [exitSession, setExitSession] = useState<ParkingSession | null>(null);
  const [liveLogs, setLiveLogs] = useState<any[]>([]);

  // Simulation Form
  const [simPlate, setSimPlate] = useState('01A777AA');
  const [simDirection, setSimDirection] = useState<'ENTRY' | 'EXIT'>('ENTRY');
  const [simLoading, setSimLoading] = useState(false);

  // Payment Modal State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CARD' | 'QR'>('CASH');
  const [processingPayment, setProcessingPayment] = useState(false);

  const { lastEvent } = useWebSocket();

  const fetchBarriers = async () => {
    try {
      const res = await api.get('/barriers');
      if (res.data.success) {
        setBarriers(res.data.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchBarriers();
  }, []);

  // Listen to WebSocket events
  useEffect(() => {
    if (!lastEvent) return;

    if (lastEvent.type === 'VEHICLE_ENTRY') {
      const sess = lastEvent.payload as ParkingSession;
      setEntrySession(sess);
      setLiveLogs((prev) => [
        {
          id: Math.random().toString(),
          time: new Date(),
          type: 'ENTRY',
          plate: sess.plate_number,
          text: `Avtomobil kirdi (Sessiya: ${sess.session_code})`,
        },
        ...prev.slice(0, 19),
      ]);
    } else if (lastEvent.type === 'VEHICLE_EXIT') {
      const sess = lastEvent.payload as ParkingSession;
      setExitSession(sess);
      if (sess.final_fee > 0 && sess.status === 'ACTIVE') {
        setShowPaymentModal(true);
      }
      setLiveLogs((prev) => [
        {
          id: Math.random().toString(),
          time: new Date(),
          type: 'EXIT',
          plate: sess.plate_number,
          text: `Avtomobil chiqmoqda. To'lov: ${sess.final_fee > 0 ? sess.final_fee.toLocaleString() + " so'm" : "Bepul"}`,
        },
        ...prev.slice(0, 19),
      ]);
    } else if (lastEvent.type === 'BARRIER_STATUS') {
      const p = lastEvent.payload;
      setBarriers((prev) =>
        prev.map((b) => (b.id === p.barrier_id ? { ...b, status: p.status } : b))
      );
    } else if (lastEvent.type === 'PAYMENT_SUCCESS') {
      setShowPaymentModal(false);
      try {
        confetti({ particleCount: 80, spread: 60, origin: { y: 0.6 } });
      } catch (e) {}
    }
  }, [lastEvent]);

  // Barrier Actions
  const handleOpenBarrier = async (barrierId: string) => {
    try {
      await api.post(`/barriers/${barrierId}/open`, { reason: "Operator tomonidan ochildi" });
      fetchBarriers();
    } catch (err) {
      alert("Xatolik yuz berdi");
    }
  };

  const handleCloseBarrier = async (barrierId: string) => {
    try {
      await api.post(`/barriers/${barrierId}/close`);
      fetchBarriers();
    } catch (err) {
      alert("Xatolik yuz berdi");
    }
  };

  const handleCarPassed = async (barrierId: string) => {
    try {
      await api.post(`/barriers/${barrierId}/car-passed`);
      fetchBarriers();
    } catch (err) {
      alert("Xatolik yuz berdi");
    }
  };

  const handleRunSimulation = async () => {
    setSimLoading(true);
    try {
      const res = await api.post('/anpr/simulate', {
        plate_number: simPlate,
        direction: simDirection,
      });
      fetchBarriers();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setSimLoading(false);
    }
  };

  const handleProcessPayment = async () => {
    if (!exitSession) return;
    setProcessingPayment(true);
    try {
      await api.post('/payments', {
        session_id: exitSession.id,
        amount: exitSession.final_fee,
        payment_method: paymentMethod,
      });
      setShowPaymentModal(false);
      fetchBarriers();
    } catch (err: any) {
      alert(err.response?.data?.message || "To'lovda xatolik");
    } finally {
      setProcessingPayment(false);
    }
  };

  const entryBarrier = barriers.find((b) => b.direction === 'ENTRY') || {
    id: 'entry-mock',
    name: 'Kirish Shlagbaumi',
    status: 'CLOSED',
    direction: 'ENTRY',
    auto_close_sec: 10,
  } as Barrier;

  const exitBarrier = barriers.find((b) => b.direction === 'EXIT') || {
    id: 'exit-mock',
    name: 'Chiqish Shlagbaumi',
    status: 'CLOSED',
    direction: 'EXIT',
    auto_close_sec: 10,
  } as Barrier;

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="flex h-3 w-3 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
            </span>
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Jonli Monitor & Shlagbaum Nazorati
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Kirish va chiqish yo'laklarining real vaqt rejimidagi kamerasi va to'siq holati
          </p>
        </div>

        <button
          onClick={fetchBarriers}
          className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1.5 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Qurilmalarni Tekshirish</span>
        </button>
      </div>

      {/* DUAL LANE CONTROL SYSTEM */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ===================== LANE 1: ENTRY ===================== */}
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden flex flex-col">
          {/* Lane Header */}
          <div className="px-6 py-4 bg-emerald-50/50 dark:bg-emerald-950/20 border-b border-emerald-100 dark:border-emerald-900/30 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-xs">
                1
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-1.5">
                  <span>Kirish Yo'lagi (Lane 1 - Entry)</span>
                </h3>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  ANPR Kamera & Kirish Shlagbaumi
                </p>
              </div>
            </div>

            {/* LED Status Pill */}
            <div
              className={`px-3 py-1 rounded-full text-xs font-black tracking-wider uppercase flex items-center space-x-1.5 ${
                entryBarrier.status === 'OPEN'
                  ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30 animate-pulse'
                  : 'bg-rose-500 text-white'
              }`}
            >
              {entryBarrier.status === 'OPEN' ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>{entryBarrier.status === 'OPEN' ? 'OCHIQ (OPEN)' : 'YOPIQ (CLOSED)'}</span>
            </div>
          </div>

          <div className="p-6 space-y-6 flex-1 flex flex-col justify-between">
            {/* Camera Preview / Plate Display */}
            <div className="rounded-2xl bg-slate-950 p-4 border border-slate-800 relative overflow-hidden flex flex-col items-center justify-center min-h-[160px]">
              <div className="absolute top-3 left-3 flex items-center space-x-2 text-[10px] text-slate-400 bg-black/60 px-2 py-1 rounded-md">
                <Camera className="w-3 h-3 text-emerald-400" />
                <span>CAM-01 • 1080p 30fps</span>
              </div>

              {entrySession ? (
                <div className="text-center space-y-3 z-10 animate-in zoom-in-95 duration-200">
                  <div className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
                    Aniqlangan Avtomobil
                  </div>
                  <PlateBadge plate={entrySession.plate_number} size="lg" />
                  <div className="text-xs text-slate-400">
                    Kirgan vaqti: {new Date(entrySession.entry_time).toLocaleTimeString()} • Kod: {entrySession.session_code}
                  </div>
                </div>
              ) : (
                <div className="text-center space-y-2 text-slate-500">
                  <Camera className="w-8 h-8 mx-auto opacity-30" />
                  <div className="text-xs">Avtomobil kutilmoqda (ANPR faol)...</div>
                </div>
              )}
            </div>

            {/* Physical Barrier Visualization */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/50">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3 flex items-center justify-between">
                <span>Shlagbaum Holati Simulyatori</span>
                <span className="text-[10px] text-slate-400">Avto-yopilish: {entryBarrier.auto_close_sec || 10} soniya</span>
              </div>

              {/* Graphic Shlagbaum Graphic */}
              <div className="h-16 relative flex items-center px-4 bg-slate-900 rounded-xl overflow-hidden">
                {/* Gate Pole / Post */}
                <div className="w-6 h-12 bg-amber-500 rounded-sm shadow-md flex items-center justify-center z-10">
                  <div className={`w-3 h-3 rounded-full ${entryBarrier.status === 'OPEN' ? 'bg-emerald-400 shadow-lg shadow-emerald-400/80' : 'bg-rose-500'}`}></div>
                </div>

                {/* Gate Arm */}
                <div
                  className={`h-3 bg-repeating-linear-gradient flex-1 origin-left transition-all duration-700 rounded-r-md ${
                    entryBarrier.status === 'OPEN'
                      ? '-rotate-45 translate-y-[-10px] bg-emerald-500'
                      : 'rotate-0 bg-red-600'
                  }`}
                  style={{
                    backgroundImage:
                      entryBarrier.status === 'OPEN'
                        ? 'none'
                        : 'repeating-linear-gradient(45deg, #ef4444, #ef4444 15px, #ffffff 15px, #ffffff 30px)',
                  }}
                ></div>
              </div>
            </div>

            {/* Operator Actions */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => handleOpenBarrier(entryBarrier.id)}
                disabled={entryBarrier.status === 'OPEN'}
                className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/20 flex items-center justify-center space-x-2 transition-all disabled:opacity-40"
              >
                <Unlock className="w-4 h-4" />
                <span>Majburiy Ochish</span>
              </button>

              <button
                onClick={() => handleCarPassed(entryBarrier.id)}
                disabled={entryBarrier.status === 'CLOSED'}
                className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs shadow-md flex items-center justify-center space-x-2 transition-all disabled:opacity-40 border border-slate-700"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Mashina O'tdi (Sensor)</span>
              </button>
            </div>
          </div>
        </div>

        {/* ===================== LANE 2: EXIT ===================== */}
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden flex flex-col">
          {/* Lane Header */}
          <div className="px-6 py-4 bg-blue-50/50 dark:bg-blue-950/20 border-b border-blue-100 dark:border-blue-900/30 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-xs">
                2
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-1.5">
                  <span>Chiqish Yo'lagi (Lane 2 - Exit)</span>
                </h3>
                <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                  To'lov Kassasi & Chiqish Shlagbaumi
                </p>
              </div>
            </div>

            {/* LED Status Pill */}
            <div
              className={`px-3 py-1 rounded-full text-xs font-black tracking-wider uppercase flex items-center space-x-1.5 ${
                exitBarrier.status === 'OPEN'
                  ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30 animate-pulse'
                  : 'bg-rose-500 text-white'
              }`}
            >
              {exitBarrier.status === 'OPEN' ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>{exitBarrier.status === 'OPEN' ? 'OCHIQ (OPEN)' : 'YOPIQ (CLOSED)'}</span>
            </div>
          </div>

          <div className="p-6 space-y-6 flex-1 flex flex-col justify-between">
            {/* Camera Preview / Exit Details Display */}
            <div className="rounded-2xl bg-slate-950 p-4 border border-slate-800 relative overflow-hidden flex flex-col items-center justify-center min-h-[160px]">
              <div className="absolute top-3 left-3 flex items-center space-x-2 text-[10px] text-slate-400 bg-black/60 px-2 py-1 rounded-md">
                <Camera className="w-3 h-3 text-blue-400" />
                <span>CAM-02 • Chiqish Yo'lagi</span>
              </div>

              {exitSession ? (
                <div className="text-center space-y-2.5 z-10 animate-in zoom-in-95 duration-200 w-full px-4">
                  <div className="text-[11px] font-bold text-blue-400 uppercase tracking-wider">
                    Chiqishdagi Avtomobil
                  </div>
                  <PlateBadge plate={exitSession.plate_number} size="lg" />

                  <div className="flex items-center justify-center space-x-4 pt-1 text-xs">
                    <span className="text-slate-400">
                      Vaqt: <b className="text-white">{exitSession.duration_min} daq</b>
                    </span>
                    <span className="text-slate-400">
                      To'lov: <b className="text-emerald-400 text-sm">{exitSession.final_fee.toLocaleString()} so'm</b>
                    </span>
                  </div>

                  {exitSession.discount_amount > 0 && (
                    <div className="text-[11px] text-amber-400 font-semibold">
                      Chegirma qo'llandi: -{exitSession.discount_amount.toLocaleString()} so'm
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center space-y-2 text-slate-500">
                  <Camera className="w-8 h-8 mx-auto opacity-30" />
                  <div className="text-xs">Chiqishda avtomobil kutilmoqda...</div>
                </div>
              )}
            </div>

            {/* Physical Barrier Visualization */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/50">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3 flex items-center justify-between">
                <span>Chiqish Shlagbaumi Holati</span>
                <span className="text-[10px] text-slate-400">Avto-yopilish: {exitBarrier.auto_close_sec || 10} soniya</span>
              </div>

              <div className="h-16 relative flex items-center px-4 bg-slate-900 rounded-xl overflow-hidden">
                <div className="w-6 h-12 bg-amber-500 rounded-sm shadow-md flex items-center justify-center z-10">
                  <div className={`w-3 h-3 rounded-full ${exitBarrier.status === 'OPEN' ? 'bg-emerald-400 shadow-lg shadow-emerald-400/80' : 'bg-rose-500'}`}></div>
                </div>
                <div
                  className={`h-3 bg-repeating-linear-gradient flex-1 origin-left transition-all duration-700 rounded-r-md ${
                    exitBarrier.status === 'OPEN'
                      ? '-rotate-45 translate-y-[-10px] bg-emerald-500'
                      : 'rotate-0 bg-red-600'
                  }`}
                  style={{
                    backgroundImage:
                      exitBarrier.status === 'OPEN'
                        ? 'none'
                        : 'repeating-linear-gradient(45deg, #ef4444, #ef4444 15px, #ffffff 15px, #ffffff 30px)',
                  }}
                ></div>
              </div>
            </div>

            {/* Operator Actions */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              {exitSession && exitSession.final_fee > 0 && exitSession.status === 'ACTIVE' ? (
                <button
                  onClick={() => setShowPaymentModal(true)}
                  className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/30 flex items-center justify-center space-x-2 transition-all animate-bounce"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>To'lov Qabul Qilish</span>
                </button>
              ) : (
                <button
                  onClick={() => handleOpenBarrier(exitBarrier.id)}
                  disabled={exitBarrier.status === 'OPEN'}
                  className="py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shadow-blue-600/20 flex items-center justify-center space-x-2 transition-all disabled:opacity-40"
                >
                  <Unlock className="w-4 h-4" />
                  <span>Majburiy Ochish</span>
                </button>
              )}

              <button
                onClick={() => handleCarPassed(exitBarrier.id)}
                disabled={exitBarrier.status === 'CLOSED'}
                className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs shadow-md flex items-center justify-center space-x-2 transition-all disabled:opacity-40 border border-slate-700"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Mashina O'tdi (Sensor)</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* VIRTUAL TEST CONTROLLER & LIVE ACTIVITY LOG */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Interactive ANPR Test Trigger (1 col) */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2 text-indigo-500 mb-2">
              <Zap className="w-5 h-5" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Virtual ANPR Sinov Paneli
              </h3>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Haqiqiy kameralar yo'qligida tizimni to'liq test qilish uchun avtomobil raqamini kiritib signal yuboring:
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Avtomobil Raqami</label>
                <input
                  type="text"
                  value={simPlate}
                  onChange={(e) => setSimPlate(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-sm font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Yo'nalish</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSimDirection('ENTRY')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                      simDirection === 'ENTRY'
                        ? 'bg-emerald-600 text-white shadow-md'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Kirish (ENTRY)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimDirection('EXIT')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                      simDirection === 'EXIT'
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Chiqish (EXIT)
                  </button>
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={handleRunSimulation}
            disabled={simLoading}
            className="w-full mt-5 py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/25 flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
          >
            <Zap className="w-4 h-4" />
            <span>{simLoading ? 'Yuborilmoqda...' : 'ANPR Signalini Yuborish'}</span>
          </button>
        </div>

        {/* Right: Live Event Logs (2 cols) */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Jonli Hodisalar Jurnali (Live Log)
            </h3>
            <span className="text-xs text-slate-400">WebSocket orqali avtomatik yangilanadi</span>
          </div>

          <div className="space-y-2 flex-1 overflow-y-auto max-h-64 pr-1">
            {liveLogs.length > 0 ? (
              liveLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700/50 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center space-x-3">
                    <span
                      className={`p-1.5 rounded-lg ${
                        log.type === 'ENTRY'
                          ? 'bg-emerald-500/10 text-emerald-500'
                          : 'bg-blue-500/10 text-blue-500'
                      }`}
                    >
                      {log.type === 'ENTRY' ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                    </span>
                    <PlateBadge plate={log.plate} size="sm" />
                    <span className="text-slate-600 dark:text-slate-300 font-medium">{log.text}</span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {new Date(log.time).toLocaleTimeString()}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-12 text-xs text-slate-400">
                Jonli hodisalar kutilmoqda...
              </div>
            )}
          </div>
        </div>
      </div>

      {/* QUICK PAYMENT MODAL (WHEN CAR AT EXIT GATE NEEDS PAYMENT) */}
      {showPaymentModal && exitSession && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 animate-in zoom-in-95 duration-200">
            <div className="text-center mb-6">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto mb-3">
                <CreditCard className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">To'lovni Qabul Qilish</h3>
              <p className="text-xs text-slate-400">Chiqish yo'lagidagi avtomobil uchun to'lovni tasdiqlang</p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50 space-y-3 mb-6">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Avtomobil:</span>
                <PlateBadge plate={exitSession.plate_number} size="sm" />
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Turgan vaqti:</span>
                <span className="font-bold text-slate-900 dark:text-white">{exitSession.duration_min} daqiqa</span>
              </div>
              <div className="flex justify-between items-center text-xs border-t border-slate-200 dark:border-slate-700/60 pt-2">
                <span className="text-slate-500 font-bold">To'lov Summasi:</span>
                <span className="text-base font-black text-emerald-500">
                  {exitSession.final_fee.toLocaleString()} so'm
                </span>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="grid grid-cols-3 gap-2 mb-6">
              {(['CASH', 'CARD', 'QR'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                    paymentMethod === m
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-md'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {m === 'CASH' ? 'Naqd' : m === 'CARD' ? 'Karta' : 'QR To\'lov'}
                </button>
              ))}
            </div>

            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="flex-1 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Bekor Qilish
              </button>
              <button
                type="button"
                onClick={handleProcessPayment}
                disabled={processingPayment}
                className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/30 transition-all disabled:opacity-50"
              >
                {processingPayment ? 'Qabul qilinmoqda...' : 'To\'lov & Shlagbaum Ochish'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
