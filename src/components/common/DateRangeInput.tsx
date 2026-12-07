import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronLeft, ChevronRight, Clock } from 'lucide-react';

/**
 * Date range picker: a button with the chosen range, and a popup with a month
 * calendar, quick ranges (yesterday, today, this week/month/year) and typed
 * DD.MM.YYYY fields. Values are local days as YYYY-MM-DD; '' = no bound.
 * Future days cannot be picked.
 */
interface DateRangeInputProps {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
  /** Small grey line on the button when no range is chosen. */
  placeholderLabel?: string;
}

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const WEEKDAYS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];

const pad = (n: number) => String(n).padStart(2, '0');
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const sameDay = (a: Date | null, b: Date | null) => !!a && !!b && a.getTime() === b.getTime();
const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toDots = (d: Date) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
const fromISO = (s: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 ? d : null;
};
/** Valid date from typed parts, or null. */
const fromParts = (day: string, month: string, year: string): Date | null => {
  if (!day || !month || year.length !== 4) return null;
  return fromISO(`${year}-${pad(Number(month))}-${pad(Number(day))}`);
};

interface Preset {
  id: string;
  label: string;
  range: () => [Date, Date];
}

const PRESETS: Preset[] = [
  { id: 'yesterday', label: 'Kecha', range: () => { const y = addDays(startOfDay(new Date()), -1); return [y, y]; } },
  { id: 'today', label: 'Bugun', range: () => { const t = startOfDay(new Date()); return [t, t]; } },
  {
    id: 'week',
    label: 'Shu hafta',
    range: () => {
      const t = startOfDay(new Date());
      return [addDays(t, -((t.getDay() + 6) % 7)), t];
    },
  },
  { id: 'month', label: 'Shu oy', range: () => { const t = startOfDay(new Date()); return [new Date(t.getFullYear(), t.getMonth(), 1), t]; } },
  { id: 'year', label: 'Shu yil', range: () => { const t = startOfDay(new Date()); return [new Date(t.getFullYear(), 0, 1), t]; } },
];

const presetFor = (from: Date | null, to: Date | null) =>
  PRESETS.find((p) => {
    const [a, b] = p.range();
    return sameDay(a, from) && sameDay(b, to);
  });

/** 6 weeks of days, Monday first, around the given month. */
const monthGrid = (month: Date) => {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = addDays(first, -((first.getDay() + 6) % 7));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
};

/** Two- or four-digit number field that moves to the next one when full. */
const PartInput: React.FC<{
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  maxLength: number;
  width: string;
  label: string;
}> = ({ value, onChange, placeholder, maxLength, width, label }) => (
  <input
    value={value}
    inputMode="numeric"
    aria-label={label}
    placeholder={placeholder}
    maxLength={maxLength}
    onFocus={(e) => e.target.select()}
    onChange={(e) => {
      const v = e.target.value.replace(/\D/g, '').slice(0, maxLength);
      onChange(v);
      // Full: on to the next field of the same form.
      if (v.length === maxLength && e.target.form) {
        const inputs = Array.from(e.target.form.querySelectorAll('input'));
        inputs[inputs.indexOf(e.target) + 1]?.focus();
      }
    }}
    className={`${width} h-[42px] rounded-lg border border-[var(--mg-border)] bg-[var(--mg-surface)] text-center text-sm font-semibold text-[var(--mg-text-primary)] outline-none transition-colors hover:bg-[var(--mg-surface-2)] focus:border-[var(--mg-accent)] placeholder:font-medium placeholder:text-[var(--mg-text-muted)]`}
  />
);

export const DateRangeInput: React.FC<DateRangeInputProps> = ({ from, to, onChange, placeholderLabel = 'Sana' }) => {
  const [open, setOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState<Date | null>(null);
  const [draftTo, setDraftTo] = useState<Date | null>(null);
  const [hovered, setHovered] = useState<Date | null>(null);
  const [viewMonth, setViewMonth] = useState(() => startOfDay(new Date()));
  const [parts, setParts] = useState({ fd: '', fm: '', fy: '', td: '', tm: '', ty: '' });
  const rootRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  // The popup lives in <body> (tables clip their overflow), fixed under the button.
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight: number } | null>(null);

  const today = startOfDay(new Date());
  const appliedFrom = fromISO(from);
  const appliedTo = fromISO(to) ?? appliedFrom;

  // The typed fields follow the calendar.
  const syncParts = (a: Date | null, b: Date | null) => {
    const p = (d: Date | null) => (d ? [pad(d.getDate()), pad(d.getMonth() + 1), String(d.getFullYear())] : ['', '', '']);
    const [fd, fm, fy] = p(a);
    const [td, tm, ty] = p(b ?? a);
    setParts({ fd, fm, fy, td, tm, ty });
  };

  const setDraft = (a: Date | null, b: Date | null) => {
    setDraftFrom(a);
    setDraftTo(b);
    syncParts(a, b);
  };

  const openPopup = () => {
    setDraft(appliedFrom, appliedTo);
    const shown = appliedFrom ?? today;
    setViewMonth(new Date(shown.getFullYear(), shown.getMonth(), 1));
    setOpen(true);
  };

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const btn = rootRef.current?.getBoundingClientRect();
      if (!btn) return;
      const width = popupRef.current?.offsetWidth ?? 0;
      const top = btn.bottom + 10;
      const left = Math.max(16, Math.min(btn.left, window.innerWidth - width - 16));
      setPos({ top, left, maxHeight: Math.max(240, window.innerHeight - top - 16) });
    };
    place();
    // Again once the popup has its real width.
    const raf = requestAnimationFrame(place);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  // Close on a click outside or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!rootRef.current?.contains(t) && !popupRef.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const apply = (a: Date | null, b: Date | null) => {
    if (!a) {
      onChange('', '');
    } else {
      let end = b ?? a;
      let start = a;
      if (end < start) [start, end] = [end, start];
      onChange(toISO(start), toISO(end));
    }
    setOpen(false);
  };

  const handleDayClick = (day: Date) => {
    if (day > today) return;
    if (!draftFrom || draftTo || day < draftFrom) {
      setDraft(day, null);
    } else {
      setDraft(draftFrom, day);
    }
    if (day.getMonth() !== viewMonth.getMonth()) {
      setViewMonth(new Date(day.getFullYear(), day.getMonth(), 1));
    }
  };

  const handleTyped = (key: keyof typeof parts, v: string) => {
    const next = { ...parts, [key]: v };
    setParts(next);
    const a = fromParts(next.fd, next.fm, next.fy);
    const b = fromParts(next.td, next.tm, next.ty);
    if (a) {
      setDraftFrom(a);
      setViewMonth(new Date(a.getFullYear(), a.getMonth(), 1));
    }
    if (b) setDraftTo(b);
  };

  const typedFrom = fromParts(parts.fd, parts.fm, parts.fy);
  const typedTo = fromParts(parts.td, parts.tm, parts.ty);
  const typedError =
    (!typedFrom && (parts.fd || parts.fm || parts.fy) && "Boshlanish sanasi noto'g'ri") ||
    (!typedTo && (parts.td || parts.tm || parts.ty) && "Tugash sanasi noto'g'ri") ||
    (typedFrom && typedFrom > today && "Kelajakdagi sana tanlab bo'lmaydi") ||
    (typedTo && typedTo > today && "Kelajakdagi sana tanlab bo'lmaydi") ||
    (typedFrom && typedTo && typedFrom > typedTo && 'Boshlanish sanasi tugash sanasidan keyin') ||
    '';

  // The range drawn on the calendar; while picking the end, it follows the mouse.
  const rangeEnd = draftTo ?? (draftFrom && hovered && hovered > draftFrom ? hovered : null);
  const days = useMemo(() => monthGrid(viewMonth), [viewMonth]);
  const selectedPreset = presetFor(draftFrom, draftTo ?? draftFrom);
  const appliedPreset = presetFor(appliedFrom, appliedTo);

  const years = Array.from({ length: 11 }, (_, i) => today.getFullYear() - 10 + i);
  const canGoNext = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1) <= today;

  const buttonTop = appliedFrom ? appliedPreset?.label ?? 'Tanlangan davr' : placeholderLabel;
  const buttonMain = !appliedFrom
    ? 'Barcha sanalar'
    : sameDay(appliedFrom, appliedTo)
      ? toDots(appliedFrom)
      : `${toDots(appliedFrom)} - ${toDots(appliedTo!)}`;

  const navBtn =
    'w-8 h-8 flex items-center justify-center rounded-lg text-[var(--mg-text-secondary)] hover:bg-[var(--mg-surface-2)] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer';
  const selectCls =
    'bg-transparent border-none outline-none text-[15px] font-semibold text-[var(--mg-text-primary)] cursor-pointer text-center';

  return (
    <div ref={rootRef} className="relative w-max">
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openPopup())}
        className={`h-10 pl-3 pr-2.5 flex items-center gap-2 rounded-lg border bg-[var(--mg-surface)] hover:bg-[var(--mg-surface-2)] transition-colors cursor-pointer ${
          appliedFrom ? 'border-[var(--mg-text-muted)]' : 'border-[var(--mg-border)]'
        }`}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Clock className="w-4 h-4 text-[var(--mg-text-secondary)] shrink-0" />
        <span className="flex flex-col items-start leading-none">
          <span className="text-[11px] font-medium text-[var(--mg-text-muted)] leading-[13px]">{buttonTop}</span>
          <span className="text-[13px] font-semibold text-[var(--mg-text-primary)] leading-[16px] whitespace-nowrap">{buttonMain}</span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[var(--mg-text-secondary)] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && createPortal(
        <div
          ref={popupRef}
          role="dialog"
          aria-label="Sana oralig'ini tanlash"
          style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, maxHeight: pos?.maxHeight, visibility: pos ? 'visible' : 'hidden' }}
          className="fixed z-[1000] p-4 rounded-xl border border-[var(--mg-border)] bg-[var(--mg-surface)] shadow-[var(--mg-shadow-lg)] w-max max-w-[calc(100vw-32px)] overflow-y-auto"
        >
          <div className="flex flex-col md:flex-row gap-4 mb-2">
            {/* Calendar */}
            <div className="p-2 w-[300px] max-w-full">
              <div className="flex items-center justify-between mb-2">
                <button
                  type="button"
                  className={navBtn}
                  onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))}
                  aria-label="Oldingi oy"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-1">
                  <select
                    className={selectCls}
                    value={viewMonth.getMonth()}
                    onChange={(e) => setViewMonth(new Date(viewMonth.getFullYear(), Number(e.target.value), 1))}
                    aria-label="Oy"
                  >
                    {MONTHS.map((m, i) => (
                      <option key={m} value={i} className="bg-[var(--mg-surface)]">
                        {m}
                      </option>
                    ))}
                  </select>
                  <select
                    className={selectCls}
                    value={viewMonth.getFullYear()}
                    onChange={(e) => setViewMonth(new Date(Number(e.target.value), viewMonth.getMonth(), 1))}
                    aria-label="Yil"
                  >
                    {years.map((y) => (
                      <option key={y} value={y} className="bg-[var(--mg-surface)]">
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  className={navBtn}
                  disabled={!canGoNext}
                  onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))}
                  aria-label="Keyingi oy"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-0.5 rounded-lg bg-[var(--mg-surface-2)] mb-0.5">
                {WEEKDAYS.map((w, i) => (
                  <div
                    key={w}
                    className={`h-10 flex items-center justify-center text-[13px] font-semibold ${
                      i >= 5 ? 'text-[var(--mg-text-muted)]' : 'text-[var(--mg-text-secondary)]'
                    }`}
                  >
                    {w}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-0.5" onMouseLeave={() => setHovered(null)}>
                {days.map((day) => {
                  const outside = day.getMonth() !== viewMonth.getMonth();
                  const future = day > today;
                  const isStart = sameDay(day, draftFrom);
                  const isEnd = sameDay(day, rangeEnd);
                  const inRange = !!draftFrom && !!rangeEnd && day > draftFrom && day < rangeEnd;
                  const isToday = sameDay(day, today);

                  let cls = 'text-[var(--mg-text-primary)] hover:bg-[var(--mg-accent-light)]';
                  if (isStart || isEnd) cls = 'bg-[var(--mg-accent)] text-[var(--mg-accent-fg)]';
                  else if (inRange) cls = 'bg-[var(--mg-accent-light)] text-[var(--mg-text-primary)]';
                  else if (future) cls = 'text-[var(--mg-text-muted)] opacity-50 cursor-not-allowed';
                  else if (outside) cls = 'text-[var(--mg-text-muted)] hover:bg-[var(--mg-surface-2)]';

                  return (
                    <button
                      key={day.getTime()}
                      type="button"
                      disabled={future}
                      onClick={() => handleDayClick(day)}
                      onMouseEnter={() => setHovered(day)}
                      className={`relative h-10 rounded-lg text-[13px] font-semibold tabular-nums transition-colors ${
                        future ? '' : 'cursor-pointer'
                      } ${cls}`}
                    >
                      {day.getDate()}
                      {isToday && !isStart && !isEnd && (
                        <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[var(--mg-text-secondary)]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick ranges: one click applies */}
            <div className="flex flex-col gap-2 p-2 md:w-[200px]">
              {PRESETS.map((p) => {
                const [a, b] = p.range();
                const active = selectedPreset?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => apply(a, b)}
                    className={`h-12 px-3.5 flex flex-col items-start justify-center rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--mg-accent)] bg-[var(--mg-accent-light)]'
                        : 'border-[var(--mg-border)] bg-[var(--mg-surface)] hover:bg-[var(--mg-surface-2)]'
                    }`}
                  >
                    <span className="text-sm font-semibold leading-[17px] text-[var(--mg-text-primary)]">{p.label}</span>
                    <span className="text-xs leading-[15px] mt-0.5 text-[var(--mg-text-secondary)] tabular-nums">
                      {sameDay(a, b) ? toDots(a) : `${toDots(a)} - ${toDots(b)}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Typed range + apply */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!typedError) apply(typedFrom ?? draftFrom, typedTo ?? draftTo);
            }}
            className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-4 gap-y-2.5 rounded-lg bg-[var(--mg-surface-2)] px-3.5 py-2.5"
          >
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="flex gap-1.5">
                <PartInput label="Boshlanish kuni" value={parts.fd} onChange={(v) => handleTyped('fd', v)} placeholder="KK" maxLength={2} width="w-[42px]" />
                <PartInput label="Boshlanish oyi" value={parts.fm} onChange={(v) => handleTyped('fm', v)} placeholder="OO" maxLength={2} width="w-[42px]" />
                <PartInput label="Boshlanish yili" value={parts.fy} onChange={(v) => handleTyped('fy', v)} placeholder="YYYY" maxLength={4} width="w-[64px]" />
              </div>
              <span className="text-sm font-semibold text-[var(--mg-text-secondary)] px-0.5">—</span>
              <div className="flex gap-1.5">
                <PartInput label="Tugash kuni" value={parts.td} onChange={(v) => handleTyped('td', v)} placeholder="KK" maxLength={2} width="w-[42px]" />
                <PartInput label="Tugash oyi" value={parts.tm} onChange={(v) => handleTyped('tm', v)} placeholder="OO" maxLength={2} width="w-[42px]" />
                <PartInput label="Tugash yili" value={parts.ty} onChange={(v) => handleTyped('ty', v)} placeholder="YYYY" maxLength={4} width="w-[64px]" />
              </div>
            </div>
            <div className="flex items-center gap-2 ml-auto">
              {appliedFrom && (
                <button
                  type="button"
                  onClick={() => apply(null, null)}
                  className="h-[42px] px-3 rounded-lg text-sm font-medium text-[var(--mg-text-secondary)] hover:text-[var(--mg-text-primary)] hover:bg-[var(--mg-surface)] cursor-pointer"
                >
                  Tozalash
                </button>
              )}
              <button
                type="submit"
                disabled={!!typedError || !draftFrom}
                className="mg-btn mg-btn-primary !h-[42px] !px-5 !text-sm font-semibold whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Qo'llash
              </button>
            </div>
          </form>
          {typedError && <p className="mt-2 text-xs text-[var(--mg-danger)]">{typedError}</p>}
        </div>,
        document.body,
      )}
    </div>
  );
};
