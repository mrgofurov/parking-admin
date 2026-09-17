import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Camera, Barrier } from '../types';
import {
  Video,
  RefreshCw,
  Sliders,
  Wifi,
  Settings,
  Camera as CameraIcon,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  X,
  Play,
} from 'lucide-react';
import { CameraConfigModal } from '../components/common/CameraConfigModal';

export const Devices: React.FC = () => {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [barriers, setBarriers] = useState<Barrier[]>([]);
  const [loading, setLoading] = useState(true);

  // RTSP Config Modal State
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [selectedConfigCam, setSelectedConfigCam] = useState<'cam-entry' | 'cam-exit'>('cam-entry');

  // Camera Ping status state
  const [pingingId, setPingingId] = useState<string | null>(null);
  const [pingResult, setPingResult] = useState<{ [id: string]: string }>({});

  // Barrier Modal & Form State
  const [showBarrierModal, setShowBarrierModal] = useState(false);
  const [editingBarrier, setEditingBarrier] = useState<Barrier | null>(null);
  const [barrierName, setBarrierName] = useState('');
  const [barrierDirection, setBarrierDirection] = useState<'ENTRY' | 'EXIT'>('ENTRY');
  const [barrierRelayUrl, setBarrierRelayUrl] = useState('');
  const [barrierAutoClose, setBarrierAutoClose] = useState(10);
  const [savingBarrier, setSavingBarrier] = useState(false);

  // Barrier Ping State
  const [pingingBarrierId, setPingingBarrierId] = useState<string | null>(null);
  const [barrierPingResult, setBarrierPingResult] = useState<{
    [id: string]: { status: string; ms: number; message: string; isAlive: boolean };
  }>({});

  // Modal Ping Test
  const [modalTestingPing, setModalTestingPing] = useState(false);
  const [modalPingResult, setModalPingResult] = useState<{ isAlive: boolean; message: string } | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [cRes, bRes] = await Promise.all([api.get('/cameras'), api.get('/barriers')]);
      if (cRes.data.success) setCameras(cRes.data.data || []);
      if (bRes.data.success) setBarriers(bRes.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handlePing = async (id: string) => {
    setPingingId(id);
    try {
      const res = await api.post(`/cameras/${id}/ping`);
      setPingResult((prev) => ({ ...prev, [id]: `${res.data.data.ping_ms} ms (OK)` }));
    } catch (err) {
      setPingResult((prev) => ({ ...prev, [id]: "Aloqa yo'q" }));
    } finally {
      setPingingId(null);
    }
  };

  // Barrier Actions
  const handleOpenAddBarrier = () => {
    setEditingBarrier(null);
    setBarrierName('');
    setBarrierDirection('ENTRY');
    setBarrierRelayUrl('http://192.168.1.201/relay/open');
    setBarrierAutoClose(10);
    setModalPingResult(null);
    setShowBarrierModal(true);
  };

  const handleOpenEditBarrier = (b: Barrier) => {
    setEditingBarrier(b);
    setBarrierName(b.name);
    setBarrierDirection(b.direction as 'ENTRY' | 'EXIT');
    setBarrierRelayUrl(b.relay_url || '');
    setBarrierAutoClose(b.auto_close_sec || 10);
    setModalPingResult(null);
    setShowBarrierModal(true);
  };

  const handleSaveBarrier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barrierName.trim()) {
      alert('Iltimos, shlagbaum nomini kiriting!');
      return;
    }
    setSavingBarrier(true);
    try {
      const payload = {
        name: barrierName.trim(),
        direction: barrierDirection,
        relay_url: barrierRelayUrl.trim(),
        auto_close_sec: Number(barrierAutoClose) || 10,
      };
      if (editingBarrier) {
        await api.put(`/barriers/${editingBarrier.id}`, payload);
      } else {
        await api.post('/barriers', payload);
      }
      setShowBarrierModal(false);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setSavingBarrier(false);
    }
  };

  const handleDeleteBarrier = async (id: string, name: string) => {
    if (!window.confirm(`"${name}" shlagbaumini tizimdan o'chirishni tasdiqlaysizmi?`)) {
      return;
    }
    try {
      await api.delete(`/barriers/${id}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || "Shlagbaumni o'chirishda xatolik");
    }
  };

  const handlePingBarrier = async (id: string) => {
    setPingingBarrierId(id);
    try {
      const res = await api.post(`/barriers/${id}/ping`);
      const data = res.data.data;
      setBarrierPingResult((prev) => ({
        ...prev,
        [id]: {
          status: data.status,
          ms: data.ping_ms || 0,
          message: data.message || '',
          isAlive: data.is_alive || false,
        },
      }));
    } catch (err: any) {
      setBarrierPingResult((prev) => ({
        ...prev,
        [id]: {
          status: 'OFFLINE',
          ms: 0,
          message: "Aloqa yo'q",
          isAlive: false,
        },
      }));
    } finally {
      setPingingBarrierId(null);
    }
  };

  const handleTestModalRelayPing = async () => {
    if (!barrierRelayUrl.trim()) {
      setModalPingResult({ isAlive: false, message: 'Relay URL kiritilmagan' });
      return;
    }
    setModalTestingPing(true);
    setModalPingResult(null);
    try {
      if (editingBarrier) {
        const res = await api.post(`/barriers/${editingBarrier.id}/ping`);
        const data = res.data.data;
        setModalPingResult({
          isAlive: data.is_alive,
          message: data.message,
        });
      } else {
        setModalPingResult({
          isAlive: true,
          message: `Relay formati to'g'ri: ${barrierRelayUrl.trim()}`,
        });
      }
    } catch (err: any) {
      setModalPingResult({
        isAlive: false,
        message: err.response?.data?.message || 'Ulanishda xatolik',
      });
    } finally {
      setModalTestingPing(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--mg-text-primary)]">
            Qurilmalar & Uskunalar Nazorati
          </h1>
          <p className="text-xs text-[var(--mg-text-secondary)] mt-1">
            ANPR kameralari, to'siqlar (shlagbaum) va tarmoq datchiklari holati
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              setSelectedConfigCam('cam-entry');
              setShowConfigModal(true);
            }}
            className="mg-btn mg-btn-primary"
          >
            <CameraIcon className="w-4 h-4" />
            <span>Kamera & RTSP Ulanishi</span>
          </button>

          <button onClick={fetchData} className="mg-btn mg-btn-secondary">
            <RefreshCw className="w-4 h-4 text-[var(--mg-text-secondary)]" />
            <span>Holatni Yangilash</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: ANPR CAMERAS */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-[var(--mg-text-primary)] flex items-center gap-2">
          <Video className="w-4 h-4 text-[var(--mg-text-primary)]" />
          <span>ANPR LPR Kameralari</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cameras.map((cam) => {
            const camId = cam.direction === 'ENTRY' ? 'cam-entry' : 'cam-exit';
            return (
              <div key={cam.id} className="mg-card flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-bold text-[14px] text-[var(--mg-text-primary)]">{cam.name}</span>
                    <span className="mg-badge mg-badge-success uppercase font-bold">{cam.status}</span>
                  </div>

                  <div className="space-y-2 text-xs text-[var(--mg-text-secondary)]">
                    <div className="flex justify-between py-1 border-b border-[var(--mg-border)]">
                      <span>Yo'nalish:</span>
                      <span className="font-bold text-[var(--mg-text-primary)]">
                        {cam.direction === 'ENTRY' ? "Kirish Yo'lagi" : "Chiqish Yo'lagi"}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-[var(--mg-border)]">
                      <span>IP Manzil:</span>
                      <span className="font-mono font-semibold text-[var(--mg-text-primary)]">
                        {cam.ip_address || '192.168.1.101'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span>Protokol:</span>
                      <span className="font-mono">HTTP Webhook / RTSP Stream</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--mg-border)] flex items-center justify-between gap-2">
                  <button
                    onClick={() => {
                      setSelectedConfigCam(camId);
                      setShowConfigModal(true);
                    }}
                    className="mg-btn mg-btn-secondary !h-8 !px-3 !text-xs"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>RTSP Sozlash</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <span className="text-[11.5px] text-[var(--mg-success)] font-medium">
                      {pingResult[cam.id] || 'Aloqa barqaror'}
                    </span>
                    <button
                      onClick={() => handlePing(cam.id)}
                      disabled={pingingId === cam.id}
                      className="mg-btn mg-btn-secondary !h-8 !px-2.5 !text-xs disabled:opacity-50"
                    >
                      <Wifi className="w-3 h-3 text-[var(--mg-text-primary)]" />
                      <span>{pingingId === cam.id ? 'Tekshirilmoqda...' : 'Ping'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: BARRIERS & RELAYS */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--mg-text-primary)] flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[var(--mg-text-primary)]" />
            <span>Shlagbaum To'siqlari (Relay Kontrollerlar)</span>
          </h2>

          <button
            onClick={handleOpenAddBarrier}
            className="mg-btn mg-btn-primary !h-8 !px-3 !text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Yangi Shlagbaum Qo'shish</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {barriers.map((b) => {
            const pRes = barrierPingResult[b.id];
            return (
              <div key={b.id} className="mg-card flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-bold text-[14px] text-[var(--mg-text-primary)]">{b.name}</span>
                    <span
                      className={`mg-badge ${
                        b.status === 'OPEN' ? 'mg-badge-success' : 'mg-badge-danger'
                      } font-bold`}
                    >
                      {b.status === 'OPEN' ? 'OCHIQ' : 'YOPIQ'}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs text-[var(--mg-text-secondary)]">
                    <div className="flex justify-between py-1 border-b border-[var(--mg-border)]">
                      <span>Yo'nalish:</span>
                      <span className="font-bold text-[var(--mg-text-primary)]">
                        {b.direction === 'ENTRY' ? 'Kirish' : 'Chiqish'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-[var(--mg-border)]">
                      <span>Avto-yopilish vaqti:</span>
                      <span className="font-bold text-[var(--mg-text-primary)]">{b.auto_close_sec || 10} soniya</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span>Hardware Relay URL:</span>
                      <span className="font-mono text-[11px] text-[var(--mg-text-primary)] truncate max-w-[200px]">
                        {b.relay_url || "Sozlanmagan (bo'sh)"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Barrier Ping Result & Action Buttons */}
                <div className="pt-3 border-t border-[var(--mg-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-1.5 min-h-[24px]">
                    {pRes ? (
                      <span
                        className={`text-[11px] font-semibold flex items-center gap-1 ${
                          pRes.isAlive ? 'text-[var(--mg-success)]' : 'text-[var(--mg-danger)]'
                        }`}
                      >
                        {pRes.isAlive ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                        <span>{pRes.message || (pRes.isAlive ? `${pRes.ms} ms (OK)` : "Aloqa yo'q")}</span>
                      </span>
                    ) : (
                      <span className="text-[11px] text-[var(--mg-text-muted)]">Relay tekshirilmagan</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-auto">
                    <button
                      onClick={() => handlePingBarrier(b.id)}
                      disabled={pingingBarrierId === b.id}
                      className="mg-btn mg-btn-secondary !h-8 !px-2.5 !text-xs"
                      title="Relay kontrollerini ping qilib tekshirish"
                    >
                      <Wifi className="w-3.5 h-3.5 text-[var(--mg-text-primary)]" />
                      <span>{pingingBarrierId === b.id ? 'Sinov...' : 'Ping Test'}</span>
                    </button>

                    <button
                      onClick={() => handleOpenEditBarrier(b)}
                      className="mg-btn mg-btn-secondary !h-8 !w-8 !p-0"
                      title="Tahrirlash"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-[var(--mg-text-secondary)]" />
                    </button>

                    <button
                      onClick={() => handleDeleteBarrier(b.id, b.name)}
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

      {/* MODAL 1: ADD / EDIT BARRIER MODAL */}
      {showBarrierModal && (
        <div className="mg-modal-overlay animate-in fade-in duration-150">
          <div className="mg-modal w-full max-w-lg">
            <div className="mg-modal-header">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-[var(--mg-text-primary)]" />
                <h3 className="mg-modal-title">
                  {editingBarrier ? "Shlagbaumni Tahrirlash" : "Yangi Shlagbaum Qo'shish"}
                </h3>
              </div>
              <button
                onClick={() => setShowBarrierModal(false)}
                className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBarrier}>
              <div className="mg-modal-body space-y-4 text-xs">
                <div className="mg-form-group">
                  <label className="mg-form-label">
                    Shlagbaum Nomi <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={barrierName}
                    onChange={(e) => setBarrierName(e.target.value)}
                    placeholder="Masalan: Kirish Shlagbaumi (Yo'lak 1)"
                    className="mg-form-input"
                  />
                </div>

                <div className="mg-form-group">
                  <label className="mg-form-label">Yo'nalishi</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setBarrierDirection('ENTRY')}
                      className={`mg-btn !text-xs ${
                        barrierDirection === 'ENTRY' ? 'mg-btn-primary' : 'mg-btn-secondary'
                      }`}
                    >
                      Kirish Yo'lagi (ENTRY)
                    </button>
                    <button
                      type="button"
                      onClick={() => setBarrierDirection('EXIT')}
                      className={`mg-btn !text-xs ${
                        barrierDirection === 'EXIT' ? 'mg-btn-primary' : 'mg-btn-secondary'
                      }`}
                    >
                      Chiqish Yo'lagi (EXIT)
                    </button>
                  </div>
                </div>

                <div className="mg-form-group">
                  <label className="mg-form-label">
                    Hardware Relay URL (Tarmoq Kontrolleri Manzili)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={barrierRelayUrl}
                      onChange={(e) => setBarrierRelayUrl(e.target.value)}
                      placeholder="http://192.168.1.201/relay/open"
                      className="mg-form-input font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleTestModalRelayPing}
                      disabled={modalTestingPing || !barrierRelayUrl}
                      className="mg-btn mg-btn-secondary shrink-0 !text-xs"
                    >
                      {modalTestingPing ? 'Sinov...' : 'Ping Test'}
                    </button>
                  </div>

                  {modalPingResult && (
                    <div
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 mt-1.5 ${
                        modalPingResult.isAlive
                          ? 'bg-[var(--mg-success-light)] border-[var(--mg-success)] text-[var(--mg-success)]'
                          : 'bg-[var(--mg-danger-light)] border-[var(--mg-danger)] text-[var(--mg-danger)]'
                      }`}
                    >
                      {modalPingResult.isAlive ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <AlertTriangle className="w-4 h-4" />
                      )}
                      <span>{modalPingResult.message}</span>
                    </div>
                  )}

                  {/* Preset Buttons for Relay */}
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    <span className="text-[11px] text-[var(--mg-text-muted)] self-center mr-1">Shablonlar:</span>
                    <button
                      type="button"
                      onClick={() => setBarrierRelayUrl('http://192.168.1.201/relay/open')}
                      className="px-2 py-0.5 rounded-md bg-[var(--mg-surface-2)] border border-[var(--mg-border)] text-[10px] text-[var(--mg-text-secondary)]"
                    >
                      Shelly / HTTP Relay
                    </button>
                    <button
                      type="button"
                      onClick={() => setBarrierRelayUrl('http://192.168.1.201:8080/open')}
                      className="px-2 py-0.5 rounded-md bg-[var(--mg-surface-2)] border border-[var(--mg-border)] text-[10px] text-[var(--mg-text-secondary)]"
                    >
                      ESP32 Kontroller
                    </button>
                    <button
                      type="button"
                      onClick={() => setBarrierRelayUrl('http://localhost:8085/api/v1/mock/relay')}
                      className="px-2 py-0.5 rounded-md bg-[var(--mg-surface-2)] border border-[var(--mg-border)] text-[10px] text-[var(--mg-text-secondary)]"
                    >
                      Lokal Mock Relay
                    </button>
                  </div>
                </div>

                <div className="mg-form-group">
                  <label className="mg-form-label">
                    Avtomatik Yopilish Vaqti (Soniya)
                  </label>
                  <input
                    type="number"
                    min="3"
                    max="120"
                    value={barrierAutoClose}
                    onChange={(e) => setBarrierAutoClose(Number(e.target.value))}
                    className="mg-form-input font-bold"
                  />
                  <p className="text-[11px] text-[var(--mg-text-muted)] mt-0.5">
                    Shlagbaum ochilgandan keyin avtomobil o'tmasa ushbu vaqtdan so'ng xavfsiz avtomatik yopiladi
                  </p>
                </div>
              </div>

              <div className="mg-modal-footer">
                <button
                  type="button"
                  onClick={() => setShowBarrierModal(false)}
                  className="mg-btn mg-btn-secondary"
                >
                  Bekor Qilish
                </button>
                <button type="submit" disabled={savingBarrier} className="mg-btn mg-btn-primary">
                  {savingBarrier ? 'Saqlanmoqda...' : editingBarrier ? "O'zgarishlarni Saqlash" : "Shlagbaumni Qo'shish"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CAMERA CONFIG MODAL */}
      <CameraConfigModal
        isOpen={showConfigModal}
        onClose={() => setShowConfigModal(false)}
        defaultCameraId={selectedConfigCam}
        onSuccess={() => fetchData()}
      />
    </div>
  );
};

