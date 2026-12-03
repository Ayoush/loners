// Rules tests for the playground games. Seeded rng everywhere; no clock, no IO.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../noise.ts';
import { createGame, joinGame, leaveGame, step, stepBots, view } from './game.ts';
import { BOT_TURN, botIdentity } from './bots.ts';
import type { GameState } from './game.ts';
import { ROOM_MAX, ARENA_R, RUN } from './protocol.ts';
import type { GameKind, PlayerState } from './protocol.ts';

const LOOK = { shape: 'pebble', body: '#e8a13c', band: '#1f6f78', topper: 'leaf' } as const;

function human(id: string, x = 0, z = 0): PlayerState {
  return { id, name: id, look: { ...LOOK }, x, z, yaw: 0, speed: 0 };
}

type G = GameState;

function botsOf(g: G, players: Map<string, PlayerState>): PlayerState[] {
  for (const id of view(g).players) {
    if (!players.has(id)) {
      players.set(id, { id, name: id, look: { ...LOOK }, x: 0, z: 0, yaw: 0, speed: 0, bot: true });
    }
  }
  for (const id of [...players.keys()]) {
    if (id.startsWith('bot-') && !view(g).players.includes(id)) players.delete(id);
  }
  return [...players.values()].filter((p) => p.bot === true);
}

function tick(g: G, players: Map<string, PlayerState>, dt: number, rng: () => number) {
  const r = step(g, dt, players, rng);
  stepBots(g, dt, botsOf(g, players), players, rng);
  return r;
}

// The engine reads positions from its cache, refreshed on every step: sync
// teleported test players (dt 0 moves nothing) before acting on them.
function sync(g: G, players: Map<string, PlayerState>, rng: () => number): void {
  step(g, 0, players, rng);
}

function park(players: Map<string, PlayerState>, id: string, x: number, z: number): void {
  const p = players.get(id);
  if (p) { p.x = x; p.z = z; }
}

function applyMoves(g: G, players: Map<string, PlayerState>, moves: { id: string; x: number; z: number }[]): void {
  for (const m of moves) park(players, m.id, m.x, m.z);
}

function startPlay(kind: GameKind, ids: string[], rng: () => number) {
  const g = createGame(kind);
  const players = new Map<string, PlayerState>();
  for (const id of ids) {
    joinGame(g, id);
    players.set(id, human(id, 5, 5));
  }
  const r = tick(g, players, 0.1, rng); // idle -> countdown
  assert.equal(view(g).phase, 'countdown');
  applyMoves(g, players, r.moves);
  for (let i = 0; i < 60 && view(g).phase === 'countdown'; i++) tick(g, players, 0.1, rng);
  assert.equal(view(g).phase, 'play');
  botsOf(g, players);
  return { g, players };
}

function finishPhase(g: G, players: Map<string, PlayerState>, rng: () => number): void {
  g.left = 0.05; // white-box fast-forward past the current timer
  for (let i = 0; i < 10 && (view(g).phase === 'play' || view(g).phase === 'break'); i++) {
    tick(g, players, 0.1, rng);
  }
}

function toPlay(g: G, players: Map<string, PlayerState>, rng: () => number): void {
  for (let i = 0; i < 300 && view(g).phase !== 'play'; i++) {
    tick(g, players, 0.1, rng);
  }
}

function toCountdown(g: G, players: Map<string, PlayerState>, rng: () => number): void {
  for (let i = 0; i < 300 && view(g).phase === 'over'; i++) tick(g, players, 0.1, rng);
}

function assertFiniteView(g: G): void {
  const v = view(g);
  const stack: unknown[] = [v];
  while (stack.length > 0) {
    const o = stack.pop();
    if (typeof o === 'number') assert.ok(Number.isFinite(o), `NaN in game view: ${JSON.stringify(v).slice(0, 200)}`);
    else if (Array.isArray(o)) stack.push(...o);
    else if (o !== null && typeof o === 'object') stack.push(...Object.values(o));
  }
}

test('idle starts a countdown on join; bots walk in one at a time from the edge', () => {
  const rng = mulberry32(1);
  const g = createGame('pakdam');
  assert.equal(view(g).phase, 'idle');
  const players = new Map<string, PlayerState>();
  joinGame(g, 'h1');
  players.set('h1', human('h1'));
  const r = tick(g, players, 0.1, rng);
  assert.equal(view(g).phase, 'countdown');
  assert.deepEqual([...view(g).players], ['h1'], 'humans first, bots walk in after');
  assert.equal(r.moves.length, 1);
  const seen = new Set<string>();
  let count = 1;
  for (let i = 0; i < 60 && view(g).phase === 'countdown'; i++) {
    const rr = tick(g, players, 0.1, rng);
    const walking = view(g).phase === 'countdown'; // round-start scatter is not a walk-in
    for (const m of rr.moves) {
      assert.ok(Math.hypot(m.x, m.z) <= ARENA_R, 'spawn inside arena');
      if (walking && m.id.startsWith('bot-') && !seen.has(m.id)) {
        seen.add(m.id);
        assert.ok(Math.hypot(m.x, m.z) > ARENA_R - 4, 'bots walk in from the arena edge');
      }
    }
    const n = view(g).players.length;
    assert.ok(n >= count, 'nobody vanishes mid-countdown');
    assert.ok(n <= count + 1, 'one walk-in at a time');
    count = n;
  }
  assert.equal(view(g).phase, 'play');
  assert.deepEqual([...view(g).players].sort(), ['bot-1', 'bot-2', 'bot-3', 'h1'].sort());
});


test('pakdam: tag transfers the den; no tag-back for 1.5 s; scoring; winner', () => {
  const rng = mulberry32(3);
  const { g, players } = startPlay('pakdam', ['h1', 'h2', 'h3', 'h4'], rng);
  assert.ok(!view(g).players.some((id) => id.startsWith('bot-')), 'full house: no bots');
  const den = view(g).it[0] as string;
  const other = ['h1', 'h2', 'h3', 'h4'].find((h) => h !== den) as string;
  const rest = ['h1', 'h2', 'h3', 'h4'].filter((h) => h !== den && h !== other);
  rest.forEach((h, i) => park(players, h, 14, -14 + i * 3));
  const dp = players.get(den) as PlayerState;
  park(players, other, dp.x, dp.z);
  const before = tick(g, players, 0.1, rng);
  assert.ok(before.events.some((e) => e.e === 'tag'), 'tag event');
  assert.equal(view(g).it[0], other);
  park(players, den, (players.get(other) as PlayerState).x, (players.get(other) as PlayerState).z);
  tick(g, players, 0.1, rng);
  assert.equal(view(g).it[0], other, 'no instant tag-back');
  for (let i = 0; i < 4; i++) tick(g, players, 0.5, rng); // immunity expires
  tick(g, players, 0.1, rng);
  assert.equal(view(g).it[0], den, 'tag-back works after immunity');
  park(players, 'h1', 14, 14); park(players, 'h2', -14, 14);
  park(players, 'h3', 14, -14); park(players, 'h4', -14, -14);
  const s0 = { ...view(g).score };
  for (let i = 0; i < 31; i++) tick(g, players, 0.1, rng);
  const s1 = view(g).score;
  for (const h of ['h1', 'h2', 'h3', 'h4']) {
    if (h === view(g).it[0]) assert.equal(s1[h], s0[h], 'the den scores nothing');
    else assert.ok((s1[h] ?? 0) >= (s0[h] ?? 0) + 2, `${h} accrues whole seconds`);
  }
  finishPhase(g, players, rng);
  assert.equal(view(g).phase, 'over');
  const top = Math.max(...['h1', 'h2', 'h3', 'h4'].map((h) => view(g).score[h] ?? 0));
  assert.deepEqual([...view(g).winners].sort(), ['h1', 'h2', 'h3', 'h4'].filter((h) => (view(g).score[h] ?? 0) === top).sort());
});

test('pakdam: den leaving picks another; late joiner runs at once', () => {
  const rng = mulberry32(4);
  const { g, players } = startPlay('pakdam', ['h1', 'h2'], rng);
  const den = view(g).it[0] as string;
  leaveGame(g, den);
  players.delete(den);
  tick(g, players, 0.1, rng);
  assert.ok(view(g).it[0] && view(g).it[0] !== den, 'a new den is picked');
  joinGame(g, 'late');
  players.set('late', human('late'));
  const r2 = tick(g, players, 0.1, rng);
  assert.ok(view(g).players.includes('late'), 'late joiner plays at once in pakdam');
  assert.ok(r2.moves.some((m) => m.id === 'late'), 'late joiner gets a spawn');
});

test('vish: freeze, rescue with immunity, den wins when all frozen', () => {
  const rng = mulberry32(5);
  const { g, players } = startPlay('vish', ['h1', 'h2', 'h3', 'h4'], rng);
  assert.equal(view(g).it.length, 1);
  const den = view(g).it[0] as string;
  const runners = ['h1', 'h2', 'h3', 'h4'].filter((h) => h !== den);
  const [victim, rescuer, spare] = runners as [string, string, string];
  // Everyone stands apart; the den walks to its targets, never the reverse.
  park(players, den, 0, 0);
  park(players, victim, 10, 0);
  park(players, rescuer, -10, 0);
  park(players, spare, 0, 10);
  sync(g, players, rng);
  park(players, den, 10, 0);
  let r = tick(g, players, 0.1, rng);
  assert.ok(r.events.some((e) => e.e === 'freeze'), 'freeze event');
  assert.ok(view(g).frozen.includes(victim));
  park(players, den, 0, 10);
  tick(g, players, 0.1, rng);
  assert.ok(view(g).frozen.includes(spare));
  park(players, rescuer, 10, 0);
  const s0 = view(g).score[rescuer] ?? 0;
  r = tick(g, players, 0.1, rng);
  assert.ok(r.events.some((e) => e.e === 'free'), 'free event');
  assert.ok(!view(g).frozen.includes(victim), 'victim runs again');
  assert.equal(view(g).score[rescuer], s0 + 5, 'rescue scores +5');
  park(players, rescuer, -10, 5); // rescuer leaves before the den comes back
  park(players, den, 10, 0);
  tick(g, players, 0.1, rng);
  assert.ok(!view(g).frozen.includes(victim), '2 s freed immunity holds');
  // Let immunity lapse, then freeze everyone: the den wins early.
  park(players, den, -14, -14);
  for (let i = 0; i < 22; i++) tick(g, players, 0.1, rng);
  for (let i = 0; i < 20 && view(g).phase === 'play'; i++) {
    const d = players.get(view(g).it[0] as string) as PlayerState;
    const free = ['h1', 'h2', 'h3', 'h4'].filter((h) => h !== view(g).it[0] && !view(g).frozen.includes(h));
    if (free.length === 0) break;
    const fp = players.get(free[0] as string) as PlayerState;
    d.x = fp.x; d.z = fp.z;
    tick(g, players, 0.1, rng);
  }
  assert.equal(view(g).phase, 'over', 'den ends it early when all frozen');
  assert.ok((view(g).score[den] ?? 0) >= 10, 'den scores +10');
  assert.deepEqual(view(g).winners, [den]);
});

test('vish: two dens at 8+; den rotates; humans get turns', () => {
  const rng = mulberry32(6);
  const ids = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'h8'];
  const { g, players } = startPlay('vish', ids, rng);
  assert.equal(view(g).it.length, 2, 'two dens with 8 players');
  finishPhase(g, players, rng);
  assert.equal(view(g).phase, 'over');
  assert.ok(view(g).winners.length > 0);
  const densSeen = new Set<string>(view(g).it);
  let prev = [...view(g).it].sort().join(',');
  for (let round = 0; round < 3; round++) {
    toPlay(g, players, rng);
    assert.equal(view(g).phase, 'play', 'next round starts while humans remain');
    const cur = [...view(g).it].sort().join(',');
    assert.notEqual(cur, prev, 'den never repeats twice in a row');
    prev = cur;
    for (const d of view(g).it) densSeen.add(d);
    finishPhase(g, players, rng);
  }
  assert.ok([...densSeen].some((d) => d.startsWith('h')), 'a human gets den turns too');
});

test('vish: leaver den is replaced; late joiners wait for next round', () => {
  const rng = mulberry32(7);
  const { g, players } = startPlay('vish', ['h1', 'h2'], rng);
  const den = view(g).it[0] as string;
  leaveGame(g, den);
  players.delete(den);
  tick(g, players, 0.1, rng);
  assert.equal(view(g).it.length, 1, 'a new den steps up');
  joinGame(g, 'late');
  players.set('late', human('late'));
  tick(g, players, 0.1, rng);
  assert.ok(!view(g).players.includes('late'), 'vish late joiner waits');
  finishPhase(g, players, rng);
  toPlay(g, players, rng);
  assert.ok(view(g).players.includes('late'), 'late joiner enters next round');
});






test('bots never play alone; over idles when the last human leaves', () => {
  const rng = mulberry32(15);
  const { g, players } = startPlay('pakdam', ['h1'], rng);
  assert.ok(view(g).players.some((id) => id.startsWith('bot-')), 'bots filled');
  leaveGame(g, 'h1');
  players.delete('h1');
  tick(g, players, 0.1, rng);
  assert.equal(view(g).phase, 'idle', 'bots never play alone');
  assert.equal(view(g).players.length, 0);
  joinGame(g, 'back');
  players.set('back', human('back'));
  tick(g, players, 0.1, rng);
  assert.equal(view(g).phase, 'countdown');
});

test('over returns to countdown while humans remain', () => {
  const rng = mulberry32(16);
  const { g, players } = startPlay('pakdam', ['h1', 'h2'], rng);
  finishPhase(g, players, rng);
  assert.equal(view(g).phase, 'over');
  toCountdown(g, players, rng);
  assert.equal(view(g).phase, 'countdown', 'next round starts automatically');
});

test('bots are capped, human-like and stay in the arena', () => {
  const rng = mulberry32(17);
  const g = createGame('pakdam');
  const players = new Map<string, PlayerState>();
  for (let i = 0; i < 6; i++) {
    joinGame(g, `h${i}`);
    players.set(`h${i}`, human(`h${i}`, i, i));
  }
  tick(g, players, 0.1, rng);
  assert.ok(!view(g).players.some((id) => id.startsWith('bot-')), 'no bots when humans exceed the fill');
  for (let i = 0; i < 100; i++) {
    tick(g, players, 0.1, rng);
    for (const p of players.values()) {
      assert.ok(Math.hypot(p.x, p.z) <= ARENA_R + 0.01, 'everyone stays in the arena');
      assert.ok(p.speed <= RUN * 0.95 + 0.05, 'bots never exceed their cap');
    }
    assertFiniteView(g);
  }
});

test('bots leave one at a time when humans take their seats', () => {
  const rng = mulberry32(21);
  const { g, players } = startPlay('pakdam', ['h1', 'h2'], rng);
  assert.equal(view(g).players.length, 4, '2 humans + 2 bots');
  joinGame(g, 'h3'); players.set('h3', human('h3', 5, 5));
  joinGame(g, 'h4'); players.set('h4', human('h4', 6, 6));
  tick(g, players, 0.1, rng); // pakdam late joiners run at once
  assert.ok(view(g).players.includes('h3') && view(g).players.includes('h4'));
  assert.equal(view(g).players.length, 5, 'over the fill of 4: the first bot yields at once');
  let bots = view(g).players.filter((id) => id.startsWith('bot-')).length;
  assert.equal(bots, 1, 'one bot left, not both at once');
  for (let i = 0; i < 5; i++) tick(g, players, 0.1, rng);
  bots = view(g).players.filter((id) => id.startsWith('bot-')).length;
  assert.equal(bots, 1, 'the second bot waits its turn');
  let waited = 0;
  while (view(g).players.some((id) => id.startsWith('bot-')) && waited++ < 30) {
    tick(g, players, 0.1, rng);
  }
  assert.ok(waited >= 1, `the last bot waits out the 0.6 s gap (took ${waited} ticks)`);
  for (const h of ['h1', 'h2', 'h3', 'h4']) assert.ok(view(g).players.includes(h), 'humans never drop');
});

test('personalities are seeded in range; identities are playful, stable and unique', () => {
  const rng = mulberry32(22);
  const g = createGame('pakdam');
  const players = new Map<string, PlayerState>();
  joinGame(g, 'h1');
  players.set('h1', human('h1'));
  for (let i = 0; i < 60 && view(g).phase !== 'play'; i++) tick(g, players, 0.1, rng);
  for (const id of view(g).players) {
    if (!id.startsWith('bot-')) continue;
    const p = g.persona[id];
    assert.ok(p, 'every bot has a persona');
    assert.ok(p.maxSpeed >= RUN * 0.75 - 1e-9 && p.maxSpeed <= RUN * 0.95 + 1e-9, `speed cap in range (got ${p.maxSpeed})`);
    assert.equal(p.reactMin, 0.18);
    assert.equal(p.reactMax, 0.45);
    for (const k of ['bold', 'stamina', 'attention'] as const) {
      assert.ok(p[k] >= 0 && p[k] <= 1, `${k} is a 0..1 dial`);
    }
  }
  const usedN = new Set<string>();
  const usedL = new Set<string>();
  const names: string[] = [];
  for (let i = 1; i <= 10; i++) {
    const a = botIdentity(`bot-${i}`, usedN, usedL);
    const b = botIdentity(`bot-${i}`, new Set<string>(), new Set<string>());
    const c = botIdentity(`bot-${i}`, new Set<string>(), new Set<string>());
    assert.deepEqual([b.name, b.look], [c.name, c.look], 'stable per id');
    assert.ok(/^[A-Za-z]+( \d+)?$/.test(a.name), `playful nickname, not a full name (got ${a.name})`);
    assert.ok(!usedN.has(a.name), 'no repeats in a room');
    usedN.add(a.name);
    usedL.add(`${a.look.shape}|${a.look.body}|${a.look.band}|${a.look.topper}`);
    names.push(a.name);
  }
  assert.equal(new Set(names).size, names.length);
});

test('NaN anywhere cannot poison the simulation', () => {
  const rng = mulberry32(18);
  for (const kind of ['pakdam', 'vish'] as GameKind[]) {
    const g = createGame(kind);
    const players = new Map<string, PlayerState>();
    joinGame(g, 'h1');
    players.set('h1', human('h1', Number.NaN, Number.NaN));
    for (let i = 0; i < 30; i++) {
      step(g, Number.NaN, players, rng);
      stepBots(g, -1, botsOf(g, players), players, rng);
      (players.get('h1') as PlayerState).x = i % 3 === 0 ? Number.NaN : i;
      (players.get('h1') as PlayerState).z = Number.POSITIVE_INFINITY;
      assertFiniteView(g);
    }
  }
});

test('fuzz: 10 000 random steps per kind, no exceptions, no NaN, arena holds', () => {
  for (const kind of ['pakdam', 'vish'] as GameKind[]) {
    const rng = mulberry32(100 + kind.length);
    const g = createGame(kind);
    const players = new Map<string, PlayerState>();
    const humans = ['h1', 'h2', 'h3'];
    const clampP = (p: PlayerState): void => {
      const r = Math.hypot(p.x, p.z);
      if (r > ARENA_R - 0.3) { p.x *= (ARENA_R - 0.3) / r; p.z *= (ARENA_R - 0.3) / r; }
    };
    for (const h of humans) {
      joinGame(g, h);
      const p = human(h, (rng() - 0.5) * 20, (rng() - 0.5) * 20);
      clampP(p);
      players.set(h, p);
    }
    let extra = 0;
    for (let i = 0; i < 10000; i++) {
      const op = rng();
      const h = humans[Math.floor(rng() * humans.length) as number] as string;
      const p = players.get(h);
      if (op < 0.55 && p) {
        p.x += (rng() - 0.5) * 12;
        p.z += (rng() - 0.5) * 12;
        const r = Math.hypot(p.x, p.z); // the room clamps: mirror it here
        if (r > ARENA_R - 0.3) { p.x *= (ARENA_R - 0.3) / r; p.z *= (ARENA_R - 0.3) / r; }
      } else if (op < 0.6 && players.size < ROOM_MAX) {
        extra += 1;
        const ex = (rng() - 0.5) * 30, ez = (rng() - 0.5) * 30;
        const er = Math.hypot(ex, ez); // the room clamps: mirror it here
        const c = er > ARENA_R - 0.3 ? (ARENA_R - 0.3) / er : 1;
        joinGame(g, `x${extra}`);
        players.set(`x${extra}`, human(`x${extra}`, ex * c, ez * c));
      } else if (op < 0.65) {
        leaveGame(g, h);
        players.delete(h);
        if (![...players.values()].some((q) => q.bot !== true)) {
          joinGame(g, h);
          players.set(h, human(h, 0, 0));
        }
      } else if (op < 0.8) {
        const dt = [0.05, 0.1, 0.2, 0, -1, Number.NaN][Math.floor(rng() * 6) as number] as number;
        step(g, dt, players, rng);
        stepBots(g, 0.1, botsOf(g, players), players, rng);
      } else {
        step(g, 0.1, players, rng);
        stepBots(g, 0.1, botsOf(g, players), players, rng);
      }
      if (i % 50 === 0) {
        assertFiniteView(g);
        for (const [, pl] of players) {
          assert.ok(Number.isFinite(pl.x) && Number.isFinite(pl.z), 'finite positions');
          assert.ok(Math.hypot(pl.x, pl.z) <= ARENA_R + 0.01, 'inside the arena');
        }
        const v = view(g);
        if (v.phase === 'play') {
          const members = new Set<string>([...g.humans, ...g.bots]);
          for (const id of v.players) assert.ok(members.has(id), 'players are members');
        }
      }
    }
  }
});

test('bots obey speed and turn limits, stay in the arena: 10 000 steps per kind', () => {
  for (const kind of ['pakdam', 'vish'] as GameKind[]) {
    const rng = mulberry32(200 + kind.length);
    const g = createGame(kind);
    const players = new Map<string, PlayerState>();
    joinGame(g, 'h1');
    const hp = human('h1', 3, 3);
    players.set('h1', hp);
    let htx = 3, htz = 3;
    for (let i = 0; i < 10000; i++) {
      if (i % 20 === 0) { htx = (rng() - 0.5) * 24; htz = (rng() - 0.5) * 24; }
      shove(hp, htx, htz, 0.1, RUN);
      const r = step(g, 0.1, players, rng);
      for (const m of r.moves) {
        const p = players.get(m.id);
        if (p) { p.x = m.x; p.z = m.z; }
      }
      const bs = botsOf(g, players);
      const before = new Map(bs.map((b) => [b.id, b.yaw]));
      stepBots(g, 0.1, bs, players, rng);
      for (const b of bs) {
        if (!b.id.startsWith('bot-')) continue;
        const cap = g.persona[b.id]?.maxSpeed ?? RUN;
        assert.ok(b.speed <= cap + 0.05, `${kind} bot speed cap (got ${b.speed})`);
        const yaw0 = before.get(b.id) ?? b.yaw;
        let dy = Math.abs(b.yaw - yaw0) % (Math.PI * 2);
        if (dy > Math.PI) dy = Math.PI * 2 - dy;
        assert.ok(dy / 0.1 <= BOT_TURN + 0.3, `${kind} bot turn cap (got ${dy / 0.1})`);
        assert.ok(Math.hypot(b.x, b.z) <= ARENA_R + 0.01, `${kind} bot stays in the arena`);
      }
    }
  }
});

// A simple scripted human plays full rounds against the bots: decent pace,
// no instant reactions, weaves instead of running perfect lines.
const HCAP = RUN * 0.85;
let humanEnergy = 1;

// Same stamina rule as the bots: ~4 s of sprint, then slow until recovered.
function humanCap(dt: number, sprint: boolean): number {
  if (sprint) humanEnergy -= dt / 4;
  else humanEnergy = Math.min(1, humanEnergy + dt / 10);
  if (humanEnergy < 0) humanEnergy = 0;
  return humanEnergy < 0.3 ? HCAP * 0.55 : HCAP;
}

// Flee with a weave: simple travellers do not run perfect lines.
function fleeFrom(p: PlayerState, dx: number, dz: number, dt: number): void {
  const al = Math.hypot(dx, dz) || 1;
  const wob = Math.sin(p.x * 1.7 + p.z * 2.3) * 2.5;
  let tx = p.x + (dx / al) * 8 + (-dz / al) * wob;
  let tz = p.z + (dz / al) * 8 + (dx / al) * wob;
  const r = Math.hypot(tx, tz);
  if (r > ARENA_R - 2) { tx *= (ARENA_R - 2) / r; tz *= (ARENA_R - 2) / r; }
  shove(p, tx, tz, dt, humanCap(dt, true));
}

function shove(p: PlayerState, tx: number, tz: number, dt: number, cap: number): void {
  const dx = tx - p.x, dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return;
  const s = Math.min(d, cap * dt);
  p.x += (dx / d) * s; p.z += (dz / d) * s;
  const r = Math.hypot(p.x, p.z);
  const max = ARENA_R - 0.3;
  if (r > max) { p.x *= max / r; p.z *= max / r; }
  p.yaw = Math.atan2(dx, dz);
}

function nearestFreely(players: Map<string, PlayerState>, x: number, z: number, ids: string[]): string | null {
  let best: string | null = null;
  let bestD = Infinity;
  for (const id of ids) {
    const q = players.get(id);
    if (!q) continue;
    const d = Math.hypot(q.x - x, q.z - z);
    if (d < bestD) { bestD = d; best = id; }
  }
  return best;
}

function scriptedHuman(g: GameState, players: Map<string, PlayerState>, h: string, dt: number): void {
  const p = players.get(h);
  if (!p) return;
  const v = view(g);
  if (v.phase === 'countdown') { shove(p, 0, 0, dt, humanCap(dt, false)); return; }
  if (v.phase !== 'play') { humanCap(dt, false); return; }
  if (v.kind === 'pakdam') {
    const den = v.it[0];
    if (!den) return;
    if (den === h) {
      const t = nearestFreely(players, p.x, p.z, v.players.filter((id) => id !== h));
      if (t) { const q = players.get(t) as PlayerState; shove(p, q.x, q.z, dt, humanCap(dt, true)); }
    } else {
      const d = players.get(den);
      if (!d) return;
      fleeFrom(p, p.x - d.x, p.z - d.z, dt);
    }
    return;
  }
  if (v.kind === 'vish') {
    if (v.it.includes(h)) {
      const t = nearestFreely(players, p.x, p.z, v.players.filter((id) => id !== h && !v.it.includes(id) && !v.frozen.includes(id)));
      if (t) { const q = players.get(t) as PlayerState; shove(p, q.x, q.z, dt, humanCap(dt, true)); }
      return;
    }
    if (v.frozen.includes(h)) { humanCap(dt, false); return; }
    let nd = Infinity;
    for (const d of v.it) {
      const q = players.get(d);
      if (q) nd = Math.min(nd, Math.hypot(q.x - p.x, q.z - p.z));
    }
    let mate: string | null = null;
    let md = Infinity;
    for (const f of v.frozen) {
      const q = players.get(f);
      if (!q) continue;
      let dd = Infinity;
      for (const d of v.it) {
        const dq = players.get(d);
        if (dq) dd = Math.min(dd, Math.hypot(q.x - dq.x, q.z - dq.z));
      }
      if (dd < 4.5) continue; // too risky for a scripted traveller
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < md) { md = d; mate = f; }
    }
    if (mate && (nd > 4 || md < 4)) {
      const q = players.get(mate) as PlayerState;
      shove(p, q.x, q.z, dt, humanCap(dt, true));
      return;
    }
    if (nd < 12) {
      const d = players.get(nearestFreely(players, p.x, p.z, v.it) as string) as PlayerState;
      fleeFrom(p, p.x - d.x, p.z - d.z, dt);
    }
    return;
  }
}

function scriptedRound(kind: GameKind, seed: number): boolean {
  humanEnergy = 1;
  const rng = mulberry32(seed);
  const g = createGame(kind);
  const players = new Map<string, PlayerState>();
  joinGame(g, 'h');
  players.set('h', human('h', 4, 4));
  let guard = 0;
  while (view(g).phase !== 'play' && guard++ < 500) {
    scriptedHuman(g, players, 'h', 0.1);
    const r = step(g, 0.1, players, rng);
    for (const m of r.moves) {
      const q = players.get(m.id);
      if (q) { q.x = m.x; q.z = m.z; }
    }
    stepBots(g, 0.1, botsOf(g, players), players, rng);
  }
  guard = 0;
  while (view(g).phase !== 'over' && guard++ < 3000) {
    scriptedHuman(g, players, 'h', 0.1);
    const r = step(g, 0.1, players, rng);
    for (const m of r.moves) {
      const q = players.get(m.id);
      if (q) { q.x = m.x; q.z = m.z; }
    }
    stepBots(g, 0.1, botsOf(g, players), players, rng);
  }
  if (view(g).phase !== 'over') return false;
  return view(g).winners.includes('h');
}

for (const kind of ['pakdam', 'vish'] as GameKind[]) {
  test(`a scripted human wins 30-70% of ${kind} rounds against bots`, () => {
    const ROUNDS = Number(process.env.BOT_ROUNDS ?? 200);
    let wins = 0;
    for (let i = 0; i < ROUNDS; i++) {
      if (scriptedRound(kind, 1000 + i * 37 + kind.length)) wins++;
    }
    const pct = Math.round((wins / ROUNDS) * 100);
    assert.ok(wins >= ROUNDS * 0.3 && wins <= ROUNDS * 0.7, `${kind}: human won ${wins}/${ROUNDS} (${pct}%), want 30-70%`);
  });
}
