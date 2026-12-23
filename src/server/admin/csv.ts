/**
 * CSV for Excel and Google Sheets. A cell that starts with = + - @, a tab or a line break would be run as a formula,
 * so it gets a leading apostrophe. Every text cell is quoted.
 */
const cell = (v: string | number): string => {
  if (typeof v === 'number') return String(v);
  const safe = /^\s*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]|^[\t\r\n]/.test(v) ? `'${v}` : v;
  return `"${safe.replace(/"/g, '""')}"`;
};
/** Starts with a byte order mark so Excel reads Hindi names correctly. */
export const csv = (head: string[], rows: (string | number)[][]): string => `\uFEFF${[head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
