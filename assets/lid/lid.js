// Lid: the engine. A camera flies over one metal lid; scrolling slaps the stickers on.
// World units are arbitrary; y points down. Plain WebGL2, no libraries.
'use strict';
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * t * (t * (t * 6 - 15) + 10);
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TOUCH = matchMedia('(pointer: coarse)').matches;
  const HQ = location.search.includes('hq');   // testing: never lower the resolution
  const KP = 0.04;                      // strength of the perspective tilt
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // The lid is a dark grey 16-inch MacBook Pro: 355.7 x 248.1 mm, bead-blasted aluminium.
  // Only the desk under it changes from visit to visit.
  const LID_GREY = [.33, .335, .35];
  const DESKS = [
    { name: 'sand', desk: [.82, .78, .7] }, { name: 'bone', desk: [.86, .85, .82] }, { name: 'sage', desk: [.62, .7, .64] },
    { name: 'rose', desk: [.82, .67, .65] }, { name: 'sky', desk: [.62, .72, .83] }, { name: 'butter', desk: [.88, .8, .56] },
  ];
  // The Jekyll layout sets window.LID (asset path, sticker notes from _data/lid.yml); the bare sketch runs without it.
  const CFG = window.LID || {};

  const canvas = $('#gl'), sections = $$('main section'), labels = sections.map(s => s.querySelector('.label')), tag = $('#tag');
  let W = 0, H = 0, VH = 0, dpr = 1, resScale = 1;
  let seed = crypto.getRandomValues(new Uint32Array(1))[0], rnd = mulberry(seed);
  let metal = { name: 'sand', metal: LID_GREY, desk: DESKS[0].desk }, metalNow = { metal: LID_GREY.slice(), desk: DESKS[0].desk.slice() };
  let stickers = [], order = [], lid = { hw: 1049, hh: 734, r: 72 }, keys = [], cluster = [];
  const cam = { x: 0, y: 0, s: .5, r: 0, fx: 0, fy: 0 }, tilt = { x: .2, y: -.2 }, ptr = { x: .5, y: .5, on: false, t: 0 };
  let scrollS = scrollY, vel = 0, reelI = 0, reelHold = 0, reelFrac = 0, boxes = [];
  const ink = [.92, .92, .95];           // the dashed free spot, light on the dark lid
  let sel = null, hover = null, drag = null, party = 0, partyOn = false, shake = 0, time = 0, loadedAt = 0, ready = false;

  // ------------------------------------------------------------------ GL
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  const VS_LID = `#version 300 es
in vec2 aPos; void main(){ gl_Position=vec4(aPos*2.,0.,1.); }`;
  const COMMON = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
vec3 spec(float t){ return .5+.5*cos(6.28318*(t+vec3(0.,.33,.67))); }`;
  const FS_LID = `#version 300 es
precision highp float; out vec4 o;
uniform vec2 uRes,uView,uFocus,uTilt,uLid,uLight; uniform vec3 uCam,uMetal,uDesk; uniform float uCamRot,uLidR,uK;
${COMMON}
float sdBox(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void main(){
  vec2 n=gl_FragCoord.xy/uRes*2.-1.; n/=1.-uK*dot(n,uTilt);
  vec2 d=vec2(n.x*.5+.5,.5-n.y*.5)*uView-uFocus; float c=cos(uCamRot), s=sin(uCamRot);
  vec2 w=vec2(c*d.x+s*d.y,-s*d.x+c*d.y)/uCam.z+uCam.xy;
  float dist=sdBox(w,uLid,uLidR), aa=1.2/uCam.z;
  vec3 desk=uDesk*(1.-.22*dot(n,n))+(hash(gl_FragCoord.xy)-.5)*.014;
  float sh=sdBox(w-vec2(8.,20.)-uTilt*vec2(-16.,16.),uLid,uLidR);
  desk*=1.-.6*(1.-smoothstep(-12.,80.,sh));
  // bead-blasted aluminium: an even fine grain, and a broad soft sheen that slides with the tilt and the scroll
  float grain=vn(w*1.1)*.5+vn(w*2.7+11.)*.5;
  float dg=dot(w,vec2(.8,.6))/uLid.x, x0=uTilt.x*.9+sin(uLight.x*1.25)*.6;
  float band=exp(-pow((dg-x0)/.5,2.))+.6*exp(-pow((dg-x0+1.5)/.3,2.))+.5*exp(-pow((dg-x0-1.4)/.35,2.));
  vec3 col=uMetal*(.92+.1*grain)+band*.075;
  col*=1.+.07*(-w.y/uLid.y)*(.7+uTilt.y);
  col+=(hash(gl_FragCoord.xy+3.)-.5)*.02;
  float rim=smoothstep(-9.,-2.,dist); col=mix(col,col*1.08+.06,rim*.8); col*=1.-.38*smoothstep(-2.6,0.,dist);
  o=vec4(mix(desk,col,1.-smoothstep(-aa,aa,dist)),1.);
}`;
  const VS_ST = `#version 300 es
in vec2 aPos; uniform vec2 uCenter,uSize,uFocus,uView,uTilt; uniform float uRot,uCamRot,uK; uniform vec3 uCam;
out vec2 vUv; out vec2 vWorld;
void main(){
  vec2 l=aPos*uSize; float c=cos(uRot), s=sin(uRot);
  vec2 w=uCenter+vec2(c*l.x-s*l.y,s*l.x+c*l.y); vWorld=w; vUv=aPos+.5;
  vec2 d=(w-uCam.xy)*uCam.z; float cc=cos(uCamRot), ss=sin(uCamRot);
  vec2 px=uFocus+vec2(cc*d.x-ss*d.y,ss*d.x+cc*d.y);
  vec2 n=px/uView*2.-1.; n.y=-n.y;
  gl_Position=vec4(n,0.,1.+uK*dot(n,uTilt));
}`;
  const FS_ST = `#version 300 es
precision highp float; in vec2 vUv; in vec2 vWorld; out vec4 o;
uniform sampler2D uTex; uniform vec2 uShadow,uPeelDir,uLight; uniform vec4 uFin; uniform vec3 uInk;
uniform float uLift,uAlpha,uPeel,uAspect,uTime,uSeed,uGhost,uHover,uMode;
${COMMON}
vec4 tx(vec2 uv,float lod){ vec2 c=step(vec2(0.),uv)*step(uv,vec2(1.)); return textureLod(uTex,uv,lod)*c.x*c.y; }
vec3 foil(vec2 w){
  float t;
  if(uMode<.5) t=dot(w,vec2(.0043,.0029))+dot(uLight,vec2(1.15,.8))+.13*sin(dot(w,vec2(.021,-.013))+uSeed);
  else { vec2 g=w*.05; vec2 sk=vec2(g.x+g.y*.577,g.y*1.155); vec2 id=floor(sk), f=fract(sk); float tri=step(1.,f.x+f.y);
    float h=hash(id+tri*.37+uSeed); t=h+dot(uLight,vec2(cos(h*6.283),sin(h*6.283)))*1.5; }
  return spec(t);
}
void main(){
  vec2 uv=vUv; vec4 c=tx(uv,0.);
  if(uGhost>.5){ o=vec4(uInk,1.)*c.a*uAlpha; return; }
  vec2 sd=uShadow*(1.+7.*uLift);
  float sa=tx(uv-sd,1.6+3.4*uLift).a*(.5-.24*uLift);
  // peel: everything past the fold line is lifted and folded back over the rest
  vec2 q=(uv-.5)*vec2(uAspect,1.); float pr=dot(q,uPeelDir), ext=.5*(abs(uPeelDir.x)*uAspect+abs(uPeelDir.y));
  float fold=mix(ext+.03,-ext*.25,uPeel), front=uPeel>.001?1.-smoothstep(fold-.004,fold+.004,pr):1.;
  float a=c.a; vec3 un=a>.001?c.rgb/a:vec3(0.);
  float white=smoothstep(.62,.9,min(un.r,min(un.g,un.b)));
  vec3 F=foil(vWorld);
  un=mix(un,un*mix(vec3(1.),F,.82)*1.1,uFin.x*white);
  un=mix(un,un*(F*1.3+.18)+F*.1,uFin.y);
  vec2 gc=floor(vWorld*.3); float h=hash(gc+uSeed*7.), h2=hash(gc+3.7);
  float sp=pow(max(0.,sin(h*40.+dot(uLight,vec2(cos(h2*6.283),sin(h2*6.283)))*9.+uTime*.5*h2)),16.)*step(.45,h);
  un+=sp*uFin.z*mix(white,1.,clamp(uFin.y*2.,0.,1.))*mix(vec3(1.),spec(h),.55);
  float x=fract(dot(vWorld,vec2(.0019,.0011))+uLight.x*.8+uLight.y*.55), band=pow(smoothstep(0.,.5,x)*smoothstep(1.,.5,x),5.);
  un+=band*uFin.w*(.17+.1*uHover);
  vec2 ed=normalize(uShadow+1e-6)*.007*vec2(1.,uAspect);
  un-=max(a-tx(uv+ed,0.).a,0.)*.2; un+=max(a-tx(uv-ed,0.).a,0.)*.22;
  vec4 outc=vec4(0.,0.,0.,sa*(uPeel>.001?mix(.5,1.,front):1.));
  outc=vec4(un*a,a)*front+outc*(1.-a*front);
  if(uPeel>.001 && pr<fold+.004){
    float dd=fold-pr; vec2 q2=q+2.*dd*uPeelDir; float a2=tx(q2/vec2(uAspect,1.)+.5,0.).a;
    float fs=tx((q+2.*(dd+.035)*uPeelDir)/vec2(uAspect,1.)+.5,2.5).a;          // soft shadow the flap casts
    outc.rgb*=1.-.35*fs*(1.-a2); outc.a=max(outc.a,.3*fs*(1.-a2));
    float curl=smoothstep(0.,.16,dd);
    vec3 back=vec3(.95,.94,.91)*mix(.6,1.,curl)+.18*exp(-pow((dd-.05)/.03,2.));
    outc=vec4(back*a2,a2)+outc*(1.-a2);
  }
  o=outc*uAlpha;
}`;

  let progLid, progSt, quad;
  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.bindAttribLocation(p, 0, 'aPos'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function initGL() {
    progLid = program(VS_LID, FS_LID); progSt = program(VS_ST, FS_ST);
    quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  function texture(c) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D); return t;
  }

  // ------------------------------------------------------------------ stickers
  function prepare(list) {
    const texK = TOUCH && Math.min(screen.width, screen.height) < 500 ? .8 : innerWidth >= 900 ? 1.5 : 1;
    for (const s of list) {
      const c = s.art(Math.round(s.T * texK));
      s.canvas = c; s.tex = gl ? texture(c) : null;
      const pad = Math.round(Math.round(s.T * texK) * PADF);
      s.ax = c.width / (c.width - 2 * pad); s.ay = c.height / (c.height - 2 * pad);   // quad size over content size
      s.aspect = (c.height - 2 * pad) / (c.width - 2 * pad);
      // a small alpha mask, so taps land on the sticker and not on its bounding box
      const m = document.createElement('canvas'); m.width = m.height = 40; const mx = m.getContext('2d', { willReadFrequently: true });
      mx.drawImage(c, 0, 0, 40, 40); s.mask = mx.getImageData(0, 0, 40, 40).data;
      Object.assign(s, { x: 0, y: 0, a: 0, k: 1, v: 0, p: 0, present: false, delay: 0, peel: 0, hov: 0, grab: 0, spin: 0, pdx: .7, pdy: -.7, was: 0, phase: Math.random() * 10 });
    }
  }

  // Where everything goes this visit.
  function layout() {
    const cw = 670, ch = 460;                      // 3 x 3 cells; with the margin the lid comes to 1.43 : 1
    lid = { hw: cw * 1.5 + 44, hh: ch * 1.5 + 44, r: 72, cw, ch };
    const ringCells = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]];
    const start = 2 * Math.floor(rnd() * 4), dir = rnd() < .5 ? 1 : -1;
    const path = Array.from({ length: 8 }, (_, i) => ringCells[(start + dir * i + 16) % 8]); path.push([1, 1]);
    const cells = path.map(([c, r]) => ({ x: (c - 1) * cw, y: (r - 1) * ch }));
    const placed = []; order = []; cluster = [];
    // overlap of the two stickers' boxes, shrunk a little: some overlap is the point of a sticker-bombed lid
    const cost = (s, x, y, pool) => {
      let o = 0; const w = s.cw * .46, h = s.cw * s.aspect * .46;
      for (const p of pool) { const pw = p.cw * .46, ph = p.cw * p.aspect * .46, ox = Math.min(x + w, p.x + pw) - Math.max(x - w, p.x - pw), oy = Math.min(y + h, p.y + ph) - Math.max(y - h, p.y - ph); if (ox > 0 && oy > 0) o += ox * oy; }
      return o;
    };
    for (let ci = 0; ci < 8; ci++) {
      const list = stickers.filter(s => s.ch === ci), cell = cells[ci];
      const area = list.reduce((a, s) => a + s.w * s.w * s.aspect, 0), k = clamp(Math.sqrt(.7 * cw * ch / area), .7, 1.12);
      list.forEach(s => { s.cw = s.w * k; });
      list.sort((a, b) => b.cw * b.cw * b.aspect - a.cw * a.cw * a.aspect);
      const mine = [];
      list.forEach((s, j) => {
        const hw = cw * .52 - s.cw * .4, hh = ch * .52 - s.cw * s.aspect * .4; let best = null;
        for (let t = 0; t < (j ? 220 : 1); t++) {
          const x = cell.x + (j ? (rnd() * 2 - 1) * hw : (rnd() - .5) * cw * .1), y = cell.y + (j ? (rnd() * 2 - 1) * hh : (rnd() - .5) * ch * .1);
          const sc = cost(s, x, y, mine) + .03 * ((x - cell.x) ** 2 + (y - cell.y) ** 2);
          if (!best || sc < best.sc) best = { x, y, sc };
        }
        s.x = best.x; s.y = best.y; s.a = (rnd() * 2 - 1) * s.rot * Math.PI / 180; s.spin = (rnd() - .5) * 1.1;
        const corner = Math.floor(rnd() * 4); s.pdx = corner & 1 ? .7071 : -.7071; s.pdy = corner & 2 ? .7071 : -.7071;
        mine.push(s);
      });
      // smaller ones land later, on top
      mine.forEach((s, j) => { s.tau = ci ? -.52 + (mine.length > 1 ? j / (mine.length - 1) : 0) * .8 : -1; s.order = j / mine.length; s.scene = ci; order.push(s); placed.push(s); });
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      mine.forEach(s => { const r = Math.hypot(s.cw, s.cw * s.aspect) * .46; x0 = Math.min(x0, s.x - r); x1 = Math.max(x1, s.x + r); y0 = Math.min(y0, s.y - r); y1 = Math.max(y1, s.y + r); });
      cluster[ci] = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
    }
    const ghost = stickers.find(s => s.ghost); ghost.cw = Math.min(ghost.w, cw * .62); ghost.x = cells[8].x; ghost.y = cells[8].y; ghost.a = (rnd() - .5) * .16; ghost.scene = 8; ghost.tau = -.45; placed.push(ghost);
    const loose = stickers.filter(s => s.ch === 'x');
    loose.forEach((s, j) => {
      s.cw = s.w * .95; let best = null;
      for (let t = 0; t < 160; t++) {
        const x = (rnd() * 2 - 1) * (lid.hw - 110), y = (rnd() * 2 - 1) * (lid.hh - 110);
        const sc = cost(s, x, y, placed) + (Math.hypot(x - ghost.x, y - ghost.y) < 270 ? 1e9 : 0);
        if (!best || sc < best.sc) best = { x, y, sc };
      }
      s.x = best.x; s.y = best.y; s.a = (rnd() * 2 - 1) * s.rot * Math.PI / 180; s.spin = (rnd() - .5) * 1.4; s.scene = 8; s.tau = -.9 + j / loose.length * .75;
      const corner = Math.floor(rnd() * 4); s.pdx = corner & 1 ? .7071 : -.7071; s.pdy = corner & 2 ? .7071 : -.7071;
      placed.push(s); order.push(s);
    });
    order.unshift(ghost);
    // per-scene camera character
    lid.cam = Array.from({ length: 9 }, (_, i) => ({ r: (rnd() - .5) * (i === 0 ? .05 : i === 8 ? .04 : .13), dx: (rnd() - .5) * 60, dy: (rnd() - .5) * 60 }));
    // a few stickers get a different finish each visit
    stickers.forEach(s => { s.fx = s.fin.slice(); s.md = s.mode; });
    const plain = stickers.filter(s => s.lucky);
    for (let i = 0; i < 4 && plain.length; i++) { const s = plain.splice(Math.floor(rnd() * plain.length), 1)[0]; s.fx = rnd() < .55 ? [1, 0, .45, 1.2] : [.85, 0, 1, 1]; s.md = rnd() < .35 ? 1 : 0; }
  }

  // Camera stops: one per chapter, then the whole lid.
  function makeKeys() {
    const desktop = W >= 900;
    keys = sections.map((sec, i) => {
      const r = labels[i].getBoundingClientRect(); let ax0 = 12, ax1 = W - 12, ay0 = 62, ay1 = VH - 16;
      if (desktop) { if (r.left + r.width / 2 < W / 2) ax0 = r.right + 36; else ax1 = r.left - 36; ay0 = 78; ay1 = VH - 28; }
      else ay1 = VH - r.height - 34;
      const b = i < 8 ? cluster[i] : { x: 0, y: 0, w: lid.hw * 2 + 30, h: lid.hh * 2 + 30 };
      let s = Math.min((ax1 - ax0) / b.w, (ay1 - ay0) / b.h) * (i < 8 ? 1 : .94), pan = 0, x0 = b.x, x1 = b.x;
      // On a phone a whole chapter would be small, so show about four fifths of it and pan across the rest while it is pinned.
      if (i < 8 && !desktop && s < .9) {
        s = Math.min((ay1 - ay0) / b.h, (ax1 - ax0) / (b.w * .8), .9); pan = Math.max(0, b.w - (ax1 - ax0) / s);
        const dir = lid.cam[i].dx < 0 ? -1 : 1; x0 = b.x - pan / 2 * dir; x1 = b.x + pan / 2 * dir;
        if (i === 0) { const hb = stickers.find(t => t.id === 'hello'); x0 = clamp(hb.x, b.x - pan / 2, b.x + pan / 2); x1 = x0 < b.x ? b.x + pan / 2 : b.x - pan / 2; }
      }
      return { x0, x1, y: b.y, s, r: lid.cam[i].r, fx: (ax0 + ax1) / 2, fy: (ay0 + ay1) / 2, dx: i < 8 && !pan ? lid.cam[i].dx : 0, dy: i < 8 ? lid.cam[i].dy : 0 };
    });
  }

  // ------------------------------------------------------------------ scroll
  function measure() {
    boxes = sections.map(s => { const r = s.getBoundingClientRect(); return [r.top + scrollY, r.height]; });
  }
  function reel(dt) {
    const target = scrollY, old = scrollS, k = REDUCED ? 1 : 1 - Math.exp(-dt * (TOUCH ? 20 : 11));
    scrollS += (target - scrollS) * k; if (Math.abs(target - scrollS) < .05) scrollS = target;
    const v = (scrollS - old) / Math.max(dt, .001) / VH; vel += (v - vel) * (1 - Math.exp(-dt * 7));
    let i = 0; for (let j = 0; j < boxes.length; j++) if (scrollS >= boxes[j][0] - .5) i = j;
    const [top, hgt] = boxes[i], x = scrollS - top, holdLen = Math.max(1, hgt - VH);
    reelI = i; reelHold = clamp(x / holdLen); reelFrac = i === boxes.length - 1 ? 0 : clamp((x - holdLen) / VH);
  }
  const tauOf = k => reelI > k ? 2 : reelI === k ? reelHold + reelFrac : reelI === k - 1 ? reelFrac - 1 : -2;
  function camTarget() {
    // the drift inside a chapter eases in and out, so the camera's speed is continuous where a chapter hands over to the flight
    const at = (i, h0) => { const K = keys[i], h = h0 * h0 * (3 - 2 * h0); return { x: mix(K.x0, K.x1, h) + K.dx * (h - .5), y: K.y + K.dy * (h - .5), s: K.s * (1 + .05 * h), r: K.r * (1 - .5 * h), fx: K.fx, fy: K.fy }; };
    const A = at(reelI, reelHold); if (reelFrac <= 0 || reelI >= keys.length - 1) return A;
    const B = at(reelI + 1, 0), e = smooth(reelFrac), out = {};
    for (const p of ['x', 'y', 'r', 'fx', 'fy']) out[p] = mix(A[p], B[p], e);
    out.s = Math.exp(mix(Math.log(A.s), Math.log(B.s), e)) * (1 - (reelI + 1 < 8 ? .2 : 0) * Math.sin(Math.PI * e));
    return out;
  }

  // ------------------------------------------------------------------ space
  const tiltN = () => [tilt.x, -tilt.y];
  function toScreen(x, y) {
    const dx = (x - cam.x) * cam.s, dy = (y - cam.y) * cam.s, c = Math.cos(cam.r), s = Math.sin(cam.r);
    let nx = (cam.fx + c * dx - s * dy) / W * 2 - 1, ny = -((cam.fy + s * dx + c * dy) / H * 2 - 1);
    const [tx, ty] = tiltN(), wq = 1 + KP * (nx * tx + ny * ty); nx /= wq; ny /= wq;
    return [(nx + 1) / 2 * W, (1 - ny) / 2 * H];
  }
  function toWorld(px, py) {
    let nx = px / W * 2 - 1, ny = -(py / H * 2 - 1); const [tx, ty] = tiltN(), m = 1 / (1 - KP * (nx * tx + ny * ty)); nx *= m; ny *= m;
    const dx = (nx + 1) / 2 * W - cam.fx, dy = (1 - ny) / 2 * H - cam.fy, c = Math.cos(cam.r), s = Math.sin(cam.r);
    return [(c * dx + s * dy) / cam.s + cam.x, (-s * dx + c * dy) / cam.s + cam.y];
  }
  function hit(px, py) {
    const [wx, wy] = toWorld(px, py);
    for (let i = order.length - 1; i >= 0; i--) {
      const s = order[i]; if (s.k < .9 || !s.tex && gl) continue;
      const qw = s.cw * s.ax, qh = s.cw * s.aspect * s.ay, c = Math.cos(-s.a), sn = Math.sin(-s.a), dx = wx - s.x, dy = wy - s.y;
      const u = (c * dx - sn * dy) / qw + .5, v = (sn * dx + c * dy) / qh + .5;
      if (u < 0 || u > 1 || v < 0 || v > 1) continue;
      if (s.mask[(Math.min(39, v * 40 | 0) * 40 + Math.min(39, u * 40 | 0)) * 4 + 3] > 40) return { s, u, v };
    }
    return null;
  }

  // ------------------------------------------------------------------ frame
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    W = w; H = h; VH = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2) * resScale;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    measure();
    if (ready) makeKeys();
  }
  function pickMetal() {
    const dk = DESKS[Math.floor(rnd() * DESKS.length)]; metal = { name: dk.name, metal: LID_GREY, desk: dk.desk };
    const d = metal.desk.map(v => Math.round(Math.pow(v, 1 / 2.2) * 255));
    document.documentElement.style.setProperty('--desk', `rgb(${d})`);
    const id = $('#lidno'); if (id) id.textContent = 'Lid ' + (seed >>> 16).toString(16).toUpperCase().padStart(4, '0') ;
  }

  const cue = $('#cue'); let cueGone = false;
  let last = 0, acc = 0, nAcc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now; if (raw <= 0 || raw > 1) return;
    const dt = Math.min(raw, .05); time += dt;
    if (raw < .2 && time > 2 && !HQ) { acc += raw; nAcc++; if (nAcc >= 60) { if (acc / nAcc > .04 && resScale > .6) { resScale *= .84; resize(); } acc = nAcc = 0; } }
    reel(dt);
    // light and tilt
    const idle = REDUCED ? 0 : 1, tx = (ptr.on ? (ptr.x - .5) * 1.7 : .22) + idle * .14 * Math.sin(time * .5), ty = (ptr.on ? (ptr.y - .5) * 1.7 : -.2) + idle * .12 * Math.cos(time * .37) + clamp(vel * .5, -.8, .8);
    const kt = 1 - Math.exp(-dt * 5); tilt.x += (clamp(tx, -1, 1) - tilt.x) * kt; tilt.y += (clamp(ty, -1, 1) - tilt.y) * kt;
    const light = [tilt.x * .8 + scrollS / VH * .42, tilt.y * .8 + scrollS / VH * .27];
    // camera
    const T = camTarget(), kc = REDUCED ? 1 : 1 - Math.exp(-dt * (TOUCH ? 16 : 8));
    if (!frame.init) { Object.assign(cam, T); frame.init = true; }
    for (const p of ['x', 'y', 'r', 'fx', 'fy']) cam[p] += (T[p] - cam[p]) * kc;
    cam.s *= Math.exp((Math.log(T.s) - Math.log(cam.s)) * kc);
    shake *= Math.exp(-dt * 9); party += ((partyOn ? 1 : 0) - party) * (1 - Math.exp(-dt * 4));
    const camDraw = { ...cam, x: cam.x + Math.sin(time * 38) * shake / cam.s, y: cam.y + Math.cos(time * 44) * shake / cam.s };
    // stickers
    for (const s of order) {
      const want = !s.gone && tauOf(s.scene) >= s.tau && time >= s.delay;
      if (want !== s.present) { s.present = want; if (!want && sel === s) select(null); }
      if (REDUCED) { s.k = want ? 1 : 0; s.v = 0; }
      else if (want) { const acc2 = (1 - s.k) * 210 - s.v * 19; s.v += acc2 * dt; s.k += s.v * dt; if (s.was < .97 && s.k >= .97 && !s.ghost && !TOUCH) shake = Math.min(1.6, shake + .5 + s.cw / 600); }
      else { s.v = 0; s.k += (0 - s.k) * (1 - Math.exp(-dt * 7)); if (s.k < .002) s.k = 0; }
      s.was = s.k;
      s.peel += ((sel === s ? .46 : 0) - s.peel) * (1 - Math.exp(-dt * 9));
      s.hov += ((hover === s ? 1 : 0) - s.hov) * (1 - Math.exp(-dt * 12));
      s.grab += ((drag && drag.s === s && drag.moved ? 1 : 0) - s.grab) * (1 - Math.exp(-dt * 14));
    }
    if (gl) render(camDraw, light); else render2d(camDraw);
    placeTag();
    if (cue) { const gone = scrollY > VH * .12; if (gone !== cueGone) { cueGone = gone; cue.classList.toggle('gone', gone); } }
    // labels tilt a little as they come and go
    const tiltAmp = W < 900 ? 1.6 : 5;   // on a phone the label fills the width, so it can only tilt a little before a corner leaves the screen
    if (!REDUCED) for (let i = Math.max(0, reelI - 1); i <= Math.min(sections.length - 1, reelI + 1); i++) {
      const [top, hgt] = boxes[i], pin = top + clamp(scrollS - top, 0, hgt - VH) - scrollS, p = clamp(pin / VH, -1, 1);
      const tf = `translateY(${(p * Math.abs(p) * 36).toFixed(1)}px) rotate(${(labels[i].dataset.r * 1 + p * tiltAmp).toFixed(2)}deg)`;
      if (labels[i]._tf !== tf) labels[i].style.transform = labels[i]._tf = tf;
    }
  }

  function render(c, light) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    const km = 1 - Math.exp(-.06); for (let i = 0; i < 3; i++) { metalNow.metal[i] += (metal.metal[i] - metalNow.metal[i]) * km; metalNow.desk[i] += (metal.desk[i] - metalNow.desk[i]) * km; }
    const [tx, ty] = tiltN();
    let u = progLid.u; gl.useProgram(progLid.p); gl.disable(gl.BLEND);
    gl.uniform2f(u.uRes, canvas.width, canvas.height); gl.uniform2f(u.uView, W, H); gl.uniform2f(u.uFocus, c.fx, c.fy); gl.uniform2f(u.uTilt, tx, ty);
    gl.uniform2f(u.uLid, lid.hw, lid.hh); gl.uniform2f(u.uLight, light[0], light[1]); gl.uniform3f(u.uCam, c.x, c.y, c.s);
    gl.uniform3fv(u.uMetal, metalNow.metal); gl.uniform3fv(u.uDesk, metalNow.desk); gl.uniform1f(u.uCamRot, c.r); gl.uniform1f(u.uLidR, lid.r); gl.uniform1f(u.uK, KP);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    u = progSt.u; gl.useProgram(progSt.p); gl.enable(gl.BLEND);
    gl.uniform2f(u.uView, W, H); gl.uniform2f(u.uFocus, c.fx, c.fy); gl.uniform2f(u.uTilt, tx, ty); gl.uniform3f(u.uCam, c.x, c.y, c.s);
    gl.uniform1f(u.uCamRot, c.r); gl.uniform1f(u.uK, KP); gl.uniform2f(u.uLight, light[0], light[1]); gl.uniform1f(u.uTime, time); gl.uniform3fv(u.uInk, ink); gl.uniform1i(u.uTex, 0);
    // shadows fall away from the light, in lid space
    const sl = Math.hypot(.32 - tilt.x * .55, .86 - tilt.y * .45), sx = (.32 - tilt.x * .55) / sl, sy = (.86 - tilt.y * .45) / sl;
    const drawOne = s => {
      if (s.k <= .003) return;
      const lift = clamp(1 - s.k) + s.hov * .07 + s.peel * .3 + s.grab * .5, over = Math.max(0, s.k - 1);
      const sc = 1 + .55 * clamp(1 - s.k) - over * .9 + s.hov * .03 + s.grab * .08, rot = s.a + (1 - Math.min(1, s.k)) * s.spin;
      const qw = s.cw * s.ax * sc, qh = s.cw * s.aspect * s.ay * sc, leaving = !s.present;
      const cr = Math.cos(-rot), sr = Math.sin(-rot), lx = cr * sx - sr * sy, ly = sr * sx + cr * sy;
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.uniform2f(u.uCenter, s.x, s.y - clamp(1 - s.k) * 26); gl.uniform2f(u.uSize, qw, qh); gl.uniform1f(u.uRot, rot);
      gl.uniform2f(u.uShadow, lx * 5.5 / (s.cw * s.ax), ly * 5.5 / (s.cw * s.aspect * s.ay));
      gl.uniform1f(u.uLift, clamp(lift)); gl.uniform1f(u.uAlpha, s.ghost ? clamp(s.k) * (.8 + .2 * Math.sin(time * 2.2)) : clamp(s.k * 3.5));
      gl.uniform1f(u.uPeel, Math.max(s.peel, leaving ? clamp((1 - s.k) * 1.25, 0, .9) : 0)); gl.uniform2f(u.uPeelDir, s.pdx, s.pdy);
      gl.uniform1f(u.uAspect, (qw / qh)); gl.uniform1f(u.uSeed, s.phase); gl.uniform1f(u.uGhost, s.ghost ? 1 : 0); gl.uniform1f(u.uHover, s.hov);
      const f = s.fx; gl.uniform4f(u.uFin, Math.max(f[0], party * .9), Math.max(f[1], party * (s.photo ? .3 : .55)), Math.max(f[2], party), f[3]); gl.uniform1f(u.uMode, s.md);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const top = drag && drag.moved ? drag.s : sel;
    for (const s of order) if (s !== top) drawOne(s);
    if (top) drawOne(top);
  }
  // No WebGL: the same lid, flat.
  let ctx2;
  function render2d(c) {
    ctx2 = ctx2 || canvas.getContext('2d'); const g = ctx2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--desk') || '#111'; g.fillRect(0, 0, W, H);
    g.translate(c.fx, c.fy); g.rotate(c.r); g.scale(c.s, c.s); g.translate(-c.x, -c.y);
    g.fillStyle = `rgb(${metal.metal.map(v => Math.round(Math.pow(v, 1 / 2.2) * 255))})`; g.beginPath(); g.roundRect(-lid.hw, -lid.hh, lid.hw * 2, lid.hh * 2, lid.r); g.fill();
    for (const s of order) { if (s.k <= .003) continue; const sc = 1 + .5 * clamp(1 - s.k), qw = s.cw * s.ax * sc, qh = s.cw * s.aspect * s.ay * sc; g.save(); g.translate(s.x, s.y); g.rotate(s.a); g.globalAlpha = clamp(s.k * 3) * (s.ghost ? .6 : 1); g.drawImage(s.canvas, -qw / 2, -qh / 2, qw, qh); g.restore(); }
  }

  // ------------------------------------------------------------------ peel and read
  function select(s, u = .8, v = .2) {
    if (s && s.konami && sel === s) { partyOn = !partyOn; }
    if (s === sel) { if (!(s && s.konami)) s = null; else return; }
    sel = s;
    if (!s) { tag.hidden = true; return; }
    s.pdx = u > .5 ? .7071 : -.7071; s.pdy = v > .5 ? .7071 : -.7071;
    tag.querySelector('b').textContent = s.title; tag.querySelector('p').textContent = s.note;
    const a = tag.querySelector('a'); if (s.link) { a.hidden = false; a.href = s.link.href; a.firstChild.textContent = s.link.label + ' '; } else a.hidden = true;
    tag.hidden = false; tag.dataset.h = tag.offsetHeight;
  }
  function placeTag() {
    if (!sel) return;
    const [sx, sy] = toScreen(sel.x, sel.y), half = sel.cw * sel.aspect * cam.s * .5, tw = tag.offsetWidth, th = +tag.dataset.h || 120;
    let y = sy - half - th - 10; if (y < 58) y = Math.min(sy + half + 10, VH - th - 10);
    tag.style.transform = `translate(${clamp(sx - tw / 2, 8, W - tw - 8).toFixed(1)}px,${y.toFixed(1)}px)`;
  }
  function pointers() {
    let down = null;
    const pos = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointermove', e => {
      const [x, y] = pos(e); ptr.x = x / W; ptr.y = y / H; ptr.on = true;
      if (drag) {
        if (Math.hypot(x - drag.px, y - drag.py) > 6) drag.moved = true;
        if (drag.moved) { const [wx, wy] = toWorld(x, y); drag.s.x = clamp(wx - drag.ox, -lid.hw + 40, lid.hw - 40); drag.s.y = clamp(wy - drag.oy, -lid.hh + 40, lid.hh - 40); if (sel) select(null); }
      } else if (e.pointerType === 'mouse') { const h = hit(x, y); hover = h ? h.s : null; canvas.style.cursor = hover ? 'pointer' : ''; }
    });
    canvas.addEventListener('pointerdown', e => {
      const [x, y] = pos(e); down = { x, y, t: performance.now() }; ptr.x = x / W; ptr.y = y / H; ptr.on = true;
      if (e.pointerType === 'mouse') { const h = hit(x, y); if (h && !h.s.ghost) { const [wx, wy] = toWorld(x, y); drag = { s: h.s, ox: wx - h.s.x, oy: wy - h.s.y, px: x, py: y, moved: false }; canvas.setPointerCapture(e.pointerId); } }
    });
    const up = e => {
      const [x, y] = pos(e), wasDrag = drag && drag.moved;
      if (wasDrag) { const s = drag.s; order.splice(order.indexOf(s), 1); order.push(s); s.k = .86; s.v = 0; s.was = 0; }   // lands on top, with a small slap
      drag = null; if (e.pointerType !== 'mouse') ptr.on = false;
      if (!down || wasDrag) { down = null; return; }
      const tap = Math.hypot(x - down.x, y - down.y) < 9 && performance.now() - down.t < 600; down = null;
      if (tap) { const h = hit(x, y); if (h) select(h.s, h.u, h.v); else select(null); }
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', () => { drag = null; down = null; ptr.on = false; });
    canvas.addEventListener('pointerleave', () => { hover = null; if (!drag) ptr.on = false; });
    addEventListener('keydown', e => { if (e.key === 'Escape') select(null); });
    // the old cheat code
    const code = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']; let at = 0;
    addEventListener('keydown', e => { at = e.key === code[at] ? at + 1 : e.key === code[0] ? 1 : 0; if (at === code.length) { partyOn = !partyOn; at = 0; } });
    let selAt = 0; addEventListener('scroll', () => { if (sel && Math.abs(scrollY - selAt) > VH * .35) select(null); if (!sel) selAt = scrollY; }, { passive: true });
  }

  // Peel everything off and stick it back somewhere else.
  function shuffle() {
    select(null); stickers.forEach(s => { s.gone = true; });
    setTimeout(() => {
      seed = crypto.getRandomValues(new Uint32Array(1))[0]; rnd = mulberry(seed); pickMetal(); layout(); makeKeys();
      order.forEach((s, j) => { s.gone = false; s.k = 0; s.v = 0; s.delay = time + .05 + j * .035; });
    }, REDUCED ? 0 : 420);
  }

  // ------------------------------------------------------------------ start
  async function start() {
    if (!gl) document.documentElement.classList.add('nogl'); else initGL();
    resize();
    const fonts = ["400 40px Bagel", "900 40px Shoulders", "700 40px Bric", "500 40px Mono", "400 40px Mono", "600 40px Bric", "800 40px Bric", "800 40px Shoulders", "400 40px Marker"];
    const imgs = {};
    await Promise.all([
      ...fonts.map(f => document.fonts.load(f).catch(() => 0)),
      ...IMAGES.map(n => new Promise(res => { const im = new Image(); im.onload = () => { imgs[n] = im; res(); }; im.onerror = () => { const c = document.createElement('canvas'); c.width = c.height = 8; imgs[n] = c; res(); }; im.src = (CFG.base || '') + 'img/' + n + '.webp'; })),
    ]);
    stickers = buildStickers(imgs, CFG.pubs || 13); stickers.forEach(s => { s.photo = /cutout/.test(String(s.art)); s.lucky = ['hacker', 'broke', 'verify', 'rage', 'jail', 'papers', 'academy', 'atm', 'film', 'smile', 'wth'].includes(s.id); });
    prepare(stickers); pickMetal(); layout(); ready = true; makeKeys(); document.documentElement.classList.add('ready');
    metalNow = { metal: metal.metal.slice(), desk: metal.desk.slice() };
    order.forEach(s => { if (s.scene === 0) s.delay = .15 + s.order * .55; });
    pointers();
    $('#shuffle').addEventListener('click', shuffle);
    // the scroll cue also works as a button: it takes a first-time visitor to the first chapter
    if (cue) cue.addEventListener('click', () => { const b = boxes[1]; if (b) scrollTo({ top: b[0] + Math.max(0, b[1] - VH) * .3, behavior: REDUCED ? 'auto' : 'smooth' }); });
    addEventListener('resize', () => { if (!TOUCH || canvas.clientWidth !== W) resize(); else measure(); });
    document.fonts.ready.then(() => { measure(); makeKeys(); });
    requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
    window.__lid = { get state() { return { reelI, reelHold, reelFrac, cam, n: order.length, metal: metal.name, resScale }; }, shuffle, party: () => { partyOn = !partyOn; }, select: id => { const s = stickers.find(x => x.id === id); select(s); } };
  }
  start().catch(e => { console.error(e); document.documentElement.classList.add('nogl'); });
})();
