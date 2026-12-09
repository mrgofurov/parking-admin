import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, RefreshCw, Spline, Undo2, X } from 'lucide-react';
import api from '../../api/client';
import { Camera } from '../../types';

// The lane zone and the entry confirm line, drawn on a live frame of the
// camera. On 2026-12-08 the entry camera opened the barrier for cars passing
// on the road, its own OSD text and cars that turned back at the barrier; the
// exit camera read cars that had just come in and a car parked far away.
//
// Points are fractions of the frame (0..1), so they hold for any stream.

type Pt = [number, number];
type Mode = 'zone' | 'line';

const MAX_ZONE_POINTS = 12;
// A point this close to a frame edge goes onto the edge: a car right at the
// barrier is cut off by the bottom edge, and a zone that stops short of it
// would never let that car's plate through.
const EDGE_SNAP = 0.03;

const snap = (v: number) => (v < EDGE_SNAP ? 0 : v > 1 - EDGE_SNAP ? 1 : v);

const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

const segmentsCross = (p1: Pt, p2: Pt, p3: Pt, p4: Pt) => {
  const d1 = cross(p3, p4, p1);
  const d2 = cross(p3, p4, p2);
  const d3 = cross(p1, p2, p3);
  const d4 = cross(p1, p2, p4);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
};

const area = (poly: Pt[]) =>
  Math.abs(poly.reduce((s, p, i) => s + cross([0, 0], p, poly[(i + 1) % poly.length]), 0)) / 2;

// What is wrong with the drawing, in the admin's words, or ''.
const problem = (zone: Pt[], line: Pt[], isEntry: boolean): string => {
  if (zone.length > 0 && zone.length < 3) return "Zona kamida 3 nuqtadan iborat bo'lishi kerak";
  if (zone.length >= 3) {
    if (area(zone) < 0.01) return 'Zona juda kichik';
    for (let i = 0; i < zone.length; i++) {
      for (let j = i + 2; j < zone.length; j++) {
        if (i === 0 && j === zone.length - 1) continue; // neighbours through the closing edge
        if (segmentsCross(zone[i], zone[(i + 1) % zone.length], zone[j], zone[(j + 1) % zone.length])) {
          return "Zona chiziqlari kesishib qolgan — nuqtalarni aylana bo'ylab ketma-ket qo'ying";
        }
      }
    }
  }
  if (line.length === 1) return 'Chiziqning ikkinchi nuqtasini qo\'ying';
  if (line.length === 2 && !isEntry) return "Tasdiqlash chizig'i faqat kirish kamerasi uchun";
  return '';
};

interface Props {
  camera: Camera;
  onClose: () => void;
  onSaved: () => void;
}

export const LaneGeometryModal: React.FC<Props> = ({ camera, onClose, onSaved }) => {
  const isEntry = camera.direction === 'ENTRY';
  const [zone, setZone] = useState<Pt[]>(camera.lane_zone || []);
  const [line, setLine] = useState<Pt[]>(isEntry ? camera.confirm_line || [] : []);
  const [mode, setMode] = useState<Mode>('zone');
  const [frame, setFrame] = useState('');
  const [frameError, setFrameError] = useState('');
  const [loadingFrame, setLoadingFrame] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const surface = useRef<HTMLDivElement>(null);

  const loadFrame = useCallback(async () => {
    setLoadingFrame(true);
    setFrameError('');
    try {
      const res = await api.get(`/cameras/${camera.id}/frame`, { responseType: 'blob', timeout: 30000 });
      setFrame((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(res.data);
      });
    } catch (err: any) {
      const body = await err.response?.data?.text?.().then(JSON.parse).catch(() => null);
      setFrameError(body?.message || "Kameradan tasvir olib bo'lmadi");
    } finally {
      setLoadingFrame(false);
    }
  }, [camera.id]);

  useEffect(() => {
    loadFrame();
  }, [loadFrame]);
  useEffect(() => () => {
    if (frame) URL.revokeObjectURL(frame);
  }, [frame]);

  const addPoint = (e: React.MouseEvent) => {
    const r = surface.current?.getBoundingClientRect();
    if (!r) return;
    const p: Pt = [snap((e.clientX - r.left) / r.width), snap((e.clientY - r.top) / r.height)];
    if (mode === 'zone') {
      if (zone.length < MAX_ZONE_POINTS) setZone([...zone, p]);
    } else {
      setLine(line.length >= 2 ? [p] : [...line, p]);
    }
    setError('');
  };

  const undo = () => (mode === 'zone' ? setZone(zone.slice(0, -1)) : setLine(line.slice(0, -1)));
  const clear = () => (mode === 'zone' ? setZone([]) : setLine([]));

  const issue = problem(zone, line, isEntry);

  const save = async () => {
    if (issue) return;
    setSaving(true);
    setError('');
    try {
      await api.put(`/cameras/${camera.id}/lane-geometry`, { lane_zone: zone, confirm_line: line });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || "Saqlab bo'lmadi");
    } finally {
      setSaving(false);
    }
  };

  const pts = (ps: Pt[]) => ps.map((p) => `${p[0]},${p[1]}`).join(' ');
  const dot = (p: Pt, i: number, color: string) => (
    <div
      key={i}
      className="absolute w-3 h-3 -ml-1.5 -mt-1.5 rounded-full border-2 border-white pointer-events-none"
      style={{ left: `${p[0] * 100}%`, top: `${p[1] * 100}%`, background: color }}
    />
  );

  return (
    <div className="mg-modal-overlay animate-in fade-in duration-150">
      <div className="mg-modal w-full max-w-4xl">
        <div className="mg-modal-header">
          <h3 className="mg-modal-title flex items-center gap-2">
            <Spline className="w-4 h-4" />
            <span>Zona va chiziq — {camera.name}</span>
          </h3>
          <button onClick={onClose} className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mg-modal-body space-y-3">
          <div className="text-xs text-[var(--mg-text-secondary)] leading-relaxed space-y-1">
            <p>
              <b className="text-emerald-500">Zona</b> — shlagbaum oldidagi yo'lak: mashina to'xtaydigan joy. Nomer faqat mashina
              g'ildiraklari shu zona ichida bo'lganda yuboriladi. Yo'l, to'xtab turgan mashinalar va ekrandagi yozuv zonadan
              tashqarida qolsin. <b>Zonani kadrning pastki chetigacha chizing</b> — shlagbaumga yaqin kelgan mashina kadrdan pastga
              chiqib ketadi.
            </p>
            {isEntry && (
              <p>
                <b className="text-amber-500">Tasdiqlash chizig'i</b> — shlagbaumdan sal o'tib, yo'lak bo'ylab ko'ndalang. Shlagbaum
                ochilgandan keyin mashina orqaga qaytib ketsa, uning sessiyasi "kirmadi" deb bekor qilinadi.
              </p>
            )}
            <p>Zona bo'sh bo'lsa — butun kadr ishlatiladi (hozirgidek).</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setMode('zone')}
              className={`mg-btn !h-8 !text-xs ${mode === 'zone' ? 'mg-btn-primary' : 'mg-btn-secondary'}`}
            >
              Zona ({zone.length})
            </button>
            {isEntry && (
              <button
                onClick={() => setMode('line')}
                className={`mg-btn !h-8 !text-xs ${mode === 'line' ? 'mg-btn-primary' : 'mg-btn-secondary'}`}
              >
                Tasdiqlash chizig'i ({line.length}/2)
              </button>
            )}
            <div className="ml-auto flex items-center gap-2">
              <button onClick={undo} className="mg-btn mg-btn-secondary !h-8 !text-xs" title="Oxirgi nuqtani o'chirish">
                <Undo2 className="w-3.5 h-3.5" />
                <span>Orqaga</span>
              </button>
              <button onClick={clear} className="mg-btn mg-btn-secondary !h-8 !text-xs">
                Tozalash
              </button>
              <button onClick={loadFrame} disabled={loadingFrame} className="mg-btn mg-btn-secondary !h-8 !text-xs">
                {loadingFrame ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span>Kadrni yangilash</span>
              </button>
            </div>
          </div>

          <div className="relative w-full bg-black rounded-lg overflow-hidden" style={{ aspectRatio: '16 / 9' }}>
            {frame ? (
              <img src={frame} alt={camera.name} className="absolute inset-0 w-full h-full object-fill select-none" draggable={false} />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center px-6 text-center text-xs text-slate-300">
                {loadingFrame ? 'Kameradan kadr olinmoqda...' : frameError ? `Tasvir yo'q: ${frameError}` : ''}
              </div>
            )}
            <div ref={surface} onClick={addPoint} className="absolute inset-0 cursor-crosshair">
              <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
                {zone.length >= 3 && (
                  <polygon
                    points={pts(zone)}
                    fill="rgba(16,185,129,0.22)"
                    stroke="#10b981"
                    strokeWidth={2}
                    vectorEffect="non-scaling-stroke"
                  />
                )}
                {zone.length === 2 && (
                  <polyline points={pts(zone)} fill="none" stroke="#10b981" strokeWidth={2} vectorEffect="non-scaling-stroke" />
                )}
                {line.length === 2 && (
                  <line
                    x1={line[0][0]}
                    y1={line[0][1]}
                    x2={line[1][0]}
                    y2={line[1][1]}
                    stroke="#f59e0b"
                    strokeWidth={3}
                    strokeDasharray="8 5"
                    vectorEffect="non-scaling-stroke"
                  />
                )}
              </svg>
              {zone.map((p, i) => dot(p, i, '#10b981'))}
              {line.map((p, i) => dot(p, 100 + i, '#f59e0b'))}
            </div>
          </div>

          {!issue && zone.length >= 3 && Math.max(...zone.map((p) => p[1])) < 0.97 && (
            <div className="flex items-start gap-2 text-xs text-[var(--mg-warning)]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Zona kadrning pastki chetiga yetmagan. Shlagbaumga juda yaqin kelgan mashina zonadan tashqarida qolib, shlagbaum
                ochilmasligi mumkin.
              </span>
            </div>
          )}

          {(issue || error) && (
            <div className="flex items-start gap-2 text-sm text-[var(--mg-danger)]">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error || issue}</span>
            </div>
          )}
        </div>

        <div className="mg-modal-footer">
          <button onClick={onClose} className="mg-btn mg-btn-secondary">
            Bekor qilish
          </button>
          <button onClick={save} disabled={saving || !!issue} className="mg-btn mg-btn-primary">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Saqlash</span>
          </button>
        </div>
      </div>
    </div>
  );
};
