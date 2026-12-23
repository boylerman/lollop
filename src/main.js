import * as THREE from 'three';
import { EffectComposer } from './EffectComposer.js'; import { RenderPass } from './RenderPass.js'; import { UnrealBloomPass } from './UnrealBloomPass.js'; import { OutputPass } from './OutputPass.js'; import { ShaderPass } from './ShaderPass.js';
import { Course, cx, cxd, clamp, lerp } from './course.js';
import { Sim, pilot, FEVER, WINTER } from './sim.js'; import { plan } from './plan.js';
import { Quality } from './quality.js';
import { U, pal, patch } from './materials.js';
import { Island, part, merge } from './island.js';
import { Env } from './env.js'; import { Bird, Chick, CAST } from './bird.js'; import { Particles, Snow, Trail, Marker, Wisps, Gust, Storm, Stars } from './fx.js'; import { Sound } from './audio.js';

const $ = id => document.getElementById(id), show = (id, on) => $(id).classList.toggle('off', !on);
const touch = matchMedia('(pointer:coarse)').matches;
const auto = new URLSearchParams(location.search).has('auto');
const R = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
document.body.prepend(R.domElement); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = .86;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, .3, 1700);
function savedWho() { try { return localStorage.lollopWho; } catch {} }
let bird = new Bird(scene, savedWho());
const env = new Env(scene), fx = new Particles(scene), snow = new Snow(scene), marker = new Marker(scene), wisps = new Wisps(scene), gust = new Gust(scene), storm = new Storm(scene), stars = new Stars(scene), snd = new Sound();
const trails = [new Trail(scene, -1), new Trail(scene, 1)], world = new THREE.Group(); scene.add(world);
const comp = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .26, .7, .98);
const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uV: { value: 0 }, uF: { value: 0 }, uT: { value: 0 }, uA: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uV,uF,uT,uA; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  void main(){ vec2 d=vUv-vec2(.5,.52); float r=length(d*vec2(uA,1.)/max(uA*.62,1.)); vec3 c=vec3(0.); float w=0., j=h(vUv*913.+uT); for(int i=0;i<9;i++){ float k=(float(i)+j)/9.; vec2 q=vUv-d*k*uV*smoothstep(.38,.95,r)*.1; c+=texture2D(tDiffuse,q).rgb; w+=1.; } c/=w;
    float l=dot(c,vec3(.3,.59,.11)); c=max(mix(vec3(l),c,1.16),0.); c*=1.-smoothstep(.55,1.05,r)*.26;
    float fr=n(vUv*vec2(uA,1.)*9.)*.5+n(vUv*vec2(uA,1.)*26.)*.3+n(vUv*vec2(uA,1.)*70.)*.2; float e=smoothstep(.95-uF*.55,1.15-uF*.4,r+fr*.42); c=mix(c,vec3(.88,.95,1.),e*uF*.9);
    gl_FragColor=vec4(c,1.); }` });
// One infinite or NaN pixel would otherwise bloom into a screen-wide flare.
const clean = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: grade.material.vertexShader,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv; bool bad(vec3 c){ return any(isnan(c))||any(isinf(c))||max(c.r,max(c.g,c.b))>60.; }
  void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; if(bad(c)){ vec2 p=3./vec2(textureSize(tDiffuse,0)); c=texture2D(tDiffuse,vUv+p).rgb; if(bad(c)) c=texture2D(tDiffuse,vUv-p).rgb; if(bad(c)) c=vec3(.5); } gl_FragColor=vec4(clamp(c,0.,6.),1.); }` });
comp.addPass(new RenderPass(scene, cam)); comp.addPass(clean); comp.addPass(bloom); comp.addPass(new OutputPass()); comp.addPass(grade);
// Phones have small, very dense screens, so they get more pixels per point; big tablets are held to a sensible total.
const sharpest = Math.min(devicePixelRatio || 1, touch ? Math.min(2.6, Math.sqrt(3.4e6 / Math.max(innerWidth * innerHeight, 1))) : 1.75);
const quality = new Quality(sharpest, Math.min(sharpest, touch ? 1.3 : .9)); let ratio = quality.r;
function size() { const w = innerWidth, h = innerHeight; if (!w || !h) return; R.setPixelRatio(ratio); R.setSize(w, h, false); comp.setPixelRatio(ratio); comp.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); grade.uniforms.uA.value = w / h; fx.px.value = snow.u.uPx.value = h * ratio * .9; }
addEventListener('resize', size); size();

// ---- whale
const whale = new THREE.Group(); { const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45 }), { key: 'plain', snow: 0 }), S = new THREE.SphereGeometry(1, 32, 20), blue = '#5f95e0';
  whale.add(new THREE.Mesh(merge([part(S, blue, { s: [3.4, 2.5, 5.4] }), part(S, '#eaf4ff', { p: [0, -.5, -.5], s: [3.2, 2.2, 5.1] }), part(S, '#35589c', { p: [0, 2.35, .3], s: [.7, .2, .5] }), part(S, blue, { p: [0, .5, 5.6], s: [1, .8, 2.6], r: [.4, 0, 0] }), part(S, blue, { p: [1.6, 1.8, 7.9], s: [1.9, .25, 1], r: [.3, -.4, .2] }), part(S, blue, { p: [-1.6, 1.8, 7.9], s: [1.9, .25, 1], r: [.3, .4, -.2] }), part(S, blue, { p: [3.7, -.7, 0], s: [1.8, .25, 1], r: [0, -.4, -.4] }), part(S, blue, { p: [-3.7, -.7, 0], s: [1.8, .25, 1], r: [0, .4, .4] }), ...[-1, 1].flatMap(x => [part(S, '#1e1b33', { p: [x * 2.9, .35, -3], s: [.3, .38, .3] }), part(S, '#ffffff', { p: [x * 3.1, .5, -3.15], s: .1 }), part(S, '#ff9fb0', { p: [x * 2.95, -.3, -3.1], s: [.25, .2, .4] })])]), m)); whale.visible = false; scene.add(whale); }

// ---- run state
let course, sim, isles = new Map(), chicks = [], flock = [], hist = [], state = 'menu', G, T = 0, acc = 0, orbit = 1, camY = 20, shake = 0, kick = 0, fever = 0, whT = 9, tilt = 0;
let best = {}; try { best = JSON.parse(localStorage.lollop || '{}'); } catch {}
function isle(i) { if (!isles.has(i)) isles.set(i, new Island(course, i, world)); return isles.get(i); }
function reset(seed) {
  for (const x of isles.values()) x.dispose(); isles.clear(); for (const c of [...chicks, ...flock]) c.free(); chicks = []; flock = []; hist = [];
  course = new Course(seed); sim = new Sim(course); path = null; pathT = 0; G = { score: 0, perfect: 0, berries: 0, chain: 0, chainT: 0, tip: 0, sky: false, tops: 0, crossed: -1, bNow: 0, bTot: 0, bMax: 0, steps: 0 }; acc = 0; fever = 0; turn = 0; peek = 0; back = 0; glance = 0; flow = 1; sea = null; slide = ahead = 0; env.first = true; spawned.clear();
  isle(0).work(1e9); spawnChicks(isles.get(0)); env.update(0, 0, sim.s, sim.y, cam, 0, true); camY = sim.y;
}
const spawned = new Set();
function spawnChicks(I) { if (spawned.has(I.i)) return; spawned.add(I.i); for (const c of I.chicks) chicks.push(new Chick(scene, c.n, c.s, c.u, c.y)); }

// ---- input
const keys = new Set(); let ptr = null, pid = -1;
const HOLD = ['Space', 'ArrowDown', 'KeyS', 'Enter'];
addEventListener('keydown', e => { if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; } if (e.target.tagName === 'BUTTON' && ['Enter', 'Space'].includes(e.code)) { if (state === 'play') e.target.blur(); else return; }
  if (['Space', 'ArrowDown', 'ArrowUp'].includes(e.code)) e.preventDefault(); keys.add(e.code);
  if (picking) { const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code]; if (k) wear(CAST[(CAST.indexOf(bird.who) + k + CAST.length) % CAST.length].id, true); else if (['Enter', 'Space', 'Escape'].includes(e.code)) choose(false); return; }
  if (e.code === 'KeyM') mute(); if (e.code === 'KeyP' || e.code === 'Escape') pause(); else if (e.code === 'Space' || e.code === 'Enter') { if (state === 'menu' || (state === 'over' && G.overT > 1)) play(); else if (state === 'pause') pause(); } });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); ptr = null; fingers = 0; if (state === 'play' && !auto) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play' && !auto) pause(); });
// Fingers are read as touch events: cancelling the default stops Safari turning a long press into a gesture of its own.
let fingers = 0; const onButton = e => !!e.target.closest?.('button');
const touches = e => { fingers = [...e.touches].filter(t => !t.target.closest?.('button')).length; };
addEventListener('touchstart', e => { if (!onButton(e) && e.cancelable) e.preventDefault(); touches(e); }, { passive: false });
addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
for (const n of ['touchend', 'touchcancel']) addEventListener(n, touches);
addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' && !onButton(e)) { ptr = e.clientX; pid = e.pointerId; } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === pid) ptr = null; }); addEventListener('contextmenu', e => e.preventDefault());
const holding = () => fingers > 0 || ptr !== null || HOLD.some(k => keys.has(k));
// ---- looking back at winter. Holding Shift or the button whips the camera round and the game carries on.
// Once on every sea crossing it also turns by itself, slowly: the flight waits meanwhile, so that look never costs time or a landing. Over the sea nobody can tell:
// the island behind slides away, the waves roll by, and the island ahead closes in exactly as far as it was quietly set back.
const LOOK = { turn: 1.4, hold: 1.6, settle: .7, peek: .2 };
let lookHeld = false, peek = 0, turn = 0, back = 0, glance = 0, flow = 1, sea = null, slide = 0, ahead = 0;
$('lookb').onpointerdown = e => { e.preventDefault(); lookHeld = e.pointerId; };
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === lookHeld) lookHeld = false; });
function director(dt) {
  const playing = state === 'play', i = course.at(sim.s) - 1, past = i < 0 ? 0 : sim.s - course.island(i).s1; // metres beyond the last shore
  if (playing && sim.mode === 'fly' && !sim.ground && !sim.dead && G.crossed !== i && i >= 0 && past > (sim.gustT > 0 ? 45 : 24) && sim.s < course.island(i + 1).s0) { G.crossed = i; glance = LOOK.hold; snd.rumble(); pop(sim.s - sim.frost < 70 ? 'Winter is right behind you!' : 'Winter is coming!', '#cfe6ff', 46); }
  const want = playing && !sim.dead && glance > 0, held = playing && !sim.dead && (lookHeld !== false || keys.has('ShiftLeft') || keys.has('ShiftRight'));
  if (turn === 1) glance -= dt;
  turn = playing ? clamp(turn + (want ? dt : -dt) / LOOK.turn, 0, 1) : turn; const round = turn * turn * turn * (turn * (turn * 6 - 15) + 10);
  peek = playing ? clamp(peek + (held ? dt : -dt) / LOOK.peek, 0, 1) : peek; back = Math.max(round, peek * peek * (3 - 2 * peek));
  if (playing && !sea && (want || turn > 0) && flow === 1 && past > 20 && sim.s < course.island(i + 1).s0) sea = { i };
  flow = want || turn > 0 ? Math.max(0, flow - dt / .3) : Math.min(1, flow + dt / LOOK.settle); // eases back in, so there is time to line up
  if (!sea || !playing) return;
  const d = sim.vs * (1 - flow) * dt, rest = -sim.vs * (LOOK.turn * turn + LOOK.settle * (1 - flow) ** 2 / 2); // the way still to go before the flight resumes
  slide = turn > 0 || want ? slide + d : 0;
  if (round > .6) ahead = rest; else if (want) ahead = Math.min(ahead + d, Math.max(0, course.island(sea.i + 1).s0 - sim.s - 20)); else ahead = rest;
  if (flow === 1 && turn === 0 && !want) { sea = null; slide = ahead = 0; }
}
const shift = s => sea ? (s > sim.s ? ahead : slide) : 0; // how far something at s is drawn from its true place
const secs = t => t < 60 ? t.toFixed(1) + 's' : `${t / 60 | 0}:${(t % 60).toFixed(1).padStart(4, '0')}`;
function mute() { $('snd').style.opacity = snd.mute() ? 1 : .45; }
function play() { snd.start(); if (state === 'over') reset(1 + Math.random() * 1e6 | 0); state = 'play'; snd.play = 1; snd.fanfare(); show('menu', 0); show('over', 0); show('paused', 0); show('hud', 1); banner(pal(0).name, 'Island 1'); document.activeElement?.blur?.(); keys.clear(); }
function pause() { if (state === 'play') { state = 'pause'; snd.play = 0; show('paused', 1); } else if (state === 'pause') { state = 'play'; snd.play = 1; show('paused', 0); keys.clear(); } }
$('go').onclick = $('again').onclick = play; $('resume').onclick = $('pz').onclick = pause; $('snd').onclick = mute;
if (best.score) $('best').textContent = `Best: ${best.score.toLocaleString()} points, island ${best.isle}`;

// ---- choosing who flies
let picking = '';
function wear(id, say) {
  if (bird.who.id !== id) { bird.free(); bird = new Bird(scene, id); G.steps = 0; try { localStorage.lollopWho = id; } catch {} }
  const w = bird.who; snd.voice = w.voice; document.querySelectorAll('.choose use, #birdy use').forEach(u => u.setAttribute('href', '#f-' + w.id));
  $('who').textContent = w.line; for (const b of $('cast').children) { const on = b.dataset.id === w.id; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; if (on && say) b.focus({ preventScroll: true }); }
  if (say) { bird.flapT = .9; bird.squash(-4); snd.start(); snd.cheer(2); }
}
function choose(open) { if (open) picking = state; show(picking, !open); show('pick', open); if (open) wear(bird.who.id, false); else picking = ''; }
for (const w of CAST) { const b = document.createElement('button'); b.dataset.id = w.id; b.setAttribute('role', 'radio'); b.innerHTML = `<svg viewBox="-20 -20 40 40"><use href="#f-${w.id}" x="-20" y="-20" width="40" height="40"/></svg>${w.name}<small>${w.kind}</small>`; b.onclick = () => wear(w.id, true); $('cast').append(b); }
document.querySelectorAll('.choose').forEach(b => b.onclick = () => choose(true)); $('picked').onclick = () => choose(false);

// ---- juice
let nPop = 0; function pop(txt, col = '#fff', px = 40) { const d = document.createElement('div'); d.className = 'pop'; d.textContent = txt; d.style.cssText = `color:${col};font-size:${px}px;top:${(nPop++ % 3) * 78}px`; while ($('pops').children.length > 2) $('pops').firstChild.remove(); $('pops').append(d); setTimeout(() => d.remove(), 1200); }
let bt; function banner(a, b) { const e = $('banner'); e.textContent = a; const s = document.createElement('small'); s.textContent = b; e.append(s); e.classList.add('on'); clearTimeout(bt); bt = setTimeout(() => e.classList.remove('on'), 2600); }
const mult = () => 1 + flock.length;
const WORDS = ['Smooth!', 'Silky!', 'Buttery!', 'Dreamy!', 'Unreal!'];
function events(p) {
  for (const e of sim.ev) {
    if (e.t === 'land') {
      const col = pal(sim.isle).grass.map(c => '#' + c.getHexString());
      if (e.q === 'perfect') { G.perfect++; const pts = 50 * Math.min(e.streak, 10) * mult(); G.score += pts; pop(`${WORDS[Math.min(e.streak, 5) - 1]} +${pts}`, '#ffd43b', 36 + Math.min(e.streak, 6) * 4); snd.perfect(e.streak); snd.cheer(Math.min(e.streak + 1, 4)); snd.peeps(flock.length); bird.flapT = .35; kick = 1; bird.squash(3.2); fx.emit(40, p, { c: ['#fff3b0', '#ffd43b', '#ffffff'], v: 9, dir: { x: 0, y: 5, z: -sim.vs * .55 }, life: .8, size: .5, glow: 1.6 });
        }
      else if (e.q === 'good') { snd.cheer(0); bird.squash(4); fx.emit(16, p, { c: col, v: 6, dir: { x: 0, y: 4, z: -sim.vs * .4 }, life: .7, size: .45 }); }
      else { bird.squash(6.5); shake = .6; snd.rough(); fx.emit(26, p, { c: [...col, '#c9a27a'], v: 8, dir: { x: 0, y: 5, z: -sim.vs * .2 }, life: .8, size: .6 }); fx.emit(5, p, { c: bird.who.feather, v: 4, dir: { x: 0, y: 4, z: 0 }, g: 1.5, drag: 2, life: 1.6, size: .4 }); }
      G.sky = false;
    } else if (e.t === 'launch') { if (e.v > 30) { bird.flapT = .5; if (e.v > 44) snd.whee(); if (e.v > 50 && Math.random() < .6) bird.trick(); } }
    else if (e.t === 'boost') { G.bNow = 0; stars.burst(26, p, sim.vs); snd.boost(); snd.cheer(3); kick = 1.6; bird.trick(); setTimeout(() => pop('Boost!', '#7ff5e6', 78), 250); fx.emit(90, p, { c: ['#7ff5e6', '#ffffff', '#ffd43b'], v: 10, dir: { x: 0, y: 2, z: -sim.vs * .4 }, g: 2, life: 1, size: .5, glow: 1.6 }); }
    else if (e.t === 'boostEnd') { stars.burst(16, p, sim.vs); snd.fizzle(); pop(`Boost over: ${secs(G.bNow)}`, '#ffd9d0', 38); }
    else if (e.t === 'gust') { snd.gust(); bird.flapT = 1.2; pop('Up you go!', '#d6fff6', 50); fx.emit(70, p, { c: ['#ffffff', '#cffff2', '#a7e36a'], v: 7, dir: { x: 0, y: 16, z: -sim.vs }, g: 1, drag: .8, life: 1.6, size: .4, spread: 5 }); }
    else if (e.t === 'splash') { snd.splash(); whT = 0; whale.visible = true; whale.userData.s = sim.s; whale.userData.u = sim.u; setTimeout(() => snd.whale(), 200); fx.emit(110, p, { c: ['#ffffff', '#bff2f2', '#7fd9e8'], v: 11, dir: { x: 0, y: 9, z: 0 }, g: 20, life: 1.1, size: .75 }); pop('Whale to the rescue!', '#bfeaff', 40); }
    else if (e.t === 'spout') { snd.splash(); snd.whee(); bird.trick(); bird.flapT = 1; shake = .5; fx.emit(180, p, { c: ['#ffffff', '#cdf6f8'], v: 5, dir: { x: 0, y: 24, z: -10 }, g: 22, drag: .4, life: 1.4, size: .8, spread: 2 }); }
    else if (e.t === 'island') { banner(pal(e.i).name, `Island ${e.i + 1}`); snd.fanfare(); const pts = 500 * e.i * mult(); G.score += pts; fx.emit(90, p, { c: ['#ffd43b', '#ff7d9c', '#7ff5e6', '#ffffff'], v: 13, dir: { x: 0, y: 6, z: -sim.vs }, g: 7, life: 1.7, size: .55 }); }
    else if (e.t === 'dead') { state = 'over'; G.overT = 0; snd.play = 0; snd.fever = 0; snd.over(); show('hud', 0); show('tip', 0); const sc = Math.round(G.score), rec = !auto && sc > (best.score || 0); if (rec) { best = { score: sc, isle: sim.isle + 1 }; try { localStorage.lollop = JSON.stringify(best); } catch {} }
      $('res').innerHTML = `<b>${sc.toLocaleString()}</b>${rec ? 'A new best!<br>' : `Best ${(best.score || 0).toLocaleString()}<br>`}${pal(sim.isle).name}, island ${sim.isle + 1}<br>${Math.round(sim.s).toLocaleString()} m, ${G.perfect} perfect landings, ${flock.length} chick${flock.length === 1 ? '' : 's'}${G.bTot ? `<br>${secs(G.bTot)} boosting, longest ${secs(G.bMax)}` : ''}`; setTimeout(() => show('over', 1), 900); }
  }
  sim.ev = [];
}
function collect(dt, p) {
  G.chainT -= dt; if (G.chainT < 0) G.chain = 0;
  for (const I of isles.values()) {
    if (!I.bm || Math.abs(I.I.start + 600 - sim.s) > 1500) continue;
    for (const b of I.berries) if (!b.got) { const ds = b.s - sim.s; if (ds > 3 || ds < -4) continue; if (Math.abs(b.u - sim.u) < 3.6 && Math.abs(b.y - sim.y - 1) < 4) { b.got = 1; I.take(I.bm, b.id); G.berries++; G.score += 10 * mult(); sim.frost -= WINTER.berry; snd.berry(G.chain++); G.chainT = 1.2; fx.emit(9, { x: cx(b.s) + b.u, y: b.y, z: -b.s }, { c: ['#ffd43b', '#ff9a2e', '#fff'], v: 5, dir: { x: 0, y: 2, z: -sim.vs * .8 }, g: 4, life: .6, size: .4, glow: 1.7 }); } }
    for (const b of I.dands) if (!b.got && Math.abs(b.s - sim.s) < 3 && Math.abs(b.u - sim.u) < 3.4 && sim.y - b.y < 4.6) { b.got = 1; I.take(I.dm, b.id); sim.shove(9); kick = 1.3; snd.puff(); pop('Puff!', '#fff', 46); fx.emit(90, { x: p.x, y: p.y + 1, z: p.z }, { c: ['#ffffff', '#fff6e0'], v: 9, dir: { x: 0, y: 3, z: -sim.vs * .9 }, g: -.6, drag: 1.6, life: 2.2, size: .42 }); }
  }
  chicks = chicks.filter(c => { const near = c.s - sim.s < 26 && c.s - sim.s > -4; if (near) { const k = Math.min(1, dt * 5); c.u += clamp(sim.u - c.u, -5, 5) * k; c.y += clamp(sim.y + 1 - c.y, -14, 14) * k; }
    if (Math.abs(c.s - sim.s) < 4 && Math.abs(c.u - sim.u) < 4.4 && Math.abs(c.y - sim.y - 1) < 8) { c.got = true; flock.push(c); sim.frost -= WINTER.chick; snd.chick(); pop(`A friend! ×${mult()}`, '#ffb3d1', 50); fx.emit(40, c.g.position, { c: ['#fff', '#bff', '#fcf'], v: 8, dir: { x: 0, y: 2, z: -sim.vs * .8 }, g: 2, life: .9, size: .4, glow: 1.3 }); return false; } if (c.s < sim.s - 60) { c.free(); return false; } return true; });
}
// ---- guiding wind: follows the player's real flight, and re-plans when they stray from it
let path = null, pathT = 0, side = 0;
const guiding = () => sim.isle === 0 && !sim.dead && sim.mode === 'fly';
function pathAt(s) { let i = 0; while (i < path.length - 2 && path[i + 1].s <= s) i++; return i; }
function guide(dt, hold) {
  pathT -= dt; if (!guiding()) { path = null; return; }
  if (path) {
    const i = pathAt(sim.s), a = path[i], b = path[i + 1], k = clamp((sim.s - a.s) / Math.max(b.s - a.s, .1), 0, 1);
    const off = Math.abs(lerp(a.y, b.y, k) - sim.y) > 3.5 || Math.abs(lerp(a.vs, b.vs, k) - sim.vs) > 7;
    if (off && pathT <= 0) path = null;
    else if (!off && path.length - i < 34) { const e = path[path.length - 1], more = plan(e.q, e.hold, 3.5); path = path.slice(Math.max(0, i - 3)).concat(more.slice(1)); wisps.set(path); }
  }
  if (!path) { path = plan(sim, hold); pathT = .5; wisps.set(path); wisps.u.uA.value *= .25; }
}
function tips() {
  let t = '';
  if (path) { // the key press due about now, with a little warning for human reactions
    const i = pathAt(sim.s + sim.vs * .16), want = path[Math.min(i + 1, path.length - 1)].hold, h = holding();
    t = sim.t < 3.5 && !want ? 'Follow the wind' : want ? (h ? 'Gold wind: <b>keep holding</b>' : 'Gold wind: <b>hold</b> to dive!') : h ? 'Blue wind: <b>let go</b> to soar!' : sim.overSea && !sim.ground ? 'Glide across the sea' : 'Blue wind: soar…'; }
  else if (sim.isle === 1 && G.solo !== -1) { G.solo = (G.solo || 0) + 1 / 60; if (G.solo > 9) G.solo = -1; const p = sim.ground ? null : sim.predict(); t = p && p.q === 'perfect' && !holding() ? 'Gold ring: <b>hold</b> to land it!' : 'On your own now: <b>dive</b> when the ring turns gold'; }
  if (sim.warmth < .95 && sim.frost > sim.s) t = '<b>Brrr!</b> Outrun the snow!';
  if (t && $('tip').innerHTML !== t) $('tip').innerHTML = t; show('tip', !!t);
}
// ---- frame
const cv = new THREE.Vector3(), look = new THREE.Vector3(), lookS = new THREE.Vector3(), tip = new THREE.Vector3(); let snap = true;
function frame(dt, draw = true) {
  director(dt); const drift = state === 'play' ? sim.vs * (1 - flow) * dt : 0; // while the flight stands still, the air keeps streaming past
  T += dt; const playing = state === 'play'; let hold = false;
  if (playing) {
    acc += dt * flow;
    while (acc >= 1 / 120) { hold = auto ? pilot(sim) : holding(); sim.held = hold; const s0 = sim.s; sim.step(1 / 120, hold); if (sim.boost) { G.bNow += 1 / 120; G.bTot += 1 / 120; G.bMax = Math.max(G.bMax, G.bNow); } G.score += (sim.s - s0) * .5 * mult(); acc -= 1 / 120; if (sim.dead) break; }
  }
  if (sim.dead) sim.y = Math.max(course.h(sim.s), 0, sim.y - 16 * dt);
  const I0 = course.at(sim.s);
  for (const [k, I] of isles) if (k < I0 - 1) { I.dispose(); isles.delete(k); }
  if (state !== 'menu' || T > 1) { const n = isle(I0); if (!n.ready) n.work(1e9); const m = isle(I0 + 1); if (!m.ready) m.work(state === 'menu' ? 8 : 3); spawnChicks(n); if (m.ready) spawnChicks(m); }
  const e = sim.dead || !playing ? 0 : acc, s = sim.s + sim.vs * e; let y = Math.max(sim.y + sim.vy * e, sim.mode === 'whale' ? -9 : course.h(s)); if (sea) y += Math.sin(T * 2.4) * .7 * (1 - flow); const u = sim.u + sim.vu * e;
  const f = sim.boost; fever += ((f ? 1 : 0) - fever) * Math.min(1, dt * 4); snd.fever = f ? 1 : 0;
  const p = tip.set(cx(s) + u, y + .4, -s).clone();
  bird.cold = state === 'over' ? 1 : 0;
  const vs = playing || state === 'pause' ? sim.vs : 0;
  bird.update(dt, T, { s, y, u, vs, vy: sim.vy, vu: sim.vu, ground: sim.ground || !!sim.dead, hold, slope: course.slope(s), course, scared: back > .4, walk: playing && sim.mode === 'fly' && !sim.dead, menu: state === 'menu' || state === 'over' });
  if (playing) { events(p); collect(dt, p); if (!sim.dead) { guide(dt * flow, hold); if (flow > .3 && back < .5) tips(); else show('tip', 0); } }
  wisps.update(dt, T, s, u, playing && !!path && back < .3 && Math.abs(ahead) < 12, sim.vs);
  if (bird.steps !== G.steps) { G.steps = bird.steps; if (playing && sim.ground) { snd.patter(bird.steps); fx.emit(4, { x: p.x, y: y + .2, z: p.z + .5 }, { c: [...pal(sim.isle).grass.map(c => '#' + c.getHexString()), '#fff6e0'], v: 2.2, dir: { x: 0, y: 3, z: -sim.vs * .35 }, life: .5, size: .34, spread: .7 }); if (course.slope(s) > .2 && sim.speed < 19) fx.emit(1, { x: p.x + (bird.steps % 2 ? .8 : -.8), y: y + 2.7, z: p.z }, { c: '#bfeeff', v: 1.5, dir: { x: 0, y: 4, z: -sim.vs * .7 }, g: 12, life: .7, size: .4, spread: .2 }); } }
  if (playing && !G.sky && sim.y > 50) { G.sky = true; const pts = 100 * mult(); G.score += pts; pop(`Cloud kiss! +${pts}`, '#fff', 42); snd.puff(); fx.emit(60, p, { c: '#ffffff', v: 6, dir: { x: 0, y: 0, z: -sim.vs * .7 }, g: 0, drag: 1.5, life: 1.3, size: 2, spread: 5, a: .5 }); }
  if (playing && sim.ground && sim.speed > 24 && sim.mode === 'fly' && Math.random() < dt * 45) fx.emit(1, p, { c: pal(sim.isle).grass.map(c => '#' + c.getHexString()), v: 2.5, dir: { x: 0, y: 4, z: -sim.vs * .3 }, life: .6, size: .32 });
  if (playing && fever > .5 && !sim.boost && Math.random() < dt * 60) fx.emit(1, p, { c: ['#ffd43b', '#7ff5e6', '#ff9fd0'], v: 2, dir: { x: 0, y: 1, z: -sim.vs * .5 }, g: 1, life: .9, size: .4, spread: 2, glow: 1.6 });
  // flock follows in the bird's wake
  if (state === 'over') flock.forEach((c, i) => { const cy = Math.atan(cxd(s)) + 2.62, a = -cy + Math.PI + (i % 2 ? 1 : -1) * (.35 + (i >> 1) * .62); c.update(dt, T, { p: cv.set(p.x + Math.sin(a) * (2.4 + (i >> 2)), y + .55 + Math.abs(Math.sin(T * 4 + i)) * .2, p.z + Math.cos(a) * (2.4 + (i >> 2))).clone(), pitch: 0, yaw: Math.PI - cy }); });
  else { hist.unshift({ x: p.x, y, z: p.z }); if (hist.length > 200) hist.pop(); let j = 0; flock.forEach((c, i) => { const want = 3.2 + i * 1.5; while (j < hist.length - 1 && hist[j].z - p.z < want) j++; const q = hist[j], side = (i % 2 ? 1 : -1) * (1.5 + (i % 3) * .5); const z = p.z + want; c.update(dt, T, { p: cv.set(q.x + side, Math.max(q.y, course.h(-z)) + 1 + Math.sin(T * 4 + i) * .3, z).clone(), pitch: bird.pitch, yaw: bird.yaw }); }); }
  for (const c of chicks) { c.update(dt, T); c.g.position.z += shift(c.s); }
  for (const i of isles.values()) { i.update(T, s); i.slide(sea ? (i.i > sea.i ? ahead : slide) : 0); }
  // whale
  whT += dt * flow; if (whale.visible) { const w = whale.userData; if (whT < 1.25) w.u = sim.u; const up = whT < 1.25 ? sim.y - 2.2 : 2 - (whT - 1.25) * 6; const ws = w.s + Math.min(whT, 1.25) * 6; whale.position.set(cx(ws) + w.u, up, -ws); whale.rotation.set(whT < 1.25 ? .12 : .12 + (whT - 1.25) * .25, -Math.atan(cxd(ws)), 0); if (whT > 3.5) whale.visible = false; if (Math.random() < .5 && whT < 2.4) fx.emit(3, { x: whale.position.x, y: .4, z: whale.position.z }, { c: '#ffffff', v: 6, dir: { x: 0, y: 3, z: 0 }, g: 12, life: .8, size: .7, spread: 8 }); }
  // weather
  U.uTime.value = T; U.uBird.value.set(p.x, y, p.z); U.uFrost.value = state === 'menu' ? sim.s - 400 : sim.frost;
  const near = state === 'menu' ? 0 : clamp(1 - (sim.s - sim.frost) / 95, 0, 1), chill = state === 'menu' ? 0 : 1 - sim.warmth; snow.u.uT.value = T; snow.u.uA.value += (near * .95 - snow.u.uA.value) * Math.min(1, dt * 3);
  env.update(dt, sim.isle, s, y, cam, Math.max(near * .5, chill), false, drift);
  const showMark = back < .3 && Math.abs(ahead) < 1 && playing && !path && !sim.ground && sim.air > .12 && sim.mode === 'fly'; marker.update(T, showMark ? sim.predict() : null, u, showMark, sim, course);
  for (const t of trails) { cv.set(t.x * 1.9, .2, .6).applyMatrix4(bird.g.matrixWorld); t.update(cv, p, drift, clamp((sim.speed - 28) / 26, 0, .32) * (playing ? 1 : 0) + fever * .35, fever, T); }
  gust.update(dt, T, course, sim);
  for (const q of env.clouds) q.m.visible = back < .5; // keep the view of the storm clear
  storm.update(T, sim.frost, course, cam, state !== 'menu' && state !== 'over' && back > .01, slide); snd.storm(playing ? clamp(1 - (sim.s - sim.frost) / 110, 0, 1) * .8 + back * .3 : 0);
  if (playing && (sim.boost || sim.gustT > 0) && Math.random() < dt * 80) fx.emit(1, p, { c: sim.boost ? ['#ffe45c', '#ffd43b', '#fff'] : ['#ffffff', '#cffff2', '#a7e36a'], v: 3, dir: { x: 0, y: sim.gustT > 0 ? 9 : 1, z: -sim.vs * .55 }, g: 1, life: .9, size: .45, spread: 2.5, glow: 1.4 });
  stars.update(dt, drift, T, cv.set(p.x, y + 1.2, p.z), sim.vs, playing || state === 'pause' ? fever : 0, sim.boost && playing, cam, back);
  // camera (during a look-back it follows tightly, so it swings round the bird instead of cutting past it)
  const grip = 9 + 500 * Math.min(1, Math.max(turn, peek) * 6);
  const dl = snap ? 1 : 1 - Math.exp(-dt * 2.3), sp = playing ? sim.speed : 0; orbit += ((playing || state === 'pause' ? 0 : 1) - orbit) * dl; const o = orbit, ang = o * (2.62 + Math.sin(T * .25) * .2) - side * (1 - o) * (1 - back) + back * (1 - o) * lerp(2.95, 2.72, clamp((cam.aspect - .55) / .5, 0, 1)); side += ((sim.isle === 0 && state !== 'menu' ? .62 * clamp(cam.aspect * .8, .4, 1) : 0) - side) * Math.min(1, dt * 1.1);
  camY += (y - camY) * (snap ? 1 : 1 - Math.exp(-dt * (sim.ground ? 11 : 8))); kick = Math.max(0, kick - dt * 1.6); shake = Math.max(0, shake - dt * 1.8);
  const wide = clamp((cam.aspect - .9) * 1.55, 0, 1.15), alt = Math.max(0, y - Math.max(course.h(s), 0)), dist = lerp(lerp(15.5 + sp * .06 + alt * .08, 11 + (1 - wide) * 4, back), 7.4 + (1 - Math.min(wide, 1)) * 2.6, o), hh = lerp(lerp(7.4 + alt * .07, 2.6, back), 1.7, o), yaw = Math.atan(cxd(s)) + ang;
  cv.set(p.x - u * .35 * (1 - o) - Math.sin(yaw) * dist, camY + 1 + hh, p.z + Math.cos(yaw) * dist);
  let need = -99; for (const k of [0, .35, .7]) { const zz = lerp(cv.z, p.z, k), xx = lerp(cv.x, p.x, k), g = Math.max(course.h3(-zz, xx - cx(-zz)), .4); need = Math.max(need, g + 2.6 - k * 1.5); } if (cv.y < need) cv.y = need;
  if (snap) cam.position.copy(cv); else { cam.position.x += (cv.x - cam.position.x) * (1 - Math.exp(-dt * grip)); cam.position.z = cv.z; cam.position.y += (cv.y - cam.position.y) * (1 - Math.exp(-dt * (12 + 18 * peek))); }
  const a0 = Math.atan2(cx(s + 17) - cx(s), 17), a1 = Math.PI - Math.atan2(cx(s - 30) - cx(s), 30), aim = lerp(a0, a1, back), la = lerp(17, 30, back) * (1 - o); // the aim point circles the bird
  look.set(cx(s) + Math.sin(aim) * la + side * 3 * (1 - o) * (1 - back) + u * lerp(.6, 1, o) - o * 2.5 * wide * Math.cos(yaw), lerp(lerp(camY - .6 + clamp((course.h(s + 34) - camY) * .1, -3, 2), camY + 7, back), y + 1.7 - (1 - Math.min(wide, 1)) * 1.3, o), p.z - Math.cos(aim) * la - o * 2.5 * wide * Math.sin(yaw)); if (snap) lookS.copy(look); lookS.x = lerp(lookS.x, look.x, 1 - Math.exp(-dt * grip)); lookS.y = lerp(lookS.y, look.y, 1 - Math.exp(-dt * (9 + 20 * peek))); lookS.z = look.z; cam.lookAt(lookS);
  tilt += (-sim.vu * .006 * (1 - o) - tilt) * Math.min(1, dt * 5); cam.rotateZ(tilt); if (shake > 0) { cam.rotateX(Math.sin(T * 71) * shake * .012); cam.rotateZ(Math.sin(T * 57) * shake * .012); }
  const fov = lerp(56 + clamp(sp - 20, 0, 60) * .3 + kick * 7 + (sim.boostT > 0 ? 8 : sim.boost ? 4 : 0), 42, o); cam.fov += (fov - cam.fov) * (snap ? 1 : Math.min(1, dt * 5)); cam.updateProjectionMatrix(); snap = false; cam.updateMatrixWorld();
  env.sky.position.set(0, 0, 0); fx.update(dt, p, drift); snd.wind(playing ? sim.speed : 0, playing ? 1 : 0);
  grade.uniforms.uV.value = (clamp((sp - 34) / 45, 0, 1) * .8 + kick * .4) * (1 - back); grade.uniforms.uF.value += ((state === 'over' ? .22 : chill * .8) - grade.uniforms.uF.value) * Math.min(1, dt * 3); grade.uniforms.uT.value = T % 7;
  if (playing) { $('score').textContent = Math.round(G.score).toLocaleString(); $('sub').textContent = `${Math.round(sim.s).toLocaleString()} m` + (flock.length ? `  ·  ×${mult()} flock` : ''); const g = clamp((sim.s - sim.frost) / WINTER.lead(sim.isle), 0, 1), w = (1 - g) * 100 + '%'; $('cold').style.width = w; $('flake').style.left = w; $('chase').classList.toggle('warn', g < .22); show('boost', G.bTot > 0); $('boost').classList.toggle('on', sim.boost); $('bnow').textContent = sim.boost ? 'Boost ' + secs(G.bNow) : ''; $('btot').textContent = 'Total boost ' + secs(G.bTot); [...$('dots').children].forEach((d, i) => d.classList.toggle('on', sim.boost || sim.streak > i)); }
  if (state === 'over') G.overT += dt;
  if (draw) comp.render(dt);
}
let last = 0;
function loop(t) { requestAnimationFrame(loop); const ms = t - last; last = t; const dt = clamp(ms / 1000, .001, .05); if (state === 'pause') { comp.render(dt); return; } frame(dt);
  if (T > 3 && quality.tick(ms)) { ratio = quality.r; size(); } }
reset(7); wear(bird.who.id, false); frame(1 / 60); $('load').classList.add('off'); setTimeout(() => $('load').remove(), 700);
window.lollop = { get sim() { return sim; }, get state() { return state; }, frame, cam, isles, play, R, get ratio() { return ratio; }, get G() { return G; }, get flock() { return flock; }, get bird() { return bird; } };
if (auto) play(); requestAnimationFrame(loop);
