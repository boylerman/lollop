import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from './BufferGeometryUtils.js';
import { cx, rng, smooth, SEABED } from './course.js';
import { patch, pal, matte } from './materials.js';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S3 = new THREE.Vector3(), EU = new THREE.Euler();
export function part(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const sc = Array.isArray(s) ? s : [s, s, s];
  g.applyMatrix4(M4.compose(V.set(...p), Q.setFromEuler(EU.set(...r)), S3.set(...sc)));
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
export const merge = parts => mergeGeometries(parts);
const blob = (...a) => lump(...a);
export function lump(rad, det, amt, seed) { // soft wobbly ball
  const g = mergeVertices(new THREE.IcosahedronGeometry(rad, det).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    V.fromBufferAttribute(p, i).normalize();
    const k = 1 + amt * (Math.sin(V.x * 5 + seed) * Math.sin(V.y * 6 + seed * 2) + Math.sin(V.z * 7 + seed * 3) * 0.6);
    p.setXYZ(i, V.x * rad * k, V.y * rad * k, V.z * rad * k);
  }
  g.computeVertexNormals(); return g;
}
const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n).translate(0, h / 2, 0);
const shade = (c, k) => new THREE.Color(c).multiplyScalar(k);

function treeGeo(kind, leaf, far = 0) { // far: the same tree with fewer facets, for when it is only a few pixels tall
  const lump = (a, d, b, c) => blob(a, far ? 1 : d, b, c), sides = far ? 7 : 12;
  const bark = '#8a5a3c', L = shade(leaf, 1), D = shade(leaf, 0.82), H = shade(leaf, 1.18);
  if (kind === 0) return merge([part(cyl(.28, .5, 3.4), bark), part(lump(2.1, 3, .05, 1), L, { p: [0, 4.6, 0] }), part(lump(1.4, 2, .05, 2), H, { p: [.9, 5.9, .5] }), part(lump(1.35, 2, .05, 3), D, { p: [-1.3, 4, -.6] })]);
  if (kind === 1) return merge([part(cyl(.22, .4, 2.4), bark), part(lump(1.6, 3, .04, 4), D, { p: [0, 3.6, 0], s: [1, 1.15, 1] }), part(lump(1.25, 3, .04, 5), L, { p: [.1, 5.5, 0] }), part(lump(.8, 2, .04, 6), H, { p: [0, 7, 0] })]);
  const cone = (r, h) => new THREE.ConeGeometry(r, h, sides, far ? 1 : 3).translate(0, h / 2, 0);
  return merge([part(cyl(.22, .36, 1.6), bark), part(cone(2, 2.8), D, { p: [0, 1.2, 0] }), part(cone(1.6, 2.5), L, { p: [0, 2.9, 0] }), part(cone(1.1, 2.3), H, { p: [0, 4.5, 0] })]);
}
function mushroomGeo(night) {
  const cap = new THREE.SphereGeometry(1, 18, 9, 0, 6.3, 0, 1.6), dots = [];
  for (let i = 0; i < 7; i++) { const a = i * 2.4, t = .25 + i * .15; dots.push(part(new THREE.SphereGeometry(.16, 8, 6), '#fff8ec', { p: [Math.sin(t) * Math.cos(a) * .98, 1 + Math.cos(t) * .74, Math.sin(t) * Math.sin(a) * .98], s: [1, .6, 1] })); }
  return merge([part(cyl(.26, .38, 1.1, 10), '#fff1dc'), part(cap, night ? '#4ff0e0' : '#f0574a', { p: [0, 1, 0], s: [1, .75, 1] }), part(new THREE.CircleGeometry(.98, 18), '#ffe2c4', { p: [0, 1, 0], r: [Math.PI / 2, 0, 0] }), ...dots]);
}
function cottageGeo(roof) {
  const box = (a, b, c) => new THREE.BoxGeometry(a, b, c), wall = '#fff3df';
  const tri = new THREE.CylinderGeometry(3.3, 3.3, 6.6, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI);
  const p = [part(box(5, 3.4, 5.6), wall, { p: [0, 1.3, 0] }), part(tri, roof, { p: [0, 3.9, 0], s: [1.2, .85, 1] }), part(box(.9, 2.2, .9), '#c9785a', { p: [1.6, 5.4, -1] }),
    part(box(1.2, 2, .2), '#9a5a3a', { p: [0, .9, 2.85] }), part(new THREE.CylinderGeometry(.6, .6, .2, 14).rotateX(Math.PI / 2), '#9a5a3a', { p: [0, 1.9, 2.85] })];
  for (const x of [-1.6, 1.6]) p.push(part(box(.95, .95, .2), '#ffe79a', { p: [x, 1.8, 2.83] }), part(box(1.1, .28, .4), '#6cc06a', { p: [x, 1.15, 2.95] }));
  return merge(p);
}
const millGeo = roof => merge([part(cyl(1.5, 2.4, 8, 12), '#fff3df'), part(new THREE.ConeGeometry(2, 2.2, 12), roof, { p: [0, 9.1, 0] }), part(new THREE.CylinderGeometry(.3, .3, 1.4, 8).rotateX(Math.PI / 2), '#8a5a3c', { p: [0, 7.6, 1.9] }), part(new THREE.BoxGeometry(1.1, 2, .3), '#9a5a3a', { p: [0, 1, 2.25] })]);
function sailGeo() { const p = []; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
  p.push(part(new THREE.BoxGeometry(.16, 4.8, .12), '#8a5a3c', { p: [-s * 2.4, c * 2.4, 0], r: [0, 0, a] }), part(new THREE.BoxGeometry(1.1, 3.7, .06), i % 2 ? '#ffd2a0' : '#fffaf0', { p: [-s * 2.7 + c * .6, c * 2.7 + s * .6, 0], r: [0, 0, a] })); } return merge(p); }
export function balloonGeo(a, b) {
  const p = [], N = 12; for (let i = 0; i < N; i++) p.push(part(new THREE.SphereGeometry(4, 3, 16, i / N * 6.2832, 6.2832 / N), i % 2 ? a : b, { s: [1, 1.12, 1] }));
  p.push(part(new THREE.CylinderGeometry(1.5, .7, 1.6, 12), b, { p: [0, -4.5, 0] }), part(new THREE.CylinderGeometry(.85, .7, 1.1, 10), '#b87a4b', { p: [0, -7.2, 0] }));
  for (let i = 0; i < 4; i++) p.push(part(new THREE.CylinderGeometry(.04, .04, 1.8, 4), '#7a5236', { p: [Math.cos(i * 1.57) * .7, -6, Math.sin(i * 1.57) * .7] }));
  return merge(p);
}
const boatGeo = c => merge([part(new THREE.SphereGeometry(1, 14, 8, 0, 6.3, 1.57, 1.57), c, { p: [0, .7, 0], s: [1.3, 1.2, 3] }), part(new THREE.CylinderGeometry(1, 1, .15, 14), '#e8b27a', { p: [0, .7, 0], s: [1.25, 1, 2.9] }), part(cyl(.08, .1, 5.4, 6), '#8a5a3c', { p: [0, .6, 0] }), part(new THREE.ConeGeometry(1.9, 4.2, 3), '#fffaf0', { p: [0, 3.7, .7], s: [.12, 1, 1] })]);

function flowerGeo(col) {
  const p = [part(cyl(.035, .05, .75, 4), '#5aa04c')];
  for (let i = 0; i < 5; i++) { const a = i * 1.2566; p.push(part(new THREE.SphereGeometry(.17, 6, 3), col, { p: [Math.cos(a) * .2, .8, Math.sin(a) * .2], s: [1, .45, 1] })); }
  p.push(part(new THREE.SphereGeometry(.13, 6, 4), '#ffc93c', { p: [0, .84, 0] })); return merge(p);
}
export function dandelionGeo() {
  const p = [part(cyl(.05, .07, 2, 5), '#7fbf5a'), part(new THREE.SphereGeometry(.2, 8, 6), '#c9b27c', { p: [0, 2.1, 0] })];
  for (let i = 0; i < 90; i++) { // fibonacci fluff
    const y = 1 - 2 * (i + .5) / 90, a = i * 2.39996, r = Math.sqrt(1 - y * y), d = new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a));
    const g = merge([part(new THREE.ConeGeometry(.013, .8, 3).translate(0, .4, 0), '#ffffff'), part(new THREE.OctahedronGeometry(.1, 0), '#ffffff', { p: [0, .85, 0], s: [1, .4, 1] })]);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); g.translate(0, 2.1, 0); p.push(g);
  }
  return merge(p);
}
function berryGeo() { return merge([part(lump(.62, 2, .04, 1), '#ffb02e'), part(new THREE.SphereGeometry(.3, 6, 4), '#6fd05a', { p: [.26, .66, 0], s: [1, .3, .55], r: [0, 0, .5] }), part(new THREE.SphereGeometry(.3, 6, 4), '#6fd05a', { p: [-.26, .66, 0], s: [1, .3, .55], r: [0, 0, -.5] })]); }
let shared;
const sharedGeo = () => shared ||= { dand: dandelionGeo(), berry: berryGeo(), sail: sailGeo(), tuft: tuftGeo() };
function tuftGeo() {
  const pos = [], idx = [];
  for (let b = 0; b < 5; b++) {
    const a = b * 1.2566 + .3, c = Math.cos(a), s = Math.sin(a), w = .085, h = .6 + (b % 3) * .13, l = .34, n = pos.length / 3;
    const at = (o, y, out) => pos.push(c * out - s * o + c * .08, y, s * out + c * o + s * .08);
    at(-w, 0, 0); at(w, 0, 0); at(-w * .8, h * .55, l * .35); at(w * .8, h * .55, l * .35); at(0, h, l);
    idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx); return g;
}
const vcol = (o = {}, p = {}) => patch(o.roughness ? new THREE.MeshStandardMaterial({ vertexColors: true, ...o }) : matte({ vertexColors: true, roughness: .85, ...o }), p);

export class Island {
  constructor(course, i, group) {
    this.c = course; this.i = i; this.I = course.island(i); this.p = pal(i); this.root = new THREE.Group(); group.add(this.root);
    this.berries = []; this.dands = []; this.chicks = []; this.spin = []; this.bob = []; this.chunks = []; this.near = []; this.own = []; this.ready = false; this.off = { value: 0 };
    this.gen = this._build();
  }
  work(ms) { const t = performance.now(); while (!this.ready && performance.now() - t < ms) if (this.gen.next().done) this.ready = true; }
  _inst(geo, mat, list, shadow = true) {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(list.length, 1)); m.count = list.length;
    list.forEach((t, k) => m.setMatrixAt(k, M4.compose(V.set(cx(t.s) + t.u, t.y, -t.s), Q.setFromEuler(EU.set(t.rx || 0, t.r || 0, t.rz || 0)), S3.setScalar(t.k || 1))));
    m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); this.root.add(m); this.own.push(mat, m); return m;
  }
  // The same, but in stretches along the island, so the ones out of sight are never drawn (or given shadows).
  _strew(geo, mat, list, shadow = true, reach = 0, far = null) {
    const by = new Map(); for (const t of list) { const k = Math.floor(t.s / 70); by.has(k) ? by.get(k).push(t) : by.set(k, [t]); }
    for (const [k, l] of by) { const m = this._inst(geo, mat, l, shadow); m.boundingSphere.radius += 6; if (reach) this.near.push({ s: (k + .5) * 70, m, reach });
      if (far) { const f = new THREE.InstancedMesh(far, mat, l.length); f.instanceMatrix = m.instanceMatrix; f.boundingSphere = m.boundingSphere; f.receiveShadow = true; f.visible = false; this.root.add(f); this.own.push(f); this.near.push({ s: (k + .5) * 70, m, reach: 190, f }); } }
  }
  *_build() {
    const { c, I, p, i } = this, R = rng(c.seed * 31 + i * 977 + 5), G = sharedGeo(), night = p.night > .8;
    const gU = { uG: { value: p.grass }, uSand: { value: p.sand }, uShallow: { value: p.shallow }, uDeep: { value: p.deep }, uOff: this.off };
    // --- terrain
    const NU = 60, ds = 2, a0 = I.s0 - 24, NS = Math.ceil((I.s1 + 24 - a0) / ds), pos = new Float32Array((NS + 1) * (NU + 1) * 3), idx = [];
    for (let a = 0; a <= NS; a++) {
      const s = a0 + a * ds, x0 = cx(s);
      for (let b = 0; b <= NU; b++) { const t = b / NU * 2 - 1, u = Math.sign(t) * 98 * Math.pow(Math.abs(t), 1.45); pos.set([x0 + u, c.h3(s, u), -s], (a * (NU + 1) + b) * 3); }
      if (a < NS) for (let b = 0; b < NU; b++) { const k = a * (NU + 1) + b; idx.push(k, k + 1, k + NU + 1, k + 1, k + NU + 2, k + NU + 1); }
      if (a % 12 === 0) yield;
    }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setIndex(idx); tg.computeVertexNormals(); yield;
    const tm = patch(matte({ roughness: 1 }), { key: 'terrain', snow: 0, uniforms: gU,
      fragPars: 'uniform vec3 uG[4]; uniform vec3 uSand,uShallow,uDeep,uDeepC; uniform float uOff;',
      frag: `{ vec3 w=vLolW-vec3(0.,0.,uOff), n=normalize(vLolN); float s=-w.z, u=w.x-cxf(s); float ns=vn(w.xz*.22);
        vec3 col=quilt(vec2(s,u),uG);
        col+=vec3(.13,.10,.02)*smoothstep(.08,.5,-n.z);              // sunny sides are the ones to slide down
        col=mix(col,uSand*vec3(.72,.62,.58),smoothstep(.62,.48,n.y+ns*.08));
        col=mix(col,uSand*(.94+.1*ns),smoothstep(3.1,1.9,w.y+ns*1.4-.7));
        float sn=snowAt(vLolW); col=mix(col,vec3(.80,.88,.98)+.07*step(.985,h21(floor(w.xz*5.))),sn*smoothstep(.35,.7,n.y)*smoothstep(-.2,.5,w.y));
        float wave=.35+.3*sin(uTime*1.1+ns*5.+s*.04);
        col=mix(col,vec3(1.),smoothstep(.16,.0,abs(w.y-wave)-.1)*.85);
        col=mix(col,uShallow,smoothstep(.1,-1.6,w.y)*.85); col=mix(col,uDeep,smoothstep(-1.5,-8.,w.y));
        diffuseColor.rgb=col; }` });
    const T = new THREE.Mesh(tg, tm); T.receiveShadow = true; T.castShadow = true; this.root.add(T); this.own.push(tg, tm);
    // --- grass, in chunks that only draw near the camera
    const gm = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { key: 'grass', snow: 0, uniforms: gU,
      vertPars: 'uniform float uOff; attribute vec4 aO; varying float vTip; varying vec3 vRoot;', normal: 'vec3 objectNormal=vec3(0.,1.,0.);',
      begin: `float gd=distance(aO.xz+vec2(0.,uOff),cameraPosition.xz); float gs=(.75+aO.w*.7)*smoothstep(150.,85.,gd);
        float ga=aO.w*40.; vec3 q=position*gs; q.xz=mat2(cos(ga),-sin(ga),sin(ga),cos(ga))*q.xz;
        float gy=position.y; vec2 gw=vec2(sin(uTime*2.1+aO.x*.22+aO.z*.17),cos(uTime*1.7+aO.z*.2))*.16;
        vec2 away=aO.xz+vec2(0.,uOff)-uBird.xz; float near=smoothstep(4.6,1.2,length(away)+abs(aO.y-uBird.y)*.7);
        q.xz+=(gw+normalize(away+.001)*near*1.1)*gy*gy; q.y*=1.-near*.6;
        vec3 transformed=q+aO.xyz; vTip=gy; vRoot=aO.xyz;`,
      fragPars: 'uniform float uOff; uniform vec3 uG[4]; varying float vTip; varying vec3 vRoot;',
      frag: `float gsv=-vRoot.z; diffuseColor.rgb=quilt(vec2(gsv,vRoot.x-cxf(gsv)),uG)*mix(.95,1.22,vTip); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.88,.98),snowAt(vRoot+vec3(0.,0.,uOff))*(.35+.65*vTip));` });
    this.own.push(gm);
    for (let s = I.s0 + 10; s < I.s1; s += 36) {
      const a = [];
      for (let k = 0; k < 4300; k++) {
        const ss = s + R() * 36, u = (R() + R() - 1) * 46, y = c.h3(ss, u); if (y < 3.1) continue;
        if (Math.abs(c.h3(ss + .5, u) - c.h3(ss - .5, u)) > 1.1) continue;
        a.push(cx(ss) + u, y - .06, -ss, R());
        if (k % 700 === 699) yield;
      }
      const g = new THREE.InstancedBufferGeometry(); g.index = G.tuft.index; g.setAttribute('position', G.tuft.attributes.position); g.setAttribute('normal', G.tuft.attributes.normal);
      g.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = a.length / 4;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx(s + 18), 14, -s - 18), 62);
      const m = new THREE.Mesh(g, gm); m.receiveShadow = true; this.root.add(m); this.chunks.push({ s: s + 18, m, n: a.length / 4 }); this.own.push(g); yield;
    }
    // --- woods, flowers, mushrooms, houses
    const spots = (n, u0, u1, minY, f, mk) => { const out = []; for (let k = 0; k < n; k++) { const s = I.s0 + 20 + R() * (I.s1 - I.s0 - 40), u = (R() < .5 ? -1 : 1) * (u0 + R() * (u1 - u0)); if (f && Math.sin(s * .031 + u * .06 + i) + R() * .9 < f) continue;
      const y = c.h3(s, u); if (y < minY || Math.abs(c.h3(s + 1, u) - y) > .95) continue; out.push({ s, u, y: y - .15, r: R() * 6.3, k: .75 + R() * .6, ...(mk ? mk() : {}) }); } return out; };
    const tmat = vcol({}, { wind: .0016 });
    for (let k = 0; k < 3; k++) { const g = treeGeo(k, p.leaves[k]), f = treeGeo(k, p.leaves[k], 1); this.own.push(g, f); this._strew(g, tmat, spots(230, 17, 64, 3.6, .35), true, 0, f); yield; }
    for (const f of p.flowers) { const g = flowerGeo(f), l = []; for (const q of spots(70, 0, 34, 4)) for (let k = 0; k < 7; k++) { const s = q.s + (R() - .5) * 7, u = q.u + (R() - .5) * 7, y = c.h3(s, u); if (y > 3.6) l.push({ s, u, y: y - .05, r: R() * 6, k: .8 + R() * .7 }); }
      this.own.push(g); this._strew(g, vcol(night ? { emissive: f, emissiveIntensity: .35 } : {}, { wind: .05 }), l, false, 330); yield; }
    { const g = mushroomGeo(night); this.own.push(g); this._strew(g, vcol(night ? { emissive: '#2ad8d0', emissiveIntensity: .9 } : {}), spots(night ? 150 : 50, 13, 40, 4, 0, () => ({ k: .5 + R() * (night ? 1.8 : .9) }))); }
    const roofs = ['#e2604f', '#4f9ad6', '#f0a040', '#8d6bd0'];
    for (let k = 0; k < 2; k++) { const g = cottageGeo(roofs[(i + k) % 4]); this.own.push(g); this._strew(g, vcol(), spots(12, 24, 44, 5, 0, () => ({ k: .9 + R() * .3, r: (R() - .5) * 1.6 }))); yield; }
    { const g = millGeo(roofs[(i + 2) % 4]), l = spots(7, 26, 42, 7, 0, () => ({ k: 1.2 + R() * .4, r: (R() - .5) * .9 })); this.own.push(g); const mm = vcol(); this._strew(g, mm, l);
      for (const t of l) { const m = new THREE.Mesh(G.sail, mm); m.position.set(cx(t.s) + t.u + Math.sin(t.r) * 2.7 * t.k, t.y + 7.6 * t.k, -t.s + Math.cos(t.r) * 2.7 * t.k); m.rotation.y = t.r; m.scale.setScalar(t.k); m.castShadow = true; this.root.add(m); this.spin.push(m); } }
    // --- balloons and boats
    for (let k = 0; k < 4; k++) { const g = balloonGeo(['#ff6f61', '#ffd166', '#5ec4e8', '#c58bf2'][k], '#fff8ea'), m = new THREE.Mesh(g, vcol({}, { snow: 0, key: 'plain' })), s = I.start + (k + R()) * 300, sd = k % 2 ? 1 : -1; m.position.set(cx(s) + sd * (46 + R() * 70), 40 + R() * 34, -s); this.root.add(m); this.bob.push({ m, y: m.position.y, a: 2, f: .4 + R() * .2 }); this.own.push(g, m.material); }
    for (let k = 0; k < 6; k++) { const g = boatGeo(roofs[k % 4]), m = new THREE.Mesh(g, vcol({}, { snow: 0, key: 'plain' })), s = I.s0 + (k + R()) * 210, sd = k % 2 ? 1 : -1; m.position.set(cx(s) + sd * (105 + R() * 60), .1, -s); m.rotation.y = R() * 6; m.scale.setScalar(1.6); this.root.add(m); this.bob.push({ m, y: 0, a: .3, f: 1.3, roll: 1 }); this.own.push(g, m.material); }
    yield;
    // --- things to collect
    const P = I.pts;
    for (let k = 1; k + 1 < P.length - 1; k += 2) { // k: a crest, k+1: the trough after it
      const [s0] = P[k], [s1] = P[k + 1], L = s1 - s0, r = R();
      if (k === 1 && i === 0) continue;
      if (r < .62) for (let j = 0; j < 6; j++) { const s = s0 + L * (.3 + j * .11), u = Math.sin(j * .7 + k) * 1.2; this.berries.push({ s, u, y: c.h(s) + 1.5 }); }
      else if (r < .84) { const s = s0 + L * .52; this.dands.push({ s, u: 0, y: c.h(s) - .1, r: R() * 6, k: 1.25 }); }
      else for (let j = 0; j < 7; j++) { const t = j / 6; this.berries.push({ s: s0 - 12 + t * 62, u: 0, y: c.h(s0) + 5 + 22 * t * (1 - t) }); }
    }
    { const e = I.crestEnd; for (let j = 0; j < 10; j++) { const t = j / 9; this.berries.push({ s: e + 4 + t * 105, u: 0, y: 30 + 52 * t * (1 - t) * 1.1 - 4 * t }); } }
    this.berries.forEach((b, n) => { b.id = n; b.k = 1; }); this.dands.forEach((b, n) => { b.id = n; });
    this.bm = this._inst(G.berry, vcol({ emissive: '#ff8a10', emissiveIntensity: .75, roughness: .35 }, { snow: 0, key: 'plain' }), this.berries);
    this.dm = this._inst(G.dand, vcol({ emissive: '#ffffff', emissiveIntensity: .22 }, { wind: .012, snow: 0 }), this.dands);
    this.bm.frustumCulled = this.dm.frustumCulled = false;
    const nC = i === 0 ? 1 : 2, m = (P.length - 4) / 2;
    for (let k = 0; k < nC; k++) { const q = P[1 + 2 * Math.floor(m * (k + .55 + R() * .3) / nC)]; this.chicks.push({ s: q[0] + 3, u: 0, y: q[1] + 3.6, n: i * 2 + k }); }
  }
  slide(z) { this.root.position.z = this.off.value = z; } // shifts the whole island without disturbing its pattern
  take(mesh, id) { mesh.setMatrixAt(id, M4.makeScale(0, 0, 0)); mesh.instanceMatrix.needsUpdate = true; }
  update(t, s, grass = 1) {
    s += this.off.value; // where the bird is as this island sees it
    for (const k of this.chunks) { k.m.visible = Math.abs(k.s - s - 45) < 135; k.m.geometry.instanceCount = Math.ceil(k.n * grass * (1 - .6 * Math.min(1, Math.max(0, (Math.abs(k.s - s) - 45) / 75)))); }
    for (const k of this.near) { k.m.visible = Math.abs(k.s - s) < k.reach; if (k.f) k.f.visible = !k.m.visible; }
    for (const m of this.spin) m.rotation.z = t * .7;
    for (const b of this.bob) { b.m.position.y = b.y + Math.sin(t * b.f + b.y) * b.a; if (b.roll) b.m.rotation.z = Math.sin(t * 1.1 + b.m.position.x) * .07; }
    if (this.bm) for (const b of this.berries) if (!b.got && Math.abs(b.s - s - 60) < 90) {
      this.bm.setMatrixAt(b.id, M4.compose(V.set(cx(b.s) + b.u, b.y + Math.sin(t * 3 + b.s) * .16, -b.s), Q.setFromEuler(EU.set(0, t * 2 + b.s, 0)), S3.setScalar(1))); this.bm.instanceMatrix.needsUpdate = true; }
  }
  dispose() { this.root.removeFromParent(); for (const o of this.own) o.dispose?.(); }
}
