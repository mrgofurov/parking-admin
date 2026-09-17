import React, { useState, useRef } from 'react';
import {
  Camera,
  Video,
  Radio,
  Wifi,
  Upload,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  X,
  Play,
  Settings,
  HelpCircle,
} from 'lucide-react';

interface CameraConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultCameraId?: 'cam-entry' | 'cam-exit';
  onSuccess?: () => void;
}

export const CameraConfigModal: React.FC<CameraConfigModalProps> = ({
  isOpen,
  onClose,
  defaultCameraId = 'cam-entry',
  onSuccess,
}) => {
  const [selectedCam, setSelectedCam] = useState<'cam-entry' | 'cam-exit'>(defaultCameraId);
  const [mode, setMode] = useState<'RTSP' | 'VIDEO_FILE' | 'SYNTHETIC'>('RTSP');
  const [rtspUrl, setRtspUrl] = useState('');
  const [fps, setFps] = useState<number>(8);

  // Testing & Upload states
  const [testingRtsp, setTestingRtsp] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const videoInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const presets = [
    { name: 'Hikvision', url: 'rtsp://admin:admin123@192.168.1.64:554/Streaming/Channels/101' },
    { name: 'Dahua', url: 'rtsp://admin:admin123@192.168.1.108:554/cam/realmonitor?channel=1&subtype=0' },
    { name: 'Uniview', url: 'rtsp://admin:admin123@192.168.1.50:554/live/ch0' },
    { name: 'Generic / ONVIF', url: 'rtsp://admin:password@192.168.1.100:554/onvif1' },
  ];

  // Test RTSP connection probe
  const handleTestRtsp = async () => {
    if (!rtspUrl.trim()) {
      alert("Iltimos, RTSP URL manzilini kiriting!");
      return;
    }
    setTestingRtsp(true);
    setTestResult(null);
    try {
      const res = await fetch(`/capture-api/cameras/${selectedCam}/test-rtsp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rtsp_url: rtspUrl }),
      });
      const data = await res.json();
      if (data.success) {
        setTestResult({ success: true, message: data.message });
      } else {
        setTestResult({ success: false, message: data.message || "Kamera oqimiga ulanib bo'lmadi" });
      }
    } catch (err: any) {
      setTestResult({ success: false, message: "Kameraga ulanishda tarmoq xatoligi" });
    } finally {
      setTestingRtsp(false);
    }
  };

  // Upload a real video file to test ANPR
  const handleUploadVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingVideo(true);
    setUploadSuccess(null);
    const fd = new FormData();
    fd.append('video', file);

    try {
      const res = await fetch(`/capture-api/cameras/${selectedCam}/upload-video`, {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (data.success) {
        setUploadSuccess(`Video muvaffaqiyatli yuklandi va ${selectedCam === 'cam-entry' ? 'Kirish' : 'Chiqish'} kamerasiga ulandi!`);
        if (onSuccess) onSuccess();
      } else {
        alert(data.message || "Video yuklashda xatolik");
      }
    } catch (err) {
      alert("Video faylni yuklashda xatolik");
    } finally {
      setUploadingVideo(false);
    }
  };

  // Use built-in sample test car pass video
  const handleUseSampleVideo = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/capture-api/cameras/${selectedCam}/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'RTSP',
          rtsp_url: './snapshots/sample_car_pass.mp4',
          fps: fps,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setUploadSuccess("Tayyor real avtomobil test videosi (sample_car_pass.mp4) oqimga ulandi!");
        if (onSuccess) onSuccess();
      } else {
        alert(data.message || "Xatolik yuz berdi");
      }
    } catch (err) {
      alert("Sozlamalarni saqlashda xatolik");
    } finally {
      setSaving(false);
    }
  };

  // Save RTSP / Synthetic configuration
  const handleSaveConfig = async () => {
    if (mode === 'RTSP' && !rtspUrl.trim()) {
      alert("RTSP rejimida kamera URL manzili kiritilishi shart!");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/capture-api/cameras/${selectedCam}/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: mode,
          rtsp_url: mode === 'RTSP' ? rtspUrl : '',
          fps: fps,
        }),
      });
      const data = await res.json();
      if (data.success) {
        alert("Kamera sozlamalari muvaffaqiyatli saqlandi va jonli ishga tushirildi!");
        if (onSuccess) onSuccess();
        onClose();
      } else {
        alert(data.message || "Xatolik yuz berdi");
      }
    } catch (err) {
      alert("Sozlamalarni saqlashda xatolik");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in zoom-in-95 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-indigo-50/60 dark:bg-indigo-950/40 border-b border-indigo-100 dark:border-indigo-900/40 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <Camera className="w-5 h-5 text-indigo-500" />
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Haqiqiy RTSP Kamera & Video Sozlash
              </h3>
              <p className="text-[11px] text-slate-500">
                IP kameralar (Hikvision, Dahua, Uniview) yoki test video fayllarini ulash
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Step 1: Camera Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 uppercase tracking-wider">
              1. Sozlanayotgan Kamera Yo'lagi
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSelectedCam('cam-entry')}
                className={`p-3 rounded-2xl border text-left flex items-center space-x-3 transition-all ${
                  selectedCam === 'cam-entry'
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black text-xs">
                  1
                </div>
                <div>
                  <div className="text-xs">Kirish Yo'lagi</div>
                  <div className="text-[10px] opacity-75 font-mono">cam-entry</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedCam('cam-exit')}
                className={`p-3 rounded-2xl border text-left flex items-center space-x-3 transition-all ${
                  selectedCam === 'cam-exit'
                    ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400 font-bold'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black text-xs">
                  2
                </div>
                <div>
                  <div className="text-xs">Chiqish Yo'lagi</div>
                  <div className="text-[10px] opacity-75 font-mono">cam-exit</div>
                </div>
              </button>
            </div>
          </div>

          {/* Step 2: Source Mode Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 uppercase tracking-wider">
              2. Video Manba Turi
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode('RTSP');
                  setUploadSuccess(null);
                }}
                className={`p-2.5 rounded-xl border text-center transition-all ${
                  mode === 'RTSP'
                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500 font-bold'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                <Wifi className="w-4 h-4 mx-auto mb-1 text-indigo-500" />
                <span className="text-xs">RTSP IP Kamera</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('VIDEO_FILE');
                  setTestResult(null);
                }}
                className={`p-2.5 rounded-xl border text-center transition-all ${
                  mode === 'VIDEO_FILE'
                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500 font-bold'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                <Play className="w-4 h-4 mx-auto mb-1 text-blue-500" />
                <span className="text-xs">Video Fayl (MP4)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('SYNTHETIC');
                  setTestResult(null);
                  setUploadSuccess(null);
                }}
                className={`p-2.5 rounded-xl border text-center transition-all ${
                  mode === 'SYNTHETIC'
                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500 font-bold'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                <Settings className="w-4 h-4 mx-auto mb-1 text-emerald-500" />
                <span className="text-xs">Simulyator</span>
              </button>
            </div>
          </div>

          {/* Mode 1: RTSP IP Camera Form */}
          {mode === 'RTSP' && (
            <div className="space-y-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/50">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  RTSP Stream URL
                </label>
                <input
                  type="text"
                  value={rtspUrl}
                  onChange={(e) => setRtspUrl(e.target.value)}
                  placeholder="rtsp://admin:parol@192.168.1.64:554/stream1"
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-xs text-slate-900 dark:text-white"
                />
              </div>

              {/* Presets */}
              <div>
                <span className="block text-[11px] text-slate-400 mb-1 font-semibold">
                  Mashhur Kamera Modellari Namunalari:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {presets.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => setRtspUrl(p.url)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Test Button & Status */}
              <div className="flex items-center space-x-2 pt-1">
                <button
                  type="button"
                  onClick={handleTestRtsp}
                  disabled={testingRtsp || !rtspUrl}
                  className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center space-x-1.5 transition-all disabled:opacity-40"
                >
                  <Wifi className="w-3.5 h-3.5" />
                  <span>{testingRtsp ? "Ulanish tekshirilmoqda..." : "Ulanishni Sinash (Probe Test)"}</span>
                </button>
              </div>

              {testResult && (
                <div
                  className={`p-3 rounded-xl border text-xs font-semibold flex items-center space-x-2 animate-in fade-in ${
                    testResult.success
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-500'
                  }`}
                >
                  {testResult.success ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                  <span>{testResult.message}</span>
                </div>
              )}
            </div>
          )}

          {/* Mode 2: Video File (MP4/MKV Upload) */}
          {mode === 'VIDEO_FILE' && (
            <div className="space-y-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/50">
              <div
                onClick={() => videoInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-indigo-500 rounded-2xl p-6 text-center cursor-pointer transition-all bg-white dark:bg-slate-900"
              >
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/mkv,video/avi"
                  onChange={handleUploadVideo}
                  className="hidden"
                />
                <Video className="w-8 h-8 mx-auto text-blue-500 mb-2 opacity-80" />
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Haqiqiy Mashinalar O'tishi Yozilgan Video Faylni Tanlang
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Formatlar: .mp4, .mkv, .avi (Avtomatik siklik o'qiladi)
                </div>
              </div>

              {uploadingVideo && (
                <div className="text-center py-2 space-y-1">
                  <RefreshCw className="w-5 h-5 mx-auto text-indigo-500 animate-spin" />
                  <div className="text-xs text-slate-500">Video yuklanmoqda va oqimga ulanmoqda...</div>
                </div>
              )}

              {/* Ready Sample Video Preset */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 flex items-center justify-between">
                <span className="text-xs text-slate-500">Tayyor test videosini ishlatish:</span>
                <button
                  type="button"
                  onClick={handleUseSampleVideo}
                  disabled={saving}
                  className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 border border-blue-200 dark:border-blue-800 text-xs font-bold text-blue-600 dark:text-blue-400 flex items-center space-x-1.5"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>sample_car_pass.mp4 ni Ula</span>
                </button>
              </div>

              {uploadSuccess && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs font-semibold flex items-center space-x-2 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{uploadSuccess}</span>
                </div>
              )}
            </div>
          )}

          {/* Mode 3: Synthetic Simulator */}
          {mode === 'SYNTHETIC' && (
            <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 text-xs text-emerald-800 dark:text-emerald-300 space-y-1.5">
              <div className="font-bold flex items-center space-x-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span>Simulyator Rejimi (Kamerasiz Sinov)</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Ushbu rejimda <code className="text-emerald-500">parking-capture-service</code> ichki kadr generatori orqali sun'iy avtomobillar harakatini simulyatsiya qiladi va haqiqiy kamera ulanmagan vaqtda test qilish imkonini beradi.
              </p>
            </div>
          )}

          {/* FPS Setting */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
              Kadrlar Chastotasi (FPS)
            </label>
            <div className="flex items-center space-x-2">
              {[8, 10, 15, 25].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFps(f)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                    fps === f
                      ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {f} FPS
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end space-x-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-300"
          >
            Bekor Qilish
          </button>

          <button
            onClick={handleSaveConfig}
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shadow-indigo-600/25 flex items-center space-x-1.5 transition-all disabled:opacity-50"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>{saving ? "Saqlanmoqda..." : "Kamerani Saqlash & Oqimni Faollashtirish"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
