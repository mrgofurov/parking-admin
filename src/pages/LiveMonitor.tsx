import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Barrier, ParkingSession } from '../types';
import { PlateBadge } from '../components/common/PlateBadge';
import { useWebSocket } from '../context/WebSocketContext';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Lock,
  Unlock,
  CreditCard,
  RefreshCw,
  Camera,
  Settings,
  Film,
  X,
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
  current_video?: string;
  last_recognition?: string;
}

interface VideoFileItem {
  filename: string;
  full_path: string;
  size_mb: number;
}

export const LiveMonitor: React.FC = () => {
  const [barriers, setBarriers] = useState<Barrier[]>([]);
  const [captureCameras, setCaptureCameras] = useState<CaptureCameraInfo[]>([]);
  const [availableVideos, setAvailableVideos] = useState<VideoFileItem[]>([]);
  const [entrySession, setEntrySession] = useState<ParkingSession | null>(null);
  const [exitSession, setExitSession] = useState<ParkingSession | null>(null);
  const [liveLogs, setLiveLogs] = useState<any[]>([]);
  const [streamVersion, setStreamVersion] = useState(Date.now());
  const [switchingVideo, setSwitchingVideo] = useState<{ [key: string]: boolean }>({});

  // Camera Configuration Modal State (RTSP / Real Video)
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [configTargetCam, setConfigTargetCam] = useState<'cam-entry' | 'cam-exit'>('cam-entry');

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

  const fetchCaptureCameras = async () => {
    try {
      const res = await fetch('/capture-api/cameras');
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setCaptureCameras(data.data);
      }
    } catch (err) {
      // Capture service might still be connecting
    }
  };

  const fetchAvailableVideos = async () => {
    try {
      const res = await fetch('/capture-api/videos');
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setAvailableVideos(data.data);
      }
    } catch (err) {
      // Capture service endpoint error
    }
  };

  useEffect(() => {
    fetchBarriers();
    fetchCaptureCameras();
    fetchAvailableVideos();
    const interval = setInterval(fetchCaptureCameras, 2500);
    return () => clearInterval(interval);
  }, []);

  // Listen to WebSocket events from Go backend
  useEffect(() => {
    if (!lastEvent) return;

    if (lastEvent.type === 'VEHICLE_ENTRY') {
      const sess = lastEvent.payload as ParkingSession;
      setEntrySession(sess);
      // Lift entry barrier visualization smoothly
      setBarriers((prev) =>
        prev.map((b) => (b.direction === 'ENTRY' ? { ...b, status: 'OPEN' } : b))
      );
      // Auto-lower barrier after 8 seconds
      setTimeout(() => {
        setBarriers((prev) =>
          prev.map((b) => (b.direction === 'ENTRY' ? { ...b, status: 'CLOSED' } : b))
        );
      }, 8000);

      setLiveLogs((prev) => [
        {
          id: Math.random().toString(),
          time: new Date(),
          type: 'ENTRY',
          plate: sess.plate_number,
          text: `Avtomobil kirdi (Sessiya: ${sess.session_code}) - Shlagbaum ochildi`,
        },
        ...prev.slice(0, 24),
      ]);
    } else if (lastEvent.type === 'VEHICLE_EXIT') {
      const sess = lastEvent.payload as ParkingSession;
      setExitSession(sess);
      if (sess.final_fee > 0 && sess.status === 'ACTIVE') {
        setShowPaymentModal(true);
      } else {
        // Free or paid, lift exit barrier
        setBarriers((prev) =>
          prev.map((b) => (b.direction === 'EXIT' ? { ...b, status: 'OPEN' } : b))
        );
        setTimeout(() => {
          setBarriers((prev) =>
            prev.map((b) => (b.direction === 'EXIT' ? { ...b, status: 'CLOSED' } : b))
          );
        }, 8000);
      }
      setLiveLogs((prev) => [
        {
          id: Math.random().toString(),
          time: new Date(),
          type: 'EXIT',
          plate: sess.plate_number,
          text: `Avtomobil chiqmoqda. To'lov: ${
            sess.final_fee > 0 ? sess.final_fee.toLocaleString() + " so'm" : "Bepul"
          }`,
        },
        ...prev.slice(0, 24),
      ]);
    } else if (lastEvent.type === 'BARRIER_STATUS') {
      const p = lastEvent.payload;
      setBarriers((prev) =>
        prev.map((b) =>
          b.id === p.barrier_id || (p.direction && b.direction === p.direction)
            ? { ...b, status: p.status }
            : b
        )
      );
    } else if (lastEvent.type === 'PAYMENT_SUCCESS') {
      setShowPaymentModal(false);
      // Lift exit barrier on successful payment
      setBarriers((prev) =>
        prev.map((b) => (b.direction === 'EXIT' ? { ...b, status: 'OPEN' } : b))
      );
      setTimeout(() => {
        setBarriers((prev) =>
          prev.map((b) => (b.direction === 'EXIT' ? { ...b, status: 'CLOSED' } : b))
        );
      }, 8000);
      try {
        confetti({ particleCount: 80, spread: 60, origin: { y: 0.6 } });
      } catch (e) {}
    }
  }, [lastEvent]);

  // Handle dynamic video switching from test-videos/
  const handleSwitchVideo = async (cameraId: string, videoFilename: string) => {
    if (!videoFilename) return;
    setSwitchingVideo((prev) => ({ ...prev, [cameraId]: true }));
    try {
      const res = await fetch(`/capture-api/cameras/${cameraId}/switch-video`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ video_filename: videoFilename }),
      });
      const data = await res.json();
      if (data.success) {
        setStreamVersion(Date.now());
        await fetchCaptureCameras();
      } else {
        alert(data.message || "Videoni almashtirishda xatolik");
      }
    } catch (err) {
      alert("Capture service bilan aloqa xatoligi");
    } finally {
      setSwitchingVideo((prev) => ({ ...prev, [cameraId]: false }));
    }
  };

  // Barrier Actions
  const handleOpenBarrier = async (barrierId: string) => {
    try {
      await api.post(`/barriers/${barrierId}/open`, { reason: "Operator tomonidan ochildi" });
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
    name: "Kirish Yo'lagi (Lane 1)",
    direction: 'ENTRY',
    fps: 0,
    status: 'ONLINE',
    state: 'ACTIVE',
    current_video: '',
  };

  const exitCaptureCam = captureCameras.find((c) => c.id === 'cam-exit') || {
    id: 'cam-exit',
    name: "Chiqish Yo'lagi (Lane 2)",
    direction: 'EXIT',
    fps: 0,
    status: 'ONLINE',
    state: 'ACTIVE',
    current_video: '',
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
              Jonli Monitor & ANPR Nazorat Markazi
            </h1>
          </div>
          <p className="text-xs text-[var(--mg-text-secondary)] mt-1">
            <span className="font-semibold text-[var(--mg-text-primary)]">parking-capture-service (Python AI)</span> • Avtomobil va davlat raqamlarini real vaqtda aniqlash
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Camera Config Modal Button */}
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

          {/* Refresh Stream Button */}
          <button
            onClick={() => {
              setStreamVersion(Date.now());
              fetchBarriers();
              fetchCaptureCameras();
              fetchAvailableVideos();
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
        <div className="mg-card !p-0 overflow-hidden flex flex-col shadow-sm">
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
                <span className="hidden sm:inline">RTSP</span>
              </button>

              <div
                className={`mg-badge ${
                  entryBarrier.status === 'OPEN'
                    ? 'mg-badge-success'
                    : 'mg-badge-danger'
                } !text-xs font-bold`}
              >
                {entryBarrier.status === 'OPEN' ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                <span>{entryBarrier.status === 'OPEN' ? 'OCHIQ' : 'YOPIQ'}</span>
              </div>
            </div>
          </div>

          <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
            {/* Real Video Selector from test-videos/ */}
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--mg-text-secondary)] shrink-0">
                <Film className="w-4 h-4 text-[var(--mg-text-primary)]" />
                <span>Test Videosi:</span>
              </div>
              <select
                value={entryCaptureCam.current_video || ''}
                onChange={(e) => handleSwitchVideo('cam-entry', e.target.value)}
                disabled={switchingVideo['cam-entry']}
                className="mg-form-input !h-8 !text-xs font-medium bg-[var(--mg-surface)] flex-1 text-ellipsis overflow-hidden"
              >
                {availableVideos.map((v) => (
                  <option key={v.filename} value={v.filename}>
                    {v.filename} ({v.size_mb} MB)
                  </option>
                ))}
              </select>
            </div>

            {/* Real Live Video Feed from parking-capture-service (With Live Bounding Boxes & HUD) */}
            <div className="rounded-2xl bg-black border border-[var(--mg-border)] relative overflow-hidden flex flex-col items-center justify-center min-h-[260px] group shadow-inner">
              <img
                src={`/capture-api/cameras/cam-entry/stream?v=${streamVersion}`}
                alt="Kirish Yo'lagi Jonli Video Kamera"
                className="w-full h-[260px] object-contain bg-black"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `/capture-api/cameras/cam-entry/snapshot?v=${Date.now()}`;
                }}
              />

              {/* Edge Telemetry Badge Overlay */}
              <div className="absolute top-3 left-3 flex items-center gap-1.5 text-[10px] font-bold text-slate-200 bg-black/80 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/10">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                <span>EDGE AI CV • {entryCaptureCam.state}</span>
              </div>

              {entryCaptureCam.last_recognition && (
                <div className="absolute bottom-3 left-3 flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 bg-black/85 backdrop-blur-md px-3 py-1 rounded-lg border border-emerald-500/40">
                  <span>Oxirgi:</span>
                  <span className="font-mono text-white bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-500/30">
                    {entryCaptureCam.last_recognition}
                  </span>
                </div>
              )}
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
                <span>Shlagbaum Holati</span>
                <span className="text-[11px] text-[var(--mg-text-muted)]">
                  Avto-yopilish: {entryBarrier.auto_close_sec || 10}s
                </span>
              </div>

              <div className="h-14 relative flex items-center px-4 bg-slate-900 rounded-xl overflow-hidden">
                <div className="w-5 h-10 bg-amber-500 rounded-sm shadow-md flex items-center justify-center z-10">
                  <div
                    className={`w-2.5 h-2.5 rounded-full ${
                      entryBarrier.status === 'OPEN'
                        ? 'bg-emerald-400 shadow-lg shadow-emerald-400/80'
                        : 'bg-rose-500'
                    }`}
                  ></div>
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
        <div className="mg-card !p-0 overflow-hidden flex flex-col shadow-sm">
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
                <span className="hidden sm:inline">RTSP</span>
              </button>

              <div
                className={`mg-badge ${
                  exitBarrier.status === 'OPEN'
                    ? 'mg-badge-success'
                    : 'mg-badge-danger'
                } !text-xs font-bold`}
              >
                {exitBarrier.status === 'OPEN' ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                <span>{exitBarrier.status === 'OPEN' ? 'OCHIQ' : 'YOPIQ'}</span>
              </div>
            </div>
          </div>

          <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
            {/* Real Video Selector from test-videos/ */}
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--mg-text-secondary)] shrink-0">
                <Film className="w-4 h-4 text-[var(--mg-text-primary)]" />
                <span>Test Videosi:</span>
              </div>
              <select
                value={exitCaptureCam.current_video || ''}
                onChange={(e) => handleSwitchVideo('cam-exit', e.target.value)}
                disabled={switchingVideo['cam-exit']}
                className="mg-form-input !h-8 !text-xs font-medium bg-[var(--mg-surface)] flex-1 text-ellipsis overflow-hidden"
              >
                {availableVideos.map((v) => (
                  <option key={v.filename} value={v.filename}>
                    {v.filename} ({v.size_mb} MB)
                  </option>
                ))}
              </select>
            </div>

            {/* Real Live Video Feed from parking-capture-service (With Live Bounding Boxes & HUD) */}
            <div className="rounded-2xl bg-black border border-[var(--mg-border)] relative overflow-hidden flex flex-col items-center justify-center min-h-[260px] group shadow-inner">
              <img
                src={`/capture-api/cameras/cam-exit/stream?v=${streamVersion}`}
                alt="Chiqish Yo'lagi Jonli Video Kamera"
                className="w-full h-[260px] object-contain bg-black"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `/capture-api/cameras/cam-exit/snapshot?v=${Date.now()}`;
                }}
              />

              {/* Edge Telemetry Badge Overlay */}
              <div className="absolute top-3 left-3 flex items-center gap-1.5 text-[10px] font-bold text-slate-200 bg-black/80 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/10">
                <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping"></span>
                <span>EDGE AI CV • {exitCaptureCam.state}</span>
              </div>

              {exitCaptureCam.last_recognition && (
                <div className="absolute bottom-3 left-3 flex items-center gap-1.5 text-[11px] font-bold text-blue-300 bg-black/85 backdrop-blur-md px-3 py-1 rounded-lg border border-blue-500/40">
                  <span>Oxirgi:</span>
                  <span className="font-mono text-white bg-blue-950/80 px-1.5 py-0.5 rounded border border-blue-500/30">
                    {exitCaptureCam.last_recognition}
                  </span>
                </div>
              )}
            </div>

            {/* Exit Session Payment Details */}
            {exitSession ? (
              <div className="p-3.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] flex items-center justify-between animate-in zoom-in-95">
                <div>
                  <div className="text-[11px] font-bold text-[var(--mg-text-primary)] uppercase">
                    Chiqishdagi Avtomobil
                  </div>
                  <div className="flex items-center gap-3 text-xs mt-0.5">
                    <span className="text-[var(--mg-text-secondary)]">
                      Vaqt: <b className="text-[var(--mg-text-primary)]">{exitSession.duration_min} daq</b>
                    </span>
                    <span className="text-[var(--mg-text-secondary)]">
                      To'lov: <b className="text-[var(--mg-success)] text-sm">{exitSession.final_fee.toLocaleString()} so'm</b>
                    </span>
                  </div>
                </div>
                <PlateBadge plate={exitSession.plate_number} size="md" />
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] text-xs text-[var(--mg-text-muted)] text-center">
                Chiqishda avtomobil harakati kutilmoqda (ANPR faol)...
              </div>
            )}

            {/* Physical Barrier Visualization */}
            <div className="p-4 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)]">
              <div className="text-xs font-semibold text-[var(--mg-text-secondary)] mb-3 flex items-center justify-between">
                <span>Chiqish Shlagbaumi Holati</span>
                <span className="text-[11px] text-[var(--mg-text-muted)]">
                  Avto-yopilish: {exitBarrier.auto_close_sec || 10}s
                </span>
              </div>

              <div className="h-14 relative flex items-center px-4 bg-slate-900 rounded-xl overflow-hidden">
                <div className="w-5 h-10 bg-amber-500 rounded-sm shadow-md flex items-center justify-center z-10">
                  <div
                    className={`w-2.5 h-2.5 rounded-full ${
                      exitBarrier.status === 'OPEN'
                        ? 'bg-emerald-400 shadow-lg shadow-emerald-400/80'
                        : 'bg-rose-500'
                    }`}
                  ></div>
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

      {/* LIVE ACTIVITY LOG (FULL WIDTH PRODUCTION DASHBOARD) */}
      <div className="mg-card flex flex-col shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-[14px] font-bold text-[var(--mg-text-primary)]">
              Jonli Hodisalar Jurnali (Real-time Activity Log)
            </h3>
            <p className="text-xs text-[var(--mg-text-secondary)]">
              Markaziy backend va Edge ANPR kameralari orqali qayd etilgan hodisalar oqimi
            </p>
          </div>
          <span className="mg-badge mg-badge-success">
            <span className="mg-badge-dot"></span>
            <span>Real-time Faol</span>
          </span>
        </div>

        <div className="space-y-2 flex-1 overflow-y-auto max-h-80 pr-1">
          {liveLogs.length > 0 ? (
            liveLogs.map((log) => (
              <div
                key={log.id}
                className="p-3.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] flex items-center justify-between text-xs transition-all hover:bg-[var(--mg-surface)]"
              >
                <div className="flex items-center gap-3.5">
                  <span
                    className={`p-2 rounded-lg ${
                      log.type === 'ENTRY'
                        ? 'bg-[var(--mg-success-light)] text-[var(--mg-success)]'
                        : 'bg-[var(--mg-info-light)] text-[var(--mg-info)]'
                    }`}
                  >
                    {log.type === 'ENTRY' ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </span>
                  <PlateBadge plate={log.plate} size="sm" />
                  <span className="text-[var(--mg-text-primary)] font-medium text-[13px]">
                    {log.text}
                  </span>
                </div>
                <span className="text-[11px] text-[var(--mg-text-muted)] font-mono">
                  {new Date(log.time).toLocaleTimeString()}
                </span>
              </div>
            ))
          ) : (
            <div className="text-center py-16 text-xs text-[var(--mg-text-muted)] space-y-1">
              <p className="font-semibold text-[var(--mg-text-secondary)]">
                Jonli hodisalar kutilmoqda...
              </p>
              <p>Avtomobil videoda harakatlanganda bu yerda real vaqtda qayd etiladi.</p>
            </div>
          )}
        </div>
      </div>

      {/* CASHIER PAYMENT MODAL */}
      {showPaymentModal && exitSession && (
        <div className="mg-modal-overlay animate-in fade-in duration-150">
          <div className="mg-modal w-full max-w-md">
            <div className="mg-modal-header">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[var(--mg-text-primary)]" />
                <h3 className="mg-modal-title">Chiqish To'lovi Kassasi</h3>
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
                  <span className="text-[var(--mg-success)] text-base">
                    {exitSession.final_fee.toLocaleString()} so'm
                  </span>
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
                        paymentMethod === m ? 'mg-btn-primary' : 'mg-btn-secondary'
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
                <span>
                  {processingPayment ? "To'lanmoqda..." : "To'lovni Tasdiqlash & Shlagbaumni Ochish"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REAL CAMERA RTSP & VIDEO CONFIGURATION MODAL */}
      <CameraConfigModal
        isOpen={showConfigModal}
        defaultCameraId={configTargetCam}
        onClose={() => setShowConfigModal(false)}
        onSuccess={() => {
          setStreamVersion(Date.now());
          fetchBarriers();
          fetchCaptureCameras();
          fetchAvailableVideos();
        }}
      />
    </div>
  );
};
