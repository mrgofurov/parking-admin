import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Camera, Barrier, BarrierControlType, CameraSource, DeviceAgent, DeviceHealth, DeviceStatusMap } from '../types';
import {
  Video,
  RefreshCw,
  Sliders,
  Wifi,
  Settings,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  X,
  Monitor,
  Copy,
  DoorOpen,
  Server,
  KeyRound,
  Download,
  Spline,
} from 'lucide-react';
import { CameraConfigModal } from '../components/common/CameraConfigModal';
import { LaneGeometryModal } from '../components/common/LaneGeometryModal';

const CONTROL_TYPES: { value: BarrierControlType; label: string; hint: string }[] = [
  {
    value: 'HIKVISION_IO',
    label: 'Hikvision kamera relay chiqishi',
    hint: "Shlagbaum kameraning Alarm Out (relay) chiqishiga ulangan. Kamerada chiqishni 'pulse' rejimiga (1-3 s) sozlang.",
  },
  {
    value: 'HIKVISION_GATE',
    label: 'Hikvision barrier gate (ISAPI Parking)',
    hint: "Hikvision kirish/chiqish ANPR kamerasi yoki shlagbaum kontrolleri o'z 'barrierGate' buyrug'i bilan.",
  },
  { value: 'HTTP_RELAY', label: 'HTTP relay kontroller', hint: "ESP32 / Shelly kabi qurilma: ochish uchun URL'ga POST yuboriladi." },
  { value: 'NONE', label: 'Dasturiy (qurilmasiz, sinov)', hint: 'Faqat tizimda holat o\'zgaradi, qurilmaga buyruq yuborilmaydi.' },
];

const SOURCES: { value: CameraSource; label: string; hint: string }[] = [
  {
    value: 'HIKVISION_ANPR',
    label: "Hikvision ANPR/LPR (raqamni kamera o'qiydi)",
    hint: 'Kamera raqamni o\'zi taniydi va HTTP Listening orqali backendga yuboradi.',
  },
  {
    value: 'CAPTURE_SERVICE',
    label: "Oddiy IP kamera (raqamni capture-service o'qiydi)",
    hint: "RTSP oqimi parking-capture-service'da YOLO + OCR orqali o'qiladi.",
  },
];

// Backend address cameras / device-agents should use: the public API domain
// set at build time (VITE_PUBLIC_API_URL), else the dev backend on :8085.
const backendBase = () =>
  (import.meta.env.VITE_PUBLIC_API_URL as string | undefined)?.replace(/\/$/, '') ||
  `${window.location.protocol}//${window.location.hostname}:8085`;

export const Devices: React.FC = () => {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [barriers, setBarriers] = useState<Barrier[]>([]);
  const [agents, setAgents] = useState<DeviceAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);

  // capture-service RTSP / video modal
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [selectedConfigCam, setSelectedConfigCam] = useState<string>('cam-entry');

  // camera modal
  const [showCamModal, setShowCamModal] = useState(false);
  const [editingCam, setEditingCam] = useState<Camera | null>(null);
  const [geometryCam, setGeometryCam] = useState<Camera | null>(null);
  const [camForm, setCamForm] = useState({
    name: '',
    direction: 'ENTRY' as 'ENTRY' | 'EXIT',
    code: '',
    source: 'HIKVISION_ANPR' as CameraSource,
    barrier_id: '',
    ip_address: '',
    rtsp_url: '',
    rtsp_port: 554,
    stream_channel: 102,
    username: 'admin',
    password: '',
    min_confidence: 0,
  });
  const [savingCam, setSavingCam] = useState(false);
  const [showRtspOverride, setShowRtspOverride] = useState(false);

  // barrier modal
  const [showBarrierModal, setShowBarrierModal] = useState(false);
  const [editingBarrier, setEditingBarrier] = useState<Barrier | null>(null);
  const [barrierForm, setBarrierForm] = useState({
    name: '',
    direction: 'ENTRY' as 'ENTRY' | 'EXIT',
    control_type: 'HIKVISION_IO' as BarrierControlType,
    relay_url: '',
    device_host: '',
    device_username: 'admin',
    device_password: '',
    device_port: 80,
    output_id: 1,
    close_output_id: 0,
    close_url: '',
    auto_close_sec: 10,
    agent_id: '',
  });
  const [savingBarrier, setSavingBarrier] = useState(false);

  // device-agent modals
  const [showAgentModal, setShowAgentModal] = useState(false);
  const [agentName, setAgentName] = useState('');
  const [savingAgent, setSavingAgent] = useState(false);
  // token is shown once, right after create / rotate
  const [issuedToken, setIssuedToken] = useState<{ agent: DeviceAgent; token: string } | null>(null);

  const [pingingBarrierId, setPingingBarrierId] = useState<string | null>(null);
  const [barrierPingResult, setBarrierPingResult] = useState<{
    [id: string]: { message: string; isAlive: boolean };
  }>({});
  const [openingId, setOpeningId] = useState<string | null>(null);
  // live online / offline of cameras and barriers (backend device monitor)
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatusMap>({ cameras: {}, barriers: {} });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [cRes, bRes, aRes] = await Promise.all([
        api.get('/cameras'),
        api.get('/barriers'),
        api.get('/agents').catch(() => null), // older backend without agents
      ]);
      if (cRes.data.success) setCameras(cRes.data.data || []);
      if (bRes.data.success) setBarriers(bRes.data.data || []);
      if (aRes?.data.success) setAgents(aRes.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // agent online / offline changes by itself: refresh just that list
  useEffect(() => {
    const t = setInterval(() => {
      api
        .get('/agents')
        .then((r) => r.data.success && setAgents(r.data.data || []))
        .catch(() => {});
    }, 15000);
    return () => clearInterval(t);
  }, []);

  // cameras / barriers too: the backend checks them every ~30 s
  const refreshDeviceStatus = () =>
    api
      .get('/devices/status')
      .then((r) => r.data.success && setDeviceStatus(r.data.data))
      .catch(() => {}); // older backend without the monitor
  useEffect(() => {
    refreshDeviceStatus();
    const t = setInterval(refreshDeviceStatus, 10000);
    return () => clearInterval(t);
  }, []);
  const camHealth = (cam: Camera) => deviceStatus.cameras[cam.id] || cam.health;
  const barrierHealth = (b: Barrier) => deviceStatus.barriers[b.id] || b.health;

  const copy = (text: string, key: string) => {
    navigator.clipboard?.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 1500);
  };

  // ---- camera CRUD ----
  const openAddCam = () => {
    setEditingCam(null);
    setCamForm({
      name: '',
      direction: 'ENTRY',
      code: '',
      source: 'HIKVISION_ANPR',
      barrier_id: '',
      ip_address: '',
      rtsp_url: '',
      rtsp_port: 554,
      stream_channel: 102,
      username: 'admin',
      password: '',
      min_confidence: 0,
    });
    setShowRtspOverride(false);
    setShowCamModal(true);
  };

  const openEditCam = (cam: Camera) => {
    setEditingCam(cam);
    setCamForm({
      name: cam.name,
      direction: cam.direction,
      code: cam.code || '',
      source: cam.source || 'HIKVISION_ANPR',
      barrier_id: cam.barrier_id || '',
      ip_address: cam.ip_address || '',
      rtsp_url: cam.rtsp_url || '',
      rtsp_port: cam.rtsp_port || 554,
      stream_channel: cam.stream_channel || 102,
      username: cam.username || 'admin',
      password: '',
      min_confidence: cam.min_confidence || 0,
    });
    setShowRtspOverride(!!cam.rtsp_url);
    setShowCamModal(true);
  };

  const saveCam = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCam(true);
    try {
      const payload = {
        ...camForm,
        name: camForm.name.trim(),
        code: camForm.code.trim(),
        barrier_id: camForm.barrier_id || null,
        ip_address: camForm.ip_address.trim(),
        rtsp_url: showRtspOverride ? camForm.rtsp_url.trim() : '',
        rtsp_port: Number(camForm.rtsp_port) || 554,
        stream_channel: Number(camForm.stream_channel) || 102,
        username: camForm.username.trim(),
        min_confidence: Number(camForm.min_confidence) || 0,
      };
      if (editingCam) await api.put(`/cameras/${editingCam.id}`, payload);
      else await api.post('/cameras', payload);
      setShowCamModal(false);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setSavingCam(false);
    }
  };

  const deleteCam = async (cam: Camera) => {
    if (!window.confirm(`"${cam.name}" kamerasini o'chirishni tasdiqlaysizmi?`)) return;
    try {
      await api.delete(`/cameras/${cam.id}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || "Kamerani o'chirishda xatolik");
    }
  };

  // ---- barrier CRUD ----
  const openAddBarrier = () => {
    setEditingBarrier(null);
    setBarrierForm({
      name: '',
      direction: 'ENTRY',
      control_type: 'HIKVISION_IO',
      relay_url: '',
      device_host: '',
      device_username: 'admin',
      device_password: '',
      device_port: 80,
      output_id: 1,
      close_output_id: 0,
      close_url: '',
      auto_close_sec: 10,
      agent_id: '',
    });
    setShowBarrierModal(true);
  };

  const openEditBarrier = (b: Barrier) => {
    setEditingBarrier(b);
    setBarrierForm({
      name: b.name,
      direction: b.direction,
      control_type: b.control_type || 'HTTP_RELAY',
      relay_url: b.relay_url || '',
      device_host: b.device_host || '',
      device_username: b.device_username || 'admin',
      device_password: '',
      device_port: b.device_port || 80,
      output_id: b.output_id || 1,
      close_output_id: b.close_output_id || 0,
      close_url: b.close_url || '',
      auto_close_sec: b.auto_close_sec || 10,
      agent_id: b.agent_id || '',
    });
    setShowBarrierModal(true);
  };

  const saveBarrier = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBarrier(true);
    try {
      const payload = {
        ...barrierForm,
        name: barrierForm.name.trim(),
        relay_url: barrierForm.relay_url.trim(),
        device_host: barrierForm.device_host.trim(),
        output_id: Number(barrierForm.output_id) || 1,
        device_port: Number(barrierForm.device_port) || 80,
        close_output_id: Number(barrierForm.close_output_id) || 0,
        close_url: barrierForm.close_url.trim(),
        auto_close_sec: Number(barrierForm.auto_close_sec) || 10,
        agent_id: barrierForm.control_type === 'NONE' ? '' : barrierForm.agent_id, // '' = the backend itself
      };
      if (editingBarrier) await api.put(`/barriers/${editingBarrier.id}`, payload);
      else await api.post('/barriers', payload);
      setShowBarrierModal(false);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setSavingBarrier(false);
    }
  };

  const deleteBarrier = async (b: Barrier) => {
    if (!window.confirm(`"${b.name}" shlagbaumini tizimdan o'chirishni tasdiqlaysizmi?`)) return;
    try {
      await api.delete(`/barriers/${b.id}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || "Shlagbaumni o'chirishda xatolik");
    }
  };

  const pingBarrier = async (id: string) => {
    setPingingBarrierId(id);
    try {
      const res = await api.post(`/barriers/${id}/ping`);
      const data = res.data.data;
      setBarrierPingResult((p) => ({ ...p, [id]: { message: data.message || '', isAlive: !!data.is_alive } }));
    } catch (err: any) {
      setBarrierPingResult((p) => ({
        ...p,
        [id]: { message: err.response?.data?.message || "Aloqa yo'q", isAlive: false },
      }));
    } finally {
      setPingingBarrierId(null);
    }
  };

  const openBarrier = async (id: string) => {
    setOpeningId(id);
    try {
      await api.post(`/barriers/${id}/open`, { reason: 'Qurilmalar sahifasidan sinov' });
      setBarrierPingResult((p) => ({ ...p, [id]: { message: 'Ochish buyrug\'i yuborildi', isAlive: true } }));
      fetchData();
    } catch (err: any) {
      setBarrierPingResult((p) => ({
        ...p,
        [id]: { message: err.response?.data?.message || 'Ochilmadi', isAlive: false },
      }));
    } finally {
      setOpeningId(null);
    }
  };

  // ---- device-agents ----
  const createAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAgent(true);
    try {
      const res = await api.post('/agents', { name: agentName.trim() });
      setShowAgentModal(false);
      setAgentName('');
      setIssuedToken(res.data.data);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Agent yaratilmadi');
    } finally {
      setSavingAgent(false);
    }
  };

  const rotateAgentToken = async (a: DeviceAgent) => {
    if (
      !window.confirm(
        `"${a.name}" uchun yangi token yaratilsinmi?\nEski token darhol ishlamay qoladi va agent uziladi — yangi tokenni agent sozlamasiga yozish kerak bo'ladi.`,
      )
    )
      return;
    try {
      const res = await api.post(`/agents/${a.id}/rotate-token`);
      setIssuedToken(res.data.data);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Token yangilanmadi');
    }
  };

  // Setup .exe with this agent's settings inside: on the parking PC (touch
  // screen, no keyboard) open the admin panel, download, double-tap, "Yes".
  const [downloadingAgent, setDownloadingAgent] = useState<string | null>(null);
  const downloadWindowsInstaller = async (a: DeviceAgent, askFirst = true) => {
    if (
      askFirst &&
      !window.confirm(
        `"${a.name}" uchun Windows o'rnatuvchi yuklab olinsinmi?\n\n` +
          "Faylning ichida yangi token bo'ladi: hozir o'rnatilgan agent (bo'lsa) uziladi va shu fayl bilan qayta o'rnatilguncha ulanmaydi.",
      )
    )
      return;
    setDownloadingAgent(a.id);
    try {
      const res = await api.post(
        `/agents/${a.id}/windows-installer`,
        { server_url: backendBase() },
        { responseType: 'blob' },
      );
      const url = URL.createObjectURL(res.data as Blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'parking-agent-setup.exe';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setIssuedToken(null); // the token shown before is no longer valid
      fetchData();
    } catch (err: any) {
      let msg = "O'rnatuvchi yuklab olinmadi";
      const data = err.response?.data;
      if (data instanceof Blob) {
        try {
          msg = JSON.parse(await data.text()).message || msg;
        } catch {
          /* not JSON */
        }
      }
      alert(msg);
    } finally {
      setDownloadingAgent(null);
    }
  };

  const deleteAgent = async (a: DeviceAgent) => {
    const bound = barriers.filter((b) => b.agent_id === a.id).length;
    const warn = bound > 0 ? `\n${bound} ta shlagbaum agentdan ajratiladi va buyruqlarni backend o'zi yuboradi.` : '';
    if (!window.confirm(`"${a.name}" agentini o'chirishni tasdiqlaysizmi?${warn}`)) return;
    try {
      await api.delete(`/agents/${a.id}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || "Agentni o'chirishda xatolik");
    }
  };

  const agentById = (id?: string | null) => agents.find((a) => a.id === id);
  const barrierName = (id?: string | null) => barriers.find((b) => b.id === id)?.name;
  const controlLabel = (t: BarrierControlType) => CONTROL_TYPES.find((c) => c.value === t)?.label || t;
  const needsDevice = barrierForm.control_type === 'HIKVISION_IO' || barrierForm.control_type === 'HIKVISION_GATE';

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--mg-text-primary)]">Qurilmalar</h1>
          <p className="text-xs text-[var(--mg-text-secondary)] mt-1">
            ANPR kameralari, shlagbaumlar va yo'lak monitorlari
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button onClick={openAddCam} className="mg-btn mg-btn-primary">
            <Plus className="w-4 h-4" />
            <span>Kamera qo'shish</span>
          </button>
          <button onClick={fetchData} className="mg-btn mg-btn-secondary" disabled={loading}>
            <RefreshCw className={`w-4 h-4 text-[var(--mg-text-secondary)] ${loading ? 'animate-spin' : ''}`} />
            <span>Yangilash</span>
          </button>
        </div>
      </div>

      {/* CAMERAS */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-[var(--mg-text-primary)] flex items-center gap-2">
          <Video className="w-4 h-4" />
          <span>Kameralar (yo'laklar)</span>
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {cameras.map((cam) => {
            const key = cam.code || cam.id;
            const webhookPath = `/api/v1/anpr/hikvision/${key}`;
            const displayUrl = `${window.location.origin}/display?camera=${encodeURIComponent(key)}`;
            const health = camHealth(cam);
            return (
              <div key={cam.id} className="mg-card flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3 gap-2">
                    <span className="font-bold text-[14px] text-[var(--mg-text-primary)]">{cam.name}</span>
                    <HealthBadge health={health} />
                  </div>

                  <div className="space-y-1.5 text-xs text-[var(--mg-text-secondary)]">
                    <Row label="Yo'nalish" value={cam.direction === 'ENTRY' ? 'Kirish' : 'Chiqish'} />
                    <Row label="Kod" value={cam.code || '—'} mono />
                    <Row
                      label="Manba"
                      value={cam.source === 'CAPTURE_SERVICE' ? 'Capture-service (RTSP)' : 'Hikvision ANPR'}
                    />
                    <Row label="IP manzil" value={cam.ip_address || '—'} mono />
                    {cam.source === 'CAPTURE_SERVICE' && (
                      <Row
                        label="Oqim"
                        value={
                          cam.rtsp_url
                            ? 'qo\'lda kiritilgan URL'
                            : `${cam.ip_address || '?'}:${cam.rtsp_port || 554} · ${(cam.stream_channel || 102) === 101 ? 'asosiy (101)' : 'sub-stream (102)'}`
                        }
                        mono
                      />
                    )}
                    <Row label="Shlagbaum" value={barrierName(cam.barrier_id) || 'Avtomatik (yo\'nalish bo\'yicha)'} />
                    <HealthRow health={health} />
                    <Row
                      label="Oxirgi signal"
                      value={cam.last_heartbeat && !cam.last_heartbeat.startsWith('0001') ? formatDateTime(cam.last_heartbeat) : '—'}
                    />
                  </div>

                  {cam.source !== 'CAPTURE_SERVICE' && (
                    <div className="mt-3 p-2.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] text-[11px] space-y-1">
                      <div className="font-semibold text-[var(--mg-text-primary)]">
                        Kamerada: Network → Advanced → HTTP Listening
                      </div>
                      <div className="text-[var(--mg-text-secondary)]">
                        IP: <span className="font-mono">{window.location.hostname}</span> · Port:{' '}
                        <span className="font-mono">8085</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[var(--mg-text-secondary)]">URL:</span>
                        <span className="font-mono truncate">{webhookPath}</span>
                        <button
                          type="button"
                          onClick={() => copy(`${backendBase()}${webhookPath}`, `wh-${cam.id}`)}
                          className="ml-auto text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)]"
                          title="Nusxa olish"
                        >
                          {copied === `wh-${cam.id}` ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--mg-border)] flex flex-wrap items-center gap-2">
                  <a href={displayUrl} target="_blank" rel="noreferrer" className="mg-btn mg-btn-secondary !h-8 !px-3 !text-xs">
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Monitor ekrani</span>
                  </a>
                  {cam.source === 'CAPTURE_SERVICE' && (
                    <button
                      onClick={() => {
                        setSelectedConfigCam(cam.code || (cam.direction === 'ENTRY' ? 'cam-entry' : 'cam-exit'));
                        setShowConfigModal(true);
                      }}
                      className="mg-btn mg-btn-secondary !h-8 !px-3 !text-xs"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>RTSP / video</span>
                    </button>
                  )}
                  {cam.source === 'CAPTURE_SERVICE' && (
                    <button
                      onClick={() => setGeometryCam(cam)}
                      className="mg-btn mg-btn-secondary !h-8 !px-3 !text-xs"
                      title="Nomer o'qiladigan zona va kirishni tasdiqlash chizig'i"
                    >
                      <Spline className="w-3.5 h-3.5" />
                      <span>
                        Zona
                        {(cam.lane_zone?.length || 0) >= 3 ? ' ✓' : ''}
                        {cam.direction === 'ENTRY' && (cam.confirm_line?.length || 0) === 2 ? ' + chiziq' : ''}
                      </span>
                    </button>
                  )}
                  <div className="ml-auto flex items-center gap-1.5">
                    <button onClick={() => openEditCam(cam)} className="mg-btn mg-btn-secondary !h-8 !w-8 !p-0" title="Tahrirlash">
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteCam(cam)}
                      className="mg-btn mg-btn-secondary !h-8 !w-8 !p-0 hover:text-[var(--mg-danger)]"
                      title="O'chirish"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* BARRIERS */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--mg-text-primary)] flex items-center gap-2">
            <Sliders className="w-4 h-4" />
            <span>Shlagbaumlar</span>
          </h2>
          <button onClick={openAddBarrier} className="mg-btn mg-btn-primary !h-8 !px-3 !text-xs">
            <Plus className="w-3.5 h-3.5" />
            <span>Shlagbaum qo'shish</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {barriers.map((b) => {
            const pRes = barrierPingResult[b.id];
            const target =
              b.control_type === 'HTTP_RELAY'
                ? b.relay_url
                : b.control_type === 'NONE'
                  ? '—'
                  : `${b.device_host || '?'} · ${b.control_type === 'HIKVISION_GATE' ? 'kanal' : 'chiqish'} #${b.output_id || 1}`;
            return (
              <div key={b.id} className="mg-card flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-bold text-[14px] text-[var(--mg-text-primary)]">{b.name}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <HealthBadge health={barrierHealth(b)} />
                      <span className={`mg-badge ${b.status === 'OPEN' ? 'mg-badge-success' : 'mg-badge-neutral'} font-bold`}>
                        {b.status === 'OPEN' ? 'OCHIQ' : 'YOPIQ'}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-xs text-[var(--mg-text-secondary)]">
                    <Row label="Yo'nalish" value={b.direction === 'ENTRY' ? 'Kirish' : 'Chiqish'} />
                    <Row label="Boshqaruv" value={controlLabel(b.control_type)} />
                    <Row label="Qurilma" value={target || "Sozlanmagan"} mono />
                    <HealthRow health={barrierHealth(b)} />
                    {b.agent_id && (
                      <Row
                        label="Agent orqali"
                        value={
                          agentById(b.agent_id) ? (
                            <AgentBadge agent={agentById(b.agent_id)!} />
                          ) : (
                            <span className="text-[var(--mg-danger)]">topilmadi</span>
                          )
                        }
                      />
                    )}
                    <Row label="Avto-yopilish" value={`${b.auto_close_sec || 10} soniya`} />
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--mg-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-h-[24px] text-[11px] font-semibold">
                    {pRes ? (
                      <span
                        className={`flex items-center gap-1 ${pRes.isAlive ? 'text-[var(--mg-success)]' : 'text-[var(--mg-danger)]'}`}
                      >
                        {pRes.isAlive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                        <span>{pRes.message}</span>
                      </span>
                    ) : (
                      <span className="text-[var(--mg-text-muted)] font-normal">Tekshirilmagan</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 self-end sm:self-auto">
                    <button
                      onClick={() => pingBarrier(b.id)}
                      disabled={pingingBarrierId === b.id}
                      className="mg-btn mg-btn-secondary !h-8 !px-2.5 !text-xs"
                      title="Qurilma bilan aloqa va login tekshiruvi"
                    >
                      <Wifi className="w-3.5 h-3.5" />
                      <span>{pingingBarrierId === b.id ? 'Sinov...' : 'Tekshirish'}</span>
                    </button>
                    <button
                      onClick={() => openBarrier(b.id)}
                      disabled={openingId === b.id}
                      className="mg-btn mg-btn-secondary !h-8 !px-2.5 !text-xs"
                      title="Shlagbaumni hozir ochish"
                    >
                      <DoorOpen className="w-3.5 h-3.5" />
                      <span>{openingId === b.id ? '...' : 'Ochish'}</span>
                    </button>
                    <button onClick={() => openEditBarrier(b)} className="mg-btn mg-btn-secondary !h-8 !w-8 !p-0" title="Tahrirlash">
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteBarrier(b)}
                      className="mg-btn mg-btn-secondary !h-8 !w-8 !p-0 hover:text-[var(--mg-danger)]"
                      title="O'chirish"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* DEVICE-AGENTS */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[var(--mg-text-primary)] flex items-center gap-2">
              <Server className="w-4 h-4" />
              <span>Device-agentlar</span>
            </h2>
            <p className="text-[11px] text-[var(--mg-text-muted)] mt-0.5">
              Backend parkovka tarmog'idan tashqarida bo'lsa, shlagbaum buyruqlarini parkovkadagi agent bajaradi
            </p>
          </div>
          <button onClick={() => setShowAgentModal(true)} className="mg-btn mg-btn-primary !h-8 !px-3 !text-xs">
            <Plus className="w-3.5 h-3.5" />
            <span>Agent qo'shish</span>
          </button>
        </div>

        {agents.length === 0 ? (
          <div className="mg-card text-xs text-[var(--mg-text-muted)]">
            Agent yo'q. Backend va uskunalar bitta lokal tarmoqda bo'lsa, agent kerak emas.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {agents.map((a) => {
              const bound = barriers.filter((b) => b.agent_id === a.id);
              return (
                <div key={a.id} className="mg-card flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-3 gap-2">
                      <span className="font-bold text-[14px] text-[var(--mg-text-primary)]">{a.name}</span>
                      <span className={`mg-badge ${a.online ? 'mg-badge-success' : 'mg-badge-danger'} font-bold`}>
                        {a.online ? 'ONLAYN' : 'OFLAYN'}
                      </span>
                    </div>
                    <div className="space-y-1.5 text-xs text-[var(--mg-text-secondary)]">
                      <Row label="Kompyuter" value={a.hostname || '—'} mono />
                      <Row label="Versiya" value={a.version || '—'} mono />
                      <Row label="IP (internet)" value={a.remote_addr || '—'} mono />
                      <Row label="Oxirgi aloqa" value={a.online ? 'hozir' : formatDateTime(a.last_seen_at)} />
                      <Row
                        label="Shlagbaumlar"
                        value={bound.length ? bound.map((b) => b.name).join(', ') : 'bog\'lanmagan'}
                      />
                    </div>
                  </div>
                  <div className="pt-3 border-t border-[var(--mg-border)] flex items-center justify-end gap-1.5">
                    <button
                      onClick={() => downloadWindowsInstaller(a)}
                      disabled={downloadingAgent === a.id}
                      className="mg-btn mg-btn-primary !h-8 !px-2.5 !text-xs"
                      title="Sozlamasi ichida tayyor .exe: parkovkadagi kompyuterda yuklab oling va ikki marta bosing"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{downloadingAgent === a.id ? 'Tayyorlanmoqda...' : "Windows o'rnatuvchi"}</span>
                    </button>
                    <button
                      onClick={() => rotateAgentToken(a)}
                      className="mg-btn mg-btn-secondary !h-8 !px-2.5 !text-xs"
                      title="Yangi token yaratish (eskisi bekor bo'ladi)"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Yangi token</span>
                    </button>
                    <button
                      onClick={() => deleteAgent(a)}
                      className="mg-btn mg-btn-secondary !h-8 !w-8 !p-0 hover:text-[var(--mg-danger)]"
                      title="O'chirish"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* AGENT CREATE MODAL */}
      {showAgentModal && (
        <div className="mg-modal-overlay animate-in fade-in duration-150">
          <div className="mg-modal w-full max-w-md">
            <div className="mg-modal-header">
              <h3 className="mg-modal-title">Yangi device-agent</h3>
              <button onClick={() => setShowAgentModal(false)} className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={createAgent}>
              <div className="mg-modal-body space-y-3.5 text-xs">
                <Field label="Nomi *" hint="Masalan, qaysi filial va qaysi kompyuter ekanini yozing">
                  <input
                    required
                    autoFocus
                    value={agentName}
                    onChange={(e) => setAgentName(e.target.value)}
                    placeholder="Markaziy filial — mini-PC"
                    className="mg-form-input"
                  />
                </Field>
              </div>
              <div className="mg-modal-footer">
                <button type="button" onClick={() => setShowAgentModal(false)} className="mg-btn mg-btn-secondary">
                  Bekor qilish
                </button>
                <button type="submit" disabled={savingAgent} className="mg-btn mg-btn-primary">
                  {savingAgent ? 'Yaratilmoqda...' : 'Yaratish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AGENT TOKEN (shown once) */}
      {issuedToken && (
        <div className="mg-modal-overlay animate-in fade-in duration-150">
          <div className="mg-modal w-full max-w-xl">
            <div className="mg-modal-header">
              <h3 className="mg-modal-title">Agent tokeni — {issuedToken.agent.name}</h3>
              <button onClick={() => setIssuedToken(null)} className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mg-modal-body space-y-3.5 text-xs">
              <div className="p-3 rounded-lg border border-[var(--mg-border)] space-y-2">
                <div className="font-bold text-[var(--mg-text-primary)]">Windows kompyuter (eng oson yo'l)</div>
                <ol className="list-decimal pl-4 space-y-1 text-[var(--mg-text-secondary)]">
                  <li>Parkovkadagi kompyuterda shu admin panelni oching va pastdagi tugmani bosing.</li>
                  <li>
                    Yuklangan <code>parking-agent-setup.exe</code> ni ikki marta bosing. Windows ogohlantirsa:{' '}
                    <b>"Batafsil" → "Baribir ishga tushirish"</b>, keyin <b>"Ha"</b>.
                  </li>
                  <li>"Tayyor!" oynasi chiqadi, agent bu yerda ONLAYN bo'ladi. Hech narsa yozish kerak emas.</li>
                </ol>
                <button
                  onClick={() => downloadWindowsInstaller(issuedToken.agent, false)}
                  disabled={downloadingAgent === issuedToken.agent.id}
                  className="mg-btn mg-btn-primary w-full"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {downloadingAgent === issuedToken.agent.id ? 'Tayyorlanmoqda...' : "Windows o'rnatuvchini yuklab olish"}
                  </span>
                </button>
              </div>
              <div className="flex items-start gap-2 p-3 rounded-lg bg-[var(--mg-warning-bg,#FFF7E0)] text-[var(--mg-text-primary)]">
                <AlertTriangle className="w-4 h-4 shrink-0 text-[#F5B400]" />
                <span>
                  Linux (yoki qo'lda o'rnatish): token <b>faqat hozir</b> ko'rsatiladi, uni <code>agent.env</code> fayliga
                  yozing. Windows o'rnatuvchi yuklansa, ichida yangi token bo'ladi va bu token bekor bo'ladi.
                </span>
              </div>
              <Field label="agent.env">
                <pre className="mg-form-input !h-auto font-mono whitespace-pre-wrap break-all select-all py-2">
                  {agentEnv(issuedToken.token)}
                </pre>
              </Field>
              <p className="text-[11px] text-[var(--mg-text-muted)]">
                AGENT_SERVER_URL — backendning internetdagi manzili (VPS domeni, https://). O'rnatish yo'riqnomasi:
                backend repozitoriysidagi <code>deploy/device-agent/README.md</code>.
              </p>
            </div>
            <div className="mg-modal-footer">
              <button onClick={() => copy(agentEnv(issuedToken.token), 'agent-env')} className="mg-btn mg-btn-secondary">
                <Copy className="w-4 h-4" />
                <span>{copied === 'agent-env' ? 'Nusxa olindi' : 'Nusxa olish'}</span>
              </button>
              <button onClick={() => setIssuedToken(null)} className="mg-btn mg-btn-primary">
                Saqladim
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CAMERA MODAL */}
      {showCamModal && (
        <div className="mg-modal-overlay animate-in fade-in duration-150">
          <div className="mg-modal w-full max-w-lg">
            <div className="mg-modal-header">
              <h3 className="mg-modal-title">{editingCam ? 'Kamerani tahrirlash' : "Yangi kamera"}</h3>
              <button onClick={() => setShowCamModal(false)} className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveCam}>
              <div className="mg-modal-body space-y-3.5 text-xs">
                <Field label="Nomi *">
                  <input
                    required
                    value={camForm.name}
                    onChange={(e) => setCamForm({ ...camForm, name: e.target.value })}
                    placeholder="Masalan: Chiqish kamerasi (Yo'lak 2)"
                    className="mg-form-input"
                  />
                </Field>
                <Field label="Yo'nalish">
                  <DirectionToggle value={camForm.direction} onChange={(d) => setCamForm({ ...camForm, direction: d })} />
                </Field>
                <Field label="Raqamni kim o'qiydi?" hint={SOURCES.find((s) => s.value === camForm.source)?.hint}>
                  <select
                    value={camForm.source}
                    onChange={(e) => setCamForm({ ...camForm, source: e.target.value as CameraSource })}
                    className="mg-form-input"
                  >
                    {SOURCES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field
                    label="Kod"
                    hint={
                      camForm.source === 'CAPTURE_SERVICE'
                        ? "Capture-service yo'lagi: cam-entry yoki cam-exit"
                        : 'Webhook URL va monitor havolasida ishlatiladi'
                    }
                  >
                    {camForm.source === 'CAPTURE_SERVICE' ? (
                      <select
                        value={camForm.code}
                        onChange={(e) => setCamForm({ ...camForm, code: e.target.value })}
                        className="mg-form-input font-mono"
                      >
                        <option value="">— tanlang —</option>
                        <option value="cam-entry">cam-entry (kirish)</option>
                        <option value="cam-exit">cam-exit (chiqish)</option>
                      </select>
                    ) : (
                      <input
                        value={camForm.code}
                        onChange={(e) => setCamForm({ ...camForm, code: e.target.value.replace(/\s/g, '-') })}
                        placeholder="cam-exit"
                        className="mg-form-input font-mono"
                      />
                    )}
                  </Field>
                  <Field label="IP manzil" hint="Hikvision kamerani IP orqali ham taniydi">
                    <input
                      value={camForm.ip_address}
                      onChange={(e) => setCamForm({ ...camForm, ip_address: e.target.value })}
                      placeholder="192.168.1.64"
                      className="mg-form-input font-mono"
                    />
                  </Field>
                </div>
                {camForm.source === 'CAPTURE_SERVICE' && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Login">
                        <input
                          value={camForm.username}
                          onChange={(e) => setCamForm({ ...camForm, username: e.target.value })}
                          className="mg-form-input"
                          autoComplete="off"
                        />
                      </Field>
                      <Field label="Parol" hint={editingCam?.has_password ? "Bo'sh qoldirilsa eski parol saqlanadi" : undefined}>
                        <input
                          type="password"
                          value={camForm.password}
                          onChange={(e) => setCamForm({ ...camForm, password: e.target.value })}
                          placeholder={editingCam?.has_password ? '••••••' : ''}
                          className="mg-form-input"
                          autoComplete="new-password"
                        />
                      </Field>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="RTSP port">
                        <input
                          type="number"
                          min={1}
                          max={65535}
                          value={camForm.rtsp_port}
                          onChange={(e) => setCamForm({ ...camForm, rtsp_port: Number(e.target.value) })}
                          className="mg-form-input"
                        />
                      </Field>
                      <Field label="Oqim" hint="Sub-stream'ni kamerada 1280×720 qiling">
                        <select
                          value={camForm.stream_channel}
                          onChange={(e) => setCamForm({ ...camForm, stream_channel: Number(e.target.value) })}
                          className="mg-form-input"
                        >
                          <option value={102}>Sub-stream (102) — tavsiya</option>
                          <option value={101}>Asosiy oqim (101) — og'ir</option>
                        </select>
                      </Field>
                    </div>
                    <div className="text-[11px] text-[var(--mg-text-muted)] flex items-center gap-2">
                      <span className="font-mono truncate">
                        {showRtspOverride
                          ? 'RTSP manzil qo\'lda kiritiladi'
                          : `rtsp://${camForm.username || '…'}:***@${camForm.ip_address || 'IP'}:${camForm.rtsp_port || 554}/Streaming/Channels/${camForm.stream_channel}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowRtspOverride(!showRtspOverride)}
                        className="ml-auto underline shrink-0"
                      >
                        {showRtspOverride ? 'Avtomatik yasash' : "Boshqa URL (ixtiyoriy)"}
                      </button>
                    </div>
                    {showRtspOverride && (
                      <Field label="RTSP URL (ixtiyoriy)" hint="Faqat nostandart kamera uchun. Bo'sh bo'lsa yuqoridagi maydonlardan yasaladi">
                        <input
                          value={camForm.rtsp_url}
                          onChange={(e) => setCamForm({ ...camForm, rtsp_url: e.target.value })}
                          placeholder="rtsp://admin:parol@192.168.1.64:554/Streaming/Channels/102"
                          className="mg-form-input font-mono"
                        />
                      </Field>
                    )}
                  </>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Yo'lak shlagbaumi">
                    <select
                      value={camForm.barrier_id}
                      onChange={(e) => setCamForm({ ...camForm, barrier_id: e.target.value })}
                      className="mg-form-input"
                    >
                      <option value="">Avtomatik (yo'nalish bo'yicha)</option>
                      {barriers.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Min. aniqlik (%)" hint="0 = cheklovsiz">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={camForm.min_confidence}
                      onChange={(e) => setCamForm({ ...camForm, min_confidence: Number(e.target.value) })}
                      className="mg-form-input"
                    />
                  </Field>
                </div>
              </div>
              <div className="mg-modal-footer">
                <button type="button" onClick={() => setShowCamModal(false)} className="mg-btn mg-btn-secondary">
                  Bekor qilish
                </button>
                <button type="submit" disabled={savingCam} className="mg-btn mg-btn-primary">
                  {savingCam ? 'Saqlanmoqda...' : 'Saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BARRIER MODAL */}
      {showBarrierModal && (
        <div className="mg-modal-overlay animate-in fade-in duration-150">
          <div className="mg-modal w-full max-w-lg">
            <div className="mg-modal-header">
              <h3 className="mg-modal-title">{editingBarrier ? 'Shlagbaumni tahrirlash' : "Yangi shlagbaum"}</h3>
              <button onClick={() => setShowBarrierModal(false)} className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveBarrier}>
              <div className="mg-modal-body space-y-3.5 text-xs">
                <Field label="Nomi *">
                  <input
                    required
                    value={barrierForm.name}
                    onChange={(e) => setBarrierForm({ ...barrierForm, name: e.target.value })}
                    placeholder="Masalan: Chiqish shlagbaumi (Yo'lak 2)"
                    className="mg-form-input"
                  />
                </Field>
                <Field label="Yo'nalish">
                  <DirectionToggle
                    value={barrierForm.direction}
                    onChange={(d) => setBarrierForm({ ...barrierForm, direction: d })}
                  />
                </Field>
                <Field label="Qanday ochiladi?" hint={CONTROL_TYPES.find((c) => c.value === barrierForm.control_type)?.hint}>
                  <select
                    value={barrierForm.control_type}
                    onChange={(e) => setBarrierForm({ ...barrierForm, control_type: e.target.value as BarrierControlType })}
                    className="mg-form-input"
                  >
                    {CONTROL_TYPES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </Field>

                {barrierForm.control_type !== 'NONE' && (
                  <Field
                    label="Buyruqni kim yuboradi?"
                    hint="Backend kamera/relay bilan bitta tarmoqda bo'lmasa (masalan bulutdagi server), parkovkadagi device-agent'ni tanlang. Quyidagi IP manzillar parkovka tarmog'iga tegishli."
                  >
                    <select
                      value={barrierForm.agent_id}
                      onChange={(e) => setBarrierForm({ ...barrierForm, agent_id: e.target.value })}
                      className="mg-form-input"
                    >
                      <option value="">Backendning o'zi (to'g'ridan-to'g'ri)</option>
                      {agents.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} — {a.online ? 'onlayn' : 'oflayn'}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}

                {needsDevice && (
                  <>
                    <div className="grid grid-cols-4 gap-3">
                      <div className="col-span-2">
                        <Field label="Kamera / kontroller IP">
                          <input
                            value={barrierForm.device_host}
                            onChange={(e) => setBarrierForm({ ...barrierForm, device_host: e.target.value })}
                            placeholder="192.168.1.64"
                            className="mg-form-input font-mono"
                          />
                        </Field>
                      </div>
                      <Field label="HTTP port">
                        <input
                          type="number"
                          min={1}
                          max={65535}
                          value={barrierForm.device_port}
                          onChange={(e) => setBarrierForm({ ...barrierForm, device_port: Number(e.target.value) })}
                          className="mg-form-input"
                        />
                      </Field>
                      <Field label={barrierForm.control_type === 'HIKVISION_GATE' ? 'Kanal' : 'Relay chiqish №'}>
                        <input
                          type="number"
                          min={1}
                          value={barrierForm.output_id}
                          onChange={(e) => setBarrierForm({ ...barrierForm, output_id: Number(e.target.value) })}
                          className="mg-form-input"
                        />
                      </Field>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Login">
                        <input
                          value={barrierForm.device_username}
                          onChange={(e) => setBarrierForm({ ...barrierForm, device_username: e.target.value })}
                          className="mg-form-input"
                          autoComplete="off"
                        />
                      </Field>
                      <Field
                        label="Parol"
                        hint={editingBarrier?.has_device_password ? "Bo'sh qoldirilsa eski parol saqlanadi" : undefined}
                      >
                        <input
                          type="password"
                          value={barrierForm.device_password}
                          onChange={(e) => setBarrierForm({ ...barrierForm, device_password: e.target.value })}
                          placeholder={editingBarrier?.has_device_password ? '••••••' : ''}
                          className="mg-form-input"
                          autoComplete="new-password"
                        />
                      </Field>
                    </div>
                    {barrierForm.control_type === 'HIKVISION_IO' && (
                      <Field
                        label="Yopish relay chiqishi № (ixtiyoriy)"
                        hint="Shlagbaumning CLOSE kirishiga ulangan ikkinchi relay. 0 = shlagbaum o'zi yopiladi, 'Mashina o'tdi' faqat holatni yangilaydi"
                      >
                        <input
                          type="number"
                          min={0}
                          value={barrierForm.close_output_id}
                          onChange={(e) => setBarrierForm({ ...barrierForm, close_output_id: Number(e.target.value) })}
                          className="mg-form-input"
                        />
                      </Field>
                    )}
                  </>
                )}

                {barrierForm.control_type === 'HTTP_RELAY' && (
                  <Field label="Relay URL (POST)">
                    <input
                      value={barrierForm.relay_url}
                      onChange={(e) => setBarrierForm({ ...barrierForm, relay_url: e.target.value })}
                      placeholder="http://192.168.1.201/relay/open"
                      className="mg-form-input font-mono"
                    />
                  </Field>
                )}
                {barrierForm.control_type === 'HTTP_RELAY' && (
                  <Field label="Yopish URL (ixtiyoriy, POST)" hint="Bo'sh = shlagbaum o'zi yopiladi">
                    <input
                      value={barrierForm.close_url}
                      onChange={(e) => setBarrierForm({ ...barrierForm, close_url: e.target.value })}
                      placeholder="http://192.168.1.201/relay/close"
                      className="mg-form-input font-mono"
                    />
                  </Field>
                )}

                <Field label="Avto-yopilish (soniya)" hint="Tizimdagi holat shu vaqtdan keyin YOPIQ ga qaytadi">
                  <input
                    type="number"
                    min={3}
                    max={120}
                    value={barrierForm.auto_close_sec}
                    onChange={(e) => setBarrierForm({ ...barrierForm, auto_close_sec: Number(e.target.value) })}
                    className="mg-form-input"
                  />
                </Field>
              </div>
              <div className="mg-modal-footer">
                <button type="button" onClick={() => setShowBarrierModal(false)} className="mg-btn mg-btn-secondary">
                  Bekor qilish
                </button>
                <button type="submit" disabled={savingBarrier} className="mg-btn mg-btn-primary">
                  {savingBarrier ? 'Saqlanmoqda...' : 'Saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {geometryCam && (
        <LaneGeometryModal camera={geometryCam} onClose={() => setGeometryCam(null)} onSaved={() => fetchData()} />
      )}

      <CameraConfigModal
        isOpen={showConfigModal}
        onClose={() => setShowConfigModal(false)}
        defaultCameraId={selectedConfigCam as 'cam-entry' | 'cam-exit'}
        onSuccess={() => fetchData()}
      />
    </div>
  );
};

const HEALTH_BADGE: Record<string, { label: string; cls: string }> = {
  ONLINE: { label: 'ONLAYN', cls: 'mg-badge-success' },
  OFFLINE: { label: 'OFLAYN', cls: 'mg-badge-danger' },
  SOFTWARE: { label: 'DASTURIY', cls: 'mg-badge-neutral' },
  NOT_CONFIGURED: { label: 'SOZLANMAGAN', cls: 'mg-badge-neutral' },
};

// Online / offline badge, like the device-agent one.
const HealthBadge: React.FC<{ health?: DeviceHealth }> = ({ health }) => {
  const b = health ? HEALTH_BADGE[health.status] : undefined;
  return (
    <span
      className={`mg-badge ${b?.cls || 'mg-badge-neutral'} font-bold inline-flex items-center gap-1`}
      title={health?.message || 'Hali tekshirilmadi'}
    >
      {health?.status === 'ONLINE' && <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />}
      {b?.label || 'TEKSHIRILMOQDA'}
    </span>
  );
};

const sinceText = (iso?: string) => {
  if (!iso) return '';
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} daq`;
  if (s < 86400) return `${Math.floor(s / 3600)} soat`;
  return `${Math.floor(s / 86400)} kun`;
};

// "Aloqa" row: why it is online / offline, and for how long.
const HealthRow: React.FC<{ health?: DeviceHealth }> = ({ health }) => {
  if (!health) return <Row label="Aloqa" value="tekshirilmoqda…" />;
  const color =
    health.status === 'OFFLINE'
      ? 'text-[var(--mg-danger)]'
      : health.status === 'ONLINE'
        ? 'text-[var(--mg-success)]'
        : 'text-[var(--mg-text-secondary)]';
  const since = health.status === 'ONLINE' || health.status === 'OFFLINE' ? ` · ${sinceText(health.since)} dan beri` : '';
  return (
    <div className="py-1 border-b border-[var(--mg-border)] last:border-0">
      <div className="flex justify-between gap-3">
        <span>Aloqa:</span>
        <span className={`font-semibold text-right ${color}`}>
          {health.status === 'ONLINE' ? 'bor' : health.status === 'OFFLINE' ? "yo'q" : '—'}
          {since}
          {health.via_agent && <span className="text-[var(--mg-text-muted)] font-normal"> · agent orqali</span>}
        </span>
      </div>
      {health.message && (
        <div className="text-[11px] text-[var(--mg-text-muted)] mt-0.5 text-right truncate" title={health.message}>
          {health.message}
        </div>
      )}
    </div>
  );
};

const formatDateTime = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

const agentEnv = (token: string) =>
  [`AGENT_SERVER_URL=${backendBase()}`, `AGENT_TOKEN=${token}`, 'AGENT_LISTEN=:8090'].join('\n');

const AgentBadge: React.FC<{ agent: DeviceAgent }> = ({ agent }) => (
  <span className="inline-flex items-center gap-1.5">
    <span className={`w-2 h-2 rounded-full ${agent.online ? 'bg-[var(--mg-success)]' : 'bg-[var(--mg-danger)]'}`} />
    {agent.name}
  </span>
);

const Row: React.FC<{ label: string; value: React.ReactNode; mono?: boolean }> = ({ label, value, mono }) => (
  <div className="flex justify-between gap-3 py-1 border-b border-[var(--mg-border)] last:border-0">
    <span>{label}:</span>
    <span className={`font-semibold text-[var(--mg-text-primary)] text-right truncate ${mono ? 'font-mono' : ''}`}>{value}</span>
  </div>
);

const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({ label, hint, children }) => (
  <div className="mg-form-group">
    <label className="mg-form-label">{label}</label>
    {children}
    {hint && <p className="text-[11px] text-[var(--mg-text-muted)] mt-0.5">{hint}</p>}
  </div>
);

const DirectionToggle: React.FC<{ value: 'ENTRY' | 'EXIT'; onChange: (d: 'ENTRY' | 'EXIT') => void }> = ({ value, onChange }) => (
  <div className="grid grid-cols-2 gap-2">
    {(['ENTRY', 'EXIT'] as const).map((d) => (
      <button
        key={d}
        type="button"
        onClick={() => onChange(d)}
        className={`mg-btn !text-xs ${value === d ? 'mg-btn-primary' : 'mg-btn-secondary'}`}
      >
        {d === 'ENTRY' ? 'Kirish (ENTRY)' : 'Chiqish (EXIT)'}
      </button>
    ))}
  </div>
);
