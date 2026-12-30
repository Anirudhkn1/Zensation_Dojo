/* ZENSATION DOJO — Events backdrop: a living matsuri street.
   The picture is a path-traced 3D render with two companion maps, and a small WebGL shader brings it to life:
     street-*.webp   the finished frame
     street-*-g.webp only the light the paper lanterns add (so their flicker lights the stalls and wet stone too)
     street-*-z.webp inverse depth (white = near), used for a true walk-in and parallax
   No WebGL / reduced motion / file:// → the CSS background on .fest__art simply stays. */
(function () {
  'use strict';
  const sec = document.getElementById('events'), cam = sec && sec.querySelector('.fest__cam'), art = sec && sec.querySelector('.fest__art');
  if (!cam || !art || !('IntersectionObserver' in window)) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  /* lanterns: x, y of the hook, height — all in image space (0–1, y down), nearest first. Exported with the render. */
  const SETS = {
    wide: { base: 'assets/fest/street-wide', aspect: 16 / 9, vp: [0.5, 0.697], lan: [[0.8009, -0.0116, 0.1797], [0.1666, -0.0093, 0.1791], [0.7445, 0.1392, 0.1476], [0.2300, 0.1407, 0.1472], [0.7055, 0.2245, 0.1248], [0.2738, 0.2256, 0.1245], [0.6771, 0.2712, 0.1076], [0.3058, 0.2719, 0.1074], [0.6554, 0.2931, 0.0944], [0.3302, 0.2937, 0.0942]], steam: [[0.905, 0.80, 0.17], [0.765, 0.715, 0.09], [0.012, 0.83, 0.17]] },
    tall: { base: 'assets/fest/street-tall', aspect: 9 / 16, vp: [0.5, 0.69], lan: [[0.9519, 0.3336, 0.0868], [0.0044, 0.3343, 0.0866], [0.8968, 0.3513, 0.0761], [0.0665, 0.3518, 0.0760], [0.8548, 0.3841, 0.0682], [0.1138, 0.3845, 0.0681], [0.8219, 0.4278, 0.0621], [0.1510, 0.4281, 0.0620], [0.7943, 0.4560, 0.0569], [0.1821, 0.4563, 0.0568]], steam: [] }
  };
  const MAXL = 10;

  const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FRAG = `
precision highp float;
varying vec2 v;
uniform sampler2D uC,uG,uZ;
uniform vec2 uCover,uVP,uPan; uniform float uAsp,uT,uDolly,uWind;
uniform vec3 uL[${MAXL}]; uniform vec3 uS[3];
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+17.1;a*=.5;}return s;}
vec2 at(vec2 p,float d){return uVP+(p-uVP)/(1.+uDolly*d)-uPan*(d-.12);}
void main(){
  vec2 p=(v-.5)*uCover+vec2(.5,.5);
  // walk-in: march from the lens into the depth map and stop at the first surface, so near things cleanly cover far ones
  float d1=1.,z1=0.,d0=1.,z0=1.; vec2 s=p;
  for(int i=0;i<22;i++){
    float u=max(0.,1.-float(i)/21.); d1=u*(.35+.65*u); s=at(p,d1); z1=texture2D(uZ,s).r;
    if(z1>=d1) break;
    d0=d1; z0=z1;
  }
  if(d1<1.){ float a=d0-z0, b=z1-d1; s=at(p,mix(d0,d1,clamp(a/max(a+b,1e-4),0.,1.))); }
  s=clamp(s,.001,.999);
  // lanterns swing from their hooks
  for(int i=0;i<${MAXL};i++){
    vec3 L=uL[i]; if(L.z<=0.) continue;
    vec2 q=(s-L.xy)*vec2(uAsp,1.)/L.z;
    if(q.y>0.&&q.y<1.3&&abs(q.x)<.6){
      float ph=float(i)*1.7, a=(.030*sin(uT*1.25+ph)+.014*sin(uT*2.1+ph*2.3))*(1.+uWind*2.2)+uWind*.03;
      float m=(1.-smoothstep(.32,.56,abs(q.x)))*(1.-smoothstep(1.05,1.28,q.y));
      s.x-=a*q.y*m*L.z/uAsp;
    }
  }
  float z=texture2D(uZ,s).r;
  vec3 c=texture2D(uC,s).rgb, g=texture2D(uG,s).rgb;
  // candle-like flicker, slow and local
  float f=n(vec2(s.x*5.+floor(s.y*2.)*3.,uT*1.6))*.6+n(vec2(s.x*11.,uT*5.))*.25+n(vec2(uT*.7,3.))*.15;
  c+=g*(f-.52)*.42;
  // stars breathe
  float sky=(1.-smoothstep(.006,.028,z))*step(s.y,uVP.y), lum=dot(c,vec3(.3,.6,.1));
  c*=1.+sky*smoothstep(.30,.7,lum)*(n(s*vec2(420.,260.)+uT*1.4)-.45)*1.1;
  // warm haze between the stalls, thicker with distance
  float hz=fbm(vec2(s.x*3.2-uT*.035,s.y*4.6+uT*.02));
  float far=(1.-smoothstep(.05,.55,z))*(1.-sky)*smoothstep(.2,.7,s.y);
  c+=vec3(.95,.55,.30)*hz*hz*far*.17;
  // steam off the griddles
  for(int i=0;i<3;i++){
    vec3 S=uS[i]; if(S.z<=0.) continue;
    vec2 q=(s-S.xy)*vec2(uAsp,1.)/S.z; float up=-q.y;
    if(up>-.1&&up<2.2){
      float w=.30+up*.30, x=q.x+(fbm(vec2(up*1.6-uT*.55,float(i)*9.))-.47)*up*.9-uWind*up*.5;
      float d=fbm(vec2(x*3.4,up*2.6+uT*.62)+float(i)*5.);
      c+=vec3(1.,.86,.70)*(1.-smoothstep(0.,w,abs(x)))*smoothstep(-.1,.25,up)*(1.-smoothstep(.5,2.1,up))*smoothstep(.34,.78,d)*.30;
    }
  }
  gl_FragColor=vec4(c,1.);
}`;

  const canvas = document.createElement('canvas'); canvas.className = 'fest__gl';
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;
  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  let prog, U = {};
  function setup() {
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
    ['uC', 'uG', 'uZ', 'uCover', 'uVP', 'uPan', 'uAsp', 'uT', 'uDolly', 'uWind', 'uL', 'uS'].forEach((k) => { U[k] = gl.getUniformLocation(prog, k); });
    ['uC', 'uG', 'uZ'].forEach((k, i) => gl.uniform1i(U[k], i));
  }
  try { setup(); } catch (e) { return; }

  const petals = document.createElement('canvas'); petals.className = 'fest__petals'; const cx = petals.getContext('2d');

  /* ───────── pictures ───────── */
  let set = null, ready = false, token = 0, tex = [];
  const pick = () => (cam.clientWidth / cam.clientHeight < 0.85 ? 'tall' : 'wide');
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  function use(name) {
    if (set === name) return; set = name; ready = false; const my = ++token, S = SETS[name];
    Promise.all(['', '-g', '-z'].map((k) => load(S.base + k + '.webp'))).then((im) => {
      if (my !== token) return;
      tex.forEach((t) => gl.deleteTexture(t));
      tex = im.map((m, i) => {
        const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, m);
        [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach((q) => gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]));
        return t;
      });
      const L = new Float32Array(MAXL * 3); S.lan.slice(0, MAXL).forEach((l, i) => L.set(l, i * 3)); gl.uniform3fv(U.uL, L);
      const st = new Float32Array(9); S.steam.forEach((l, i) => st.set(l, i * 3)); gl.uniform3fv(U.uS, st);
      gl.uniform2fv(U.uVP, S.vp); gl.uniform1f(U.uAsp, S.aspect);
      ready = true; size(); draw(); sec.classList.add('is-gl');
    }).catch(() => { /* e.g. file:// — keep the still picture */ });
  }

  /* ───────── size ───────── */
  let W = 0, H = 0, dpr = 1, quality = 1;
  function size() {
    W = cam.clientWidth; H = cam.clientHeight; if (!W || !H) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2) * quality;
    const cap = Math.min(1, 2000 / (Math.max(W, H) * dpr));
    canvas.width = Math.round(W * dpr * cap); canvas.height = Math.round(H * dpr * cap); gl.viewport(0, 0, canvas.width, canvas.height);
    const pd = Math.min(window.devicePixelRatio || 1, 1.5); petals.width = Math.round(W * pd); petals.height = Math.round(H * pd); cx.setTransform(pd, 0, 0, pd, 0, 0);
    if (set) { const a = SETS[set].aspect, v = W / H, k = 0.965; gl.uniform2f(U.uCover, (v > a ? 1 : v / a) * k, (v > a ? a / v : 1) * k); }
    seed();
  }

  /* ───────── petals: soft sprites, tumbling in 3D, near ones out of focus ───────── */
  const sprites = [];
  (function bake() {
    [['#ffe9ee', '#f6a9bd'], ['#ffdfe6', '#ee93ab'], ['#fff4f2', '#f8bfcc']].forEach((c) => [0, 2.2, 6].forEach((blur) => {
      const s = document.createElement('canvas'); s.width = s.height = 96; const g = s.getContext('2d'); g.translate(48, 48);
      if (blur && 'filter' in g) g.filter = 'blur(' + blur + 'px)';
      const gr = g.createLinearGradient(0, -28, 0, 30); gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1]); g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, 30); g.bezierCurveTo(-26, 14, -24, -20, -7, -29); g.lineTo(0, -21); g.lineTo(7, -29); g.bezierCurveTo(24, -20, 26, 14, 0, 30); g.fill();
      if (!blur) { g.strokeStyle = 'rgba(214,96,128,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 28); g.quadraticCurveTo(2, 4, 0, -14); g.stroke(); }
      sprites.push(s);
    }));
  })();
  let P = [];
  const born = (first) => {
    const z = Math.pow(Math.random(), 1.8);                            // 0 far … 1 right in front of the lens
    return { x: Math.random() * (W + 300) - 60, y: first ? Math.random() * H : -40 - Math.random() * 120, z, r: 4 + z * 15, vy: 20 + z * 62, sp: sprites[Math.floor(Math.random() * 3) * 3 + (z > 0.82 ? 2 : z > 0.6 ? 1 : 0)],
      a: Math.random() * 6.28, va: (Math.random() - 0.5) * 1.6, f: Math.random() * 6.28, vf: 1.2 + Math.random() * 2, o: z > 0.82 ? 0.5 : 0.62 + z * 0.35 };
  };
  function seed() { const n = Math.round(Math.min(46, 12 + W / 42)); if (P.length !== n) P = Array.from({ length: n }, () => born(true)); }
  function drawPetals(dt, wind) {
    cx.clearRect(0, 0, W, H);
    for (let i = 0; i < P.length; i++) {
      const p = P[i]; p.f += p.vf * dt; p.a += p.va * dt * (1 + wind);
      p.x -= (14 + wind * 150 + 16 * Math.sin(p.f * 0.7)) * (0.35 + p.z) * dt; p.y += p.vy * (0.8 + 0.3 * Math.sin(p.f)) * dt;
      if (p.y > H + 40 || p.x < -80) { P[i] = born(false); continue; }
      const face = Math.cos(p.f), s = p.r / 30;                       // turning edge-on, catching the lantern light as it faces us
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.scale(s, s * (0.18 + 0.82 * Math.abs(face))); cx.globalAlpha = p.o * (0.62 + 0.38 * Math.abs(face)); cx.drawImage(p.sp, -48, -48); cx.restore();
    }
  }

  /* ───────── loop: springs for camera, gusts for wind ───────── */
  let live = false, raf = 0, last = 0, t = 0, mx = 0, my = 0, px = 0, py = 0, dolly = 0, slow = 0, frames = 0;
  const target = () => { const r = sec.getBoundingClientRect(), vh = window.innerHeight; return Math.min(1, Math.max(0, (vh * 0.6 - r.top) / Math.max(1, r.height - vh * 0.4))); };
  let wind = 0;
  function draw() {
    if (!ready) return;
    const S = SETS[set];
    gl.uniform1f(U.uT, t); gl.uniform1f(U.uWind, wind); gl.uniform1f(U.uDolly, 0.02 + dolly * 0.26);
    gl.uniform2f(U.uPan, (px * 0.016 + Math.sin(t * 0.23) * 0.003) / Math.max(1, S.aspect * 0.75), py * 0.008 + Math.sin(t * 0.31) * 0.0018);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function tick(now) {
    if (!live) { raf = 0; return; }
    const raw = (now - last) / 1000, dt = Math.min(0.05, raw || 0.016); last = now; t += dt;
    const k = 1 - Math.exp(-dt * 3.2); px += (mx - px) * k; py += (my - py) * k; dolly += (target() - dolly) * (1 - Math.exp(-dt * 4.5));
    wind = Math.pow(Math.max(0, Math.sin(t * 0.21) * 0.6 + Math.sin(t * 0.37 + 1) * 0.4), 2);
    draw(); drawPetals(dt, wind);
    // weak GPU? render fewer pixels rather than dropping frames
    if (ready && ++frames > 20) { slow = slow * 0.95 + raw * 0.05; if (frames > 90 && slow > 0.026 && quality > 0.75) { quality *= 0.85; frames = 0; slow = 0; size(); } }
    raf = requestAnimationFrame(tick);
  }
  let seen = false;
  const sync = () => { const on = seen && !document.hidden; if (on && !live) { live = true; last = performance.now(); frames = 0; slow = 0; dolly = target(); if (!raf) raf = requestAnimationFrame(tick); } else if (!on) live = false; };

  art.after(canvas); sec.querySelector('.fest__vig').after(petals); size();
  new IntersectionObserver((es, io) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); use(pick()); } }, { rootMargin: '900px 0px' }).observe(sec);   // fetch just before it is needed
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; sync(); }).observe(sec);
  document.addEventListener('visibilitychange', sync);
  let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { size(); if (set) use(pick()); }, 120); });
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) window.addEventListener('pointermove', (e) => { mx = e.clientX / window.innerWidth * 2 - 1; my = e.clientY / window.innerHeight * 2 - 1; }, { passive: true });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ready = false; sec.classList.remove('is-gl'); });
  canvas.addEventListener('webglcontextrestored', () => { try { setup(); tex = []; const s = set; set = null; use(s || pick()); } catch (e) { /* still picture stays */ } });
})();
