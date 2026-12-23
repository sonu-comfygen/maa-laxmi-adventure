export const inr = (paise: number): string =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(paise / 100);
/** 'YYYY-MM-DD' -> '5 Jan 2027'. Pure calendar date, no timezone shift. */
export const day = (iso: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }): string =>
  new Intl.DateTimeFormat('en-IN', { ...o, timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
export const dateTime = (d: Date | string): string => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(d));
/** Today in India as 'YYYY-MM-DD'. */
export const todayIST = (): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
export const duration = (days: number, nights: number): string => `${days}D / ${nights}N`;
