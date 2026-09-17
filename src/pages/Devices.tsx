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
} from 'lucide-react';
import { CameraConfigModal } from '../components/common/CameraConfigModal';

export const Devices: React.FC = () => {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [barriers, setBarriers] = useState<Barrier[]>([]);
  const [loading, setLoading] = useState(true);

  // RTSP Config Modal State
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [selectedConfigCam, setSelectedConfigCam] = useState<'cam-entry' | 'cam-exit'>('cam-entry');

  // Ping status state
  const [pingingId, setPingingId] = useState<string | null>(null);
  const [pingResult, setPingResult] = useState<{ [id: string]: string }>({});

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
      setPingResult((prev) => ({ ...prev, [id]: 'Aloqa yo\'q' }));
    } finally {
      setPingingId(null);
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

          <button
            onClick={fetchData}
            className="mg-btn mg-btn-secondary"
          >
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
              <div
                key={cam.id}
                className="mg-card flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-bold text-[14px] text-[var(--mg-text-primary)]">{cam.name}</span>
                    <span className="mg-badge mg-badge-success uppercase font-bold">
                      {cam.status}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs text-[var(--mg-text-secondary)]">
                    <div className="flex justify-between py-1 border-b border-[var(--mg-border)]">
                      <span>Yo'nalish:</span>
                      <span className="font-bold text-[var(--mg-text-primary)]">{cam.direction === 'ENTRY' ? 'Kirish Yo\'lagi' : 'Chiqish Yo\'lagi'}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-[var(--mg-border)]">
                      <span>IP Manzil:</span>
                      <span className="font-mono font-semibold text-[var(--mg-text-primary)]">{cam.ip_address || '192.168.1.101'}</span>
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
        <h2 className="text-sm font-bold text-[var(--mg-text-primary)] flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[var(--mg-text-primary)]" />
          <span>Shlagbaum To'siqlari (Relay Kontrollerlar)</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {barriers.map((b) => (
            <div
              key={b.id}
              className="mg-card space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-[14px] text-[var(--mg-text-primary)]">{b.name}</span>
                <span
                  className={`mg-badge ${
                    b.status === 'OPEN'
                      ? 'mg-badge-success'
                      : 'mg-badge-danger'
                  } font-bold`}
                >
                  {b.status === 'OPEN' ? 'OCHIQ' : 'YOPIQ'}
                </span>
              </div>

              <div className="space-y-2 text-xs text-[var(--mg-text-secondary)]">
                <div className="flex justify-between py-1 border-b border-[var(--mg-border)]">
                  <span>Yo'nalish:</span>
                  <span className="font-bold text-[var(--mg-text-primary)]">{b.direction === 'ENTRY' ? 'Kirish' : 'Chiqish'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[var(--mg-border)]">
                  <span>Avto-yopilish vaqti:</span>
                  <span className="font-bold text-[var(--mg-text-primary)]">{b.auto_close_sec || 10} soniya</span>
                </div>
                <div className="flex justify-between py-1">
                  <span>Hardware Relay URL:</span>
                  <span className="font-mono text-[11px] text-[var(--mg-text-muted)] truncate max-w-[200px]">{b.relay_url || 'http://192.168.1.201/relay/open'}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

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
