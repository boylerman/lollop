import * as THREE from 'three';
import { cx } from './course.js';
import { U, NOISE, pal } from './materials.js';
import { lump, merge, part } from './island.js';

export class Env {
  constructor(scene) {
    this.scene = scene; const p = pal(0);
    this.cur = {}; for (const k of ['top', 'hor', 'sun', 'shallow', 'deep', 'amb', 'gnd', 'cloud']) this.cur[k] = p[k].clone();
    this.cur.el = p.el; this.cur.si = p.si; this.cur.night = p.night;
    this.sunDir = new THREE.Vector3(); this.chill = 0;
    scene.fog = new THREE.Fog(p.hor.clone(), 170, 980);
    this.hemi = new THREE.HemisphereLight(p.amb, p.gnd, 1.9); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(p.sun, 3); this.sun.castShadow = true; scene.add(this.sun, this.sun.target);
    this.fill = new THREE.DirectionalLight('#fff4e4', .55); this.fill.position.set(-.35, .7, 1); scene.add(this.fill);
    const sc = this.sun.shadow; sc.mapSize.set(2048, 2048); sc.camera.left = sc.camera.bottom = -62; sc.camera.right = sc.camera.top = 62; sc.camera.near = 1; sc.camera.far = 330; sc.bias = -.0006; sc.normalBias = .12;
    this.su = { uTop: { value: this.cur.top }, uHor: { value: this.cur.hor }, uSunC: { value: this.cur.sun }, uSunD: { value: this.sunDir }, uNight: { value: 0 }, uChill: { value: 0 }, uTime: U.uTime, uFrost: U.uFrost, uBird: U.uBird, uDeepC: U.uDeepC };
    U.uDeepC.value = this.cur.deep;
    const SKY = `uniform vec3 uTop,uHor,uSunC,uSunD; uniform float uNight,uChill;
      vec3 skyc(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uHor,uTop,1.-exp(-y*3.4)); float a=max(dot(d,uSunD),0.);
        c+=uSunC*(pow(a,6.)*.12+pow(a,48.)*.24); return mix(c,vec3(dot(c,vec3(.33)))*vec3(.85,.95,1.1),uChill*.55); }`;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1300, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.su,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }',
      fragmentShader: `${NOISE} ${SKY} varying vec3 vD; uniform vec3 uDeepC;
      void main(){ vec3 d=normalize(vD); vec3 c=mix(skyc(d),uDeepC,smoothstep(-.17,-.3,d.y)); float a=dot(d,uSunD);
        float disc=smoothstep(.9972,.9979,a); c=mix(c,uSunC*mix(2.6,1.5,uNight),disc);
        vec2 q=d.xz/(max(d.y,0.)+.22); float ci=vn(q*vec2(1.5,5.)+uTime*.01)*.6+vn(q*vec2(4.,11.)-uTime*.015)*.4;
        c=mix(c,mix(uHor,vec3(1.),.45),smoothstep(.52,.95,ci)*smoothstep(.04,.3,d.y)*.45*(1.-uNight*.6));
        if(uNight>.05&&d.y>0.){ vec2 sp=vec2(atan(d.x,d.z)*46.,d.y*52.); vec2 id=floor(sp); vec2 f=fract(sp)-.5; float r=h21(id);
          c+=vec3(1.,.95,.85)*smoothstep(.13,.0,length(f-(vec2(h21(id+3.),h21(id+9.))-.5)*.6))*step(.8,r)*uNight*(.7+.5*sin(uTime*2.+r*90.))*1.4; }
        gl_FragColor=vec4(c,1.); }` }));
    this.sky.renderOrder = -10; this.sky.frustumCulled = false; scene.add(this.sky);
    // ---- sea
    const g = new THREE.PlaneGeometry(2400, 2400, 110, 110).rotateX(-Math.PI / 2);
    this.sea = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, uniforms: { ...this.su, uFlow: this.flow = { value: 0 }, uSh: { value: this.cur.shallow }, uDp: { value: this.cur.deep } },
      vertexShader: `varying vec3 vW; varying float vF; void main(){ vec4 lw=modelMatrix*vec4(position,1.); vW=lw.xyz; vec2 d=lw.xz-cameraPosition.xz; lw.y-=dot(d,d)*.00010; vec4 mv=viewMatrix*lw; vF=-mv.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `${NOISE} ${SKY} varying vec3 vW; varying float vF; uniform vec3 uSh,uDp; uniform float uFlow;
      float wv(vec2 p){ p.y-=uFlow; return vn(p*.16+uTime*vec2(.25,.18))*1.6+vn(p*.41-uTime*vec2(.3,.42))*.7+vn(p*1.1+uTime*vec2(.7,-.5))*.24; }
      void main(){ vec3 V=normalize(cameraPosition-vW); float e=.35, far=smoothstep(500.,60.,vF);
        float h=wv(vW.xz); vec3 n=normalize(vec3((h-wv(vW.xz+vec2(e,0.)))/e*.42*(.3+far),1.,(h-wv(vW.xz+vec2(0.,e)))/e*.42*(.3+far)));
        float fr=.04+.96*pow(1.-max(dot(n,V),0.),4.); vec3 r=reflect(-V,n); r.y=abs(r.y);
        vec3 body=mix(uDp,uSh,.10+.22*smoothstep(1.1,2.1,h)); vec3 c=mix(body,skyc(r),clamp(fr,0.,.85));
        float sp=pow(max(dot(r,uSunD),0.),220.); c+=uSunC*sp*1.5; 
        vec2 tc=(vW.xz-vec2(0.,uFlow))*1.1; float tw=step(.9,h21(floor(tc)+floor(uTime*3.)))*smoothstep(.3,.05,length(fract(tc)-.5))*pow(max(dot(r,uSunD),0.),18.); c+=uSunC*tw*1.3;
        float cap=smoothstep(2.1,2.26,h)*far; c=mix(c,vec3(1.),cap*.4);
        float ice=snowAt(vW); c=mix(c,vec3(.72,.86,.95),ice*.5);
        c=mix(c,uHor,smoothstep(170.,980.,vF)); gl_FragColor=vec4(c,mix(.68,.97,smoothstep(20.,160.,vF))); }` }));
    this.floor = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: this.cur.deep })); this.floor.material.color = this.cur.deep; this.floor.frustumCulled = false; scene.add(this.floor);
    this.sea.frustumCulled = false; this.sea.renderOrder = 1; scene.add(this.sea);
    // ---- clouds
    this.clouds = []; const cm = this.cloudMat = new THREE.MeshStandardMaterial({ roughness: 1, emissive: '#ffffff', emissiveIntensity: .36, fog: true });
    const kinds = [[[0, 0, 0, 7], [7, -1, 1, 5], [-7, -1, -1, 5.4], [2, 3.5, 0, 5], [12, -2, 0, 3.2], [-12, -2, 1, 3.4]], [[0, 0, 0, 6], [6, 1, 2, 6.5], [12, -1, 0, 4.4], [-6, -1.4, 0, 4]], [[0, 0, 0, 5], [5, -.6, 0, 3.8], [-5, -.8, 0, 3.6], [0, 2.6, 0, 3.4]]];
    kinds.forEach((k, n) => { const gg = merge(k.map(([x, y, z, r], j) => part(lump(r, 3, .035, j + n), '#ffffff', { p: [x, y, z], s: [1, .78, 1] })));
      const m = new THREE.InstancedMesh(gg, cm, 24); m.frustumCulled = false; scene.add(m); for (let j = 0; j < 24; j++) this.clouds.push({ m, j, s: Math.random() * 1150 - 80, ...this._cl() }); });
    this.first = true;
  }
  _cl() { const near = Math.random() < .22; return { u: near ? (Math.random() - .5) * 70 : (Math.random() < .5 ? -1 : 1) * (70 + Math.random() * 420), y: near ? 60 + Math.random() * 14 : 48 + Math.random() * 90, k: .8 + Math.random() * 1.5, r: Math.random() * 6.3 }; }
  update(dt, isle, s, birdY, cam, chill, snap, drift = 0) {
    this.flow.value += drift;
    const p = pal(isle), k = snap ? 1 : 1 - Math.exp(-dt * .55), c = this.cur;
    for (const n of ['top', 'hor', 'sun', 'shallow', 'deep', 'amb', 'gnd', 'cloud']) c[n].lerp(p[n], k);
    for (const n of ['el', 'si', 'night']) c[n] += (p[n] - c[n]) * k;
    this.chill += (chill - this.chill) * Math.min(1, dt * 2);
    const az = .42; this.sunDir.set(Math.sin(az) * Math.cos(c.el), Math.sin(c.el), -Math.cos(az) * Math.cos(c.el)).normalize();
    this.su.uNight.value = c.night; this.su.uChill.value = this.chill;
    this.scene.fog.color.copy(c.hor).lerp(WHITE, this.chill * .25);
    this.hemi.color.copy(c.amb); this.hemi.groundColor.copy(c.gnd); this.hemi.intensity = 1.65 - c.night * .3;
    this.sun.color.copy(c.sun); this.sun.intensity = c.si * (1 - this.chill * .35);
    const bx = cx(s), t = this.sun.target.position.set(Math.round(bx + 4), Math.round(birdY * .4), -Math.round(s + 26));
    this.sun.position.set(t.x + 78, t.y + 120, t.z - 96);
    this.cloudMat.color.copy(c.cloud); this.cloudMat.emissive.copy(c.cloud).lerp(c.hor, .4);
    this.sea.position.set(Math.round(cam.position.x / 20) * 20, 0, Math.round(cam.position.z / 20) * 20);
    this.floor.position.copy(this.sea.position).y = -9.3;
    for (const q of this.clouds) { let moved = this.first || drift > 0; q.s -= drift; if (q.s < s - 90) { q.s += 1200; Object.assign(q, this._cl()); moved = true; } if (q.s > s + 1300) { q.s = s + Math.random() * 1100; moved = true; }
      if (moved) { q.m.setMatrixAt(q.j, new THREE.Matrix4().compose(new THREE.Vector3(cx(q.s) + q.u, q.y, -q.s), new THREE.Quaternion().setFromAxisAngle(UP, Math.sin(q.r) * .6), new THREE.Vector3(q.k, q.k, q.k))); q.m.instanceMatrix.needsUpdate = true; } }
    this.first = false;
  }
}
const UP = new THREE.Vector3(0, 1, 0), WHITE = new THREE.Color('#e8f2ff');
