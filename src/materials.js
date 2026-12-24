import * as THREE from 'three';
// ---- Shared look: every material bends with the horizon and can be snowed on. ----
export const U = {
  uTime: { value: 0 }, uFrost: { value: -999 }, uBird: { value: new THREE.Vector3() }, uDeepC: { value: new THREE.Color('#1583bd') },
};
// Matte things need no highlights, so phones and tablets light them the simpler way.
const LITE = matchMedia('(pointer:coarse)').matches;
export const matte = o => { if (!LITE) return new THREE.MeshStandardMaterial(o); const { roughness, ...q } = o; return new THREE.MeshLambertMaterial(q); };
const BEND = '0.00010';
const original = THREE.ShaderChunk.project_vertex;
// Shadows are cast in flat, unbent space.
THREE.ShaderLib.depth.vertexShader = THREE.ShaderLib.depth.vertexShader.replace('#include <project_vertex>', original);
THREE.ShaderChunk.project_vertex = /* glsl */`
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
vec4 lolW = modelMatrix * mvPosition;
#ifdef LOLLOP
  vLolW = lolW.xyz;
#endif
vec2 lolD = lolW.xz - cameraPosition.xz;
lolW.y -= dot( lolD, lolD ) * ${BEND};
mvPosition = viewMatrix * lolW;
gl_Position = projectionMatrix * mvPosition;
`;
export const NOISE = /* glsl */`
uniform float uTime, uFrost; uniform vec3 uBird;
float h21(vec2 p){ p=mod(p,512.); vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float cxf(float s){ return 38.*sin(s/310.)+22.*sin(s/173.+1.3); }
float snowAt(vec3 w){ float k=uFrost+w.z; if(k<-11.) return 0.; if(k>20.) return 1.; return smoothstep(0.,9.,uFrost+w.z+(vn(w.xz*.13)-.5)*22.); }
// The islands are sewn together like a quilt.
vec3 quilt(vec2 su, vec3 g[4]){
  vec2 p=su+vec2(3.*sin(su.y*.11+su.x*.02),2.5*sin(su.x*.08));
  float row=floor(p.x/17.); p.y+=h21(vec2(row,3.))*23.;
  vec2 c=vec2(row,floor(p.y/21.)); vec2 f=vec2(p.x/17.-c.x,p.y/21.-c.y);
  float r=h21(c+7.); vec3 col=r<.3?g[0]:r<.56?g[1]:r<.8?g[2]:g[3];
  float k=h21(c+31.);
  float rows=k<.34?sin(p.y*2.6):k<.6?sin(p.x*2.2):0.;
  col*=1.+rows*.055;
  vec2 e=min(f,1.-f)*vec2(17.,21.); float d=min(e.x,e.y);
  float along=e.x<e.y?p.y:p.x;
  float stitch=smoothstep(.16,.08,abs(d-.75))*step(.45,fract(along*.55));
  col=mix(col*.8,col,smoothstep(.05,.5,d));
  col=mix(col,col*1.25+.1,stitch*.6);
  return col*(.93+.14*vn(su*.35));
}`;
export function patch(mat, { key = 'std', wind = 0, snow = 1, vert = '', vertPars = '', begin = '', normal = '', frag = '', fragPars = '', uniforms = {} } = {}) {
  mat.defines = { ...(mat.defines || {}), LOLLOP: 1 };
  mat.customProgramCacheKey = () => 'lollop-' + key + wind + snow;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLolW; varying vec3 vLolN;\n${NOISE}\n${vertPars}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
          vLolN = normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal);
        #else
          vLolN = normalize(mat3(modelMatrix)*objectNormal);
        #endif
        ${vert}`);
    if (normal) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', normal);
    if (begin) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', begin);
    if (wind) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float wph = instanceMatrix[3].x*.13 + instanceMatrix[3].z*.09;
      #else
        float wph = 0.;
      #endif
      transformed.xz += vec2(sin(uTime*1.7+wph), cos(uTime*1.3+wph*1.4)) * transformed.y*transformed.y*${wind.toFixed(4)};`);
    if (key === 'terrain') sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uDeepC, smoothstep(-2.5,-7.5,vLolW.y));\n#include <opaque_fragment>');
    if (key === 'grass') sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLolW; varying vec3 vLolN;\n${NOISE}\n${fragPars}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${frag}
        ${snow ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80,.88,.98), snowAt(vLolW)*smoothstep(-.1,.55,normalize(vLolN).y));' : ''}`);
  };
  return mat;
}
const C = h => new THREE.Color(h);
const P = o => ({ ...o, grass: o.grass.map(C), leaves: o.leaves, top: C(o.top), hor: C(o.hor), sun: C(o.sun), sand: C(o.sand),
  shallow: C(o.shallow), deep: C(o.deep), amb: C(o.amb), gnd: C(o.gnd), cloud: C(o.cloud) });
export const PALETTES = [
  P({ name: 'Buttonclover', grass: ['#7ccb4a', '#a3dc55', '#56b45c', '#d3e36a'], leaves: ['#3f9e4d', '#6fc04a', '#2f8a5b'], flowers: ['#fff6f0', '#ff7d9c'],
    top: '#2f8fe6', hor: '#c9ecf7', sun: '#fff0c4', sand: '#f8e3b0', shallow: '#5fe0d2', deep: '#1583bd', amb: '#cfe8ff', gnd: '#9ec77a', cloud: '#ffffff', el: .3, si: 3, night: 0 }),
  P({ name: 'Marmalade Downs', grass: ['#e3a03a', '#ecbd55', '#d07c35', '#a5a845'], leaves: ['#e0682f', '#f09a35', '#c4452f'], flowers: ['#fff3d6', '#e8503f'],
    top: '#4a93d9', hor: '#ffe2b0', sun: '#ffd68a', sand: '#ffe9c0', shallow: '#74dcc6', deep: '#1f7fa6', amb: '#ffe9cf', gnd: '#d9a05a', cloud: '#fff6e6', el: .22, si: 3.1, night: 0 }),
  P({ name: 'Lullaby Lilac', grass: ['#a98be0', '#c7a4ee', '#7fa8d8', '#e8a9d6'], leaves: ['#7d5cc9', '#e07fc0', '#5a79cf'], flowers: ['#fff0b8', '#ffffff'],
    top: '#5866cf', hor: '#ffc6d9', sun: '#ffc3a0', sand: '#ffe6dc', shallow: '#8fd6ee', deep: '#4a64bd', amb: '#e6d4ff', gnd: '#b48fd0', cloud: '#ffe7f2', el: .15, si: 2.8, night: .15 }),
  P({ name: 'Petalpuff', grass: ['#8fdcae', '#b5ebb0', '#6cc9b0', '#ffc9cf'], leaves: ['#ff9fbd', '#ffc0d3', '#f77fa5'], flowers: ['#ffffff', '#ffd84f'],
    top: '#54a9ea', hor: '#ffeadb', sun: '#fff0d2', sand: '#fff0dc', shallow: '#8cf0dc', deep: '#2b9ac2', amb: '#ffe9ef', gnd: '#a5dcae', cloud: '#fffafa', el: .27, si: 3, night: 0 }),
  P({ name: 'Emberdusk', grass: ['#d8705a', '#ee9a62', '#a9586f', '#e8b75e'], leaves: ['#8c3f6b', '#d2525a', '#5c3a78'], flowers: ['#ffe08a', '#ffb3a0'],
    top: '#3c4a9c', hor: '#ff9f72', sun: '#ff9a55', sand: '#ffd2a8', shallow: '#e79a98', deep: '#47508f', amb: '#ffc9b8', gnd: '#b5617a', cloud: '#ffc7ad', el: .09, si: 2.9, night: .35 }),
  P({ name: 'Glowworm Hollow', grass: ['#3a9490', '#56b39c', '#4a7fb0', '#7cc99a'], leaves: ['#2b5aa0', '#3f86b0', '#6a55b5'], flowers: ['#9dfff0', '#ffd6ff'],
    top: '#141d52', hor: '#5b6fc0', sun: '#cfe0ff', sand: '#b8c4e6', shallow: '#4fb4c8', deep: '#1b2f72', amb: '#a5b8ff', gnd: '#466a9a', cloud: '#8f9fdc', el: .24, si: 1.9, night: 1 }),
];
export const pal = i => PALETTES[i % PALETTES.length];
