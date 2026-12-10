// Always 24-hour, whatever the browser's language is.
type TimeValue = string | number | Date;

const pad = (n: number) => String(n).padStart(2, '0');

/** 17:39 */
export const formatHM = (value: TimeValue) => {
  const d = new Date(value);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** 17:39:14 */
export const formatTime = (value: TimeValue) => `${formatHM(value)}:${pad(new Date(value).getSeconds())}`;

/** 04.12 17:39:14 */
export const formatShortDateTime = (value: TimeValue) => {
  const d = new Date(value);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${formatTime(d)}`;
};

/** 04.12.2026 17:39:14 */
export const formatDateTime = (value: TimeValue) => {
  const d = new Date(value);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${formatTime(d)}`;
};
