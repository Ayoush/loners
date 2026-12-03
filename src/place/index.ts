// mountPlace: one renderer, one loop, everything wired. The scenery worker
// owns the ground (heightAt, blockers, story markers); the characters worker
// owns the traveller rigs; the audio worker owns sound. All three are coded
// to the contract and resolved at runtime.
import * as THREE from 'three';
import { ARENA_R, WALK } from '../shared/protocol.ts';
import type { Act, GameEvent, GameView, Look, ServerMsg } from '../shared/protocol.ts';
import type { Place, PlaceId, Story } from '../shared/world.ts';
import type { CharacterRig, Mounted, MountPlace } from '../contract.ts';
import type { GameDef } from '../shared/games/types.ts';
import { CATALOG } from '../shared/games/catalog.ts';
import type { ArtCtx, GameArt } from './games/types.ts';
import { loadArt } from './games/registry.ts';
import { connect } from './net.ts';
import type { Net } from '../contract.ts';
import { createPlayer } from './player.ts';
import type { Player } from './player.ts';
import { createRemotes } from './remote.ts';
import type { Remotes } from './remote.ts';
import { createGameView } from './gameview.ts';
import type { GameViewHandle } from './gameview.ts';
import { createHud } from './hud.ts';
import type { Hud } from './hud.ts';
import { createSkytime } from './skytime.ts';
import type { Skytime } from './skytime.ts';
import { createEdgeFx } from './edgefx.ts';
import { createFilm } from './film.ts';
import type { Film } from './film.ts';
import { createArrival } from './arrival.ts';
import { audio } from '../audio.ts';
import * as Scenery from './scenery/index.ts';

type MakeScenery = (id: PlaceId, scene: THREE.Scene, renderer: THREE.Renderer) => Scenery;
interface Scenery {
  heightAt(x: number, z: number): number;
  blockers: { x: number; z: number; r: number }[];
  stories: { x: number; z: number; y: number; storyIndex: number }[];
  update(t: number, dt: number, focus: THREE.Vector3): void;
  dispose(): void;
}
function resolveMakeScenery(): MakeScenery {
  const mod = Scenery as unknown as { makeScenery?: MakeScenery };
  if (typeof mod.makeScenery !== 'function') {
    throw new Error('[place] makeScenery is not available yet (owned by the scenery worker)');
  }
  return mod.makeScenery;
}

const FOG_COLORS: Record<string, number> = {
  thar: 0xf3e2c2,
  punjab: 0xeef0d8,
  meghalaya: 0xdfe8dd,
};

// Legacy art (pakdam/vish) speaks GameViewHandle; new arts speak GameArt.
function wrapLegacy(h: GameViewHandle): GameArt {
  let last: GameView | null = null;
  return {
    update(v: GameView, t: number, dt: number): void {
      if (v !== last) { last = v; h.applyGame(v); }
      h.update(t, dt);
    },
    event: (ev: GameEvent) => h.applyEvent(ev),
    hint: () => '',
    scoreLine: () => '',
    cam: () => null,
    capture: () => false,
    dispose: () => h.dispose(),
  };
}

export const mountPlace: MountPlace = (el, o: {
  place: Place; name: string; look: Look;
  onReady?: () => void;
  onExit: () => void;
  onStory: (s: Story) => void;
}): Mounted => {
  const place = o.place;
  let dead = false;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const prevPosition = el.style.position;
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;';
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const fogColor = new THREE.Color(FOG_COLORS[place.id] ?? 0xf3e7cf);
  scene.background = fogColor.clone();
  scene.fog = new THREE.Fog(fogColor.clone(), 55, 160);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
  scene.add(camera);

  // Soft hand/mitten at the lower right while aiming. It replaces the local
  // rig entirely: a faded rig shows its face through the back of its head.
  const handG = new THREE.Group();
  const mitt = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 14, 12),
    new THREE.MeshStandardMaterial({ color: '#e8a13c', roughness: 0.6, metalness: 0 }),
  );
  mitt.scale.set(1, 1.25, 0.9);
  const cuff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.06, 0.06, 12),
    new THREE.MeshStandardMaterial({ color: '#fbf4e4', roughness: 0.8, metalness: 0 }),
  );
  cuff.position.set(0, -0.1, 0.015);
  const handBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 14, 12),
    new THREE.MeshStandardMaterial({ color: '#c8443a', roughness: 0.5, metalness: 0 }),
  );
  handBall.position.set(0.02, 0.085, -0.02);
  const handArrowG = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.011, 0.28, 8),
    new THREE.MeshStandardMaterial({ color: '#7a4a2b', roughness: 0.7, metalness: 0 }),
  );
  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(0.02, 0.055, 10),
    new THREE.MeshStandardMaterial({ color: '#c8443a', roughness: 0.6, metalness: 0 }),
  );
  tip.position.y = 0.17;
  handArrowG.add(shaft, tip);
  handArrowG.position.set(0.02, 0.1, -0.02);
  handArrowG.rotation.x = 0.5;
  handG.add(mitt, cuff, handBall, handArrowG);
  handG.position.set(0.42, -0.33, -1.0);
  handG.rotation.set(-0.2, -0.25, 0.1);
  handG.visible = false;
  camera.add(handG);

  const scenery = resolveMakeScenery()(place.id as PlaceId, scene, renderer);

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:5;';
  el.appendChild(overlay);

  let net: Net | null = null;
  let player: Player | null = null;
  let remotes: Remotes | null = null;
  let hud: Hud | null = null;
  let film: Film | null = null;
  const edgeFx = createEdgeFx(overlay, scene);

  let myId: string | null = null;
  let game: GameView | null = null;
  let hudTimer = 0;
  let stepAcc = 0;
  let shakeAmt = 0;

  // One location, one game: the card and the art both read place.game.
  const single: GameDef = CATALOG.find((c) => c.id === place.game) ?? {
    id: place.game, engine: 'legacy', name: place.game, blurb: '',
    how: [], opts: {}, seats: [2, 12], fill: 4, secs: 90,
  };
  const defForView = (g: GameView): GameDef =>
    (g.game === single.id ? single : (CATALOG.find((d) => d.id === g.game) ?? single));

  const heightAt = (x: number, z: number): number => {
    try { return scenery.heightAt(x, z); }
    catch { return 0; }
  };

  // Real sun + real weather for this place's own clock (own file, own loop).
  let skytime: Skytime | null = null;
  try {
    skytime = createSkytime({ scene, place, stories: scenery.stories, heightAt });
  } catch { skytime = null; /* the authored sky stays as the builders left it */ }

  const posOf = (id: string): { x: number; z: number } | null => {
    if (player && id === myId) {
      const s = player.state();
      return { x: s.x, z: s.z };
    }
    const rig = remotes?.rigOf(id);
    if (!rig) return null;
    return { x: rig.root.position.x, z: rig.root.position.z };
  };

  const isTyping = (): boolean =>
    !!hud?.isTyping() || document.querySelector('dialog[open]') !== null;

  const frozen = (): boolean => !!myId && !!game && game.frozen.includes(myId);
  const throwing = (): boolean =>
    !!myId && !!game && game.kind === 'pittu' && game.phase === 'break' &&
    game.thrower === myId && game.players.includes(myId);
  const aimActive = (): boolean => !dead && throwing();

  // Spawn opposite the signature story marker so the player faces the arena
  // centre with that landmark visible beyond it. Nudge around the ring until
  // the footing is clear and the walk to the centre is open.
  const ringR = ARENA_R - 4; // arena edge: people meet as soon as they arrive
  const lm = scenery.stories[0];
  const ideal = lm && Math.hypot(lm.x, lm.z) > 1e-3
    ? Math.atan2(-lm.x, -lm.z)
    : Math.random() * Math.PI * 2;
  const blockers = scenery.blockers;
  const footing = (x: number, z: number): boolean =>
    blockers.every((b) => Math.hypot(x - b.x, z - b.z) > b.r + 1.2);
  const walkOpen = (x: number, z: number): boolean => {
    const len2 = x * x + z * z;
    return blockers.every((b) => {
      const t = len2 > 1e-6 ? Math.min(1, Math.max(0, 1 - (b.x * x + b.z * z) / len2)) : 0;
      return Math.hypot(b.x - x * (1 - t), b.z - z * (1 - t)) > b.r + 0.8;
    });
  };
  let sx = Math.sin(ideal) * ringR;
  let sz = Math.cos(ideal) * ringR;
  for (const off of [0.15, -0.15, 0.3, -0.3, 0.5, -0.5, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2.2, -2.2, Math.PI]) {
    if (footing(sx, sz) && walkOpen(sx, sz)) break;
    const a = ideal + off;
    sx = Math.sin(a) * ringR;
    sz = Math.cos(a) * ringR;
  }
  sx += (Math.random() - 0.5) * 4; sz += (Math.random() - 0.5) * 4; // not inside each other

  // ---- art runtime: one art at a time, picked by view.engine ----
  let art: GameArt | null = null;
  let artEngine = '';
  let artGen = 0;
  let camSnap = true;
  const smPos = new THREE.Vector3();
  const smLook = new THREE.Vector3();
  let smFov = 50;

  function word(text: string, at: { x: number; y: number; z: number }): void {
    if (dead) return;
    const el2 = document.createElement('div');
    el2.className = 'gv-word';
    el2.textContent = text;
    const v = new THREE.Vector3(at.x, at.y, at.z).project(camera);
    if (v.z < 1) {
      const w = overlay.clientWidth;
      const h = overlay.clientHeight;
      el2.style.left = `${((v.x * 0.5 + 0.5) * w).toFixed(0)}px`;
      // World pops must never hide under the round bar: keep them below it.
      el2.style.top = `${Math.max(110, (-v.y * 0.5 + 0.5) * h - 40).toFixed(0)}px`;
    } else {
      el2.style.top = '110px';
    }
    overlay.appendChild(el2);
    el2.addEventListener('animationend', () => el2.remove());
    window.setTimeout(() => el2.remove(), 2200);
  }

  function makeArtCtx(def: GameDef): ArtCtx {
    return {
      scene, camera, canvas: renderer.domElement, overlay, def,
      myId: () => myId,
      nameOf: (id: string) => remotes?.nameOf(id) ?? (id === myId ? o.name : id),
      posOf: (id: string) => {
        const p = posOf(id);
        if (!p) return null;
        return { x: p.x, z: p.z, y: heightAt(p.x, p.z) };
      },
      rigOf: (id: string): CharacterRig | null => {
        if (player && id === myId) return player.rig;
        return remotes?.rigOf(id) ?? null;
      },
      act: (a: Act) => { try { net?.send({ t: 'act', act: a }); } catch { /* report path only */ } },
      camYaw: () => player?.camYaw() ?? 0,
      word,
      play: (s) => { try { audio.play(s); } catch { /* sound is decorative */ } },
      shake: (amount: number) => {
        if (!reducedMotion) shakeAmt = Math.min(1, shakeAmt + Math.max(0, amount));
      },
    };
  }

  function disposeArt(): void {
    artGen += 1;
    if (art) {
      try { art.dispose(); } catch { /* a broken art must not break the room */ }
      art = null;
    }
    artEngine = '';
    camSnap = true;
  }

  function ensureArt(v: GameView): void {
    const engine = v.engine || 'legacy';
    if (engine === artEngine) return;
    const gen = artGen + 1;
    artGen = gen;
    if (art) {
      try { art.dispose(); } catch { /* keep going */ }
      art = null;
    }
    artEngine = engine;
    camSnap = true;
    const def = defForView(v);
    if (engine === 'legacy') {
      try {
        art = wrapLegacy(createGameView({
          scene, camera, overlay, canvas: renderer.domElement, heightAt, posOf,
          rigOf: (id: string): CharacterRig | null => {
            if (player && id === myId) return player.rig;
            return remotes?.rigOf(id) ?? null;
          },
          myId: () => myId,
          camYaw: () => player?.camYaw() ?? 0,
          aimActive, isTyping,
          sendAct: (a: Act) => { try { net?.send({ t: 'act', act: a }); } catch { /* report path only */ } },
        }));
      } catch { art = null; }
      return;
    }
    void (async () => {
      try {
        const make = await loadArt(engine);
        if (artGen !== gen) return; // a newer round already picked its art
        if (make) art = make(makeArtCtx(def));
      } catch { /* missing art: hints and the HUD carry the round */ }
    })();
  }

  function artLines(): { hint: string; score: string } {
    if (!art || !game) return { hint: '', score: '' };
    try {
      return { hint: art.hint(game) ?? '', score: art.scoreLine(game) ?? '' };
    } catch {
      return { hint: '', score: '' };
    }
  }

  // Story markers are small camera blockers too, so the camera pulls in
  // instead of hiding the player behind a lantern.
  const camBlockers = [
    ...scenery.blockers.map((b) => ({ ...b, h: 4 })),
    ...scenery.stories.map((s) => ({ x: s.x, z: s.z, r: 0.6, h: 2.6 })),
  ];
  const aimingNow = (): boolean => {
    if (dead) return false;
    if (!!throwing()) return true;
    if (!game || !art) return false;
    try { return art.aiming?.(game) ?? false; } catch { return false; }
  };
  const roundRunning = (): boolean =>
    !!game && (game.phase === 'play' || game.phase === 'break' || game.phase === 'countdown');
  const amPlaying = (): boolean => !!myId && !!game && game.players.includes(myId);
  player = createPlayer({
    camera,
    dom: renderer.domElement,
    look: o.look,
    start: { x: sx, z: sz, yaw: Math.atan2(-sx, -sz) },
    blockers: scenery.blockers,
    camBlockers,
    heightAt,
    isTyping,
    locked: () => frozen() || throwing() || (game ? (art?.capture?.(game) ?? false) : false),
    speedCap: () => (game && game.ball && game.ball.holder === myId ? WALK : null),
    arena: () => ({ running: roundRunning(), playing: amPlaying() }),
    onFence: () => edgeFx.bump(),
    aimActive: aimingNow,
  });
  scene.add(player.rig.root);

  remotes = createRemotes({
    scene,
    camera,
    overlay,
    heightAt,
    localId: () => myId,
    localRig: () => player?.rig ?? null,
    localName: o.name,
    camMode: () => player?.camMode() ?? 'third',
    onReport: (id) => net?.send({ t: 'report', id }),
  });

  // One short sound per emote, reusing existing names only.
  const EMOTE_SOUND = { wave: 'chat', sit: 'click', dance: 'join', cheer: 'win', namaste: 'free' } as const;
  hud = createHud({
    container: el,
    placeName: place.name,
    placeRegion: place.region,
    game: single,
    onExit: () => startExit(),
    onPlay: (on) => net?.send({ t: 'play', on }),
    onChat: (text) => {
      remotes?.say('me', text);
      net?.send({ t: 'chat', text });
    },
    onEmote: (e) => {
      player?.emote(e);
      try { audio.play(EMOTE_SOUND[e]); } catch { /* sound is decorative */ }
      net?.send({ t: 'emote', e });
    },
    onCamToggle: () => player?.toggleCam(),
    onMuteToggle: () => {
      try {
        audio.muted = !audio.muted;
        hud?.setMuted(audio.muted);
      } catch { /* sound is decorative */ }
    },
  });
  try { hud.setMuted(audio.muted); } catch { /* sound is decorative */ }
  hud.setGame(null, null, (id) => remotes?.nameOf(id) ?? null); // idle card before the server answers
  try {
    film = createFilm({ root: el, overlay, place, inRound: () => roundRunning() });
  } catch { film = null; /* narration is decorative */ }

  // ---- arrival from the sky ----
  const outward = Math.hypot(sx, sz) > 1e-3 ? { x: sx / Math.hypot(sx, sz), z: sz / Math.hypot(sx, sz) } : { x: 0, z: 1 };
  const arrival = createArrival({
    camera,
    skyPos: new THREE.Vector3(sx + outward.x * 60, heightAt(sx, sz) + 85, sz + outward.z * 60),
    skyLook: new THREE.Vector3(0, 1, 0),
    // The swoop settles exactly into the live gameplay pose, so reveal pops nothing.
    target: () => player?.camPose() ?? {
      pos: new THREE.Vector3(sx, heightAt(sx, sz) + 1.9, sz + 4.2),
      look: new THREE.Vector3(sx, heightAt(sx, sz) + 0.85, sz),
    },
    reducedMotion,
    lockInput: (on: boolean) => player?.setInput(on),
  });
  let revealed = false;
  const doReveal = (): void => {
    if (revealed || dead) return;
    revealed = true;
    arrival.reveal();
  };
  document.addEventListener('loners:reveal', doReveal, { once: true });
  window.setTimeout(doReveal, 10000); // never leave a newcomer stuck in the sky
  function startExit(): void {
    if (dead) return;
    player?.setInput(false);
    arrival.exit(() => o.onExit());
  }
  // Warm up before the first frame so the reveal starts smooth.
  void (async () => {
    try { await renderer.compileAsync(scene, camera); } catch { /* first paint anyway */ }
    if (dead) return;
    renderer.render(scene, camera);
    try { o.onReady?.(); } catch { /* the shell owns the veil */ }
  })();

  try {
    net = connect(place.id, { name: o.name, look: o.look });
  } catch {
    net = null; // scene stays walkable; the HUD pill explains
  }
  const liveNet = net;
  const unsub = liveNet?.on((m: ServerMsg) => {
    if (m.t === 'welcome') {
      myId = m.id;
      game = m.game;
      remotes?.apply(m);
      ensureArt(m.game);
      edgeFx.setRound(m.game.phase === 'countdown' || m.game.phase === 'play' || m.game.phase === 'break');
      film?.setRound(m.game.phase === 'countdown' || m.game.phase === 'play' || m.game.phase === 'break');
      hud?.setGame(m.game, myId, (id) => remotes?.nameOf(id) ?? null, artLines());
    } else if (m.t === 'place') {
      const cur = player?.state();
      player?.teleport(m.x, m.z);
      // Round starts and edge returns land you facing the arena.
      if (cur && game && myId && game.players.includes(myId) &&
        (game.phase === 'play' || game.phase === 'break' || game.phase === 'countdown') &&
        Math.hypot(m.x - cur.x, m.z - cur.z) > 2) {
        player?.faceCentre();
      }
    } else if (m.t === 'game') {
      const wasThrowing = throwing();
      game = m.g;
      if (throwing() && !wasThrowing) player?.faceCentre(); // the stack is at the centre
      ensureArt(m.g);
      edgeFx.setRound(m.g.phase === 'countdown' || m.g.phase === 'play' || m.g.phase === 'break');
      film?.setRound(m.g.phase === 'countdown' || m.g.phase === 'play' || m.g.phase === 'break');
      hud?.setGame(m.g, myId, (id) => remotes?.nameOf(id) ?? null, artLines());
    } else if (m.t === 'ev') {
      const ev: GameEvent = m.ev;
      try { art?.event(ev); } catch { /* a broken art must not break the room */ }
    } else {
      remotes?.apply(m);
    }
  });

  // Story button: appears near a marker, or via E / tapping on the lantern.
  const storyBtn = document.createElement('button');
  storyBtn.type = 'button';
  storyBtn.className = 'pl-storybtn';
  storyBtn.hidden = true;
  el.appendChild(storyBtn);
  let nearStory = -1;
  let lastStoryText = '';
  storyBtn.addEventListener('click', () => {
    if (nearStory >= 0 && place.stories[nearStory]) o.onStory(place.stories[nearStory]);
  });

  function tapNearMarker(e: PointerEvent): void {
    if (e.pointerType === 'touch' && e.button !== 0) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const o3 = rc.ray.origin;
    const d = rc.ray.direction;
    if (d.y >= -1e-4 || !player) return;
    const s = player.state();
    for (let i = 0; i < scenery.stories.length; i++) {
      const st = scenery.stories[i];
      const dx = st.x - o3.x;
      const dz = st.z - o3.z;
      const dd = d.x * dx + d.z * dz;
      if (dd < 0) continue;
      const px2 = o3.x + d.x * dd - st.x;
      const pz2 = o3.z + d.z * dd - st.z;
      if (px2 * px2 + pz2 * pz2 < 1.44) {
        if (Math.hypot(s.x - st.x, s.z - st.z) < 2.5 && place.stories[st.storyIndex]) {
          o.onStory(place.stories[st.storyIndex]);
          return;
        }
      }
    }
  }
  renderer.domElement.addEventListener('pointerup', tapNearMarker);

  const onKeyDown = (e: KeyboardEvent): void => {
    if (dead) return;
    if (e.code === 'KeyE' && !e.repeat && !isTyping()) {
      if (nearStory >= 0 && place.stories[nearStory]) {
        e.preventDefault();
        o.onStory(place.stories[nearStory]);
      }
      return;
    }
    try { audio.unlock(); } catch { /* sound is decorative */ }
  };
  const onPointerDown = (): void => {
    try { audio.unlock(); } catch { /* sound is decorative */ }
  };
  window.addEventListener('keydown', onKeyDown);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  try { audio.ambience(place.id as PlaceId); } catch { /* sound is decorative */ }

  const onResize = (): void => {
    const w = el.clientWidth || 1;
    const h = el.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', onResize);
  onResize();

  // Adaptive quality: drop pixelRatio, then shadow size, if frames run hot.
  let frameAcc = 0;
  let frameN = 0;
  let quality = 0;
  function adapt(frameMs: number): void {
    frameAcc += frameMs;
    frameN += 1;
    if (frameN < 90) return;
    const avg = frameAcc / frameN;
    frameAcc = 0;
    frameN = 0;
    if (avg > 22 && quality < 3) {
      quality += 1;
      applyQuality();
    }
  }
  function applyQuality(): void {
    if (quality >= 1) renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    if (quality >= 2) renderer.setPixelRatio(1);
    if (quality >= 3) scene.traverse((l) => { if (l instanceof THREE.DirectionalLight) l.castShadow = false; });
  }

  const clock = new THREE.Clock();
  let raf = 0;
  let logged = false;
  const focus = new THREE.Vector3();

  function refreshHud(): void {
    if (!hud || !remotes) return;
    hud.setStatus(liveNet ? liveNet.status() : 'offline');
    try {
      const l = skytime?.label();
      if (l) hud.setSky(l.text, l.isDay);
    } catch { /* the clock is decorative */ }
    const inGame = new Set(game?.players ?? []);
    let playing = 0;
    let exploring = 0;
    // remotes excludes you; you count as one of the people here
    for (const p of [...remotes.list(), { id: liveNet?.id ?? '', bot: false }]) {
      if (p.bot) continue;
      if (inGame.has(p.id)) playing += 1;
      else exploring += 1;
    }
    hud.setCrowd(playing, exploring);
  }

  function frame(): void {
    if (dead) return;
    if (document.hidden) {
      raf = 0; // truly paused: the visibility listener restarts the loop
      clock.getDelta();
      return;
    }
    raf = requestAnimationFrame(frame);
    const rawDt = clock.getDelta();
    const frameMs = rawDt * 1000;
    const dt = Math.min(rawDt, 0.1);
    const t = clock.elapsedTime;

    if (player) {
      player.update(t, dt);
      const s = player.state();
      focus.set(s.x, heightAt(s.x, s.z), s.z);
      const speed = s.speed;
      if (speed > 0.5) {
        stepAcc += speed * dt;
        const stride = 2.2;
        if (stepAcc > stride) {
          stepAcc = 0;
          try { audio.play('step'); } catch { /* sound is decorative */ }
        }
      } else {
        stepAcc = 0;
      }
      liveNet?.sendState(s);
    } else {
      focus.set(0, 0, 0);
    }
    try { scenery.update(t, dt, focus); } catch { /* scenery must not kill the loop */ }
    try { skytime?.update(t, dt, camera.position); } catch { /* weather is decorative */ }
    remotes?.update(t, dt);

    const arrivalOwns = arrival.update(dt);
    // Round art, eased into its camera pose over ~0.7 s.
    let artPose: { pos: THREE.Vector3; look: THREE.Vector3; fov?: number } | null = null;
    if (game && art && !arrivalOwns) {
      try {
        art.update(game, t, dt);
        artPose = art.cam?.(game) ?? null;
      } catch {
        disposeArt(); // one bad frame retires a broken art, not the loop
      }
    }
    if (artPose && !arrivalOwns) {
      if (camSnap) {
        smPos.copy(artPose.pos);
        smLook.copy(artPose.look);
        smFov = artPose.fov ?? 50;
        camSnap = false;
      } else {
        const kk = 1 - Math.exp(-dt * 6);
        smPos.lerp(artPose.pos, kk);
        smLook.lerp(artPose.look, kk);
        smFov += ((artPose.fov ?? 50) - smFov) * kk;
      }
      camera.position.copy(smPos);
      if (Math.abs(camera.fov - smFov) > 0.01) {
        camera.fov = smFov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(smLook);
    }
    // While aiming the local rig hides entirely and the mitt takes its
    // place: ball for the stack, arrow for toss games.
    const aimHide = aimingNow() && !arrivalOwns && !dead;
    if (player) player.rig.root.visible = !aimHide;
    handG.visible = aimHide;
    if (aimHide) {
      const tossAim = artEngine === 'toss';
      handBall.visible = !tossAim;
      handArrowG.visible = tossAim;
    }
    if (shakeAmt > 0.003) {
      if (!reducedMotion) {
        camera.position.x += Math.sin(t * 127.1) * 0.06 * shakeAmt;
        camera.position.y += Math.sin(t * 311.7) * 0.05 * shakeAmt;
      }
      shakeAmt *= Math.exp(-3 * dt);
    } else {
      shakeAmt = 0;
    }

    // The fence pennant waves; bumps toast from the player itself.
    edgeFx.update(t);

    // Story proximity.
    let best = -1;
    let bestD = 2.5;
    if (player) {
      const s = player.state();
      for (let i = 0; i < scenery.stories.length; i++) {
        const st = scenery.stories[i];
        const d = Math.hypot(s.x - st.x, s.z - st.z);
        if (d < bestD) { bestD = d; best = i; }
      }
    }
    nearStory = best;
    const storyTitle = nearStory >= 0 && place.stories[scenery.stories[nearStory].storyIndex]
      ? `Read: ${place.stories[scenery.stories[nearStory].storyIndex].title}`
      : '';
    const storyHidden = storyTitle === '';
    if (storyBtn.hidden !== storyHidden) storyBtn.hidden = storyHidden;
    if (!storyHidden && storyTitle !== lastStoryText) {
      lastStoryText = storyTitle;
      storyBtn.textContent = storyTitle;
    } else if (storyHidden) {
      lastStoryText = '';
    }

    if ((hudTimer -= dt) <= 0) {
      hudTimer = 0.5;
      refreshHud();
      // Always render, even with no game yet: offline still shows the idle
      // bar with Play and the start hint.
      hud?.setGame(game, myId, (id) => remotes?.nameOf(id) ?? null, artLines());
    }
    adapt(frameMs);
    renderer.render(scene, camera);

    if (!logged) {
      logged = true;
      console.log(`[place:${place.id}] calls=${renderer.info.render.calls} triangles=${renderer.info.render.triangles}`);
    }
  }
  raf = requestAnimationFrame(frame);

  const onVis = (): void => {
    if (dead) return;
    if (!document.hidden && raf === 0) {
      clock.getDelta();
      frame();
    }
  };
  document.addEventListener('visibilitychange', onVis);

  // DEV-only probe for the e2e scripts (same pattern as __lonersPeerEmote).
  if (import.meta.env.DEV) {
    try {
      (window as unknown as { __lonersPlace?: unknown }).__lonersPlace = {
        state: () => player?.state() ?? null,
        game: () => game,
        myId: () => myId,
        arena: () => ({ running: roundRunning(), playing: amPlaying() }),
      };
    } catch { /* probe only */ }
  }

  return {
    dispose(): void {
      if (dead) return;
      dead = true;
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('loners:reveal', doReveal);
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', tapNearMarker);
      unsub?.();
      liveNet?.close();
      net = null;
      arrival.dispose();
      disposeArt();
      camera.remove(handG);
      handG.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m instanceof THREE.Mesh) {
          m.geometry.dispose();
          const mt = m.material as THREE.Material | THREE.Material[];
          if (Array.isArray(mt)) mt.forEach((x) => x.dispose());
          else mt.dispose();
        }
      });
      edgeFx.dispose();
      try { film?.dispose(); } catch { /* narration is decorative */ }
      film = null;
      remotes?.dispose();
      try { skytime?.dispose(); } catch { /* already gone */ }
      skytime = null;
      hud?.dispose();
      storyBtn.remove();
      if (player) {
        scene.remove(player.rig.root);
        player.dispose();
        player = null;
      }
      try { scenery.dispose(); } catch { /* already gone */ }
      overlay.remove();
      renderer.dispose();
      renderer.domElement.remove();
      el.style.position = prevPosition;
      try { audio.ambience('none'); } catch { /* sound is decorative */ }
    },
  };
};
