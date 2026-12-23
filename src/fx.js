import * as THREE from 'three';
import { cx, cxd, smooth } from './course.js';
import { NOISE, U, patch } from './materials.js';
import { lump } from './island.js';
const VP = `attribute float aS; attribute vec4 aC; varying vec4 vC; uniform float uPx; void main(){ vC=aC; vec3 transformed=position;
#include <project_vertex>
vC.a*=smoothstep(3.,11.,-mvPosition.z); gl_PointSize=min(aS*uPx/max(-mvPosition.z,.5),uPx*.045); }`;
export class Particles {
  constructor(scene, N = 1600) {
    this.N = N; this.i = 0; this.d = Array.from({ length: N }, () => ({ l: 0 })); this.org = new THREE.Vector3();
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(N), 1)); g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(N * 4), 4));
    this.px = { value: 900 };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uPx: this.px }, vertexShader: VP, fragmentShader: 'varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.22,d); if(a*vC.a<.01) discard; gl_FragColor=vec4(vC.rgb,a*vC.a); }' }));
    this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m);
  }
  emit(n, p, o) { const c = new THREE.Color(); for (let k = 0; k < n; k++) { const q = this.d[this.i = (this.i + 1) % this.N], sp = o.spread ?? 1, a = Math.random() * 6.28, e = Math.random() * 2 - 1, r = Math.sqrt(1 - e * e) * (o.v || 3) * (.3 + Math.random() * .8);
    c.set(Array.isArray(o.c) ? o.c[Math.random() * o.c.length | 0] : o.c).multiplyScalar(o.glow || 1);
    Object.assign(q, { x: p.x + (Math.random() - .5) * sp, y: p.y + (Math.random() - .5) * sp, z: p.z + (Math.random() - .5) * sp, vx: Math.cos(a) * r + (o.dir?.x || 0), vy: e * (o.v || 3) * .8 + (o.dir?.y || 0), vz: Math.sin(a) * r + (o.dir?.z || 0), g: o.g ?? 9, dr: o.drag ?? 1, L: (o.life || 1) * (.6 + Math.random() * .7), l: 1, s: (o.size || .4) * (.5 + Math.random()), r: c.r, gg: c.g, b: c.b, a: o.a ?? 1 }); } }
  update(dt, org, drift = 0) { const P = this.geo.attributes.position, S = this.geo.attributes.aS, C = this.geo.attributes.aC; this.m.position.copy(org);
    for (let i = 0; i < this.N; i++) { const q = this.d[i]; if (q.l <= 0) { S.array[i] = 0; C.array[i * 4 + 3] = 0; continue; } q.l -= dt / q.L; const k = Math.exp(-q.dr * dt); q.vx *= k; q.vy = q.vy * k - q.g * dt; q.vz *= k; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt + drift;
      P.setXYZ(i, q.x - org.x, q.y - org.y, q.z - org.z); S.array[i] = q.s * (.4 + .6 * Math.min(1, q.l * 2)); C.setXYZW(i, q.r, q.gg, q.b, Math.min(1, Math.max(q.l, 0) * 2) * q.a); }
    P.needsUpdate = S.needsUpdate = C.needsUpdate = true; }
}
export class Snow {
  constructor(scene) { const N = 1500, a = new Float32Array(N * 3).map(() => Math.random() * 60), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    this.u = { uT: { value: 0 }, uA: { value: 0 }, uPx: { value: 900 } };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `uniform float uT,uPx; void main(){ vec3 p=position; p.y-=uT*5.; p.x+=sin(uT+position.z)*1.5; p=mod(p-cameraPosition,60.)-30.; vec4 v=viewMatrix*vec4(p+cameraPosition,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(.24*uPx/max(-v.z,1.),26.); }`,
      fragmentShader: 'uniform float uA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.95,.98,1.),smoothstep(.5,.1,d)*uA); }' })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m); }
}
export class Trail {
  constructor(scene, x) { this.x = x; this.N = 34; this.p = []; const g = this.g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.N * 6), 3)); const t = []; for (let i = 0; i < this.N; i++) { t.push(i / this.N, 0, i / this.N, 1); if (i < this.N - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(idx); this.u = { uA: { value: 0 }, uF: { value: 0 }, uT: { value: 0 }, uX: { value: x * .17 } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'varying vec2 vU; void main(){ vU=uv; vec3 transformed=position;\n#include <project_vertex>\n}', fragmentShader: 'varying vec2 vU; uniform float uA,uF,uT,uX; void main(){ vec3 r=.62+.5*cos(6.28*(vU.x*1.4-uT*1.2+uX+vec3(0.,.33,.67))); vec3 c=mix(vec3(1.),r*1.35,uF); gl_FragColor=vec4(c,uA*pow(1.-vU.x,1.5)*smoothstep(0.,.25,vU.y)*smoothstep(1.,.75,vU.y)); }' })); this.m.frustumCulled = false; this.m.renderOrder = 4; scene.add(this.m); }
  update(tip, org, drift, a, fever, t) { for (const q of this.p) q.z += drift; if (this.p[0] && this.p[0].distanceTo(tip) > 15) this.p.length = 0; this.p.unshift(tip.clone()); if (this.p.length > this.N) this.p.pop(); this.u.uA.value += (a - this.u.uA.value) * .1; this.u.uF.value += (fever - this.u.uF.value) * .08; this.u.uT.value = t;
    const P = this.g.attributes.position, w = .09 + this.u.uF.value * .3; for (let i = 0; i < this.N; i++) { const q = this.p[Math.min(i, this.p.length - 1)]; P.setXYZ(i * 2, q.x - org.x - w, q.y - org.y, q.z - org.z); P.setXYZ(i * 2 + 1, q.x - org.x + w, q.y - org.y + w * .3, q.z - org.z); } P.needsUpdate = true; this.m.position.copy(org); }
}
// Shows where a dive started right now would land; gold means "go!"
export class Marker {
  constructor(scene) { this.u = { uC: { value: new THREE.Color() }, uA: { value: 0 }, uT: { value: 0 }, uG: { value: 0 } };
    this.m = new THREE.Mesh(new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.-1.; vec3 transformed=position;\n#include <project_vertex>\n}', fragmentShader: 'varying vec2 vU; uniform vec3 uC; uniform float uA,uT,uG; void main(){ float d=length(vU); float r=smoothstep(.08,.0,abs(d-.62-.06*sin(uT*9.)*uG)-.045); float a=atan(vU.y,vU.x); r*=mix(step(.3,fract(a*1.91+uT*.4)),1.,uG); r+=uG*smoothstep(.62,.0,d)*.4+smoothstep(.1,.06,d); gl_FragColor=vec4(uC,min(r,1.)*uA); }' }));
    this.m.renderOrder = 8; this.m.frustumCulled = false; scene.add(this.m);
    this.sh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uA: { value: .4 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.-1.; vec3 transformed=position;\n#include <project_vertex>\n}', fragmentShader: 'varying vec2 vU; uniform float uA; void main(){ gl_FragColor=vec4(.08,.05,.18,smoothstep(1.,.3,length(vU))*uA); }' })); this.sh.frustumCulled = false; scene.add(this.sh); }
  lay(m, s, u, h, sl, up) { m.position.set(cx(s) + u, h + up, -s); m.rotation.order = 'YXZ'; m.rotation.set(Math.atan(sl), -Math.atan(cxd(s)), 0); }
  update(t, pr, u, on, sim, c) { const q = pr && on; this.u.uT.value = t; this.u.uA.value += ((q ? (pr.q === 'perfect' ? .95 : .5) : 0) - this.u.uA.value) * .3; if (q) { this.lay(this.m, pr.s, u, pr.h, pr.m, .25); this.u.uG.value = pr.q === 'perfect' ? 1 : 0; this.u.uC.value.set(pr.q === 'perfect' ? '#ffd43b' : pr.q === 'good' ? '#ffffff' : '#ff6b7d'); }
    const h = Math.max(c.h(sim.s), .1); this.lay(this.sh, sim.s, u, h, c.slope(sim.s), .12); const a = Math.max(0, sim.y - h); this.sh.material.uniforms.uA.value = .45 / (1 + a * .06); this.sh.scale.setScalar(1 + a * .012); }
}

// Ribbons of wind that trace the ideal flight: gold where you should hold, pale blue where you should let go.
export class Wisps {
  constructor(scene) {
    this.N = 72; this.K = 4; const n = this.N * this.K, g = this.g = new THREE.BufferGeometry(), idx = [], side = [];
    for (const [k, z] of [['position', 3], ['aD', 1], ['aH', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 2 * z), z));
    for (let k = 0; k < this.K; k++) for (let i = 0; i < this.N; i++) { side.push(-1, k, 1, k); if (i < this.N - 1) { const q = (k * this.N + i) * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    g.setAttribute('aSd', new THREE.Float32BufferAttribute(side, 2)); g.setIndex(idx);
    this.u = { uT: { value: 0 }, uA: { value: 0 }, uU: { value: 0 }, uS: { value: 0 }, uE: { value: 0 }, uR: { value: 100 } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `attribute float aD,aH; attribute vec2 aSd; uniform float uT,uU; varying float vD,vH,vX,vK;
        void main(){ vD=aD; vH=aH; vX=aSd.x; vK=aSd.y; float lane=aSd.y<.5?0.:aSd.y<1.5?-2.1:aSd.y<2.5?2.1:0.; float sway=.45*sin(aD*.045-uT*1.5+aSd.y*2.);
          vec3 transformed=position+vec3(uU+lane+sway+aSd.x*(aSd.y<.5?1.7:.3),aSd.y>2.5?1.1+sway:sway*.4,0.);
          #include <project_vertex>
        }`,
      fragmentShader: `uniform float uT,uA,uS,uE,uR; varying float vD,vH,vX,vK;
        void main(){ float f=fract((vD-uT*46.)/34.+vK*.27); float streak=smoothstep(0.,.75,f)*smoothstep(1.,.93,f);   // comet: soft tail, bright head
          float a=(vK<.5?.46+.4*streak:.3+.7*streak)*smoothstep(1.,vK<.5?.0:.35,abs(vX));
          a*=smoothstep(uS+7.,uS+24.,vD)*smoothstep(uE,uE-45.,vD)*smoothstep(uS+uR,uS+uR*.6,vD);
          vec3 c=mix(vec3(.72,.95,1.),vec3(1.,.76,.12),smoothstep(.3,.7,vH)); gl_FragColor=vec4(c*(1.+streak*.35),a*uA); }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 7; scene.add(this.m);
  }
  set(path) { // path: [{s,y,hold}], evenly spaced in time
    const P = this.g.attributes.position, D = this.g.attributes.aD, H = this.g.attributes.aH, L = path.length; this.o = path[0].s;
    for (let i = 0; i < this.N; i++) {
      const f = i / (this.N - 1) * (L - 1), a = Math.min(f | 0, L - 2), t = f - a, p = path[a], q = path[a + 1], s = p.s + (q.s - p.s) * t, y = p.y + (q.y - p.y) * t + 1.5;
      for (let k = 0; k < this.K; k++) for (let e = 0; e < 2; e++) { const j = (k * this.N + i) * 2 + e; P.setXYZ(j, cx(s), y, -(s - this.o)); D.setX(j, s - this.o); H.setX(j, q.hold ? 1 : 0); }
    }
    P.needsUpdate = D.needsUpdate = H.needsUpdate = true; this.m.position.set(0, 0, -this.o); this.u.uE.value = path[L - 1].s - this.o;
  }
  update(dt, t, s, u, on, v) { this.u.uR.value = 65 + v * 1.1; const A = this.u.uA; A.value += ((on ? 1 : 0) - A.value) * Math.min(1, dt * 7); this.u.uT.value = t; this.u.uU.value = u; this.u.uS.value = s - (this.o || 0); this.m.visible = A.value > .01; }
}

// The updraft on each island's last ramp: streaks that hug the slope, then sweep up and out to sea.
export class Gust {
  constructor(scene) {
    this.n = 20; this.M = 30; const N = this.n * this.M * 2, g = this.g = new THREE.BufferGeometry(), uv = [], idx = []; this.isle = -1;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    for (let j = 0; j < this.n; j++) for (let i = 0; i < this.M; i++) { uv.push(i / (this.M - 1), -1, j, i / (this.M - 1), 1, j); if (i < this.M - 1) { const q = (j * this.M + i) * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    g.setAttribute('aV', new THREE.Float32BufferAttribute(uv, 3)); g.setIndex(idx); this.u = { uT: { value: 0 }, uOn: { value: 0 } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `attribute vec3 aV; varying vec3 vV; uniform float uT; void main(){ vV=aV; vec3 transformed=position; float w=aV.x*6.+aV.z*1.7-uT*2.4;
        transformed.x+=sin(w)*(.5+1.6*aV.x)+aV.y*(.16+.24*aV.x); transformed.y+=cos(w)*(.3+1.1*aV.x);
        #include <project_vertex>
      }`,
      fragmentShader: `varying vec3 vV; uniform float uT,uOn; void main(){ float f=fract(vV.x*1.6-uT*(1.05+uOn*.8)+fract(vV.z*.618));
        float a=(.13+smoothstep(0.,.7,f)*smoothstep(1.,.88,f))*smoothstep(1.,.2,abs(vV.y))*smoothstep(0.,.1,vV.x)*smoothstep(1.,.6,vV.x);
        gl_FragColor=vec4(mix(vec3(.86,1.,.97),vec3(.62,1.3,1.12),uOn),a*(.62+.38*uOn)); }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m);
  }
  place(c, i) {
    this.isle = i; const e = c.island(i).crestEnd, o = this.o = e - 40, P = this.g.attributes.position;
    for (let j = 0; j < this.n; j++) for (let k = 0; k < this.M; k++) { const s = o + (k / (this.M - 1)) * 125, d = s - (e - 9), u = ((j + .5) / this.n - .5) * 25, lift = 1 + (j * 7 % 5) * .75;
      const y = (d < 0 ? c.h(s) : c.h(e - 9) + d * .5 - d * d * .0031) + lift; for (let q = 0; q < 2; q++) P.setXYZ((j * this.M + k) * 2 + q, cx(s) + u, y, -(s - o)); }
    P.needsUpdate = true; this.m.position.set(0, 0, -o);
  }
  update(dt, t, c, sim) { let i = c.at(sim.s); if (sim.s > c.island(i).crestEnd + 130) i++; if (i !== this.isle || this.c !== c) { this.c = c; this.place(c, i); } this.u.uT.value = t; this.u.uOn.value += ((sim.gustT > 0 ? 1 : 0) - this.u.uOn.value) * Math.min(1, dt * 8); }
}

// Winter itself: a towering wall of blizzard with snow boulders tumbling along its foot.
export class Storm {
  constructor(scene) {
    this.u = { ...U, uA: { value: 1 } }; this.g = new THREE.Group(); scene.add(this.g);
    const geo = new THREE.PlaneGeometry(1100, 210, 60, 14).translate(0, 85, 0);
    this.walls = [0, 1, 2].map(k => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...this.u, uK: { value: k } },
      vertexShader: 'varying vec3 vP; varying vec2 vQ; void main(){ vP=position; vQ=uv; vec3 transformed=position; \n#include <project_vertex>\n }',
      fragmentShader: `${NOISE} varying vec3 vP; varying vec2 vQ; uniform float uK,uA;
        float fb(vec2 p){ return vn(p)*.52+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.14+vn(p*8.9)*.07; }
        void main(){ vec2 p=vec2(vP.x,vP.y)*.021+uK*13.; float t=uTime; vec2 w=vec2(fb(p*.8+vec2(t*.22,-t*.12)),fb(p*.8+vec2(-t*.15,t*.2)+5.));
          float n=fb(p+w*1.9+vec2(uK<1.5?t*.3:-t*.24,-t*.34)); float top=.50+uK*.13+.24*fb(vec2(vP.x*.013+uK*9.,t*.12));
          float a=smoothstep(top+.1,top-.12,vQ.y+(n-.5)*.34)*smoothstep(.5,.36,abs(vQ.x-.5));
          vec3 c=mix(vec3(.17,.24,.43),vec3(.90,.96,1.),smoothstep(.30,.72,n+(vQ.y-.35)*.25)); c=mix(c,vec3(.93,.97,1.),smoothstep(.26,.05,vQ.y)*.75);
          float fl=step(.985,h21(vec2(floor(t*7.),uK)))*smoothstep(.35,.0,abs(vQ.x-.3-.4*h21(vec2(floor(t*7.),4.)))); c+=vec3(.5,.6,.9)*fl*n;
          gl_FragColor=vec4(c,a*uA*(uK<.5?.82:.95)); }` })); m.frustumCulled = false; m.renderOrder = 3 - k * .1; m.position.z = 4 + k * 26; this.g.add(m); return m; });
    this.balls = Array.from({ length: 46 }, (_, i) => ({ x: (i / 45 - .5) * 250 + Math.sin(i * 7) * 5, d: 2 + (i * 37 % 17), r: 3.5 + (i * 53 % 10) * .75, f: 1 + (i % 5) * .2 }));
    this.b = new THREE.InstancedMesh(lump(1, 2, .08, 3), patch(new THREE.MeshStandardMaterial({ color: '#e6f1ff', roughness: 1, emissive: '#8fb4e8', emissiveIntensity: .25 }), { key: 'plain', snow: 0 }), 46); this.b.frustumCulled = false; scene.add(this.b);
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.P = new THREE.Vector3(); this.S = new THREE.Vector3();
  }
  update(t, frost, course, cam, on, slide = 0) {
    this.g.visible = this.b.visible = on; if (!on) return;
    const ahead = -cam.position.z - frost; // how far the camera is in front of the wall
    this.u.uA.value = ahead > 0 ? smooth(3, 24, ahead) : 0; for (const w of this.walls) w.material.uniforms.uA.value = this.u.uA.value;
    const X = cx(Math.max(frost, 0)); this.g.position.set(X, 0, -frost);
    this.balls.forEach((q, i) => { const s = frost - q.d, y = frost > 0 ? Math.max(course.h3(Math.max(s + slide, 0), q.x), 0) : 0, hop = Math.abs(Math.sin(t * 2.6 * q.f + i)) * 4, k = q.r * smooth(8, 26, ahead);
      this.b.setMatrixAt(i, this.M.compose(this.P.set(X + q.x, y + q.r * .5 + hop, -s), this.Q.setFromEuler(this.E.set(-t * 5 * q.f, i, 0)), this.S.setScalar(k))); }); this.b.instanceMatrix.needsUpdate = true;
  }
}

// Boost: a halo of gold stars round the bird, more of them streaming off behind, and a sunburst glow.
export class Stars {
  constructor(scene) {
    const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .5 : 1; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: .22, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 2 }).translate(0, 0, -.11);
    this.H = 8; this.N = 90; this.m = new THREE.InstancedMesh(geo, patch(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .35, emissive: '#ffb400', emissiveIntensity: .95 }), { key: 'plain', snow: 0 }), this.N); this.m.frustumCulled = false; scene.add(this.m);
    const cols = ['#ffd43b', '#ffe98a', '#ffc21a', '#ffd43b', '#fff3b8'].map(c => new THREE.Color(c)); for (let i = 0; i < this.N; i++) this.m.setColorAt(i, cols[i % 5]);
    this.d = Array.from({ length: this.N - this.H }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0, w: 0, s: 1, L: 1 })); this.i = 0; this.acc = 0; this.k = 0;
    this.u = { uA: { value: 0 }, uT: { value: 0 } };
    this.g = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.-1.; vec3 transformed=position;\n#include <project_vertex>\n}',
      fragmentShader: 'varying vec2 vU; uniform float uA,uT; void main(){ float d=length(vU),a=atan(vU.y,vU.x); float r=.5+.5*sin(a*9.+uT*2.2); r=mix(r,.5+.5*sin(a*14.-uT*3.1),.4); float g=smoothstep(1.,.1,d); gl_FragColor=vec4(mix(vec3(1.,.72,.12),vec3(1.,.95,.62),g),uA*g*(.32+.6*smoothstep(.35,.8,r))); }' }));
    this.g.renderOrder = 3.5; this.g.frustumCulled = false; scene.add(this.g);
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.S = new THREE.Vector3(); this.P = new THREE.Vector3();
  }
  one(p, vs, v) { const q = this.d[this.i = (this.i + 1) % this.d.length], a = Math.random() * 6.283, c = Math.cos(a), s = Math.sin(a); q.p.set(p.x + c * 1.5, p.y + s * 1.5, p.z); q.v.set(c * v, s * v + 1.5, -vs * (.5 + Math.random() * .25)); q.r = a; q.w = (Math.random() - .5) * 16; q.s = .3 + Math.random() * .36; q.L = .6 + Math.random() * .5; q.l = 1; }
  burst(n, p, vs) { while (n--) this.one(p, vs * 1.25, 8 + Math.random() * 8); }
  update(dt, drift, t, p, vs, k, on, cam, back) {
    this.k += (k - this.k) * Math.min(1, dt * 6); const K = this.k; if (on) { this.acc += dt * 34; while (this.acc > 1) { this.acc--; this.one(p, vs, 3 + Math.random() * 5); } }
    let live = K > .02;
    for (let i = 0; i < this.H; i++) { const a = t * 3.4 + i / this.H * 6.283, r = 2.9 + Math.sin(t * 5 + i * 2) * .2; this.P.set(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, p.z + Math.sin(a * 2 + t) * .5); this.m.setMatrixAt(i, this.M.compose(this.P, this.Q.setFromEuler(this.E.set(0, Math.sin(t * 4 + i) * .7, a)), this.S.setScalar(.5 * K * (1 + .2 * Math.sin(t * 9 + i * 1.7))))); }
    this.d.forEach((q, j) => { let z = 0; if (q.l > 0) { live = true; q.l -= dt / q.L; q.v.y -= 5 * dt; q.p.addScaledVector(q.v, dt); q.p.z += drift; q.r += q.w * dt; z = q.s * smooth(0, .35, q.l) * smooth(3, 8, q.p.distanceTo(cam.position)); }
      this.m.setMatrixAt(this.H + j, this.M.compose(q.p, this.Q.setFromEuler(this.E.set(0, q.r * .6, q.r)), this.S.setScalar(z))); });
    this.m.visible = live; this.m.instanceMatrix.needsUpdate = true;
    this.g.visible = K > .02; this.u.uA.value = K * (1 - .65 * back) * (.85 + .12 * Math.sin(t * 8)); this.u.uT.value = t; this.g.position.copy(p).addScaledVector(this.S.subVectors(p, cam.position).normalize(), 2.2); this.g.quaternion.copy(cam.quaternion);
  }
}
