/* ZENSATION DOJO — living pictures. One WebGL engine shared by the opening film, the dojo hall and the festival street.
   Each scene is a path-traced 3D render plus small companion maps:
     base.webp     the finished frame            base-z.webp  inverse depth (white = near): true walk-in and parallax
     base-g.webp   light added by the lanterns   base-m.webp  masks: red = water, green = foliage
     base-d.webp   the same view at dusk
   ZDScene.view(canvas)  low level: load(set), draw(handle, params)      ZDScene.mount(opts)  a scroll-driven section backdrop
   ZDScene.Drift(canvas) petals or dust. No WebGL / reduced motion / file:// → the CSS still image underneath simply stays. */
(function () {
  'use strict';
  const MAXL = 10, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FRAG = `
precision highp float;
varying vec2 v;
uniform sampler2D uC,uG,uZ,uM,uK;
uniform vec2 uCover,uCtr,uVP,uPan; uniform float uDir,uAsp,uT,uDolly,uWind,uMix,uFlick,uAlpha,uStars,uExp,uN; uniform vec4 uHaze,uRays;
uniform vec3 uL[${MAXL}]; uniform vec3 uS[3];
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+17.1;a*=.5;}return s;}
vec2 at(vec2 p,float d){return uVP+(p-uVP)/(1.+uDolly*d)-uPan*(d-.12);}
void main(){
  float A=1.;
  if(uAlpha<1.){                                   // scene change: a soft, ragged front carried across by the wind
    float e=(uDir>0.?v.x:1.-v.x)+(fbm(v*vec2(3.,5.)+uT*.3)-.47)*.55, g=uAlpha*1.8-.4; A=1.-smoothstep(g-.13,g+.13,e);
    if(A<.004){ gl_FragColor=vec4(0.); return; }
  }
  vec2 p=(v-.5)*uCover+uCtr;
  // walk-in: march from the lens into the depth map and stop at the first surface, so near things cleanly cover far ones
  float d1=1.,z1=0.,d0=1.,z0=1.; vec2 s=p;
  for(int i=0;i<22;i++){
    if(float(i)>uN) break; float u=max(0.,1.-float(i)/uN); d1=u*(.35+.65*u); s=at(p,d1); z1=texture2D(uZ,s).r;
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
      float ph=float(i)*1.7, a=(.030*sin(uT*1.25+ph)+.014*sin(uT*2.1+ph*2.3))*(1.+min(abs(uWind),1.)*1.3)+uWind*.03; a=clamp(a,-.10,.10);
      s.x-=a*q.y*(1.-smoothstep(.32,.56,abs(q.x)))*(1.-smoothstep(1.05,1.28,q.y))*L.z/uAsp;
    }
  }
  // boughs breathe in slow gusts, blossoms flutter; the lake ripples, finer toward the far shore
  vec2 k=texture2D(uK,s).rg;
  if(k.g>.02){
    vec2 q=s*vec2(uAsp,1.); float g=.45+min(abs(uWind),1.3)*1.2;
    vec2 o=vec2(n(q*2.6+vec2(uT*.34,0.))-.5,n(q*2.6+vec2(9.,uT*.29))-.5)*.011+vec2(n(q*46.+uT*1.7)-.5,n(q*46.-uT*1.5+5.)-.5)*.0017;
    o.x+=uWind*.005*n(q*3.+vec2(uT*1.6*sign(uWind),0.));           // the whole bough leans with a gust
    vec2 r=s+o*g*k.g/vec2(uAsp,1.); s=mix(s,r,smoothstep(.1,1.,texture2D(uK,r).g));   // leaves only ever borrow from leaves
  }
  if(k.r>.02){
    float y=max(s.y-uVP.y,.004), w=.3+y*2.2; vec2 q=vec2((s.x-uVP.x)*uAsp/(y+.10)*3.,7.5/(y+.07));
    vec2 r=s+(vec2(n(q+vec2(uT*.35,uT*.8))+.5*n(q*2.1+vec2(3.,uT*1.4))-.75,n(q*1.3+vec2(4.,uT*1.0))-.5))*vec2(.0042,.0048)*w*k.r;
    s=mix(s,r,smoothstep(.35,.8,texture2D(uK,r).r));                          // never pull a post or the shore into the water
  }
  s=clamp(s,.001,.999);
  float z=texture2D(uZ,s).r;
  vec3 c=texture2D(uC,s).rgb, g=texture2D(uG,s).rgb;
  // candle-like flicker, slow and local
  float f=n(vec2(s.x*5.+floor(s.y*2.)*3.,uT*1.6))*.6+n(vec2(s.x*11.,uT*5.))*.25+n(vec2(uT*.7,3.))*.15;
  c+=g*(f-.52)*uFlick;
  float sky=(1.-smoothstep(.006,.028,z))*step(s.y,uVP.y)*uStars, lum=dot(c,vec3(.3,.6,.1));
  if(sky>0.&&lum>.3){                              // stars twinkle; the moon and its rim do not (their neighbours are bright too)
    vec2 o=vec2(.005/uAsp,.005); vec3 w=vec3(.3,.6,.1);
    float nb=max(max(dot(texture2D(uC,s+o).rgb,w),dot(texture2D(uC,s-o).rgb,w)),max(dot(texture2D(uC,s+vec2(o.x,-o.y)).rgb,w),dot(texture2D(uC,s+vec2(-o.x,o.y)).rgb,w)));
    c*=1.+sky*smoothstep(.30,.7,lum)*(1.-smoothstep(.45,.6,nb))*(n(s*vec2(420.,260.)+uT*1.4)-.45)*1.1;
  }
  if(uMix<1.){                                     // dusk → night: the sky goes first, lamps come up one after another
    float m=smoothstep(0.,1.,clamp(uMix*1.6-.35*s.y-.25*n(s*vec2(3.,2.)+3.),0.,1.));
    c=mix(texture2D(uM,s).rgb,c,m)+g*.35*m*(1.-m);
  }
  float ha=(1.-smoothstep(.05,.55,z))*(1.-sky)*smoothstep(.2,.7,s.y)*uHaze.a;
  if(ha>.002){ float hz=fbm(vec2(s.x*3.2-uT*.035,s.y*4.6+uT*.02)); c+=uHaze.rgb*hz*hz*ha; }
  // shafts of sun, leaning from the windows; dust drifting through them
  if(uRays.a>0.){
    vec2 q=(s-uRays.xy)*vec2(uAsp,1.); float ca=cos(uRays.z), sa=sin(uRays.z), al=q.x*ca+q.y*sa, ac=-q.x*sa+q.y*ca;
    float e=smoothstep(-.05,.12,al)*(1.-smoothstep(.25,1.35,al))*smoothstep(-.42,-.2,ac)*(1.-smoothstep(.22,.5,ac));
    if(e>.01){ float b=smoothstep(.42,.72,n(vec2(ac*8.,uT*.05)))*.65+smoothstep(.45,.75,n(vec2(ac*21.+3.,uT*.08)))*.35;
    c+=vec3(1.,.70,.40)*b*e*(.65+.55*n(q*5.+vec2(uT*.06,-uT*.03)))*(1.-.6*lum)*uRays.a; }
  }
  for(int i=0;i<3;i++){                            // steam off the griddles
    vec3 S=uS[i]; if(S.z<=0.) continue;
    vec2 q=(s-S.xy)*vec2(uAsp,1.)/S.z; float up=-q.y;
    if(up>-.1&&up<2.2){
      float w=.30+up*.30, x=q.x+(fbm(vec2(up*1.6-uT*.55,float(i)*9.))-.47)*up*.9-uWind*up*.5, d=fbm(vec2(x*3.4,up*2.6+uT*.62)+float(i)*5.);
      c+=vec3(1.,.86,.70)*(1.-smoothstep(0.,w,abs(x)))*smoothstep(-.1,.25,up)*(1.-smoothstep(.5,2.1,up))*smoothstep(.34,.78,d)*.30;
    }
  }
  gl_FragColor=vec4(c*uExp*A,A);
}`;
  const UNI = ['uC', 'uG', 'uZ', 'uM', 'uK', 'uCover', 'uCtr', 'uDir', 'uVP', 'uPan', 'uAsp', 'uT', 'uDolly', 'uWind', 'uMix', 'uFlick', 'uAlpha', 'uStars', 'uExp', 'uN', 'uHaze', 'uRays', 'uL', 'uS'];
  const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i)); i.onerror = no; i.src = src; });

  /* ───────── low level view ───────── */
  function view(canvas) {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) return null;
    let U = {}, lost = false, W = 1, H = 1;
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    function setup() {
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link');
      gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      U = {}; UNI.forEach((k) => { U[k] = gl.getUniformLocation(pr, k); }); ['uC', 'uG', 'uZ', 'uM', 'uK'].forEach((k, i) => gl.uniform1i(U[k], i));
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    try { setup(); } catch (e) { return null; }
    function texture(src) {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
      if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
      [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach((q) => gl.texParameteri(gl.TEXTURE_2D, q[0], q[1])); return t;
    }
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; if (api.onlost) api.onlost(); });
    canvas.addEventListener('webglcontextrestored', () => { try { setup(); lost = false; gl.viewport(0, 0, W, H); if (api.onrestored) api.onrestored(); } catch (e) { /* the still picture stays */ } });
    const api = {
      onlost: null, onrestored: null,
      /* S: { base, maps:'gzmd', only?, aspect, vp, lan, steam } — `only:'d'` uses the dusk frame as the picture itself */
      load(S) {
        const has = (c) => (S.maps || 'gz').indexOf(c) >= 0, f = (c) => (has(c) ? image(S.base + '-' + c + '.webp') : Promise.resolve(null));
        return Promise.all([image(S.base + (S.only ? '-' + S.only : '') + '.webp'), f('g'), f('z'), S.only ? Promise.resolve(null) : f('d'), f('m')]).then((im) => {
          const lan = new Float32Array(MAXL * 3); (S.lan || []).slice(0, MAXL).forEach((l, i) => lan.set(l, i * 3));
          const st = new Float32Array(9); (S.steam || []).forEach((l, i) => st.set(l, i * 3));
          return { S, tex: im.map(texture), lan, st };
        });
      },
      free(hd) { hd.tex.forEach((t) => gl.deleteTexture(t)); },
      resize(w, hh) { if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; } W = w; H = hh; gl.viewport(0, 0, w, hh); },
      draw(hd, q) {
        if (lost) return; const S = hd.S, a = S.aspect, r = W / H, k = S.zoom || 0.965, al = q.alpha == null ? 1 : q.alpha;
        hd.tex.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
        const zm = q.zm || 1, cw = (r > a ? 1 : r / a) * k * zm, ch = (r > a ? a / r : 1) * k * zm;                    // zm, cx, cy: which part of the picture the lens frames
        gl.uniform2f(U.uCover, cw, ch); gl.uniform2f(U.uCtr, clamp(q.cx == null ? 0.5 : q.cx, cw / 2, 1 - cw / 2), clamp(q.cy == null ? 0.5 : q.cy, ch / 2, 1 - ch / 2)); gl.uniform1f(U.uDir, q.dir || 1);
        gl.uniform2fv(U.uVP, S.vp); gl.uniform1f(U.uAsp, a); gl.uniform3fv(U.uL, hd.lan); gl.uniform3fv(U.uS, hd.st);
        gl.uniform1f(U.uT, q.t); gl.uniform1f(U.uWind, q.wind || 0); gl.uniform1f(U.uDolly, q.dolly || 0); gl.uniform1f(U.uN, Math.round(clamp(8 + (q.dolly || 0) * 45, 8, 21)));   // the deeper the walk-in, the finer the march
        gl.uniform2f(U.uPan, q.px || 0, q.py || 0);
        gl.uniform1f(U.uMix, q.mix == null ? 1 : q.mix); gl.uniform1f(U.uFlick, S.flick == null ? 0.42 : S.flick); gl.uniform1f(U.uStars, S.stars ? 1 : 0); gl.uniform1f(U.uAlpha, al); gl.uniform1f(U.uExp, q.exp == null ? 1 : q.exp);
        gl.uniform4fv(U.uHaze, S.haze || [0, 0, 0, 0]); gl.uniform4fv(U.uRays, S.rays || [0, 0, 0, 0]);
        if (al < 1) gl.enable(gl.BLEND); else gl.disable(gl.BLEND);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
    return api;
  }

  /* ───────── petals (soft sprites tumbling in 3D, near ones out of focus) and sunlit dust ───────── */
  let sprites = null, mote = null;
  function bake() {
    sprites = [];
    [['#ffe9ee', '#f6a9bd'], ['#ffdfe6', '#ee93ab'], ['#fff4f2', '#f8bfcc']].forEach((c) => [0, 2.2, 6].forEach((blur) => {
      const s = document.createElement('canvas'); s.width = s.height = 96; const g = s.getContext('2d'); g.translate(48, 48);
      if (blur && 'filter' in g) g.filter = 'blur(' + blur + 'px)';
      const gr = g.createLinearGradient(0, -28, 0, 30); gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1]); g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, 30); g.bezierCurveTo(-26, 14, -24, -20, -7, -29); g.lineTo(0, -21); g.lineTo(7, -29); g.bezierCurveTo(24, -20, 26, 14, 0, 30); g.fill();
      if (!blur) { g.strokeStyle = 'rgba(214,96,128,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 28); g.quadraticCurveTo(2, 4, 0, -14); g.stroke(); }
      sprites.push(s);
    }));
    mote = document.createElement('canvas'); mote.width = mote.height = 32; const m = mote.getContext('2d'), r = m.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, 'rgba(255,236,196,1)'); r.addColorStop(0.3, 'rgba(255,214,150,.55)'); r.addColorStop(1, 'rgba(255,200,120,0)'); m.fillStyle = r; m.fillRect(0, 0, 32, 32);
  }
  function Drift(canvas, o) {
    if (!sprites) bake();
    const cx = canvas.getContext('2d'), dust = o && o.dust, dens = (o && o.density) || 1; let W = 0, H = 0, P = [], way = 1;            // way: 1 = the air moves left, −1 = right; it keeps the direction of the last gust
    const born = (first, wind) => {
      const z = Math.pow(Math.random(), 1.8);                            // 0 far … 1 right in front of the lens
      if (dust) return { x: Math.random() * W, y: first ? Math.random() * H : H * (0.4 + Math.random() * 0.6), z, r: 1.4 + z * 5, a: 0, f: Math.random() * 6.28, vf: 0.3 + Math.random() * 0.6, life: first ? Math.random() * 9 : 0, max: 7 + Math.random() * 7 };
      const side = !first && Math.random() < Math.abs(wind);                       // in a gust they stream in from the side
      return { x: side ? (way > 0 ? W + 40 + Math.random() * 160 : -40 - Math.random() * 160) : Math.random() * (W + 300) - (way > 0 ? 60 : 240), y: first || side ? Math.random() * H : -40 - Math.random() * 120, z, r: 4 + z * 15, vy: 20 + z * 62, sp: sprites[Math.floor(Math.random() * 3) * 3 + (z > 0.82 ? 2 : z > 0.6 ? 1 : 0)],
        a: Math.random() * 6.28, va: (Math.random() - 0.5) * 1.6, f: Math.random() * 6.28, vf: 1.2 + Math.random() * 2, o: z > 0.82 ? 0.5 : 0.62 + z * 0.35 };
    };
    return {
      flock(n, right) {                                                                                                     // one gust's worth, gone when it has passed
        for (let i = 0; i < n; i++) {
          const p = born(true, 1); p.y = Math.random() * H * 1.1 - 40; p.z = 0.35 + Math.random() * 0.65; p.r = 5 + p.z * 15; p.vy *= right ? 1.25 : 0.6; p.once = true; if (right) p.v = -60;
          if (right) { p.x = W * (Math.random() * 1.75 - 1.15); p.wait = Math.random() * 0.8; p.fade = 0; p.ty = H * (0.3 + Math.random() * 0.4); } else p.x = W + Math.random() * W * 0.9;   // to the right: torn off the boughs in view
          P.push(p);
        }
      },
      size(w, h) { const pd = Math.min(window.devicePixelRatio || 1, 1.5); W = w; H = h; canvas.width = Math.round(w * pd); canvas.height = Math.round(h * pd); cx.setTransform(pd, 0, 0, pd, 0, 0);
        const c = Math.round(Math.min(46, 12 + w / 42) * dens); if (!P.length || Math.abs(P.length - c) > 8) P = Array.from({ length: c }, () => born(true, 0)); },
      step(dt, wind) {
        cx.clearRect(0, 0, W, H); if (Math.abs(wind) > 0.05) way = wind > 0 ? 1 : -1;
        for (let i = P.length - 1; i >= 0; i--) {
          const p = P[i]; p.f += p.vf * dt; if (p.wait > 0) { p.wait -= dt; continue; } if (p.fade < 1) p.fade = Math.min(1, p.fade + dt * 4); if (p.ty && wind < -0.7) p.y += (p.ty - p.y) * dt * 0.7;
          if (dust) {
            p.life += dt; if (p.life > p.max) { P[i] = born(false, 0); continue; }
            p.x += (5 + 9 * Math.sin(p.f)) * (0.4 + p.z) * dt; p.y -= (4 + 5 * Math.cos(p.f * 0.7)) * (0.4 + p.z) * dt;
            const lit = 0.35 + 0.65 * Math.max(0, 1 - Math.abs(p.x / W - 0.36) * 1.9);          // brightest where the shafts fall
            cx.globalAlpha = Math.sin(Math.PI * p.life / p.max) * lit * (0.75 - p.z * 0.35); cx.drawImage(mote, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); continue;
          }
          p.a += p.va * dt * (1 + Math.abs(wind) * 2); 
          const air = way * (34 + 13 * Math.sin(p.f * 0.7)) + wind * 520; if (p.v == null) p.v = air;
          p.v += (air - p.v) * (1 - Math.exp(-dt * (Math.abs(air) > Math.abs(p.v) ? 6 : 1.1 + p.r * 0.05)));           // caught at once, let go slowly: petals coast after a gust, they never stop dead
          const vx = p.v * (0.35 + p.z);
          p.x -= vx * dt; p.y += p.vy * (0.8 + 0.3 * Math.sin(p.f)) * dt * (1 - 0.35 * Math.min(1, Math.abs(wind)));
          if (p.y > H + 40 || p.x < -80 && !(p.once && vx < 0) || p.x > W + 260 && vx < 0) { if (p.once) { P.splice(i, 1); continue; } P[i] = born(false, wind); continue; }
          const face = Math.cos(p.f), s = p.r / 30, st = 1 + Math.min(1.1, Math.abs(vx) / 700);             // edge-on, then catching the light; streaks a little when blown
          cx.save(); cx.translate(p.x, p.y); if (st > 1.05) cx.scale(st, 1); cx.rotate(p.a); cx.scale(s, s * (0.18 + 0.82 * Math.abs(face))); cx.globalAlpha = p.o * (p.fade == null ? 1 : p.fade) * (0.62 + 0.38 * Math.abs(face)); cx.drawImage(p.sp, -48, -48); cx.restore();
        }
        cx.globalAlpha = 1;
      }
    };
  }

  /* pointer, eased by whoever reads it */
  const mouse = { x: 0, y: 0 };
  if (window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches) window.addEventListener('pointermove', (e) => { mouse.x = e.clientX / window.innerWidth * 2 - 1; mouse.y = e.clientY / window.innerHeight * 2 - 1; }, { passive: true });
  const gust = (t) => Math.pow(Math.max(0, Math.sin(t * 0.21) * 0.6 + Math.sin(t * 0.37 + 1) * 0.4), 2);
  const shape = (w, h) => (w / h < 0.85 ? 'tall' : 'wide');
  /* device pixels for a w×h box, capped, times an adaptive quality */
  const pixels = (w, h, quality) => { const d = Math.min(window.devicePixelRatio || 1, 2) * quality, cap = Math.min(1, 2000 / (Math.max(w, h) * d)); return [Math.round(w * d * cap), Math.round(h * d * cap)]; };
  /* weak GPU? render fewer pixels rather than dropping frames */
  function governor(apply) { let q = 1, slow = 0, n = 0; return { get q() { return q; }, reset() { n = 0; slow = 0; }, tick(raw) { if (++n <= 20) return; slow = slow * 0.95 + raw * 0.05; if (n > 90 && slow > 0.026 && q > 0.7) { q *= 0.87; n = 0; slow = 0; apply(); } } }; }

  /* ───────── a section backdrop: walks in as you scroll, sleeps off screen ───────── */
  function mount(o) {
    const sec = o.section, cam = o.cam;
    if (!sec || !cam || reduced || !('IntersectionObserver' in window)) return;
    const canvas = document.createElement('canvas'); canvas.className = 'scene-gl'; const V = view(canvas); if (!V) return;
    const dc = document.createElement('canvas'); dc.className = 'scene-drift'; const drift = Drift(dc, o.drift);
    let cur = null, name = null, token = 0, W = 0, H = 0;
    function size() { W = cam.clientWidth; H = cam.clientHeight; if (!W || !H) return; const p = pixels(W, H, gov.q); V.resize(p[0], p[1]); drift.size(W, H); }
    const gov = governor(() => size());
    function use(nm) {
      if (name === nm) return; name = nm; const my = ++token;
      V.load(o.sets[nm]).then((hd) => { if (my !== token) { V.free(hd); return; } if (cur) V.free(cur); cur = hd; size(); draw(); sec.classList.add('is-gl'); }).catch(() => { /* keep the still picture */ });
    }
    let live = false, raf = 0, last = 0, t = 0, px = 0, py = 0, dolly = 0, wind = 0, seen = false;
    const target = () => { const r = sec.getBoundingClientRect(), vh = window.innerHeight; return clamp((vh * 0.6 - r.top) / Math.max(1, r.height - vh * 0.4), 0, 1); };
    function draw() { if (cur) V.draw(cur, { t, wind, dolly: 0.02 + dolly * (o.walk || 0.26), px: (px * 0.016 + Math.sin(t * 0.23) * 0.003) / Math.max(1, cur.S.aspect * 0.75), py: py * 0.008 + Math.sin(t * 0.31) * 0.0018 }); }
    function tick(now) {
      if (!live) { raf = 0; return; }
      const raw = (now - last) / 1000, dt = Math.min(0.05, raw || 0.016), k = 1 - Math.exp(-dt * 3.2); last = now; t += dt;
      px += (mouse.x - px) * k; py += (mouse.y - py) * k; dolly += (target() - dolly) * (1 - Math.exp(-dt * 4.5)); wind = gust(t) * (o.wind == null ? 1 : o.wind);
      draw(); drift.step(dt, wind * 0.29); if (cur) gov.tick(raw); raf = requestAnimationFrame(tick);
    }
    const sync = () => { const on = seen && !document.hidden; if (on && !live) { live = true; last = performance.now(); gov.reset(); dolly = target(); if (!raf) raf = requestAnimationFrame(tick); } else if (!on) live = false; };
    o.art.after(canvas); (o.above || canvas).after(dc); size();
    new IntersectionObserver((es, io) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); use(shape(W, H)); } }, { rootMargin: '900px 0px' }).observe(sec);   // fetch just before it is needed
    new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; sync(); }).observe(sec);
    document.addEventListener('visibilitychange', sync);
    let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { size(); if (name) use(shape(W, H)); }, 120); });
    V.onlost = () => { sec.classList.remove('is-gl'); }; V.onrestored = () => { cur = null; const s = name; name = null; use(s || shape(W, H)); };
  }

  window.ZDScene = { view, mount, Drift, mouse, gust, shape, pixels, governor, reduced };
})();
