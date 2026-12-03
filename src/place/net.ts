// Room socket: ws(s)://<host>/room/<placeId>/<shard>. Shard starts at 1 and
// steps up on close code 4013 (room full), max 20. Reconnects with backoff.
// Never throws: while the server is down status() reports offline and the
// scene stays walkable.
import type { ClientMsg, Look, ServerMsg } from '../shared/protocol.ts';
import type { Net } from '../contract.ts';

const MOVE_INTERVAL_MS = 100;
const IDLE_INTERVAL_MS = 1000;
const RETRY_BASE_MS = 800;
const RETRY_MAX_MS = 8000;
const OUTBOX_MAX = 100;
const MAX_SHARD = 20;

interface Vec { x: number; z: number; yaw: number; speed: number }

function sameVec(a: Vec, b: Vec): boolean {
  return a.x === b.x && a.z === b.z && a.yaw === b.yaw && a.speed === b.speed;
}

export function connect(placeId: string, hello: { name: string; look: Look }): Net {
  const listeners = new Set<(m: ServerMsg) => void>();
  const outbox: ClientMsg[] = [];
  let ws: WebSocket | null = null;
  let st: 'connecting' | 'online' | 'offline' = 'connecting';
  let id: string | null = null;
  let dead = false;
  let shard = 1;
  let attempt = 0;
  let retryTimer = 0;
  let flushTimer = 0;
  let lastSent: Vec | null = null;
  let lastSentAt = 0;
  let pending: Vec | null = null;

  function emit(m: ServerMsg): void {
    for (const fn of [...listeners]) {
      try { fn(m); } catch { /* one bad listener must not break the others */ }
    }
  }

  function url(): string {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    // DEV-only QA override: the page's ?secs= rides to the room so rounds
    // finish fast in tests. The room honors it only with DEV=1.
    let q = '';
    try {
      const n = Math.floor(Number(new URLSearchParams(location.search).get('secs')));
      if (Number.isFinite(n) && n >= 5) q = `?secs=${Math.min(600, n)}`;
    } catch { /* location unavailable in some embeds: plain room URL */ }
    return `${proto}://${location.host}/room/${placeId}/${shard}${q}`;
  }

  function scheduleRetry(): void {
    if (dead || retryTimer !== 0) return;
    const delay = Math.min(RETRY_BASE_MS * 2 ** attempt, RETRY_MAX_MS);
    attempt += 1;
    retryTimer = window.setTimeout(() => { retryTimer = 0; openSocket(); }, delay);
  }

  function sendNow(m: ClientMsg): boolean {
    if (ws && ws.readyState === WebSocket.OPEN) {
      try { ws.send(JSON.stringify(m)); return true; }
      catch { return false; }
    }
    return false;
  }

  function flushOutbox(): void {
    while (outbox.length > 0) {
      const m = outbox[0];
      if (!sendNow(m)) break;
      outbox.shift();
    }
  }

  function openSocket(): void {
    if (dead) return;
    let sock: WebSocket;
    try { sock = new WebSocket(url()); }
    catch { scheduleRetry(); return; }
    ws = sock;
    sock.onopen = () => {
      if (sock !== ws || dead) return;
      attempt = 0;
      st = 'online';
      sendNow({ t: 'hello', name: hello.name, look: hello.look });
      flushOutbox();
      if (pending) {
        if (sendNow({ t: 'state', ...pending })) {
          lastSent = { ...pending }; lastSentAt = Date.now(); pending = null;
        }
      }
    };
    sock.onmessage = (ev) => {
      if (sock !== ws || dead) return;
      let msg: ServerMsg;
      try {
        const raw: unknown = JSON.parse(String(ev.data));
        if (typeof raw !== 'object' || raw === null) return;
        if (typeof (raw as { t?: unknown }).t !== 'string') return;
        msg = raw as ServerMsg;
      } catch { return; }
      if (msg.t === 'welcome') { id = msg.id; lastSent = null; lastSentAt = 0; } // a new session knows nothing: resend where we are
      emit(msg);
    };
    const onDown = (ev: CloseEvent) => {
      if (sock !== ws) return;
      ws = null;
      if (dead) return;
      st = 'offline';
      try {
        if (ev && ev.code === 4013 && shard < MAX_SHARD) { shard += 1; attempt = 0; }
      } catch { /* keep the current shard */ }
      scheduleRetry();
    };
    sock.onclose = onDown as (ev: CloseEvent) => void;
    sock.onerror = () => {
      try { sock.close(); } catch { /* onclose handles the retry */ }
    };
  }

  function send(m: ClientMsg): void {
    if (dead) return;
    try {
      if (sendNow(m)) return;
      if (m.t === 'state') {
        for (let i = outbox.length - 1; i >= 0; i--) {
          if (outbox[i].t === 'state') outbox.splice(i, 1);
        }
      }
      outbox.push(m);
      if (outbox.length > OUTBOX_MAX) outbox.splice(0, outbox.length - OUTBOX_MAX);
    } catch { /* never throw */ }
  }

  function sendState(s: Vec): void {
    if (dead) return;
    try {
      if (lastSent && sameVec(s, lastSent)) {
        pending = null;
        if (flushTimer !== 0) { window.clearTimeout(flushTimer); flushTimer = 0; }
        return;
      }
      const moving = s.speed !== 0 || (lastSent !== null && lastSent.speed !== 0);
      const interval = moving ? MOVE_INTERVAL_MS : IDLE_INTERVAL_MS;
      const now = Date.now();
      if (now - lastSentAt >= interval) {
        if (sendNow({ t: 'state', ...s })) {
          lastSent = { ...s }; lastSentAt = now; pending = null; return;
        }
        pending = { ...s };
        return;
      }
      pending = { ...s };
      if (flushTimer === 0) {
        const wait = Math.max(0, interval - (now - lastSentAt));
        flushTimer = window.setTimeout(() => {
          flushTimer = 0;
          if (dead || !pending) return;
          if (lastSent && sameVec(pending, lastSent)) { pending = null; return; }
          if (sendNow({ t: 'state', ...pending })) {
            lastSent = { ...pending }; lastSentAt = Date.now(); pending = null;
          }
        }, wait);
      }
    } catch { /* never throw */ }
  }

  function on(fn: (m: ServerMsg) => void): () => void {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }

  function close(): void {
    dead = true;
    if (retryTimer !== 0) { window.clearTimeout(retryTimer); retryTimer = 0; }
    if (flushTimer !== 0) { window.clearTimeout(flushTimer); flushTimer = 0; }
    const sock = ws;
    ws = null;
    if (sock) {
      sock.onopen = sock.onmessage = sock.onclose = sock.onerror = null;
      try { sock.close(); } catch { /* already down */ }
    }
    listeners.clear();
    outbox.length = 0;
    pending = null;
    st = 'offline';
  }

  openSocket();

  return {
    get id() { return id; },
    send,
    sendState,
    on,
    status: () => st,
    close,
  };
}
