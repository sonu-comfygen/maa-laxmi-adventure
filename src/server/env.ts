/** Server-only configuration. Never import from a client component. */
const read = (k: string): string => process.env[k] ?? '';
const prod = () => process.env.NODE_ENV === 'production' || import.meta.env?.PROD === true;

/** Used when SESSION_SECRET is not set: created once and kept in the database, see db.ts. */
let stored = '';
export const setStoredSecret = (s: string): void => { stored = s; };

export const env = {
  get isProd() { return prod(); },
  get siteUrl() { return (read('SITE_URL') || (read('VERCEL_PROJECT_PRODUCTION_URL') && `https://${read('VERCEL_PROJECT_PRODUCTION_URL')}`) || 'http://localhost:4324').replace(/\/$/, ''); },
  get mongoUri() { return read('MONGODB_URI'); },
  /** Without a database the public site runs from scripts/data and enquiries go to WhatsApp. */
  get hasDb() { return Boolean(read('MONGODB_URI')); },
  get sessionSecret() {
    const s = read('SESSION_SECRET') || stored;
    if (s.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters');
    return s;
  },
  smtp: {
    get host() { return read('SMTP_HOST'); },
    get port() { return Number(read('SMTP_PORT') || 587); },
    get user() { return read('SMTP_USER'); },
    get pass() { return read('SMTP_PASS'); },
    get from() { return read('MAIL_FROM'); },
  },
  get notifyEmail() { return read('NOTIFY_EMAIL'); },
  get uploadDir() { return read('UPLOAD_DIR') || './uploads'; },
  /** Vercel has no disk that lasts, so uploads go into MongoDB there. */
  get filesInDb() { return Boolean(read('VERCEL')) || read('UPLOAD_STORE') === 'database'; },
  get trustProxy() { return read('TRUST_PROXY') === '1'; },
};
