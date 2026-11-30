import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, AlertTriangle, WifiOff, Lock, LockOpen } from 'lucide-react';
import { LaneDisplayState } from '../types';
import { cleanPlate, formatUzbekRest, isUzbekPlate } from '../utils/plate';

// Customer-facing lane monitor (Magnit brand). Open on the screen at the gate:
//   /display?camera=cam-exit
// No login: it only reads public lane state and listens on /ws.

const BRAND = {
  ink: '#111217',
  panel: '#1B1D24',
  line: '#2A2D38',
  red: '#FF4639',
  green: '#1E9E52',
  amber: '#F5B400',
};

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const WEEKDAYS = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];

const pad = (n: number) => String(n).padStart(2, '0');
const formatSum = (n?: number) => Math.round(n ?? 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const formatHM = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const formatDuration = (min?: number) => {
  if (!min) return '—';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h} soat ${m} daq` : `${m} daqiqa`;
};

const useNow = (everyMs = 1000) => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
};

const Logo: React.FC<{ className?: string }> = ({ className = '' }) => (
  // MagnitLogo.svg is black; invert turns it white on the dark screen.
  <img src="/MagnitLogo.svg" alt="Magnit" className={`invert select-none ${className}`} draggable={false} />
);

const BigClock: React.FC = () => {
  const now = useNow();
  return (
    <div className="text-center">
      <div className="font-light tabular-nums leading-none tracking-tight text-white text-[clamp(8rem,22vw,20rem)]">
        {pad(now.getHours())}
        <span className={`transition-opacity duration-300 ${now.getSeconds() % 2 ? 'opacity-30' : 'opacity-100'}`}>:</span>
        {pad(now.getMinutes())}
      </div>
      <div className="mt-6 text-[clamp(1.5rem,2.6vw,2.5rem)] text-white/60">
        {WEEKDAYS[now.getDay()].replace(/^./, (c) => c.toUpperCase())}, {now.getDate()}-{MONTHS[now.getMonth()]}
      </div>
    </div>
  );
};

const SmallClock: React.FC = () => {
  const now = useNow();
  return (
    <span className="tabular-nums text-white/80 text-4xl font-light">
      {pad(now.getHours())}:{pad(now.getMinutes())}
    </span>
  );
};

const Plate: React.FC<{ plate: string; size?: 'lg' | 'xl'; fontPx?: number }> = ({ plate, size = 'xl', fontPx }) => {
  const clean = cleanPlate(plate);
  const region = clean.substring(0, 2);
  const rest = formatUzbekRest(clean.substring(2));
  const text = size === 'xl' ? 'text-7xl' : 'text-5xl';
  const boxClass = `inline-flex items-stretch whitespace-nowrap bg-white text-[#111217] rounded-2xl border-[5px] border-[#111217] ring-2 ring-white/20 font-black ${fontPx ? '' : text}`;
  const boxStyle = { fontFamily: "'Roboto Mono', ui-monospace, monospace", ...(fontPx ? { fontSize: fontPx } : {}) };
  if (!isUzbekPlate(clean)) {
    // Foreign plate: shown as read, without the Uzbek region box and flag
    return (
      <div className={boxClass} style={boxStyle}>
        <div className="flex items-center px-6 py-2 tracking-[0.12em]">{clean}</div>
      </div>
    );
  }
  return (
    <div className={boxClass} style={boxStyle}>
      <div className="flex items-center gap-3 px-5 border-r-[5px] border-[#111217]">{region}</div>
      <div className="flex items-center gap-4 px-6 py-2 tracking-[0.12em]">
        {rest}
        <span className="flex flex-col items-center justify-center text-base leading-none font-bold">
          <span className="w-8 h-5 rounded-sm overflow-hidden flex flex-col mb-1">
            <span className="flex-1 bg-[#1EB5E9]" />
            <span className="h-[2px] bg-red-600" />
            <span className="flex-1 bg-white border-x border-black/10" />
            <span className="h-[2px] bg-red-600" />
            <span className="flex-1 bg-[#1EB53A]" />
          </span>
          <span className="text-[#1E5BB5]">UZ</span>
        </span>
      </div>
    </div>
  );
};

// Window size: the gate monitor can be landscape or portrait (mounted
// vertically in the pillar), and the payment screen is laid out for each.
const useViewport = () => {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return vp;
};

// Gate monitor housekeeping: browsers only enter fullscreen after a user
// gesture, so the first tap / key press (or F) goes fullscreen. For a monitor
// that starts by itself, launch the browser in kiosk mode instead (see README).
// The screen is kept awake and the cursor hides when the mouse is idle.
const useKioskScreen = () => {
  const [fullscreen, setFullscreen] = useState(() => !!document.fullscreenElement);
  const [cursorIdle, setCursorIdle] = useState(false);

  useEffect(() => {
    const enter = () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F' || e.key === 'Enter') enter();
    };
    const onChange = () => setFullscreen(!!document.fullscreenElement);
    window.addEventListener('click', enter);
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onChange);
    return () => {
      window.removeEventListener('click', enter);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onChange);
    };
  }, []);

  // Keep the monitor from sleeping (Screen Wake Lock; re-acquired when the tab
  // becomes visible again, since the browser drops it on hide).
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const acquire = async () => {
      try {
        const wl = (navigator as any).wakeLock;
        if (wl && document.visibilityState === 'visible') lock = await wl.request('screen');
      } catch {
        /* not supported or denied: kiosk/OS power settings must keep it on */
      }
    };
    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      document.removeEventListener('visibilitychange', acquire);
      lock?.release().catch(() => {});
    };
  }, []);

  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const onMove = () => {
      setCursorIdle(false);
      clearTimeout(t);
      t = setTimeout(() => setCursorIdle(true), 3000);
    };
    onMove();
    window.addEventListener('mousemove', onMove);
    return () => {
      clearTimeout(t);
      window.removeEventListener('mousemove', onMove);
    };
  }, []);

  return { fullscreen, cursorIdle };
};

// Touch lock: the gate monitor is a touchscreen anyone walking by can reach,
// so it starts locked and ignores touches (taps, long-press menus, pinch zoom,
// swipes). The operator unlocks it by tapping the small dot in the bottom-left
// corner UNLOCK_TAPS times in quick succession. It locks itself again after
// RELOCK_MS without a touch, on the lock button, or on a page reload.
const UNLOCK_TAPS = 5;
const TAP_GAP_MS = 1500; // max pause between taps on the dot
const RELOCK_MS = 60_000;

const useTouchLock = () => {
  const [locked, setLocked] = useState(true);
  const [taps, setTaps] = useState(0);
  const [relockAt, setRelockAt] = useState(0);
  const lastTap = React.useRef(0);

  // While locked, swallow the browser gestures that a plain overlay can't stop
  // on its own. These listeners must be non-passive to be allowed to cancel.
  useEffect(() => {
    if (!locked) return;
    const block = (e: Event) => e.preventDefault();
    const blockZoomWheel = (e: WheelEvent) => {
      if (e.ctrlKey) e.preventDefault();
    };
    const opts = { passive: false, capture: true } as const;
    const events = ['touchmove', 'contextmenu', 'selectstart', 'dragstart', 'dblclick', 'gesturestart'];
    events.forEach((ev) => document.addEventListener(ev, block, opts));
    document.addEventListener('wheel', blockZoomWheel, opts);
    return () => {
      events.forEach((ev) => document.removeEventListener(ev, block, opts));
      document.removeEventListener('wheel', blockZoomWheel, opts);
    };
  }, [locked]);

  // No swipe-back / pull-to-refresh on the page itself.
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.overscrollBehavior;
    html.style.overscrollBehavior = 'none';
    return () => {
      html.style.overscrollBehavior = prev;
    };
  }, []);

  // Re-lock after RELOCK_MS without a touch; any touch pushes it back.
  useEffect(() => {
    if (locked) return;
    const bump = () => setRelockAt(Date.now() + RELOCK_MS);
    bump();
    window.addEventListener('pointerdown', bump, true);
    window.addEventListener('keydown', bump, true);
    return () => {
      window.removeEventListener('pointerdown', bump, true);
      window.removeEventListener('keydown', bump, true);
    };
  }, [locked]);

  useEffect(() => {
    if (locked || !relockAt) return;
    const t = setTimeout(() => setLocked(true), Math.max(0, relockAt - Date.now()));
    return () => clearTimeout(t);
  }, [locked, relockAt]);

  const tapDot = () => {
    const now = Date.now();
    const n = now - lastTap.current <= TAP_GAP_MS ? taps + 1 : 1;
    lastTap.current = now;
    if (n >= UNLOCK_TAPS) {
      setTaps(0);
      setLocked(false);
    } else {
      setTaps(n);
    }
  };

  // A tap anywhere else, or a pause, starts the count over.
  const resetTaps = () => setTaps(0);
  useEffect(() => {
    if (!taps) return;
    const t = setTimeout(resetTaps, TAP_GAP_MS);
    return () => clearTimeout(t);
  }, [taps]);

  const lock = () => {
    setTaps(0);
    setLocked(true);
  };

  return { locked, taps, relockAt, tapDot, resetTaps, lock };
};

const TouchLock: React.FC<{ lockState: ReturnType<typeof useTouchLock> }> = ({ lockState }) => {
  const { locked, taps, relockAt, tapDot, resetTaps, lock } = lockState;
  const now = useNow();

  if (locked) {
    return (
      <>
        {/* Catches every touch on the screen; touch-action:none stops pan/zoom. */}
        <div
          className="fixed inset-0 z-50"
          style={{ touchAction: 'none' }}
          onPointerDown={resetTaps}
          onContextMenu={(e) => e.preventDefault()}
        />
        {/* The unlock dot: small to the eye, finger-sized to touch. */}
        <button
          type="button"
          aria-label="Ekranni ochish"
          className="fixed bottom-0 left-0 z-[60] w-20 h-20 flex items-center justify-center outline-none"
          style={{ touchAction: 'none', WebkitTapHighlightColor: 'transparent' }}
          onPointerDown={(e) => {
            e.stopPropagation();
            tapDot();
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <span
            className="block w-3 h-3 rounded-full bg-white transition-opacity duration-150"
            style={{ opacity: 0.18 + taps * 0.14 }}
          />
        </button>
      </>
    );
  }

  const left = Math.min(RELOCK_MS / 1000, Math.max(0, Math.ceil((relockAt - now.getTime()) / 1000)));
  return (
    <div className="fixed bottom-6 left-6 z-[60] flex items-center gap-4 pl-5 pr-2 py-2 rounded-full bg-[#1B1D24] border border-[#2A2D38] text-lg text-white/80">
      <LockOpen className="w-5 h-5" style={{ color: BRAND.amber }} />
      <span>
        Ekran ochiq · <span className="tabular-nums">{Math.floor(left / 60)}:{pad(left % 60)}</span>
      </span>
      <button
        type="button"
        onClick={lock}
        className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#111217] font-semibold"
      >
        <Lock className="w-4 h-4" /> Qulflash
      </button>
    </div>
  );
};

const Countdown: React.FC<{ until?: string }> = ({ until }) => {
  const now = useNow();
  if (!until) return null;
  const left = Math.max(0, Math.floor((new Date(until).getTime() - now.getTime()) / 1000));
  return (
    <span className="tabular-nums">
      {Math.floor(left / 60)}:{pad(left % 60)}
    </span>
  );
};

export const LaneDisplay: React.FC = () => {
  const camera = new URLSearchParams(window.location.search).get('camera') || '';
  const [state, setState] = useState<LaneDisplayState | null>(null);
  const vp = useViewport();
  const portrait = vp.h > vp.w;
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(true);
  const [lanes, setLanes] = useState<{ id: string; code: string; name: string; direction: string }[]>([]);

  useEffect(() => {
    document.title = 'Magnit Parking';
    document.body.style.background = BRAND.ink;
  }, []);

  // lane picker when no camera given
  useEffect(() => {
    if (camera) return;
    fetch('/api/v1/display')
      .then((r) => r.json())
      .then((b) => setLanes(b.data || []))
      .catch(() => setError("Server bilan aloqa yo'q"));
  }, [camera]);

  useEffect(() => {
    if (!camera) return;
    const load = async () => {
      try {
        const res = await fetch(`/api/v1/display/${encodeURIComponent(camera)}`);
        const body = await res.json();
        if (!body.success) throw new Error(body.message || 'Xatolik');
        setState(body.data);
        setError(null);
      } catch (e: any) {
        setError(e.message || "Server bilan aloqa yo'q");
      }
    };
    load();
    const poll = setInterval(load, 15000); // safety net if WS drops silently

    let ws: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout>;
    let stopped = false;
    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      ws.onopen = () => {
        setConnected(true);
        load();
      };
      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type !== 'LANE_DISPLAY') return;
          const p = msg.payload as LaneDisplayState;
          if (p.camera_id === camera || p.camera_code === camera) setState(p);
        } catch {
          /* ignore */
        }
      };
      ws.onclose = () => {
        setConnected(false);
        if (!stopped) retry = setTimeout(connect, 3000);
      };
      ws.onerror = () => ws?.close();
    };
    connect();
    return () => {
      stopped = true;
      clearInterval(poll);
      clearTimeout(retry);
      ws?.close();
    };
  }, [camera]);

  if (!camera) {
    return (
      <div className="min-h-screen bg-[#111217] text-white flex flex-col items-center justify-center gap-10 p-8">
        <Logo className="h-16" />
        <h1 className="text-2xl text-white/70">Monitor qaysi yo'lak uchun?</h1>
        <div className="grid gap-3 w-full max-w-md">
          {lanes.map((l) => (
            <a
              key={l.id}
              href={`/display?camera=${encodeURIComponent(l.code || l.id)}`}
              className="px-5 py-4 rounded-2xl bg-[#1B1D24] hover:bg-[#2A2D38] flex justify-between"
            >
              <span className="font-semibold">{l.name}</span>
              <span className="text-white/50">{l.direction === 'EXIT' ? 'Chiqish' : 'Kirish'}</span>
            </a>
          ))}
          {error && <p className="text-[#FF4639] text-center">{error}</p>}
        </div>
      </div>
    );
  }

  const s = state?.state || 'IDLE';
  const plate = state?.plate_number;
  const offline = !connected || (!!error && !state);

  // ---------- IDLE: logo + big clock ----------
  if (s === 'IDLE') {
    return (
      <Screen offline={offline}>
        <div className="flex-1 flex flex-col items-center justify-center gap-16">
          <Logo className="w-[min(46vw,640px)]" />
          <div className="w-24 h-1.5 rounded-full bg-[#FF4639]" />
          <BigClock />
        </div>
      </Screen>
    );
  }

  return (
    <Screen offline={offline}>
      <header className="flex items-center justify-between px-14 pt-10">
        <Logo className="h-12" />
        <SmallClock />
      </header>

      <main className="flex-1 flex items-center justify-center px-14 pb-14">
        {s === 'WELCOME' && (
          <div className="text-center space-y-12">
            {plate && <Plate plate={plate} />}
            <h1 className="text-8xl font-semibold">Xush kelibsiz!</h1>
            <p className="text-3xl text-white/60">Kirish vaqti: {formatHM(state?.entry_time)}</p>
          </div>
        )}

        {s === 'PAYMENT_REQUIRED' && state && (portrait ? (
          // Portrait monitor: plate, time, amount, then the QR under them,
          // all sized from the screen so nothing runs off the edge.
          <div className="w-full flex flex-col items-center text-center" style={{ gap: vp.h * 0.03 }}>
            {plate && <Plate plate={plate} fontPx={Math.round(vp.w * 0.075)} />}

            <div className="flex justify-center" style={{ gap: vp.w * 0.1, fontSize: vp.w * 0.035 }}>
              <Info label="Kirish" value={formatHM(state.entry_time)} />
              <Info label="Turgan vaqti" value={formatDuration(state.duration_min)} />
              {!!state.discount_amount && state.discount_amount > 0 && (
                <Info label="Chegirma" value={`−${formatSum(state.discount_amount)}`} accent={BRAND.green} />
              )}
            </div>

            <div>
              <div className="text-white/50" style={{ fontSize: vp.w * 0.035 }}>To'lov summasi</div>
              <div className="flex items-baseline justify-center gap-4">
                <span className="font-semibold leading-none tabular-nums" style={{ fontSize: vp.w * 0.14 }}>
                  {formatSum(state.amount)}
                </span>
                <span className="text-white/60" style={{ fontSize: vp.w * 0.05 }}>so'm</span>
              </div>
            </div>

            {state.qr_payload ? (
              <QRCard state={state} qrSize={Math.round(Math.min(vp.w * 0.58, vp.h * 0.34))} />
            ) : (
              <NoQRCard message={state.message} />
            )}
          </div>
        ) : (
          <div className="w-full max-w-[1500px] grid grid-cols-[1fr_auto] gap-16 items-center">
            <div className="space-y-12">
              {plate && <Plate plate={plate} />}

              <div className="flex gap-16 text-3xl">
                <Info label="Kirish" value={formatHM(state.entry_time)} />
                <Info label="Turgan vaqti" value={formatDuration(state.duration_min)} />
                {!!state.discount_amount && state.discount_amount > 0 && (
                  <Info label="Chegirma" value={`−${formatSum(state.discount_amount)}`} accent={BRAND.green} />
                )}
              </div>

              <div>
                <div className="text-3xl text-white/50 mb-2">To'lov summasi</div>
                <div className="flex items-baseline gap-5">
                  <span className="text-[clamp(6rem,11vw,11rem)] font-semibold leading-none tabular-nums">
                    {formatSum(state.amount)}
                  </span>
                  <span className="text-5xl text-white/60">so'm</span>
                </div>
              </div>
            </div>

            {state.qr_payload ? (
              <QRCard state={state} qrSize={Math.round(Math.min(400, vp.h * 0.45, vp.w * 0.3))} />
            ) : (
              <NoQRCard message={state.message} />
            )}
          </div>
        ))}

        {(s === 'PAID' || s === 'FREE') && (
          <div className="text-center flex flex-col items-center gap-12">
            <div className="w-56 h-56 rounded-full flex items-center justify-center" style={{ background: BRAND.green }}>
              <Check className="w-32 h-32 text-white" strokeWidth={3} />
            </div>
            {plate && <Plate plate={plate} size="lg" />}
            <h1 className="text-7xl font-semibold leading-tight max-w-5xl">
              {s === 'PAID' ? "To'lov muvaffaqiyatli amalga oshirildi" : "To'lov talab qilinmaydi"}
            </h1>
            <p className="text-4xl text-white/60">
              {s === 'FREE' && state?.description ? state.description : "Yo'lingiz ochiq. Oq yo'l!"}
            </p>
          </div>
        )}

        {(s === 'NO_SESSION' || s === 'ERROR') && (
          <div className="text-center flex flex-col items-center gap-12 max-w-5xl">
            <div className="w-48 h-48 rounded-full flex items-center justify-center bg-[#FF4639]/15">
              <AlertTriangle className="w-28 h-28 text-[#FF4639]" />
            </div>
            {plate && <Plate plate={plate} size="lg" />}
            <h1 className="text-6xl font-semibold leading-tight">{state?.message || 'Operatorga murojaat qiling'}</h1>
          </div>
        )}
      </main>
    </Screen>
  );
};

const QRCard: React.FC<{ state: LaneDisplayState; qrSize: number }> = ({ state, qrSize }) => {
  const mock = state.qr_payload!.startsWith('MOCK-') || state.qr_payload!.includes('/demo-pay/');
  return (
    <div
      className="bg-white text-[#111217] rounded-[2.5rem] flex flex-col items-center shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)]"
      style={{ padding: Math.round(qrSize * 0.09), gap: Math.round(qrSize * 0.05) }}
    >
      <div className="flex items-center gap-3 self-stretch justify-between" style={{ fontSize: Math.max(18, qrSize * 0.07) }}>
        <span className="font-semibold">Uz QR</span>
        {state.expires_at && (
          <span className="px-4 py-1.5 rounded-full bg-[#F1F3F7] text-[#111217]/70" style={{ fontSize: '0.7em' }}>
            <Countdown until={state.expires_at} />
          </span>
        )}
      </div>
      <QRCodeSVG value={state.qr_payload!} size={qrSize} level="M" marginSize={0} fgColor={BRAND.ink} />
      <p className="text-center leading-snug font-medium" style={{ maxWidth: qrSize, fontSize: Math.max(16, qrSize * 0.055) }}>
        Istalgan bank ilovasida ekrandagi QR-kodni skanerlang
      </p>
      {mock && (
        <span className="font-semibold text-[#FF4639]" style={{ fontSize: Math.max(14, qrSize * 0.042) }}>
          Sinov rejimi — haqiqiy to'lov emas
        </span>
      )}
    </div>
  );
};

const NoQRCard: React.FC<{ message?: string }> = ({ message }) => (
  <div className="w-[min(480px,85vw)] rounded-[2.5rem] bg-[#1B1D24] border border-[#2A2D38] p-12 flex flex-col items-center text-center gap-6">
    <AlertTriangle className="w-20 h-20" style={{ color: BRAND.amber }} />
    <p className="text-3xl font-semibold leading-snug">{message || "To'lovni kassada amalga oshiring"}</p>
  </div>
);

const Screen: React.FC<{ offline: boolean; children: React.ReactNode }> = ({ offline, children }) => {
  const { fullscreen, cursorIdle } = useKioskScreen();
  const lockState = useTouchLock();
  return (
    <div
      className="h-screen w-screen overflow-hidden bg-[#111217] text-white flex flex-col select-none relative"
      style={{
        fontFamily: "'Euclid Circular B', -apple-system, 'Segoe UI', Roboto, sans-serif",
        cursor: cursorIdle ? 'none' : 'default',
      }}
    >
      {children}
      {!fullscreen && !cursorIdle && (
        <div className="absolute top-6 left-1/2 -translate-x-1/2 px-5 py-2.5 rounded-full bg-white/10 text-lg text-white/70 whitespace-nowrap">
          To'liq ekran uchun ekranga bosing yoki F tugmasini bosing
        </div>
      )}
      {offline && (
        <div className="absolute bottom-6 right-8 flex items-center gap-2 text-lg text-white/50">
          <WifiOff className="w-5 h-5 text-[#FF4639]" />
          <span>Aloqa tiklanmoqda…</span>
        </div>
      )}
      <TouchLock lockState={lockState} />
    </div>
  );
};

const Info: React.FC<{ label: string; value: string; accent?: string }> = ({ label, value, accent }) => (
  <div>
    <div className="text-[0.8em] text-white/50">{label}</div>
    <div className="font-semibold mt-1" style={accent ? { color: accent } : undefined}>
      {value}
    </div>
  </div>
);
