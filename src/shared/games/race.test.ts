// Rules tests for the race engine (ludo, feixingqi, snakes). Seeded rng everywhere.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sim } from './testkit.ts';
import { engine, LADDERS, SNAKES, type RaceState } from './race.ts';
import type { GameDef } from './types.ts';

function def(track: string, secs = 600, tokens?: number): GameDef {
  const opts: Record<string, number | string | boolean> = { track };
  if (tokens !== undefined) opts.tokens = tokens;
  return {
    id: track, engine: 'race', name: track, blurb: 'race', how: ['a', 'b', 'c'],
    opts,
    seats: [2, 4], fill: 4, secs,
  };
}
// Rig the next die to d (1..6) by replacing the sim rng.
function rigDie(o: { ctx: { rng: () => number } }, d: number): void {
  o.ctx.rng = () => (d - 1 + 0.5) / 6;
}
function finiteWalk(v: unknown): void {
  if (typeof v === 'number') assert.ok(Number.isFinite(v), `NaN/Inf in state`);
  else if (Array.isArray(v)) v.forEach(finiteWalk);
  else if (v && typeof v === 'object') Object.values(v).forEach(finiteWalk);
}

test('ludo: only a 6 leaves the yard', () => {
  const o = sim(engine, def('ludo'), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  s.die = 3;
  o.act('h', { a: 'move', n: 0 });
  assert.equal(s.tokens[0]?.[0], -1);
  s.die = 6;
  o.act('h', { a: 'move', n: 0 });
  assert.equal(s.tokens[0]?.[0], 0);
});

test('ludo: capture sends the victim home and keeps the turn', () => {
  const o = sim(engine, def('ludo'), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  // Seat 0 progress 5 -> abs 5; seat 1 progress 44 -> abs (13+44)%52 = 5. Unsafe cell.
  (s.tokens[0] as number[])[0] = 3;
  (s.tokens[1] as number[])[0] = 44;
  s.turn = 0; s.die = 2;
  o.act('h', { a: 'move', n: 0 });
  assert.equal(s.tokens[0]?.[0], 5);
  assert.equal(s.tokens[1]?.[0], -1);
  assert.equal(s.turn, 0); // extra turn on capture
});

test('ludo: safe star cells protect from capture', () => {
  const o = sim(engine, def('ludo'), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  // abs 8 is safe: seat 0 progress 6 -> 8; seat 1 progress 47 -> (13+47)%52 = 8.
  (s.tokens[0] as number[])[0] = 6;
  (s.tokens[1] as number[])[0] = 47;
  s.turn = 0; s.die = 2;
  o.act('h', { a: 'move', n: 0 });
  assert.equal(s.tokens[0]?.[0], 8);
  assert.equal(s.tokens[1]?.[0], 47);
  assert.equal(s.turn, 1); // no capture, no extra turn
});

test('ludo: extra turn on 6, three sixes forfeit', () => {
  const o = sim(engine, def('ludo'), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  rigDie(o, 6);
  o.act('h', { a: 'roll' });
  assert.equal(s.die, 6);
  assert.equal(s.sixes, 1);
  s.sixes = 2;
  s.die = 0;
  o.act('h', { a: 'roll' }); // third 6: forfeits
  assert.equal(s.turn, 1);
  assert.equal(s.die, 0);
});

test('ludo and feixingqi default to two tokens; four is opt-in', () => {
  for (const track of ['ludo', 'feixing']) {
    const two = sim(engine, def(track), ['h', 'b1'], 3).s as RaceState;
    assert.equal((two.tokens[0] as number[]).length, 2, `${track} defaults to two`);
    const four = sim(engine, def(track, 600, 4), ['h', 'b1'], 3).s as RaceState;
    assert.equal((four.tokens[0] as number[]).length, 4, `${track} honours tokens:4`);
  }
  const snakes = sim(engine, def('snakes'), ['h', 'b1'], 3).s as RaceState;
  assert.equal((snakes.tokens[0] as number[]).length, 1, 'snakes keeps one token');
});

test('ludo: exact roll needed to finish, winning ends the round', () => {
  const o = sim(engine, def('ludo', 600, 4), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  const t = s.tokens[0] as number[];
  t[0] = 57; t[1] = 57; t[2] = 57; t[3] = 56;
  s.turn = 0; s.die = 2;
  o.act('h', { a: 'move', n: 3 });
  assert.equal(t[3], 56); // overshoot rejected
  s.die = 1;
  o.act('h', { a: 'move', n: 3 });
  assert.equal(t[3], 57);
  assert.equal(s.over, true);
  assert.deepEqual(s.win, ['h']);
});

test('feixingqi: 5 or 6 leaves the hangar, flight of 12, colour jump', () => {
  const o = sim(engine, def('feixing'), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  s.turn = 0; s.die = 4;
  o.act('h', { a: 'move', n: 0 });
  assert.equal(s.tokens[0]?.[0], -1); // 4 does not leave
  s.die = 5;
  o.act('h', { a: 'move', n: 0 });
  assert.equal(s.tokens[0]?.[0], 0);
  (s.tokens[0] as number[])[0] = 17;
  s.turn = 0; s.die = 1; // lands 18 -> shortcut flight to 30
  o.act('h', { a: 'move', n: 0 });
  assert.equal(s.tokens[0]?.[0], 30);
  (s.tokens[0] as number[])[0] = 3;
  s.turn = 0; s.die = 1; // lands 4 -> own-colour jump +4
  o.act('h', { a: 'move', n: 0 });
  assert.equal(s.tokens[0]?.[0], 8);
});

test('snakes: ladders climb with a virtue, snakes slide with a habit, exact 100', () => {
  const o = sim(engine, def('snakes'), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  assert.ok(LADDERS.length >= 9 && SNAKES.length >= 7);
  (s.tokens[0] as number[])[0] = 2;
  rigDie(o, 1);
  o.act('h', { a: 'roll' });
  assert.equal((s.tokens[0] as number[])[0], 22); // ladder 3 -> 22
  assert.equal(s.last?.word, 'Kindness');
  (s.tokens[0] as number[])[0] = 16;
  s.turn = 0;
  rigDie(o, 1);
  o.act('h', { a: 'roll' });
  assert.equal((s.tokens[0] as number[])[0], 4); // snake 17 -> 4
  assert.equal(s.last?.word, 'Anger');
  (s.tokens[0] as number[])[0] = 99;
  s.turn = 0;
  rigDie(o, 2);
  o.act('h', { a: 'roll' });
  assert.equal((s.tokens[0] as number[])[0], 99); // overshoot stays
  assert.equal(s.over, false);
  (s.tokens[0] as number[])[0] = 97;
  s.turn = 0;
  rigDie(o, 3);
  o.act('h', { a: 'roll' });
  assert.equal((s.tokens[0] as number[])[0], 100);
  assert.deepEqual(s.win, ['h']);
});

test('race: illegal acts are rejected silently', () => {
  const o = sim(engine, def('ludo'), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  const before = JSON.stringify(s.tokens);
  o.act('b1', { a: 'roll' }); // not your turn
  o.act('h', { a: 'move', n: 0 }); // no roll yet
  o.act('h', { a: 'dance' }); // unknown act
  o.act('h', { a: 'move', n: NaN }); // NaN rejected
  o.act('h', { a: 'move', n: 99 }); // out of range
  s.die = 6;
  o.act('h', { a: 'move', n: -1 });
  o.act('nope', { a: 'roll' }); // unknown player
  assert.equal(JSON.stringify(s.tokens), before);
  finiteWalk(s);
});

test('race: leave mid-round for every role keeps the round going', () => {
  for (const leaver of ['h', 'b1']) {
    const o = sim(engine, def('ludo', 60, 2), ['h', 'b1', 'b2'], leaver === 'h' ? 7 : 8);
    engine.leave(o.s, leaver, o.ctx);
    assert.ok((o.s as RaceState).auto.includes(leaver));
    o.tick(300);
    finiteWalk(o.s);
    assert.ok(o.winners !== undefined); // ran sanely, no exception
  }
});

test('race: all-computer quick rounds finish with sane winners within secs', () => {
  for (const track of ['ludo', 'feixing', 'snakes']) {
    const secs = 600;
    const o = sim(engine, def(track, secs, 2), ['b1', 'b2', 'b3', 'b4'], 11);
    let n = 0;
    while (!o.winners && n++ < secs * 10 + 50) o.tick(10);
    assert.ok(o.winners, `${track} finished`);
    assert.ok(o.winners.length >= 1 && o.winners.length <= 4);
    for (const w of o.winners) assert.ok(['b1', 'b2', 'b3', 'b4'].includes(w));
    finiteWalk(o.s);
  }
});

test('race: 5 seeds fuzz of random acts never throws and stays finite', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const o = sim(engine, def(seed % 2 ? 'ludo' : 'feixing', 120, 2), ['h', 'b1', 'b2'], seed);
    const rng = seed * 7919 + 13;
    let r = rng;
    const next = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
    for (let i = 0; i < 400 && !o.winners; i++) {
      const id = ['h', 'b1', 'b2', 'zzz'][Math.floor(next() * 4)] as string;
      const k = next();
      if (k < 0.4) o.act(id, { a: 'roll' });
      else if (k < 0.8) o.act(id, { a: 'move', n: Math.floor(next() * 5) - 1 });
      else o.act(id, { a: 'zzz', n: next() * 10 });
      o.tick(3);
      finiteWalk(o.s);
    }
  }
});

test('race: computer vs scripted-human balance stays 30-70%', () => {
  // One human against one computer, both playing the same heuristic with the
  // same mistake rate: dice decide, so the share must sit mid-range.
  const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
  const abs = (q: number, p: number) => ((q * 13 + p) % 52);
  let computerWins = 0;
  const rounds = 40;
  for (let r = 0; r < rounds; r++) {
    let rs = 4241 + r * 97;
    const R = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
    const o = sim(engine, def('ludo', 180, 2), ['h', 'b1'], 100 + r);
    let n = 0;
    while (!o.winners && n++ < 1800) {
      const s = o.s as RaceState;
      if (s.order[s.turn] === 'h' && !s.over) {
        if (s.die === 0) o.act('h', { a: 'roll' });
        else {
          const seat = s.turn;
          const mine = s.tokens[seat] as number[];
          const legal = mine.map((p, i) => i).filter((i) => {
            const p = mine[i] as number;
            if (p === 57) return false;
            if (p === -1) return s.die === 6;
            return p + s.die <= 57;
          });
          let bi = legal[0] as number;
          if (R() < 0.25) bi = legal[Math.floor(R() * legal.length)] as number;
          else {
            let bv = -Infinity;
            for (const i of legal) {
              const p = mine[i] as number;
              let v = p === -1 ? 20 : p * 0.5;
              if (p !== -1) {
                const to = p + s.die;
                if (to === 57) v += 40;
                else if (to <= 50) {
                  if (SAFE.has(abs(seat, to))) v += 10;
                  for (let q = 0; q < s.order.length; q++) {
                    if (q === seat) continue;
                    for (const op of s.tokens[q] as number[]) {
                      if (op >= 0 && op <= 50 && abs(q, op) === abs(seat, to)) v += 50;
                    }
                  }
                }
              }
              if (v > bv) { bv = v; bi = i; }
            }
          }
          o.act('h', { a: 'move', n: bi });
        }
      }
      o.tick(2);
    }
    assert.ok(o.winners, `round ${r} finished`);
    if ((o.winners as string[]).some((w) => w.startsWith('b'))) computerWins += 1;
  }
  const share = computerWins / rounds;
  assert.ok(share >= 0.3 && share <= 0.7, `computer share ${share}`);
});

test('snakes: a roll while one is pending is rejected, no double moves', () => {
  const o = sim(engine, def('snakes'), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  s.turn = 0; s.die = 4; // a roll already waiting (double-tapped)
  (s.tokens[0] as number[])[0] = 10;
  o.act('h', { a: 'roll' });
  assert.equal((s.tokens[0] as number[])[0], 10); // untouched
  assert.equal(s.turn, 0); // still their turn
});

test('ludo: an AFK turn with no legal moves passes by itself', () => {
  const o = sim(engine, def('ludo'), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  s.turn = 0; s.die = 3; // yard needs a 6: nothing to do
  s.tTurn = 0;
  o.tick(15); // the 1.2s no-move pass fires
  assert.equal(s.turn, 1);
  assert.equal(s.die, 0);
});

test('ludo: an AFK rolled turn auto-moves within the turn timer', () => {
  const o = sim(engine, def('ludo'), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  (s.tokens[0] as number[])[0] = 10;
  s.turn = 0; s.die = 0; s.tTurn = 0;
  rigDie(o, 6);
  o.tick(320); // human timer: the server rolls, then moves, for them
  assert.ok(s.moves > 0);
});

test('senet: the waters send the piece back to the rebirth house', () => {
  const o = sim(engine, def('senet', 600, 5), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  (s.tokens[0] as number[])[0] = 25;
  s.turn = 0; s.die = 2;
  o.act('h', { a: 'move', n: 0 });
  assert.equal((s.tokens[0] as number[])[0], 15);
  assert.equal(s.last?.word, 'waters');
});
