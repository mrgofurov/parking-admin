import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Barrier, Camera as LaneCamera, ParkingSession } from '../types';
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
  MonitorX,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { LiveCamera } from '../components/common/LiveCamera';
import { CameraConfigModal } from '../components/common/CameraConfigModal';
import { formatTime } from '../utils/time';
import { BarrierArm } from '../components/common/BarrierArm';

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

// Local development plays test videos from a capture-service on this machine.
// In production the cameras are at the branch and come through the backend.
const LOCAL_CAPTURE = import.meta.env.DEV;

export const LiveMonitor: React.FC = () => {
  const [cameras, setCameras] = useState<LaneCamera[] | null>(null);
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
  // Munis / UzQR request shown on the exit monitor for the current exit session
  const [exitQR, setExitQR] = useState<{ id: string; amount: number; provider: string; qr: string } | null>(null);
  const [mockPaying, setMockPaying] = useState(false);
  // operator barrier commands: in-flight state + last result per barrier
  const [barrierBusy, setBarrierBusy] = useState<{ [id: string]: 'open' | 'close' | 'clear' | undefined }>({});
  const [barrierResult, setBarrierResult] = useState<{ [id: string]: { ok: boolean; text: string; at: Date } }>({});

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

  const fetchCameras = async () => {
    try {
      const res = await api.get('/cameras');
      if (res.data.success) setCameras(res.data.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchCaptureCameras = async () => {
    if (!LOCAL_CAPTURE) return;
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
    if (!LOCAL_CAPTURE) return;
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
    fetchCameras();
    fetchCaptureCameras();
    fetchAvailableVideos();
    const interval = setInterval(fetchCaptureCameras, 2500);
    return () => clearInterval(interval);
  }, []);

  // The backend may be restarting when the page opens.
  useEffect(() => {
    if (cameras) return;
    const retry = setInterval(fetchCameras, 5000);
    return () => clearInterval(retry);
  }, [cameras]);

  // Listen to WebSocket events from Go backend
  useEffect(() => {
    if (!lastEvent) return;

    if (lastEvent.type === 'VEHICLE_ENTRY') {
      const sess = lastEvent.payload as ParkingSession;
      setEntrySession(sess);
      // barrier state comes from BARRIER_STATUS (real hardware result)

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
        setExitQR(null);
        setShowPaymentModal(true);
      } else {
        setShowPaymentModal(false);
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
      if (p.action === 'created' || p.action === 'deleted' || p.action === 'updated') {
        fetchBarriers();
        return;
      }
      setBarriers((prev) => prev.map((b) => (b.id === p.barrier_id ? { ...b, status: p.status } : b)));
      if (p.hardware_error) {
        setLiveLogs((prev) => [
          {
            id: Math.random().toString(),
            time: new Date(),
            type: 'ERROR',
            plate: '',
            text: `${p.name}: shlagbaum OCHILMADI — ${p.hardware_error}`,
          },
          ...prev.slice(0, 24),
        ]);
      }
    } else if (lastEvent.type === 'LANE_DISPLAY') {
      const p = lastEvent.payload;
      if (p.direction === 'EXIT' && p.state === 'PAYMENT_REQUIRED' && p.payment_request_id) {
        setExitQR({
          id: p.payment_request_id,
          amount: p.amount,
          provider: (p.qr_payload || '').startsWith('MOCK-') ? 'MOCK' : 'MUNIS',
          qr: p.qr_payload || '',
        });
      }
    } else if (lastEvent.type === 'VEHICLE_EXIT_UNKNOWN') {
      const p = lastEvent.payload;
      setLiveLogs((prev) => [
        {
          id: Math.random().toString(),
          time: new Date(),
          type: 'ERROR',
          plate: p.plate_number,
          text: `Chiqishda ${p.plate_number}: kirish sessiyasi topilmadi — operator tekshirsin`,
        },
        ...prev.slice(0, 24),
      ]);
    } else if (lastEvent.type === 'PAYMENT_SUCCESS') {
      setShowPaymentModal(false);
      setExitQR(null);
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

  // Barrier Actions — send the command to the device and show what happened
  const logBarrier = (text: string, ok: boolean) =>
    setLiveLogs((prev) => [
      { id: Math.random().toString(), time: new Date(), type: ok ? 'BARRIER' : 'ERROR', plate: '', text },
      ...prev.slice(0, 24),
    ]);

  const runBarrierCommand = async (barrier: Barrier, kind: 'open' | 'close') => {
    if (!barrier?.id || barrier.id.endsWith('-barrier')) {
      setBarrierResult((p) => ({ ...p, [barrier.id]: { ok: false, text: 'Shlagbaum tizimda topilmadi (Qurilmalar sahifasida qo\'shing)', at: new Date() } }));
      return;
    }
    setBarrierBusy((p) => ({ ...p, [barrier.id]: kind }));
    try {
      const res =
        kind === 'open'
          ? await api.post(`/barriers/${barrier.id}/open`, { reason: 'Operator tomonidan majburiy ochildi' })
          : await api.post(`/barriers/${barrier.id}/car-passed`);
      const text = kind === 'open' ? "Ochish buyrug'i shlagbaumga yuborildi" : res.data.message || 'Yopildi';
      setBarrierResult((p) => ({ ...p, [barrier.id]: { ok: true, text, at: new Date() } }));
      logBarrier(`${barrier.name}: ${kind === 'open' ? 'operator majburiy ochdi' : res.data.message}`, true);
      fetchBarriers();
    } catch (err: any) {
      const text = err.response?.data?.message || "Server bilan aloqa yo'q";
      setBarrierResult((p) => ({ ...p, [barrier.id]: { ok: false, text, at: new Date() } }));
      logBarrier(`${barrier.name}: ${text}`, false);
    } finally {
      setBarrierBusy((p) => ({ ...p, [barrier.id]: undefined }));
    }
  };

  // The car on the exit monitor left but the camera did not notice: send the
  // monitor home without opening the barrier (the next queued car gets its turn).
  const clearExitScreen = async () => {
    // The lane the monitor and capture-service work on (same choice as the live view).
    const exitCam =
      cameras?.find((c) => c.direction === 'EXIT' && c.source === 'CAPTURE_SERVICE') ??
      cameras?.find((c) => c.direction === 'EXIT');
    if (!exitCam) {
      setBarrierResult((p) => ({ ...p, [exitBarrier.id]: { ok: false, text: 'Chiqish kamerasi topilmadi', at: new Date() } }));
      return;
    }
    if (
      !window.confirm(
        "Monitordagi mashina haqiqatan ketganmi?\n\nEkran bosh sahifaga qaytadi. Orqada navbatda turgan mashina bo'lsa, endi uning navbati: u to'lagan yoki bepul bo'lsa, shlagbaum unga ochiladi.",
      )
    ) {
      return;
    }
    const code = exitCam.code;
    setBarrierBusy((p) => ({ ...p, [exitBarrier.id]: 'clear' }));
    try {
      const res = await api.post(`/display/${encodeURIComponent(code)}/clear`);
      const text = res.data.message || 'Monitor bosh sahifaga qaytdi';
      setBarrierResult((p) => ({ ...p, [exitBarrier.id]: { ok: true, text, at: new Date() } }));
      if (res.data.data?.cleared) {
        setExitQR(null);
        logBarrier(`Chiqish monitori: operator ekranni tozaladi`, true);
      }
    } catch (err: any) {
      const text = err.response?.data?.message || "Server bilan aloqa yo'q";
      setBarrierResult((p) => ({ ...p, [exitBarrier.id]: { ok: false, text, at: new Date() } }));
    } finally {
      setBarrierBusy((p) => ({ ...p, [exitBarrier.id]: undefined }));
    }
  };

  const handleMockPay = async () => {
    if (!exitQR) return;
    setMockPaying(true);
    try {
      await api.post(`/payment-requests/${exitQR.id}/mock-pay`);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Sinov to\'lovida xatolik');
    } finally {
      setMockPaying(false);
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

  const liveCameraId = (direction: 'ENTRY' | 'EXIT') =>
    cameras ? (cameras.find((c) => c.direction === direction && c.source === 'CAPTURE_SERVICE')?.id ?? null) : undefined;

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
              fetchCameras();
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
                  {entryCaptureCam.name}{LOCAL_CAPTURE && ` • ${entryCaptureCam.fps} FPS`}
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

          <div className="p-5 space-y-4 flex-1 flex flex-col">
            {/* Real Video Selector from test-videos/ */}
            {LOCAL_CAPTURE && (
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
            )}

            {/* Real Live Video Feed from parking-capture-service (With Live Bounding Boxes & HUD) */}
            <div className="rounded-2xl bg-black border border-[var(--mg-border)] relative overflow-hidden aspect-video group shadow-inner">
              {LOCAL_CAPTURE ? (
                <img
                  src={`/capture-api/cameras/cam-entry/stream?v=${streamVersion}`}
                  alt="Kirish Yo'lagi Jonli Video Kamera"
                  className="absolute inset-0 w-full h-full object-contain bg-black"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = `/capture-api/cameras/cam-entry/snapshot?v=${Date.now()}`;
                  }}
                />
              ) : (
                <LiveCamera cameraId={liveCameraId('ENTRY')} alt="Kirish Yo'lagi Jonli Video Kamera" />
              )}

              {/* Edge Telemetry Badge Overlay */}
              {LOCAL_CAPTURE && (
                <div className="absolute top-3 left-3 flex items-center gap-1.5 text-[10px] font-bold text-slate-200 bg-black/80 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/10">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                  <span>EDGE AI CV • {entryCaptureCam.state}</span>
                </div>
              )}

              {entryCaptureCam.last_recognition && (
                <div className="absolute bottom-3 left-3 flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 bg-black/85 backdrop-blur-md px-3 py-1 rounded-lg border border-emerald-500/40">
                  <span>Oxirgi:</span>
                  <span className="font-mono text-white bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-500/30">
                    {entryCaptureCam.last_recognition}
                  </span>
                </div>
              )}
            </div>

            {/* Detection Summary (same height as the exit lane's box) */}
            {entrySession ? (
              <div className="h-[68px] px-3.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] flex items-center justify-between animate-in zoom-in-95">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[var(--mg-success)]" />
                  <div>
                    <div className="text-[11px] font-bold text-[var(--mg-text-primary)] uppercase">
                      Kirgan Avtomobil
                    </div>
                    <div className="text-xs text-[var(--mg-text-secondary)]">
                      Sessiya: {entrySession.session_code} • {formatTime(entrySession.entry_time)}
                    </div>
                  </div>
                </div>
                <PlateBadge plate={entrySession.plate_number} size="md" />
              </div>
            ) : (
              <div className="h-[68px] px-3.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] text-xs text-[var(--mg-text-muted)] flex items-center justify-center">
                Kirishda avtomobil harakati kutilmoqda (ANPR faol)...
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

              <BarrierArm open={entryBarrier.status === 'OPEN'} />
            </div>

            {/* Operator Actions */}
            <div className="mt-auto space-y-2">
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  onClick={() => runBarrierCommand(entryBarrier, 'open')}
                  disabled={!!barrierBusy[entryBarrier.id]}
                  className="mg-btn mg-btn-primary !h-11 w-full font-bold"
                >
                  <Unlock className="w-4 h-4" />
                  <span>{barrierBusy[entryBarrier.id] === 'open' ? 'Ochilmoqda…' : 'Majburiy Ochish'}</span>
                </button>

                <button
                  onClick={() => runBarrierCommand(entryBarrier, 'close')}
                  disabled={!!barrierBusy[entryBarrier.id]}
                  className="mg-btn mg-btn-secondary !h-11 w-full font-bold"
                >
                  <CheckCircle2 className="w-4 h-4 text-[var(--mg-success)]" />
                  <span>{barrierBusy[entryBarrier.id] === 'close' ? 'Yopilmoqda…' : "Mashina O'tdi"}</span>
                </button>
              </div>
              <BarrierResultLine result={barrierResult[entryBarrier.id]} />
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
                  {exitCaptureCam.name}{LOCAL_CAPTURE && ` • ${exitCaptureCam.fps} FPS`}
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

          <div className="p-5 space-y-4 flex-1 flex flex-col">
            {/* Real Video Selector from test-videos/ */}
            {LOCAL_CAPTURE && (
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
            )}

            {/* Real Live Video Feed from parking-capture-service (With Live Bounding Boxes & HUD) */}
            <div className="rounded-2xl bg-black border border-[var(--mg-border)] relative overflow-hidden aspect-video group shadow-inner">
              {LOCAL_CAPTURE ? (
                <img
                  src={`/capture-api/cameras/cam-exit/stream?v=${streamVersion}`}
                  alt="Chiqish Yo'lagi Jonli Video Kamera"
                  className="absolute inset-0 w-full h-full object-contain bg-black"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = `/capture-api/cameras/cam-exit/snapshot?v=${Date.now()}`;
                  }}
                />
              ) : (
                <LiveCamera cameraId={liveCameraId('EXIT')} alt="Chiqish Yo'lagi Jonli Video Kamera" />
              )}

              {/* Edge Telemetry Badge Overlay */}
              {LOCAL_CAPTURE && (
                <div className="absolute top-3 left-3 flex items-center gap-1.5 text-[10px] font-bold text-slate-200 bg-black/80 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/10">
                  <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping"></span>
                  <span>EDGE AI CV • {exitCaptureCam.state}</span>
                </div>
              )}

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
              <div className="h-[68px] px-3.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] flex items-center justify-between animate-in zoom-in-95">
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
              <div className="h-[68px] px-3.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] text-xs text-[var(--mg-text-muted)] flex items-center justify-center">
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

              <BarrierArm open={exitBarrier.status === 'OPEN'} />
            </div>

            {/* Operator Actions */}
            <div className="mt-auto space-y-2">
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
                    onClick={() => runBarrierCommand(exitBarrier, 'open')}
                    disabled={!!barrierBusy[exitBarrier.id]}
                    className="mg-btn mg-btn-primary !h-11 w-full font-bold"
                  >
                    <Unlock className="w-4 h-4" />
                    <span>{barrierBusy[exitBarrier.id] === 'open' ? 'Ochilmoqda…' : 'Majburiy Ochish'}</span>
                  </button>
                )}

                <button
                  onClick={() => runBarrierCommand(exitBarrier, 'close')}
                  disabled={!!barrierBusy[exitBarrier.id]}
                  className="mg-btn mg-btn-secondary !h-11 w-full font-bold"
                >
                  <CheckCircle2 className="w-4 h-4 text-[var(--mg-success)]" />
                  <span>{barrierBusy[exitBarrier.id] === 'close' ? 'Yopilmoqda…' : "Mashina O'tdi"}</span>
                </button>
              </div>
              {exitSession && exitSession.final_fee > 0 && exitSession.status === 'ACTIVE' && (
                <button
                  onClick={() => runBarrierCommand(exitBarrier, 'open')}
                  disabled={!!barrierBusy[exitBarrier.id]}
                  className="w-full text-[11px] text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)] underline underline-offset-2"
                >
                  To'lovsiz majburiy ochish
                </button>
              )}
              <button
                onClick={clearExitScreen}
                disabled={!!barrierBusy[exitBarrier.id] || !cameras}
                title="Mashina ketgan, lekin monitorda hali turibdi: ekranni bosh sahifaga qaytaradi (bu mashina uchun shlagbaum ochilmaydi)"
                className="mg-btn mg-btn-ghost !h-9 w-full !text-xs text-[var(--mg-text-secondary)]"
              >
                <MonitorX className="w-4 h-4" />
                <span>{barrierBusy[exitBarrier.id] === 'clear' ? 'Tozalanmoqda…' : 'Monitor ekranini tozalash'}</span>
              </button>
              <BarrierResultLine result={barrierResult[exitBarrier.id]} />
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
                        : log.type === 'ERROR'
                          ? 'bg-[var(--mg-danger-light)] text-[var(--mg-danger)]'
                          : 'bg-[var(--mg-info-light)] text-[var(--mg-info)]'
                    }`}
                  >
                    {log.type === 'ENTRY' ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </span>
                  {log.plate && <PlateBadge plate={log.plate} size="sm" />}
                  <span className="text-[var(--mg-text-primary)] font-medium text-[13px]">
                    {log.text}
                  </span>
                </div>
                <span className="text-[11px] text-[var(--mg-text-muted)] font-mono">
                  {formatTime(log.time)}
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

              <div className="p-3 rounded-xl border border-[var(--mg-border)] text-xs space-y-2">
                <div className="font-semibold text-[var(--mg-text-primary)]">UzQR (Munis)</div>
                {exitQR ? (
                  <>
                    <div className="text-[var(--mg-text-secondary)]">
                      QR mijoz monitorida ko'rsatilmoqda ({exitQR.amount.toLocaleString()} so'm). To'lov tushishi bilan
                      shlagbaum avtomatik ochiladi.
                    </div>
                    {exitQR.provider === 'MOCK' && (
                      <button
                        type="button"
                        onClick={handleMockPay}
                        disabled={mockPaying}
                        className="mg-btn mg-btn-secondary !h-8 !text-xs w-full"
                      >
                        {mockPaying ? 'Yuborilmoqda...' : "Sinov: QR to'lovini simulyatsiya qilish"}
                      </button>
                    )}
                  </>
                ) : (
                  <div className="text-[var(--mg-text-muted)]">QR yaratilmagan (Munis sozlanmagan yoki xatolik). Kassada qabul qiling.</div>
                )}
              </div>

              <div className="space-y-2">
                <label className="mg-form-label">Kassada to'lov usuli</label>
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

const BarrierResultLine: React.FC<{ result?: { ok: boolean; text: string; at: Date } }> = ({ result }) => (
  <div
    className={`min-h-[20px] text-[11.5px] font-medium flex items-center gap-1.5 ${
      result ? (result.ok ? 'text-[var(--mg-success)]' : 'text-[var(--mg-danger)]') : 'text-[var(--mg-text-muted)]'
    }`}
  >
    {result ? (
      <>
        {result.ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <X className="w-3.5 h-3.5 shrink-0" />}
        <span className="truncate">{result.text}</span>
        <span className="ml-auto font-mono text-[var(--mg-text-muted)]">
          {formatTime(result.at)}
        </span>
      </>
    ) : null}
  </div>
);
