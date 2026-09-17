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
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--mg-success)] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[var(--mg-success)]"></span>
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--mg-text-primary)]">
              Jonli Monitor & Edge ANPR Nazorati
            </h1>
          </div>
          <p className="text-xs text-[var(--mg-text-secondary)] mt-1">
            <span className="font-semibold text-[var(--mg-text-primary)]">parking-capture-service</span> (Edge OCR) va markaziy backend integratsiyasi
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Real RTSP Camera & Video Config Modal Button */}
          <button
            onClick={() => {
              setConfigTargetCam('cam-entry');
              setShowConfigModal(true);
            }}
            className="mg-btn mg-btn-primary"
          >
            <Camera className="w-4 h-4" />
            <span>Kamera & RTSP Ulanishi</span>
          </button>

          {/* OCR Test Modal Button */}
          <button
            onClick={() => setShowOcrModal(true)}
            className="mg-btn mg-btn-secondary"
          >
            <Upload className="w-4 h-4 text-[var(--mg-text-secondary)]" />
            <span>Rasm Yuklab OCR Sinash</span>
          </button>

          {/* Refresh Stream Button */}
          <button
            onClick={() => {
              setStreamVersion(Date.now());
              fetchBarriers();
              fetchCaptureCameras();
            }}
            className="mg-btn mg-btn-secondary"
          >
            <RefreshCw className="w-4 h-4 text-[var(--mg-text-secondary)]" />
            <span>Oqimni Yangilash</span>
          </button>
        </div>
      </div>

      {/* DUAL LANE CONTROL SYSTEM */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ===================== LANE 1: ENTRY ===================== */}
        <div className="mg-card !p-0 overflow-hidden flex flex-col">
          {/* Lane Header */}
          <div className="px-5 py-3.5 bg-[var(--mg-surface-2)] border-b border-[var(--mg-border)] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[var(--mg-text-primary)] text-[var(--mg-surface)] flex items-center justify-center font-bold text-xs">
                1
              </div>
              <div>
                <h3 className="font-bold text-[13.5px] text-[var(--mg-text-primary)]">
                  Kirish Yo'lagi (Lane 1 - Entry)
                </h3>
                <p className="text-[11px] text-[var(--mg-text-secondary)] font-medium">
                  {entryCaptureCam.name} • {entryCaptureCam.fps} FPS
                </p>
              </div>
            </div>

            {/* Right: Settings and LED Status */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setConfigTargetCam('cam-entry');
                  setShowConfigModal(true);
                }}
                className="mg-btn mg-btn-secondary !h-8 !px-2.5 !text-xs"
                title="Kirish kamerasini sozlash (RTSP / Video)"
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">RTSP Sozlash</span>
              </button>

              <div
                className={`mg-badge ${
                  entryBarrier.status === 'OPEN'
                    ? 'mg-badge-success'
                    : 'mg-badge-danger'
                } !text-xs font-bold`}
              >
                {entryBarrier.status === 'OPEN' ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                <span>{entryBarrier.status === 'OPEN' ? 'OCHIQ (OPEN)' : 'YOPIQ (CLOSED)'}</span>
              </div>
            </div>
          </div>

          <div className="p-5 space-y-5 flex-1 flex flex-col justify-between">
            {/* Real Live Video Feed from parking-capture-service */}
            <div className="rounded-2xl bg-black border border-[var(--mg-border)] relative overflow-hidden flex flex-col items-center justify-center min-h-[220px] group">
              <img
                src={`/capture-api/cameras/cam-entry/stream?v=${streamVersion}`}
                alt="Kirish Yo'lagi Jonli Video Kamera"
                className="w-full h-[220px] object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `/capture-api/cameras/cam-entry/snapshot?v=${Date.now()}`;
                }}
              />

              {/* Edge Telemetry Badge Overlay */}
              <div className="absolute top-3 left-3 flex items-center gap-1.5 text-[10px] font-bold text-slate-200 bg-black/75 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/10">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                <span>EDGE CV • {entryCaptureCam.state}</span>
              </div>

              <div className="absolute bottom-3 right-3 flex items-center gap-1.5 text-[10px] font-bold text-emerald-400 bg-black/75 backdrop-blur-md px-2.5 py-1 rounded-lg border border-emerald-500/30">
                <span>Multi-Frame OCR: 3 Frames</span>
              </div>
            </div>

            {/* Detection Summary if car entered */}
            {entrySession && (
              <div className="p-3.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] flex items-center justify-between animate-in zoom-in-95">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[var(--mg-success)]" />
                  <div>
                    <div className="text-[11px] font-bold text-[var(--mg-text-primary)] uppercase">
                      Kirgan Avtomobil
                    </div>
                    <div className="text-xs text-[var(--mg-text-secondary)]">
                      Sessiya: {entrySession.session_code} • {new Date(entrySession.entry_time).toLocaleTimeString()}
                    </div>
                  </div>
                </div>
                <PlateBadge plate={entrySession.plate_number} size="md" />
              </div>
            )}

            {/* Physical Barrier Visualization */}
            <div className="p-4 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)]">
              <div className="text-xs font-semibold text-[var(--mg-text-secondary)] mb-3 flex items-center justify-between">
                <span>Shlagbaum Holati Simulyatori</span>
                <span className="text-[11px] text-[var(--mg-text-muted)]">Avto-yopilish: {entryBarrier.auto_close_sec || 10}s</span>
              </div>

              {/* Graphic Shlagbaum Graphic */}
              <div className="h-14 relative flex items-center px-4 bg-slate-900 rounded-xl overflow-hidden">
                <div className="w-5 h-10 bg-amber-500 rounded-sm shadow-md flex items-center justify-center z-10">
                  <div className={`w-2.5 h-2.5 rounded-full ${entryBarrier.status === 'OPEN' ? 'bg-emerald-400 shadow-lg shadow-emerald-400/80' : 'bg-rose-500'}`}></div>
                </div>

                <div
                  className={`h-2.5 bg-repeating-linear-gradient flex-1 origin-left transition-all duration-700 rounded-r-md ${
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
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                onClick={() => handleOpenBarrier(entryBarrier.id)}
                disabled={entryBarrier.status === 'OPEN'}
                className="mg-btn mg-btn-primary !h-11 w-full font-bold"
              >
                <Unlock className="w-4 h-4" />
                <span>Majburiy Ochish</span>
              </button>

              <button
                onClick={() => handleCarPassed(entryBarrier.id)}
                disabled={entryBarrier.status === 'CLOSED'}
                className="mg-btn mg-btn-secondary !h-11 w-full font-bold"
              >
                <CheckCircle2 className="w-4 h-4 text-[var(--mg-success)]" />
                <span>Mashina O'tdi</span>
              </button>
            </div>
          </div>
        </div>

        {/* ===================== LANE 2: EXIT ===================== */}
        <div className="mg-card !p-0 overflow-hidden flex flex-col">
          {/* Lane Header */}
          <div className="px-5 py-3.5 bg-[var(--mg-surface-2)] border-b border-[var(--mg-border)] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[var(--mg-text-primary)] text-[var(--mg-surface)] flex items-center justify-center font-bold text-xs">
                2
              </div>
              <div>
                <h3 className="font-bold text-[13.5px] text-[var(--mg-text-primary)]">
                  Chiqish Yo'lagi (Lane 2 - Exit)
                </h3>
                <p className="text-[11px] text-[var(--mg-text-secondary)] font-medium">
                  {exitCaptureCam.name} • {exitCaptureCam.fps} FPS
                </p>
              </div>
            </div>

            {/* Right: Settings and LED Status */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setConfigTargetCam('cam-exit');
                  setShowConfigModal(true);
                }}
                className="mg-btn mg-btn-secondary !h-8 !px-2.5 !text-xs"
                title="Chiqish kamerasini sozlash (RTSP / Video)"
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">RTSP Sozlash</span>
              </button>

              <div
                className={`mg-badge ${
                  exitBarrier.status === 'OPEN'
                    ? 'mg-badge-success'
                    : 'mg-badge-danger'
                } !text-xs font-bold`}
              >
                {exitBarrier.status === 'OPEN' ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                <span>{exitBarrier.status === 'OPEN' ? 'OCHIQ (OPEN)' : 'YOPIQ (CLOSED)'}</span>
              </div>
            </div>
          </div>

          <div className="p-5 space-y-5 flex-1 flex flex-col justify-between">
            {/* Real Live Video Feed from parking-capture-service */}
            <div className="rounded-2xl bg-black border border-[var(--mg-border)] relative overflow-hidden flex flex-col items-center justify-center min-h-[220px] group">
              <img
                src={`/capture-api/cameras/cam-exit/stream?v=${streamVersion}`}
                alt="Chiqish Yo'lagi Jonli Video Kamera"
                className="w-full h-[220px] object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `/capture-api/cameras/cam-exit/snapshot?v=${Date.now()}`;
                }}
              />

              {/* Edge Telemetry Badge Overlay */}
              <div className="absolute top-3 left-3 flex items-center gap-1.5 text-[10px] font-bold text-slate-200 bg-black/75 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/10">
                <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping"></span>
                <span>EDGE CV • {exitCaptureCam.state}</span>
              </div>

              <div className="absolute bottom-3 right-3 flex items-center gap-1.5 text-[10px] font-bold text-blue-400 bg-black/75 backdrop-blur-md px-2.5 py-1 rounded-lg border border-blue-500/30">
                <span>Multi-Frame OCR: 3 Frames</span>
              </div>
            </div>

            {/* Exit Session Payment Details */}
            {exitSession ? (
              <div className="p-3.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] flex items-center justify-between animate-in zoom-in-95">
                <div>
                  <div className="text-[11px] font-bold text-[var(--mg-text-primary)] uppercase">
                    Chiqishdagi Avtomobil
                  </div>
                  <div className="flex items-center gap-3 text-xs mt-0.5">
                    <span className="text-[var(--mg-text-secondary)]">Vaqt: <b className="text-[var(--mg-text-primary)]">{exitSession.duration_min} daq</b></span>
                    <span className="text-[var(--mg-text-secondary)]">To'lov: <b className="text-[var(--mg-success)] text-sm">{exitSession.final_fee.toLocaleString()} so'm</b></span>
                  </div>
                </div>
                <PlateBadge plate={exitSession.plate_number} size="md" />
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] text-xs text-[var(--mg-text-muted)] text-center">
                Chiqishda avtomobil kutilmoqda (ANPR faol)...
              </div>
            )}

            {/* Physical Barrier Visualization */}
            <div className="p-4 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)]">
              <div className="text-xs font-semibold text-[var(--mg-text-secondary)] mb-3 flex items-center justify-between">
                <span>Chiqish Shlagbaumi Holati</span>
                <span className="text-[11px] text-[var(--mg-text-muted)]">Avto-yopilish: {exitBarrier.auto_close_sec || 10}s</span>
              </div>

              <div className="h-14 relative flex items-center px-4 bg-slate-900 rounded-xl overflow-hidden">
                <div className="w-5 h-10 bg-amber-500 rounded-sm shadow-md flex items-center justify-center z-10">
                  <div className={`w-2.5 h-2.5 rounded-full ${exitBarrier.status === 'OPEN' ? 'bg-emerald-400 shadow-lg shadow-emerald-400/80' : 'bg-rose-500'}`}></div>
                </div>
                <div
                  className={`h-2.5 bg-repeating-linear-gradient flex-1 origin-left transition-all duration-700 rounded-r-md ${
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
            <div className="grid grid-cols-2 gap-3 pt-1">
              {exitSession && exitSession.final_fee > 0 && exitSession.status === 'ACTIVE' ? (
                <button
                  onClick={() => setShowPaymentModal(true)}
                  className="mg-btn mg-btn-primary !h-11 w-full font-bold animate-pulse"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>To'lov Qabul Qilish</span>
                </button>
              ) : (
                <button
                  onClick={() => handleOpenBarrier(exitBarrier.id)}
                  disabled={exitBarrier.status === 'OPEN'}
                  className="mg-btn mg-btn-primary !h-11 w-full font-bold"
                >
                  <Unlock className="w-4 h-4" />
                  <span>Majburiy Ochish</span>
                </button>
              )}

              <button
                onClick={() => handleCarPassed(exitBarrier.id)}
                disabled={exitBarrier.status === 'CLOSED'}
                className="mg-btn mg-btn-secondary !h-11 w-full font-bold"
              >
                <CheckCircle2 className="w-4 h-4 text-[var(--mg-success)]" />
                <span>Mashina O'tdi</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* VIRTUAL TEST CONTROLLER & LIVE ACTIVITY LOG */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Interactive Edge Capture Service Simulation */}
        <div className="mg-card flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-[var(--mg-text-primary)] mb-2">
              <Zap className="w-5 h-5 text-[var(--mg-text-primary)]" />
              <h3 className="text-[14px] font-bold text-[var(--mg-text-primary)]">
                Kamera ANPR Sinov Paneli
              </h3>
            </div>
            <p className="text-xs text-[var(--mg-text-secondary)] mb-4">
              Avtomobilni kamerasiga yuborib, uning kadrda harakatlanishi, virtual chiziqni kesishi va OCR qilinishini jonli tomosha qiling:
            </p>

            {simSuccessMsg && (
              <div className="mb-4 p-3 rounded-xl bg-[var(--mg-success-light)] border border-[var(--mg-success)] text-[var(--mg-success)] text-xs font-semibold animate-in fade-in">
                {simSuccessMsg}
              </div>
            )}

            <div className="space-y-4">
              {/* Quick Select Plate Pills */}
              <div>
                <label className="mg-form-label !text-[11px] uppercase tracking-wider">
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
                      className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                        simPlate === item.plate
                          ? 'border-[var(--mg-accent)] bg-[var(--mg-surface-2)] text-[var(--mg-text-primary)] font-bold shadow-xs'
                          : 'border-[var(--mg-border)] bg-[var(--mg-surface)] hover:bg-[var(--mg-surface-2)] text-[var(--mg-text-secondary)]'
                      }`}
                    >
                      <div className="font-mono font-bold text-xs">{item.plate}</div>
                      <div className="text-[10px] text-[var(--mg-text-muted)]">{item.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mg-form-label">Qo'lda Raqam Kiritish</label>
                <input
                  type="text"
                  value={simPlate}
                  onChange={(e) => setSimPlate(e.target.value.toUpperCase())}
                  className="mg-form-input font-mono text-sm font-bold uppercase text-center"
                  placeholder="01A123BC"
                />
              </div>

              <div>
                <label className="mg-form-label">Sinov Yo'lagi Kamerasi</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSimCam('cam-entry')}
                    className={`mg-btn !h-9 !text-xs ${
                      simCam === 'cam-entry'
                        ? 'mg-btn-primary'
                        : 'mg-btn-secondary'
                    }`}
                  >
                    Kirish (cam-entry)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimCam('cam-exit')}
                    className={`mg-btn !h-9 !text-xs ${
                      simCam === 'cam-exit'
                        ? 'mg-btn-primary'
                        : 'mg-btn-secondary'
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
            className="mg-btn mg-btn-primary w-full !h-11 mt-6 font-bold"
          >
            <Play className="w-4 h-4" />
            <span>{simLoading ? 'Kameraga Yuborilmoqda...' : 'Kameraga Mashinani Harakatlantirish'}</span>
          </button>
        </div>

        {/* Right: Live Event Logs (2 cols) */}
        <div className="lg:col-span-2 mg-card flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-[14px] font-bold text-[var(--mg-text-primary)]">
                Jonli Hodisalar Jurnali (Live Log)
              </h3>
              <p className="text-xs text-[var(--mg-text-secondary)]">WebSocket va Edge ANPR hodisalari oqimi</p>
            </div>
            <span className="mg-badge mg-badge-success">
              <span className="mg-badge-dot"></span>
              <span>Faol</span>
            </span>
          </div>

          <div className="space-y-2 flex-1 overflow-y-auto max-h-72 pr-1">
            {liveLogs.length > 0 ? (
              liveLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`p-1.5 rounded-lg ${
                        log.type === 'ENTRY'
                          ? 'bg-[var(--mg-success-light)] text-[var(--mg-success)]'
                          : 'bg-[var(--mg-info-light)] text-[var(--mg-info)]'
                      }`}
                    >
                      {log.type === 'ENTRY' ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                    </span>
                    <PlateBadge plate={log.plate} size="sm" />
                    <span className="text-[var(--mg-text-primary)] font-medium">{log.text}</span>
                  </div>
                  <span className="text-[11px] text-[var(--mg-text-muted)]">
                    {new Date(log.time).toLocaleTimeString()}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-16 text-xs text-[var(--mg-text-muted)]">
                Jonli hodisalar kutilmoqda... Avtomobilni kameraga yuborib ko'ring!
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAL 1: TEST IMAGE OCR INSPECTOR */}
      {showOcrModal && (
        <div className="mg-modal-overlay animate-in fade-in duration-150">
          <div className="mg-modal w-full max-w-lg">
            <div className="mg-modal-header">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[var(--mg-text-primary)]" />
                <h3 className="mg-modal-title">
                  Rasm Yuklab OCRni Tekshirish
                </h3>
              </div>
              <button
                onClick={() => setShowOcrModal(false)}
                className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mg-modal-body space-y-5">
              <p className="text-xs text-[var(--mg-text-secondary)]">
                Edge mikroxizmati (<code className="text-[var(--mg-text-primary)] font-semibold">parking-capture-service</code>) O'zbekiston davlat raqamlarini qanday o'qishini tekshirish uchun rasm faylini yuklang:
              </p>

              {/* Upload Dropzone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-[var(--mg-border)] hover:border-[var(--mg-text-muted)] rounded-2xl p-6 text-center cursor-pointer transition-all bg-[var(--mg-surface-2)]"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <ImageIcon className="w-8 h-8 mx-auto text-[var(--mg-text-muted)] mb-2 opacity-80" />
                <div className="text-xs font-bold text-[var(--mg-text-primary)]">
                  Rasm faylini tanlang (JPEG / PNG)
                </div>
                <div className="text-[11px] text-[var(--mg-text-muted)] mt-1">
                  Yoki kompyuteringizdan bu yerga sudrab tashlang
                </div>
              </div>

              {/* OCR Testing Spinner */}
              {ocrTesting && (
                <div className="text-center py-4 space-y-2">
                  <RefreshCw className="w-6 h-6 mx-auto text-[var(--mg-text-primary)] animate-spin" />
                  <div className="text-xs font-semibold text-[var(--mg-text-secondary)]">
                    Laplacian ravshanlik, kontrast va davlat raqami o'qilmoqda...
                  </div>
                </div>
              )}

              {/* OCR Results Display */}
              {ocrResult && (
                <div className="p-4 rounded-2xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--mg-text-secondary)] uppercase">
                      Aniqlangan Davlat Raqami:
                    </span>
                    <PlateBadge plate={ocrResult.plate_number} size="lg" />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--mg-border)] text-center">
                    <div className="p-2 rounded-xl bg-[var(--mg-surface)] border border-[var(--mg-border)]">
                      <div className="text-[10px] text-[var(--mg-text-muted)]">Ishonchlilik</div>
                      <div className="text-xs font-bold text-[var(--mg-success)]">{(ocrResult.confidence * 100).toFixed(1)}%</div>
                    </div>
                    <div className="p-2 rounded-xl bg-[var(--mg-surface)] border border-[var(--mg-border)]">
                      <div className="text-[10px] text-[var(--mg-text-muted)]">Ravshanlik</div>
                      <div className="text-xs font-bold text-[var(--mg-text-primary)]">{ocrResult.sharpness?.toFixed(1)}</div>
                    </div>
                    <div className="p-2 rounded-xl bg-[var(--mg-surface)] border border-[var(--mg-border)]">
                      <div className="text-[10px] text-[var(--mg-text-muted)]">Kontrast</div>
                      <div className="text-xs font-bold text-[var(--mg-text-primary)]">{ocrResult.contrast?.toFixed(1)}</div>
                    </div>
                    <div className="p-2 rounded-xl bg-[var(--mg-surface)] border border-[var(--mg-border)]">
                      <div className="text-[10px] text-[var(--mg-text-muted)]">Tezlik</div>
                      <div className="text-xs font-bold text-[var(--mg-warning)]">{ocrResult.latency_ms} ms</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="mg-modal-footer">
              <button
                onClick={() => setShowOcrModal(false)}
                className="mg-btn mg-btn-secondary"
              >
                Yopish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: CASHIER PAYMENT MODAL */}
      {showPaymentModal && exitSession && (
        <div className="mg-modal-overlay animate-in fade-in duration-150">
          <div className="mg-modal w-full max-w-md">
            <div className="mg-modal-header">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[var(--mg-text-primary)]" />
                <h3 className="mg-modal-title">
                  Chiqish To'lovi Kassasi
                </h3>
              </div>
              <button
                onClick={() => setShowPaymentModal(false)}
                className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mg-modal-body space-y-5">
              <div className="text-center space-y-2">
                <div className="text-xs text-[var(--mg-text-secondary)]">Chiqayotgan Avtomobil</div>
                <PlateBadge plate={exitSession.plate_number} size="lg" />
              </div>

              <div className="p-4 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] space-y-2 text-xs">
                <div className="flex justify-between text-[var(--mg-text-secondary)]">
                  <span>To'xtash muddati:</span>
                  <b className="text-[var(--mg-text-primary)]">{exitSession.duration_min} daqiqa</b>
                </div>
                {exitSession.discount_amount > 0 && (
                  <div className="flex justify-between text-[var(--mg-warning)] font-medium">
                    <span>Chegirma:</span>
                    <b>-{exitSession.discount_amount.toLocaleString()} so'm</b>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold pt-2 border-t border-[var(--mg-border)]">
                  <span className="text-[var(--mg-text-primary)]">Yakuniy to'lov:</span>
                  <span className="text-[var(--mg-success)] text-base">{exitSession.final_fee.toLocaleString()} so'm</span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="mg-form-label">To'lov Usuli</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['CASH', 'CARD', 'QR'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`mg-btn !text-xs font-bold ${
                        paymentMethod === m
                          ? 'mg-btn-primary'
                          : 'mg-btn-secondary'
                      }`}
                    >
                      {m === 'CASH' ? 'Naqd' : m === 'CARD' ? 'Karta' : 'Click/Payme'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mg-modal-footer">
              <button
                onClick={() => setShowPaymentModal(false)}
                className="mg-btn mg-btn-secondary"
              >
                Bekor Qilish
              </button>
              <button
                onClick={handleProcessPayment}
                disabled={processingPayment}
                className="mg-btn mg-btn-primary font-bold"
              >
                <CreditCard className="w-4 h-4" />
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
