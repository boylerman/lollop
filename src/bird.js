import * as THREE from 'three';
import { cx, cxd, clamp, lerp, smooth } from './course.js';
import { patch } from './materials.js';
import { part, merge } from './island.js';

const damp = (a, b, r, dt) => lerp(a, b, 1 - Math.exp(-r * dt));
function furGeo(r, sc, colour) {
  const g = new THREE.SphereGeometry(r, 48, 32); g.scale(...sc); g.computeVertexNormals();
  const p = g.attributes.position, c = new Float32Array(p.count * 3), v = new THREE.Vector3(), o = new THREE.Color();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).divideScalar(r); colour(v, o); c.set([o.r, o.g, o.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
// Shell fur: many thin copies of the skin, each keeping fewer strands than the one below.
function furry(geo, len, shells, dens) {
  const G = new THREE.Group();
  for (let i = 0; i <= shells; i++) {
    const h = { value: i / shells };
    const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), { key: `fur${len}-${dens}`, snow: 0, uniforms: { uSh: h },
      vertPars: 'uniform float uSh; varying vec3 vL;', begin: `vL=normalize(position); vec3 transformed=position+normal*uSh*${len.toFixed(3)}; transformed+=vec3(0.,-.25,.55)*uSh*uSh*${len.toFixed(3)};`,
      fragPars: 'uniform float uSh; varying vec3 vL;',
      frag: `if(uSh>0.){ vec3 q=vL*${dens.toFixed(1)}; vec3 id=floor(q); float r=h21(id.xy+id.z*17.3); if(r<uSh||length(fract(q)-.5)>.72*(1.-uSh*.75)) discard; }
        diffuseColor.rgb*=mix(.7,1.12,uSh);` });
    const k = new THREE.Mesh(geo, m); k.castShadow = i === 0; k.receiveShadow = i % 3 === 0; G.add(k);
  }
  return G;
}
const mat = (color, o = {}) => patch(new THREE.MeshStandardMaterial({ color, roughness: .6, ...o }), { key: 'plain', snow: 0 });
const vmat = () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide }), { key: 'plain', snow: 0 });
const ball = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
const add = (g, geo, m, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) => { const x = new THREE.Mesh(geo, m); x.position.set(...p); x.scale.set(...s); x.rotation.set(...r); x.castShadow = true; g.add(x); return x; };

function wingGeo(a, b, k = 1) { // outward along +x
  const p = [part(ball(.42), a, { p: [.3, 0, 0], s: [1.25, .5, 1.25] })];
  [[1.5, .30], [1.36, .02], [1.14, -.26], [.9, -.52]].forEach(([l, z], i) => p.push(part(ball(.5, 14, 10), i % 2 ? b : a, { p: [.42 + l * .42, -.02 * i, -z * .75 + .02], r: [0, z * .55 - .05, 0], s: [l, .2, .62] })));
  const g = merge(p); g.scale(k, k, k); return g;
}
export class Bird {
  constructor(scene) {
    this.g = new THREE.Group(); this.g.rotation.order = 'YXZ'; scene.add(this.g); this.b = new THREE.Group(); this.g.add(this.b);
    const A = new THREE.Color('#ff7350'), B = new THREE.Color('#fff0d8'), D = new THREE.Color('#e8503f');
    this.b.add(furry(furGeo(1.05, [1, .94, 1.08], (v, o) => o.copy(A).lerp(D, clamp(v.z * .5 + v.y * .3, 0, .6)).lerp(B, clamp((-v.y * 1.2 - v.z * .55 - .18) * 4, 0, 1))), .17, 16, 27));
    const H = this.head = new THREE.Group(); H.position.set(0, 1.02, -.42); this.b.add(H);
    H.add(furry(furGeo(.78, [1.04, .95, 1], (v, o) => { const f = Math.hypot(Math.abs(v.x) - .34, v.y + .08) - .46; o.copy(A).lerp(D, clamp(v.y * .5, 0, .4)).lerp(B, v.z < 0 ? clamp(-f * 7, 0, 1) : 0); }), .12, 13, 23));
    const ink = mat('#2a1d2e', { roughness: .15 }), white = mat('#ffffff', { roughness: .2, emissive: '#ffffff', emissiveIntensity: .4 }), beak = mat('#ffb32c', { roughness: .4 }), pink = mat('#ff8f9c', { roughness: 1 });
    this.eyes = [];
    for (const x of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(x * .34, .06, -.76); H.add(e); this.eyes.push(e);
      add(e, ball(.18), ink, [0, 0, 0], [1, 1.25, .6]); add(e, ball(.065), white, [-.05, .09, -.1]); add(e, ball(.032), white, [.06, -.07, -.1]);
      add(H, ball(.15), pink, [x * .57, -.2, -.64], [1.1, .7, .5]);
    }
    add(H, new THREE.ConeGeometry(.17, .36, 14).rotateX(-Math.PI / 2), beak, [0, -.1, -.98], [1.2, .8, 1]); 
    // goggles pushed up on the forehead, strap round the back
    const brass = mat('#d99a3a', { metalness: .5, roughness: .3 }), strap = mat('#7a4a35'), glass = mat('#7fe0f0', { roughness: .08, metalness: .2, emissive: '#2fa8c8', emissiveIntensity: .25 });
    const gg = new THREE.Group(); gg.position.set(0, .3, 0); gg.rotation.x = .38; H.add(gg);
    add(gg, new THREE.TorusGeometry(.8, .085, 10, 48).rotateX(Math.PI / 2), strap, [0, 0, 0], [1.02, 1.6, 1]);
    for (const x of [-1, 1]) { add(gg, new THREE.TorusGeometry(.22, .07, 10, 24), brass, [x * .27, .02, -.84], [1, 1, 1], [0, x * .25, 0]); add(gg, ball(.2), glass, [x * .27, .02, -.82], [1, 1, .4], [0, x * .25, 0]); }
    // crest
    this.crest = new THREE.Group(); this.crest.position.set(0, .74, .05); H.add(this.crest);
    [[0, .62, 0], [-.17, .46, .3], [.17, .46, -.3]].forEach(([x, l, r]) => add(this.crest, ball(.3, 14, 10).translate(0, .26, 0), mat('#ffd23f'), [x * .5, 0, 0], [.42, l * 2.1, .42], [.35, 0, r]));
    // wings, tail, feet
    const wg = wingGeo('#e8503f', '#ffc24a'), wm = vmat(); this.w = [];
    for (const x of [1, -1]) { const s = new THREE.Group(); s.scale.x = x; s.position.set(x * .8, .22, 0); const w = new THREE.Mesh(wg, wm); w.castShadow = true; w.rotation.order = 'YZX'; s.add(w); this.b.add(s); this.w.push(w); }
    this.tail = new THREE.Group(); this.tail.position.set(0, .1, .95); this.b.add(this.tail);
    [-1, 0, 1].forEach(k => add(this.tail, ball(.3, 14, 10).translate(0, 0, .28), mat(k ? '#ffc24a' : '#e8503f'), [k * .12, 0, 0], [.75, .3, 1.7], [.35, k * .42, 0]));
    this.legs = [-1, 1].map(x => { const h = new THREE.Group(); h.position.set(x * .42, -.78, .08); this.b.add(h);
      const shin = add(h, new THREE.CylinderGeometry(.1, .12, 1, 10).translate(0, -.5, 0), beak), foot = new THREE.Group(); h.add(foot);
      for (const k of [-1, 0, 1]) add(foot, ball(.17, 12, 8), beak, [k * .15, 0, -.2], [.8, .6, 2.1], [0, -k * .45, 0]); add(foot, ball(.16, 12, 8), beak, [0, .02, .06]);
      return { h, shin, foot }; });
    this.run = 0; this.ph = 0; this.steps = 0;
    // scarf
    const wool = mat('#2ec4b6', { roughness: 1 }), wool2 = mat('#fff3dc', { roughness: 1 });
    add(this.b, new THREE.TorusGeometry(.8, .25, 14, 40).rotateX(Math.PI / 2), wool, [0, .52, -.22], [1.06, 1, 1.04], [-.32, 0, 0]);
    add(this.b, ball(.3), wool2, [.3, .66, .66]);
    this.scarves = [0, 1].map(k => {
      const N = 15, g = new THREE.BufferGeometry(), idx = [], col = []; const a = new THREE.Color('#2ec4b6'), b = new THREE.Color('#fff3dc');
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 12), 3)); // duplicated rows give crisp stripes
      for (let i = 0; i < N; i++) for (let d = 0; d < 2; d++) { const c = ((d ? i : i - 1) % 3 === 1) ? b : a; col.push(c.r, c.g, c.b, c.r, c.g, c.b); }
      for (let i = 0; i < N - 1; i++) { const q = i * 4 + 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
      const m = new THREE.Mesh(g, vmat()); m.castShadow = true; m.frustumCulled = false; scene.add(m);
      return { m, N, k, p: Array.from({ length: N }, () => new THREE.Vector3()), v: Array.from({ length: N }, () => new THREE.Vector3()), init: false };
    });
    this.sq = 0; this.sv = 0; this.pitch = 0; this.roll = 0; this.yaw = 0; this.sweep = 0; this.flap = 0; this.spinT = 0; this.flapT = 0; this.blink = 2; this.cold = 0;
  }
  squash(v) { this.sv -= v; }
  trick() { if (this.spinT <= 0) this.spinT = 1; }
  update(dt, t, st) { // st: s,y,u,vs,vy,vu,ground,hold,slope,course,cold,menu
    const g = this.g; g.position.set(cx(st.s) + st.u, st.y + 1.16, -st.s);
    const dive = st.hold && !st.ground;
    const target = st.ground ? Math.atan(st.slope) : clamp(Math.atan2(st.vy, st.vs) * .85, -1.15, .8);
    this.pitch = damp(this.pitch, st.menu ? 0 : target, st.ground ? 16 : 9, dt);
    this.yaw = damp(this.yaw, -Math.atan(cxd(st.s) + st.vu / Math.max(st.vs, 14)), 8, dt);
    this.roll = damp(this.roll, -st.vu * .055, 7, dt);
    if (this.spinT > 0) this.spinT = Math.max(0, this.spinT - dt * 1.7);
    const sp = this.spinT > 0 ? (1 - Math.cos((1 - this.spinT) * Math.PI)) * Math.PI : 0;
    g.rotation.set(this.pitch, this.yaw, this.roll + sp);
    this.sv += (-this.sq * 240 - this.sv * 15) * dt; this.sq = clamp(this.sq + this.sv * dt, -.42, .35);
    const stretch = clamp((Math.hypot(st.vs, st.vy) - 25) * .0035, 0, .16) * (dive ? 1.4 : 1), q = this.sq;
    this.b.scale.set(1 - q * .55 - stretch * .4, 1 + q - stretch * .4, 1 - q * .4 + stretch);
    const idle = st.menu ? 1 : 0;
    // Too slow to slide: up on its toes and running. In a slow hop the legs keep pedalling. Holding makes it sprint.
    const slow = st.walk ? smooth(31, 23, Math.hypot(st.vs, st.vy)) : 0; this.run = damp(this.run, slow, st.ground ? 9 : 5, dt); const run = this.run, on = st.ground ? 1 : .35;
    const was = Math.floor(this.ph / Math.PI); this.ph += dt * (11 + st.vs * .35) * (st.hold ? 1.45 : 1) * (st.ground ? 1 : 1.3); if (Math.floor(this.ph / Math.PI) !== was && run > .45 && st.ground) this.steps++;
    const ph = this.ph; g.rotation.x -= run * (st.hold ? .3 : .14) * on; g.rotation.z += Math.sin(ph) * .11 * run;
    this.b.position.y = -(1 - this.b.scale.y) * .9 + idle * Math.abs(Math.sin(t * 3)) * .1 + (this.cold ? Math.sin(t * 60) * .02 : 0) + run * on * (.78 + Math.abs(Math.sin(ph)) * .2);
    // wings
    if (this.flapT > 0) this.flapT -= dt;
    const air = !st.ground, soar = air && !dive;
    this.sweep = damp(this.sweep, dive ? 1.2 : soar ? .12 : idle ? .75 : .8, 12, dt);
    const beat = this.flapT > 0 ? Math.sin(t * 34) * .75 : soar ? Math.sin(t * 5) * .1 + .18 : idle ? -.5 + Math.max(0, Math.sin(t * 1.1) - .75) * 4 * Math.sin(t * 28) * .5 : -.4;
    this.flap = damp(this.flap, dive ? -.12 : beat, 28, dt);
    const rs = lerp(this.sweep, st.hold ? .95 : .4, run), rf = [1, -1].map(k => lerp(this.flap, .2 + Math.sin(ph) * .55 * k + Math.sin(ph * 2) * .15, run));
    this.w.forEach((w, i) => w.rotation.set(0, -rs, rf[i]));
    this.tail.rotation.x = damp(this.tail.rotation.x, dive ? -.1 : .25 + Math.sin(t * 7) * .08, 8, dt); this.tail.scale.x = damp(this.tail.scale.x, soar ? 1.7 : 1, 8, dt);
    this.crest.rotation.x = .1 + clamp(st.vs * .016, 0, 1) + Math.sin(t * 13) * .05;
    this.head.rotation.x = damp(this.head.rotation.x, idle ? Math.sin(t * .8) * .08 : -this.pitch * .35, 8, dt); this.head.rotation.y = damp(this.head.rotation.y, idle ? Math.sin(t * .7) * .4 : -st.vu * .03, 5, dt); this.head.rotation.z = idle ? Math.sin(t * .9) * .09 : 0;
    this.blink -= dt; if (this.blink < 0) this.blink = 1.5 + Math.random() * 3; const lid = st.scared ? 1.28 : this.cold ? .18 : this.blink < .12 ? .1 : 1; for (const e of this.eyes) { e.scale.y = lid; e.scale.x = st.scared ? 1.2 : 1; }
    this.head.rotation.x += run * Math.sin(ph * 2) * .07; this.head.rotation.z += run * Math.sin(ph) * -.09;
    this.legs.forEach((l, i) => { const q = ph + i * Math.PI, len = lerp(.17, 1.12 - .42 * Math.max(0, Math.cos(q)), run);
      l.h.rotation.x = lerp(air ? -1.1 : 0, Math.sin(q) * 1.15, run); l.shin.scale.y = len; l.foot.position.y = -len; l.foot.rotation.x = lerp(0, -.35 - Math.cos(q) * .55, run); });
    this._scarf(dt, t, st);
  }
  _scarf(dt, t, st) {
    this.g.updateMatrixWorld(); const root = new THREE.Vector3(), d = new THREE.Vector3(), w = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), wind = 9 + st.vs * .25;
    for (const S of this.scarves) {
      root.set(.3 + S.k * .16, .66, .8).applyMatrix4(this.b.matrixWorld); const L = S.k ? .27 : .34;
      if (!S.init || root.distanceTo(S.p[0]) > 12) { S.p.forEach((p, i) => { p.set(root.x, root.y, root.z + i * L); S.v[i].set(0, 0, 0); }); S.init = true; }
      S.p[0].copy(root); const base = this.g.position, a = S.m.geometry.attributes.position;
      for (let i = 1; i < S.N; i++) {
        const p = S.p[i], f = i / S.N, old = p.clone();
        p.addScaledVector(S.v[i], dt); p.y -= 7 * dt * dt * 6;
        p.x += Math.sin(t * 9 + i * .75 + S.k * 2) * f * dt * (2.2 + wind * .12); p.y += Math.cos(t * 11 + i * .8 + S.k) * f * dt * (2 + wind * .16); p.z += wind * dt * .5;
        d.subVectors(p, S.p[i - 1]).setLength(L); p.copy(S.p[i - 1]).add(d);
        const gy = st.course.h(clamp(-p.z, 0, 1e9)) + .18; if (p.y < gy) p.y = gy;
        S.v[i].subVectors(p, old).multiplyScalar(.9 / Math.max(dt, .004)).clampLength(0, 60);
        S.v[i].z = Math.max(S.v[i].z, -60); S.v[i].multiplyScalar(.55);
      }
      for (let i = 0; i < S.N; i++) {
        d.subVectors(S.p[Math.min(i + 1, S.N - 1)], S.p[Math.max(i - 1, 0)]).normalize(); w.crossVectors(d, up).normalize(); w.y += Math.sin(t * 6 + i * .5) * .35; w.multiplyScalar(.2 + i * .006);
        const p = S.p[i], x = p.x - base.x, y = p.y - base.y, z = p.z - base.z;
        for (let r = 0; r < 2; r++) { a.setXYZ(i * 4 + r * 2, x - w.x, y - w.y, z - w.z); a.setXYZ(i * 4 + r * 2 + 1, x + w.x, y + w.y, z + w.z); }
      }
      a.needsUpdate = true; S.m.position.copy(base); S.m.geometry.computeVertexNormals();
    }
  }
}
const CC = ['#ffe066', '#9be7ff', '#ffb3d1', '#c6f68d', '#d7b8ff', '#ffc48a'];
export class Chick {
  constructor(scene, n, s, u, y) {
    Object.assign(this, { s, u, y, n, got: false, t: Math.random() * 9 }); this.g = new THREE.Group(); scene.add(this.g); this.g.rotation.order = 'YXZ';
    const c = new THREE.Color(CC[n % 6]), cr = new THREE.Color('#fffaf0'), ink = mat('#2a1d2e', { roughness: .15 }), bk = mat('#ff9d2e');
    this.g.add(furry(furGeo(.55, [1, .95, 1], (v, o) => o.copy(c).lerp(cr, clamp((-v.y - v.z * .5 - .2) * 4, 0, 1))), .13, 8, 16));
    for (const x of [-1, 1]) add(this.g, ball(.085, 10, 8), ink, [x * .2, .12, -.55]);
    add(this.g, new THREE.ConeGeometry(.09, .2, 8).rotateX(-Math.PI / 2), bk, [0, 0, -.68]);
    add(this.g, ball(.08, 8, 8).translate(0, .8, 0), bk, [0, .5, 0], [.7, 2, .7], [.5, 0, 0]);
    const wg = wingGeo(c.clone().multiplyScalar(.85), cr, .42); this.w = [1, -1].map(x => { const p = new THREE.Group(); p.scale.x = x; p.position.x = x * .45; const w = new THREE.Mesh(wg, vmat()); p.add(w); this.g.add(p); return w; });
    this.bub = new THREE.Mesh(ball(1.35, 32, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec3 n,v; void main(){ vec3 transformed=position; n=normalize(normalMatrix*normal);\n#include <project_vertex>\n v=normalize(-mvPosition.xyz);}', fragmentShader: 'varying vec3 n,v; void main(){ float f=pow(1.-abs(dot(n,v)),2.); vec3 c=.7+.3*cos(6.28*(f*1.2+n.y*.4+vec3(0.,.33,.67))); gl_FragColor=vec4(c+pow(max(dot(n,normalize(vec3(-.4,.6,.7))),0.),40.),f*.75+.1);}' })); this.g.add(this.bub);
  }
  update(dt, t, tgt) {
    const g = this.g; this.t += dt;
    if (!this.got) { g.position.set(cx(this.s) + this.u, this.y + Math.sin(t * 2 + this.n) * .3, -this.s); g.rotation.y = Math.PI + Math.sin(t) * .5; }
    else { this.bub.visible = false; g.position.lerp(tgt.p, 1 - Math.exp(-dt * 14)); g.rotation.set(tgt.pitch * .6, tgt.yaw, Math.sin(this.t * 3) * .15); }
    const f = Math.sin(this.t * (this.got ? 30 : 9)) * .7; for (const w of this.w) w.rotation.z = f;
  }
  free() { this.g.removeFromParent(); this.g.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); }
}
