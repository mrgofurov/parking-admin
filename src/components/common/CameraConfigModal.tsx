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

  const handleTestRtsp = async () => {
    if (!rtspUrl.trim()) {
      alert("Iltimos, RTSP URL manzilini kiriting!");
      return;
    }
    setTestingRtsp(true);
    setTestResult(null);

    try {
      const res = await fetch('/capture-api/cameras/test-rtsp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rtsp_url: rtspUrl }),
      });
      const data = await res.json();
      setTestResult({
        success: data.success,
        message: data.message || (data.success ? "RTSP ulanishi muvaffaqiyatli!" : "Ulanib bo'lmadi"),
      });
    } catch (err: any) {
      setTestResult({
        success: false,
        message: "Capture-service bilan aloqa xatoligi",
      });
    } finally {
      setTestingRtsp(false);
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
        setUploadSuccess(`Video muvaffaqiyatli yuklandi va ${selectedCam} oqimiga ulandi!`);
        if (onSuccess) onSuccess();
      } else {
        alert(data.message || "Video yuklashda xatolik");
      }
    } catch (err) {
      alert("Video faylni yuklashda xatolik yuz berdi");
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleUseSampleVideo = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/capture-api/cameras/${selectedCam}/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'VIDEO_FILE',
          video_file_path: 'snapshots/sample_car_pass.mp4',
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
    <div className="mg-modal-overlay">
      <div className="mg-modal w-full max-w-xl">
        {/* Header */}
        <div className="mg-modal-header">
          <div className="flex items-center gap-2.5">
            <Camera className="w-5 h-5 text-[var(--mg-text-primary)]" />
            <div>
              <h3 className="mg-modal-title">
                Haqiqiy RTSP Kamera & Video Sozlash
              </h3>
              <p className="text-[11px] text-[var(--mg-text-secondary)]">
                parking-capture-service (FFmpeg / OpenCV / ANPR)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="mg-modal-body space-y-5">
          {/* Target Camera Selector */}
          <div>
            <label className="mg-form-label">
              Sozlanayotgan Yo'lak Kamerasi
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSelectedCam('cam-entry')}
                className={`mg-btn ${
                  selectedCam === 'cam-entry'
                    ? 'mg-btn-primary'
                    : 'mg-btn-secondary'
                }`}
              >
                Kirish Yo'lagi (cam-entry)
              </button>
              <button
                type="button"
                onClick={() => setSelectedCam('cam-exit')}
                className={`mg-btn ${
                  selectedCam === 'cam-exit'
                    ? 'mg-btn-primary'
                    : 'mg-btn-secondary'
                }`}
              >
                Chiqish Yo'lagi (cam-exit)
              </button>
            </div>
          </div>

          {/* Mode Selector */}
          <div>
            <label className="mg-form-label">
              Video Manbasi Turi (Source Mode)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'RTSP', label: 'Jonli RTSP', icon: Wifi },
                { id: 'VIDEO_FILE', label: 'MP4 Video', icon: Video },
                { id: 'SYNTHETIC', label: 'Simulyator', icon: Radio },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id as any)}
                    className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                      mode === m.id
                        ? 'border-[var(--mg-accent)] bg-[var(--mg-surface-2)] text-[var(--mg-text-primary)] font-semibold shadow-xs'
                        : 'border-[var(--mg-border)] bg-[var(--mg-surface)] text-[var(--mg-text-secondary)] hover:border-[var(--mg-text-muted)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-xs">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mode 1: RTSP Setup */}
          {mode === 'RTSP' && (
            <div className="space-y-3 p-4 rounded-2xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)]">
              <div>
                <label className="mg-form-label">
                  RTSP Oqim Manzili (Stream URL)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={rtspUrl}
                    onChange={(e) => setRtspUrl(e.target.value)}
                    placeholder="rtsp://admin:parol@192.168.1.64:554/Streaming/Channels/101"
                    className="mg-form-input font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleTestRtsp}
                    disabled={testingRtsp}
                    className="mg-btn mg-btn-secondary shrink-0"
                  >
                    {testingRtsp ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : 'Sinash'}
                  </button>
                </div>
              </div>

              {testResult && (
                <div
                  className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                    testResult.success
                      ? 'bg-[var(--mg-success-light)] border-[var(--mg-success)] text-[var(--mg-success)]'
                      : 'bg-[var(--mg-danger-light)] border-[var(--mg-danger)] text-[var(--mg-danger)]'
                  }`}
                >
                  {testResult.success ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                  <span>{testResult.message}</span>
                </div>
              )}

              {/* Presets */}
              <div>
                <span className="text-[11px] font-semibold text-[var(--mg-text-muted)] block mb-1">
                  Kamera tayyor shablonlari:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {presets.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => setRtspUrl(p.url)}
                      className="px-2.5 py-1 rounded-lg bg-[var(--mg-surface)] border border-[var(--mg-border)] hover:border-[var(--mg-text-muted)] text-[11px] font-medium text-[var(--mg-text-secondary)]"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Mode 2: MP4 Video File */}
          {mode === 'VIDEO_FILE' && (
            <div className="space-y-3 p-4 rounded-2xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)]">
              <div>
                <label className="mg-form-label">
                  Avtomobil Harakatlangan Video Faylni Yuklash (MP4)
                </label>
                <div
                  onClick={() => videoInputRef.current?.click()}
                  className="border-2 border-dashed border-[var(--mg-border)] hover:border-[var(--mg-text-muted)] rounded-2xl p-5 text-center cursor-pointer transition-all bg-[var(--mg-surface)]"
                >
                  <input
                    ref={videoInputRef}
                    type="file"
                    accept="video/mp4,video/avi,video/mkv"
                    onChange={handleVideoUpload}
                    className="hidden"
                  />
                  <Upload className="w-6 h-6 mx-auto text-[var(--mg-text-muted)] mb-1.5" />
                  <div className="text-xs font-semibold text-[var(--mg-text-primary)]">
                    Video faylni tanlang (MP4 / AVI)
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-[var(--mg-text-secondary)]">Yoki tizimdagi tayyor test videosi:</span>
                <button
                  type="button"
                  onClick={handleUseSampleVideo}
                  disabled={saving}
                  className="mg-btn mg-btn-secondary !h-8 !text-xs"
                >
                  <Play className="w-3 h-3" />
                  <span>Namuna Videoni Tanlash</span>
                </button>
              </div>

              {uploadSuccess && (
                <div className="p-3 rounded-xl bg-[var(--mg-success-light)] border border-[var(--mg-success)] text-[var(--mg-success)] text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{uploadSuccess}</span>
                </div>
              )}
            </div>
          )}

          {/* Mode 3: Synthetic Simulator */}
          {mode === 'SYNTHETIC' && (
            <div className="p-4 rounded-2xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)] text-xs text-[var(--mg-text-primary)] space-y-1.5">
              <div className="font-bold flex items-center gap-1.5 text-[var(--mg-success)]">
                <CheckCircle2 className="w-4 h-4" />
                <span>Simulyator Rejimi (Kamerasiz Sinov)</span>
              </div>
              <p className="text-[11px] text-[var(--mg-text-secondary)]">
                Ushbu rejimda parking-capture-service ichki kadr generatori orqali sun'iy avtomobillar harakatini simulyatsiya qiladi va haqiqiy kamera ulanmagan vaqtda test qilish imkonini beradi.
              </p>
            </div>
          )}

          {/* FPS Setting */}
          <div>
            <label className="mg-form-label">
              Kadrlar Chastotasi (FPS)
            </label>
            <div className="flex items-center gap-2">
              {[8, 10, 15, 25].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFps(f)}
                  className={`mg-btn !h-9 !px-3.5 !text-xs ${
                    fps === f ? 'mg-btn-primary' : 'mg-btn-secondary'
                  }`}
                >
                  {f} FPS
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mg-modal-footer">
          <button
            onClick={onClose}
            className="mg-btn mg-btn-secondary"
          >
            Bekor Qilish
          </button>

          <button
            onClick={handleSaveConfig}
            disabled={saving}
            className="mg-btn mg-btn-primary"
          >
            <Settings className="w-4 h-4" />
            <span>{saving ? "Saqlanmoqda..." : "Kamerani Saqlash & Faollashtirish"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
