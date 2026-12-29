// WebGL layer: a slow, low-contrast emerald surface behind the hero,
// and a soft cursor ripple on photos marked [data-gl]. Falls back to the plain image.
(function () {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const VERT = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';

  function program(gl, frag) {
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, mk(gl.VERTEX_SHADER, VERT));
    gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = {};
    return (name) => (u[name] ??= gl.getUniformLocation(pr, name));
  }
  function sizeCanvas(c, gl) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; gl.viewport(0, 0, w, h); }
    return [w, h];
  }
  // Only draw while on screen.
  function watch(el, cb) {
    const io = new IntersectionObserver((e) => cb(e[0].isIntersecting), { rootMargin: '100px' });
    io.observe(el);
  }

  /* ---------- hero surface ---------- */
  const HERO = `precision highp float;varying vec2 vUv;uniform vec2 uRes;uniform float uT;uniform vec2 uM;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.02+vec2(1.7,9.2);a*=.5;}return v;}
  void main(){
    vec2 uv=vUv;float ar=uRes.x/uRes.y;vec2 p=vec2(uv.x*ar,uv.y)*1.15;
    float t=uT*.045;
    vec2 q=vec2(fbm(p+vec2(0.,t)),fbm(p+vec2(5.2,1.3)-t));
    vec2 r=vec2(fbm(p+2.2*q+vec2(1.7,9.2)+t*.6),fbm(p+2.2*q+vec2(8.3,2.8)-t*.4));
    float f=fbm(p+2.4*r);
    vec3 deep=vec3(.027,.33,.215),base=vec3(.043,.42,.275),hi=vec3(.075,.52,.345);
    vec3 col=mix(deep,base,smoothstep(.18,.62,f));
    col=mix(col,hi,smoothstep(.55,.95,f)*.75);
    vec2 m=vec2(uM.x*ar,uM.y)*1.15;float d=length(p-m);
    col+=vec3(.05,.07,.04)*exp(-d*d*2.2);
    col*=1.-.22*smoothstep(.4,1.25,length((uv-vec2(.45,.6))*vec2(ar*.7,1.)));
    col+=(h(uv*uRes+fract(uT)*91.)-.5)*.028;
    gl_FragColor=vec4(col,1.);
  }`;
  function hero(canvas) {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return;
    let U; try { U = program(gl, HERO); } catch (e) { return; }
    const m = { x: .7, y: .6, tx: .7, ty: .6 };
    const host = canvas.parentElement;
    host.addEventListener('pointermove', (e) => { const r = host.getBoundingClientRect(); m.tx = (e.clientX - r.left) / r.width; m.ty = 1 - (e.clientY - r.top) / r.height; });
    let on = true, t0 = performance.now();
    watch(canvas, (v) => { on = v; if (v) loop(); });
    function frame(now) {
      const [w, h] = sizeCanvas(canvas, gl);
      m.x += (m.tx - m.x) * .04; m.y += (m.ty - m.y) * .04;
      gl.uniform2f(U('uRes'), w, h);
      gl.uniform1f(U('uT'), reduce ? 20 : (now - t0) / 1000 + 20);
      gl.uniform2f(U('uM'), m.x, m.y);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    let raf = 0;
    function loop() { cancelAnimationFrame(raf); const tick = (now) => { frame(now); if (on && !reduce) raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); }
    frame(performance.now());
    canvas.classList.add('is-on');
    loop();
  }

  /* ---------- photo ripple ---------- */
  const IMG = `precision highp float;varying vec2 vUv;uniform sampler2D uTex;uniform vec2 uRes;uniform vec2 uImg;uniform vec2 uM;uniform float uH;uniform float uT;uniform float uZ;
  vec2 cover(vec2 uv){float rs=uRes.x/uRes.y,ri=uImg.x/uImg.y;vec2 s=rs<ri?vec2(ri/rs,1.):vec2(1.,rs/ri);return (uv-.5)/s+.5;}
  void main(){
    vec2 uv=vUv;uv.y=1.-uv.y;
    vec2 c=(uv-.5)/uZ+.5;
    vec2 d=uv-uM;d.x*=uRes.x/uRes.y;float dist=length(d);
    float w=smoothstep(.42,0.,dist)*uH;
    vec2 off=normalize(d+1e-5)*sin(dist*28.-uT*3.2)*.011*w;
    vec2 a=cover(c+off);
    float sh=.0035*w;
    vec3 col=vec3(texture2D(uTex,a+vec2(sh,0.)).r,texture2D(uTex,a).g,texture2D(uTex,a-vec2(sh,0.)).b);
    gl_FragColor=vec4(col,1.);
  }`;
  function photo(box) {
    const img = box.querySelector('img');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false });
    if (!gl) return;
    let U; try { U = program(gl, IMG); } catch (e) { return; }
    const start = () => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); } catch (e) { return; }
      box.appendChild(canvas);
      box.classList.add('gl-ready');
      const s = { mx: .5, my: .5, tx: .5, ty: .5, h: 0, th: 0, z: 1 };
      box.addEventListener('pointerenter', () => { s.th = 1; loop(); });
      box.addEventListener('pointerleave', () => { s.th = 0; });
      box.addEventListener('pointermove', (e) => { const r = box.getBoundingClientRect(); s.tx = (e.clientX - r.left) / r.width; s.ty = (e.clientY - r.top) / r.height; });
      box._gl = s; // scroll zoom is set from main.js
      let raf = 0, running = false, t0 = performance.now();
      function draw(now) {
        const [w, h] = sizeCanvas(canvas, gl);
        s.mx += (s.tx - s.mx) * .08; s.my += (s.ty - s.my) * .08; s.h += (s.th - s.h) * .06;
        gl.uniform2f(U('uRes'), w, h);
        gl.uniform2f(U('uImg'), img.naturalWidth, img.naturalHeight);
        gl.uniform2f(U('uM'), s.mx, s.my);
        gl.uniform1f(U('uH'), reduce ? 0 : s.h);
        gl.uniform1f(U('uT'), (now - t0) / 1000);
        gl.uniform1f(U('uZ'), s.z);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      function loop() {
        if (running) return; running = true;
        const tick = (now) => { draw(now); if (s.th > 0 || s.h > .002 || s.zDirty) { s.zDirty = false; raf = requestAnimationFrame(tick); } else running = false; };
        raf = requestAnimationFrame(tick);
      }
      s.redraw = () => { s.zDirty = true; loop(); };
      new ResizeObserver(() => draw(performance.now())).observe(box);
      draw(performance.now());
    };
    if (img.complete && img.naturalWidth) start(); else img.addEventListener('load', start, { once: true });
  }

  /* ---------- fluted glass (values banner) ---------- */
  const GLASS = `precision highp float;varying vec2 vUv;uniform sampler2D uTex;uniform vec2 uRes;uniform vec2 uImg;uniform vec2 uM;uniform float uT;uniform float uN;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  vec2 cover(vec2 uv){float rs=uRes.x/uRes.y,ri=uImg.x/uImg.y;vec2 s=rs<ri?vec2(ri/rs,1.):vec2(1.,rs/ri);return (uv-.5)/s+.5;}
  void main(){
    vec2 uv=vUv;uv.y=1.-uv.y;
    float x=uv.x*uN;float id=floor(x);float lx=fract(x);float b=lx-.5;
    vec2 drift=vec2((uM.x-.5)*.05+sin(uT*.12)*.012,(uM.y-.5)*.025);
    vec2 s=vec2((id+.5)/uN+b*(2.6/uN),uv.y+b*b*.08)+drift;
    vec2 a=cover((s-.5)*.9+.5);
    vec3 col=vec3(0.);
    for(int i=-3;i<=3;i++){float f=float(i);col+=texture2D(uTex,a+vec2(f*.002,f*.007)).rgb;}
    col/=7.;
    float l=dot(col,vec3(.299,.587,.114));
    vec3 em=vec3(.035,.40,.26);
    col=mix(col,em*(.3+l*1.5),.58)*.8;
    col*=mix(.62,1.,smoothstep(0.,.07,lx))*mix(.8,1.,smoothstep(1.,.9,lx));
    col+=vec3(.9,1.,.92)*smoothstep(.2,0.,abs(lx-.28))*.06;
    vec2 v=uv-.5;col*=1.-.35*dot(v,v);
    col+=(h(uv*uRes+fract(uT)*53.)-.5)*.03;
    gl_FragColor=vec4(col,1.);
  }`;
  function glass(box) {
    const img = box.querySelector('img');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false });
    if (!gl) return;
    let U; try { U = program(gl, GLASS); } catch (e) { return; }
    const start = () => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); } catch (e) { return; }
      box.appendChild(canvas);
      box.classList.add('gl-ready');
      const host = box.parentElement;
      const m = { x: .5, y: .5, tx: .5, ty: .5 };
      host.addEventListener('pointermove', (e) => { const r = host.getBoundingClientRect(); m.tx = (e.clientX - r.left) / r.width; m.ty = (e.clientY - r.top) / r.height; });
      host.addEventListener('pointerleave', () => { m.tx = .5; m.ty = .5; });
      let on = false, raf = 0; const t0 = performance.now();
      function draw(now) {
        const [w, hh] = sizeCanvas(canvas, gl);
        m.x += (m.tx - m.x) * .05; m.y += (m.ty - m.y) * .05;
        gl.uniform2f(U('uRes'), w, hh);
        gl.uniform2f(U('uImg'), img.naturalWidth, img.naturalHeight);
        gl.uniform2f(U('uM'), m.x, m.y);
        gl.uniform1f(U('uT'), reduce ? 0 : (now - t0) / 1000);
        gl.uniform1f(U('uN'), Math.max(9, Math.round(box.clientWidth / 54)));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      const tick = (now) => { draw(now); if (on && !reduce) raf = requestAnimationFrame(tick); };
      watch(box, (v) => { on = v; cancelAnimationFrame(raf); if (v) raf = requestAnimationFrame(tick); });
      new ResizeObserver(() => draw(performance.now())).observe(box);
      draw(performance.now());
    };
    if (img.complete && img.naturalWidth) start(); else img.addEventListener('load', start, { once: true });
  }

  /* ---------- photo reveal: the image washes in, then bends with scroll speed and ripples under the cursor ---------- */
  const WAVE = `precision highp float;varying vec2 vUv;uniform sampler2D uTex;uniform vec2 uRes;uniform vec2 uImg;uniform vec2 uPos;uniform vec2 uM;uniform float uP;uniform float uV;uniform float uH;uniform float uT;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  vec2 cover(vec2 uv){float rs=uRes.x/uRes.y,ri=uImg.x/uImg.y;vec2 s=rs<ri?vec2(ri/rs,1.):vec2(1.,rs/ri);return uv/s+uPos*(1.-1./s);}
  void main(){
    vec2 uv=vUv;uv.y=1.-uv.y;float ar=uRes.x/uRes.y;
    float k=n(uv*vec2(ar,1.)*3.2)*.65+n(uv*vec2(ar,1.)*8.)*.35;
    float d=smoothstep(0.,.32,uP*1.75-(1.-uv.y)*.85-k*.55);
    vec2 s=(uv-.5)*(1.-.16*(1.-uP)-.05-abs(uV)*.03)+.5;
    s.y+=sin(uv.x*3.14159)*uV*.05;
    s+=(1.-d)*(k-.5)*vec2(.16,.1);
    vec2 m=(uv-uM)*vec2(ar,1.);float r=length(m);
    s+=normalize(m+1e-4)*sin(r*26.-uT*4.)*exp(-r*5.5)*.009*uH;
    vec2 c=cover(clamp(s,0.,1.));float sp=uV*.004+.002*uH*exp(-r*5.);
    vec3 col=vec3(texture2D(uTex,c+vec2(0.,sp)).r,texture2D(uTex,c).g,texture2D(uTex,c-vec2(0.,sp)).b);
    gl_FragColor=vec4(col,d);
  }`;
  function wave(box) {
    const img = box.querySelector('img');
    const start = () => {
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false });
      if (!gl) return;
      let U; try { U = program(gl, WAVE); } catch (e) { return; }
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); } catch (e) { return; }
      const pos = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
      box.appendChild(canvas); box.classList.add('wave-on');
      const s = { p: 0, v: 0, h: 0, th: 0, x: .5, y: .5, tx: .5, ty: .5 };
      let vis = false, seen = 0, raf = 0, last = scrollY; const t0 = performance.now();
      const kick = () => { if (!raf && vis) { last = scrollY; raf = requestAnimationFrame(tick); } };
      box.addEventListener('pointerenter', () => { s.th = 1; kick(); });
      box.addEventListener('pointerleave', () => { s.th = 0; });
      box.addEventListener('pointermove', (e) => { const r = box.getBoundingClientRect(); s.tx = (e.clientX - r.left) / r.width; s.ty = (e.clientY - r.top) / r.height; });
      function draw(now) {
        const [w, hh] = sizeCanvas(canvas, gl);
        gl.uniform2f(U('uRes'), w, hh); gl.uniform2f(U('uImg'), img.naturalWidth, img.naturalHeight);
        gl.uniform2f(U('uPos'), pos[0], pos[1]); gl.uniform2f(U('uM'), s.x, s.y);
        gl.uniform1f(U('uP'), s.p); gl.uniform1f(U('uV'), s.v); gl.uniform1f(U('uH'), s.h); gl.uniform1f(U('uT'), (now - t0) / 1000);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      function tick(now) {
        raf = 0;
        if (seen) { const k = Math.min(1, (now - seen) / 1900); s.p = 1 - Math.pow(1 - k, 3); }
        const dy = scrollY - last; last = scrollY;
        s.v += (Math.max(-1, Math.min(1, dy / 70)) - s.v) * .12;
        s.h += (s.th - s.h) * .07; s.x += (s.tx - s.x) * .1; s.y += (s.ty - s.y) * .1;
        draw(now);
        if (vis && (s.p < 1 || Math.abs(s.v) > .002 || s.th || s.h > .003)) raf = requestAnimationFrame(tick);
      }
      new IntersectionObserver((e) => {
        vis = e[0].isIntersecting;
        if (vis && !seen && e[0].intersectionRatio > .12) seen = performance.now();
        kick();
      }, { threshold: [0, .13] }).observe(box);
      addEventListener('scroll', kick, { passive: true });
      new ResizeObserver(() => draw(performance.now())).observe(box);
    };
    if (img.complete && img.naturalWidth) start(); else { img.loading = 'eager'; img.addEventListener('load', start, { once: true }); }
  }

  /* ---------- award: light travels over the gold and follows the cursor ---------- */
  const SHINE = `precision highp float;varying vec2 vUv;uniform sampler2D uTex;uniform vec2 uRes;uniform vec2 uImg;uniform vec2 uM;uniform float uH;uniform float uT;
  void main(){
    vec2 uv=vUv;uv.y=1.-uv.y;float ar=uImg.x/uImg.y+0.*uRes.x;
    vec4 t=texture2D(uTex,uv);
    float g=smoothstep(.16,.5,t.r-t.b)*smoothstep(.2,.55,t.r)*smoothstep(.8,1.,t.a);
    float x=uv.x*ar*.9+uv.y*.6;float p=mod(uT*.36,2.6)-.5;
    float band=exp(-pow((x-p)*8.,2.))+.5*exp(-pow((x-p+.13)*24.,2.));
    vec2 d=(uv-uM)*vec2(ar,1.);
    float l=band*.42+exp(-dot(d,d)*26.)*uH*.42;
    gl_FragColor=vec4(1.,.95,.78,clamp(l*g,0.,.8)*smoothstep(0.,1.2,uT));
  }`;
  function shine(box) {
    const img = box.querySelector('img');
    const start = () => {
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false });
      if (!gl) return;
      let U; try { U = program(gl, SHINE); } catch (e) { return; }
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); } catch (e) { return; }
      box.appendChild(canvas);
      const s = { x: .5, y: .5, tx: .5, ty: .5, h: 0, th: 0 }, host = box.parentElement, t0 = performance.now();
      let vis = false, raf = 0;
      host.addEventListener('pointermove', (e) => { const r = box.getBoundingClientRect(); s.tx = (e.clientX - r.left) / r.width; s.ty = (e.clientY - r.top) / r.height; s.th = 1; });
      host.addEventListener('pointerleave', () => { s.th = 0; });
      const tick = (now) => {
        const [w, h] = sizeCanvas(canvas, gl);
        s.x += (s.tx - s.x) * .07; s.y += (s.ty - s.y) * .07; s.h += (s.th - s.h) * .05;
        gl.uniform2f(U('uRes'), w, h); gl.uniform2f(U('uImg'), img.naturalWidth, img.naturalHeight); gl.uniform2f(U('uM'), s.x, s.y);
        gl.uniform1f(U('uH'), s.h); gl.uniform1f(U('uT'), (now - t0) / 1000);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        raf = vis ? requestAnimationFrame(tick) : 0;
      };
      watch(canvas, (v) => { vis = v; if (v && !raf) raf = requestAnimationFrame(tick); });
    };
    if (img.complete && img.naturalWidth) start(); else img.addEventListener('load', start, { once: true });
  }

  window.OBC_GL = {
    init() {
      document.querySelectorAll('.hero-gl, .gl-bg').forEach(hero);
      if (!reduce) { document.querySelectorAll('[data-wave]').forEach(wave); document.querySelectorAll('[data-shine]').forEach(shine); }
      document.querySelectorAll('[data-glass]').forEach((b) => {
        const img = b.querySelector('img');
        img.loading = 'eager'; // the shader needs the pixels
        glass(b);
      });
      if (!matchMedia('(hover: hover)').matches) return;
      document.querySelectorAll('[data-gl]').forEach(photo);
    },
  };
})();
