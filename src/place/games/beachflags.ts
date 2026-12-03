// Beach Flags client art: sand sprint, chalk start line, little pennant flags
// stuck in the sand, a whistle banner and a Dive button. No camera tricks.
import * as THREE from 'three';
import type { GameEvent, GameView } from '../../shared/protocol';
import type { GameArt, MakeArt } from './types';

interface FlagSpot { x: number; z: number; taken: boolean; by: string | null }
interface Data {
  mode: 'wait' | 'rush' | 'over';
  flags: FlagSpot[];
  startZ: number;
  whistleIn: number;
}

function dataOf(v: GameView): Data {
  return v.data as unknown as Data;
}

export const make: MakeArt = (ctx): GameArt => {
  const g = new THREE.Group();
  ctx.scene.add(g);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(t: T): T => (disposables.push(t), t);
  const clay = (color: string, rough = 0.75): THREE.MeshStandardMaterial =>
    track(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }));

  // Sand strip.
  const sand = new THREE.Mesh(track(new THREE.CircleGeometry(13, 40)), clay('#e8d3a0', 0.95));
  sand.rotation.x = -Math.PI / 2;
  sand.position.y = 0.015;
  sand.receiveShadow = true;
  g.add(sand);

  // Chalk start line.
  const line = new THREE.Mesh(
    track(new THREE.PlaneGeometry(18, 0.5)),
    track(new THREE.MeshBasicMaterial({ color: 0xfbf4e4, transparent: true, opacity: 0.85, side: THREE.DoubleSide })),
  );
  line.rotation.x = -Math.PI / 2;
  line.position.set(0, 0.03, -7.5);
  g.add(line);

  // Flags: pole plus a little triangle pennant, red and yellow by turn.
  const poleGeo = track(new THREE.CylinderGeometry(0.05, 0.06, 1.7, 8));
  const poleMat = clay('#7a4a2b', 0.7);
  const penCols = ['#c8443a', '#e8a13c'];
  const penMats = penCols.map((c) => clay(c, 0.6));
  const flagGroups: THREE.Group[] = [];
  function syncFlags(n: number): void {
    while (flagGroups.length < n) {
      const fg = new THREE.Group();
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 0.85;
      pole.castShadow = true;
      fg.add(pole);
      const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.6, 0.18), new THREE.Vector2(0, 0.36)]);
      const pen = new THREE.Mesh(track(new THREE.ShapeGeometry(shape)), penMats[flagGroups.length % penMats.length] as THREE.Material);
      pen.position.set(0.05, 1.25, 0);
      fg.add(pen);
      g.add(fg);
      flagGroups.push(fg);
    }
  }

  // Dive button: bottom centre, 44px-plus target, Space works too.
  const diveBtn = document.createElement('button');
  diveBtn.textContent = 'Dive!';
  diveBtn.style.cssText = 'position:absolute;left:50%;bottom:calc(84px + env(safe-area-inset-bottom, 0px));transform:translateX(-50%);display:none;min-width:168px;min-height:56px;font-size:22px;font-weight:700;background:#f2a33a;color:#17212b;border:2px solid rgba(23,33,43,.2);border-radius:18px;box-shadow:0 4px 14px rgba(0,0,0,.3);cursor:pointer;pointer-events:auto;';
  diveBtn.onclick = () => { ctx.play('whoosh'); ctx.act({ a: 'dive' }); };
  // On narrow phones the button rides above the chat and emotes, like the
  // other game docks, so it is never covered.
  diveBtn.classList.add('beach-dive');
  const diveMedia = document.createElement('style');
  diveMedia.textContent = '@media (max-width:720px){.beach-dive{bottom:140px !important;}}';
  document.head.appendChild(diveMedia);
  ctx.overlay.appendChild(diveBtn);
  function onKey(e: KeyboardEvent): void {
    if (e.key !== ' ') return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (diveBtn.style.display !== 'none') { e.preventDefault(); diveBtn.click(); }
  }
  window.addEventListener('keydown', onKey);

  let lastView: GameView | null = null;
  let lastWhistle = '';
  let dead = false;

  return {
    update(v: GameView, t: number): void {
      if (dead) return;
      lastView = v;
      const d = dataOf(v);
      line.position.z = d.startZ;
      syncFlags(d.flags.length);
      for (let i = 0; i < d.flags.length; i++) {
        const f = d.flags[i] as FlagSpot;
        const fg = flagGroups[i] as THREE.Group;
        fg.position.set(f.x, 0, f.z);
        fg.rotation.z = f.taken ? 1.2 : Math.sin(t * 3 + i) * 0.08; // taken flags lie flat
        const pen = fg.children[1];
        if (pen) pen.visible = !f.taken;
      }
      const me = ctx.myId();
      const alive = !!me && (v.players ?? []).includes(me);
      const grabbed = !!me && d.flags.some((f) => f.by === me);
      diveBtn.style.display = v.phase === 'play' && d.mode === 'rush' && alive && !grabbed ? 'block' : 'none';
    },
    event(ev: GameEvent): void {
      if (dead) return;
      const me = ctx.myId();
      if (ev.e === 'fx' && ev.name === 'whistle') {
        const key = `${ev.text ?? ''}`;
        if (key !== lastWhistle) {
          lastWhistle = key;
          ctx.word(key || 'Whistle!', { x: 0, y: 3.4, z: 0 }, '#3d7a57');
          ctx.play('start');
          ctx.shake(0.2);
        }
      } else if (ev.e === 'fx' && ev.name === 'grab' && ev.id) {
        if (ev.id === me) { ctx.play('place'); ctx.shake(0.2); }
        else ctx.play('click');
      } else if (ev.e === 'fx' && ev.name === 'miss' && ev.id === me) {
        ctx.play('lose');
      } else if (ev.e === 'fx' && ev.name === 'dive') {
        ctx.play('whoosh');
      } else if (ev.e === 'over' && lastView) {
        const won = !!me && (lastView.winners ?? []).includes(me);
        ctx.word(won ? 'Last flag!' : 'Out!', { x: 0, y: 2.4, z: 0 }, won ? '#c8443a' : '#23395d');
        ctx.play(won ? 'win' : 'lose');
      }
    },
    hint(v: GameView): string {
      const d = dataOf(v);
      if (v.phase === 'over') {
        const w = (v.winners ?? [])[0];
        return w ? `${ctx.nameOf(w)} holds the last flag.` : 'No flags this time.';
      }
      const me = ctx.myId();
      if (!me || !(v.players ?? []).includes(me)) return 'You sit this rush out. Next whistle soon.';
      if (d.mode === 'wait') return 'Face away. Wait for the whistle.';
      if (d.flags.some((f) => f.by === me)) return 'Got one! Hold it.';
      return 'Sprint! Grab a free flag. Dive to lunge.';
    },
    scoreLine(v: GameView): string {
      const d = dataOf(v);
      return `Round ${v.round || 1} — ${(v.players ?? []).length} left, ${d.flags.filter((f) => !f.taken).length} flags`;
    },
    dispose(): void {
      dead = true;
      window.removeEventListener('keydown', onKey);
      diveBtn.remove();
      diveMedia.remove();
      ctx.scene.remove(g);
      for (const x of disposables) x.dispose();
    },
  };
};
