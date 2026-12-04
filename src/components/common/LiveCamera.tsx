import React, { useEffect, useState } from 'react';
import api from '../../api/client';

const NEXT_FRAME_MS = 200; // about 3-4 frames/s is enough to watch a lane
const RETRY_MS = 5000;

interface Props {
  /** undefined: the camera list is not loaded yet; null: the lane has no camera that can be shown */
  cameraId?: string | null;
  alt: string;
}

/**
 * Live picture of a branch camera: one frame after another through the
 * backend and the device-agent. The backend sets the pace, so that frames
 * never hold up a barrier command.
 */
export const LiveCamera: React.FC<Props> = ({ cameraId, alt }) => {
  const [frame, setFrame] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!cameraId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let shown = '';

    const show = (url: string) => {
      const old = shown;
      shown = url;
      setFrame(url);
      if (old) URL.revokeObjectURL(old);
    };

    const next = async () => {
      let wait = NEXT_FRAME_MS;
      if (document.hidden) {
        show(''); // or an hour-old picture greets the operator on return
        wait = 1000;
      } else {
        try {
          const res = await api.get(`/cameras/${cameraId}/frame`, { responseType: 'blob', timeout: 30000 });
          if (stopped) return;
          show(URL.createObjectURL(res.data));
          setError('');
        } catch (err: any) {
          if (stopped) return;
          // The error body is a blob too.
          const body = await err.response?.data?.text?.().then(JSON.parse).catch(() => null);
          if (stopped) return;
          show(''); // a frozen picture must not pass for a live one
          setError(body?.message || "Server bilan aloqa yo'q");
          wait = RETRY_MS;
        }
      }
      timer = setTimeout(next, wait);
    };
    next();

    return () => {
      stopped = true;
      clearTimeout(timer);
      if (shown) URL.revokeObjectURL(shown);
      setFrame('');
      setError('');
    };
  }, [cameraId]);

  if (frame) return <img src={frame} alt={alt} className="absolute inset-0 w-full h-full object-contain bg-black" />;
  return (
    <div className="absolute inset-0 flex items-center justify-center px-6 text-center text-xs font-medium text-slate-300">
      {cameraId === null ? "Bu yo'lakda jonli kamera sozlanmagan" : error ? `Tasvir yo'q: ${error}` : 'Kameraga ulanmoqda...'}
    </div>
  );
};
