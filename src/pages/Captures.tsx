import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Camera, CameraCapture } from '../types';
import { PlateBadge } from '../components/common/PlateBadge';
import { Pagination } from '../components/common/Pagination';
import { DateRangeInput } from '../components/common/DateRangeInput';
import { Search, Eye, RefreshCw, X, ImageOff } from 'lucide-react';
import { formatDateTime, formatShortDateTime } from '../utils/time';

// YYYY-MM-DD of the local day (the backend reads ?from/?to as server-local days).
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const PAGE_SIZE = 50;

const READ_OPTIONS: { id: '' | 'true' | 'false'; label: string }[] = [
  { id: '', label: 'Hammasi' },
  { id: 'true', label: "O'qilgan" },
  { id: 'false', label: "O'qilmagan" },
];

const selectCls =
  'h-10 px-3 rounded-lg border border-[var(--mg-border)] bg-[var(--mg-surface)] text-[13px] text-[var(--mg-text-primary)] outline-none cursor-pointer hover:bg-[var(--mg-surface-2)] transition-colors';

// Images live on the backend's origin under /uploads (proxied in dev and by nginx).
const imageSrc = (url: string) => {
  if (!url) return '';
  if (/^https?:\/\//.test(url) || url.startsWith('/')) return url;
  return `/${url}`;
};

const captureTime = (c: CameraCapture) => c.captured_at || c.created_at;

const DirectionBadge: React.FC<{ direction: string }> = ({ direction }) => {
  if (direction === 'ENTRY') return <span className="mg-badge mg-badge-success">Kirish</span>;
  if (direction === 'EXIT') return <span className="mg-badge mg-badge-info">Chiqish</span>;
  return <span className="mg-badge mg-badge-gray">{direction || '—'}</span>;
};

const UnreadBadge: React.FC = () => <span className="mg-badge mg-badge-warning">O'qilmadi</span>;

/** Lazy image with a placeholder when there is no URL or it fails to load. */
const CaptureImage: React.FC<{ src: string; alt: string; className?: string; placeholderClassName?: string }> = ({
  src,
  alt,
  className = '',
  placeholderClassName = '',
}) => {
  // The src that failed to load; a new src gets a fresh try.
  const [failedSrc, setFailedSrc] = useState('');

  if (!src || failedSrc === src) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1 bg-[var(--mg-surface-2)] border border-[var(--mg-border)] text-[var(--mg-text-muted)] ${placeholderClassName}`}
      >
        <ImageOff className="w-4 h-4" />
        <span className="text-[10px]">Rasm yo'q</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailedSrc(src)}
      className={className}
    />
  );
};

const RawReads: React.FC<{ reads: CameraCapture['raw_reads'] }> = ({ reads }) => {
  if (!reads || reads.length === 0) return <span className="text-[var(--mg-text-muted)]">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {reads.map((r, i) => (
        <span
          key={`${r.text}-${i}`}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[var(--mg-surface-2)] border border-[var(--mg-border)] font-mono text-[11px] text-[var(--mg-text-primary)] whitespace-nowrap"
        >
          {r.text || '?'}
          <span className="text-[var(--mg-text-muted)]">×{r.count}</span>
        </span>
      ))}
    </div>
  );
};

const DetailRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex justify-between items-start gap-4 py-2 border-b border-[var(--mg-border)]">
    <span className="text-[var(--mg-text-secondary)] shrink-0">{label}:</span>
    <span className="font-semibold text-[var(--mg-text-primary)] text-right break-all">{children}</span>
  </div>
);

export const Captures: React.FC = () => {
  const [captures, setCaptures] = useState<CameraCapture[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [cameraId, setCameraId] = useState('');
  const [searchPlate, setSearchPlate] = useState('');
  // The plate actually queried: follows the input after a short pause.
  const [plate, setPlate] = useState('');
  const [readFilter, setReadFilter] = useState<'' | 'true' | 'false'>('');
  const [dateFrom, setDateFrom] = useState(todayISO);
  const [dateTo, setDateTo] = useState(todayISO);
  const [selected, setSelected] = useState<CameraCapture | null>(null);

  // Bumped by "Yangilash" to fetch the same list again.
  const [reloadKey, setReloadKey] = useState(0);
  // Which request the rows on screen answer; until the current one answers, show loading.
  const [loadedKey, setLoadedKey] = useState('');

  useEffect(() => {
    api
      .get('/cameras')
      .then((res) => {
        if (res.data.success) setCameras(res.data.data || []);
      })
      .catch(console.error);
  }, []);

  const cameraNames = new Map(cameras.map((c) => [c.id, c.name]));
  const cameraName = (c: CameraCapture) => (c.camera_id && cameraNames.get(c.camera_id)) || c.camera_code || '—';

  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
  if (cameraId) params.set('camera_id', cameraId);
  if (plate) params.set('plate', plate);
  if (readFilter) params.set('read', readFilter);
  if (dateFrom) params.set('from', dateFrom);
  if (dateTo) params.set('to', dateTo);
  const url = `/captures?${params.toString()}`;
  const requestKey = `${url}#${reloadKey}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    // A late answer for an older filter or page is dropped.
    let stale = false;
    api
      .get(url)
      .then((res) => {
        if (stale) return;
        if (res.data.success) {
          setCaptures(res.data.data.items || []);
          setTotal(res.data.data.total || 0);
        }
        setLoadedKey(requestKey);
      })
      .catch((err) => {
        if (stale) return;
        console.error(err);
        setCaptures([]);
        setTotal(0);
        setLoadedKey(requestKey);
        alert(err.response?.data?.message || "Kadrlarni yuklab bo'lmadi");
      });
    return () => {
      stale = true;
    };
  }, [url, requestKey]);

  const reload = () => setReloadKey((k) => k + 1);

  // Search as the admin types, once they pause.
  useEffect(() => {
    const t = setTimeout(() => {
      const next = searchPlate.trim();
      if (next !== plate) {
        setPlate(next);
        setPage(1);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [searchPlate, plate]);

  // Esc closes the details.
  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  const setDates = (from: string, to: string) => {
    setDateFrom(from);
    setDateTo(to);
    setPage(1);
  };

  const today = todayISO();
  const hasFilters = !!(cameraId || plate || searchPlate || readFilter || dateFrom !== today || dateTo !== today);
  const resetFilters = () => {
    setCameraId('');
    setSearchPlate('');
    setPlate('');
    setReadFilter('');
    setDates(today, today);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const next = searchPlate.trim();
    if (next !== plate || page !== 1) {
      setPlate(next);
      setPage(1);
    } else {
      reload();
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--mg-text-primary)]">Kamera kadrlari</h1>
          <p className="text-xs text-[var(--mg-text-secondary)] mt-1">
            Kamera ko'rgan har bir mashina: o'qilgan raqamlar va backend javobi, o'qilmagan mashinalar. Kadrlar 7 kun
            saqlanadi.
          </p>
        </div>

        <button onClick={reload} className="mg-btn mg-btn-secondary self-start sm:self-auto">
          <RefreshCw className="w-4 h-4 text-[var(--mg-text-secondary)]" />
          <span>Yangilash</span>
        </button>
      </div>

      <div className="mg-table-card">
        {/* Filters */}
        <div className="mg-table-toolbar">
          <div className="flex items-center gap-2.5 flex-wrap flex-1">
            <form onSubmit={handleSearch} className="flex-1 min-w-[220px] max-w-xs">
              <div className="mg-table-search !h-10">
                <Search className="w-4 h-4 text-[var(--mg-text-muted)]" />
                <input
                  type="text"
                  value={searchPlate}
                  onChange={(e) => setSearchPlate(e.target.value)}
                  placeholder="Davlat raqami bo'yicha qidirish..."
                />
              </div>
            </form>

            <DateRangeInput from={dateFrom} to={dateTo} onChange={setDates} placeholderLabel="Kadr sanasi" />

            <select
              value={cameraId}
              onChange={(e) => {
                setCameraId(e.target.value);
                setPage(1);
              }}
              className={selectCls}
              title="Kamera"
            >
              <option value="">Barcha kameralar</option>
              {cameras.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.direction === 'ENTRY' ? 'Kirish' : 'Chiqish'})
                </option>
              ))}
            </select>

            <select
              value={readFilter}
              onChange={(e) => {
                setReadFilter(e.target.value as '' | 'true' | 'false');
                setPage(1);
              }}
              className={selectCls}
              title="Holati"
            >
              {READ_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {hasFilters && (
            <button
              onClick={resetFilters}
              className="mg-btn mg-btn-ghost !h-8 !px-2.5 !text-xs text-[var(--mg-text-secondary)]"
              title="Barcha filtrlarni tozalash"
            >
              <X className="w-3.5 h-3.5" />
              <span>Tozalash</span>
            </button>
          )}
        </div>

        {/* Table */}
        <div className="mg-table-wrap">
          <table className="mg-table">
            <thead>
              <tr>
                <th>Kadr</th>
                <th>Vaqt</th>
                <th>Kamera</th>
                <th>Raqam</th>
                <th>O'qilgan matnlar</th>
                <th>Izoh</th>
                <th className="text-right">Amallar</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[var(--mg-text-muted)]">
                    Yuklanmoqda...
                  </td>
                </tr>
              ) : captures.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[var(--mg-text-muted)]">
                    Kadrlar topilmadi
                  </td>
                </tr>
              ) : (
                captures.map((c) => (
                  <tr key={c.id} onClick={() => setSelected(c)} className="cursor-pointer">
                    <td className="w-[112px]">
                      <CaptureImage
                        src={imageSrc(c.plate_image_url || c.image_url)}
                        alt={c.plate_number || 'Kadr'}
                        className="w-24 h-12 object-cover rounded-md border border-[var(--mg-border)] bg-[var(--mg-surface-2)]"
                        placeholderClassName="w-24 h-12 rounded-md"
                      />
                    </td>
                    <td className="whitespace-nowrap tabular-nums">{formatShortDateTime(captureTime(c))}</td>
                    <td>
                      <div className="flex flex-col items-start gap-1">
                        <span className="font-medium text-[var(--mg-text-primary)] whitespace-nowrap">
                          {cameraName(c)}
                        </span>
                        <DirectionBadge direction={c.direction} />
                      </div>
                    </td>
                    <td className="whitespace-nowrap">
                      {c.read && c.plate_number ? <PlateBadge plate={c.plate_number} size="sm" /> : <UnreadBadge />}
                    </td>
                    <td className="max-w-[260px]">
                      <RawReads reads={c.raw_reads} />
                    </td>
                    <td className="max-w-[320px] text-xs text-[var(--mg-text-secondary)]">
                      {c.reason || c.result_message ? (
                        <div className="space-y-0.5">
                          {c.reason && <div>{c.reason}</div>}
                          {c.result_message && <div>{c.result_message}</div>}
                        </div>
                      ) : (
                        <span className="text-[var(--mg-text-muted)]">—</span>
                      )}
                    </td>
                    <td className="text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected(c);
                        }}
                        className="mg-btn mg-btn-ghost mg-btn-icon !w-8 !h-8"
                        title="Tafsilotlar"
                      >
                        <Eye className="w-4 h-4 text-[var(--mg-text-secondary)]" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination page={page} limit={PAGE_SIZE} total={total} onPageChange={setPage} />
      </div>

      {/* CAPTURE DETAILS MODAL */}
      {selected && (
        <div className="mg-modal-overlay animate-in fade-in duration-150" onClick={() => setSelected(null)}>
          <div className="mg-modal w-full max-w-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mg-modal-header">
              <div>
                <h3 className="mg-modal-title">Kadr ma'lumotlari</h3>
                <p className="text-xs text-[var(--mg-text-secondary)] mt-0.5">
                  {cameraName(selected)} · {formatDateTime(captureTime(selected))}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {selected.read && selected.plate_number ? (
                  <PlateBadge plate={selected.plate_number} size="md" />
                ) : (
                  <UnreadBadge />
                )}
                <button
                  onClick={() => setSelected(null)}
                  className="text-[var(--mg-text-muted)] hover:text-[var(--mg-text-primary)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="mg-modal-body space-y-4 text-xs">
              <CaptureImage
                src={imageSrc(selected.image_url)}
                alt="To'liq kadr"
                className="w-full max-h-[55vh] object-contain rounded-xl border border-[var(--mg-border)] bg-black"
                placeholderClassName="w-full h-48 rounded-xl"
              />

              <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-4">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[var(--mg-text-muted)]">Raqam kadri</div>
                  <CaptureImage
                    src={imageSrc(selected.plate_image_url)}
                    alt="Raqam kadri"
                    className="w-full object-contain rounded-lg border border-[var(--mg-border)] bg-[var(--mg-surface-2)]"
                    placeholderClassName="w-full h-20 rounded-lg"
                  />
                </div>

                <div>
                  <DetailRow label="Holati">
                    {selected.read ? (
                      <span className="mg-badge mg-badge-success">O'qilgan</span>
                    ) : (
                      <UnreadBadge />
                    )}
                  </DetailRow>
                  <DetailRow label="Raqam">{selected.plate_number || '—'}</DetailRow>
                  <DetailRow label="Kamera">
                    <span className="inline-flex items-center gap-2">
                      {cameraName(selected)}
                      <span className="font-mono text-[11px] text-[var(--mg-text-muted)]">{selected.camera_code}</span>
                      <DirectionBadge direction={selected.direction} />
                    </span>
                  </DetailRow>
                  <DetailRow label="Kadr vaqti">
                    {selected.captured_at ? formatDateTime(selected.captured_at) : '—'}
                  </DetailRow>
                  <DetailRow label="Saqlangan">{formatDateTime(selected.created_at)}</DetailRow>
                  <DetailRow label="Manba">{selected.source || '—'}</DetailRow>
                  <DetailRow label="Sessiya">
                    <span className="font-mono text-[11px]">{selected.session_id || '—'}</span>
                  </DetailRow>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-[var(--mg-text-muted)]">O'qilgan matnlar</div>
                <RawReads reads={selected.raw_reads} />
              </div>

              {(selected.reason || selected.result_message) && (
                <div className="space-y-2">
                  {selected.reason && (
                    <div className="px-3.5 py-2.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)]">
                      <div className="text-[11px] font-medium text-[var(--mg-text-muted)] mb-0.5">Sabab</div>
                      <div className="text-[var(--mg-text-primary)]">{selected.reason}</div>
                    </div>
                  )}
                  {selected.result_message && (
                    <div className="px-3.5 py-2.5 rounded-xl bg-[var(--mg-surface-2)] border border-[var(--mg-border)]">
                      <div className="text-[11px] font-medium text-[var(--mg-text-muted)] mb-0.5">Backend javobi</div>
                      <div className="text-[var(--mg-text-primary)]">{selected.result_message}</div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="mg-modal-footer">
              <button onClick={() => setSelected(null)} className="mg-btn mg-btn-secondary w-full">
                Yopish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
