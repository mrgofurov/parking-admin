import React, { useState, useEffect, useRef } from 'react';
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
  Upload,
  Play,
  Sparkles,
  Eye,
  Image as ImageIcon,
  Sliders,
  X,
  Settings,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { CameraConfigModal } from '../components/common/CameraConfigModal';

interface CaptureCameraInfo {
  id: string;
  name: string;
  direction: 'ENTRY' | 'EXIT';
  fps: number;
  status: string;
  state: string;
  last_recognition: string;
}

export const LiveMonitor: React.FC = () => {
  const [barriers, setBarriers] = useState<Barrier[]>([]);
  const [captureCameras, setCaptureCameras] = useState<CaptureCameraInfo[]>([]);
  const [entrySession, setEntrySession] = useState<ParkingSession | null>(null);
  const [exitSession, setExitSession] = useState<ParkingSession | null>(null);
  const [liveLogs, setLiveLogs] = useState<any[]>([]);

  // Video view mode: 'STREAM' (live video from capture service) or 'SNAPSHOT'
  const [viewMode, setViewMode] = useState<'STREAM' | 'SNAPSHOT'>('STREAM');
  const [streamVersion, setStreamVersion] = useState(Date.now());

  // Camera Configuration Modal State (RTSP / Real Video)
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [configTargetCam, setConfigTargetCam] = useState<'cam-entry' | 'cam-exit'>('cam-entry');

  // Simulation Form
  const [simPlate, setSimPlate] = useState('01A777AA');
  const [simCam, setSimCam] = useState<'cam-entry' | 'cam-exit'>('cam-entry');
  const [simLoading, setSimLoading] = useState(false);
  const [simSuccessMsg, setSimSuccessMsg] = useState<string | null>(null);

  // Payment Modal State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CARD' | 'QR'>('CASH');
  const [processingPayment, setProcessingPayment] = useState(false);

  // Test Image OCR Modal State
  const [showOcrModal, setShowOcrModal] = useState(false);
  const [ocrTesting, setOcrTesting] = useState(false);
  const [ocrResult, setOcrResult] = useState<any | null>(null);
  const [ocrPreviewUrl, setOcrPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const fetchCaptureCameras = async () => {
    try {
      const res = await fetch('/capture-api/cameras');
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setCaptureCameras(data.data);
      }
    } catch (err) {
      // Capture service might be offline or still starting
    }
  };

  useEffect(() => {
    fetchBarriers();
    fetchCaptureCameras();
    const interval = setInterval(fetchCaptureCameras, 2000);
    return () => clearInterval(interval);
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

  // Run Real Edge Capture Simulation
  const handleRunCaptureSimulation = async () => {
    setSimLoading(true);
    setSimSuccessMsg(null);
    try {
      const res = await fetch(`/capture-api/cameras/${simCam}/inject-plate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plate_number: simPlate }),
      });
      const data = await res.json();
      if (data.success) {
        setSimSuccessMsg(`Avtomobil (${simPlate}) ${simCam === 'cam-entry' ? 'Kirish' : 'Chiqish'} kamerasiga kirdi! Video oqimini kuzating.`);
        setStreamVersion(Date.now());
        setTimeout(() => setSimSuccessMsg(null), 8000);
      } else {
        alert(data.message || "Xatolik yuz berdi");
      }
    } catch (err: any) {
      // Fallback to backend direct simulate if capture API unreachable
      try {
        await api.post('/anpr/simulate', {
          plate_number: simPlate,
          direction: simCam === 'cam-entry' ? 'ENTRY' : 'EXIT',
        });
        setSimSuccessMsg(`Backend orqali sinov signali yuborildi: ${simPlate}`);
        setTimeout(() => setSimSuccessMsg(null), 5000);
      } catch (bErr: any) {
        alert(bErr.response?.data?.message || 'Xatolik yuz berdi');
      }
    } finally {
      setSimLoading(false);
      fetchBarriers();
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

  // Test Image Upload & OCR
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setOcrPreviewUrl(URL.createObjectURL(file));
    setOcrTesting(true);
    setOcrResult(null);

    const fd = new FormData();
    fd.append('image', file);

    try {
      const res = await fetch('/capture-api/cameras/cam-entry/test-image', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (data.success) {
        setOcrResult(data.data);
      } else {
        alert(data.message || "OCR tahlilida xatolik");
      }
    } catch (err) {
      alert("Rasmni yuklashda xatolik yuz berdi");
    } finally {
      setOcrTesting(false);
    }
  };

  const entryBarrier = barriers.find((b) => b.direction === 'ENTRY') || {
    id: 'entry-barrier',
    name: 'Kirish Shlagbaumi',
    status: 'CLOSED',
    direction: 'ENTRY',
    auto_close_sec: 10,
  } as Barrier;

  const exitBarrier = barriers.find((b) => b.direction === 'EXIT') || {
    id: 'exit-barrier',
    name: 'Chiqish Shlagbaumi',
    status: 'CLOSED',
    direction: 'EXIT',
    auto_close_sec: 10,
  } as Barrier;

  const entryCaptureCam = captureCameras.find((c) => c.id === 'cam-entry') || {
    id: 'cam-entry',
    name: 'Kirish Yo\'lagi Kamerasi',
    direction: 'ENTRY',
    fps: 8,
    status: 'ONLINE',
    state: 'IDLE',
    last_recognition: '01A777AA',
  };

  const exitCaptureCam = captureCameras.find((c) => c.id === 'cam-exit') || {
    id: 'cam-exit',
    name: 'Chiqish Yo\'lagi Kamerasi',
    direction: 'EXIT',
    fps: 8,
    status: 'ONLINE',
    state: 'IDLE',
    last_recognition: '01A777AA',
  };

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
              Jonli Monitor & Edge ANPR Nazorati
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            <span className="font-semibold text-emerald-500">parking-capture-service</span> (Edge OCR) va markaziy backend integratsiyasi
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {/* Real RTSP Camera & Video Config Modal Button */}
          <button
            onClick={() => {
              setConfigTargetCam('cam-entry');
              setShowConfigModal(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 hover:opacity-90 text-xs font-bold flex items-center space-x-1.5 transition-all shadow-md"
          >
            <Camera className="w-3.5 h-3.5 text-indigo-400 dark:text-indigo-600" />
            <span>Kamera & RTSP Ulanishi</span>
          </button>

          {/* OCR Test Modal Button */}
          <button
            onClick={() => setShowOcrModal(true)}
            className="px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 border border-indigo-200 dark:border-indigo-800 text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center space-x-1.5 transition-colors shadow-sm"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Rasm Yuklab OCR Sinash</span>
          </button>

          {/* Refresh Stream Button */}
          <button
            onClick={() => {
              setStreamVersion(Date.now());
              fetchBarriers();
              fetchCaptureCameras();
            }}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1.5 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Oqimni Yangilash</span>
          </button>
        </div>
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
                  {entryCaptureCam.name} • {entryCaptureCam.fps} FPS
                </p>
              </div>
            </div>

            {/* Right: Settings and LED Status */}
            <div className="flex items-center space-x-2">
              <button
                onClick={() => {
                  setConfigTargetCam('cam-entry');
                  setShowConfigModal(true);
                }}
                className="p-1.5 rounded-xl bg-white/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center space-x-1 border border-slate-200 dark:border-slate-700 shadow-sm"
                title="Kirish kamerasini sozlash (RTSP / Video)"
              >
                <Settings className="w-3.5 h-3.5 text-emerald-500" />
                <span className="hidden sm:inline">RTSP Sozlash</span>
              </button>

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
          </div>

          <div className="p-6 space-y-6 flex-1 flex flex-col justify-between">
            {/* Real Live Video Feed from parking-capture-service */}
            <div className="rounded-2xl bg-slate-950 border border-slate-800 relative overflow-hidden flex flex-col items-center justify-center min-h-[220px] group">
              <img
                src={`/capture-api/cameras/cam-entry/stream?v=${streamVersion}`}
                alt="Kirish Yo'lagi Jonli Video Kamera"
                className="w-full h-[220px] object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `/capture-api/cameras/cam-entry/snapshot?v=${Date.now()}`;
                }}
              />

              {/* Edge Telemetry Badge Overlay */}
              <div className="absolute top-3 left-3 flex items-center space-x-2 text-[10px] font-bold text-slate-200 bg-black/75 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/10">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                <span>EDGE CV • {entryCaptureCam.state}</span>
              </div>

              <div className="absolute bottom-3 right-3 flex items-center space-x-2 text-[10px] font-bold text-emerald-400 bg-black/75 backdrop-blur-md px-2.5 py-1 rounded-lg border border-emerald-500/30">
                <span>Multi-Frame OCR: 3 Frames</span>
              </div>
            </div>

            {/* Detection Summary if car entered */}
            {entrySession && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between animate-in zoom-in-95">
                <div className="flex items-center space-x-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <div>
                    <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                      Kirgan Avtomobil
                    </div>
                    <div className="text-xs text-slate-500">
                      Sessiya: {entrySession.session_code} • {new Date(entrySession.entry_time).toLocaleTimeString()}
                    </div>
                  </div>
                </div>
                <PlateBadge plate={entrySession.plate_number} size="md" />
              </div>
            )}

            {/* Physical Barrier Visualization */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/50">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3 flex items-center justify-between">
                <span>Shlagbaum Holati Simulyatori</span>
                <span className="text-[10px] text-slate-400">Avto-yopilish: {entryBarrier.auto_close_sec || 10} soniya</span>
              </div>

              {/* Graphic Shlagbaum Graphic */}
              <div className="h-16 relative flex items-center px-4 bg-slate-900 rounded-xl overflow-hidden">
                <div className="w-6 h-12 bg-amber-500 rounded-sm shadow-md flex items-center justify-center z-10">
                  <div className={`w-3 h-3 rounded-full ${entryBarrier.status === 'OPEN' ? 'bg-emerald-400 shadow-lg shadow-emerald-400/80' : 'bg-rose-500'}`}></div>
                </div>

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
                  {exitCaptureCam.name} • {exitCaptureCam.fps} FPS
                </p>
              </div>
            </div>

            {/* Right: Settings and LED Status */}
            <div className="flex items-center space-x-2">
              <button
                onClick={() => {
                  setConfigTargetCam('cam-exit');
                  setShowConfigModal(true);
                }}
                className="p-1.5 rounded-xl bg-white/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center space-x-1 border border-slate-200 dark:border-slate-700 shadow-sm"
                title="Chiqish kamerasini sozlash (RTSP / Video)"
              >
                <Settings className="w-3.5 h-3.5 text-blue-500" />
                <span className="hidden sm:inline">RTSP Sozlash</span>
              </button>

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
          </div>

          <div className="p-6 space-y-6 flex-1 flex flex-col justify-between">
            {/* Real Live Video Feed from parking-capture-service */}
            <div className="rounded-2xl bg-slate-950 border border-slate-800 relative overflow-hidden flex flex-col items-center justify-center min-h-[220px] group">
              <img
                src={`/capture-api/cameras/cam-exit/stream?v=${streamVersion}`}
                alt="Chiqish Yo'lagi Jonli Video Kamera"
                className="w-full h-[220px] object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `/capture-api/cameras/cam-exit/snapshot?v=${Date.now()}`;
                }}
              />

              {/* Edge Telemetry Badge Overlay */}
              <div className="absolute top-3 left-3 flex items-center space-x-2 text-[10px] font-bold text-slate-200 bg-black/75 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/10">
                <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping"></span>
                <span>EDGE CV • {exitCaptureCam.state}</span>
              </div>

              <div className="absolute bottom-3 right-3 flex items-center space-x-2 text-[10px] font-bold text-blue-400 bg-black/75 backdrop-blur-md px-2.5 py-1 rounded-lg border border-blue-500/30">
                <span>Multi-Frame OCR: 3 Frames</span>
              </div>
            </div>

            {/* Exit Session Payment Details */}
            {exitSession ? (
              <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-between animate-in zoom-in-95">
                <div>
                  <div className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase">
                    Chiqishdagi Avtomobil
                  </div>
                  <div className="flex items-center space-x-3 text-xs mt-0.5">
                    <span className="text-slate-400">Vaqt: <b className="text-white">{exitSession.duration_min} daq</b></span>
                    <span className="text-slate-400">To'lov: <b className="text-emerald-400 text-sm">{exitSession.final_fee.toLocaleString()} so'm</b></span>
                  </div>
                </div>
                <PlateBadge plate={exitSession.plate_number} size="md" />
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/50 text-xs text-slate-400 text-center">
                Chiqishda avtomobil kutilmoqda (ANPR faol)...
              </div>
            )}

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
        {/* Left: Interactive Edge Capture Service Simulation */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2 text-indigo-500 mb-2">
              <Zap className="w-5 h-5" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Kamera ANPR Sinov Paneli
              </h3>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Avtomobilni kamerasiga yuborib, uning kadrda harakatlanishi, virtual chiziqni kesishi va OCR qilinishini jonli tomosha qiling:
            </p>

            {simSuccessMsg && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs font-semibold animate-in fade-in">
                {simSuccessMsg}
              </div>
            )}

            <div className="space-y-4">
              {/* Quick Select Plate Pills */}
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider">
                  Tezkor Sinov Raqamlari
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { plate: '01A777AA', label: 'VIP (100% Bepul)' },
                    { plate: '01B123BB', label: 'Standart Tarif' },
                    { plate: '01C999CC', label: '3 Soat Bepul' },
                    { plate: '01M999MM', label: 'Kassa Sinovi' },
                  ].map((item) => (
                    <button
                      key={item.plate}
                      type="button"
                      onClick={() => setSimPlate(item.plate)}
                      className={`p-2 rounded-xl text-left border transition-all ${
                        simPlate === item.plate
                          ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <div className="font-mono font-bold text-xs">{item.plate}</div>
                      <div className="text-[10px] opacity-75">{item.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Qo'lda Raqam Kiritish</label>
                <input
                  type="text"
                  value={simPlate}
                  onChange={(e) => setSimPlate(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-sm font-bold text-slate-900 dark:text-white uppercase"
                  placeholder="01A123BC"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Sinov Kamerasi</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSimCam('cam-entry')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                      simCam === 'cam-entry'
                        ? 'bg-emerald-600 text-white shadow-md'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Kirish (cam-entry)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimCam('cam-exit')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                      simCam === 'cam-exit'
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Chiqish (cam-exit)
                  </button>
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={handleRunCaptureSimulation}
            disabled={simLoading}
            className="w-full mt-6 py-3.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/25 flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
          >
            <Play className="w-4 h-4" />
            <span>{simLoading ? 'Kameraga Yuborilmoqda...' : 'Kameraga Mashinani Harakatlantirish'}</span>
          </button>
        </div>

        {/* Right: Live Event Logs (2 cols) */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Jonli Hodisalar Jurnali (Live Log)
              </h3>
              <p className="text-xs text-slate-400">WebSocket va Edge ANPR hodisalari oqimi</p>
            </div>
            <span className="flex items-center space-x-1.5 text-xs text-emerald-500 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Faol</span>
            </span>
          </div>

          <div className="space-y-2 flex-1 overflow-y-auto max-h-72 pr-1">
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
              <div className="text-center py-16 text-xs text-slate-400">
                Jonli hodisalar kutilmoqda... Avtomobilni kameraga yuborib ko'ring!
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAL 1: TEST IMAGE OCR INSPECTOR */}
      {showOcrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in zoom-in-95">
            <div className="px-6 py-4 bg-indigo-50/50 dark:bg-indigo-950/30 border-b border-indigo-100 dark:border-indigo-900/40 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-5 h-5 text-indigo-500" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Rasm Yuklab OCRni Tekshirish
                </h3>
              </div>
              <button
                onClick={() => setShowOcrModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Edge mikroxizmati (<code className="text-indigo-500">parking-capture-service</code>) O'zbekiston davlat raqamlarini qanday o'qishini tekshirish uchun rasm faylini yuklang:
              </p>

              {/* Upload Dropzone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-indigo-500 rounded-2xl p-6 text-center cursor-pointer transition-all bg-slate-50/50 dark:bg-slate-800/30"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <ImageIcon className="w-8 h-8 mx-auto text-indigo-500 mb-2 opacity-80" />
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Rasm faylini tanlang (JPEG / PNG)
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Yoki kompyuteringizdan bu yerga sudrab tashlang
                </div>
              </div>

              {/* OCR Testing Spinner */}
              {ocrTesting && (
                <div className="text-center py-4 space-y-2">
                  <RefreshCw className="w-6 h-6 mx-auto text-indigo-500 animate-spin" />
                  <div className="text-xs font-semibold text-slate-500">
                    Laplacian ravshanlik, kontrast va davlat raqami o'qilmoqda...
                  </div>
                </div>
              )}

              {/* OCR Results Display */}
              {ocrResult && (
                <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">
                      Aniqlangan Davlat Raqami:
                    </span>
                    <PlateBadge plate={ocrResult.plate_number} size="lg" />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-indigo-100 dark:border-indigo-900/40 text-center">
                    <div className="p-2 rounded-xl bg-white dark:bg-slate-900">
                      <div className="text-[10px] text-slate-400">Ishonchlilik</div>
                      <div className="text-xs font-bold text-emerald-500">{(ocrResult.confidence * 100).toFixed(1)}%</div>
                    </div>
                    <div className="p-2 rounded-xl bg-white dark:bg-slate-900">
                      <div className="text-[10px] text-slate-400">Ravshanlik</div>
                      <div className="text-xs font-bold text-indigo-500">{ocrResult.sharpness?.toFixed(1)}</div>
                    </div>
                    <div className="p-2 rounded-xl bg-white dark:bg-slate-900">
                      <div className="text-[10px] text-slate-400">Kontrast</div>
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-300">{ocrResult.contrast?.toFixed(1)}</div>
                    </div>
                    <div className="p-2 rounded-xl bg-white dark:bg-slate-900">
                      <div className="text-[10px] text-slate-400">Tezlik</div>
                      <div className="text-xs font-bold text-amber-500">{ocrResult.latency_ms} ms</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setShowOcrModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-300"
              >
                Yopish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: CASHIER PAYMENT MODAL */}
      {showPaymentModal && exitSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in zoom-in-95">
            <div className="px-6 py-4 bg-blue-50/50 dark:bg-blue-950/30 border-b border-blue-100 dark:border-blue-900/40 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <CreditCard className="w-5 h-5 text-blue-500" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Chiqish To'lovi Kassasi
                </h3>
              </div>
              <button
                onClick={() => setShowPaymentModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="text-center space-y-2">
                <div className="text-xs text-slate-400">Chiqayotgan Avtomobil</div>
                <PlateBadge plate={exitSession.plate_number} size="lg" />
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700/50 space-y-2 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>To'xtash muddati:</span>
                  <b className="text-slate-900 dark:text-white">{exitSession.duration_min} daqiqa</b>
                </div>
                {exitSession.discount_amount > 0 && (
                  <div className="flex justify-between text-amber-500">
                    <span>Chegirma:</span>
                    <b>-{exitSession.discount_amount.toLocaleString()} so'm</b>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-slate-900 dark:text-white">Yakuniy to'lov:</span>
                  <span className="text-emerald-500 text-base">{exitSession.final_fee.toLocaleString()} so'm</span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-400">To'lov Usuli</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['CASH', 'CARD', 'QR'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
                        paymentMethod === m
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {m === 'CASH' ? 'Naqd' : m === 'CARD' ? 'Karta' : 'Click/Payme'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end space-x-2">
              <button
                onClick={() => setShowPaymentModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-300"
              >
                Bekor Qilish
              </button>
              <button
                onClick={handleProcessPayment}
                disabled={processingPayment}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/30 flex items-center space-x-1.5 transition-all disabled:opacity-50"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>{processingPayment ? "To'lanmoqda..." : "To'lovni Tasdiqlash & Shlagbaumni Ochish"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: REAL CAMERA RTSP & VIDEO CONFIGURATION */}
      <CameraConfigModal
        isOpen={showConfigModal}
        defaultCameraId={configTargetCam}
        onClose={() => setShowConfigModal(false)}
        onSuccess={() => {
          setStreamVersion(Date.now());
          fetchBarriers();
          fetchCaptureCameras();
        }}
      />
    </div>
  );
};
