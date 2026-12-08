import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, AlertTriangle, WifiOff, Lock, LockOpen, Phone, Timer } from 'lucide-react';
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
// Sizes are in vmin (1% of the shorter screen side): a vertical 1080x1920
// monitor and a horizontal 1920x1080 one get the same proportions and only
// the layout direction changes.
const v = (n: number) => `${n}vmin`;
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

const Logo: React.FC<{ className?: string; style?: React.CSSProperties }> = ({ className = '', style }) => (
  // MagnitLogo.svg is black; invert turns it white on the dark screen.
  <img src="/MagnitLogo.svg" alt="Magnit" className={`invert select-none ${className}`} style={style} draggable={false} />
);

const BigClock: React.FC = () => {
  const now = useNow();
  return (
    <div className="text-center">
      <div className="font-light tabular-nums leading-none tracking-tight text-white" style={{ fontSize: v(24) }}>
        {pad(now.getHours())}
        <span className={`transition-opacity duration-300 ${now.getSeconds() % 2 ? 'opacity-30' : 'opacity-100'}`}>:</span>
        {pad(now.getMinutes())}
      </div>
      <div className="text-white/60" style={{ marginTop: v(2.5), fontSize: v(4) }}>
        {WEEKDAYS[now.getDay()].replace(/^./, (c) => c.toUpperCase())}, {now.getDate()}-{MONTHS[now.getMonth()]}
      </div>
    </div>
  );
};

const SmallClock: React.FC = () => {
  const now = useNow();
  return (
    <span className="tabular-nums text-white/80 font-light" style={{ fontSize: v(4.5) }}>
      {pad(now.getHours())}:{pad(now.getMinutes())}
    </span>
  );
};

// Licence plate drawn in em, so `size` (a CSS font size) scales all of it.
const Plate: React.FC<{ plate: string; size: string }> = ({ plate, size }) => {
  const clean = cleanPlate(plate);
  const region = clean.substring(0, 2);
  const rest = formatUzbekRest(clean.substring(2));
  const box: React.CSSProperties = {
    fontFamily: "'Roboto Mono', ui-monospace, monospace",
    fontSize: size,
    borderWidth: '0.07em',
    borderRadius: '0.22em',
    boxShadow: '0 0 0 0.03em rgba(255,255,255,0.2)',
  };
  const boxClass = 'inline-flex items-stretch whitespace-nowrap bg-white text-[#111217] border-[#111217] font-black leading-[1.25]';
  if (!isUzbekPlate(clean)) {
    // Foreign plate: shown as read, without the Uzbek region box and flag
    return (
      <div className={boxClass} style={box}>
        <div className="flex items-center tracking-[0.12em]" style={{ padding: '0.04em 0.4em' }}>{clean}</div>
      </div>
    );
  }
  return (
    <div className={boxClass} style={box}>
      <div className="flex items-center border-[#111217]" style={{ padding: '0 0.3em', borderRightWidth: '0.07em' }}>{region}</div>
      <div className="flex items-center tracking-[0.12em]" style={{ padding: '0.04em 0.35em', gap: '0.25em' }}>
        {rest}
        <span className="flex flex-col items-center justify-center leading-none font-bold" style={{ fontSize: '0.22em' }}>
          <span className="rounded-sm overflow-hidden flex flex-col" style={{ width: '1.6em', height: '1em', marginBottom: '0.2em' }}>
            <span className="flex-1 bg-[#1EB5E9]" />
            <span className="h-[8%] bg-red-600" />
            <span className="flex-1 bg-white" />
            <span className="h-[8%] bg-red-600" />
            <span className="flex-1 bg-[#1EB53A]" />
          </span>
          <span className="text-[#1E5BB5]">UZ</span>
        </span>
      </div>
    </div>
  );
};

// UzQR mark, the way Magnit's self-checkout shows it (blue on a light tile).
const UzQRMark: React.FC<{ size: string }> = ({ size }) => (
  <span
    className="inline-flex flex-col items-center justify-center bg-[#EAF0FF] text-[#1F4FD8] font-extrabold leading-none shrink-0"
    style={{ fontSize: size, width: '1em', height: '1em', borderRadius: '24%' }}
  >
    <span style={{ fontSize: '0.4em', letterSpacing: '0.02em' }}>UZ</span>
    <span style={{ fontSize: '0.27em', letterSpacing: '0.18em', marginTop: '0.06em', marginRight: '-0.18em' }}>QR</span>
  </span>
);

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
  // Branch phone for "call the operator". Only GET /display/:camera carries
  // it (WS LANE_DISPLAY payloads are lane state only), so it is kept apart.
  const [operatorPhone, setOperatorPhone] = useState('');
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
        // branch_name is set only when the branch was found: don't blank the
        // phone on a failed branch lookup.
        if (body.data?.branch_name) setOperatorPhone(body.data.operator_phone || '');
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
        <div className="flex-1 flex flex-col items-center justify-center" style={{ gap: v(portrait ? 9 : 6) }}>
          <Logo className="h-auto" style={{ width: portrait ? v(82) : `min(${v(110)}, 62vw)` }} />
          <div className="rounded-full bg-[#FF4639]" style={{ width: v(12), height: v(0.8) }} />
          <BigClock />
        </div>
      </Screen>
    );
  }

  const discount = !!state?.discount_amount && state.discount_amount > 0;

  return (
    <Screen offline={offline}>
      <header className="flex items-center justify-between" style={{ padding: `${v(4)} ${v(5)} 0` }}>
        <Logo style={{ height: v(6.5) }} />
        <SmallClock />
      </header>

      <main
        className="flex-1 flex items-center justify-center min-h-0"
        // Portrait payment screen: the QR gets every pixel it can.
        style={{ padding: portrait && s === 'PAYMENT_REQUIRED' ? `${v(2)} ${v(3)} ${v(3)}` : v(portrait ? 3.5 : 5) }}
      >
        {s === 'WELCOME' && (
          <div className="text-center flex flex-col items-center" style={{ gap: v(6) }}>
            {plate && <Plate plate={plate} size={v(9)} />}
            <h1 className="font-semibold leading-tight" style={{ fontSize: v(10) }}>Xush kelibsiz!</h1>
            <p className="text-white/60" style={{ fontSize: v(4.5) }}>Kirish vaqti: {formatHM(state?.entry_time)}</p>
          </div>
        )}

        {s === 'PAYMENT_REQUIRED' && state && portrait && (
          // Vertical gate monitor (a 5:4 screen turned on its side, ~1024x1280):
          // plate and amount share one line and the QR card gets everything
          // below. With plate, times and amount stacked the QR was ~45% of the
          // width and phones could not read it from the car (2026-12-08).
          <div className="w-full h-full flex flex-col items-center" style={{ gap: v(2.5) }}>
            <div className="w-full flex flex-col items-center shrink-0" style={{ gap: v(1.8) }}>
              <div className="w-full flex items-center justify-between" style={{ gap: v(3) }}>
                {plate ? <Plate plate={plate} size={v(5.6)} /> : <span />}
                <div className="flex items-baseline whitespace-nowrap" style={{ gap: v(1.5) }}>
                  <span className="font-semibold leading-none tabular-nums tracking-tight" style={{ fontSize: v(10) }}>
                    {formatSum(state.amount)}
                  </span>
                  <span className="text-white/60" style={{ fontSize: v(4.2) }}>so'm</span>
                </div>
              </div>
              <div className="flex text-white/60 whitespace-nowrap" style={{ gap: v(5), fontSize: v(3.2) }}>
                <span>
                  Kirish <b className="text-white font-semibold">{formatHM(state.entry_time)}</b>
                </span>
                <span>
                  Turgan vaqti <b className="text-white font-semibold">{formatDuration(state.duration_min)}</b>
                </span>
                {discount && (
                  <span>
                    Chegirma <b className="font-semibold" style={{ color: BRAND.green }}>−{formatSum(state.discount_amount)}</b>
                  </span>
                )}
              </div>
            </div>
            {state.qr_payload ? <FitQRCard state={state} compact /> : <NoQRCard message={state.message} />}
          </div>
        )}

        {s === 'PAYMENT_REQUIRED' && state && !portrait && (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ gap: v(8) }}
          >
            <div className="flex flex-col shrink-0 items-start" style={{ gap: v(5) }}>
              {plate && <Plate plate={plate} size={v(8)} />}

              <div className="flex" style={{ gap: v(8), fontSize: v(3.8) }}>
                <Info label="Kirish" value={formatHM(state.entry_time)} />
                <Info label="Turgan vaqti" value={formatDuration(state.duration_min)} />
                {discount && <Info label="Chegirma" value={`−${formatSum(state.discount_amount)}`} accent={BRAND.green} />}
              </div>

              <div>
                <div className="text-white/50" style={{ fontSize: v(3.8), marginBottom: v(0.5) }}>To'lov summasi</div>
                <div className="flex items-baseline whitespace-nowrap" style={{ gap: v(2) }}>
                  <span className="font-semibold leading-none tabular-nums tracking-tight whitespace-nowrap" style={{ fontSize: v(15) }}>
                    {formatSum(state.amount)}
                  </span>
                  <span className="text-white/60" style={{ fontSize: v(5.5) }}>so'm</span>
                </div>
              </div>
            </div>

            {state.qr_payload ? (
              <QRCard state={state} qrSize={`min(${v(43)}, 28vw)`} />
            ) : (
              <NoQRCard message={state.message} />
            )}
          </div>
        )}

        {(s === 'PAID' || s === 'FREE') && (
          <div className="text-center flex flex-col items-center" style={{ gap: v(5) }}>
            <div className="rounded-full flex items-center justify-center" style={{ width: v(24), height: v(24), background: BRAND.green }}>
              <Check className="text-white" style={{ width: v(14), height: v(14) }} strokeWidth={3} />
            </div>
            {plate && <Plate plate={plate} size={v(7)} />}
            <h1 className="font-semibold leading-tight" style={{ fontSize: v(7.5), maxWidth: v(130) }}>
              {s === 'PAID' ? "To'lov muvaffaqiyatli amalga oshirildi" : "To'lov talab qilinmaydi"}
            </h1>
            <p className="text-white/60" style={{ fontSize: v(4.5) }}>
              {s === 'FREE' && state?.description ? state.description : "Yo'lingiz ochiq. Oq yo'l!"}
            </p>
          </div>
        )}

        {(s === 'NO_SESSION' || s === 'ERROR') && (
          <div className="text-center flex flex-col items-center" style={{ gap: v(5), maxWidth: v(130) }}>
            <div className="rounded-full flex items-center justify-center bg-[#FF4639]/15" style={{ width: v(20), height: v(20) }}>
              <AlertTriangle className="text-[#FF4639]" style={{ width: v(11), height: v(11) }} />
            </div>
            {plate && <Plate plate={plate} size={v(7)} />}
            <h1 className="font-semibold leading-tight" style={{ fontSize: v(6.5) }}>{state?.message || 'Operatorga murojaat qiling'}</h1>
            {operatorPhone && (
              <div className="flex flex-col items-center" style={{ gap: v(1.5), marginTop: v(1) }}>
                <div className="flex items-center text-white/60" style={{ fontSize: v(3.8), gap: v(1.5) }}>
                  <Phone style={{ width: '1em', height: '1em', color: BRAND.amber }} />
                  <span>Operator telefoni</span>
                </div>
                <div className="font-bold tabular-nums whitespace-nowrap leading-none" style={{ fontSize: v(8.5), color: BRAND.amber }}>
                  {operatorPhone}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </Screen>
  );
};

// White payment card: UzQR mark + timer, the QR, and big "pay from any bank
// app" text. qrSize is a CSS length; the rest of the card is in em of it.
// compact (portrait): smaller header, caption and margins, so more of the
// card's height is the code itself.
const QRCard = React.forwardRef<HTMLDivElement, { state: LaneDisplayState; qrSize: string; compact?: boolean }>(
  ({ state, qrSize, compact = false }, ref) => {
  const mock = state.qr_payload!.startsWith('MOCK-') || state.qr_payload!.includes('/demo-pay/');
  // Level L: on a screen nothing tears or smudges, and fewer modules mean
  // bigger ones for the phone camera in the car.
  const code = (
    <QRCodeSVG value={state.qr_payload!} size={1024} level="L" marginSize={0} fgColor={BRAND.ink} style={{ width: '100%', height: '100%' }} />
  );
  const timer = (fontSize: string) =>
    state.expires_at && (
      <span
        className="flex items-center rounded-full bg-[#F1F3F7] text-[#111217]/70 font-medium tabular-nums shrink-0"
        style={{ fontSize, padding: '0.3em 0.7em', gap: '0.35em' }}
      >
        <Timer style={{ width: '1.1em', height: '1.1em' }} />
        <Countdown until={state.expires_at} />
      </span>
    );
  return (
    <div
      ref={ref}
      className="bg-white text-[#111217] flex flex-col items-center shrink-0 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)]"
      style={{
        fontSize: qrSize,
        padding: compact ? '0.045em' : '0.065em',
        gap: compact ? '0.03em' : '0.045em',
        borderRadius: compact ? '0.06em' : '0.075em',
        width: 'max-content',
      }}
    >
      {compact ? (
        <>
          <div style={{ width: '1em', height: '1em' }}>{code}</div>
          {/* One line under the code instead of a header and a caption. */}
          <div className="flex items-center self-stretch justify-between" style={{ gap: '0.03em' }}>
            <div className="flex items-center min-w-0" style={{ gap: '0.025em' }}>
              <UzQRMark size="0.085em" />
              <span className="font-bold leading-tight whitespace-nowrap" style={{ fontSize: '0.045em' }}>
                Istalgan bank ilovasi orqali to'lang
              </span>
            </div>
            {timer('0.034em')}
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center self-stretch justify-between" style={{ gap: '0.04em' }}>
            <div className="flex items-center" style={{ gap: '0.035em' }}>
              <UzQRMark size="0.13em" />
              <div className="leading-tight text-left">
                <div className="font-bold" style={{ fontSize: '0.068em' }}>Uz QR</div>
                <div className="text-[#111217]/55 font-medium" style={{ fontSize: '0.038em' }}>Milliy to'lov QR-kodi</div>
              </div>
            </div>
            {timer('0.045em')}
          </div>

          <div style={{ width: '1em', height: '1em' }}>{code}</div>

          <div className="text-center leading-tight font-bold whitespace-nowrap" style={{ fontSize: '0.058em' }}>
            Istalgan bank ilovasi orqali to'lang
          </div>
        </>
      )}

      {mock && (
        <span className="font-semibold text-[#FF4639] whitespace-nowrap" style={{ fontSize: compact ? '0.03em' : '0.042em' }}>
          Sinov rejimi — haqiqiy to'lov emas
        </span>
      )}
    </div>
  );
  },
);

// Portrait screens: the QR card takes all the height left under the plate and
// amount. Everything in the card is in em of its font size, so its size grows
// linearly with it: measure once, scale to the box, re-fit on resize.
const FitQRCard: React.FC<{ state: LaneDisplayState; compact?: boolean }> = ({ state, compact }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const sizeRef = useRef(200);
  const [size, setSize] = useState(200);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const card = cardRef.current;
    if (!box || !card) return;
    const fit = () => {
      const b = box.getBoundingClientRect();
      const c = card.getBoundingClientRect();
      if (!b.width || !b.height || !c.width || !c.height) return;
      const cur = sizeRef.current;
      const next = Math.floor(Math.min(b.width / (c.width / cur), b.height / (c.height / cur)) * 0.98);
      if (next > 0 && Math.abs(next - cur) >= 2) {
        sizeRef.current = next;
        setSize(next);
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    ro.observe(card); // fonts loading, countdown / test label appearing
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={boxRef} className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
      <QRCard ref={cardRef} state={state} qrSize={`${size}px`} compact={compact} />
    </div>
  );
};

const NoQRCard: React.FC<{ message?: string }> = ({ message }) => (
  <div
    className="rounded-[2.5rem] bg-[#1B1D24] border border-[#2A2D38] flex flex-col items-center text-center"
    style={{ width: v(60), padding: v(6), gap: v(3) }}
  >
    <AlertTriangle style={{ color: BRAND.amber, width: v(10), height: v(10) }} />
    <p className="font-semibold leading-snug" style={{ fontSize: v(4.5) }}>{message || "To'lovni kassada amalga oshiring"}</p>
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
