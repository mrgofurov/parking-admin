import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Camera, Barrier } from '../types';
import {
  Video,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Plus,
  RefreshCw,
  Sliders,
  Radio,
  Wifi,
  X,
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
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Qurilmalar & Uskunalar Nazorati
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            ANPR kameralari, to'siqlar (shlagbaum) va tarmoq datchiklari holati
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => {
              setSelectedConfigCam('cam-entry');
              setShowConfigModal(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center space-x-1.5 shadow-sm transition-all"
          >
            <CameraIcon className="w-3.5 h-3.5" />
            <span>Kamera & RTSP Ulanishi</span>
          </button>

          <button
            onClick={fetchData}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1.5 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Holatni Yangilash</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: ANPR CAMERAS */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
          <Video className="w-4 h-4 text-indigo-500" />
          <span>ANPR LPR Kameralari</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cameras.map((cam) => {
            const camId = cam.direction === 'ENTRY' ? 'cam-entry' : 'cam-exit';
            return (
              <div
                key={cam.id}
                className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">{cam.name}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                      {cam.status}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                    <div className="flex justify-between">
                      <span>Yo'nalish:</span>
                      <span className="font-bold text-slate-900 dark:text-white">{cam.direction === 'ENTRY' ? 'Kirish Yo\'lagi' : 'Chiqish Yo\'lagi'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>IP Manzil:</span>
                      <span className="font-mono text-slate-900 dark:text-white">{cam.ip_address || '192.168.1.101'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Protokol:</span>
                      <span className="font-mono">HTTP Webhook / RTSP Stream</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    onClick={() => {
                      setSelectedConfigCam(camId);
                      setShowConfigModal(true);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 flex items-center space-x-1 transition-colors"
                  >
                    <Settings className="w-3 h-3" />
                    <span>RTSP Sozlash</span>
                  </button>

                  <div className="flex items-center space-x-2">
                    <span className="text-[11px] text-emerald-500 font-semibold">
                      {pingResult[cam.id] || 'Aloqa barqaror'}
                    </span>
                    <button
                      onClick={() => handlePing(cam.id)}
                      disabled={pingingId === cam.id}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1 transition-colors disabled:opacity-50"
                    >
                      <Wifi className="w-3 h-3 text-indigo-500" />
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
      <div className="space-y-4 pt-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
          <Sliders className="w-4 h-4 text-emerald-500" />
          <span>Shlagbaum To'siqlari (Relay Kontrollerlar)</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {barriers.map((b) => (
            <div
              key={b.id}
              className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-slate-900 dark:text-white">{b.name}</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                    b.status === 'OPEN'
                      ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                      : 'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                  }`}
                >
                  {b.status === 'OPEN' ? 'OCHIQ' : 'YOPIQ'}
                </span>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                <div className="flex justify-between">
                  <span>Yo'nalish:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{b.direction === 'ENTRY' ? 'Kirish' : 'Chiqish'}</span>
                </div>
                <div className="flex justify-between">
                  <span>Avto-yopilish vaqti:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{b.auto_close_sec || 10} soniya</span>
                </div>
                <div className="flex justify-between">
                  <span>Hardware Relay URL:</span>
                  <span className="font-mono text-[11px] text-slate-500 truncate max-w-[200px]">{b.relay_url || 'http://192.168.1.201/relay/open'}</span>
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
