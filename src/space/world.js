// The space scene: baked nebula sky, stars, sun, planets, dust streaks, jump tunnel, lights.
import * as THREE from 'three';
import { damp, rng, lerp } from '../core/util.js';

const NOISE = /* glsl */`
float h31(vec3 p){uvec3 q=uvec3(ivec3(floor(p+.5)))*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15u;n*=2654435769u;return float(n>>8u)*(1./16777216.);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}`;
export { NOISE };

// Each mission has its own weather. c0 deep, c1 body, c2 bright, c3 hot; sun direction and tint; ambient sky/ground light.
export const SKIES = {
  dawn:   { c: ['#1a1030', '#7a3f6d', '#f08a6b', '#ffd9a0'], sun: [0.55, 0.22, -0.8], sunCol: '#ffd3a1', sunI: 3.4, hemi: ['#ffc9b0', '#3a2352'], hI: 1.0, seed: 3.1, dens: 1.0, stars: 0.8, disc: 1 },
  rust:   { c: ['#1c0f16', '#6e2f26', '#d9803b', '#ffe0a3'], sun: [-0.86, 0.36, -0.3], sunCol: '#ffc07a', sunI: 3.4, hemi: ['#ffb98a', '#2e1726'], hI: 0.95, seed: 11.7, dens: 1.1, stars: 0.8, disc: 0.8 },
  fog:    { c: ['#2f6759', '#3b7767', '#5f9c86', '#b5d8bd'], sun: [0.3, 0.75, -0.5], sunCol: '#d8f7dd', sunI: 1.7, hemi: ['#b6ead0', '#123330'], hI: 1.3, seed: 21.3, dens: 1.1, stars: 0, disc: 0, fog: ['#366f60', 0.0046] },
  deep:   { c: ['#0c0a2b', '#2a2a7c', '#7a5ad1', '#8ff0e0'], sun: [-0.4, 0.5, 0.75], sunCol: '#b9c4ff', sunI: 1.9, hemi: ['#8f9bff', '#1a1040'], hI: 1.25, seed: 34.9, dens: 0.95, stars: 1.2, disc: 0 },
  office: { c: ['#26202f', '#6c6480', '#c9bfd6', '#ffffff'], sun: [0.82, 0.48, -0.22], sunCol: '#fff6ea', sunI: 3.0, hemi: ['#e8dcf5', '#3a3046'], hI: 1.05, seed: 47.2, dens: 0.6, stars: 0.7, disc: 0.7 },
  sun:    { c: ['#1e0a0c', '#8a2412', '#ff7a22', '#fff0b8'], sun: [0.0, 0.06, 1.0], sunCol: '#ffb35c', sunI: 5.0, hemi: ['#ff9a55', '#3a0f12'], hI: 0.9, seed: 58.8, dens: 0.9, stars: 0.5, disc: 9 },
  nest:   { c: ['#160a18', '#5e1535', '#cf3b4a', '#ffd0c0'], sun: [0.84, 0.42, -0.26], sunCol: '#ffd0c4', sunI: 3.0, hemi: ['#ff9aa6', '#1f0f2e'], hI: 0.95, seed: 63.4, dens: 1.15, stars: 0.7, disc: 0.8 },
  hush:   { c: ['#030206', '#0d0a18', '#1e1a34', '#4a4470'], sun: [0.1, 0.4, -0.9], sunCol: '#8a86b8', sunI: 0.8, hemi: ['#5a5486', '#08060f'], hI: 0.8, seed: 72.5, dens: 0.6, stars: 0.12, disc: 0 },
  reborn: { c: ['#231238', '#a4508b', '#ffb36b', '#fff2c9'], sun: [0.35, 0.18, -0.9], sunCol: '#ffe2b0', sunI: 3.6, hemi: ['#ffd9b8', '#4a2a5e'], hI: 1.15, seed: 5.6, dens: 1.15, stars: 1.6, disc: 1.4 },
};

export class World {
  constructor(renderer, { low = false } = {}) {
    this.renderer = renderer; this.low = low; this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.8, 40000);
    this.sun = new THREE.DirectionalLight('#fff', 3); this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight('#fff', '#222', 1); this.scene.add(this.hemi);
    this.flash = new THREE.PointLight('#ffd8a0', 0, 900, 1.2); this.scene.add(this.flash);
    this.head = new THREE.DirectionalLight('#ffe2b8', 0.9); this.scene.add(this.head, this.head.target); // the great lamp, always lighting what is ahead
    this.sunDir = new THREE.Vector3(0, 0, -1); this.dim = 1; this.dimTo = 1; this.time = 0;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.backdrop = new THREE.Group(); this.scene.add(this.backdrop); // follows the camera
    this.makeSkyBaker(); this.makeStars(); this.makeDust(); this.makeSunDisc(); this.makeTunnel();
  }

  makeSkyBaker() {
    this.cubeRT = new THREE.WebGLCubeRenderTarget(this.low ? 768 : 1536, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.bakeCam = new THREE.CubeCamera(0.1, 10, this.cubeRT); this.bakeScene = new THREE.Scene();
    this.bakeMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false,
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, seed: { value: 0 }, dens: { value: 1 }, disc: { value: 1 } },
      vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vD;uniform vec3 c0,c1,c2,c3,sunCol,sunDir;uniform float seed,dens,disc;${NOISE}
      void main(){vec3 d=normalize(vD);vec3 q=d*1.35+seed;
       float w1=fbm(q),w2=fbm(q*1.4+4.+w1*2.2);
       float n=fbm(d*2.1+seed+vec3(w1,w2,w1-w2)*2.1);
       float fine=fbm(d*7.+vec3(w2,n,w1)*3.4+seed);
       vec3 bn=normalize(vec3(.35,1.,.22));float band=exp(-pow(max(0.,dot(d,bn)*1.75+(w1-.5)*.9),2.)*1.6);
       float body=smoothstep(.34,.72,n)*dens*(.35+.9*band);
       vec3 col=c0*(.75+.5*w2);
       col=mix(col,c1,clamp(body,0.,1.));
       col=mix(col,c2,clamp(smoothstep(.5,.82,n*.62+fine*.5)*band*dens,0.,1.)*.85);
       float lace=pow(max(0.,smoothstep(.5,.78,fine)*smoothstep(.44,.7,n)),2.)*band*dens;
       col+=c3*lace*.9;
       float lane=smoothstep(.48,.7,fbm(d*3.3+vec3(w2,w1,n)*1.6+seed*1.3));col*=mix(1.,.28,lane*band*.85);
       float s=max(dot(d,sunDir),0.);
       col+=sunCol*(pow(max(0.,s),6.)*.1+pow(max(0.,s),40.)*.22+pow(max(0.,s),300.)*.6)*(.35+.65*min(disc,1.6))*(.7+.6*fine);
       gl_FragColor=vec4(col,1.);}` });
    const m = new THREE.Mesh(new THREE.SphereGeometry(5, 48, 32), this.bakeMat); this.bakeScene.add(m, this.bakeCam);
  }
  setSky(name) { this.disc.material.uniforms.power.value = 1;
    const S = SKIES[name]; this.skyName = name; this.sky = S; const u = this.bakeMat.uniforms;
    S.c.forEach((c, i) => u['c' + i].value.set(c)); u.sunCol.value.set(S.sunCol); this.sunDir.set(...S.sun).normalize(); u.sunDir.value.copy(this.sunDir); u.seed.value = S.seed; u.dens.value = S.dens; u.disc.value = S.disc;
    const r = this.renderer, tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; this.bakeCam.update(r, this.bakeScene); r.toneMapping = tm;
    this.scene.background = this.cubeRT.texture;
    const env = this.pmrem.fromCubemap(this.cubeRT.texture); if (this.envRT) this.envRT.dispose(); this.envRT = env; this.scene.environment = env.texture; this.scene.environmentIntensity = 0.7;
    this.sun.color.set(S.sunCol); this.sun.intensity = S.sunI; this.hemi.color.set(S.hemi[0]); this.hemi.groundColor.set(S.hemi[1]); this.hemi.intensity = S.hI;
    this.scene.fog = S.fog ? new THREE.FogExp2(S.fog[0], S.fog[1]) : null;
    this.starMat.uniforms.amt.value = S.stars; this.disc.visible = S.disc > 0; this.disc.material.uniforms.col.value.set(S.sunCol); this.disc.scale.setScalar(900 * (S.disc > 2 ? S.disc * 0.75 : S.disc)); this.disc.position.copy(this.sunDir).multiplyScalar(18000);
    this.dustMat.uniforms.col.value.set(S.hemi[0]).lerp(new THREE.Color('#fff'), 0.4); this.dim = this.dimTo = 1;
  }
  makeStars() {
    const N = this.low ? 1800 : 3600, R = rng(7), p = new Float32Array(N * 3), a = new Float32Array(N * 2), c = new Float32Array(N * 3), tint = ['#ffffff', '#ffe3c2', '#cfe0ff', '#ffd0d8', '#fff4d6'].map((x) => new THREE.Color(x));
    for (let i = 0; i < N; i++) { const z = R() * 2 - 1, t = R() * 6.283, s = Math.sqrt(1 - z * z); p.set([s * Math.cos(t) * 20000, z * 20000, s * Math.sin(t) * 20000], i * 3); a.set([R() ** 5, R()], i * 2); const k = tint[(R() * 5) | 0]; c.set([k.r, k.g, k.b], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.starMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, uniforms: { t: { value: 0 }, px: { value: 1 }, amt: { value: 1 } },
      vertexShader: 'attribute vec2 a;varying vec3 vC;uniform float t,px,amt;void main(){float tw=.75+.25*sin(t*(1.+a.y*3.)+a.y*50.);vC=color*(.35+a.x*3.2)*tw*amt;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=px*(1.3+a.x*3.4);}',
      fragmentShader: 'varying vec3 vC;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);float k=smoothstep(.5,.05,d);if(k<.01)discard;gl_FragColor=vec4(vC*k,1.);}' });
    this.stars = new THREE.Points(g, this.starMat); this.stars.frustumCulled = false; this.backdrop.add(this.stars);
  }
  makeSunDisc() {
    this.disc = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { col: { value: new THREE.Color() }, t: { value: 0 }, power: { value: 1 } },
      vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);float s=length(modelMatrix[0].xyz);c.xy+=position.xy*s;gl_Position=projectionMatrix*c;}',
      fragmentShader: 'varying vec2 v;uniform vec3 col;uniform float t,power;void main(){float d=length(v)*3.;float a=atan(v.y,v.x);float ray=.5+.5*sin(a*9.+sin(a*4.+t*.13)*2.+t*.1);float core=smoothstep(1.02,.94,d);float halo=exp(-d*1.7)*.95+exp(-d*.8)*.12*ray;halo*=smoothstep(3.,1.4,d);vec3 c=mix(col,vec3(1.),.55)*core*5.+col*halo*1.6;gl_FragColor=vec4(c*power,1.);}' }));
    this.disc.frustumCulled = false; this.disc.renderOrder = -5; this.backdrop.add(this.disc);
  }
  makeDust() { // specks wrap around the camera and stretch with velocity: the main sense of speed
    const N = this.low ? 260 : 520, p = new Float32Array(N * 6), e = new Float32Array(N * 2), R = rng(99);
    for (let i = 0; i < N; i++) { const v = [R() * 400, R() * 400, R() * 400]; p.set([...v, ...v], i * 6); e.set([0, 1], i * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    this.dustMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { cam: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3() }, col: { value: new THREE.Color('#fff') }, amt: { value: 1 } },
      vertexShader: 'attribute float e;uniform vec3 cam,vel;varying float vA;void main(){vec3 q=mod(position-cam,400.)-200.;vec3 w=q+cam-vel*e*.075;w+=normalize(vel+.0001)*(-e)*.3;float d=length(q);vA=smoothstep(200.,90.,d)*smoothstep(4.,16.,d)*(1.-e*.9);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
      fragmentShader: 'varying float vA;uniform vec3 col;uniform float amt;void main(){gl_FragColor=vec4(col*vA*.8*amt,1.);}' });
    this.dust = new THREE.LineSegments(g, this.dustMat); this.dust.frustumCulled = false; this.scene.add(this.dust);
  }
  makeTunnel() { // jump effect: streaks of light rushing past
    this.tunMat = new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, amt: { value: 0 }, a: { value: new THREE.Color('#ffb648') }, b: { value: new THREE.Color('#e8503a') }, c: { value: new THREE.Color('#6fd6c4') } },
      vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;uniform float t,amt;uniform vec3 a,b,c;${NOISE}
      void main(){float an=atan(p.y,p.x);float z=p.z;float s=0.;vec3 col=vec3(0.);
       for(int i=0;i<3;i++){float k=float(i);float cells=34.+k*28.;float id=floor((an/6.2831853+.5)*cells);float r=h31(vec3(id,k,3.));float x=fract((an/6.2831853+.5)*cells)-.5;
        float f=fract(z*.012*(1.+k*.4)+r*7.+t*(1.1+r*1.6));float st=smoothstep(0.,.08,f)*smoothstep(.75,.1,f)*smoothstep(.5,.05,abs(x)*(1.3+r));col+=mix(mix(a,b,r),c,step(.72,r))*st*(.35+r)*1.7;}
       float q=n3(vec3(cos(an)*3.,sin(an)*3.,z*.02+t*4.));col+=mix(b,a,q)*q*q*.5;
       float end=smoothstep(-118.,-60.,z);float core=smoothstep(-70.,-120.,z);col=col*end+vec3(1.,.86,.6)*core*2.4;
       gl_FragColor=vec4(col*amt,1.);}` });
    const g = new THREE.CylinderGeometry(9, 14, 240, 48, 1, true); g.rotateX(-Math.PI / 2); this.tunnel = new THREE.Mesh(g, this.tunMat); this.tunnel.frustumCulled = false; this.tunnel.visible = false; this.tunnel.renderOrder = 50; this.scene.add(this.tunnel);
  }

  makePlanet({ r = 1800, pos = [3000, -900, -7000], c = ['#7a4b6a', '#e8a07a', '#fff0d0'], bands = 6, ring = null, seed = 1, rim = '#ffd0a0' }) {
    const g = new THREE.Group(); g.position.set(...pos);
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 40), new THREE.ShaderMaterial({ uniforms: { a: { value: new THREE.Color(c[0]) }, b: { value: new THREE.Color(c[1]) }, c: { value: new THREE.Color(c[2]) }, rim: { value: new THREE.Color(rim) }, sd: { value: this.sunDir }, bands: { value: bands }, seed: { value: seed }, dim: { value: 1 } },
      vertexShader: 'varying vec3 n,o,v;void main(){o=normalize(position);n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);v=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec3 n,o,v;uniform vec3 a,b,c,rim,sd;uniform float bands,seed,dim;${NOISE}
      void main(){float w=fbm(o*vec3(2.,5.,2.)+seed);float t=fbm(vec3(o.x*1.5,o.y*bands+w*1.6,o.z*1.5)+seed*2.);float f=fbm(o*8.+w*3.+seed);vec3 col=mix(a,b,smoothstep(.3,.62,t));col=mix(col,c,smoothstep(.55,.8,t*.7+f*.35));
       float l=dot(n,sd);float day=smoothstep(-.12,.5,l);float fr=pow(max(0.,1.-max(dot(n,v),0.)),3.);col=col*(.05+1.15*day)+rim*fr*(.12+1.3*smoothstep(-.35,.4,l));gl_FragColor=vec4(col*dim,1.);}` }));
    g.add(m);
    const at = new THREE.Mesh(new THREE.SphereGeometry(r * 1.045, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { rim: { value: new THREE.Color(rim) }, sd: { value: this.sunDir } }, vertexShader: 'varying vec3 n,v;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);v=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'varying vec3 n,v;uniform vec3 rim,sd;void main(){float f=pow(max(0.,clamp(-dot(n,v)*3.2,0.,1.)),2.2);gl_FragColor=vec4(rim*f*.8*smoothstep(-.4,.5,dot(n,sd)),1.);}' })); g.add(at);
    if (ring) { const rg = new THREE.RingGeometry(r * 1.35, r * 2.3, 128, 1); const rm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { col: { value: new THREE.Color(ring) }, r: { value: r } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p;uniform vec3 col;uniform float r;${NOISE} void main(){float d=length(p.xy)/r;float b=n3(vec3(d*26.,1.,2.))*.6+n3(vec3(d*80.,4.,2.))*.4;float a=smoothstep(1.35,1.45,d)*smoothstep(2.3,2.1,d)*b;gl_FragColor=vec4(col*(.5+b),a*.75);}` }); const rr = new THREE.Mesh(rg, rm); rr.rotation.set(-1.25, 0.25, 0); g.add(rr); }
    this.backdrop.add(g); (this.planets ||= []).push(g); return g;
  }
  clearPlanets() { (this.planets || []).forEach((p) => { p.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); p.removeFromParent(); }); this.planets = []; }
  boom(pos, color, power) { this.flash.position.copy(pos); this.flash.color.set(color); this.flash.intensity = Math.max(this.flash.intensity, power); }
  update(dt, vel) {
    this.time += dt; this.dim = damp(this.dim, this.dimTo, 1.2, dt);
    this.scene.backgroundIntensity = this.dim; this.scene.environmentIntensity = 0.7 * this.dim; this.sun.intensity = this.sky.sunI * lerp(0.25, 1, this.dim); this.hemi.intensity = this.sky.hI * lerp(0.45, 1, this.dim);
    this.flash.intensity = damp(this.flash.intensity, 0, 7, dt); this.starMat.uniforms.t.value = this.time; this.starMat.uniforms.amt.value = this.sky.stars * this.dim; this.disc.material.uniforms.t.value = this.time;
    const c = this.camera.position; this.backdrop.position.copy(c); this.sun.position.copy(c).addScaledVector(this.sunDir, 500); this.sun.target.position.copy(c);
    this.head.position.copy(c); this.head.target.position.set(0, -0.12, -100).applyQuaternion(this.camera.quaternion).add(c); this.dustMat.uniforms.cam.value.copy(c); this.dustMat.uniforms.vel.value.copy(vel);
    const T = this.tunMat.uniforms; this.tunnel.visible = T.amt.value > 0.003; if (this.tunnel.visible) { T.t.value += dt; this.tunnel.position.copy(c); }
  }
}
