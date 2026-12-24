import * as THREE from 'three';
import { UnrealBloomPass } from './UnrealBloomPass.js'; import { FullScreenQuad } from './Pass.js';
// Finishing touches: the scene is drawn once, a small copy makes the glow, and a single last pass does everything else.
// (Fewer full-screen passes is what leaves room for drawing at a phone's full sharpness.)
const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const SAFE = 'bool bad(vec3 c){ return any(isnan(c))||any(isinf(c))||max(c.r,max(c.g,c.b))>60.; }';
const GLOW = 1400; // longest side the glow is worked out from; it is soft anyway
export class Post {
  constructor(R, blur) {
    this.R = R; this.samples = 4; this.w = this.h = 4; this.quad = new FullScreenQuad(null); this._target();
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .26, .7, .98);
    // One infinite or NaN pixel would otherwise glow into a screen-wide flare, so bad pixels are dropped here.
    this.bloom.materialHighPassFilter.fragmentShader = `uniform sampler2D tDiffuse; uniform float luminosityThreshold,smoothWidth; varying vec2 vUv; ${SAFE}
      vec3 at(vec2 o){ vec3 c=texture2D(tDiffuse,vUv+o).rgb; if(bad(c)) c=vec3(0.); return min(c,vec3(6.)); }
      void main(){ vec2 p=max(fwidth(vUv)*.25,.5/vec2(textureSize(tDiffuse,0))); vec3 c=(at(p)+at(-p)+at(vec2(p.x,-p.y))+at(vec2(-p.x,p.y)))*.25;
        gl_FragColor=vec4(c*smoothstep(luminosityThreshold,luminosityThreshold+smoothWidth,dot(c,vec3(.2126,.7152,.0722))),1.); }`;
    const q = this.bloom._fsQuad, draw = q.render.bind(q); q.render = r => { if (q.material !== this.bloom.blendMaterial) draw(r); }; // the last pass adds the glow itself
    this.u = { tDiffuse: { value: null }, tGlow: { value: null }, uV: { value: 0 }, uF: { value: 0 }, uT: { value: 0 }, uA: { value: 1 }, uS: { value: 0 } };
    this.last = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: VERT, fragmentShader: `uniform sampler2D tDiffuse,tGlow; uniform float uV,uF,uT,uA,uS; varying vec2 vUv; ${SAFE}
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      vec3 at(vec2 q){ vec3 c=texture2D(tDiffuse,q).rgb; if(bad(c)){ vec2 p=3./vec2(textureSize(tDiffuse,0)); c=texture2D(tDiffuse,q+p).rgb; if(bad(c)) c=texture2D(tDiffuse,q-p).rgb; if(bad(c)) c=vec3(.5); } return clamp(c,0.,6.); }
      void main(){ vec2 d=vUv-vec2(.5,.52); float r=length(d*vec2(uA,1.)/max(uA*.62,1.)); vec3 c;
        ${blur ? `float amt=uV*smoothstep(.38,.95,r)*.1;
        if(amt>.0004){ c=vec3(0.); float j=h(vUv*913.+uT); for(int i=0;i<9;i++) c+=at(vUv-d*(float(i)+j)/9.*amt); c/=9.; } else` : ''}
        { c=at(vUv); if(uS>0.){ vec2 p=1./vec2(textureSize(tDiffuse,0)); vec3 a=at(vUv+vec2(p.x,0.)),b=at(vUv-vec2(p.x,0.)),e=at(vUv+vec2(0.,p.y)),f=at(vUv-vec2(0.,p.y));
          c=clamp(c+(c-(a+b+e+f)*.25)*uS,min(c,min(min(a,b),min(e,f))),max(c,max(max(a,b),max(e,f)))); } } // crisper edges, never past a neighbour's own colour
        c+=texture2D(tGlow,vUv).rgb;
        #ifdef TONE_MAPPING
          c=toneMapping(c);
        #endif
        c=linearToOutputTexel(vec4(c,1.)).rgb;
        float l=dot(c,vec3(.3,.59,.11)); c=max(mix(vec3(l),c,1.16),0.); c*=1.-smoothstep(.55,1.05,r)*.26;
        if(uF>.004){ float fr=n(vUv*vec2(uA,1.)*9.)*.5+n(vUv*vec2(uA,1.)*26.)*.3+n(vUv*vec2(uA,1.)*70.)*.2; float e=smoothstep(.95-uF*.55,1.15-uF*.4,r+fr*.42); c=mix(c,vec3(.88,.95,1.),e*uF*.9); }
        gl_FragColor=vec4(c,1.); }` });
  }
  _target() { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, samples: this.samples, resolveDepthBuffer: false }); }
  // w, h in real pixels
  setSize(w, h, samples = this.samples) {
    if (samples !== this.samples) { this.samples = samples; this.w = w; this.h = h; this._target(); } else { this.w = w; this.h = h; this.rt.setSize(w, h); }
    const k = Math.min(1, GLOW / Math.max(w, h)); this.bloom.setSize(Math.round(w * k), Math.round(h * k));
  }
  render(scene, cam) {
    const R = this.R; R.setRenderTarget(this.rt); R.render(scene, cam); this.bloom.render(R, null, this.rt);
    this.u.tDiffuse.value = this.rt.texture; this.u.tGlow.value = this.bloom.renderTargetsHorizontal[0].texture;
    R.setRenderTarget(null); this.quad.material = this.last; this.quad.render(R);
  }
}
