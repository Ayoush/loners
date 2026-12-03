export interface Env {
  ROOM: DurableObjectNamespace;
  PRESENCE: DurableObjectNamespace;
  DB: D1Database;
  ASSETS: Fetcher;
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
  DEV?: string;
}

export function isDev(env: Env): boolean {
  return env.DEV === '1';
}
